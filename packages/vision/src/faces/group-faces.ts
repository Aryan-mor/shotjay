import { randomUUID } from "node:crypto";

/** How alike a face and a group must be on average. Stricter than OpenCV's 0.363 for two faces. */
const SAME_PERSON = 0.42;

/** Only faces like these make groups. Others are too often alike by chance. */
const STARTER = { leastScore: 0.85, leastSharpness: 5, leastSide: 40, mostTurn: 0.4 };

/** Alike enough to ask the user. Measured between the average faces of two groups. */
const WORTH_ASKING = 0.55;

/** Only groups of this size are asked about. */
const LEAST_TO_ASK = 5;

/**
 * Two large groups of one person can share a few pictures, for example through a mirror or one face
 * in the wrong group. Up to this share of the smaller group does not count.
 */
const SHARED_BY_CHANCE = 0.02;

/** A group needs this many faces before a weak face may join it. */
const LEAST_FOR_WEAK = 3;

/** Above this, a face does not get better for being sharper. */
const SHARP_ENOUGH = 100;

export interface FaceToGroup {
  id: string;
  /** Groups the user said this face is not in. */
  not?: ReadonlySet<string>;
  /** Two faces in one picture are never the same person. */
  picture: string;
  score: number;
  sharpness: number;
  /** The shorter side of its box. */
  side: number;
  turn: number;
  vector: Float32Array;
}

export interface FaceGroup {
  faces: string[];
  id: string;
  /** The user put it away, so it is never joined or asked about on its own. */
  isHidden?: boolean;
  /** The name the user gave. Two different names are never joined. */
  name?: string;
  /** Groups the user said are other people. */
  not: Set<string>;
  pictures: Set<string>;
  /** All vectors added up, so that the average likeness takes one comparison. */
  sum: Float32Array;
}

// A plain loop: a wedding has millions of these comparisons.
const dot = (one: Float32Array, other: Float32Array): number => {
  let sum = 0;
  for (let index = 0; index < one.length; index += 1) {
    sum += (one[index] ?? 0) * (other[index] ?? 0);
  }
  return sum;
};

/** Whether two faces can be of one person. */
export const isAlike = (one: Float32Array, other: Float32Array): boolean =>
  dot(one, other) > SAME_PERSON;

const canStart = ({ score, sharpness, side, turn }: FaceToGroup): boolean =>
  side >= STARTER.leastSide &&
  score >= STARTER.leastScore &&
  sharpness >= STARTER.leastSharpness &&
  turn <= STARTER.mostTurn;

const worth = ({ sharpness, side }: FaceToGroup): number =>
  side * Math.min(sharpness, SHARP_ENOUGH);

const mayHold = (group: FaceGroup, face: FaceToGroup): boolean =>
  !group.pictures.has(face.picture) && !face.not?.has(group.id);

const bestGroup = (
  face: FaceToGroup,
  groups: readonly FaceGroup[],
  leastFaces: number,
): FaceGroup | undefined => {
  let best: FaceGroup | undefined;
  let bestLikeness = SAME_PERSON;
  for (const group of groups) {
    if (group.faces.length < leastFaces || !mayHold(group, face)) {
      continue;
    }
    const likeness = dot(face.vector, group.sum) / group.faces.length;
    if (likeness > bestLikeness) {
      best = group;
      bestLikeness = likeness;
    }
  }
  return best;
};

const add = (group: FaceGroup, { id, picture, vector }: FaceToGroup): void => {
  group.faces.push(id);
  group.pictures.add(picture);
  for (const [index, value] of vector.entries()) {
    group.sum[index] = (group.sum[index] ?? 0) + value;
  }
};

/**
 * A new group has the id of its first face, which no other group can have. Except the face that made a
 * group and was taken out of it: that id would put it back.
 */
const groupOf = (face: FaceToGroup): FaceGroup => ({
  faces: [face.id],
  id: face.not?.has(face.id) ? randomUUID() : face.id,
  not: new Set(),
  pictures: new Set([face.picture]),
  sum: Float32Array.from(face.vector),
});

/**
 * Puts new faces into the groups that are there, and makes new ones. A face that is in a group is
 * never moved. Changes `groups` and returns it.
 */
export const groupFaces = (faces: readonly FaceToGroup[], groups: FaceGroup[]): FaceGroup[] => {
  for (const face of faces.filter(canStart).toSorted((one, other) => worth(other) - worth(one))) {
    const group = bestGroup(face, groups, 1);
    if (group) {
      add(group, face);
    } else {
      groups.push(groupOf(face));
    }
  }
  for (const face of faces.filter((each) => !canStart(each))) {
    const group = bestGroup(face, groups, LEAST_FOR_WEAK);
    if (group) {
      add(group, face);
    }
  }
  return groups;
};

const wereTogether = (one: FaceGroup, other: FaceGroup): boolean => {
  const smaller = Math.min(one.pictures.size, other.pictures.size);
  return one.pictures.intersection(other.pictures).size > Math.floor(smaller * SHARED_BY_CHANCE);
};

/** False when the user or the pictures say that these are two people. */
const canBeOne = (one: FaceGroup, other: FaceGroup): boolean =>
  !one.isHidden &&
  !other.isHidden &&
  !one.not.has(other.id) &&
  !other.not.has(one.id) &&
  !wereTogether(one, other);

const mayJoin = (one: FaceGroup, other: FaceGroup): boolean =>
  !(one.name && other.name && one.name !== other.name) && canBeOne(one, other);

const alike = (one: FaceGroup, other: FaceGroup): number =>
  dot(one.sum, other.sum) / (one.faces.length * other.faces.length);

const takeIn = (into: FaceGroup, from: FaceGroup): void => {
  into.faces.push(...from.faces);
  into.name ??= from.name;
  into.pictures = into.pictures.union(from.pictures);
  into.not = into.not.union(from.not);
  into.sum = into.sum.map((value, index) => value + (from.sum[index] ?? 0));
};

/** What the user said about `from` is also true for the group that it went into. */
const renameRejected = (groups: readonly FaceGroup[], from: string, into: string): void => {
  for (const { not } of groups) {
    if (not.has(from)) {
      not.add(into);
    }
  }
};

/**
 * Joins groups that are alike enough, named ones and then larger ones first, so that a name is never
 * taken in by a group without one. Returns which group went into which, so
 * that the caller can move the faces. Changes `groups`.
 */
export const joinGroups = (groups: FaceGroup[]): Map<string, string> => {
  const joined = new Map<string, string>();
  groups.sort(
    (one, other) =>
      Number(Boolean(other.name)) - Number(Boolean(one.name)) ||
      other.faces.length - one.faces.length,
  );
  for (let index = 0; index < groups.length; index += 1) {
    const into = groups[index];
    for (let next = index + 1; into && next < groups.length; next += 1) {
      const from = groups[next];
      if (from && alike(into, from) > SAME_PERSON && mayJoin(into, from)) {
        takeIn(into, from);
        renameRejected(groups, from.id, into.id);
        joined.set(from.id, into.id);
        groups.splice(next, 1);
        next -= 1;
      }
    }
  }
  return joined;
};

export interface SamePersonGuess {
  into: string;
  one: string;
}

/** The likeness of the average faces. Unlike the mean over all pairs, it does not fall in large groups. */
const closestOf = (
  one: FaceGroup,
  others: readonly FaceGroup[],
  lengths: ReadonlyMap<FaceGroup, number>,
): FaceGroup | undefined => {
  let best: FaceGroup | undefined;
  let bestCloseness = WORTH_ASKING;
  for (const other of others) {
    const found = dot(one.sum, other.sum) / ((lengths.get(one) ?? 0) * (lengths.get(other) ?? 0));
    // The pictures are compared last, because that costs the most.
    if (found >= bestCloseness && canBeOne(one, other)) {
      best = other;
      bestCloseness = found;
    }
  }
  return best;
};

/**
 * Which groups without a name may be the same person as another one, at most one question for each.
 * A named person is preferred, and those questions come first.
 */
export const guessSamePeople = (
  groups: readonly FaceGroup[],
  named: ReadonlySet<string>,
): SamePersonGuess[] => {
  const asked = groups
    .filter((group) => !group.isHidden && group.faces.length >= LEAST_TO_ASK)
    .toSorted((one, other) => other.faces.length - one.faces.length);
  const lengths = new Map(asked.map((group) => [group, Math.sqrt(dot(group.sum, group.sum))]));
  const people = asked.filter(({ id }) => named.has(id));
  const unnamed = asked.filter(({ id }) => !named.has(id));
  const toPeople: SamePersonGuess[] = [];
  const toOthers: SamePersonGuess[] = [];
  for (const [index, one] of unnamed.entries()) {
    const person = closestOf(one, people, lengths);
    // Only larger ones, so that no pair is asked about twice.
    const into = person ?? closestOf(one, unnamed.slice(0, index), lengths);
    if (into) {
      (person ? toPeople : toOthers).push({ into: into.id, one: one.id });
    }
  }
  return [...toPeople, ...toOthers];
};
