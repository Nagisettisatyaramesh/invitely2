import { notFound } from "next/navigation";
import { getInvite, listOf } from "@/lib/backend/server";
import { TransportClient } from "@/components/dashboard/TransportClient";
import type { TransportItem } from "@/lib/types";

export default async function TransportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inv = await getInvite(id);
  if (!inv) notFound();
  const rows = await listOf(id, "transport_items");
  return <TransportClient inviteId={id} rows={(rows ?? []) as TransportItem[]} />;
}
