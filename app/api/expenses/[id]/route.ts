import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getMemberSession } from "@/lib/utils/cookies";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: expenseId } = await params;

    // Get member from cookie
    const session = await getMemberSession();
    if (!session || !session.memberId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const supabase = await createClient();

    // Validate member exists
    const { data: member, error: memberError } = await supabase
      .from("members")
      .select("id")
      .eq("id", session.memberId)
      .single();

    if (memberError || !member) {
      return NextResponse.json(
        { success: false, error: "Member not found" },
        { status: 401 }
      );
    }

    // Get expense to verify creator and get details for activity log
    const { data: expense, error: expenseError } = await supabase
      .from("expenses")
      .select("title, amount, group_id, created_by")
      .eq("id", expenseId)
      .single();

    if (expenseError || !expense) {
      return NextResponse.json(
        { success: false, error: "Expense not found" },
        { status: 404 }
      );
    }

    // Only creator can delete
    if (expense.created_by !== session.memberId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 403 }
      );
    }

    // Delete related comments
    await supabase.from("comments").delete().eq("expense_id", expenseId);

    // Delete expense splits
    await supabase
      .from("expense_splits")
      .delete()
      .eq("expense_id", expenseId);

    // Delete expense
    const { error: deleteError } = await supabase
      .from("expenses")
      .delete()
      .eq("id", expenseId);

    if (deleteError) {
      console.error("Error deleting expense:", deleteError);
      return NextResponse.json(
        { success: false, error: "Failed to delete expense" },
        { status: 500 }
      );
    }

    // Log activity (non-blocking)
    if (expense) {
      try {
        await supabase.from("activity_log").insert({
          group_id: expense.group_id,
          member_id: session.memberId,
          action_type: "expense_deleted",
          action_data: { title: expense.title, amount: expense.amount },
        });
      } catch (err) {
        console.error("Activity log error:", err);
        // Don't fail the request if activity logging fails
      }
    }

    return NextResponse.json(
      {
        success: true,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Unexpected error deleting expense:", error);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred" },
      { status: 500 }
    );
  }
}

