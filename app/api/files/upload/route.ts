import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getMemberSession } from "@/lib/utils/cookies";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export async function POST(request: NextRequest) {
  try {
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
      .select("id, group_id, display_name")
      .eq("id", session.memberId)
      .single();

    if (memberError || !member) {
      return NextResponse.json(
        { success: false, error: "Member not found" },
        { status: 401 }
      );
    }

    // Parse form data
    const formData = await request.formData();
    const file = formData.get("file") as File;
    const groupId = formData.get("groupId") as string;

    if (!file) {
      return NextResponse.json(
        { success: false, error: "No file provided" },
        { status: 400 }
      );
    }

    if (!groupId || typeof groupId !== "string") {
      return NextResponse.json(
        { success: false, error: "groupId is required" },
        { status: 400 }
      );
    }

    // Verify member belongs to this group
    if (member.group_id !== groupId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { success: false, error: "File size must be less than 10MB" },
        { status: 400 }
      );
    }

    // Generate unique filename: {timestamp}-{originalname}
    const timestamp = Date.now();
    const originalName = file.name;
    const sanitizedName = originalName.replace(/[^a-zA-Z0-9.-]/g, "_");
    const fileName = `${timestamp}-${sanitizedName}`;
    const storagePath = `${groupId}/${fileName}`;

    // Convert File to ArrayBuffer for Supabase Storage
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Upload to Supabase Storage bucket "group-files"
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from("group-files")
      .upload(storagePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      console.error("Error uploading to storage:", uploadError);
      return NextResponse.json(
        { success: false, error: "Failed to upload file to storage" },
        { status: 500 }
      );
    }

    // Insert metadata into files table
    const { data: fileRecord, error: fileError } = await supabase
      .from("files")
      .insert({
        group_id: groupId,
        uploaded_by: session.memberId,
        file_name: originalName,
        file_size: file.size,
        mime_type: file.type,
        storage_path: storagePath,
      })
      .select()
      .single();

    if (fileError) {
      console.error("Error creating file record:", fileError);
      // Try to clean up uploaded file
      await supabase.storage.from("group-files").remove([storagePath]);
      return NextResponse.json(
        { success: false, error: "Failed to create file record" },
        { status: 500 }
      );
    }

    // Log activity (non-blocking)
    try {
      await supabase.from("activity_log").insert({
        group_id: groupId,
        member_id: session.memberId,
        action_type: "file_uploaded",
        action_data: { filename: originalName },
      });
    } catch (err) {
      console.error("Activity log error:", err);
      // Don't fail the request if activity logging fails
    }

    return NextResponse.json(
      {
        success: true,
        data: fileRecord,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Unexpected error uploading file:", error);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred" },
      { status: 500 }
    );
  }
}

