# Local eyes: pictures stay on this computer

Date: 2026-12-27. **Status: put off by the owner on 2026-12-27,** because it was meant to lower the cost and saves only about $0.14 for a film. It builds on the [film maker](2026-12-26-film-maker.md).

## Goal

The user chooses who looks at the pictures of a film: **a model on this computer** or **a service with a key**. The director still needs a service, such as Vertex AI, but with local eyes it only gets words.

**Done when:**

1. With local eyes, no request to a service holds a picture. A test proves it.
2. A user without Ollama gets from the choice to a ready model with one button, and sees the sizes before it starts.
3. When the local model fails, the film stops and says why. It never goes on with a service by itself.
4. The owner compares a film with local eyes to one with online eyes, and would show both to somebody.

The gain is privacy and, later, no pictures of customers at a third company. **It is not mainly money:** in the first film with Gemini, looking cost $0.144 of the $0.623 spent up to the second draft, so 23 %. The director cost the rest. The 5 to 12 % that the film maker estimates was too low.

## What is there already

| Part                                                                        | Where                                         |
| --------------------------------------------------------------------------- | --------------------------------------------- |
| Two jobs, `director` and `eyes`, each with its own service and model        | `packages/services/src/service-schema.ts`     |
| Questions with pictures to Ollama, and to LM Studio in the style of OpenAI  | `ask-ollama.ts`, `ask.ts`                     |
| Installing Ollama with winget or Homebrew                                   | `apps/desktop/src/main/tools/install-tool.ts` |
| Downloading Qwen3-VL 4B or 8B with its progress                             | `apps/desktop/src/main/tools/ollama.ts`       |
| Eight pictures of each of the best 72 moments, described and kept per model | `packages/core/src/films/describe-moments.ts` |

So this plan closes gaps. It adds no package and no new dependency.

## Which way to connect

A library that connects a model and a program that runs it are two things. The [AI SDK](https://ai-sdk.dev/docs/foundations/providers-and-models) is the first and is already used here. It still needs the second.

| Way                                 | For                                                                                              | Against                                                                                                                                                    | Decision                           |
| ----------------------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| **Ollama, with our own small code** | Built already. No administrator needed. Takes pictures, a JSON schema and the size of the memory | One more program, [at least 4 GB](https://docs.ollama.com/windows)                                                                                         | **Yes, the way with one button**   |
| Ollama through the AI SDK           | One way for all services                                                                         | Only [community providers](https://ai-sdk.dev/providers/community-providers/ollama), a new dependency for what works now                                   | No                                 |
| LM Studio                           | Works today for those who have it                                                                | The user sets it up by hand                                                                                                                                | Stays, without a button            |
| `node-llama-cpp` inside the app     | No other program                                                                                 | Pictures are [an open issue, planned for version 4](https://github.com/withcatai/node-llama-cpp/issues/88). Another native module for each system and card | Not now. Look again when it is out |

### Models

| Model                                                              | Download | Note                                                                             |
| ------------------------------------------------------------------ | -------- | -------------------------------------------------------------------------------- |
| [`qwen3-vl:4b-instruct`](https://ollama.com/library/qwen3-vl/tags) | 3.3 GB   | **First choice,** if it passes part 1                                            |
| [`qwen3-vl:8b-instruct`](https://ollama.com/library/qwen3-vl/tags) | 6.2 GB   | Not proven on a card with 8 GB, because the memory for the question comes on top |
| [`gemma4:e2b`](https://ollama.com/library/gemma4/tags)             | 4.6 GB   | Only tested when Qwen fails. Check its license first                             |

Left out: Qwen4 has no small version, and Molmo 3 runs only on a Mac in Ollama for now.

## What has to change

### Privacy: without these, "local" is not true

1. **The critic.** `directFilm` shows the draft to the director whenever its service may see pictures, also with local eyes. New rule, in `readFilmModels` and nowhere else: with local eyes, `seesPictures` of the director is false.
2. **The silent way back to the service.** A chosen Ollama without a model name counts as no choice, and then `?? director` sends the pictures to the director. A choice that is not complete becomes an error that names the setting. "Without a choice, the director does it" only stays for a choice that is empty.
3. **Models of Ollama that run elsewhere.** Ollama also offers [cloud models](https://docs.ollama.com/cloud), such as `gemma4:31b-cloud`, and `isLocalKind` calls them local. Refuse them in `askOllama` and leave them out of the list. The name is the first check. Look at the real answer of `/api/tags` and `/api/show` for a better one, because the documentation does not name a field.

### It has to work without help

4. **Start Ollama before looking,** and check that the model is there. Today only a download starts it. `startOllama` moves to `packages/services`, so that both use it.
5. **The download sets only the eyes.** `useLocal` keeps older eyes and can make a small model the director. Here the user chose local eyes, so it sets the eyes and never touches the director.

### Fit for a small model

6. **One moment in each question.** Today six go together, which reserves more than 23,000 tokens. That is made for large services. For Ollama: one strip, a short answer, a JSON schema in [`format`](https://github.com/ollama/ollama/blob/main/docs/capabilities/structured-outputs.mdx), temperature 0, and a memory that follows measured numbers.
7. **An answer that cannot be read is asked again once.** Now it is dropped without a word. When more than 10 % of the moments stay without a description, the film gets a note.
8. **Free the graphics card.** Following faces uses the same card between two questions. After the last one, send `keep_alive: 0`, so that Ollama does not hold the memory for five more minutes.

## The critic with local eyes

Much of the quality of a film comes from looking at the draft, so leaving it out for good would cost too much. The sheet with 25 pictures is too much for a small model.

- **At first:** no critic, and the film says so in a note.
- **Then (part 5):** the local model sees each shot of the draft on its own and answers fixed questions: is a head cut off, is it blurred, is somebody of the camera crew in it, do words cover a face, what happens. The director gets these answers as words and changes the plan as it does now.

## Settings

The field "Eyes" becomes **Looking at pictures**, with two choices:

- **On this computer.** "Pictures of your footage stay here. Needs Ollama (at least 4 GB) and a model (3.3 GB)." One button does what is missing: install Ollama, download the model, choose it. The progress is the one that the tools card has.
- **With a service.** The service and model as today, and the sentence that small pictures of the chosen moments go there. The switch "sees pictures" of the service still counts.

Under Director stays: "Needs a service. It gets words only while pictures are looked at on this computer." The choice is for all films. A choice for each film can come when somebody asks for it.

## The work in parts

Start after the work on Vertex AI is committed, because both change the same files. Stop after each part and report.

### Part 1: is a local model good enough?

Before any screen is built. On a copy of the library, with scripts outside the repository.

- The local model describes the **same 72 moments** that an online model described for the first film. The online words are a comparison, not the truth. The owner checks 20 moments by eye, without knowing which model wrote what.
- Compare one row of eight pictures with two rows of four, because a row is 14 times as wide as high.

| What                            | Mark                                                 |
| ------------------------------- | ---------------------------------------------------- |
| Answers in the right form       | 71 of 72, one repeat allowed                         |
| Descriptions with nothing wrong | 18 of the 20 that the owner checks                   |
| Things that spoil a shot        | Finds at least 3 of 4 that the owner sees in the 20  |
| Time for 72 moments             | At most 10 minutes on a card with 8 GB               |
| Memory                          | No failure while faces are followed on the same card |

**If 4B fails,** test 8B, then Gemma. If all fail, stop: online eyes stay the only offer, and only the changes 1 to 3 are built, because they are mistakes today.

### Part 2: privacy and errors

Changes 1 to 5. Tests with a false server: no picture in any request to a service, no way back to the service for a missing model, a missing program or a cloud model, and the director stays as it was.

### Part 3: questions for a small model

Changes 6 to 8, with the numbers of part 1.

### Part 4: settings

The choice and the button. Tried in the built app, on a computer or account without Ollama, in light and dark.

### Part 5: the critic in words

Then the comparison: a **new** film with the same wish, song, people and director as the first one. A film keeps its descriptions, so running the old one again would not use the local model. The owner watches both without knowing which is which. Its director costs money, within the limit for one film.

## Not in this plan

- A local director. It is not proven, and the owner wants a service for it. Who chooses one by hand still can.
- Agents that direct through MCP. They can still ask for pictures, and what they do with them is up to the agent. The settings say so.
- Choosing a model by the graphics card, removing models, and stopping a download.
- The AI labels of [phase 7](2026-12-26-phase-7-ai-labels.md). They can use the same eyes later.

## Not known yet

- Speed and quality of every local model on real footage.
- Whether the search and face models and the local model fit on one card with 8 GB.
- How slow it is without a graphics card. The settings must warn when part 1 shows that it takes too long.
- The licenses of the models. Read them before they are offered to customers.

## Decisions for the owner

| Question                       | Suggestion                                                   |
| ------------------------------ | ------------------------------------------------------------ |
| Which choice is set at first?  | None. The user chooses once, because one sends pictures out  |
| Is part 1 allowed to download? | Ollama (at least 4 GB) and Qwen3-VL 4B (3.3 GB). Needs a yes |
