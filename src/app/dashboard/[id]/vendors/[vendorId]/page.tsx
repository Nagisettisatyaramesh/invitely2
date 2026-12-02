import { notFound } from "next/navigation";
import { listOf } from "@/lib/backend/server";
import { VendorDetailClient } from "@/components/dashboard/VendorDetailClient";
import type { Vendor } from "@/lib/types";

export default async function VendorDetailPage({ params }: { params: Promise<{ id: string; vendorId: string }> }) {
  const { id, vendorId } = await params;
  const vendor = (await listOf<{ id: string }>(id, "vendors")).find((v) => v.id === vendorId);
  if (!vendor) notFound();
  return <VendorDetailClient inviteId={id} vendor={vendor as Vendor} />;
}
