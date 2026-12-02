import { notFound } from "next/navigation";
import { getInvite, listOf } from "@/lib/backend/server";
import { AccommodationClient } from "@/components/dashboard/AccommodationClient";
import type { Accommodation } from "@/lib/types";

export default async function AccommodationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inv = await getInvite(id);
  if (!inv) notFound();
  const rows = await listOf(id, "accommodations");
  return <AccommodationClient inviteId={id} rows={(rows ?? []) as Accommodation[]} />;
}
