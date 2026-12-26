# Phase 5: people and speech

Date: 2026-12-24. Details of phase 5 of the [build plan](2026-12-24-shotjay-plan.md), which follows the approved [design](2026-12-24-shotjay-design.md). Written so that someone who did not see the earlier work can start.

**Status: 5a built, waiting for the owner to try it. 5b built, being tried on a copy of the test library.** 5c built, tried with made-up clips and the queries on a copy of the library. Phases 0 to 4 are done. Update this line and the results below while you work.

## Goal

A user finds a person by name and a sentence by typing a part of it. Everything runs on the user's computer.

**Done when**, tested in the packaged app on the owner's full library:

1. Each main person of the first film can be found by name.
2. A sentence from the ceremony is found by typing a part of it, and starts playing there.
3. A date filter gives the right moments after the clock of a camera was corrected.
4. The search test of phase 4 is not worse: 20 of 20 in English and 18 of 20 in Persian. A search still takes less than half a second.
5. All checks under [Before a part is called done](#before-a-part-is-called-done) pass.

## Before you start

Read `AGENTS.md`, `docs/rules/`, the design and the results of phases 3 and 4 in the build plan. Then look at the code in the table.

| What you need                             | Where it is                                                                             |
| ----------------------------------------- | --------------------------------------------------------------------------------------- |
| Steps, their versions and order           | `packages/db/src/jobs/job-schema.ts`                                                    |
| What a step does with a file              | `packages/core/src/indexing/steps.ts`                                                   |
| Typed tasks of the indexer process        | `packages/core/src/indexing/tasks.ts`, `run-task.ts`                                    |
| Queue, and steps that wait for a model    | `packages/core/src/indexing/queue.ts`, `possible-steps.ts`                              |
| Starting and stopping processes           | `packages/core/src/indexing/worker.ts`, `apps/desktop/src/main/library/start-worker.ts` |
| Download with checksum and continuation   | `packages/vision/src/model/`                                                            |
| ONNX with DirectML and processor fallback | `packages/vision/src/encode/model.ts`                                                   |
| Search, ranking, reasons                  | `packages/core/src/search/`                                                             |
| Uniform Persian text                      | `packages/core/src/search/uniform-text.ts`                                              |
| Quickest place to read a file from        | `packages/db/src/files/reading-places.ts`                                               |
| A fake model for tests                    | `packages/core/src/test-model.ts`, `test-library.ts`                                    |
| Pages, search field, filters, player      | `apps/desktop/src/renderer/src/features/`                                               |

### What earlier phases taught

- **Measure on real footage before building the screen.** Several ideas that looked right failed on the full library, such as labels for moods and shot sizes.
- **The open page can slow the indexing down.** Counting the whole library twice a second made one step up to five times slower. Data that changes often is loaded at most every two seconds.
- **Long films break small assumptions.** A film of an hour has thousands of thumbnails, so files are read in parts.
- **A broken model must not stop the rest.** The step waits, the reason is shown, everything else goes on.
- **DirectML cannot do two runs of one session at once.** `createModel` already puts them in a row.
- **An existing library is upgraded, not indexed again.** `addMissingEmbeds` gives old files their job for the new step.

## Order of the work

Three parts. Each one ends with something the owner can try, so stop after each and report.

| Part | Content             | Why in this place                                   |
| ---- | ------------------- | --------------------------------------------------- |
| 5a   | Speech              | The risk is low: tinyasr was tested on this footage |
| 5b   | People              | The largest part, with the most unknowns            |
| 5c   | Camera clock, dates | Small, and independent of the other two             |

### Shared groundwork, done with 5a

1. **Several models.** `createModelStore` knows one model now. Let the app keep one store for each: `search`, `speech` and `faces`. `possibleSteps` asks the store that a step needs.
2. **Model card.** `ModelCard` gets a title, a reason and a size from the outside. Each model is downloaded only after a click, with its size and source shown.
3. **Missing jobs.** Replace `addMissingEmbeds` with one function that gives every split file its missing jobs, for all content steps that fit its kind.
4. **The steps after this phase:** `identify`, `split`, `embed`, `measure`, `faces`, `speech`. `embed` stays early, because it makes the library searchable.
5. **A failed step does not hold others back.** Check that a failure in `faces` leaves `speech` running, also in the estimate.

## Part 5a: speech

### Known facts

- [tinyasr](https://github.com/dkaraush/tinyasr) is GPL-3.0, like Shotjay. It has no npm package and no releases, so pin a commit. Tested files are the same as in commit `39021c5372df3d311c9968583c60331e03ab097b`.
- One WebAssembly module holds speech recognition (`tinyasr_*`) and language detection (`tinylid_*`). It needs one import: `env.now`, the time in seconds.
- Input is mono sound, 32-bit float, 16 kHz. The answer is a list of `{ text, start, end }` in seconds, one entry for each word.
- For files use `tinyasr_file_new`, `_push`, `_next` and `_finish`. It takes **exactly one language** and never guesses.
- `tinylid_detect` picks one of several given languages. It hears only the first 30 seconds of speech, so call it for each part with speech. Call `tinylid_set_vad` first, so that it leaves out music and noise.
- Module functions that return text give a pointer that is valid only until the next call.

| File                        | Size in bytes | SHA-256                                                            |
| --------------------------- | ------------- | ------------------------------------------------------------------ |
| `web/tinyasr.wasm`          | 885,977       | `feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7` |
| `web/tinyasr-relaxed.wasm`  | 881,201       | `02f5b68c069a71596817992adfdfeb1657e979b39fdb9463c48ecbef7acf1e1d` |
| `models/fa.tzf.gz`          | 35,815,700    | `aaec798b1752cac92070a21f76ade1eb5773d118990345006f92891978a81514` |
| `models/silero_vad.onnx.gz` | 1,936,861     | `4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13` |
| `models/tinylid.bin.gz`     | 3,878,012     | `3c5a84e8ef21c8245f07a9fe1f3ea2c0bf1366b2a2db7ecc26668d491ecf8e79` |
| `models/en-fa.tzf.gz`       | 30,111,631    | `026ec5da9f9eede7619f2c18e1fe2766a389dd6368f998572d2edc7cb9e36411` |

Several files hold English: `en-fa`, `en-es-it-pt` and `en-ru-uk` were seen. The `fa` file is the tested one. `en-fa` (30,111,631 bytes) would be one file instead of two, so compare both on the same Persian recording first.

### Steps

1. **Measure first.** With a script outside the repository, run 20 clips: ceremony, talking, party music, wind, silence. Write down the speed, the text, the language found and what was wrongly heard in music. Decide the languages file and the thresholds from this.
2. **`packages/speech`.** Loading the module, language detection and recognition behind a small interface, so that tinyasr can be replaced. The two `.wasm` files go into the package with their license. They are code, so they are part of the app and are not downloaded. The models are downloaded.
3. **Sound.** `packages/media` gets a function that reads the sound of a file as mono 16 kHz in parts. The `measure` step reads sound at 8 kHz, which is too low to share.
4. **A process of its own.** Recognition blocks the JavaScript thread for seconds. In the indexer it would hold up every other task, so start a third worker from the same file as the other two, with below-normal priority. One file at a time.
5. **`speech` step,** for videos with sound:
   - Find the parts with speech, and join parts with a short pause.
   - Find the language of each part among the languages of the library.
   - Recognize each part, and save sentences: a new one starts after a pause of 0.6 seconds or at the end of a sentence.
   - Save the version of the step. The result belongs to the file, so a new split does not repeat it.
6. **Tables.**
   - `speech`: id, file, start, end, language, text, words with their times as JSON.
   - `speech_text`: an FTS5 table over the **uniform** text, with prefixes. FTS5 works in the SQLite of Electron 45.8.2; this was tried with Persian text. Drizzle cannot describe such a table, so write that migration by hand. Keep it equal to `speech` in the same transaction.
   - `speech_marks`: corrections of the user, by file and time range, so that they outlive a new run.
7. **Languages.** A setting of the library: the languages that are spoken in it. Default: Persian and English. The card for the download shows them, because each language can need another file.
8. **Search.** Typed words are also looked up in `speech_text`: all words, each may be the beginning of a word, exact phrases first. The reason is `speech`. A hit belongs to the moment that contains the start of the sentence.
   - An exact phrase of two or more words goes above results by picture. A single word gets a small bonus, because it can also describe a picture.
   - Tune this with the 20 searches of phase 4, which must not get worse.
9. **Screens.** A tile that was found by speech shows the sentence. The player starts at the sentence and lists what is said in the moment; a click jumps there. The text can be corrected, and its language can be changed, which recognizes that part again. Text is marked as a guess until the user corrects or confirms it.
10. **Commands:** `speech.read` (agents may), `speech.correct`, `speech.set-language` and `library.set-languages` (only a person).

**Check:** the sentence from the ceremony, ten more sentences chosen from what is heard and not from the recognized text, five clips with music only (they should give no text), and one English part.

## Part 5b: people

### Known facts

Models from [OpenCV Zoo](https://github.com/opencv/opencv_zoo), looked up at commit `48b10fa505aeb51fbd127fc60a5c660040e823b7`. They are stored with Git LFS, so download them from `media.githubusercontent.com` and not from `raw.githubusercontent.com`.

| File                                  | License    | Size in bytes | SHA-256                                                            |
| ------------------------------------- | ---------- | ------------- | ------------------------------------------------------------------ |
| `face_detection_yunet_2026may.onnx`   | MIT        | 229,738       | `ebafce4e3c118d6554634be5c27ab333b4c047a9a8c3faf1d7cf93101c22f0f0` |
| `face_recognition_sface_2021dec.onnx` | Apache 2.0 | 38,696,353    | `0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79` |

- YuNet of May 2026 takes pictures of any size and finds faces of about 10 to 300 pixels. In a larger picture, a close-up can be bigger than that, so run it on a smaller copy too and join the results.
- OpenCV does the work around the models, and Shotjay has no OpenCV. Write these small parts in TypeScript from the OpenCV source: decoding the output of YuNet, removing double boxes, and turning a face upright by its five points to 112 by 112 pixels for SFace.
- OpenCV calls two faces the same person from a cosine similarity of 0.363. That is for comparing two pictures. Groups need a stricter value.
- The small copies that Sony cameras write are at least 1,280 pixels wide in nearly all cases of the test footage, so they are large enough and quick to read.

### Steps

1. **Measure first.** With a script outside the repository, find faces on about 500 pictures: close-ups, wide shots, party light, veils, sunglasses, black and white. **Compare the vectors with those of OpenCV in Python** on the same faces; the cosine must be above 0.99, or the turning is wrong. Then choose the least face size and the group threshold by looking at the groups.
2. **`packages/vision/src/faces`.** Finding faces, turning them upright and the vector, on the graphics card with the processor as fallback.
3. **`faces` step,** for videos and photos: read the frames at the times of the thumbnails (table `frames`), at least 1,280 pixels wide, with corrected colors. Photos are read at up to 1,920 pixels, turned the right way. Use the quickest reading place that is wide enough.
   - Save each face with its box, score, size, sharpness and vector, and a small picture of it.
   - Faces below the least size are not saved.
4. **Tables.**
   - `people`: id, name (empty until the user gives one), cover face, whether it is hidden.
   - `faces`: id, file, time, box, score, vector, person, whether the user confirmed it.
   - `face_marks`: what the user said, by file, time and box: this is a person, or this is not that person. The groups can be made again from these at any time.
   - Pictures of faces go to `faces/<file>/` in the library, so that they can all be deleted.
5. **Groups.** Written as plain functions without the database, so that they can be tested with made-up vectors:
   - Large sharp faces make the groups. Small or blurred ones only join a group that already exists, or stay without one.
   - A new face joins the best group above the threshold. After all files are done, groups that are close enough are joined.
   - **Never join two people with different names by itself, and never move a confirmed face.**
   - Two faces in the same picture are never the same person.
   - Do this in the background and in parts. A wedding can have tens of thousands of faces, so do not compare all with all on the main thread.
6. **People page.** Largest groups first, with a cover, a name field and the number of moments. Groups with fewer than five faces are behind "Show more". Inside a group: all faces, "Not this person", "Split off" for several chosen faces, and "Join with". Each of these can be undone right after it.
7. **Search.** A filter for one or more people; several names mean that all of them are in the moment. A name typed in a sentence becomes a chip that can be removed, like the mood words now, and the rest is searched as usual. Persian and English spellings are compared as uniform text. The reason is `person`.
8. **Player.** Shows who is in the moment. A click on a name opens the search for that person.
9. **Privacy.** Faces are only searched after the user clicked the download of the face model, and that card says what is saved and where. Settings gets "Delete all face data", which removes the tables, the pictures and the names after a question, and switches the step off until the user turns it on again. Nothing about people is offered to agents before phase 6 decides about names.
10. **Commands:** `people.list`, `people.read`, `people.rename`, `people.join`, `people.split`, `people.remove-face`, `people.delete-all`. For now `agents: false` for all.

**Check:** name the main people of the first film. For each one, look at 50 random moments of the results and count the wrong ones (goal: at most 5), and look for 20 moments where the person is known to be, in at least five different clips (goal: at least 14 found). Report every person who misses a goal. Do not change the threshold for one person only.

## Part 5c: camera clock and dates

In the test footage one camera is about four years behind, and one drone wrote local time as world time. A date filter without a correction would hide the right moments.

1. **Table `camera_clocks`:** source, camera, difference in milliseconds. `files.capturedAt` keeps what the camera wrote. The difference is added when it is read, in one place, like `effectiveProfile` does for colors.
2. **Library page.** Each source lists its cameras with the first and last date. "Correct the clock" shows one picture of that camera and asks when it was really taken. The app works out the difference and shows the new first and last date before it is saved.
3. **A hint** when the dates of one camera lie more than 30 days away from all others in the same source. It only suggests, it never corrects by itself.
4. **Date filter** in the search: from and to. Files without a date are left out when it is set, and the page says how many.
5. The facts in the player show the corrected date and say that it was corrected.

**Check:** correct the camera that is behind, filter by the day of the event, and find moments from every camera that was there.

## Decisions made in this plan

Made by the author, to be changed by the owner at any time:

- Speech comes before people, because its risk is lower.
- The WebAssembly files are part of the app, and the models are downloaded.
- Speech gets a process of its own.
- Persian and English are the default languages.
- Finding faces starts only after a click, because face data is personal.
- Names and faces are closed to agents until phase 6.

## Not in this phase

Laughter and clapping, who is speaking, AI descriptions, labels for shot size, reels and agent access. Phase 4 left two Persian searches that fail ("an old woman in a headscarf", "a little boy in a suit"); phase 7 can test whether descriptions fix them.

## Rules while working

- **The footage is read-only,** and the owner's own library is not for tests: work on a copy of it.
- **No private data in this repository:** no pictures, names, paths or sentences from the footage. Test data and judged answers stay outside. Tests use made-up vectors, made-up sound and a fake model.
- **Ask before each download,** with file, source and size.
- **Commit or push only when the owner asks.** Nothing is committed yet. Commits and pull requests do not mention an AI as author.
- Look up the current docs of a library before using it.

### Before a part is called done

- `pnpm lint`, `pnpm check-types`, `pnpm format:check`, `pnpm test` and `pnpm build` pass.
- The new step ran over a copy of the full library without a failed file. Its costs are measured and written into `packages/core/src/estimate/costs.ts`.
- An older library was opened and got only the new work.
- The app was closed in the middle of the new step and went on after opening it again.
- The packaged app was used, with the model, without it and with a damaged one. Light, dark and right to left were looked at.
- The search is still quick while the new step runs.
- Judging happened by a rule that was written down before looking at the results.
- `AGENTS.md`, `README.md`, the design and the build plan say what was built, what was built differently and what was not tested.

## Results

### 5a, measured first (2026-12-24)

20 clips of the test footage, chosen by name and loudness, on a laptop with 20 threads. The judging rule was written before the runs. The reference is Whisper large-v3-turbo, so the numbers are agreement with Whisper, not correctness.

|                              | `fa`  | `en-fa` | `fa`, first channel only |
| ---------------------------- | ----- | ------- | ------------------------ |
| Words of the reference found | 67.0% | 66.7%   | 65.6%                    |

- **One file for both languages:** `en-fa`, 30 MB. It is within the 2 points of the rule. It was much worse than `fa` on one quiet clip and better on others.
- **Sound** is the mono downmix.
- **Speed** of `en-fa` on a warm process: about 9 times faster than the sound plays. The relaxed build is about 25% quicker but did not give exactly the same text, so by the rule the plain build is used.
- **Music:** five loud clips without speech gave no words. One clip with singing gave the sung words.
- **Language:** on single parts, detection often says English for Persian speech. With parts joined (at most 10 seconds apart, about 25 seconds of speech) long and clear Persian groups mostly score 0.8 or more (some score far lower, one was taken for English), and the real English of the one English clip 0.46 in its first group and 0.14 in its second. Groups below 0.3 are uncertain.

What it changes in step 5: the language is found for joined parts, not for each part. Below 0.3, a group takes the language of the nearest sure group of the file, or else the first language of the library. Each group is then recognized on its own.

### 5a, built (2026-12-24)

The whole pipeline on the same 20 clips: 65.9% of the reference words (66.7% in the first measurement), the English clip found as English, about 15 times faster than the sound plays.

**Phrases.** Of 559 pieces of 2, 3 and 5 words taken from the reference, a sentence held all words for 48.8% with a pause of 0.6 s, and 53.3% with 2.5 s. That is less than the 5 points that the rule asked for, so the pause stayed. Allowing one missing word would find 66.5%. It is not built.

**What was built differently.**

- One model file for Persian and English, and one build of the WebAssembly module.
- Joined parts, not single parts, get a language. When detection is not sure, each language is tried and the one with more words is kept.
- A change of the languages of the library does not listen again to files that were already heard.

**The whole library, on a copy.** An existing library got only the new step. 693 videos with 10.9 hours of sound took 73 minutes (about 9 times faster than the sound plays), with no failure. Closing the app in the middle and opening it again went on where it stopped. 1,224 Persian sentences in 242 files and 160 English ones in 11 files were written down; the English texts read as English, and were not checked by ear. The costs in the estimate are now from this run; during it, the first estimate (89 minutes) was made with provisional costs. They were measured with no other step running.

**Search.** The 20 searches of phase 4 give the same result as before: 20 in English, 18 in Persian. While speech ran, the median search took 0.54 s instead of 0.14 s, which misses the goal of half a second.

**Packaged app.** With the speech model, sentences are written down, a phrase finds its moment and playback begins there. Without the model and with a damaged one, the other steps run and the speech jobs wait. Confirming, correcting and removing a sentence work, and a sentence that gives no words in the other language stays as it is, with a message. Light, dark and right to left were looked at.

**Not tested.** The download of the speech model through the app, with stopping and going on. Listening to the results: what was written down is compared with another recognizer only. The check with the sentence from the ceremony and ten more sentences chosen by listening, which the owner does.

### 5b, measured first (2026-12-24)

550 pictures of the test footage (250 photos, 300 video frames), at up to 1,920 pixels with corrected colors, chosen at random.

- **Same as OpenCV.** With the same five points, the vectors of all 2,786 faces have a cosine of 1.0000 with those of OpenCV 5.0 in Python. On the whole picture, the detector gives the same faces too. Faces found on the smaller copy (4% of all) have their own points, so they differ.
- **Face sizes.** The median face is 47 pixels wide. Saved are faces from 32 pixels.
- **Making groups.** Only faces from 40 pixels, with a score of at least 0.85, a sharpness of at least 5 and a nose no further than 0.4 from the middle of the eyes make groups. Without this, hands, flowers and backs of heads made groups of their own, and profiles of different people ran together. Other faces only join a group of three or more.
- **Threshold:** 0.42, as the average likeness of a face to a group.

### 5b, built

The `faces` step, the tables, the grouping (with a last pass that tries the left faces again and joins close groups), the People page (name, join, split, "Not this person", hide, undo; several unnamed groups can be chosen to join or hide them at once), search by name in the search box and as a filter, the names in the player, and "Delete all face data" in Settings. The thresholds above were tuned on pictures of the same library that judges them.

- Frames are the places of the thumbnails, at up to 1,920 pixels, read from the original or a copy of at least 1,280 pixels.
- Groups that may be the same person (the average faces have a cosine of 0.55 or more) are asked about on the People page: "Same person" or "Different". Checked by looking at pairs: from 0.7 nearly all are right, from 0.5 to 0.6 they are mixed. So nothing is joined on this measure without the user.
- The last pass joins named groups first, never a hidden one, and ignores up to 2% of shared pictures.
- Undo takes back the last change only.
- Closing the app while a long video is searched loses the work on that video, like the other steps.

### 5b, how the whole library is judged

Written before the run. For each of the 10 largest groups, 50 random faces are looked at, and those of another person are counted. The goal is at most 5 for each group. The check by name of the plan, with moments where a person is known to be, is the owner's.

**Result, 2026-12-25** (132,937 faces, 3,194 groups, after the last pass): all 10 largest groups are inside the goal. The worst had about 4 of 50 that were another person or no face, the others 0 to 2. Judged by eye by the agent; the owner's check by name is still open. The names the user typed all survived the last pass.

**Speed on that library.** The People list took 3.3 s and the suggestions 8 s. An index that holds what the list counts, reading only the marked files again, and comparing the pictures of two groups only when they look alike brought the real functions to about 0.2 s and 1.2 s (measured outside the app).

### 5c, built (2026-12-26)

The table `camera_clocks`, the camera list with "Correct the clock" on the Library page, the hint, the From and To filter in search with the number of files without a date, and "Taken (corrected)" in the player. The corrected date is made in one place, `packages/db/src/cameras/corrected-date.ts`; `files.capturedAt` keeps what the camera wrote. Agents see corrected dates and can filter by date, but cannot set a clock.

- Days are days in the time zone of the computer.
- Files that name no camera are one group of their own, "Unknown camera".
- The camera list counts main files only. A small camera copy without a camera name keeps its own date in the list of a folder.
- With only two cameras that are far apart, the hint appears on both.

**On a copy of the library** (the queries, without the app): the upgrade applies, one camera is about three and a half years behind and is the only one the hint fits, and after a correction the day of the event holds moments of every camera that was there. Counting by date took 16 ms, listing the cameras 5 ms.

**Not tested.** Correcting that camera in the app from a picture, so the time of day is not checked. The packaged app.
