import { z } from "zod";
import { colorProfileSchema } from "@packages/db/files/color-profile-schema";
import { listFolderFiles } from "@packages/db/files/file-list";
import { fileIdSchema } from "@packages/db/files/file-schema";
import { saveChosenProfile } from "@packages/db/files/query";
import { sourceIdSchema } from "@packages/db/sources/source-id";
import { defineCommand } from "../define-command";
import { changeColors } from "../moments/change-colors";
import { FILES_PER_PAGE } from "./file-limits";

export const FILE_COMMANDS = {
  "files.list": defineCommand({
    agents: true,
    description: `List the files of one folder by name, ${FILES_PER_PAGE} on a page. The first page is 0.`,
    effect: "read",
    input: z.object({
      folder: z.string(),
      page: z.number().int().nonnegative(),
      sourceId: sourceIdSchema,
    }),
    run: ({ db }, { folder, page, sourceId }) =>
      listFolderFiles(db, {
        folder,
        limit: FILES_PER_PAGE,
        offset: page * FILES_PER_PAGE,
        sourceId,
      }),
  }),
  "files.setColor": defineCommand({
    agents: false,
    description:
      "Choose the color profile of one clip. Without a profile, the mark of the camera or the choice for the folder counts again.",
    effect: "write",
    input: z.object({ id: fileIdSchema, profile: colorProfileSchema.nullable() }),
    run: (context, { id, profile }) => {
      changeColors(context, (tx) => {
        if (!saveChosenProfile(tx, id, profile)) {
          throw new Error("This file is no longer in the library");
        }
      });
    },
  }),
};
