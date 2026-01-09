import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getMemberSession } from "@/lib/utils/cookies";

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

    // Fetch all checklist_items where group_id = groupId
    const { data: tasks, error } = await supabase
      .from("checklist_items")
      .select("*")
      .eq("group_id", groupId);

    if (error) {
      console.error("Error fetching tasks:", error);
      return NextResponse.json(
        { success: false, error: "Failed to fetch tasks" },
        { status: 500 }
      );
    }

    // Fetch assigned members if any tasks have assigned_to
    const assignedMemberIds = (tasks || [])
      .map((task) => task.assigned_to)
      .filter((id): id is string => id !== null);

    let assignedMembers: Record<string, { display_name: string }> = {};

    if (assignedMemberIds.length > 0) {
      const { data: members } = await supabase
        .from("members")
        .select("id, display_name")
        .in("id", assignedMemberIds);

      if (members) {
        assignedMembers = members.reduce(
          (acc, member) => {
            acc[member.id] = { display_name: member.display_name };
            return acc;
          },
          {} as Record<string, { display_name: string }>
        );
      }
    }

    // Attach assigned member info to tasks
    const tasksWithMembers = (tasks || []).map((task) => ({
      ...task,
      assigned_member: task.assigned_to
        ? assignedMembers[task.assigned_to] || null
        : null,
    }));

    // Order by: completed tasks last, then by created_at DESC
    const sortedTasks = tasksWithMembers.sort((a, b) => {
      if (a.is_completed !== b.is_completed) {
        return a.is_completed ? 1 : -1;
      }
      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });

    return NextResponse.json(
      {
        success: true,
        data: sortedTasks,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Unexpected error fetching tasks:", error);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { groupId, title, assignedTo } = body;

    // Get member from cookie
    const session = await getMemberSession();
    if (!session || !session.memberId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Validate input
    if (!groupId || typeof groupId !== "string") {
      return NextResponse.json(
        { success: false, error: "groupId is required" },
        { status: 400 }
      );
    }

    if (!title || typeof title !== "string" || title.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: "title is required" },
        { status: 400 }
      );
    }

    if (title.trim().length > 200) {
      return NextResponse.json(
        { success: false, error: "title must be 200 characters or less" },
        { status: 400 }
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

    // Verify member belongs to this group
    if (member.group_id !== groupId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Insert into checklist_items
    const { data: task, error: taskError } = await supabase
      .from("checklist_items")
      .insert({
        group_id: groupId,
        title: title.trim(),
        assigned_to: assignedTo || null,
        created_by: session.memberId,
        is_completed: false,
      })
      .select()
      .single();

    if (taskError) {
      console.error("Error creating task:", taskError);
      return NextResponse.json(
        { success: false, error: "Failed to create task" },
        { status: 500 }
      );
    }

    // Log activity (non-blocking)
    try {
      await supabase.from("activity_log").insert({
        group_id: groupId,
        member_id: session.memberId,
        action_type: "task_added",
        action_data: { title: title.trim() },
      });
    } catch (err) {
      console.error("Activity log error:", err);
      // Don't fail the request if activity logging fails
    }

    return NextResponse.json(
      {
        success: true,
        data: task,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Unexpected error creating task:", error);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { taskId, isCompleted } = body;

    // Get member from cookie
    const session = await getMemberSession();
    if (!session || !session.memberId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Validate input
    if (!taskId || typeof taskId !== "string") {
      return NextResponse.json(
        { success: false, error: "taskId is required" },
        { status: 400 }
      );
    }

    if (typeof isCompleted !== "boolean") {
      return NextResponse.json(
        { success: false, error: "isCompleted must be a boolean" },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // Update checklist_items
    const updateData: {
      is_completed: boolean;
      completed_at: string | null;
    } = {
      is_completed: isCompleted,
      completed_at: isCompleted ? new Date().toISOString() : null,
    };

    const { data: task, error: taskError } = await supabase
      .from("checklist_items")
      .update(updateData)
      .eq("id", taskId)
      .select()
      .single();

    if (taskError) {
      console.error("Error updating task:", taskError);
      return NextResponse.json(
        { success: false, error: "Failed to update task" },
        { status: 500 }
      );
    }

    if (!task) {
      return NextResponse.json(
        { success: false, error: "Task not found" },
        { status: 404 }
      );
    }

    // Log activity when task is completed (non-blocking)
    if (isCompleted) {
      try {
        await supabase.from("activity_log").insert({
          group_id: task.group_id,
          member_id: session.memberId,
          action_type: "task_completed",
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
        data: task,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Unexpected error updating task:", error);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred" },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { taskId, title, assignedTo } = body;

    // Get member from cookie
    const session = await getMemberSession();
    if (!session || !session.memberId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Validate input
    if (!taskId || typeof taskId !== "string") {
      return NextResponse.json(
        { success: false, error: "taskId is required" },
        { status: 400 }
      );
    }

    if (!title || typeof title !== "string" || title.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: "title is required" },
        { status: 400 }
      );
    }

    if (title.trim().length > 200) {
      return NextResponse.json(
        { success: false, error: "title must be 200 characters or less" },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // Get task to verify creator
    const { data: task, error: taskError } = await supabase
      .from("checklist_items")
      .select("created_by")
      .eq("id", taskId)
      .single();

    if (taskError || !task) {
      return NextResponse.json(
        { success: false, error: "Task not found" },
        { status: 404 }
      );
    }

    // Only creator can edit
    if (task.created_by !== session.memberId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 403 }
      );
    }

    // Update checklist_items
    const { data: updatedTask, error: updateError } = await supabase
      .from("checklist_items")
      .update({
        title: title.trim(),
        assigned_to: assignedTo || null,
      })
      .eq("id", taskId)
      .select()
      .single();

    if (updateError) {
      console.error("Error updating task:", updateError);
      return NextResponse.json(
        { success: false, error: "Failed to update task" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: updatedTask,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Unexpected error updating task:", error);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred" },
      { status: 500 }
    );
  }
}

