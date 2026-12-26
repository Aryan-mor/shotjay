import { AgentAccessCard } from "@/features/agents/agent-access-card";
import { ModelCard, type ModelState } from "@/features/models/model-card";
import { SPEECH_MODEL_TEXT } from "@/features/models/speech-model-text";
import { PlannedCard } from "@/features/planned/planned-card";
import type { Language } from "@/features/speech/languages";
import { LanguagesField } from "@/features/speech/languages-field";
import { ThemeField } from "@/features/theme/theme-field";
import { PageHeader } from "@/layout/page-header";
import { SETTINGS } from "@/sections";
import type { AgentStatus } from "../../../../shared/agents";
import { FaceData } from "./face-data";
import { LibraryField } from "./library-field";

interface SettingsPageProps {
  agents: AgentStatus;
  languages: readonly Language[];
  libraryFolder: string;
  speechModel: ModelState;
}

export const SettingsPage = ({
  agents,
  languages,
  libraryFolder,
  speechModel,
}: SettingsPageProps) => (
  <>
    <PageHeader summary={SETTINGS.summary} title={SETTINGS.title} />
    <div className="space-y-8">
      <ThemeField />
      <LibraryField folder={libraryFolder} />
      <LanguagesField chosen={languages} />
      <ModelCard model={speechModel} text={SPEECH_MODEL_TEXT} />
      <FaceData />
      <AgentAccessCard savedStatus={agents} />
      <PlannedCard plans={SETTINGS.plans} title="Not built yet. You will also be able to:" />
    </div>
  </>
);
