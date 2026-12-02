import { notFound } from "next/navigation";
import { getInvite, listOf, getAccess } from "@/lib/backend/server";
import { TeamClient } from "@/components/dashboard/TeamClient";
import type { EventTeamMember } from "@/lib/types";

export default async function TeamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inv = await getInvite(id);
  if (!inv) notFound();
  const isOwner = (await getAccess(id))?.is_owner ?? false;
  const team = await listOf(id, "event_team");
  return <TeamClient inviteId={id} isOwner={isOwner} members={(team ?? []) as EventTeamMember[]} />;
}
