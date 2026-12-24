import { useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { SEARCH } from "@/sections";
import { Input } from "@packages/ui/components/input";
import type { MomentFilter } from "./moment-filter";

/** Long enough to type the next letter. */
const PAUSE = 250;

/** Searches while the user types. */
export const SearchBox = ({ filter }: { filter: MomentFilter }) => {
  const navigate = useNavigate();
  const { text = "" } = filter;
  const [typed, setTyped] = useState(text);
  const [sent, setSent] = useState(text);
  const [seen, setSeen] = useState(text);

  // Something else changed the address, for example a link to this page.
  if (text !== seen) {
    setSeen(text);
    if (text !== sent) {
      setTyped(text);
      setSent(text);
    }
  }

  useEffect(() => {
    const wanted = typed.trim();
    if (wanted === sent) {
      return undefined;
    }
    const timer = setTimeout(() => {
      setSent(wanted);
      void navigate({
        replace: true,
        search: {
          ...filter,
          like: undefined,
          picture: undefined,
          text: wanted || undefined,
          withMoods: undefined,
        },
        to: SEARCH.path,
      });
    }, PAUSE);
    return () => {
      clearTimeout(timer);
    };
  }, [filter, navigate, sent, typed]);

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute inset-s-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        aria-label="Search"
        autoFocus
        // The own button of the browser would cover the icon when the text is Persian.
        className="h-11 px-9 shadow-key-pressed [&::-webkit-search-cancel-button]:hidden"
        dir="auto"
        onChange={({ target }) => {
          setTyped(target.value);
        }}
        placeholder="Describe a shot, or type the name of a file, folder or camera"
        type="search"
        value={typed}
      />
    </div>
  );
};
