import { clearCopies, listForCopies, requestSplits, saveCopyOf } from "@packages/db/copies/query";
import type { Database } from "@packages/db/database";
import { moveMarks } from "@packages/db/marks/query";
import { findCopies } from "./find-copies";

/** Works out which files are copies, and gives every other file of a started folder its work. */
export const saveCopies = (db: Database): void => {
  db.transaction((tx) => {
    const files = listForCopies(tx);
    const copies = findCopies(files);
    for (const { copyOf, id } of files) {
      const main = copies.get(id) ?? null;
      if (main !== copyOf) {
        saveCopyOf(tx, id, main);
        if (main) {
          moveMarks(tx, id, main);
        }
      }
    }
    clearCopies(tx);
    requestSplits(tx);
  });
};
