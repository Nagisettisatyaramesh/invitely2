import { notFound } from "next/navigation";
import { getInvite } from "@/lib/backend/server";
import { Editor } from "@/components/editor/Editor";
import type { Invite } from "@/lib/types";

export default async function EditInvite({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getInvite(id);
  if (!data) notFound();
  return <Editor invite={data as Invite} />;
}
