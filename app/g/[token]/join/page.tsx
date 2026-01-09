import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import JoinGroupForm from "./JoinGroupForm";

interface PageProps {
  params: Promise<{ token: string }>;
}

async function getGroupByToken(token: string) {
  const supabase = await createClient();
  
  const { data, error } = await supabase
    .from("groups")
    .select("id, name")
    .eq("invite_token", token)
    .single();

  if (error || !data) {
    return null;
  }

  return data;
}

export default async function JoinGroupPage({ params }: PageProps) {
  const { token } = await params;
  const group = await getGroupByToken(token);

  if (!group) {
    notFound();
  }

  return <JoinGroupForm groupName={group.name} token={token} />;
}

