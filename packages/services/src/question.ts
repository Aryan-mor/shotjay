export interface Picture {
  /** Said right before the picture. */
  label: string;
  /** As base64. */
  jpeg: string;
}

export interface Turn {
  pictures?: readonly Picture[];
  role: "assistant" | "user";
  text: string;
}

export interface Question {
  /** What stays the same from film to film, so that a service can keep it in its cache. */
  rules: string;
  turns: readonly Turn[];
}

export interface Answer {
  /** In dollars. Null when nobody knows the price of the model. */
  cost: null | number;
  text: string;
}
