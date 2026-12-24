import { PageHeader } from "@/layout/page-header";
import type { Section } from "@/sections";
import { PlannedCard } from "./planned-card";

interface PlannedPageProps {
  section: Section;
}

export const PlannedPage = ({ section }: PlannedPageProps) => (
  <>
    <PageHeader summary={section.summary} title={section.title} />
    <PlannedCard plans={section.plans} title="Not built yet. This page will let you:" />
  </>
);
