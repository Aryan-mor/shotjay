/** A picture as three bytes for each point: red, green and blue. */
export interface Picture {
  data: Uint8Array;
  height: number;
  width: number;
}

export type Point = readonly [x: number, y: number];

/** The eyes, the tip of the nose and the corners of the mouth, from left to right in the picture. */
export type Landmarks = readonly [Point, Point, Point, Point, Point];

export interface Box {
  height: number;
  width: number;
  x: number;
  y: number;
}

export interface Detection {
  box: Box;
  landmarks: Landmarks;
  /** How sure the detector is, from 0 to 1. */
  score: number;
}
