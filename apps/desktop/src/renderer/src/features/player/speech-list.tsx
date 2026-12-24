import { Check } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import type { MomentId } from "@/features/moments/use-moments";
import { languageName, type Language } from "@/features/speech/languages";
import { loadCommand, useAction, type RunAction } from "@/lib/commands";
import { formatLength } from "@/lib/format";
import type { CommandOutput } from "@packages/core/commands";
import { Button } from "@packages/ui/components/button";
import { Input } from "@packages/ui/components/input";

type Sentence = CommandOutput<"speech.read">[number];

const showProblem = (error: unknown): void => {
  toast.error(error instanceof Error ? error.message : String(error));
};

interface SentenceRowProps {
  /** The languages in which a sentence can be recognized again. */
  languages: readonly Language[];
  /** Milliseconds from the start of the moment. */
  onSeek: () => void;
  onChanged: () => void;
  sentence: Sentence;
}

const SentenceText = ({
  onChanged,
  run,
  sentence: { id, isConfirmed, text },
}: Pick<SentenceRowProps, "onChanged" | "sentence"> & { run: RunAction }) => {
  const [typed, setTyped] = useState(text);
  const save = async (): Promise<void> => {
    if (await run("speech.correct", { id, text: typed })) {
      onChanged();
    }
  };
  return (
    <form
      className="flex min-w-0 flex-1 gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <Input
        aria-label="What is said"
        className={isConfirmed ? undefined : "border-dashed"}
        dir="auto"
        onChange={({ target }) => {
          setTyped(target.value);
        }}
        value={typed}
      />
      {isConfirmed && typed === text ? null : (
        <Button size="sm" title="Save or confirm this text" type="submit" variant="outline">
          <Check />
          {typed === text ? "Right" : "Save"}
        </Button>
      )}
    </form>
  );
};

const SentenceRow = ({ languages, onChanged, onSeek, sentence }: SentenceRowProps) => {
  const run = useAction();
  const options = languages.includes(sentence.language)
    ? languages
    : [sentence.language, ...languages];
  const changeLanguage = async (language: Language): Promise<void> => {
    if (await run("speech.set-language", { id: sentence.id, language })) {
      onChanged();
    }
  };
  return (
    <li className="flex items-center gap-2">
      <Button onClick={onSeek} size="sm" variant="ghost">
        <span className="tabular-nums" dir="ltr">
          {formatLength(sentence.start)}
        </span>
      </Button>
      <SentenceText
        key={`${sentence.id}-${sentence.text}`}
        onChanged={onChanged}
        run={run}
        sentence={sentence}
      />
      <select
        aria-label="Language of this sentence"
        className="h-8 rounded-md border border-input bg-background px-2 text-sm"
        onChange={({ target }) => {
          void changeLanguage(target.value as Language);
        }}
        value={sentence.language}
      >
        {options.map((language) => (
          <option key={language} value={language}>
            {languageName(language)}
          </option>
        ))}
      </select>
    </li>
  );
};

interface SpeechListProps {
  momentId: MomentId;
  /** Takes a time in milliseconds from the start of the file. */
  onSeek: (at: number) => void;
}

/** What is said in the moment. A press on a time plays from there. */
export const SpeechList = ({ momentId, onSeek }: SpeechListProps) => {
  const [sentences, setSentences] = useState<readonly Sentence[]>([]);
  const [languages, setLanguages] = useState<readonly Language[]>([]);
  useEffect(() => {
    loadCommand("library.languages", {}).then(setLanguages).catch(showProblem);
  }, []);
  const load = useCallback((): void => {
    loadCommand("speech.read", { momentId }).then(setSentences).catch(showProblem);
  }, [momentId]);
  useEffect(load, [load]);

  if (sentences.length === 0) {
    return null;
  }
  const hasGuess = sentences.some(({ isConfirmed }) => !isConfirmed);
  return (
    <section className="space-y-1.5">
      <h3 className="text-xs text-muted-foreground">
        Said here{hasGuess ? " (a dashed line marks a guess)" : ""}
      </h3>
      <ul className="max-h-40 space-y-1.5 overflow-y-auto p-0.5">
        {sentences.map((sentence) => (
          <SentenceRow
            key={sentence.id}
            languages={languages}
            onChanged={load}
            onSeek={() => {
              onSeek(sentence.start);
            }}
            sentence={sentence}
          />
        ))}
      </ul>
    </section>
  );
};
