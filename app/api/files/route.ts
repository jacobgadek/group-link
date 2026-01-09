import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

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

    // Fetch all files where group_id = groupId
    const { data: files, error: filesError } = await supabase
      .from("files")
      .select("*")
      .eq("group_id", groupId)
      .order("created_at", { ascending: false });

    if (filesError) {
      console.error("Error fetching files:", filesError);
      return NextResponse.json(
        { success: false, error: "Failed to fetch files" },
        { status: 500 }
      );
    }

    // Get unique uploaded_by member IDs
    const uploadedByIds = (files || [])
      .map((file) => file.uploaded_by)
      .filter((id, index, self) => self.indexOf(id) === index);

    let uploadedByMembers: Record<string, { display_name: string }> = {};

    if (uploadedByIds.length > 0) {
      const { data: members } = await supabase
        .from("members")
        .select("id, display_name")
        .in("id", uploadedByIds);

      if (members) {
        uploadedByMembers = members.reduce(
          (acc, member) => {
            acc[member.id] = { display_name: member.display_name };
            return acc;
          },
          {} as Record<string, { display_name: string }>
        );
      }
    }

    // Generate signed URLs for each file (valid 1 hour)
    const filesWithUrls = await Promise.all(
      (files || []).map(async (file) => {
        const { data: urlData, error: urlError } = await supabase.storage
          .from("group-files")
          .createSignedUrl(file.storage_path, 3600); // 1 hour

        return {
          ...file,
          download_url: urlError ? null : urlData?.signedUrl || null,
          uploaded_by_member: uploadedByMembers[file.uploaded_by] || null,
        };
      })
    );

    return NextResponse.json(
      {
        success: true,
        data: filesWithUrls,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Unexpected error fetching files:", error);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred" },
      { status: 500 }
    );
  }
}

