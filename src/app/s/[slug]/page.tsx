import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { publicInvite } from "@/lib/backend/server";
import { displayTitle } from "@/lib/themes";
import { normalizeConfig } from "@/lib/invite-config";
import { Invitation } from "@/components/invite/Invitation";
import type { EventType } from "@/lib/types";
import { inviteUrl } from "@/lib/format";

type Params = { params: Promise<{ slug: string }>; searchParams: Promise<{ g?: string }> };

// Metadata and the page ask for the same invitation; fetch it once per request.
const load = cache((slug: string, g?: string) => publicInvite(slug, g));

export async function generateMetadata({ params, searchParams }: Params): Promise<Metadata> {
  const { slug } = await params;
  const { g } = await searchParams;
  const found = await load(slug, g);
  if (!found) return { title: "Invitation", robots: { index: false, follow: false } };
  const inv = found.invite;
  const c = normalizeConfig(inv.config, inv.event_type as EventType);
  const title = displayTitle(c) || "Invitation";
  // The card's address changes whenever the invitation does, so WhatsApp, which keeps a copy
  // of each preview image, shows the new one after an edit.
  const version = inv.updated_at ? `v=${Date.parse(inv.updated_at).toString(36)}` : "";

  // A personal link previews as "Exclusive invitation for <guest>" when pasted in WhatsApp.
  let guestName = "";
  if (g && inv.published) {
    guestName = found.guest?.name ?? "";
  }
  if (guestName) {
    const card = `${inviteUrl(inv.slug)}/og?g=${encodeURIComponent(g!)}${version ? `&${version}` : ""}`;
    return {
      robots: { index: false, follow: false },
      title: `${title} · for ${guestName}`,
      description: `Exclusive invitation for ${guestName}`,
      openGraph: { title: `${title} · Exclusive invitation for ${guestName}`, description: c.event.headline, images: [{ url: card, width: 1200, height: 630 }] },
      twitter: { card: "summary_large_image" },
    };
  }
  return {
    // A wedding page holds a home address, dates and family names: keep it out of search results.
    robots: { index: false, follow: false },
    title,
    description: c.event.headline,
    // With a host photo, use it. Otherwise the generated card in ./og is used.
    openGraph: {
      title,
      description: c.event.headline,
      images: [c.heroPhoto || c.photos[0]?.url || `${inviteUrl(inv.slug)}/og${version ? `?${version}` : ""}`],
    },
  };
}

export default async function PublicInvite({ params, searchParams }: Params) {
  const { slug } = await params;
  const { g } = await searchParams;
  // The backend shows drafts only to the people who manage them, so they can check the real URL.
  const found = await load(slug, g);
  if (!found) notFound();
  const inv = found.invite;
  const guest = found.guest ? { name: found.guest.name, token: found.guest.token, events: found.guest.events } : null;

  const config = normalizeConfig(inv.config, inv.event_type as EventType);
  return <Invitation config={config} slug={inv.slug} guest={guest} />;
}
