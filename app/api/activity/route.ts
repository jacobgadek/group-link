import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const groupId = searchParams.get("groupId");
    const limit = parseInt(searchParams.get("limit") || "20", 10);

    if (!groupId) {
      return NextResponse.json(
        { success: false, error: "Group ID required" },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    const { data: activities, error } = await supabase
      .from("activity_log")
      .select(`
        id,
        action_type,
        action_data,
        created_at,
        member:members!member_id (
          display_name
        )
      `)
      .eq("group_id", groupId)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      console.error("Error fetching activity:", error);
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: activities,
    });
  } catch (error) {
    console.error("Activity API error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch activity" },
      { status: 500 }
    );
  }
}

