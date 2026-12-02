import { notFound } from "next/navigation";
import { getInvite, listOf } from "@/lib/backend/server";
import { DocumentsClient } from "@/components/dashboard/DocumentsClient";
import type { EventDocument } from "@/lib/types";

export default async function DocumentsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inv = await getInvite(id);
  if (!inv) notFound();
  const docs = await listOf(id, "event_documents");
  return <DocumentsClient inviteId={id} docs={(docs ?? []) as EventDocument[]} />;
}
