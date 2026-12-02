import { notFound } from "next/navigation";
import { getInvite, listOf } from "@/lib/backend/server";
import { EventDayClient } from "@/components/dashboard/EventDayClient";
import { displayTitle } from "@/lib/themes";
import { normalizeConfig } from "@/lib/invite-config";
import type { EventType, Rsvp, TimelineItem, Vendor } from "@/lib/types";

export default async function EventDayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inv = await getInvite(id);
  if (!inv) notFound();
  const [rsvpsRes, vendorsRes, timelineRes] = await Promise.all([
    listOf<Rsvp>(id, "rsvps").then((rows) => rows.filter((r) => r.attending)),
    listOf(id, "vendors"),
    listOf(id, "timeline_items"),
  ]);
  const c = normalizeConfig(inv.config, inv.event_type as EventType);
  return (
    <EventDayClient
      inviteId={id}
      title={displayTitle(c)}
      dateTime={c.event.dateTime}
      rsvps={rsvpsRes as Rsvp[]}
      vendors={vendorsRes as Vendor[]}
      timeline={timelineRes as TimelineItem[]}
    />
  );
}
