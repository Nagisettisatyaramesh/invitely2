import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TEMPLATES, sampleFromTemplate, templateByKey } from "@/lib/templates";
import { Invitation } from "@/components/invite/Invitation";
import { TemplatePreview } from "@/components/landing/TemplatePreview";
import { catalogFilters, catalogQuery, PUBLIC_TEMPLATES, matchingTemplates, type CatalogParams } from "../catalog";

type Params = { params: Promise<{ key: string }>; searchParams: Promise<CatalogParams> };

// Prebuild the illustrated collection.
export const revalidate = 60;

export function generateStaticParams() {
  return TEMPLATES.map(t => ({ key: t.key }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const template = templateByKey((await params).key);
  return { title: template ? `${template.name} · Invitely templates` : "Invitation template", description: template?.blurb };
}

export default async function TemplatePage({ params, searchParams }: Params) {
  const template = templateByKey((await params).key);
  if (!template) notFound();
  const config = sampleFromTemplate(template);
  const queryParams = await searchParams;
  const invitation = <Invitation config={config} slug={`template-${template.key}`} preview />;
  // Inside the phone frame: no desktop scrollbar, as on a real phone.
  if (queryParams.embed === "1") return <>{invitation}<style>{"html{scrollbar-width:none}html::-webkit-scrollbar{display:none}"}</style></>;

  const filters = catalogFilters(queryParams);
  const query = catalogQuery(filters);
  const catalog = PUBLIC_TEMPLATES;
  const filtered = matchingTemplates(filters, catalog);
  const collection = filtered.some(item => item.key === template.key) ? filtered : catalog;
  const index = collection.findIndex(item => item.key === template.key);
  const previous = collection[index - 1];
  const next = index >= 0 ? collection[index + 1] : undefined;

  return (
    <TemplatePreview
      key={template.key}
      config={config}
      template={{ key: template.key, name: template.name }}
      galleryHref={`/templates${query}`}
      previous={previous && { href: `/templates/${previous.key}${query}`, name: previous.name }}
      next={next && { href: `/templates/${next.key}${query}`, name: next.name }}
    />
  );
}
