import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateInviteToken } from "@/lib/utils/tokens";
import { setMemberSession } from "@/lib/utils/cookies";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, description, creatorName } = body;

    // Validate input
    if (!creatorName || typeof creatorName !== "string" || creatorName.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: "Creator name is required" },
        { status: 400 }
      );
    }

    if (!name || typeof name !== "string" || name.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: "Group name is required" },
        { status: 400 }
      );
    }

    if (name.trim().length > 100) {
      return NextResponse.json(
        { success: false, error: "Group name must be 100 characters or less" },
        { status: 400 }
      );
    }

    if (description && typeof description === "string" && description.trim().length > 500) {
      return NextResponse.json(
        { success: false, error: "Description must be 500 characters or less" },
        { status: 400 }
      );
    }

    // Generate unique invite token
    const supabase = await createClient();
    let inviteToken = generateInviteToken();

    // Ensure token is unique (retry if collision)
    while (true) {
      const { data: existingGroup } = await supabase
        .from("groups")
        .select("id")
        .eq("invite_token", inviteToken)
        .single();

      if (!existingGroup) {
        break; // Token is unique
      }
      
      // Generate a new token if collision
      inviteToken = generateInviteToken();
    }

    // Insert group
    const { data: group, error: groupError } = await supabase
      .from("groups")
      .insert({
        name: name.trim(),
        description: description?.trim() || null,
        invite_token: inviteToken,
      })
      .select()
      .single();

    if (groupError) {
      console.error("Error creating group:", groupError);
      return NextResponse.json(
        { success: false, error: "Failed to create group" },
        { status: 500 }
      );
    }

    // Create the creator as first member (using creator's actual name)
    const { data: member, error: memberError } = await supabase
      .from("members")
      .insert({
        group_id: group.id,
        display_name: creatorName.trim(),
        email: null,
        is_creator: true,
      })
      .select()
      .single();

    if (memberError) {
      console.error("Error creating member:", memberError);
      
      // Rollback: delete the group if member creation fails
      await supabase.from("groups").delete().eq("id", group.id);
      
      return NextResponse.json(
        { success: false, error: "Failed to create member" },
        { status: 500 }
      );
    }

    // Set member session cookie
    await setMemberSession({
      memberId: member.id,
      groupToken: inviteToken,
    });

    return NextResponse.json(
      {
        success: true,
        token: inviteToken,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Unexpected error creating group:", error);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred" },
      { status: 500 }
    );
  }
}
