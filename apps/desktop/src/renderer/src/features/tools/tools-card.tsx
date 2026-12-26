import { useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ProgressBar } from "@/components/progress-bar";
import { showProblem } from "@/lib/commands";
import { Button } from "@packages/ui/components/button";
import {
  LOCAL_MODELS,
  TOOLS,
  type LocalModel,
  type ToolsState,
  type ToolWork,
} from "../../../../shared/tools";

const POLL_PAUSE = 1000;

interface RowProps {
  isBusy: boolean;
  /** What is there already, such as a version. */
  found: null | string;
  onInstall: () => void;
  text: string;
  title: string;
  /** Set while this one is being installed. */
  work: null | ToolWork;
}

const Row = ({ found, isBusy, onInstall, text, title, work }: RowProps) => (
  <li className="flex items-center gap-4">
    <div className="min-w-0 flex-1">
      <p className="text-sm font-medium">{title}</p>
      <p className="text-sm text-muted-foreground">{text}</p>
      {typeof work?.part === "number" ? (
        <ProgressBar name={title} percent={Math.round(work.part * 100)} />
      ) : null}
    </div>
    {found === null ? (
      <Button aria-label={`Install ${title}`} disabled={isBusy} onClick={onInstall} size="sm">
        {work ? "Installing…" : "Install"}
      </Button>
    ) : (
      <span className="text-sm text-muted-foreground">{found}</span>
    )}
  </li>
);

/** Looks again and again, as long as something is being installed. */
const useTools = (savedState: ToolsState) => {
  const router = useRouter();
  const [state, setState] = useState(savedState);
  const isBusy = state.work !== null;
  useEffect(() => {
    if (!isBusy) {
      return undefined;
    }
    const timer = setTimeout(() => {
      window.shotjay.tools
        .read()
        .then((next) => {
          setState(next);
          // A new model is also a new service.
          return next.work ? undefined : router.invalidate();
        })
        .catch(showProblem);
    }, POLL_PAUSE);
    return () => {
      clearTimeout(timer);
    };
  }, [isBusy, router, state]);
  const start = (action: () => Promise<ToolsState>): void => {
    action().then(setState).catch(showProblem);
  };
  return { isBusy, start, state };
};

export const ToolsCard = ({ savedState }: { savedState: ToolsState }) => {
  const { isBusy, start, state } = useTools(savedState);
  const { installer, models, problem, tools, work } = state;
  const hasOllama = tools.some(({ id, version }) => id === "ollama" && version !== null);
  const workOn = (target: ToolWork["target"]): null | ToolWork =>
    work?.target === target ? work : null;
  return (
    <section className="max-w-3xl space-y-4">
      <div>
        <h2 className="mb-1.5 font-medium">Tools</h2>
        <p className="max-w-[65ch] text-sm text-muted-foreground">
          {installer === null
            ? "Free programs that Shotjay uses. This computer has no winget or Homebrew, so install them yourself."
            : `Free programs that Shotjay uses. Install gets them with ${installer}, and with it you accept their licenses.`}
        </p>
      </div>
      <ul className="space-y-3">
        {tools.map(({ id, version }) => (
          <Row
            found={version}
            isBusy={isBusy || installer === null}
            key={id}
            onInstall={() => {
              start(() => window.shotjay.tools.install(id));
            }}
            text={TOOLS[id].use}
            title={TOOLS[id].title}
            work={workOn(id)}
          />
        ))}
        {hasOllama
          ? (Object.keys(LOCAL_MODELS) as LocalModel[]).map((model) => (
              <Row
                found={models.includes(model) ? "Ready" : null}
                isBusy={isBusy}
                key={model}
                onInstall={() => {
                  start(() => window.shotjay.tools.pullModel(model));
                }}
                text={`A language model for this computer that sees pictures. ${LOCAL_MODELS[model].gigabytes} GB to download. It describes your moments well, but a large model of a service writes better films.`}
                title={LOCAL_MODELS[model].title}
                work={workOn(model)}
              />
            ))
          : null}
      </ul>
      {problem ? (
        <p className="text-sm text-destructive" role="alert">
          {problem}
        </p>
      ) : null}
    </section>
  );
};
