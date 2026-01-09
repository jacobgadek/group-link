import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { setMemberSession } from "@/lib/utils/cookies";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { groupToken, displayName, email } = body;

    // Validate input
    if (!groupToken || typeof groupToken !== "string") {
      return NextResponse.json(
        { success: false, error: "Group token is required" },
        { status: 400 }
      );
    }

    if (!displayName || typeof displayName !== "string" || displayName.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: "Display name is required" },
        { status: 400 }
      );
    }

    if (displayName.trim().length > 100) {
      return NextResponse.json(
        { success: false, error: "Display name must be 100 characters or less" },
        { status: 400 }
      );
    }

    if (email && typeof email === "string") {
      // Basic email validation
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        return NextResponse.json(
          { success: false, error: "Invalid email format" },
          { status: 400 }
        );
      }

      if (email.trim().length > 255) {
        return NextResponse.json(
          { success: false, error: "Email must be 255 characters or less" },
          { status: 400 }
        );
      }
    }

    const supabase = await createClient();

    // Validate: groupToken exists in database
    const { data: group, error: groupError } = await supabase
      .from("groups")
      .select("id")
      .eq("invite_token", groupToken)
      .single();

    if (groupError || !group) {
      return NextResponse.json(
        { success: false, error: "Group not found" },
        { status: 404 }
      );
    }

    // Check: if email provided, ensure it's not already in this group
    if (email && email.trim()) {
      const { data: existingMember, error: checkError } = await supabase
        .from("members")
        .select("id")
        .eq("group_id", group.id)
        .eq("email", email.trim())
        .single();

      if (checkError && checkError.code !== "PGRST116") {
        // PGRST116 is "not found" which is what we want
        console.error("Error checking existing member:", checkError);
        return NextResponse.json(
          { success: false, error: "Failed to check existing members" },
          { status: 500 }
        );
      }

      if (existingMember) {
        return NextResponse.json(
          { success: false, error: "A member with this email already exists in this group" },
          { status: 409 }
        );
      }
    }

    // Insert member record
    const { data: member, error: memberError } = await supabase
      .from("members")
      .insert({
        group_id: group.id,
        display_name: displayName.trim(),
        email: email?.trim() || null,
        is_creator: false,
      })
      .select()
      .single();

    if (memberError) {
      console.error("Error creating member:", memberError);
      return NextResponse.json(
        { success: false, error: "Failed to join group" },
        { status: 500 }
      );
    }

    // Log activity (non-blocking)
    try {
      await supabase.from("activity_log").insert({
        group_id: group.id,
        member_id: member.id,
        action_type: "member_joined",
        action_data: { name: displayName.trim() },
      });
    } catch (err) {
      console.error("Activity log error:", err);
      // Don't fail the request if activity logging fails
    }

    // Set member cookie
    await setMemberSession({
      memberId: member.id,
      groupToken: groupToken,
    });

    return NextResponse.json(
      {
        success: true,
        memberId: member.id,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Unexpected error joining group:", error);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred" },
      { status: 500 }
    );
  }
}

