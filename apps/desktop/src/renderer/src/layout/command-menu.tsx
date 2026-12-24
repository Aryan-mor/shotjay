import { useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { SECTION_GROUPS } from "@/sections";
import { Button } from "@packages/ui/components/button";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@packages/ui/components/command";

const SHORTCUT_KEY = "k";
const SHORTCUT_LABEL = window.shotjay.platform === "darwin" ? "⌘K" : "Ctrl K";

const useShortcut = (onPress: () => void): void => {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === SHORTCUT_KEY && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        onPress();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [onPress]);
};

export const CommandMenu = () => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  // The old text would still be there when the menu opens again while it is closing.
  const show = (): void => {
    setQuery("");
    setOpen(true);
  };
  useShortcut(show);

  const goTo = (path: string): void => {
    setOpen(false);
    void navigate({ to: path });
  };

  return (
    <>
      <Button
        className="w-56 min-w-0 shrink justify-start font-normal text-muted-foreground"
        onClick={show}
        size="sm"
        variant="outline"
      >
        <Search />
        <span className="flex-1 truncate text-start">Go to a page</span>
        <kbd className="rounded border bg-muted px-1.5 text-[10px]" dir="ltr">
          {SHORTCUT_LABEL}
        </kbd>
      </Button>
      <CommandDialog
        description="Type the name of a page and press Enter."
        onOpenChange={setOpen}
        open={open}
        title="Go to a page"
      >
        <CommandInput onValueChange={setQuery} placeholder="Go to a page…" value={query} />
        <CommandList>
          <CommandEmpty>No page with that name.</CommandEmpty>
          {SECTION_GROUPS.map((group) => (
            <CommandGroup heading={group.title} key={group.title}>
              {group.sections.map((section) => (
                <CommandItem
                  key={section.path}
                  onSelect={() => {
                    goTo(section.path);
                  }}
                >
                  <section.icon />
                  {section.title}
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </CommandDialog>
    </>
  );
};
