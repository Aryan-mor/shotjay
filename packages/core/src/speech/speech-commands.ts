import { z } from "zod";
import { millisecondsSchema } from "@packages/db/files/file-schema";
import { readLanguages, saveLanguages } from "@packages/db/library/query";
import { momentIdSchema } from "@packages/db/moments/moment-schema";
import { findMoment } from "@packages/db/moments/query";
import { joinWords } from "@packages/db/speech/languages";
import {
  findSentence,
  listSpeech,
  markSentence,
  type SpokenSentence,
} from "@packages/db/speech/query";
import { languageSchema, type Language } from "@packages/db/speech/speech-schema";
import { defineCommand, type CoreContext } from "../define-command";
import { uniformWords } from "../search/uniform-text";
import { askSpeaker } from "./ask-speaker";

const LONGEST_SENTENCE = 2000;

const sentenceIdSchema = z.number().int().positive();

const getSentence = ({ db }: CoreContext, id: number): SpokenSentence => {
  const sentence = findSentence(db, id);
  if (!sentence) {
    throw new Error("This sentence is no longer in the library");
  }
  return sentence;
};

const assertCanHear = ({ db, models }: CoreContext, language: Language): void => {
  if (!readLanguages(db).includes(language)) {
    throw new Error("Choose this language in Settings first");
  }
  if (models.speech.state().status !== "ready") {
    throw new Error("Download the speech model for this language first");
  }
};

export const SPEECH_COMMANDS = {
  "library.languages": defineCommand({
    agents: true,
    description: "Say which languages are spoken in the footage of this library.",
    effect: "read",
    input: z.object({}),
    run: ({ db }) => readLanguages(db),
  }),
  "library.set-languages": defineCommand({
    agents: false,
    description:
      "Choose the languages that are spoken in the footage. Files that were already heard stay as they are.",
    effect: "write",
    input: z.object({ languages: z.array(languageSchema).nonempty() }),
    run: ({ db, models }, { languages }) => {
      const chosen = [...new Set(languages)];
      saveLanguages(db, chosen);
      models.speech.choose(chosen);
    },
  }),
  "speech.correct": defineCommand({
    agents: false,
    description:
      "Put the right text in the place of a recognized sentence, or confirm it by sending the same text. An empty text removes the sentence.",
    effect: "write",
    input: z.object({ id: sentenceIdSchema, text: z.string().trim().max(LONGEST_SENTENCE) }),
    run: (context, { id, text }) => {
      const sentence = getSentence(context, id);
      context.db.transaction((tx) => {
        const said = { isConfirmed: true, language: sentence.language, text };
        markSentence(tx, sentence, said, uniformWords);
      });
    },
  }),
  "speech.read": defineCommand({
    agents: true,
    description:
      "List what is said in a moment, sentence by sentence, with times in milliseconds. A text that is not confirmed is a guess.",
    effect: "read",
    input: z.object({ momentId: momentIdSchema }),
    run: ({ db }, { momentId }) => {
      const moment = findMoment(db, momentId);
      if (!moment) {
        return [];
      }
      const span = {
        end: millisecondsSchema.parse(moment.end),
        start: millisecondsSchema.parse(moment.start),
      };
      return listSpeech(db, moment.fileId, span).map(
        ({ end, id, isConfirmed, language, start, text }) => ({
          end,
          id,
          isConfirmed,
          language,
          start,
          text,
        }),
      );
    },
  }),
  "speech.set-language": defineCommand({
    agents: false,
    description: "Say in which language a sentence is, and recognize that part again.",
    effect: "write",
    input: z.object({ id: sentenceIdSchema, language: languageSchema }),
    run: async (context, { id, language }) => {
      const sentence = getSentence(context, id);
      assertCanHear(context, language);
      const { db, folder, models, speaker, speechWasm } = context;
      const heard = await askSpeaker({
        db,
        fileId: sentence.fileId,
        folder,
        languages: [language],
        model: models.speech.folder,
        span: { end: sentence.end / 1000, start: sentence.start / 1000 },
        speaker,
        speechWasm,
      });
      const text = joinWords(
        heard.flatMap(({ words }) => words),
        language,
      );
      if (text === "") {
        throw new Error("Nothing was recognized in this language");
      }
      db.transaction((tx) => {
        markSentence(tx, sentence, { isConfirmed: false, language, text }, uniformWords);
      });
    },
  }),
};
