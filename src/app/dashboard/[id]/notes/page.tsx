import { notFound } from "next/navigation";
import { getInvite, getNotes } from "@/lib/backend/server";
import { NotesClient } from "@/components/dashboard/NotesClient";

export default async function NotesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inv = await getInvite(id);
  if (!inv) notFound();
  const note = { body: await getNotes(id) };
  return <NotesClient inviteId={id} initialBody={note?.body ?? ""} />;
}
