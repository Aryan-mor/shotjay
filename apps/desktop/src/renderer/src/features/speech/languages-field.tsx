import { useState } from "react";
import { useAction } from "@/lib/commands";
import { Checkbox } from "@packages/ui/components/checkbox";
import { Input } from "@packages/ui/components/input";
import { Label } from "@packages/ui/components/label";
import { ALL_LANGUAGES, languageName, type Language } from "./languages";

/** The languages that are spoken in the footage. At least one stays chosen. */
export const LanguagesField = ({ chosen }: { chosen: readonly Language[] }) => {
  const run = useAction();
  const [typed, setTyped] = useState("");
  const wanted = typed.trim().toLowerCase();
  const shown = ALL_LANGUAGES.filter((one) => languageName(one).toLowerCase().includes(wanted));
  const toggle = (language: Language, isChosen: boolean): void => {
    const [first, ...rest] = ALL_LANGUAGES.filter((one) =>
      one === language ? isChosen : chosen.includes(one),
    );
    if (first) {
      void run("library.set-languages", { languages: [first, ...rest] });
    }
  };
  return (
    <section className="max-w-3xl">
      <h2 className="mb-1.5 font-medium">Spoken languages</h2>
      <p className="mb-3 max-w-[65ch] text-sm text-muted-foreground">
        Choose only the languages that are spoken in your footage: the fewer there are, the better
        they are told apart. Files that were already heard stay as they are.
      </p>
      <p className="mb-2 text-sm">Chosen: {chosen.map(languageName).join(", ")}</p>
      <Input
        aria-label="Find a language"
        className="mb-2 max-w-xs"
        onChange={({ target }) => {
          setTyped(target.value);
        }}
        placeholder="Find a language"
        type="search"
        value={typed}
      />
      <div className="grid max-h-56 grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-x-4 overflow-y-auto p-0.5">
        {shown.map((language) => (
          <Label className="flex items-center gap-3 py-1 font-normal" key={language}>
            <Checkbox
              checked={chosen.includes(language)}
              onCheckedChange={(checked) => {
                toggle(language, checked === true);
              }}
            />
            {languageName(language)}
          </Label>
        ))}
      </div>
    </section>
  );
};
