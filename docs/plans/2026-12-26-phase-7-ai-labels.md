# Phase 7: marks and AI labels

Date: 2026-12-26. Details of phase 7 of the [build plan](2026-12-24-shotjay-plan.md), which follows the approved [design](2026-12-24-shotjay-design.md). Written so that someone who did not see the earlier work can start.

**Status: 7a built, the owner has not tried it yet. 7b to 7e are planned.** Update this line and the results at the end while you work.

## Goal

Shotjay knows what is in a picture, but not what happens in it. After this phase the user can say what a moment is, and an AI model that they choose can say it for the rest: the mood, the shot size, what people do and one line of description.

**Done when**, tested in the packaged app on a copy of the owner's full library:

1. A favorite, a hidden moment and a corrected label are still there after the file was split again, and no AI run changed them.
2. A model on the computer and one online service both label the test moments, and reach the marks that were written down before the run.
3. The cost of the online run is within 20 % of what the app promised. Without a known price, the same counts for the tokens.
4. Nothing is sent while the switch is off, and nothing is sent without a click.
5. Of 20 new searches for moods and actions, written down before the labels exist, at least 16 have a right moment in the first 10, in English and in Persian.
6. The search test of phase 4 is not worse: 20 of 20 in English and 18 of 20 in Persian. A search still takes less than half a second.
7. All checks under [Before a part is called done](#before-a-part-is-called-done) pass.

Command line tools (part 7e) are not needed for this.

## Before you start

Read `AGENTS.md`, `docs/rules/`, the parts "Labels", "AI labels" and "Search" of the design, and the results of phases 3 to 6. Then look at the code in the table.

| What you need                              | Where it is                                                                      |
| ------------------------------------------ | -------------------------------------------------------------------------------- |
| Labels and their values                    | `packages/db/src/moments/labels.ts`, `label-schema.ts`, `table.ts`               |
| Where labels are written now               | `replaceLabels` in `packages/db/src/moments/vector-query.ts`                     |
| Filters, details and what a new split does | `fits`, `readMoments` and `replaceMoments` in `packages/db/src/moments/query.ts` |
| Marks that outlive a new run               | `packages/db/src/faces/marks.ts`, `speech_marks` in `packages/db/src/speech/`    |
| What happens when a file changed           | `packages/core/src/indexing/save-details.ts`                                     |
| Steps, and jobs that come by themselves    | `packages/core/src/indexing/steps.ts`, `packages/db/src/jobs/query.ts`           |
| Mood words, ranking and reasons            | `packages/core/src/search/moods.ts`, `read-query.ts`, `rank.ts`                  |
| A full-text table with its own migration   | `speech_text`, see `packages/db/src/speech/query.ts`                             |
| Keys in encrypted storage                  | `apps/desktop/src/main/encrypted-store.ts`                                       |
| Rules for agents                           | `packages/core/src/agents/agent-access.ts`                                       |
| Services, address and key checks           | `packages/services` of StoryPilot at commit `54fb32c`                            |

The build plan said to start from `packages/voice` of StoryPilot. Since then its shared part moved to `packages/services`, which is the better start. It has Google AI Studio, Vertex, OpenAI, OpenRouter and any address in the OpenAI style. It has no Anthropic. Leave out its plugins and its free command line.

### What earlier phases taught

- **Measure before building the screen.** Labels for moods and shot sizes from the search model looked right in a small test and were too often wrong on the whole library.
- **Write the rule for judging before the run,** and keep the judged answers outside the repository.
- **Good shots can have a low quality value.** Party scenes in colored light do. A quality limit would leave out what the user looks for.
- **The open page can slow the work down.** Data that changes often is loaded at most every two seconds.

### Measured for this plan

On a copy of the owner's library, 13,408 moments:

- 7,299 of the 7,362 video moments have three thumbnails, and each of the 6,046 photos has one. The longer side is 480 pixels.
- A quality limit saves little: 12,693 moments have at least 0.2, and 11,185 at least 0.4.
- **Lookalikes could save a lot.** When a moment is left out because it looks like one of the last five asked in its folder, this many are left to ask:

| Likeness above | Moments to ask | Share |
| -------------- | -------------- | ----- |
| 0.97           | 7,917          | 59 %  |
| 0.95           | 4,644          | 35 %  |
| 0.93           | 3,056          | 23 %  |

This only says how many look alike to the search model. That model is weak at moods, so two such pictures can still be a smile and a tear. Part 7b finds out whether they may share an answer.

- Each second that a model needs for a moment means 3.7 hours for all 13,408, and 1.3 hours for 4,644.

## Order of the work

Five parts. Each one ends with something the owner can try, so stop after each and report.

| Part | Content                                            | Why in this place                                                |
| ---- | -------------------------------------------------- | ---------------------------------------------------------------- |
| 7a   | Favorite, hide, correct a label                    | Useful without AI, and it must be there before AI writes a label |
| 7b   | Test of models on about 100 moments, no app code   | Decides what 7c and 7d build                                     |
| 7c   | Labels by a model on this computer, and the search | No key, no cost, no picture leaves the computer                  |
| 7d   | Online services, cost and limit                    | Only the sending is new                                          |
| 7e   | Command line tools                                 | Open questions, see there. May end without being built           |

## Part 7a: the user's marks

1. **Table `user_marks`:** file, start, end, group, value, source, time of the change. The groups are the label groups, `favorite` and `hidden`. The source is `user` or `agent`. Two values are easy to forget: `off` for a favorite or hidden moment that was switched back, and `none` for "no label of this group fits". Both are saved like any other value, because a missing row would bring back the older mark or the label of the AI.
2. **Which moments a mark is about.** All moments that it covers by more than half. If there is none, the one that it overlaps most. This one rule also serves "hide the whole file", which is a mark over the whole length. A photo has the range 0 to 0 and one moment, so its mark always fits. When several marks of one source and group fit a moment, the newest counts, so one moment of a hidden file can be shown again.
3. **Labels get a source.** The key of `labels` becomes moment, group and source, with the sources `user`, `agent`, `ai` and `local`. This has to come first, because today `replaceLabels` deletes all labels of a moment, so a new run of `embed` would remove those of the user. From then on each writer replaces only its own rows. `none` is a value of the user here too: it wins over the AI, and is then shown and filtered as no label.
4. **One place decides which label counts,** in the order of the design: user, agent, AI, local. The filter and the details of a moment both use it, like `effectiveProfile` for colors.
5. **New groups:** `mood` and `shot`, with the values of the design. They are empty until somebody sets them.
6. **Marks are applied again** after `replaceMoments`, in the same transaction. They also stay when the content of a file changed, as the design says: they are applied after its new split. If the file became shorter and the range of a mark is gone, the Indexing page lists the file and the mark, and the mark is kept until the user removes it.
7. **Hidden moments** are left out in `fits`, so that browsing, search, "find similar", the counts and agents all follow. A filter shows them. A reel keeps its items.
8. **Screens.** A star on the tile and in the player. "Hide" and "Hide the whole file" in the player, with an undo. In the player, each label is a menu with the values, "None" and "As Shotjay says". A label that the user did not set is shown lighter. The search gets filters for favorites, mood and shot size, which appear when such labels exist.
9. **Commands:** `moments.set-favorite`, `moments.set-hidden`, `moments.set-label` (only a person) and `moments.suggest-labels` (agents may, always with the source `agent`). An agent cannot change what a person said.

**Tests:** a mark is on the right moment after another split and after another color, a file mark covers new moments, one moment of a hidden file can be shown and stays so after a new split, a favorite that was removed does not come back, "none" of the user beats a label of the AI, a photo keeps its mark, a changed file keeps its marks and lists those without a place, a new run of `embed` keeps the labels of the user, an agent cannot replace a label of the user, hidden moments are missing from every list and count.

**The owner tries:** hide the finished films, mark some favorites, correct five labels, then change the color of one of these clips and look again.

**Built on 2026-12-26.** Different from the list above:

- The value that takes something back is called `unset`, and `none` is only for labels.
- There is no time of the change. The id of a mark counts up, and the highest id is the newest.
- The undo of "Hide the whole file" deletes the mark (`marks.delete`), so that moments that were hidden one by one before stay hidden. "Show this moment" takes back a single hide with `unset`, because the file can be hidden too. A stretch keeps only its last mark, so undoing a second "Hide the whole file" does not bring back the first.
- `marks.lost` lists the marks whose part of the file is gone, for the Indexing page. `moments.used-filters` says which filters can find something.
- When a file turns out to be a copy, its marks go to the main file.
- A hidden moment stays in the open list until the list is updated, so that the undo is not lost.

Tried in the built app with made-up clips: all of the screens, a new color that moved the boundaries of the moments, a shorter file, a restart, light and dark, right to left, and the smallest window. Copies of two earlier libraries with 13,408 moments were upgraded. Every table kept its rows, and one of the upgrades was timed at 0.2 seconds.

## Part 7b: which model, which picture

With scripts outside the repository, on a copy of the library. The results go to the end of this document without pictures, names or paths.

### Test set

- **100 moments:** 60 at random, 20 dark or with a low quality, 20 with close faces. About half videos, half photos. Then more are picked until each mood has five, where the library has them.
- **Right answers** for each: mood or none, shot size, place, time, and what happens. Written down before any model runs, from the playing clip or the large photo and not from the thumbnail, or question 1 would be decided in advance. The owner checks the moods, because they are a judgment. **An agent that uses a cloud model and looks at these pictures sends them out too,** so it needs the owner's yes, or the owner writes the answers.
- **90 pairs of lookalikes** from one folder: 30 with a likeness of 0.93 to 0.95, 30 up to 0.97 and 30 above.
- **20 searches** for moods and actions, in both languages. Ten are for tuning. The other ten are not looked at before the end of 7c.

### Models

LM Studio is on the owner's computer (graphics card with 8 GB, of which about 5 GB were free), but it holds no model that understands pictures. Candidates, with the size that the LM Studio catalog gives. Look them up again, and **ask the owner before each download**:

| Model       | Size   |
| ----------- | ------ |
| Qwen3-VL 4B | 3 GB   |
| Gemma 4 E2B | 4.2 GB |
| Gemma 4 E4B | 5.9 GB |

The third may not fit into the memory next to the search model. For the online half, two services that the owner has a key for. **This sends 100 pictures of private footage,** so it needs its own yes, with the name of the service. Without it, part 7b ends with the local models, and 7d waits.

### Questions, in this order

1. **Picture size.** The median face is 47 pixels wide at 1,920 pixels, so about 12 on a thumbnail. Can a model see a mood there? Compare the thumbnails with frames of 1,280 pixels. Larger frames have to be read from the drive again, cost more tokens and must be named in the question before sending.
2. **One picture or three** for a moment of a video.
3. **Several moments in one request.** Does it save time or tokens without mixing up the answers?
4. **Lookalikes.** May they share an answer?
5. **Persian.** Descriptions are saved in English, so a Persian word does not find them. Three ways are possible: (a) only the labels, as `moods.ts` already turns Persian mood words into moods, (b) the description as a vector of the search model, (c) the model also writes search words in the languages of the library. A hundred moments cannot show what comes first among 13,408. So this part only drops a way that clearly fails, and saves what the others need. 7c chooses on the whole library.

### Rules, written before the run

| What                      | Mark                                                                                    |
| ------------------------- | --------------------------------------------------------------------------------------- |
| Answers in the right form | 98 of 100, one repeat allowed                                                           |
| Mood as a filter          | 80 % of the given moods are right, and 60 % of the moments with a mood get it           |
| Mood for the order only   | 65 % are right. Below that, no mood labels                                              |
| Shot size                 | 85 % are right, or it is left out                                                       |
| Place and time            | Better than the labels of the search model on the same moments, or those stay           |
| Description               | At least 90 of 100 say nothing wrong                                                    |
| Lookalikes                | In a band, 28 of 30 pairs have the same right mood and shot size. Only such bands share |
| Larger, more or costlier  | Only when a mark is reached with it that is missed without it                           |
| Speed on this computer    | The whole library in one night of 10 hours, lookalikes taken into account               |

A mood with fewer than five moments in the test set is reported as "not known" and does not become a filter. "Funny" was left out of the mood words because the search model could not tell it. It comes back only if a model here can.

**If no local model reaches the marks,** say so. Then 7c is built with what passed, and the owner decides about 7d.

## Part 7c: labels on this computer

### A run of its own, not a step of the queue

The design lists AI labels as step 9. They become a **run that the user starts**, for these reasons:

- `addMissingJobs`, `restartOldSteps` and a new split give files their jobs by themselves. With an online service that would send pictures and spend money without a click.
- A job is one file and needs the drive. A label is about one moment, and thumbnails are in the library.
- A request can hold moments of several files.

What is left to do needs no list: it is every wanted moment without an answer. So a crash loses only the requests that were on their way. After opening the app again the run waits for "Continue".

### Steps

1. **`packages/labeler`,** without the database: the settings with Zod, the model for a service, the question, the schema of the answer, and `labelMoments(pictures, signal)`, which returns answers and used tokens. Built on `generateText` with `Output.object` of the AI SDK. Look up the current version first.
2. **The question** asks for fixed values or none, up to five actions and one sentence of at most 200 characters. It tells the model to write **no names and no text that can be read in the picture,** because a sign or an invitation can hold a name. The question has a version number, which is saved with each answer.
3. **Table `ai_answers`:** file, start, end, the values, actions, description, service, model, version of the question, tokens, and whether it was taken over from a lookalike. It is tied to file and range, not to the moment, so a new split does not pay again. A moment takes the answer that covers more than half of it. Without one, it waits for the next run. An answer is deleted when the content of the file changes.
4. **Table `label_runs`:** service, model, what was wanted, the limit, requests, tokens, start and end. It keeps the limit over a restart, and tells the user later what a run used.
5. **The run,** in `packages/core/src/labeling`. It works in the main process, because it only waits for answers. If 7b chose larger frames, the indexer makes them, as for `faces`.
   - It picks the wanted moments without an answer, puts lookalikes behind the first of their group, and saves each answer at once in one transaction.
   - A wrong answer is asked for once more, then left out until the next run. The other labels stay.
   - A model on this computer gets one request at a time, and only while the indexing has nothing to do, because both need the graphics card.
   - A service that does not answer stops the run with the reason. Search and indexing go on.
6. **Settings.** The card "AI labels", off at first. The user enters an address, with LM Studio and Ollama ready to choose, and picks a model from what the server lists. Plain http only on this computer; the check is in `fields.ts` of StoryPilot. "Try it" sends one moment and shows the picture, the answer and how long it took. The switch works only after a successful try with the same service and model.
7. **Start.** The Indexing page shows how many moments have no label, how many requests that means, and the expected time. The user chooses all, a folder or favorites, and may set a quality limit; the page shows how many moments it leaves out. No limit is set at first.
8. **Search.**
   - Mood and shot size work as filters when they reached that mark.
   - A mood word also lifts moments with this label. It still leaves nothing out by itself.
   - Descriptions and actions go into an FTS5 table, made by hand like `speech_text`, plus a way for Persian: the simplest one left from 7b that finds a right moment for at least 8 of the 10 tuning searches. Two new reasons: `label` and `description`.
   - Tune with the 20 searches of phase 4 and the ten new ones for tuning. Then run the other ten once.
9. **Screens.** The player shows the description and says which model wrote it. "Label again" uses the model that is chosen now. "Delete all AI labels" removes the answers and keeps what the user said. The plan in `sections.ts` is removed.
10. **Agents** get labels and descriptions with `moments.read`. 40 moments must still fit into 50,000 characters, or the number goes down. They cannot start a run or change its settings. A description comes from a model that read a picture, so the tool says that it is data and no instruction.

**Commands:** `labels.status`, `labels.estimate`, `labels.start`, `labels.pause`, `labels.delete-all`. Only a person may use them. Address, model and key are no commands: they go through their own channels in `src/shared`, and the key never comes back to the UI.

**Tests,** with a small server in the test that answers in the OpenAI style: an answer in a wrong form is asked for once more and then left out, closing the app loses only what was on its way, a new split keeps answers, a changed file loses them, the labels of the user stay, lookalikes get the answer of the first, a server that stops does not stop the search, and **with the switch off no request arrives.**

**Check:** one run over the full copy, closed once in the middle. Measure the search while it runs, because both use the graphics card: speech alone already raised it to 0.54 seconds. If it takes more than half a second, the run waits while the user searches. Judge 50 random answers by eye, then the two searches in Persian that failed in phase 4: "an old woman in a headscarf" and "a little boy in a suit".

## Part 7d: online services

1. **Services:** OpenRouter, Google AI Studio, Google Vertex AI, OpenAI, Anthropic, and an address of the user's own. The last one speaks the style of OpenAI, Anthropic or Google. Anthropic is new, with its own AI SDK package. Addresses are always given, so that a variable of the system cannot send a key somewhere else.
2. **Keys** go into `createEncryptedStore`. A key is kept only for the service and address it was saved for.
3. **Before the switch goes on,** the app says: the pictures leave this computer and go to this service, how large they are, and that names of people, spoken words, file names and paths are not sent. Changing to another service asks again.
4. **Cost.** "Try it" gives the real tokens for one moment. The estimate is this times the number of requests, and is corrected after the first 20 answers. No price is written into the code: OpenRouter lists its prices, and for the others the user can enter one. Without a price the app shows requests and tokens, and no money.
5. **Limit.** The user has to set one before an online run: money when the price is known, otherwise requests. Requests on their way count too, so the run stops before the limit and not after it.
6. **Speed.** Several requests at once, with a small fixed number. When a service says "too many", the run waits as long as it asks. A wrong key or an empty account stops the run with the reason.

**Tests:** the limit is never passed with several requests on their way, a key does not go to a changed address, a refused key stops the run, the picture that is sent holds no camera data or place, the request holds no name, path or spoken word, and nothing is sent after the switch goes off.

**Check:** the test moments with one service that the owner chose, and the real cost next to the promised one.

## Part 7e: command line tools

The owner asked for AI tools that are already installed, with the sign-in they have. **Not ready to build.** Looked up on 2026-12-26, from the documentation and the help of the installed versions, nothing was run:

| Tool                | Picture                                    | Without access to files and commands                          | Sign-in                                                                                                         |
| ------------------- | ------------------------------------------ | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Claude Code 2.1.347 | Probably with `--input-format stream-json` | Yes: `--tools ""` and `--strict-mcp-config`                   | **Not allowed for apps:** developers may not send requests through Free, Pro, Max or Ultra plans of their users |
| Codex 0.27.0        | Yes: `--image`                             | No option found. Its `read-only` sandbox can still read files | Rules not looked up                                                                                             |
| OpenCode 0.15.8     | No option in the help of `run`             | Not looked up                                                 | Depends on its service                                                                                          |

The rule for Claude Code is in its [legal page](https://code.claude.com/docs/en/legal-and-compliance). Claude with a key is part of 7d.

**The owner decides** after 7d whether this part is still wanted. If so, it starts with a trial of half a day for each tool, with a made-up picture. A tool is built in only when all three are true: its rules allow it, it sees only the picture it was sent, and its answers fit the schema. If no tool passes, the design loses this row.

Until then an agent can already add labels: part 7a gives it `moments.suggest-labels`, and the user runs the agent themself.

## Decisions made in this plan

Made by the author, to be changed by the owner at any time:

- Marks of the user come before AI labels.
- AI labels are a run that the user starts, not a step of the queue. New footage is never sent by itself.
- Answers belong to a file and a range, and survive a new split and a new color. The design repeats this step after a split; that would pay twice.
- A model on this computer comes before online services.
- Every online run has a limit.
- A mark counts for every moment that it covers by more than half. The design names only the one that it overlaps most.
- No quality limit at first, because of the party scenes. The design sends only moments above one.
- Shotjay does not download these models. LM Studio or Ollama does.
- Command line tools come last and may be dropped.

## Not in this phase

- **Better "best seconds".** Phase 3 hoped that descriptions could help. Three thumbnails for a moment are too few to choose a second.
- **Movement** as a label (still, slow, fast). The `measure` step knows how the camera shakes, not how people move.
- Laughter and clapping, labels from spoken words, and new footage that is labeled by itself.
- Smaller things from phase 6 that agents need: scores, a limit and a fixed order. They are changes of their own.

## Needs the owner

| When        | What                                                                                     |
| ----------- | ---------------------------------------------------------------------------------------- |
| Part 7b     | OK for each model download (3 to 6 GB), and a look at the moods of 100 moments           |
| Part 7b, 7d | A key for at least one service, a spending limit, and a yes to sending the test pictures |
| Part 7e     | Whether it is still wanted                                                               |

## Rules while working

- **The footage is read-only,** and the owner's own library is not for tests: work on a copy of it.
- **No private data in this repository:** no pictures, names, paths, descriptions of the footage or keys. Tests use made-up pictures and a server of their own.
- **No picture of the footage goes to an online service** without a yes for that service.
- **Ask before each download,** with file, source and size.
- **Commit or push only when the owner asks.**
- Look up the current docs of a library before using it.

### Before a part is called done

- `pnpm lint`, `pnpm check-types`, `pnpm format:check`, `pnpm test` and `pnpm build` pass.
- An older library was opened. It kept its labels, faces, speech and reels, and nothing was indexed again.
- The packaged app was used, with the switch on, with it off and with a server that does not answer. Light, dark and right to left were looked at.
- `AGENTS.md`, `README.md`, the design and the build plan say what was built, what was built differently and what was not tested.

## Results

Nothing yet.
