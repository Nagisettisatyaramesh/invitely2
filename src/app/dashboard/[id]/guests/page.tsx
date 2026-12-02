import { notFound } from "next/navigation";
import { getInvite, listOf } from "@/lib/backend/server";
import { GuestsClient } from "@/components/editor/GuestsClient";
import { displayTitle } from "@/lib/themes";
import { normalizeConfig } from "@/lib/invite-config";
import type { EventType, Guest, Rsvp } from "@/lib/types";

export default async function GuestsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inv = await getInvite(id);
  if (!inv) notFound();
  const guests = await listOf(id, "guests");
  const rsvps = (await listOf<{ guest_id: string | null }>(id, "rsvps")).filter((r) => r.guest_id);
  const c = normalizeConfig(inv.config, inv.event_type as EventType);
  return (
    <GuestsClient
      inviteId={id}
      slug={inv.slug}
      published={inv.published}
      title={displayTitle(c)}
      guests={(guests ?? []) as Guest[]}
      rsvps={(rsvps ?? []) as Rsvp[]}
      headline={c.event.headline}
      schedule={c.schedule.map((e) => ({ key: e.key, title: e.title }))}
    />
  );
}
