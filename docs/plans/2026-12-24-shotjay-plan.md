# Shotjay build plan

Date: 2026-12-24. Follows the approved [design](2026-12-24-shotjay-design.md).

Each phase ends with something the owner can open and try. A phase starts only when the checks of the one before pass. Phases 1 and 2 are planned in detail. The later ones are planned in detail when they start, because each depends on what the one before shows.

## Rules for every phase

- Follow `AGENTS.md` and `docs/rules/`: one folder per feature, small files with one job, limits and fixed values in one place, no barrel files.
- Before a phase is called done: `pnpm lint`, `pnpm check-types`, `pnpm format:check`, `pnpm test` and `pnpm build` pass, and the app was opened and used.
- Every action on saved data is a command in `packages/core`, and says whether agents may use it.
- Nothing writes into a source folder. A test in phase 2 guards this and runs from then on.
- No private picture, name or path enters the repository. Tests make their own clips with ffmpeg.
- Small commits with Conventional Commits. Pushing and publishing need the owner's OK.

## Phase 0: search test (done)

Result in the design under [Search test](2026-12-24-shotjay-design.md#search-test). English found a right picture for 20 of 20 searches and Persian for 19 of 20, with a mark of 14. The model runs on the graphics card inside an Electron utility process.

What it changed:

- Persian works for things and places without translation.
- Persian is weak for moods, so mood words become a mood filter.
- A small correction against a language's general pull is part of the search.
- A utility process does not end by itself. It must exit on its own or be stopped.

## Phase 1: shell (done, except running the installer, which the owner tries)

**Goal:** an app that opens, looks right in light and dark, and has all six pages, most of them empty.

Copied from StoryPilot at commit `866f4b7`, never from its working folder.

1. **Repository.** `git init`, the root settings from ts-clean-starter, `turbo.json`, `pnpm-workspace.yaml`, `LICENSE` (GPL-3.0), `README.md`, `AGENTS.md` with the rules of this project, CI on Windows, macOS and Linux.
2. **`packages/ui`.** Components, hooks and styles, with `LICENSE-shadcn-admin`. The theme moves to warm gray with the orange accent. The icon is `packages/ui/assets/icon.svg`.
3. **`apps/desktop`.** Window, title bar, theme, preload, sidebar, command menu, page header, router. Everything about Flow, voice, pictures and the extension stays out.
4. **Pages.** Library, Search, People, Reels, Indexing, Settings. An unfinished page says what will be there.
5. **Exports of the icon** for the window and the installer, and `electron-builder.yml` with the new name and app id.

**Done when:** the app starts with `pnpm dev`, the six pages open by mouse and keyboard, both themes have readable contrast, the layout holds from right to left, and a built installer starts on Windows.

## Phase 2: library and queue (done)

**Goal:** add the test footage and see every file with its camera, length and color profile.

1. **`packages/db`.** `database.ts`, `branded-text.ts` and the migration setup from StoryPilot. Tables `sources`, `files`, `jobs`. Branded types for ids, milliseconds and frame rates.
2. **`packages/core`.** `define-command.ts` and `problem.ts` from StoryPilot, with the new `agents` field. Commands to create and open a library, add and remove a folder, list files, set a color profile, pause, continue and retry.
3. **`packages/media`: identify.** ffprobe with a Zod schema, the fingerprint, and the color profile from Sony metadata. Unknown files get a clear reason.
4. **Indexer process.** Started by the desktop app as a utility process. Messages are typed and checked. The core gives one job at a time, saves the result in one transaction, and starts the process again if it ends unexpectedly.
5. **Library and Indexing pages.** Folder list, camera, profile with a sample picture, progress, errors, pause.

**Tests:** a moved file keeps its id, a changed file is found, a broken file does not stop the queue, killing the indexer in the middle of a job loses nothing, a missing drive only marks files as offline, and a source folder is byte for byte the same before and after.

**Done when:** all 1,039 videos and 6,260 photos of the test footage are identified, and the color profile matches the known ranges of the main camera.

**Result, 2026-12-24.** The whole footage folder, 1,055 videos and 6,260 photos, was read in 65 seconds without an error, although the indexer process was killed on the way. Closing the packaged app in the middle lost nothing. Camera and color profile were right for all 670 clips that were known from the first film. Path, size and dates of all files stayed the same.

What it changes:

- Photos are read from their first 128 KB, because starting ffprobe for each took more than a second.
- 288 of the videos are small copies that Sony cameras write into a `SUB` folder. Phase 3 has to pair them with their originals, so that a moment is not found twice. They could also make the quick pass faster.
- 214 groups of files have the same content in several places. Phase 3 should show each moment once.
- Dates can be wrong because the clock of a camera was. In the test footage one camera was four years behind, and one drone wrote local time as world time. A date filter needs a way to correct the clock of a camera first.
- The colors of the drone clips are still the user's choice, because these files have no mark.

## Phase 3: moments (done)

**Goal:** look through the footage as moments instead of files.

**Measured first, on the test footage.** All cameras write a key frame about every half second, so key frames alone show enough to split a clip. Some Sony clips with 50 frames a second are an exception: ffmpeg returns their key frames with wrong times. The first seconds of each clip show this, and such a clip is read about twice a second instead. The detail pass skips frames that no other frame needs, which still gives a picture at least every quarter of a second. It uses the graphics card when it can, with the same pictures as a result: the 4K drone clips take a third of the time. The small `SUB` copies are read about ten times quicker than their 10-bit originals.

1. **Copies.** After all files are identified, files with the same content and the small copies of Sony cameras are tied to one main file (`files.copyOf`). Only main files get moments. When a small copy is there, both passes read it instead of the original.
2. **Steps.** `split` is the quick pass and `measure` the detail pass. Work goes in the order identify, split, measure, so everything can be looked through early.
3. **Start.** Identifying starts by itself. Splitting starts when the user presses Start for a folder, after seeing the expected time and space, and a hint when colors are still unknown. The estimate comes from size, length and format, and is corrected with the real pace of the same library.
4. **`packages/media/src/split`.** One ffmpeg run gives the key frames as small pictures and as thumbnails. Pure functions split at cuts and changes of content, then at the weakest key frame between 4 and 8 seconds. Up to three thumbnails for each moment go to `thumbs/<file>/<set>/<milliseconds>.jpg`. Each split makes a new set, so the old pictures stay until the new ones are saved.
5. **`packages/media/src/measure`.** Sharpness of the sharpest parts of the picture, shake from the movement of the whole picture, light, flicker and loudness, and from these the best range and one quality value.
6. **Color.** All pictures are corrected with the profile that counts. A new choice of the user runs both steps again for the clips it changes.
7. **Tables.** `moments` and `frames`. `jobs` also stores how long a step took.
8. **Pages.** Search shows the grid with filters for folder, kind and quality. A moment opens in a player, which plays a small preview made on demand and marks the best range. Previews live in `cache/previews` with a size limit.
9. **Safety.** The queue stops with a message when less than 1 GB is free. The indexer runs with a lower priority than the rest of the computer.

**Tests:** splitting covers the whole clip without gaps, no moment is longer than 8 seconds, a cut is found, a blurred or shaking part is not the best range, a small copy and its original give one set of moments, a new color runs the steps again, and removing a folder removes its thumbnails.

**Done when:** the quick pass runs over the full test footage, the grid stays smooth with 12,000 items, and the estimate is compared with the real numbers.

**A goal that was dropped.** The best range was meant to hit the seconds that were chosen by hand for the first film in 14 of 20 shots. It hits 35 of 73, and a random range hits half. The chosen seconds are a little sharper and steadier than the rest of their clip (rank 0.59, where 0.50 is chance), but they were chosen for what happens in them, which these measures cannot see. The best range is therefore only a promise about technical quality. Phase 7 can test whether descriptions make it better.

**Result, 2026-12-24.** The whole footage folder was split and measured in 77 minutes on a laptop that was also in use, without one failed file. It gave 7,362 moments from 767 videos and one for each of 6,046 photos; 502 copies were left out. The thumbnails take 470 MB. The app had promised 1.5 hours; its numbers now come from this run. The grid keeps 60 frames a second in normal scrolling through all 13,408 moments and falls to about 40 in the fastest. Closing the app in the middle left no ffmpeg behind, and the work went on after opening it again. Path, size and dates of all files stayed the same.

What it changes:

- Of the 30 clips with the lowest quality nearly all are dark, blurred or shaking, and the 30 best are sharp and bright. Party scenes in colored light score low although they can be good shots, so search must not hide them, only rank them lower.
- Sony writes S-Log3 with the matrix of HD video but does not say so. ffmpeg has to be told, or greens and reds are slightly off.

## Phase 4: search (done)

**Goal:** the search of the design, on the whole library.

- `packages/vision`: model download with checksum, picture and text vectors, graphics card with fallback to the processor.
- Sentence search with the correction for each language, word search with uniform Persian text, filters, and one merged ranking that says why a result matched.
- Basic tags from fixed English phrases, and the word list that turns English and Persian mood words into the mood filter.
- The 20 searches of phase 0 become a private test that runs on the owner's computer.

**Done when:** at least 16 of 20 searches succeed on the full library, in each language, and a search takes less than half a second.

**What was built differently.**

- **Mood words change the order, they do not filter.** Labels for moods were too often wrong on the whole library. Mood words are searched with fixed English phrases instead. "Funny" is left out, because the model could not tell it from any other group of people.
- **Only two labels:** indoors or outdoors, and day or night. A moment gets one only when the difference is clear. Labels for the shot size were often wrong, so they wait for phase 7. "Aerial view of the villa" works as a sentence.
- **No full-text table yet.** There are only names of files, folders and cameras, which are compared in memory. The table comes with the spoken words of phase 5.
- **The date filter waits** until the clock of a camera can be corrected, because a wrong clock would hide the right moments. It is planned for phase 5.
- **A second process answers searches,** so that they do not wait for a file that is being read.
- **Find similar** was added, because it needs nothing new.

**Result, 2026-12-24.** Tested through the app on all 13,408 moments. A search succeeds when a right moment is in the first 10 results, judged by eye. The judged moments are saved outside the repository, so that the test can be repeated after a change. That repeat only shows that nothing got worse, because the list was made from these results.

|                                | English  | Persian  |
| ------------------------------ | -------- | -------- |
| A right moment in the first 10 | 20 of 20 | 18 of 20 |
| The first result is right      | 19 of 20 | 15 of 20 |

- **Persian misses** "an old woman in a headscarf" and "a little boy in a suit". English finds both.
- **Moods,** four searches judged by eye: English was good for all four. Persian was good for a hug and for wild dancing, fair for a calm landscape and weak for laughing people.
- **Speed.** A search takes 0.13 seconds, at most 0.22. While indexing runs it took 0.12 to 0.35. When a second copy of the app was working at the same time, single searches took a second and longer. The first search after opening the app takes 3 seconds when nothing is loaded yet. The search page therefore loads the model as soon as it opens.
- **Indexing.** All 28,056 thumbnails got their vector without a failed file, at about 20 files a second. The first run was two to five times slower, because the open page counted the whole library again twice a second. Now it does so every two seconds.
- The packaged app was tried too, with and without the model. A damaged model stops only the search by picture: names can still be searched and the other steps go on.
- **Not tried:** the whole download of the model through the app. Only its smallest file was loaded this way; the rest is covered by tests with a local server.

## Phase 5: people and speech

Planned in detail in [Phase 5: people and speech](2026-12-24-phase-5-people-and-speech.md).

Speech (part 5a) is built and waits for the owner to try it, and the camera clock and date filter (part 5c) are built and not yet tried on real footage; what was built differently and not tested is in the results there.

- Faces on large frames, grouping, naming, joining and splitting.
- Correcting the clock of a camera, and then the date filter.
- `packages/speech`: tinyasr as WebAssembly in its own worker, language for each part, words with times, corrections.

**Done when:** the main people of the first film can each be found by name, and a sentence from the ceremony is found by typing part of it and starts playing there.

## Phase 6: reels and agents

- Reels with order and range, and export as JSON, CSV and OpenTimelineIO.
- `packages/mcp` from StoryPilot, on port 47661 so that both apps can run together. Only commands marked for agents are offered.

**Status: reels and agent access built, and tried with a real agent and Kdenlive.** Built before part 5c, while the owner's checks of 5a and 5b were still open.

- A reel item is a file and a range. A moment is added with its whole length; the best seconds can be taken with one press.
- Export writes a new file into `exports/` and never replaces one. Reading a reel and its exports hold no names of people.
- Cameras write a timecode into their files, and editors count from it. The timeline export therefore reads it from each video, so the drive must be connected for it.
- Removing a folder from the library also removes its items from reels.

**Not built:** paths relative to a folder. **Not tested:** other editors than Kdenlive; drop-frame timecode of a real camera. The player on the Reels page plays the moment under an item, so seconds chosen outside of that moment are not played. A small camera copy that was put in a reel before its large file was added keeps its item, but loses its picture and playback.

**Agent access.** A client in a test, and one against the unpacked build, built a 20-item reel, exported it, and could not delete it. The Claude Code setup command was not run.

- One function in the core, `runForAgent`, holds the rules, so they do not depend on which tools are listed.
- Names and spoken words are hidden until the user turns a switch on. Hidden means an agent cannot search for them either. Names in file and folder names, reel names and reel notes are not hidden.
- An agent gets 200 moment ids at a time (500 at most), the details of 40 moments and thumbnails of 12, so that an answer stays under the 50,000 characters after which Claude Code puts it aside. A reel of more than about 140 items is over that.

**With a real agent, 2026-12-26.** Claude Code, with no other tools than Shotjay's, built a 20-shot reel of 72 seconds from a copy of the test library in three minutes, without a failed call. The shots were good and in a sensible order. In Kdenlive 26.12 the exported timeline showed all 20 clips. It did only after a fix: files were named by `file://` addresses, which Kdenlive cannot read.

What it changes, all still open:

- A search answers 200 bare ids, without a score and without a way to ask for fewer.
- The details and pictures of moments do not come in the order they were asked for, and adding to a reel returns only the id of the new item.
- With one camera's clock wrong, the agent could not order shots by time. It cannot set a clock.
- Nothing marks finished films or another shoot in the same library, so the agent had to spot them by eye.
- Kdenlive makes the project as fast as the fastest clip, here 100 frames a second.
- Of the cut points in Kdenlive only the first was compared with the footage, and it was right. By its code, Kdenlive counts the frames of a camera timecode at the speed of the project, so a slower clip can start up to 0.6 s late. Not measured.

**Added on 2026-12-26: MP4.** A reel can be made into a video without an editor. The 20-shot reel above took 49 seconds on the test computer; every shot begins with the right picture, and its sound is in step. Not offered to agents yet, because an agent's app can stop waiting before a long video is done. **Not built:** stopping it, progress, music, transitions, another size or shape, the graphics card.

**Not built:** labels suggested by an agent, because no labels of a person exist yet.

**Done when:** an agent builds a 20-shot reel through MCP without opening a raw file, cannot use a command that is only for people, and the exported timeline opens in at least one free editor.

## Phase 7: marks and AI labels

Planned in detail in [Phase 7: marks and AI labels](2026-12-26-phase-7-ai-labels.md). Part 7a, the user's marks, is built. The rest is not.

- The user's own marks first: favorite, hide and correct a label. No later run changes them.
- A test on about 100 moments decides which model, which picture size and which labels are good enough.
- `packages/labeler`: a model on the computer first, then the online services of the design through the AI SDK, starting from `packages/services` of StoryPilot. Keys in encrypted storage, a test with one moment, cost estimate, limit, answers checked against a schema.
- The mood search is tested again with these labels, because the local model was only fair at joy.
- Asked for by the owner on 2026-12-26: keys for every major provider through its own protocol, and the AI command line tools installed on the computer. The tools come last, because the rules of Claude Code do not allow an app to use the sign-in of a user, and the others are not checked yet.

**Done when:** a model on the computer and one online service both label the test moments, labels of the user are untouched, the cost stays within 20 % of the estimate, and nothing is sent while the switch is off.

## Version 2: films

Planned in [Film maker](2026-12-26-film-maker.md), which also says what is built. The owner asked for it before the rest of phase 7. Its `packages/services` holds the services, keys and the limit that the AI labels need, too.

## Phase 8: first release

- ffmpeg inside the installer with its license and source link, a list of all third-party licenses, README with pictures from free footage, contributing guide.
- A full run on a clean Windows account, from the installer to an exported reel.

**Done when:** a person who never saw the app finds a shot in their own footage without help.

## Needs the owner

| When    | What                                                              |
| ------- | ----------------------------------------------------------------- |
| Phase 2 | About 5 GB free on the drive that holds the library and its cache |
| Phase 7 | A key for at least one online service, and a spending limit       |
| Phase 8 | OK to publish the repository and the release                      |
