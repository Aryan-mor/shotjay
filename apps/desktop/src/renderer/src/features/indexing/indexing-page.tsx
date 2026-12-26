import type { SourceSummary } from "@/features/library/source-summary";
import { FACE_MODEL_TEXT } from "@/features/models/face-model-text";
import { ModelCard, type ModelState } from "@/features/models/model-card";
import { SEARCH_MODEL_TEXT } from "@/features/models/search-model-text";
import { SPEECH_MODEL_TEXT } from "@/features/models/speech-model-text";
import { PageHeader } from "@/layout/page-header";
import { INDEXING } from "@/sections";
import type { CommandOutput } from "@packages/core/commands";
import { FailuresCard } from "./failures-card";
import type { IndexingStatus } from "./progress";
import { StartCard } from "./start-card";
import { StatusCard } from "./status-card";

interface IndexingPageProps {
  sources: readonly SourceSummary[];
  faceModel: ModelState;
  failures: CommandOutput<"indexing.failures">;
  model: ModelState;
  speechModel: ModelState;
  status: IndexingStatus;
}

export const IndexingPage = ({
  faceModel,
  failures,
  model,
  sources,
  speechModel,
  status,
}: IndexingPageProps) => (
  <>
    <PageHeader summary={INDEXING.summary} title={INDEXING.title} />
    <div className="max-w-4xl space-y-6">
      {sources.map((source) => (
        <StartCard key={source.id} source={source} />
      ))}
      <ModelCard model={model} text={SEARCH_MODEL_TEXT} />
      <ModelCard model={speechModel} text={SPEECH_MODEL_TEXT} />
      <ModelCard model={faceModel} text={FACE_MODEL_TEXT} />
      <StatusCard
        hasFaceModel={faceModel.status === "ready"}
        hasModel={model.status === "ready"}
        hasSpeechModel={speechModel.status === "ready"}
        status={status}
      />
      {failures.length > 0 ? <FailuresCard failures={failures} total={status.failed} /> : null}
    </div>
  </>
);
