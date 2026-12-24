import { Moon, Sun } from "lucide-react";
import { Button } from "@packages/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@packages/ui/components/dropdown-menu";
import { THEMES } from "../../../../shared/theme";
import { saveTheme, THEME_LABELS, useTheme } from "./theme-preference";

export const ThemeMenu = () => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button aria-label="Theme" size="icon" variant="ghost">
        <Sun className="dark:hidden" />
        <Moon className="hidden dark:block" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      <DropdownMenuRadioGroup onValueChange={saveTheme} value={useTheme()}>
        {THEMES.map((option) => (
          <DropdownMenuRadioItem key={option} value={option}>
            {THEME_LABELS[option]}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenuContent>
  </DropdownMenu>
);
