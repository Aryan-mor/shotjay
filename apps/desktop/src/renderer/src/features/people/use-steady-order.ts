import { useState } from "react";
import type { Person } from "./person-card";

/**
 * Keeps every group where it was first seen, and puts new ones at the end. Without this, cards move
 * while faces are still searched, because the groups grow.
 */
export const useSteadyOrder = (people: readonly Person[]): Person[] => {
  const [order, setOrder] = useState<readonly Person["id"][]>([]);
  const places = new Map(order.map((id, place) => [id, place]));
  const added = people.filter(({ id }) => !places.has(id));
  if (added.length > 0) {
    setOrder([...order, ...added.map(({ id }) => id)]);
  }
  return people.toSorted(
    (one, other) => (places.get(one.id) ?? order.length) - (places.get(other.id) ?? order.length),
  );
};
