import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getMemberSession } from "@/lib/utils/cookies";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: commentId } = await params;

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

    // Get comment to verify creator
    const { data: comment, error: commentError } = await supabase
      .from("comments")
      .select("member_id")
      .eq("id", commentId)
      .single();

    if (commentError || !comment) {
      return NextResponse.json(
        { success: false, error: "Comment not found" },
        { status: 404 }
      );
    }

    // Only creator can delete
    if (comment.member_id !== session.memberId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 403 }
      );
    }

    // Delete comment
    const { error: deleteError } = await supabase
      .from("comments")
      .delete()
      .eq("id", commentId);

    if (deleteError) {
      console.error("Error deleting comment:", deleteError);
      return NextResponse.json(
        { success: false, error: "Failed to delete comment" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Unexpected error deleting comment:", error);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred" },
      { status: 500 }
    );
  }
}

