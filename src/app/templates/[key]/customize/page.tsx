import { notFound, redirect } from "next/navigation";
import { sampleFromTemplate, templateByKey } from "@/lib/templates";
import { currentUser } from "@/lib/backend/server";
import { TemplateStudio } from "@/components/landing/TemplateStudio";

// Customizing a template needs an account: the middleware sends visitors without a session
// to sign-in, and this catches an expired session.
export default async function CustomizePage({ params }: { params: Promise<{ key: string }> }) {
  const key = (await params).key;
  const template = templateByKey(key);
  if (!template) notFound();
  if (!(await currentUser())) redirect(`/login?next=${encodeURIComponent(`/templates/${key}/customize`)}`);
  return <TemplateStudio template={template} sample={sampleFromTemplate(template)} signedIn />;
}
