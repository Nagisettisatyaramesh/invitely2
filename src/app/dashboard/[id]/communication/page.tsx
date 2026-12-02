import { notFound } from "next/navigation";
import { getInvite, listOf } from "@/lib/backend/server";
import { CommunicationClient } from "@/components/dashboard/CommunicationClient";
import { displayTitle } from "@/lib/themes";
import { normalizeConfig } from "@/lib/invite-config";
import type { EventType, Guest } from "@/lib/types";

export default async function CommunicationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inv = await getInvite(id);
  if (!inv) notFound();
  const guests = await listOf(id, "guests");
  const rsvps = (await listOf<{ guest_id: string | null; attending: boolean }>(id, "rsvps")).filter((r) => r.guest_id);
  const replied = new Map<string, boolean>();
  for (const r of rsvps ?? []) if (r.guest_id) replied.set(r.guest_id, r.attending);
  const c = normalizeConfig(inv.config, inv.event_type as EventType);
  return (
    <CommunicationClient
      inviteId={id}
      slug={inv.slug}
      title={displayTitle(c)}
      venue={c.venue.name}
      stay={c.venue.stay}
      guests={(guests ?? []) as Guest[]}
      replied={Object.fromEntries(replied)}
    />
  );
}
