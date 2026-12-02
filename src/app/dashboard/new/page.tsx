import { templateByKey } from "@/lib/templates";
import { notFound } from "next/navigation";
import { NewInviteForm } from "./NewInviteForm";

export default async function NewInvitePage({ searchParams }: { searchParams: Promise<{ template?: string }> }) {
  const { template: key } = await searchParams;
  const template = key ? templateByKey(key) : undefined;
  if (key && !template) notFound();
  return <NewInviteForm template={template} />;
}
