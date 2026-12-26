import {
  createHashHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { toFilmSearch } from "@/features/films/film-search";
import { FilmsPage } from "@/features/films/films-page";
import { FolderPage } from "@/features/folder/folder-page";
import { toFolderSearch } from "@/features/folder/folder-search";
import { IndexingPage } from "@/features/indexing/indexing-page";
import { LibraryPage } from "@/features/library/library-page";
import { toMomentFilter } from "@/features/moments/moment-filter";
import { SearchPage } from "@/features/moments/search-page";
import { PeoplePage } from "@/features/people/people-page";
import { toReelSearch } from "@/features/reels/reel-search";
import { ReelsPage } from "@/features/reels/reels-page";
import { SettingsPage } from "@/features/settings/settings-page";
import { AppLayout } from "@/layout/app-layout";
import { NotFoundPage } from "@/layout/not-found-page";
import { ProblemPage } from "@/layout/problem-page";
import { loadCommand } from "@/lib/commands";
import { FILMS, PEOPLE, REELS, SEARCH } from "@/sections";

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
    return <LibraryPage {...libraryRoute.useLoaderData()} />;
  },
  getParentRoute: () => rootRoute,
  loader: async () => {
    const [cameras, sources] = await Promise.all([
      loadCommand("cameras.list", {}),
      loadCommand("sources.list", {}),
    ]);
    return { cameras, sources };
  },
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
    const [failures, faceModel, lostMarks, model, speechModel, sources] = await Promise.all([
      loadCommand("indexing.failures", {}),
      loadCommand("model.state", { model: "faces" }),
      loadCommand("marks.lost", {}),
      loadCommand("model.state", { model: "search" }),
      loadCommand("model.state", { model: "speech" }),
      loadCommand("sources.list", {}),
    ]);
    return { faceModel, failures, lostMarks, model, sources, speechModel };
  },
  path: "/indexing",
});

const settingsRoute = createRoute({
  component: function SettingsRoute() {
    return <SettingsPage {...settingsRoute.useLoaderData()} />;
  },
  getParentRoute: () => rootRoute,
  loader: async () => {
    const [agents, languages, libraryFolder, services, speechModel, tools] = await Promise.all([
      window.shotjay.agents.read(),
      loadCommand("library.languages", {}),
      window.shotjay.library.readFolder(),
      window.shotjay.services.read(),
      loadCommand("model.state", { model: "speech" }),
      window.shotjay.tools.read(),
    ]);
    return { agents, languages, libraryFolder, services, speechModel, tools };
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
  loaderDeps: ({
    search: {
      folder,
      from,
      kind,
      minQuality,
      mood,
      onlyFavorites,
      onlyHidden,
      people,
      place,
      shot,
      sourceId,
      time,
      to,
    },
  }) => ({
    folder,
    from,
    kind,
    minQuality,
    mood,
    onlyFavorites,
    onlyHidden,
    people,
    place,
    shot,
    sourceId,
    time,
    to,
  }),
  loader: async ({ deps }) => {
    const [count, model, names, sources, used] = await Promise.all([
      loadCommand("moments.count", deps),
      loadCommand("model.state", { model: "search" }),
      loadCommand("people.names", {}),
      loadCommand("sources.list", {}),
      loadCommand("moments.used-filters", {}),
    ]);
    return { count, model, names, sources, used };
  },
  staleTime: UNTIL_CHANGED,
});

const peopleRoute = createRoute({
  component: function PeopleRoute() {
    return <PeoplePage {...peopleRoute.useLoaderData()} />;
  },
  getParentRoute: () => rootRoute,
  loader: async () => {
    const [list, model] = await Promise.all([
      loadCommand("people.list", {}),
      loadCommand("model.state", { model: "faces" }),
    ]);
    return { list, model };
  },
  path: PEOPLE.path,
});

const reelsRoute = createRoute({
  component: function ReelsRoute() {
    return <ReelsPage {...reelsRoute.useLoaderData()} />;
  },
  getParentRoute: () => rootRoute,
  path: REELS.path,
  validateSearch: toReelSearch,
  // The order matters: each of these takes its type from the one before.
  loaderDeps: ({ search }) => search,
  loader: async ({ deps: { id } }) => {
    const reels = await loadCommand("reels.list", {});
    // The address can still name a reel that was deleted.
    const isThere = reels.some((reel) => reel.id === id);
    const reel = id && isThere ? await loadCommand("reels.read", { id }) : undefined;
    return { reel, reels };
  },
});

const filmsRoute = createRoute({
  component: function FilmsRoute() {
    return <FilmsPage {...filmsRoute.useLoaderData()} />;
  },
  getParentRoute: () => rootRoute,
  path: FILMS.path,
  validateSearch: toFilmSearch,
  // The order matters: each of these takes its type from the one before.
  loaderDeps: ({ search }) => search,
  loader: async ({ deps: { id } }) => {
    const [films, names, services, songs, sources] = await Promise.all([
      loadCommand("films.list", {}),
      loadCommand("people.names", {}),
      window.shotjay.services.read(),
      loadCommand("songs.list", {}),
      loadCommand("sources.list", {}),
    ]);
    // The address can still name a film that was deleted.
    const isThere = films.some((film) => film.id === id);
    const film = id && isThere ? await loadCommand("films.read", { id }) : undefined;
    return { film, films, hasDirector: services.director !== null, names, songs, sources };
  },
});

/** Hash history, because the packaged app loads from a file and has no server paths. */
export const router = createRouter({
  defaultErrorComponent: ProblemPage,
  history: createHashHistory(),
  routeTree: rootRoute.addChildren([
    libraryRoute,
    folderRoute,
    indexingRoute,
    peopleRoute,
    searchRoute,
    settingsRoute,
    reelsRoute,
    filmsRoute,
  ]),
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
