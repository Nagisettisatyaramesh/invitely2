import { notFound } from "next/navigation";
import { getInvite, listOf } from "@/lib/backend/server";
import { ChecklistClient } from "@/components/dashboard/ChecklistClient";
import type { Task } from "@/lib/types";

export default async function ChecklistPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inv = await getInvite(id);
  if (!inv) notFound();
  const tasks = await listOf(id, "tasks");
  return <ChecklistClient inviteId={id} tasks={(tasks ?? []) as Task[]} />;
}
