import {
  Clapperboard,
  FolderOpen,
  ListChecks,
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
  plans: ["Find a person by name", "Filter by shot size and by date"],
  summary:
    "Every moment Shotjay found in your videos and photos. Describe one, or search with a picture.",
  title: "Search",
};

export const PEOPLE: Section = {
  icon: UsersRound,
  path: "/people",
  plans: [
    "See the same face grouped together",
    "Give a group a name, so you can search for it",
    "Join two groups, or take out a wrong face",
  ],
  summary: "The faces in your footage. Names stay on this computer.",
  title: "People",
};

export const REELS: Section = {
  icon: Clapperboard,
  path: "/reels",
  plans: [
    "Collect moments and put them in order",
    "Choose the seconds you want from each one",
    "Export the list for your video editor",
  ],
  summary: "Ordered lists of moments, ready for the edit.",
  title: "Reels",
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
  plans: [
    "Turn on AI labels, with a model on this computer or a service you choose",
    "Let your own agent search and build reels",
  ],
  summary: "How Shotjay looks and works on this computer.",
  title: "Settings",
};

export const SECTION_GROUPS = [
  { sections: [LIBRARY, SEARCH, PEOPLE, REELS], title: "Footage" },
  { sections: [INDEXING, SETTINGS], title: "System" },
] as const;
