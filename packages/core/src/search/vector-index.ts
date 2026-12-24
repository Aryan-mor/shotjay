import type { Database } from "@packages/db/database";
import type { FileId } from "@packages/db/files/file-schema";
import type { MomentId } from "@packages/db/moments/moment-schema";
import { listVectors } from "@packages/db/moments/vector-query";
import { dot, unpack } from "@packages/vision/vectors/vectors";

interface Frame {
  momentId: MomentId;
  vector: Float32Array;
}

export interface Match {
  /** How far above the mean of the library it is, in standard deviations. */
  score: number;
  /** Of the picture that fits best. */
  vector: Float32Array;
}

/** Keeps the vectors of the library in memory, because comparing all of them is quick there. */
export const createVectorIndex = (db: Database) => {
  const files = new Map<FileId, Frame[]>();
  const changed = new Set<FileId>();
  let isLoaded = false;

  const load = (fileId?: FileId): void => {
    for (const { fileId: id, momentId, vector } of listVectors(db, fileId)) {
      if (vector) {
        const frames = files.get(id) ?? [];
        frames.push({ momentId, vector: unpack(vector) });
        files.set(id, frames);
      }
    }
  };

  const refresh = (): void => {
    if (!isLoaded) {
      load();
      isLoaded = true;
    }
    for (const fileId of changed) {
      files.delete(fileId);
      load(fileId);
    }
    changed.clear();
  };

  return {
    /** Compares every picture. A moment counts as much as its best one. */
    compare: (query: Float32Array): Map<MomentId, Match> => {
      refresh();
      const best = new Map<MomentId, Match>();
      let count = 0;
      let sum = 0;
      let squares = 0;
      for (const { momentId, vector } of [...files.values()].flat()) {
        const score = dot(query, vector);
        count += 1;
        sum += score;
        squares += score * score;
        const known = best.get(momentId);
        if (!known || score > known.score) {
          best.set(momentId, { score, vector });
        }
      }
      const middle = sum / count;
      const spread = Math.sqrt(Math.max(squares / count - middle * middle, 0)) || 1;
      for (const match of best.values()) {
        match.score = (match.score - middle) / spread;
      }
      return best;
    },
    /** The vectors of a file have to be read again before the next search. */
    markChanged: (fileId: FileId): void => {
      if (isLoaded) {
        changed.add(fileId);
      }
    },
    refresh,
    vectorsOf: (fileId: FileId, wanted: MomentId): Float32Array[] => {
      refresh();
      return (files.get(fileId) ?? [])
        .filter(({ momentId }) => momentId === wanted)
        .map(({ vector }) => vector);
    },
  };
};

export type VectorIndex = ReturnType<typeof createVectorIndex>;
