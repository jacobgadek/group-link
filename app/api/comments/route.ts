import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getMemberSession } from "@/lib/utils/cookies";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const itemType = searchParams.get("itemType");
    const itemId = searchParams.get("itemId");

    if (!itemType || !itemId) {
      return NextResponse.json(
        { success: false, error: "itemType and itemId are required" },
        { status: 400 }
      );
    }

    if (itemType !== "task" && itemType !== "expense") {
      return NextResponse.json(
        { success: false, error: "itemType must be 'task' or 'expense'" },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // Build query with join to members table
    const fieldName = itemType === "task" ? "checklist_item_id" : "expense_id";
    
    const { data: comments, error: commentsError } = await supabase
      .from("comments")
      .select(`
        *,
        member:members!member_id(id, display_name)
      `)
      .eq(fieldName, itemId)
      .order("created_at", { ascending: true });

    if (commentsError) {
      console.error("Error fetching comments:", commentsError);
      return NextResponse.json(
        { success: false, error: "Failed to fetch comments" },
        { status: 500 }
      );
    }

    // Map comments to include member info as created_by_member for compatibility
    const commentsWithMembers = (comments || []).map((comment: any) => ({
      ...comment,
      created_by_member: comment.member || null,
    }));

    return NextResponse.json(
      {
        success: true,
        data: commentsWithMembers,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Unexpected error fetching comments:", error);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { groupId, itemType, itemId, content } = body;

    // Get member from cookie
    const session = await getMemberSession();
    console.log("Session from cookie:", session);
    
    if (!session || !session.memberId) {
      console.log("No session or memberId missing");
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const memberId = session.memberId;
    console.log("Member ID from cookie:", memberId);

    // Validate input
    if (!groupId || typeof groupId !== "string") {
      return NextResponse.json(
        { success: false, error: "groupId is required" },
        { status: 400 }
      );
    }

    if (!itemType || (itemType !== "task" && itemType !== "expense")) {
      return NextResponse.json(
        { success: false, error: "itemType must be 'task' or 'expense'" },
        { status: 400 }
      );
    }

    if (!itemId || typeof itemId !== "string") {
      return NextResponse.json(
        { success: false, error: "itemId is required" },
        { status: 400 }
      );
    }

    if (!content || typeof content !== "string" || content.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: "content is required" },
        { status: 400 }
      );
    }

    if (content.trim().length > 1000) {
      return NextResponse.json(
        { success: false, error: "content must be 1000 characters or less" },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // Validate member exists
    const { data: member, error: memberError } = await supabase
      .from("members")
      .select("id, group_id")
      .eq("id", memberId)
      .single();

    console.log("Member from database:", member);
    console.log("Member ID:", memberId);

    if (memberError || !member) {
      console.error("Member error:", memberError);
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

    // Insert into comments table
    // Using member_id as the field name (or created_by depending on schema)
    const insertData: {
      group_id: string;
      member_id: string;
      content: string;
      checklist_item_id?: string | null;
      expense_id?: string | null;
    } = {
      group_id: groupId,
      member_id: memberId,
      content: content.trim(),
    };

    if (itemType === "task") {
      insertData.checklist_item_id = itemId;
      insertData.expense_id = null;
    } else {
      insertData.expense_id = itemId;
      insertData.checklist_item_id = null;
    }

    const { data: comment, error: commentError } = await supabase
      .from("comments")
      .insert(insertData)
      .select()
      .single();

    if (commentError) {
      console.error("Error creating comment:", commentError);
      return NextResponse.json(
        { success: false, error: "Failed to create comment" },
        { status: 500 }
      );
    }

    // Log activity (non-blocking)
    try {
      await supabase.from("activity_log").insert({
        group_id: groupId,
        member_id: memberId,
        action_type: "comment_added",
        action_data: { item_type: itemType },
      });
    } catch (err) {
      console.error("Activity log error:", err);
      // Don't fail the request if activity logging fails
    }

    return NextResponse.json(
      {
        success: true,
        data: comment,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Unexpected error creating comment:", error);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred" },
      { status: 500 }
    );
  }
}

