import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getMemberSession } from "@/lib/utils/cookies";
import { calculateEqualSplit } from "@/lib/utils/expenses";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const groupId = searchParams.get("groupId");

    if (!groupId) {
      return NextResponse.json(
        { success: false, error: "groupId is required" },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // Fetch all expenses where group_id = groupId
    const { data: expenses, error: expensesError } = await supabase
      .from("expenses")
      .select("*")
      .eq("group_id", groupId)
      .order("created_at", { ascending: false });

    if (expensesError) {
      console.error("Error fetching expenses:", expensesError);
      return NextResponse.json(
        { success: false, error: "Failed to fetch expenses" },
        { status: 500 }
      );
    }

    // Fetch paid_by member info
    const paidByMemberIds = (expenses || [])
      .map((expense) => expense.paid_by)
      .filter((id, index, self) => self.indexOf(id) === index);

    let paidByMembers: Record<string, { display_name: string }> = {};

    if (paidByMemberIds.length > 0) {
      const { data: members } = await supabase
        .from("members")
        .select("id, display_name")
        .in("id", paidByMemberIds);

      if (members) {
        paidByMembers = members.reduce(
          (acc, member) => {
            acc[member.id] = { display_name: member.display_name };
            return acc;
          },
          {} as Record<string, { display_name: string }>
        );
      }
    }

    // Fetch all splits for these expenses
    const expenseIds = (expenses || []).map((expense) => expense.id);
    let splits: Array<{
      id: string;
      expense_id: string;
      member_id: string;
      amount: number;
      created_at: string;
      updated_at: string;
    }> = [];

    if (expenseIds.length > 0) {
      const { data: splitsData, error: splitsError } = await supabase
        .from("expense_splits")
        .select("*")
        .in("expense_id", expenseIds);

      if (splitsError) {
        console.error("Error fetching splits:", splitsError);
      } else {
        splits = splitsData || [];
      }
    }

    // Attach splits and paid_by member to each expense
    const expensesWithSplits = (expenses || []).map((expense) => ({
      ...expense,
      splits: splits.filter((split) => split.expense_id === expense.id),
      paid_by_member: paidByMembers[expense.paid_by] || null,
    }));

    return NextResponse.json(
      {
        success: true,
        data: {
          expenses: expensesWithSplits,
          splits,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Unexpected error fetching expenses:", error);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { groupId, title, amount, paidBy } = body;

    // Get member from cookie
    const session = await getMemberSession();
    if (!session || !session.memberId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Validate input
    if (!groupId || typeof groupId !== "string") {
      return NextResponse.json(
        { success: false, error: "groupId is required" },
        { status: 400 }
      );
    }

    if (!title || typeof title !== "string" || title.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: "title is required" },
        { status: 400 }
      );
    }

    if (title.trim().length > 200) {
      return NextResponse.json(
        { success: false, error: "title must be 200 characters or less" },
        { status: 400 }
      );
    }

    if (
      !amount ||
      typeof amount !== "number" ||
      amount <= 0 ||
      !isFinite(amount)
    ) {
      return NextResponse.json(
        { success: false, error: "amount must be a positive number" },
        { status: 400 }
      );
    }

    if (!paidBy || typeof paidBy !== "string") {
      return NextResponse.json(
        { success: false, error: "paidBy is required" },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // Validate member exists
    const { data: member, error: memberError } = await supabase
      .from("members")
      .select("id, group_id, display_name")
      .eq("id", session.memberId)
      .single();

    if (memberError || !member) {
      return NextResponse.json(
        { success: false, error: "Member not found" },
        { status: 401 }
      );
    }

    // Verify member belongs to this group
    if (member.group_id !== groupId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Fetch all members in the group
    const { data: allMembers, error: membersError } = await supabase
      .from("members")
      .select("id")
      .eq("group_id", groupId);

    if (membersError || !allMembers || allMembers.length === 0) {
      return NextResponse.json(
        { success: false, error: "Failed to fetch group members" },
        { status: 500 }
      );
    }

    // Calculate equal splits using calculateEqualSplit
    const memberIds = allMembers.map((m) => m.id);
    const splits = calculateEqualSplit(amount, memberIds);

    // Insert expense record
    const { data: expense, error: expenseError } = await supabase
      .from("expenses")
      .insert({
        group_id: groupId,
        title: title.trim(),
        amount,
        paid_by: paidBy,
        created_by: session.memberId,
      })
      .select()
      .single();

    if (expenseError) {
      console.error("Error creating expense:", expenseError);
      return NextResponse.json(
        { success: false, error: "Failed to create expense" },
        { status: 500 }
      );
    }

    // Insert all split records (one for each member)
    const splitRecords = splits.map((split) => ({
      expense_id: expense.id,
      member_id: split.memberId,
      amount: split.amount,
    }));

    const { error: splitsError } = await supabase
      .from("expense_splits")
      .insert(splitRecords);

    if (splitsError) {
      console.error("Error creating splits:", splitsError);
      // Rollback: delete the expense if splits fail
      await supabase.from("expenses").delete().eq("id", expense.id);
      return NextResponse.json(
        { success: false, error: "Failed to create expense splits" },
        { status: 500 }
      );
    }

    // Log activity (non-blocking)
    try {
      await supabase.from("activity_log").insert({
        group_id: groupId,
        member_id: session.memberId,
        action_type: "expense_added",
        action_data: { title: title.trim(), amount: amount },
      });
    } catch (err) {
      console.error("Activity log error:", err);
      // Don't fail the request if activity logging fails
    }

    return NextResponse.json(
      {
        success: true,
        data: expense,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Unexpected error creating expense:", error);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred" },
      { status: 500 }
    );
  }
}

