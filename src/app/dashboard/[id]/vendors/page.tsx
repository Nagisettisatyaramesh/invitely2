import { notFound } from "next/navigation";
import { getInvite, listOf } from "@/lib/backend/server";
import { VendorsClient } from "@/components/dashboard/VendorsClient";
import type { Vendor } from "@/lib/types";

export default async function VendorsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inv = await getInvite(id);
  if (!inv) notFound();
  const vendors = await listOf(id, "vendors");
  return <VendorsClient inviteId={id} vendors={(vendors ?? []) as Vendor[]} />;
}
