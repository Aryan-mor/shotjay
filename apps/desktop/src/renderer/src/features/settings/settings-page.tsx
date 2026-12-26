import { AgentAccessCard } from "@/features/agents/agent-access-card";
import { ModelCard, type ModelState } from "@/features/models/model-card";
import { SPEECH_MODEL_TEXT } from "@/features/models/speech-model-text";
import { PlannedCard } from "@/features/planned/planned-card";
import { ServicesCard } from "@/features/services/services-card";
import type { Language } from "@/features/speech/languages";
import { LanguagesField } from "@/features/speech/languages-field";
import { ThemeField } from "@/features/theme/theme-field";
import { ToolsCard } from "@/features/tools/tools-card";
import { PageHeader } from "@/layout/page-header";
import { SETTINGS } from "@/sections";
import type { AgentStatus } from "../../../../shared/agents";
import type { ServicesState } from "../../../../shared/services";
import type { ToolsState } from "../../../../shared/tools";
import { FaceData } from "./face-data";
import { LibraryField } from "./library-field";

interface SettingsPageProps {
  agents: AgentStatus;
  languages: readonly Language[];
  libraryFolder: string;
  services: ServicesState;
  speechModel: ModelState;
  tools: ToolsState;
}

export const SettingsPage = ({
  agents,
  languages,
  libraryFolder,
  services,
  speechModel,
  tools,
}: SettingsPageProps) => (
  <>
    <PageHeader summary={SETTINGS.summary} title={SETTINGS.title} />
    <div className="space-y-8">
      <ThemeField />
      <LibraryField folder={libraryFolder} />
      <ToolsCard savedState={tools} />
      <ServicesCard state={services} />
      <LanguagesField chosen={languages} />
      <ModelCard model={speechModel} text={SPEECH_MODEL_TEXT} />
      <FaceData />
      <AgentAccessCard savedStatus={agents} />
      <PlannedCard plans={SETTINGS.plans} title="Not built yet. You will also be able to:" />
    </div>
  </>
);
