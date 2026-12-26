import {
  Clapperboard,
  FolderOpen,
  ListChecks,
  Projector,
  Search,
  Settings,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

export interface Section {
  icon: LucideIcon;
  /** A page inside this section that has no entry of its own. */
  innerPath?: `/${string}`;
  path: `/${string}`;
  /** What the section will do, for the parts that are not built yet. */
  plans: readonly string[];
  summary: string;
  title: string;
}

/** The first page the app opens. */
export const LIBRARY: Section = {
  icon: FolderOpen,
  innerPath: "/folder",
  path: "/",
  plans: [],
  summary: "The folders Shotjay reads. It never changes or moves your files.",
  title: "Library",
};

export const SEARCH: Section = {
  icon: Search,
  path: "/search",
  plans: [],
  summary:
    "Every moment Shotjay found in your videos and photos. Describe one, or search with a picture.",
  title: "Search",
};

export const PEOPLE: Section = {
  icon: UsersRound,
  path: "/people",
  plans: [],
  summary: "The faces in your footage. Names stay on this computer.",
  title: "People",
};

export const REELS: Section = {
  icon: Clapperboard,
  path: "/reels",
  plans: [],
  summary: "Ordered lists of moments, ready for the edit.",
  title: "Reels",
};

export const FILMS: Section = {
  icon: Projector,
  path: "/films",
  plans: [],
  summary:
    "Say what you want to see. Shotjay finds the moments, cuts them to music and makes a film.",
  title: "Films",
};

export const INDEXING: Section = {
  icon: ListChecks,
  path: "/indexing",
  plans: [],
  summary: "Shotjay looks at every file once. After that, searching is quick.",
  title: "Indexing",
};

export const SETTINGS: Section = {
  icon: Settings,
  path: "/settings",
  plans: ["Turn on AI labels, with a model on this computer or a service you choose"],
  summary: "How Shotjay looks and works on this computer.",
  title: "Settings",
};

export const SECTION_GROUPS = [
  { sections: [LIBRARY, SEARCH, PEOPLE, REELS, FILMS], title: "Footage" },
  { sections: [INDEXING, SETTINGS], title: "System" },
] as const;
