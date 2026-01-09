import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMemberSession } from "@/lib/utils/cookies";
import { Group, Member } from "@/lib/types";
import GroupViewClient from "./GroupViewClient";

interface PageProps {
  params: Promise<{ token: string }>;
}

async function getGroupByToken(token: string): Promise<Group | null> {
  const supabase = await createClient();
  
  const { data, error } = await supabase
    .from("groups")
    .select("*")
    .eq("invite_token", token)
    .single();

  if (error || !data) {
    return null;
  }

  return data as Group;
}

async function getMemberCount(groupId: string): Promise<number> {
  const supabase = await createClient();
  
  const { count, error } = await supabase
    .from("members")
    .select("*", { count: "exact", head: true })
    .eq("group_id", groupId);

  if (error) {
    return 0;
  }

  return count || 0;
}

async function getMembers(groupId: string): Promise<Member[]> {
  const supabase = await createClient();
  
  const { data, error } = await supabase
    .from("members")
    .select("*")
    .eq("group_id", groupId)
    .order("joined_at", { ascending: true });

  if (error || !data) {
    return [];
  }

  return data as Member[];
}

async function getCurrentMember(
  groupId: string,
  memberId: string
): Promise<Member | null> {
  const supabase = await createClient();
  
  const { data, error } = await supabase
    .from("members")
    .select("*")
    .eq("id", memberId)
    .eq("group_id", groupId)
    .single();

  if (error || !data) {
    return null;
  }

  return data as Member;
}

export default async function GroupPage({ params }: PageProps) {
  const { token } = await params;
  
  // Load group by token
  const group = await getGroupByToken(token);

  if (!group) {
    notFound();
  }

  // Fetch members right after fetching the group
  const supabase = await createClient();
  const { data: members } = await supabase
    .from("members")
    .select("*")
    .eq("group_id", group.id)
    .order("joined_at", { ascending: true });

  const membersList: Member[] = (members as Member[]) || [];

  // Check if user has a member cookie for this group
  const session = await getMemberSession();
  let isJoined: boolean = !!(session?.groupToken === token && session?.memberId);

  let currentMember: Member | null = null;

  if (isJoined && session) {
    // Verify the member exists and belongs to this group
    currentMember = await getCurrentMember(group.id, session.memberId);
    
    if (!currentMember) {
      // Invalid session, treat as not joined
      isJoined = false;
    }
  }

  return (
    <GroupViewClient
      group={group}
      isJoined={isJoined}
      currentMember={currentMember}
      members={membersList}
      token={token}
    />
  );
}

