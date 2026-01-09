import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getMemberSession } from "@/lib/utils/cookies";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: fileId } = await params;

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

    // Get file record to find storage_path, verify creator, and get details for activity log
    const { data: file, error: fileError } = await supabase
      .from("files")
      .select("file_name, group_id, storage_path, uploaded_by")
      .eq("id", fileId)
      .single();

    if (fileError || !file) {
      return NextResponse.json(
        { success: false, error: "File not found" },
        { status: 404 }
      );
    }

    // Only creator can delete
    if (file.uploaded_by !== session.memberId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 403 }
      );
    }

    // Delete from Supabase Storage
    const { error: storageError } = await supabase.storage
      .from("group-files")
      .remove([file.storage_path]);

    if (storageError) {
      console.error("Error deleting file from storage:", storageError);
      // Continue with database deletion even if storage deletion fails
    }

    // Delete from files table
    const { error: deleteError } = await supabase
      .from("files")
      .delete()
      .eq("id", fileId);

    if (deleteError) {
      console.error("Error deleting file record:", deleteError);
      return NextResponse.json(
        { success: false, error: "Failed to delete file" },
        { status: 500 }
      );
    }

    // Log activity (non-blocking)
    if (file) {
      try {
        await supabase.from("activity_log").insert({
          group_id: file.group_id,
          member_id: session.memberId,
          action_type: "file_deleted",
          action_data: { filename: file.file_name },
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
    console.error("Unexpected error deleting file:", error);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred" },
      { status: 500 }
    );
  }
}

