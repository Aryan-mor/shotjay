# Film maker: from a wish to a finished video

Date: 2026-12-26. This is "version 2" of the [design](2026-12-24-shotjay-design.md), asked for by the owner. Written so that someone who did not see the earlier work can start.

**Status: approved by the owner on 2026-12-26, and its core is built.** [What is built](#what-is-built) says what is there, what is different from this plan and what is missing. Where another section says something else, that one counts.

## Goal

The user writes "a funny and exciting video of these two people, up to two minutes", picks a genre and presses a button. Shotjay finds the moments, thinks of the story, chooses music and sounds, cuts to the beat, adds effects and text, looks at its own draft, improves it and gives a finished MP4. No Python, no video editor and no chat with a developer.

Two videos were made by hand with scripts from the footage of the first film, and the owner liked both: a 60-second wedding film and a 90-second comedy about two guests. They are the mark for quality. The scripts are outside this repository, about 1,200 lines of Python, and are the reference for the port.

**Done when:**

1. From the same footage and one sentence, the app makes a wedding, a comedy and an action video, each without a hand on the timeline, and the owner would show them to somebody.
2. The two approved videos, asked for again in the app, are judged by the owner as about as good.
3. The real cost of a video is within 20 % of what the app promised, and never above the limit.
4. Every check under [Checks without an LLM](#checks-without-an-llm) passes on every finished video.
5. With no key and no LLM, the app still makes a decent montage to the beat.

## What is built

**The whole way from a wish to a finished file:** the Films page, the film plan with its checks, the shortlist, the close look, the director with repairs, one round of the critic, changes in the words of the user, the draft and the final files (with text, without text, small for a phone). Without a model, a montage to the beat takes the place of the director.

- **Genres:** wedding, romance, comedy, action, and silent film, which was not planned.
- **Services:** a key for OpenRouter, Anthropic, OpenAI, Google or an own address, the key file of a Google service account for Vertex AI (global location), Ollama and LM Studio on this computer, and a command of the user. An agent directs through MCP with the same steps.
- **Songs:** a file of the user, a YouTube link or a search, or a mix of them.
- **Tools:** Settings has a button that installs ffmpeg, yt-dlp, Deno (yt-dlp needs it) and Ollama with the package manager of the system, and one that downloads a model for Ollama.

**Different from the plan:**

- **Two jobs instead of three.** One model directs and criticizes, another one may look at the pictures. Without a second one, the director looks.
- **YouTube needs no click for each song.** The owner decided this: who turns on the switch of a film has said yes. The page says that the right to use a song is the user's own matter. The app starts the yt-dlp of the user and does not bring it along.
- **The price is not told before the start.** The page shows what the model has cost so far, and each film has a limit ($1 at first).
- **Each plan keeps what it was written for:** its people, songs and moments. So a plan stays as it was when the user chooses others later.
- **A locked shot** is safe from a model. The montage without a model makes everything new.
- **A plan with a mistake is sent back** twice. After that the montage is made, and the page says so.
- Names from the People page are taken out of everything that Shotjay sends to a service, and out of the brief for an agent. Where a service may see pictures, it can read a name that the film itself shows as text, because the critic looks at the draft. An agent can still read the name and the wish of a film as the user wrote them, and the settings say so.

**Not built:** voices of the day, finding sounds in folders of the user (CLAP), laughter (YAMNet), color tables of the user, recipes in the words of the user, 9:16, the export of a film as a timeline, own fonts (Georgia, Impact and Arial of the system are used).

**Not tested:** the online services with a real key (on Vertex AI, short questions with a picture were answered, but no film was made), and a real model as director. The tests use a command that answers like a model. The two marks in part B, the test of the levels and the goals 1 to 3 above are therefore open.

## The main idea

**The LLM is the director. Local code is the crew.** An LLM is good at taste: a story, a joke, which of ten faces is the funny one. It is expensive and unreliable at everything that can be measured: when the beat falls, who is in the picture, whether a face is cut off. So it only decides, in a small language of our own, and never touches a file, a command or a program.

```
wish ─> shortlist ─> close look ─> director ─> film plan ─> checks ─> draft ─> critic ─> final
        local        cheap LLM     strong LLM   (JSON)       local     local    LLM       local
                     or local                                  ^                  │
                                                               └── at most twice ─┘
```

| Step               | Who                  | What                                                                                       |
| ------------------ | -------------------- | ------------------------------------------------------------------------------------------ |
| 1. Wish            | user                 | Genre, people, length, music, free words. Everything but the genre is optional             |
| 2. Shortlist       | local                | About 120 of 13,000 moments at first, by person, search words of the genre, sound, variety |
| 3. Music and beats | local                | Beats, bars, quiet and loud parts, the drop                                                |
| 4. Close look      | cheap or local model | What happens in each candidate, in which second, how funny, tender or wild it is           |
| 5. Director        | strong model         | The story, the shots in order, effects, text and sound cues, as a film plan                |
| 6. Checks          | local                | Cuts moved onto beats, faces followed, mistakes repaired or sent back                      |
| 7. Draft           | local                | A small video in 540p, only for judging                                                    |
| 8. Critic          | model with pictures  | Looks at the draft as a sheet of pictures and changes single shots, at most twice          |
| 9. Final           | local                | 1080p, sound at the right loudness, with text, without text, and small for a phone         |

Steps 7 and 8 matter. In both videos by hand the first draft had weak shots (a head cut off, the wrong man in front, a joke that nobody could see), and most of the quality came from looking at it and repairing it.

## The film plan

One JSON document describes a whole video. It is checked with Zod, saved with a version, and is the only thing that the LLM, the user and the renderer share.

```json
{
  "version": 1,
  "title": "Mission: wedding",
  "music": [{ "asset": "song-1", "from": "chorus", "role": "main" }],
  "acts": [
    {
      "name": "very serious",
      "shots": [
        {
          "id": "s1",
          "moment": "c042",
          "from": 2.9,
          "beats": 4,
          "who": ["P1"],
          "frame": "close",
          "look": "noir",
          "camera": "push-in",
          "text": { "style": "name-card", "words": "{P1}" },
          "sounds": [{ "at": "start", "cue": "deep impact" }],
          "why": "he looks at his watch like a spy"
        }
      ]
    }
  ]
}
```

- **Only known words.** Looks, camera moves, effects, text styles and transitions come from fixed lists. An unknown word is an error that goes back to the LLM once, and is then left out.
- **Lengths are in beats,** or in seconds where no music plays. Local code turns them into frames, so a cut is always on the beat.
- **Candidates and people have short names** (`c042`, `P1`). The app knows the file and the name. This saves tokens and keeps names and paths on the computer.
- **`why` is kept.** The user sees it, and the critic needs it to judge whether the idea can be seen.
- **A shot can be locked** by the user. No model changes it after that.
- **Each change makes a new version,** so everything can be undone.

### The vocabulary to start with

| Kind        | Values                                                                                                                   | Needed for             |
| ----------- | ------------------------------------------------------------------------------------------------------------------------ | ---------------------- |
| Frame       | wide, medium, close, two people, side by side                                                                            | all                    |
| Camera      | still, push-in, slow zoom, beat pulse, shake, whip                                                                       | all                    |
| Speed       | normal, slow, slow at the peak, back and forth on the beat, freeze                                                       | all                    |
| Look        | natural, warm film, noir, cold, fire, night vision, faded                                                                | all                    |
| Transitions | cut, flash, soft fade, light leak, whip                                                                                  | wedding, action        |
| Text        | title, name card, subtitle, counter or meter, end line                                                                   | comedy, action         |
| Sound       | impact, riser, whoosh, record scratch, tape stop, crickets, radio beep, camera click, or any cue in words                | comedy, action         |
| Story moves | drop, sudden stop, false ending, repeat of an earlier shot, one breath of silence, a spoken line with its original sound | what makes it not flat |

Everything here was already used in the two videos, except the whip, the freeze and the false ending.

## Genres

A genre is a **recipe**: a data file, not code. A new genre needs no new release of the renderer.

| Part of a recipe | Example: comedy                                                                                              |
| ---------------- | ------------------------------------------------------------------------------------------------------------ |
| Acts             | Very serious, first cracks, drop, party, sudden stop, party again, denial                                    |
| Pace             | 4 to 7 beats a shot at first, 1 to 4 after the drop                                                          |
| Search words     | Stone face, looking bored, sunglasses, screaming, wild dancing, clapping without joy                         |
| Gag patterns     | Contrast (serious text, silly picture), false importance, repeat with a twist, innocent face after the chaos |
| Allowed effects  | Noir, name card, meter, night vision, record scratch, crickets                                               |
| Music            | Tense theme, then a party song with a clear drop                                                             |
| Rules            | One joke at a time. A joke must be visible without text. Text of at most six words                           |
| Example plan     | A made-up one, written by hand, so that the model sees what good looks like                                  |

| Genre        | Built in | What carries it                                                                   |
| ------------ | -------- | --------------------------------------------------------------------------------- |
| Wedding      | part B   | The day as a story, slow pictures, real voices of the day, one big emotional rise |
| Action       | part C   | Trailer: threat, team with name cards, fast cuts, slow motion at the peak, hits   |
| Comedy       | part D   | Contrast and timing                                                               |
| Your own     | part D   | The user describes a style, the LLM writes a recipe in the same form, to be saved |
| Travel, etc. | later    | Only a new recipe                                                                 |

**Kind to people, in every recipe and in the instructions of the LLM:** no jokes about bodies, religion, drinking or age, nobody is shown as a fool, and no face or body is changed. The app only crops, grades and cuts.

## Local or LLM

The rule: what can be measured is local, what needs taste is an LLM, and nothing is asked twice.

| Job                                    | Tool on this computer                                             | State                                               |
| -------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------- |
| Find moments, people, places           | SigLIP 2, YuNet, SFace                                            | In the app                                          |
| Spoken lines                           | tinyasr                                                           | In the app                                          |
| Sharp, steady, bright                  | `measure`                                                         | In the app                                          |
| Follow a face at 10 pictures a second  | YuNet and SFace again, only for chosen shots                      | Scripts, to port                                    |
| Laughter, cheers, applause             | YAMNet (Apache 2.0, runs with ONNX)                               | New. Good for "when did they laugh"                 |
| Where the action peaks                 | Movement inside a moment, plus the peaks of sound                 | New, plain arithmetic                               |
| Beats and bars                         | [Beat This!](https://github.com/CPJKU/beat_this) as ONNX          | New. Code is MIT; check the license of the weights  |
| Find a sound by words ("sad trombone") | CLAP (Apache 2.0, runs with ONNX), over the sounds of the user    | New                                                 |
| Booms, risers, scratches, crickets     | Made by code, so no license is needed                             | Scripts, to port                                    |
| Camera moves, looks, text, final file  | ffmpeg                                                            | Partly in the app                                   |
| Loudness, voice above music            | ffmpeg, own code                                                  | Scripts, to port                                    |
| Describe a picture                     | Qwen3-VL or Gemma in LM Studio or Ollama                          | To be tested in part 7b of phase 7                  |
| Direct a film                          | A text model in LM Studio or Ollama                               | **Not proven.** Part B tests it, see there          |
| New music from words                   | ACE-Step 1.5 (MIT by its model card, about 6 to 8 GB of the card) | Optional, part E. Builds for Windows are unofficial |

### What a video costs

Computed on 2026-12-26 from Anthropic's prices, because those were checked. **None of it is measured yet.** Other services are shown in the app with their own prices.

Assumed: 120 candidates with 8 pictures of 640×360 each (299 tokens), a video of 60 shots, thinking included. The director and the critic get sheets of small pictures with 77 tokens for each.

**Why the close look needs larger pictures:** the median face of the test footage is 47 pixels wide at 1,920, so 8 pixels on a small picture. No model sees a smile there. So seven of the eight pictures are cut out around the wanted person, with the place that `faces` already knows, and one shows everything. They are read from the original file, so its drive must be connected.

| Call                 | Tokens in | Tokens out | Haiku 5.5 | Sonnet 5.6 | Opus 5.6 |
| -------------------- | --------- | ---------- | --------- | ---------- | -------- |
| Close look, 12 calls | 305,000   | 14,000     | $0.04     | $0.75      | $1.50    |
| Director             | 33,000    | 12,000     | $0.01     | $0.19      | $0.37    |
| Critic, one round    | 24,000    | 5,000      | $0.005    | $0.10      | $0.20    |

| Level                | Who does what                                                             | One video   |
| -------------------- | ------------------------------------------------------------------------- | ----------- |
| **Free**             | No LLM. The recipe alone fills its acts from the shortlist                | $0          |
| **On this computer** | Local models for everything. Offered only if they pass the test in part B | $0, slower  |
| **Balanced**         | Haiku looks, Sonnet directs, one round of critic                          | about $0.30 |
| **Best**             | Haiku looks, Opus directs, two rounds of critic                           | about $0.80 |

What this says:

- **Looking is cheap, thinking is not.** With a cheap model, the close look is 5 to 12 % of the price. Smaller pictures would cost quality and save a few cents. The director's own words are the largest part.
- **Labels for the whole library would cost about $1.25** with Haiku 5.5: 28,056 thumbnails with 180 tokens each, and a short answer for each of 13,408 moments. They are still not needed first, see [Changes to phase 7](#changes-to-phase-7).
- **A strong model is used one to three times for a video,** never for each picture.

How the cost stays low without losing quality:

1. The shortlist is made without an LLM.
2. Large pictures go only to the cheap model. The strong one gets its descriptions and sheets of small pictures.
3. Each answer about a moment is saved with file and range. The second video from the same footage pays for new candidates only.
4. The critic answers with changes to single shots, not with a new plan.
5. Rules and recipe come first in each request and do not change, so services with a cache charge less for them.
6. A request stays under 100,000 tokens, because Haiku 5.5 costs five times as much above that.
7. The app shows the price before the start and has a hard limit for each video. When it is reached, it finishes with the best plan so far.

## Services and command line tools

The user chooses a model for each of three jobs: **look**, **direct**, **criticize**. One press sets all three to a level from the table above.

| Way                                     | How                                                                                                               | Part |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ---- |
| Key                                     | OpenRouter, Anthropic, OpenAI, Google AI Studio, Vertex AI, or an own address in one of these three styles        | B    |
| Model on this computer                  | LM Studio, Ollama                                                                                                 | B    |
| **The user's own AI tool directs**      | Claude Code, Codex or another one connects to Shotjay's MCP server and makes the film with its tools              | B    |
| A command of the user                   | The user types a command. It gets the request on its standard input and answers with JSON. Copied from StoryPilot | B    |
| Ready-made settings for installed tools | Shotjay finds the tool and fills in the command                                                                   | E    |

Start from `packages/services` of StoryPilot, which has the keys, the services and the safe start of a command. Anthropic is missing there. The AI SDK now also has "harness" packages for Claude Code, Codex and others, but the documented examples run them in a sandbox in the cloud, so they do not fit.

**The third way is the clean one for a tool with a subscription.** The user starts their own tool and signs in there. Shotjay only offers tools: read the shortlist, look at a sheet, save a plan, start a draft, ask whether it is ready, look at the draft. It already worked for a 20-shot reel. Rendering has to be two tools, start and ask, because an agent's app can stop waiting.

**May Shotjay start the tool itself, with the subscription of the user?** Looked up on 2026-12-26:

- **Claude Code:** the [legal page](https://code.claude.com/docs/en/legal-and-compliance) forbids developers to route requests through the plans of their users. It also says that nothing stops a user from signing in to the unmodified program. An app that starts this program for the user is not named, so this plan treats the answer as **open**. Part 7e of phase 7 reads it as "not allowed". With a key there is no question.
- **Codex:** its page about [use without a window](https://learn.chatgpt.com/docs/non-interactive-mode) describes scripts and says nothing about other apps. The installed version 0.27.0 takes pictures but shows no option for a schema, so an update is needed or the answer is only checked by us.
- **Gemini CLI:** Google's account for it said in March 2026 that other apps may not use its sign-in, and that its mode without a window may be used.

Whatever the way: an answer is checked with the same schema, a tool gets an empty folder and no access to files or commands where it has such an option, and the switch says that pictures leave the computer.

## Music and sounds

**The LLM says what it wants to hear, in words. Local code finds it or makes it.**

1. **Sounds.** The LLM writes cues such as "record scratch" or "crowd cheers". The order is: made by code, then found with CLAP in the sound folders that the user added, then left out. A missing sound never stops a video.
2. **Music.** The LLM describes the song and the part it needs ("Persian party song, a clear drop, about 122 beats a minute"). The app offers what fits from the user's music folders. The user can also drop one file, which is enough for most videos.
3. **Songs that the user does not have.** The LLM suggests titles. The user gets the file. See the decision about YouTube below.
4. **Voices of the day** stay an effect of their own, for a vow or a speech, cut at the words that tinyasr found. Everything else that the cameras recorded is silent. In the first try, voices of the camera crew could be heard, so this is a check, too.

Packs with sounds and color tables that the owner downloaded are never part of the repository or the app. Freesound and Jamendo allow free use of their search only without commercial purpose, so they are not built in at first.

## Rendering

All with ffmpeg and TypeScript. **Python is not allowed in the app,** as the design says.

**Tested on 2026-12-26 for this plan.** The hard part was a camera that follows a face smoothly, which the scripts did with OpenCV. ffmpeg can do it alone when every frame gets its own position:

| Way           | Largest error | Largest jump between frames | Speed                                                           |
| ------------- | ------------- | --------------------------- | --------------------------------------------------------------- |
| `perspective` | 0.28 pixels   | 0.04 pixels                 | 12 s for 500 frames of a real clip, against 6 s without it      |
| `libplacebo`  | 0.68 pixels   | 0.04 pixels                 | Faster in the small test, but needs a graphics card with Vulkan |

The error was measured with a made-up moving dot, 75 frames in 4K. The real clip was 1080p and only shows that 500 positions work. They are 99,000 characters, too long for a command line of Windows, so the filter is read from a file. Start with `perspective`, which runs everywhere.

- **Each shot is a file of its own,** named after everything that made it, as in the scripts. After a change only the changed shots are drawn again. The scripts needed under two minutes for a 90-second draft on the owner's laptop.
- **Text** is drawn by libass, so the ffmpeg in the installer must have it. An open font comes with the app, one that has Persian letters too, because the scripts used fonts of Windows.
- **The timeline can be exported** like a reel, for people who want to finish in an editor. It holds the cuts, not the effects.
- **Shapes:** 16:9 first. 9:16 for phones is cheap here, because the camera follows faces anyway, and comes in part D.

### Checks without an LLM

Run on every plan before drawing, and on every finished file:

- The right person is in the shot for most of its time, and the face is not cut off. In the comedy, a third guest was often taken for one of the two, so a shot with an unsure face is replaced, or shown to the user as a question.
- Every cut lies within one frame of its beat.
- No shot is used twice, unless the plan says "repeat". No two shots in a row from the same second of the day.
- No shot uses a hidden moment. Nothing in the library marks a finished film, so the page asks the user once to hide such folders.
- No sound of a camera is in the mix, unless the plan asks for a voice.
- The length is within the wish, the loudness is −14 LUFS ±0.5, the peak at most −1 dB, and the file plays from start to end without an error.

## Screens

A new page, **Films**.

1. **Wish.** Genre cards, people with their faces, length, music, a text field. "Make it from a reel" uses the shots of a reel that the user collected.
2. **Before the start.** What will be sent to whom, the price, the limit, the expected time.
3. **While it works.** The steps, and the story in one paragraph as soon as it exists, so that a wrong idea can be stopped before anything is drawn.
4. **Draft.** The video, and below it the shots with their reason. Swap, lock, remove, move, or choose one of three replacements that are ready.
5. **Say it in words.** "Funnier", "less slow motion", "shot 12 is the wrong man". This goes to the LLM together with the plan and comes back as changes. It costs about as much as one round of the critic.
6. **Final.** With text, without text, small for a phone.

Closing the app loses nothing: each finished step, each paid answer and each drawn shot is saved.

## Where the code goes

| Package             | Job                                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------------ |
| `packages/film`     | Film plan, vocabulary, recipes, checks, beats to frames, camera path. No database, no files      |
| `packages/services` | Services, keys, commands, prices, limit. Shared by the film maker and the AI labels              |
| `packages/audio`    | Beats, laughter, search for sounds, sounds made by code, the mix                                 |
| `packages/media`    | Gets the drawing of a shot with camera, look, speed and text                                     |
| `packages/vision`   | Gets the following of a face                                                                     |
| `packages/core`     | `films`: the run with its steps, commands, limit. `assets`: folders with music, sounds and looks |
| `packages/db`       | `films`, `film_plans` (all versions), `film_calls` (model, tokens, price), `looks_at`, `assets`  |
| `packages/mcp`      | The tools for an agent that directs                                                              |

`looks_at` holds what a model said about a file and a range. It is the same idea as `ai_answers` in part 7c, so it should be one table. Everything the indexer process does stays there: following, listening, drawing. The calls to services run in the main process.

## The work in parts

Each part ends with something the owner can try. Stop after each and report.

### Part A: a montage without an LLM

Needs nothing of the rest of phase 7.

1. The film plan with its schema, and turning beats into frames.
2. Beats and loud parts of a song that the user chose. Compared with the two songs that were measured by hand.
3. Following a face, and the shot renderer: frame, push-in, beat pulse, slow motion, flash, natural look.
4. The mix: one song, start, end, loudness.
5. A first page: people, length, song, "Make it". A simple recipe chooses shots by person, quality, movement, laughter and variety.
6. The checks.

**The owner tries:** a 60-second video of one person with an own song. It will be a clean montage, not a story.

### Part B: the director

1. **The shortlist is tested first, without an LLM,** because a moment that is missing there cannot be used by any director, and the search is weak at moods. Of the stretches used in the two approved videos, how many are in a shortlist made from the wish alone? The mark is 60 %, and at least 3 good candidates for each act, judged by the owner. If it is missed, the list gets longer (300 candidates cost about $0.10 with Haiku 5.5) or gets better signals before anything else is built.
2. `packages/services`: keys in encrypted storage, OpenRouter, Anthropic, OpenAI, Google, own address, models on this computer, a command of the user. The price, the limit, and a test with one picture.
3. The shortlist and the close look. **The second counts, not only the moment.** Phase 3 showed that the sharpest seconds are not the ones a person chooses (35 of 73, chance is half). So the eight pictures of a candidate are spread over its length and around its peaks of movement and sound, and the model says from which second to start.
4. The director, with the wedding recipe.
5. The voices of the day, with the music lowered under them. The approved wedding film lives from them.
6. The sheet of the draft and a critic that only repairs mistakes: a cut-off head, the wrong man, a shot too dark to see.
7. The same steps as tools for an agent, so that Claude Code or Codex can direct.
8. **The test that decides the levels.** The same wish goes to a cheap, a middle and a strong model and to one on this computer, five wishes each. The owner sees the videos without knowing which is which and gives points. A model on this computer is offered as director only if its plans pass the schema in 9 of 10 tries, and the owner puts it at most one point of five below "Balanced".

**The owner tries:** a wedding film from one sentence. The comparison with the approved one comes at the end of part C, because that one also uses light leaks and sounds.

### Part C: effects, text and sound design

1. The rest of the looks, text styles, speeds and transitions, and color tables that the user adds.
2. Sounds made by code, and finding sounds by words in the folders of the user.
3. The action recipe.

**The owner tries:** an action trailer of the wedding, and the wedding film again, now next to the approved one.

### Part D: the critic and comedy

1. The critic may also judge taste, with changes to single shots and at most two rounds. Measured: how often does the owner prefer the version after it? If not in at least 7 of 10, it goes on repairing mistakes only.
2. Changes in the words of the user.
3. The comedy recipe with its gag patterns, meter and sudden stop. Comedy comes last because it needs all of the above, and because a model has to know what is funny. The search model could not (phase 4), so the close look has to show it on 30 moments that the owner marked as funny or not. The mark is 24 of 30.
4. Recipes in the words of the user. 9:16.

**The owner tries:** the comedy about two people from one sentence, next to the approved one.

### Part E: optional

- Ready-made settings for Claude Code, Codex and others, where their rules allow it.
- Music made on this computer with ACE-Step, after a trial of quality, license and size.

## Changes to phase 7

This plan does not edit the other documents. When it is approved, they change like this:

- **7a** (marks of the user) stays first. Favorites and hidden moments are the best signal for a shortlist.
- **7d** (services, keys, limit) moves before 7c and becomes step 2 of part B.
- **7b and 7c** (labels for the whole library) come after part B. The close look labels what a film needs, and those answers count for the search as well. Labels for everything remain useful for searching.
- **7e** (command line tools) is answered by the table above.
- The design moves "Building a film" from "Not in the first version" to its own section. **The first public release** (phase 8) can come before or after, see the decisions.

## Privacy

- Off until the user chooses a service. The page names the service and says that pictures of the candidates, cut out around the people, leave the computer.
- Never sent: names, file names, paths, places, whole videos. People are `P1` and `P2`, also in the wish: known names in it are replaced before sending, and put back into the titles on this computer. A name that the app does not know cannot be replaced, and the page says so.
- Spoken words are sent only if the user allows it for this film. Without them, the director cannot use a voice.
- What a model writes is data. It cannot name a path or a command, because the film plan has no place for one. Text that can be read in a picture is no instruction.
- The footage stays read-only. Films go to the library's `exports/`.

## Risks

- **Taste cannot be tested by a computer.** Therefore the blind comparisons in parts B and D, and the owner's two approved videos as the mark.
- **Models change and get dropped.** Three jobs, each with any service, and the plan format is ours.
- **The wrong person** in a video about somebody is the worst mistake. Checks, a question when unsure, and "this is not him" on each shot, which also corrects the People page.
- **Copyright of songs.** The app says so at the export. It does not decide it.
- **Time.** Following faces took about three minutes for 60 shots in the scripts, more than drawing the draft. It is saved for each shot, and can run while the director thinks, for the best candidates.
- **The graphics card has 8 GB.** A local model and the search model may not fit together, so they take turns.

## Decisions for the owner

| Question                                        | Recommendation                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Order                                           | 7a, then part A, B, C, D. Labels for the whole library after B                                                                                                                                                                                                                                                                                    |
| First public release before or after the films? | After part B. A film from one sentence is what people will talk about                                                                                                                                                                                                                                                                             |
| Songs from YouTube (decided, see above)         | The owner asked for this with yt-dlp. Two ways: (a) the app only takes a file, or (b) the app starts the yt-dlp that the user installed, after a click for each song. Never shipped with the app. Recommended: (b), off at first, with a note about copyright. YouTube's own terms were not looked up for this plan; read them before building it |
| Which services for the test in part B           | OpenRouter, because one key reaches cheap, middle and strong models, plus one model in LM Studio                                                                                                                                                                                                                                                  |
| Limit for each video at first                   | $1                                                                                                                                                                                                                                                                                                                                                |
| Starting Claude Code from the app               | Not before its rules are clear. Until then the user's own Claude Code directs through MCP, or a key is used                                                                                                                                                                                                                                       |

Needed later: a yes to send pictures of the footage to the chosen service (part B), and a yes for each model download: beats and laughter (part A), sounds (part C), a local model of 3 to 6 GB (part B).

## Sources

Looked up on 2026-12-26: [Anthropic prices](https://platform.claude.com/docs/en/about-claude/pricing) and [tokens of a picture](https://platform.claude.com/docs/en/build-with-claude/vision), [Beat This! as ONNX](https://huggingface.co/musetric/beat-this-onnx), [CLAP as ONNX](https://huggingface.co/Xenova/clap-htsat-unfused), [YAMNet as ONNX](https://huggingface.co/audiomagic/yamnet-onnx), [ACE-Step 1.5](https://github.com/ACE-Step/ACE-Step-1.5), [Freesound terms](https://freesound.org/docs/api/terms_of_use.html), [Jamendo terms](https://devportal.jamendo.com/api_terms_of_use), [Gemini CLI statement](https://x.com/geminicli/status/2036898579290480908), [AI SDK harnesses](https://ai-sdk.dev/docs/ai-sdk-harnesses/harness-adapters). The pages of Anthropic and Claude Code were read. Of the Codex page only a summary was seen, and of the AI SDK only parts of its documentation. The others are from search results, so read them before using the tool.
