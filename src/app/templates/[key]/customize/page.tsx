import { notFound } from "next/navigation";
import { sampleFromTemplate, templateByKey } from "@/lib/templates";
import { currentUser } from "@/lib/backend/server";
import { TemplateStudio } from "@/components/landing/TemplateStudio";

export default async function CustomizePage({ params }: { params: Promise<{ key: string }> }) {
  const template = templateByKey((await params).key);
  if (!template) notFound();
  return <TemplateStudio template={template} sample={sampleFromTemplate(template)} signedIn={Boolean(await currentUser())} />;
}
