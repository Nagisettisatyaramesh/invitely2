import { notFound } from "next/navigation";
import { getInvite, listOf } from "@/lib/backend/server";
import { Scanner } from "@/components/editor/Scanner";

export default async function CheckinPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inv = await getInvite(id);
  if (!inv || inv.event_type !== "corporate") notFound();
  const replies = await listOf<{ attending: boolean; checked_in_at: string | null }>(id, "rsvps");
  const total = replies.filter((r) => r.attending).length;
  const inside = replies.filter((r) => r.checked_in_at).length;
  return <Scanner inviteId={id} expected={total ?? 0} checkedIn={inside ?? 0} />;
}
