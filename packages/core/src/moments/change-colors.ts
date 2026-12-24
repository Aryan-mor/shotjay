import type { Connection } from "@packages/db/database";
import { listSplitProfiles, requestJob } from "@packages/db/jobs/query";
import type { CoreContext } from "../define-command";

const readProfiles = (db: Connection) =>
  new Map(listSplitProfiles(db).map(({ fileId, profile }) => [fileId, profile ?? "normal"]));

/** Makes a change to the chosen colors, and new pictures for every clip that looks different now. */
export const changeColors = (
  { db, queue }: Pick<CoreContext, "db" | "queue">,
  change: (tx: Connection) => void,
): void => {
  db.transaction((tx) => {
    const before = readProfiles(tx);
    change(tx);
    for (const [fileId, profile] of readProfiles(tx)) {
      if (before.get(fileId) !== profile) {
        requestJob(tx, fileId, "split");
      }
    }
  });
  queue.startMore();
};
