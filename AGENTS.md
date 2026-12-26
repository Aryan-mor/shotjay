# AGENTS.md

Rules for AI coding agents in this project. pnpm + TypeScript (strict, ESM) + ESLint + Prettier.

## Commands

`pnpm lint` (0 warnings allowed) · `pnpm lint:fix` · `pnpm check-types` · `pnpm format` ·
`pnpm format:check` · `pnpm test` · `pnpm build`. Use pnpm, never npm or yarn. Monorepo: `pnpm --filter <name> add <pkg>`.

## Before you finish

`pnpm lint`, `pnpm check-types` and `pnpm format:check` must pass; build too if you touched
build config. Never say "done" before. Never fix a failure by weakening a lint rule or a
tsconfig option.

## Read when it applies

- Adding a file or helper, moving code, refactoring: [docs/rules/structure.md](docs/rules/structure.md)
- Fixing an error or failing build: [docs/rules/debugging.md](docs/rules/debugging.md)

## Finding code

If `graphify-out/graph.json` exists, ask the graph before you grep or read many files:
`graphify query "<question>"`, `graphify explain "<name>"`, `graphify path "<a>" "<b>"`.
After changing code, run `graphify update .`.

## Code

- ESLint enforces the basics (no `any`, `===`, `??`, no floating promises, exhaustive
  `switch`, no `console.log`). Run `pnpm lint` instead of guessing.
- Small functions with one job, early returns, arrow functions, named exports.
- Imports: with NodeNext, relative imports end in `.js`. No barrel `index.ts` files (circular imports give `undefined` at runtime). Type-only
  imports use `type`. Do not sort imports by hand; `pnpm lint:fix` does it.
- Types: branded ids and units (`UserId`, `Cents`) are Zod 4 schemas with `.brand`; infer the
  type with `z.infer`. Use top-level formats (`z.uuid().brand<"UserId">()`, not deprecated
  `z.string().uuid()`). Units follow the same pattern
  (`z.number().int().nonnegative().brand<"Cents">()`). Parse at the system boundary (API, DB,
  user input) with `.parse` or `.safeParse`. At the database, use a Drizzle `customType`: `toDriver` calls the schema's `.parse`
  (validate on write); `fromDriver` only brands, with a single `as` allowed only there,
  because DB constraints already guarantee the shape, and parse would add per-row cost
  and fail a whole query on a legacy row. Do not use `$type` alone. Keep the SQL type
  (`uuid`, `text`, `bigint`) unchanged so no migration is needed. `customType` has no
  `defaultRandom()`: use `.default(sql`gen_random_uuid()`)`. No manual brand helpers, and
  no `as` casts for brands except that `fromDriver`. `noUncheckedIndexedAccess` is on. No `enum` or `namespace`: use unions and `as const`.
- Never disable a lint rule without a reason:
  `// eslint-disable-next-line <rule> -- <why>`. No file-wide disables.

## Comments

- Default: none. Names and small functions explain the code.
- Write one only for something non-obvious (tricky logic, a hidden reason, a security caveat),
  in one or two lines, explaining why, never restating the name or the code.
- Above functions, exports, types and properties use JSDoc (`/** */`), never `//`.
  `//` is only for `TODO` / `TODO!` / `FIXME` and short notes inside a function body.
- A simple function, type or constant gets none: rename instead. Do not mention plans or
  "Part 7".

## Git

Conventional Commits (`feat:`, `fix:`, `refactor:`, `chore:`, ...). Hooks run ESLint and
Prettier on staged files; never use `--no-verify`. Commit `pnpm-lock.yaml` with dependency
changes.

## Project-specific rules

- **What we build and why:** [design](docs/plans/2026-12-24-shotjay-design.md) and
  [plan](docs/plans/2026-12-24-shotjay-plan.md). Build only what the current phase asks for.
- **Language.** All code, UI text, docs and commits are in English.
- **The user's footage is read-only.** Never write, move, rename or delete anything in a source folder.
- **Private data.** This is an open-source repo: no pictures, names, paths, account ids, emails or
  tokens of a real person in it. Tests make their own clips.
- **Packages.** `apps/desktop`: Electron app. `packages/core`: commands and the queue, no Electron.
  `packages/db`: tables, queries, migrations. `packages/media`: reads files with ffprobe and ffmpeg.
  `packages/vision`: the search and face models, their download and their vectors, no database. `packages/ui`:
  shadcn/ui components, the theme and the icon, no app logic. `packages/speech`: tinyasr, its model
  files and what is said in a sound, no database. `packages/mcp`: the server for agents. `packages/film`: the
  film plan, its checks, recipes, beats and camera, no files. `packages/audio`: finds beats, makes sounds and
  the mix. `packages/services`: the models of the user, keys, prices and the limit. The design lists the packages that follow.
  Create one only when its first code lands.
- **Commands.** Everything the user can do with saved data is a command in `packages/core`, listed in
  `commands.ts`. Each one checks its input with Zod and says whether agents may use it. In the renderer,
  `loadCommand` is for loaders and `useAction` for buttons.
- **Agents.** `packages/mcp` offers commands through `runForAgent` (`packages/core/src/agents`). A new
  command that gives names of people or spoken words, or can be used to test for them, must be handled
  there. A command with a long answer needs a limit for agents.
- **Indexer.** `src/indexer` runs in its own process, gets one task at a time and answers. It never
  opens the database: the core saves each answer in one transaction. A second process of the same kind
  only answers searches, so that they do not wait for a file, and a third one only recognizes speech,
  one file at a time. A process without work for a while is stopped, so it must keep nothing that the
  next task needs.
- **Steps.** `identify`, `split`, `embed`, `measure`, `faces`, `speech`, in this order. A new step version runs the step again. The
  costs in `packages/core/src/estimate/costs.ts` come from a real run: measure again when a step changes.
- **Pictures in the UI.** They come from `shotjay://library`, see `src/main/media`. An address has a
  fixed form, and nothing outside the thumbnails and previews can be read.
- **Database.** Change a table, then run `pnpm --filter @packages/db db:generate`. Never
  edit a migration that was released.
- **Reels.** A reel item is a file and a range, never a moment id, so a new split does not change a reel.
  Exports only add files in the library's `exports/` folder. The timeline counts from the timecode of
  each video, which is read at export time.
- **Films.** A model only writes a film plan (`packages/film/src/plan-schema.ts`) in the fixed words of
  `vocabulary.ts`. It never gets a path, a file or a name: send text to it through `hideNames`. A new word needs
  the renderer (`packages/media/src/film`), the schema and the test of its picture. Drawn shots are kept by what
  made them, so raise `VERSION` in `packages/core/src/films/render-film.ts` when the drawing changes. Stay in RGB
  until the end of a filter: a change to YUV in between guesses the range and makes black gray. A film may be made
  without any model, and no sound of a camera is in it. The short names of a plan (P1, S1, c042) stand for its own `cast`, so
  read a saved plan with `readPlanParts` and only use `readFilmParts` for a new one.
- **Tools and keys.** The app installs tools only with the package manager of the system, after a click
  (`apps/desktop/src/main/tools`). Keys stay in the main process, encrypted. The renderer only learns whether
  there is one.
- **Changing part of something.** `.partial()` keeps the defaults of Zod, so a field that is not sent would be
  emptied. Put defaults only into the schema for new things.
- **Dates.** `files.capturedAt` is what the camera wrote. Show and filter `correctedDate`
  (`packages/db/src/cameras`), which adds the user's correction of the camera's clock.
- **Faces.** The user's say about a face (`face_marks`) outlives a new run, so apply it wherever faces
  are saved or grouped. Delete all face data must also stop a search that is running.
- **Speech.** `packages/speech/wasm` holds `tinyasr.wasm` as built by its project; the build copies it
  next to the main bundle. Corrections of the user live in `speech_marks` and outlive a new run.
  `speech_text` is an FTS5 table that a hand-written migration made. The languages are listed in
  `packages/db/src/speech/languages.ts`, and each has one file in `packages/speech/src/model-files.ts`.
- **Marks.** What the user or an agent says about a moment (favorite, hidden, a label) is saved in
  `user_marks` by file and range. `applyMarks` (`packages/db/src/marks`) writes it into the moments, so
  call it wherever moments are made. The newest mark counts, also one that takes something back. Read
  a label through `effective-label.ts`, and let each writer replace only the labels of its own source.
  Every list or count of moments leaves out the hidden ones.
- **Search model.** Pinned to one revision with checksums in `packages/vision/src/model/model-files.ts`.
  Tests never load it: `packages/core/src/test-model.ts` answers in its place.
- **Tests with clips** need ffmpeg and ffprobe on the `PATH`.
- **Desktop folders.** `src/main` (window, system access), `src/indexer` (the indexer process),
  `src/preload` (the small API given to the UI), `src/renderer` (React), `src/shared` (types and
  constants both sides use). In the renderer, one folder per feature in `src/features`.
- **Main and UI.** The UI has no Node access. Each new channel gets a constant and a type in
  `src/shared`, and the main process parses its input with Zod. Zod stays out of the renderer: import
  only types and plain constants there.
- **Imports.** Vite resolves modules here: relative imports have no `.js` suffix (this overrides the
  NodeNext note above).
- **Pages.** `src/renderer/src/sections.ts` lists them, and the sidebar, the command menu and the
  routes follow it. An unfinished page shows its `plans`. Remove a plan when it is built.
- **Look.** Use the tokens in `packages/ui/src/styles/theme.css`. Raised controls use `shadow-key` and
  `shadow-key-pressed`; surfaces use `shadow-panel`. Orange (`primary`) is for the main action and the
  chosen item only. Check light and dark.
- **Right to left.** Use logical classes (`ms-`, `pe-`, `start-`, `text-start`), never `ml-` or `left-`,
  except for the native window buttons.
- **Installer.** `apps/desktop/electron-builder.yml`. Vite bundles everything the app needs into `out`,
  so packages of the desktop app belong in `devDependencies`. The exception is `onnxruntime-node`: it is a
  native module, so it is a dependency, and only the files for the own platform go into the app.
- **Icon.** The source is `packages/ui/assets/icon.svg`. `apps/desktop/resources/icon.png` (window) and
  `icon.ico` (installer and shortcuts) are exports of it, so make them again when it changes. The 16 and
  24px pictures in `icon.ico` come from `icon-small.svg`, a simpler drawing that stays clear that small.
