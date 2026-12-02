import { notFound } from "next/navigation";
import { getInvite, listOf } from "@/lib/backend/server";
import { TimelineClient } from "@/components/dashboard/TimelineClient";
import type { TimelineItem } from "@/lib/types";

export default async function TimelinePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inv = await getInvite(id);
  if (!inv) notFound();
  const items = await listOf(id, "timeline_items");
  return <TimelineClient inviteId={id} items={(items ?? []) as TimelineItem[]} />;
}
