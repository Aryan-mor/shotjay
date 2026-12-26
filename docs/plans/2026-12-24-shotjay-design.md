# Shotjay design

Date: 2026-12-24. Status: approved by the owner on 2026-12-24. The steps to build it are in the [plan](2026-12-24-shotjay-plan.md).

Shotjay is an open-source desktop app that indexes a folder of raw video and photos once, on the user's own computer. After that, finding the right shot takes seconds: by describing it, by person, by mood, by what is said or by quality.

![Icon](../../packages/ui/assets/icon.svg)

## Why

The idea comes from making a five-minute film out of about 10 hours of raw video and 6,000 photos. Most of the effort went into finding shots, not into editing. The same clips were opened again and again to look for a face, a sharp second or a moment without a camera shake, and none of that knowledge was kept.

**Success** means that the second film from the same footage needs no new search through the raw files. The user, or the user's AI agent, asks the index.

## Decisions

Made by the owner:

- The name is Shotjay, and it is open source.
- It is an Electron app. Everything we write is TypeScript, including the processing.
- It follows [ts-clean-starter](https://github.com/Aryan-mor/ts-clean-starter).
- The UI starts from [shadcn-admin](https://github.com/satnaing/shadcn-admin), with a "soft key" look.

Everything else was decided by the author. The ones that shape the product most are listed under [Calls to check](#calls-to-check).

## Goals

- Index a large folder without watching over it: it can stop, continue and survive a restart.
- Find a moment by a description, a person, a mood, spoken words, a camera or its quality, and combine these.
- Point at the **best seconds** of a long clip, not only at the clip.
- Let the user correct anything, and never lose a correction.
- Let an AI agent use the index through MCP.

## Not in the first version

- Building a film: cutting to music, color and sound work, and a finished export. That is version 2, see the [film maker](2026-12-26-film-maker.md). A reel as a plain MP4 is part of version 1.
- Cloud storage, accounts, sharing and a mobile app.
- Editing or organizing the original files.

## What would make it a failure

- It changes, moves or deletes an original file.
- It sends pictures anywhere without the user turning that on.
- A label looks certain when it is a guess.
- It needs Python, Docker or a manual model download.

## What the user can do

1. **Create a library** and add one or more folders to it.
2. **Check the color** of each camera folder (see [Color](#color)).
3. **Start indexing** and watch the progress. Search works on what is already done.
4. **Name people.** The app shows groups of the same face. The user names a group, joins two groups or removes a wrong face.
5. **Search and filter**, play a moment, and see others like it.
6. **Correct** a label, mark a moment as favorite, or hide it.
7. **Collect** moments into a reel, put them in order, and export the list.

| Page     | Content                                                     |
| -------- | ----------------------------------------------------------- |
| Library  | Folders, cameras, color profile, what is indexed or missing |
| Search   | Search field, filters, grid of moments, player with details |
| People   | Groups of faces, names, join and split                      |
| Reels    | Ordered lists of moments and their export                   |
| Indexing | Queue, progress, errors with a retry, pause                 |
| Settings | Models, AI labels and key, agent access, storage, theme     |

## The main idea: moments

A raw clip is usually one long take. Scene detection finds cuts, and a raw clip has none, so it is not enough. The unit of the index is therefore a **moment**: a stretch of 2 to 8 seconds inside a clip in which the picture stays about the same thing.

- A clip is split at real cuts and where its content changes clearly.
- A steady take without a change is still split, so that no moment is longer than 8 seconds. The split goes to the weakest second (the most shake or blur) between 4 and 8 seconds.
- A piece shorter than 2 seconds is joined to a neighbor. A clip shorter than 2 seconds is one moment.
- Moments cover the **whole clip**. Bad parts are not dropped, they get a low score and are hidden from normal results.
- Each moment gets a quality score and a **best range**: its sharpest and steadiest seconds.
- A photo is one moment without a duration.

The exact thresholds are left to the builder and are tuned on real footage.

## Indexing

Indexing has two passes. The first makes the whole library searchable early, the second adds detail.

| Pass   | Step         | What it finds                                               | With                                          |
| ------ | ------------ | ----------------------------------------------------------- | --------------------------------------------- |
| Quick  | 1. Identify  | Size, length, frame rate, camera, date, color profile       | ffprobe, camera metadata, photo headers       |
| Quick  | 2. Split     | Moments, from key frames where the file gives them reliably | ffmpeg, small pictures                        |
| Quick  | 3. Pictures  | Three color-corrected thumbnails for each moment            | ffmpeg                                        |
| Quick  | 4. Meaning   | A vector for each thumbnail, used by search                 | SigLIP 2 through ONNX Runtime                 |
| Quick  | 5. Basic tag | Indoors or outdoors, day or night, when it is clear         | Vectors compared to fixed phrases             |
| Detail | 6. Measure   | Sharpness, shake, light, flicker, loudness, best range      | ffmpeg, about five frames a second            |
| Detail | 7. Faces     | Faces, their size, and groups of the same person            | YuNet and SFace, ONNX Runtime                 |
| Detail | 8. Speech    | Where people speak, the language, the words and their times | tinyasr, tinylid                              |
| Detail | 9. AI label  | Better mood, action and a one-line description              | The service the user chose, only if turned on |

- **Copies come first.** Files with the same content, and the small versions that Sony cameras write into `SUB`, belong to one main file, and only that file gets moments. Both passes read the small version when there is one.
- The detail pass works **inside the moments** of the quick pass and never splits again. When key frames are too far apart to find the weakest second, the split goes to the middle.
- Faces are searched on frames at least 1,280 pixels wide, not on the small thumbnails, because faces in a wide shot would be lost.
- The result of a step is saved with the version of that step. When a step improves, it runs again together with every step that uses its result. A new way of splitting therefore repeats steps 3 to 7 and 9. Speech belongs to the file, not to a moment, so it stays.

### The user's work outlives a new index

Moments can change when a file is split again, so nothing made by the user depends on a moment's id.

- Corrected labels, favorites, hidden marks and confirmed faces are saved with the **file and a time range**. After a new split they go to every moment that they cover by more than half, or else to the one that they overlap most.
- A reel item is a file and a range. It never changes by itself.

### Speech

[tinyasr](https://github.com/dkaraush/tinyasr) writes down what is said, on the user's computer. It runs as WebAssembly, so nothing has to be compiled, and the model for a language is 30 to 40 MB.

- The step first finds the parts with speech and skips music and noise. The times of the words also tell the editor where a sentence can be cut.
- **The language is found first, for parts with speech that lie close together**, among the languages chosen for the library. This matters: English speech read by the Persian model came out as nonsense. A user can correct the language of a clip.
- **All languages of tinyasr can be chosen.** Each language has one recognizer file, and some files hold several languages. Only the files of the chosen languages are downloaded, and the three used last stay in memory. When detection is not sure, up to three chosen languages are tried and the one with the most words is kept. A language written without spaces cannot be compared like that, so then the guess counts.
- Chinese, Japanese, Thai, Lao, Khmer and Burmese are written without spaces. For the search by word each of their characters stands alone, so that any part of a sentence can be found.
- The user can correct the text. Corrections are kept like the other ones.
- Names of people in the library are given to tinyasr as hints.
- Text is shown as a guess until the user confirms it.

**Test on the first film's sound, 2026-12-24.** A 100-second Persian ceremony recording came back almost word for word, checked against the sentences known from the film. Two sentences had wrong words. A large Whisper model made clearly more mistakes on the same sound. In a 40-second clip with party music, tinyasr correctly wrote nothing. This is one recording, not a benchmark.

Finding laughter and clapping is left out of version 1. It can be added later as one more step.

### Rules for the queue

- The queue is stored in the database. After a crash or a restart it continues, and a half-finished step is repeated.
- A broken file is reported and skipped. It never stops the queue.
- Indexing runs in its own process, so the window stays responsive. It has a pause button and a "work gently" setting that uses fewer cores.
- Before starting, the app shows the expected time and disk space, and stops with a clear message when the disk is nearly full.

### Files that move or change

- A file is recognized by its size and a fingerprint of its beginning and end. A moved or renamed file keeps its labels. A copy, with the old file still in its place, is a file of its own.
- A changed file is indexed again, and the user's work is attached again as described above. If the file became shorter and a range is gone, the app lists what could not be placed.
- A missing drive marks its files as offline. Nothing is removed from the index, and search still shows them.

### Color

Flat "log" footage looks gray, which makes thumbnails ugly and labels worse. The index therefore corrects thumbnails and previews, never the originals.

- Sony cameras write the profile into the file. In the test footage the mark matched the real profile of the main camera, clip by clip, including where it switched between S-Log3 and Rec.709.
- DJI clips in the test had no such mark. The app shows a sample for the folder and the user picks: normal, S-Log3 or DJI flat.
- The choice belongs to a folder and can be changed for one clip.
- The order is: the choice for the clip, the mark of the camera, the choice for the folder. Without any of them the profile is unknown, and the app asks instead of guessing.

### Labels

| Group     | Values                                                        |
| --------- | ------------------------------------------------------------- |
| Mood      | joyful, tender, calm, energetic, romantic, funny, solemn, sad |
| Shot size | detail, close-up, medium, wide, aerial                        |
| Movement  | still, slow, fast (from step 6)                               |
| Place     | indoor or outdoor, day or night                               |
| Action    | Free words, at most five                                      |

- A label stores its **source**. When sources disagree, the order is: user, agent, AI, measured, local model. No later run changes a label by the user.
- Mood is a judgment. The UI shows model labels in a lighter style than labels confirmed by the user.
- The fixed values live in one file and are translated in the UI, not in the database.

### AI labels

An AI model that understands pictures writes the better labels and a one-line description. **The user chooses the service**, as with the voice in StoryPilot, and the code uses the [AI SDK](https://ai-sdk.dev) in the same way.

| Service                                                     | Needs                                                                | Pictures leave the computer     |
| ----------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------- |
| On this computer                                            | A program such as Ollama or LM Studio                                | No                              |
| OpenRouter                                                  | A key                                                                | Yes                             |
| Google Vertex AI                                            | A service account                                                    | Yes                             |
| Google AI Studio                                            | A key                                                                | Yes                             |
| OpenAI                                                      | A key                                                                | Yes                             |
| Anthropic                                                   | A key                                                                | Yes                             |
| Other                                                       | An address in the OpenAI, Anthropic or Google style, and maybe a key | Yes                             |
| A command line tool, such as Claude Code, Codex or OpenCode | The tool on this computer, signed in                                 | Yes, unless its model runs here |

- **Command line tools.** An AI tool that is already installed can write the labels with the sign-in it has, so no key is typed into Shotjay. It runs with its own access to files and commands turned off: it only sees the pictures it was sent and answers. Asked for by the owner.
- **Off at first.** Keys are encrypted with the operating system's key storage, never reach the UI again, and go only to the service they were saved for. Plain http is allowed only on the same computer.
- **A test before the start.** One picture is sent to check that the model understands pictures and answers in the right form. The user sees the result.
- For a service outside the computer, turning it on says plainly that thumbnails leave the computer. Names of people and spoken words are not sent, and the text says so.
- Only moments above a quality limit are sent, as small pictures, several in one request when the model can do that.
- The app shows the expected number of requests first, and the cost when the price is known. It stops at a limit the user sets.
- The answer must match a schema. An answer that does not is asked for once more, then dropped, and the local tags stay.
- **Descriptions are saved in English**, whatever the language of the UI, so that every library works the same way.
- A label remembers which service and model wrote it. The user can label again with another model.

## Search

- **By sentence.** The sentence becomes a vector and is compared with all thumbnails. This runs on the computer.
- **By word.** Before saving and before searching, Persian text is made uniform: Arabic ي and ك become ی and ک, and half-spaces become spaces. Without this, SQLite missed those words in a test. Spoken words, descriptions, actions, file names and names of people go through SQLite full-text search. A result found by speech starts playing at that sentence. Until phase 5 there are only names of files, folders and cameras, which are compared in memory.
- **By picture.** The user chooses or drops a picture of their own. Its vector is compared like the one of a moment. The picture is only read, and agents cannot use this, because it reads a file outside the library.
- **By filter.** Person, mood, shot size, camera, date, length, quality, favorite.
- Results from sentence and word are merged into one ranking. A name in the sentence, such as "Sara laughing", becomes a person filter that the user can remove.
- Each result says why it matched: person, label, spoken words or picture.
- Hidden moments do not show unless asked for. Moments of low quality come later but are not left out, because a dark dance floor can be all there is of a party.
- **Mood words count as a mood.** The sentence model is weak at moods, above all in Persian. A small word list turns words such as "joyful" or «شاد» into English phrases for that mood, which it knows better. The rest of the sentence is searched as usual, and both decide the order. The app shows the mood it understood, and the user can take it back. A mood does not leave anything out until phase 7 brings labels that are good enough for a filter.
- **Each language is corrected.** Persian sentences pulled the same few pictures to the top, whatever they said. The search therefore subtracts how well a picture fits general sentences in that language. The strength is tuned on the private test.

### Search test

Run on 2026-12-24 with 304 pictures from the test footage and SigLIP 2 base. The right answers were written down before the model ran. Most searches had one to seven right pictures.

|                                            | English  | Persian  | Persian, corrected |
| ------------------------------------------ | -------- | -------- | ------------------ |
| A right picture in the first 10 (mark: 14) | 20 of 20 | 19 of 20 | 19 of 20           |
| The first result is right                  | 20 of 20 | 15 of 20 | 18 of 20           |
| Right pictures found in the first 10       | 58 of 60 | 47 of 60 | 49 of 60           |

- **Persian works for things and places** without a translation. The correction fixed one miss and caused another, so it needs tuning on more searches.
- **Four mood searches were judged by eye.** English was good for a hug, a calm landscape and wild dancing, and fair for joy. Persian was wrong for three and partly right for dancing, which became good with the correction.
- **Speed.** About 6 ms for a picture on the graphics card and 92 ms on the processor. A search sentence takes 20 ms.
- **Electron.** The model ran on the graphics card with DirectML in a utility process of Electron 45, while the window's own process never stalled for more than 60 ms.

## Agent access (MCP)

The index is most useful when an agent can plan a film with it. Everything the user can do with saved data is a command, as in StoryPilot. Here each command also says whether **agents may use it**, and only those become MCP tools.

| Agents may                                    | Only a person may                              |
| --------------------------------------------- | ---------------------------------------------- |
| Search and read the details of a moment       | Add or remove folders, delete a library        |
| Look at its thumbnails                        | Change keys, AI labels, limits or agent access |
| Create, change and export a reel              | Delete a reel                                  |
| Suggest labels, saved with the source `agent` | Name, join or split people                     |

- The server runs inside the app on this computer only, is off at first and needs a key.
- **An agent can pass on what it reads.** If it uses a cloud model, thumbnails, names and spoken words leave the computer. Turning on agent access says this as plainly as the switch for AI labels. Names and spoken words are hidden from agents until the user allows them; hidden words cannot be searched for either.
- An export by an agent goes only to the library's `exports/` folder.

## Export

A reel exports as:

- **JSON**, with every detail, for scripts and agents.
- **CSV**, for a spreadsheet.
- **OpenTimelineIO**, so an editor can open it as a timeline. Which editors read it correctly has to be checked while building.
- **MP4**, a rough video made with ffmpeg: the shots one after another with their own sound, in 1920×1080, at the frame rate of most of the footage. It is for watching and sharing. Music, cuts to the beat and transitions stay version 2. Only a person can start it.

Each row of JSON and CSV has the file, the start and end, the frame rate and the best range. Paths are absolute. The user can choose paths relative to a folder.

## Architecture

```
Window (React) ──┐
MCP server ──────┼─> core (commands, search, queue) ─> SQLite
                 │              │
                 │              v
                 │     indexer process ─> ffmpeg, ONNX Runtime, tinyasr
                 └── thumbnails and previews (read only)
```

| Path               | Job                                                               |
| ------------------ | ----------------------------------------------------------------- |
| `apps/desktop`     | Electron window, preload, UI, and starting the indexer process    |
| `packages/core`    | Commands, search, queue rules. No Electron. The only writer       |
| `packages/db`      | Tables, queries, migrations                                       |
| `packages/media`   | ffprobe and ffmpeg: identify, split, measure, thumbnails, preview |
| `packages/vision`  | Models: vectors, faces, basic tags, model download                |
| `packages/speech`  | Speech, language, words and times with tinyasr                    |
| `packages/labeler` | AI labels: services, prompt, schema, limit                        |
| `packages/mcp`     | Offers the commands to agents                                     |
| `packages/ui`      | Components, theme and icon. No app logic                          |

A package is created only when its first code lands.

**Only the core writes to the database.** The indexer process gets a job, returns the result, and the core saves it in one transaction. A crash in a model or in ffmpeg cannot leave half a result.

### What comes from StoryPilot

[StoryPilot](https://github.com/Aryan-mor/storypilot) is the owner's app with the same base, so these parts are **copied** and adapted, not written again: the monorepo setup, `packages/ui` with the soft-key theme, the command pattern, the database helpers with their migrations, the MCP server and the window shell. They are copied and not shared, because a shared package would tie two young projects together. The shadcn-admin license file is copied with them.

### Technical choices

| Part          | Choice                               | Reason                                                                                                                                                                         |
| ------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Database      | SQLite built into Node, with Drizzle | Nothing to compile for Electron, already used in StoryPilot, has full-text search. Drizzle is pinned to `1.0.0-rc.6` as there, because the stable version has no driver for it |
| Vector search | Plain comparison in memory           | 20,000 vectors took 22 ms, so an extra database extension is not needed                                                                                                        |
| Models        | ONNX Runtime for Node                | Uses DirectML on Windows, CoreML on macOS and CUDA on Linux, with a CPU fallback                                                                                               |
| Faces         | YuNet (MIT) and SFace (Apache 2.0)   | The well-known InsightFace models are for non-commercial research only                                                                                                         |
| Search model  | SigLIP 2 base (Apache 2.0)           | Multilingual. Pictures about 190 MB and text about 280 MB in the smaller formats                                                                                               |
| Speech        | tinyasr (GPL-3.0)                    | Good Persian in the test, small, runs as WebAssembly inside Node                                                                                                               |
| Video         | ffmpeg as a separate program         | Does the splitting, measuring and thumbnails                                                                                                                                   |

- **Models are downloaded on first use**, after the app says the size and source. Each file is checked against a known checksum.
- **ffmpeg.** While developing, the app uses the ffmpeg on the computer. The first public release **includes** it, so users install nothing. Because Shotjay is GPL-3.0, it can be a full build with x264 for previews and `vidstabdetect` for measuring shake.
- **tinyasr is new.** Its first version is from November 2026. One exact version is used, its files are checked against known checksums, and it sits behind a small interface in `packages/speech` so that it can be replaced.
- **Preview.** Many camera files, such as 10-bit 4:2:2, may not play in Electron. The app makes a small preview of a moment when it is first played and keeps it in a cache with a size limit.

### Data

| Table           | Content                                                                         |
| --------------- | ------------------------------------------------------------------------------- |
| `sources`       | Added folders                                                                   |
| `folder_colors` | The color profile the user chose for a folder                                   |
| `files`         | Path in the source, fingerprint, camera, technical details, color profile, copy |
| `moments`       | File, start, end, best range, scores. Made by the index, can be replaced        |
| `frames`        | Thumbnail of a moment, and from phase 4 on its vector                           |
| `speech`        | File, start, end, language, words with their times                              |
| `labels`        | Moment, group, source and value. Confidence comes with the AI labels            |
| `user_marks`    | File, range, and what the user or an agent said: label, favorite or hidden      |
| `people`        | Name, cover face                                                                |
| `faces`         | File, time, position, vector, person, whether the user confirmed it             |
| `reels`         | Name and note                                                                   |
| `reel_items`    | Reel, order, file and range                                                     |
| `jobs`          | File, step, step version, state, error, how long it took                        |
| `library`       | What counts for the whole library, such as whether the queue is paused          |

- One library is one folder with `library.sqlite`, `thumbs/`, `cache/` and `exports/`. By default it is in the app's own data folder, and the user can choose another place.
- It is **not** written into the footage folder by default, because such folders are often read-only, on a slow drive or handed to others.
- Times are stored in milliseconds and frame rates as a fraction, because phones and drones use rates such as 59.94.

### Privacy and safety

- The app opens original files for reading only. No code path writes into a source folder.
- With AI labels and agent access off, the only network use is the model download and a check for updates that can be turned off.
- Face data is personal. It stays in the library folder, and one button deletes all of it.
- The repository contains no private pictures or names. Tests use small generated clips and freely licensed photos.

## Look

- Soft keys: raised, softly shaded controls that press in. The tokens come from StoryPilot (`shadow-key`, `shadow-key-pressed`, `shadow-panel`), in light and dark.
- Shotjay gets its own accent, the orange of the kept frame in the icon, on a warm gray instead of StoryPilot's cool gray.
- The UI text is English first. The layout works right to left from the start, so Persian can follow.
- A first sketch is in [look-sketch.png](../assets/look-sketch.png). It shows the direction, not the final layout.

## Measured on the test footage

Measured on 2026-12-24 on the owner's computer (RTX 4070 Laptop). The rest are estimates.

|                                    | Value                                                         |
| ---------------------------------- | ------------------------------------------------------------- |
| Footage                            | 1,039 videos, 10.4 hours, 340 GB, and about 6,260 photos      |
| Of these, 10-bit 4:2:2             | 381 videos, 1.6 hours                                         |
| Quick pass, 4K 8-bit               | About 25 times faster than playing (315 MB/s from the disk)   |
| Quick pass, 4K 10-bit 4:2:2        | About 3 times faster than playing                             |
| Quick pass, all videos (estimate)  | About 50 minutes for reading, plus the models                 |
| Detail pass, all videos (estimate) | Several hours: 7.6 times faster than playing in the best case |
| Speech to text                     | 4 to 9 times faster than playing, on one processor core       |
| Searching 20,000 vectors           | 22 ms                                                         |
| Moments (estimate)                 | About 6,000, plus the photos                                  |
| Library size (estimate)            | Under 1 GB, without the preview cache                         |

The quick-pass speeds come from seven clips that had not been read before, one after another. On a slow external drive the disk sets the pace, because the whole file is read even when only key frames are used.

## Approaches considered

| Approach                              | For                                              | Against                                                           |
| ------------------------------------- | ------------------------------------------------ | ----------------------------------------------------------------- |
| **TypeScript only** (chosen by owner) | One language, one set of rules, a simple install | Fewer ready-made AI tools. The existing Python scripts are ported |
| TypeScript window, Python engine      | The widest choice of AI libraries                | A much larger install, two languages, harder to contribute to     |

## Order of work

Each step ends with something that can be checked.

1. **Search test** (done). See [Search test](#search-test).
2. **Shell.** Monorepo, window, theme, icon, empty pages, checks in CI on Windows, macOS and Linux.
3. **Library.** Add a folder, identify files, color profile, queue with pause and restart.
4. **Moments.** Splitting, measuring, thumbnails, the grid and the player.
5. **Search.** Vectors, words, filters and basic tags.
6. **People and speech.** Faces, groups and names. Speech, language and search by spoken words.
7. **Reels and agents.** Lists, export and MCP.
8. **AI labels.** Choice of service, test, cost estimate and limit.
9. **First release.** Installer for Windows, README, contributing guide. macOS and Linux builds are offered as untested until someone tries them.

**Version 2** adds making the film: cutting to the beat, color, sound and export. Working Python scripts for these exist from the first film and are the reference for the port.

## How we know version 1 works

- The full test footage is indexed overnight without help, and a forced restart in the middle loses no finished work.
- For 20 written searches, a fitting moment is among the first 10 results at least 16 times. The shots chosen for the first film serve as a private answer list and stay outside the repository.
- The size, date and content fingerprint of every original file are the same before and after.
- A sentence spoken in the footage is found by typing part of it.
- A corrected label is still there after indexing again.
- An agent builds a 20-shot reel through MCP without opening a raw file.

## Risks

- **Persian search is weak for moods.** Mood words are searched with English phrases, as described above.
- **Mood labels will sometimes be wrong.** They show their source, are easy to correct, and are only one of several ways to find a moment.
- **Faces in dark or moving party scenes** will be missed or grouped wrongly. Joining and splitting groups must be quick.
- **Speech in a loud room** will be missed or wrong. The test used a clean recording.
- **Camera files differ a lot.** Unknown formats are reported, and a small list of tested cameras is kept in the README.
- **10-bit 4:2:2 video is slow**, about eight times slower than 8-bit in the test. The time shown before indexing must take this into account.

## Calls to check

Decided by the author and approved with this document:

1. **License: GPL-3.0**, not MIT as first proposed. tinyasr and its models are GPL-3.0, so an app shipped with them must be too. The owner's app kino already uses this license. Staying with MIT would mean leaving tinyasr out.
2. **The library is not saved next to the footage** by default.
3. **Agent access (MCP) is part of version 1**, because it makes the next film cheap to plan.
4. **AI labels are off at first.** The user chooses the service: on the computer, OpenRouter, Google Vertex AI, Google AI Studio, OpenAI, Anthropic or another one. Asked for by the owner.
5. **Speech to text is part of version 1**, with tinyasr as suggested by the owner. Finding laughter and clapping is left out.
6. **Windows first.** macOS and Linux are built but untested.
7. **Export as OpenTimelineIO**, besides JSON and CSV.

## Left to the builder

Thresholds for splitting and quality, the prompts, table columns, component structure, and the merging formula for search results.
