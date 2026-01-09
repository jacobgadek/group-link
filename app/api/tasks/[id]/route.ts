import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getMemberSession } from "@/lib/utils/cookies";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: taskId } = await params;

    console.log("Deleting task:", taskId);

    // Get member from cookie
    const session = await getMemberSession();
    if (!session || !session.memberId) {
      console.log("Unauthorized: No session or memberId");
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    console.log("Member ID from session:", session.memberId);

    const supabase = await createClient();

    // Validate member exists
    const { data: member, error: memberError } = await supabase
      .from("members")
      .select("id")
      .eq("id", session.memberId)
      .single();

    if (memberError || !member) {
      console.error("Member validation error:", memberError);
      return NextResponse.json(
        { success: false, error: "Member not found" },
        { status: 401 }
      );
    }

    // Get task to verify creator and get details for activity log
    const { data: task, error: taskError } = await supabase
      .from("checklist_items")
      .select("title, group_id, created_by")
      .eq("id", taskId)
      .single();

    if (taskError || !task) {
      console.error("Task not found:", taskError);
      return NextResponse.json(
        { success: false, error: "Task not found" },
        { status: 404 }
      );
    }

    console.log("Task found. Created by:", task.created_by);

    // Only creator can delete
    if (task.created_by !== session.memberId) {
      console.log("Unauthorized: Task created by different member");
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 403 }
      );
    }

    // Delete related comments first
    const { error: commentError } = await supabase
      .from("comments")
      .delete()
      .eq("checklist_item_id", taskId);

    if (commentError) {
      console.error("Error deleting comments:", commentError);
      // Continue anyway - comments might not exist
    } else {
      console.log("Comments deleted successfully");
    }

    // Delete task
    const { data: deleteData, error: deleteError } = await supabase
      .from("checklist_items")
      .delete()
      .eq("id", taskId)
      .select();

    if (deleteError) {
      console.error("Error deleting task:", deleteError);
      return NextResponse.json(
        { success: false, error: deleteError.message || "Failed to delete task" },
        { status: 500 }
      );
    }

    console.log("Task deleted successfully. Deleted rows:", deleteData);

    // Log activity (non-blocking)
    if (task) {
      try {
        await supabase.from("activity_log").insert({
          group_id: task.group_id,
          member_id: session.memberId,
          action_type: "task_deleted",
          action_data: { title: task.title },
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
    console.error("Unexpected error deleting task:", error);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred" },
      { status: 500 }
    );
  }
}

