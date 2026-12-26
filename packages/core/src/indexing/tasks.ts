import { z } from "zod";
import { faceSchema } from "@packages/db/faces/face-schema";
import { colorProfileSchema } from "@packages/db/files/color-profile-schema";
import { mediaKindSchema, millisecondsSchema } from "@packages/db/files/file-schema";
import { vectorSchema } from "@packages/db/moments/vector-schema";
import { languageSchema, sentenceSchema } from "@packages/db/speech/speech-schema";
import { colorSamplesSchema } from "@packages/media/color/color-samples-schema";
import { scanSchema } from "@packages/media/folder/scan-schema";
import { fileDetailsSchema } from "@packages/media/identify/file-details";
import { measureInputSchema, measureSchema } from "@packages/media/measure/measure-schema";
import { clipSchema } from "@packages/media/picture/clip";
import { previewInputSchema } from "@packages/media/preview/preview-schema";
import { joinInputSchema, shotInputSchema } from "@packages/media/render/render-schema";
import { splitFoldersSchema, splitSchema } from "@packages/media/split/split-schema";

/** Work that the indexer process does. It reads files and answers, and never touches the database. */
export interface Task<Input extends z.ZodType, Output extends z.ZodType> {
  input: Input;
  name: string;
  output: Output;
}

const defineTask = <Input extends z.ZodType, Output extends z.ZodType>(
  task: Task<Input, Output>,
): Task<Input, Output> => task;

export const SCAN = defineTask({
  input: z.object({ root: z.string() }),
  name: "scan",
  output: scanSchema,
});

export const IDENTIFY = defineTask({
  input: z.object({ file: z.string(), kind: mediaKindSchema }),
  name: "identify",
  output: fileDetailsSchema,
});

export const SPLIT_VIDEO = defineTask({
  input: z.object({ clip: clipSchema, folders: splitFoldersSchema }),
  name: "split-video",
  output: splitSchema,
});

export const SPLIT_PHOTO = defineTask({
  input: z.object({
    folders: splitFoldersSchema,
    photo: clipSchema.pick({ file: true, height: true, width: true }),
  }),
  name: "split-photo",
  output: splitSchema,
});

export const EMBED_PICTURES = defineTask({
  input: z.object({
    /** The folder with the search model. */
    model: z.string(),
    pictures: z.array(z.string()),
  }),
  name: "embed-pictures",
  output: z.array(vectorSchema),
});

export const EMBED_PHOTO = defineTask({
  input: z.object({ file: z.string(), model: z.string() }),
  name: "embed-photo",
  output: vectorSchema,
});

export const EMBED_TEXTS = defineTask({
  input: z.object({ model: z.string(), texts: z.array(z.string()) }),
  name: "embed-texts",
  output: z.array(vectorSchema),
});

export const MEASURE = defineTask({
  input: measureInputSchema,
  name: "measure",
  output: measureSchema,
});

export const PREVIEW = defineTask({
  input: previewInputSchema,
  name: "preview",
  output: z.void(),
});

export const RENDER_SHOT = defineTask({
  input: shotInputSchema,
  name: "render-shot",
  output: z.void(),
});

export const JOIN_SHOTS = defineTask({
  input: joinInputSchema,
  name: "join-shots",
  output: z.void(),
});

export const COLOR_SAMPLES = defineTask({
  input: z.object({
    duration: millisecondsSchema.nullable(),
    file: z.string(),
    /** Where the color tables for ffmpeg are kept. */
    tableFolder: z.string(),
  }),
  name: "color-samples",
  output: colorSamplesSchema,
});

export const TRANSCRIBE = defineTask({
  input: z.object({
    file: z.string(),
    languages: z.array(languageSchema).nonempty(),
    /** The folder with the speech model. */
    model: z.string(),
    /** Only this stretch, in seconds, in the first of the languages. */
    span: z.object({ end: z.number(), start: z.number() }).optional(),
    /** `tinyasr.wasm`, which is part of the app. */
    wasm: z.string(),
    /** Where the sound can be kept while it is heard. */
    work: z.string(),
  }),
  name: "transcribe",
  output: z.array(sentenceSchema),
});

export const FIND_FACES = defineTask({
  input: z.object({
    file: z.string(),
    height: z.number().int().positive(),
    /** The folder with the face model. */
    model: z.string(),
    /** Where the small pictures of the faces go. */
    pictures: z.string(),
    profile: colorProfileSchema,
    /** Where the color tables for ffmpeg are kept. */
    tableFolder: z.string(),
    /** The times of the frames to look at, in milliseconds. Null for a photo. */
    times: z.array(millisecondsSchema).nullable(),
    width: z.number().int().positive(),
  }),
  name: "find-faces",
  output: z.array(faceSchema.extend({ at: millisecondsSchema })),
});

export const TIMECODE = defineTask({
  input: z.object({ file: z.string() }),
  name: "timecode",
  output: z.string().nullable(),
});

export const requestSchema = z.object({
  id: z.number().int(),
  input: z.unknown(),
  name: z.string(),
});
export type Request = z.infer<typeof requestSchema>;

export const replySchema = z.discriminatedUnion("ok", [
  z.object({ id: z.number().int(), ok: z.literal(true), value: z.unknown() }),
  z.object({
    /** What cannot go on, when more than this one file is concerned. */
    blocks: z.enum(["everything", "model", "nothing"]),
    id: z.number().int(),
    ok: z.literal(false),
    problem: z.string(),
  }),
]);
export type Reply = z.infer<typeof replySchema>;
