import {
  createHashHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { FolderPage } from "@/features/folder/folder-page";
import { toFolderSearch } from "@/features/folder/folder-search";
import { IndexingPage } from "@/features/indexing/indexing-page";
import { LibraryPage } from "@/features/library/library-page";
import { toMomentFilter } from "@/features/moments/moment-filter";
import { SearchPage } from "@/features/moments/search-page";
import { PlannedPage } from "@/features/planned/planned-page";
import { SettingsPage } from "@/features/settings/settings-page";
import { AppLayout } from "@/layout/app-layout";
import { NotFoundPage } from "@/layout/not-found-page";
import { ProblemPage } from "@/layout/problem-page";
import { loadCommand } from "@/lib/commands";
import { PEOPLE, REELS, SEARCH, type Section } from "@/sections";

/** Changed data announces itself, so going to another page does not have to count everything again. */
const UNTIL_CHANGED = Infinity;

const rootRoute = createRootRoute({
  component: function RootRoute() {
    return <AppLayout status={rootRoute.useLoaderData()} />;
  },
  loader: () => loadCommand("indexing.status", {}),
  notFoundComponent: NotFoundPage,
  staleTime: UNTIL_CHANGED,
});

const libraryRoute = createRoute({
  component: function LibraryRoute() {
    return <LibraryPage sources={libraryRoute.useLoaderData()} />;
  },
  getParentRoute: () => rootRoute,
  loader: () => loadCommand("sources.list", {}),
  path: "/",
});

const folderRoute = createRoute({
  component: function FolderRoute() {
    return <FolderPage list={folderRoute.useLoaderData()} search={folderRoute.useSearch()} />;
  },
  getParentRoute: () => rootRoute,
  path: "/folder",
  validateSearch: toFolderSearch,
  // The order matters: each of these takes its type from the one before.
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => loadCommand("files.list", deps),
});

const indexingRoute = createRoute({
  component: function IndexingRoute() {
    return <IndexingPage {...indexingRoute.useLoaderData()} status={rootRoute.useLoaderData()} />;
  },
  getParentRoute: () => rootRoute,
  loader: async () => {
    const [failures, model, speechModel, sources] = await Promise.all([
      loadCommand("indexing.failures", {}),
      loadCommand("model.state", { model: "search" }),
      loadCommand("model.state", { model: "speech" }),
      loadCommand("sources.list", {}),
    ]);
    return { failures, model, sources, speechModel };
  },
  path: "/indexing",
});

const settingsRoute = createRoute({
  component: function SettingsRoute() {
    return <SettingsPage {...settingsRoute.useLoaderData()} />;
  },
  getParentRoute: () => rootRoute,
  loader: async () => {
    const [languages, libraryFolder, speechModel] = await Promise.all([
      loadCommand("library.languages", {}),
      window.shotjay.library.readFolder(),
      loadCommand("model.state", { model: "speech" }),
    ]);
    return { languages, libraryFolder, speechModel };
  },
  path: "/settings",
});

const searchRoute = createRoute({
  component: function SearchRoute() {
    return <SearchPage {...searchRoute.useLoaderData()} filter={searchRoute.useSearch()} />;
  },
  getParentRoute: () => rootRoute,
  path: SEARCH.path,
  validateSearch: toMomentFilter,
  // The order matters: each of these takes its type from the one before.
  // The text is left out, because typing changes nothing here.
  loaderDeps: ({ search: { folder, kind, minQuality, place, sourceId, time } }) => ({
    folder,
    kind,
    minQuality,
    place,
    sourceId,
    time,
  }),
  loader: async ({ deps }) => {
    const [count, model, sources] = await Promise.all([
      loadCommand("moments.count", deps),
      loadCommand("model.state", { model: "search" }),
      loadCommand("sources.list", {}),
    ]);
    return { count, model, sources };
  },
  staleTime: UNTIL_CHANGED,
});

const createPlannedRoute = (section: Section) =>
  createRoute({
    component: () => <PlannedPage section={section} />,
    getParentRoute: () => rootRoute,
    path: section.path,
  });

/** Hash history, because the packaged app loads from a file and has no server paths. */
export const router = createRouter({
  defaultErrorComponent: ProblemPage,
  history: createHashHistory(),
  routeTree: rootRoute.addChildren([
    libraryRoute,
    folderRoute,
    indexingRoute,
    searchRoute,
    settingsRoute,
    ...[PEOPLE, REELS].map(createPlannedRoute),
  ]),
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
