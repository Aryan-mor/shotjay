import { Label } from "@packages/ui/components/label";
import { RadioGroup, RadioGroupItem } from "@packages/ui/components/radio-group";
import { THEMES } from "../../../../shared/theme";
import { saveTheme, THEME_LABELS, useTheme } from "./theme-preference";

export const ThemeField = () => (
  <section>
    <h2 className="mb-4 font-medium" id="theme-heading">
      Theme
    </h2>
    <RadioGroup aria-labelledby="theme-heading" onValueChange={saveTheme} value={useTheme()}>
      {THEMES.map((option) => (
        <Label className="flex items-center gap-3 py-1 font-normal" key={option}>
          <RadioGroupItem value={option} />
          {THEME_LABELS[option]}
        </Label>
      ))}
    </RadioGroup>
  </section>
);
