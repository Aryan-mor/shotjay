import type { Cue } from "@packages/film/vocabulary";

/** Everything is mixed at this rate. */
export const MIX_RATE = 48_000;

export type Sound = Float32Array;

const TURN = 2 * Math.PI;

/** Always the same "chance", so that a film sounds the same every time it is drawn. */
const createNoise = (seed: number): (() => number) => {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 2 ** 31 - 1;
  };
};

const make = (seconds: number, valueAt: (time: number, index: number) => number): Sound =>
  Float32Array.from({ length: Math.round(seconds * MIX_RATE) }, (_, index) =>
    valueAt(index / MIX_RATE, index),
  );

/** A filter that lets one band through. Its middle can move while the sound goes on. */
const createBand = (width: number) => {
  let low = 0;
  let band = 0;
  return (input: number, frequency: number): number => {
    const speed = 2 * Math.sin((Math.PI * Math.min(frequency, MIX_RATE / 7)) / MIX_RATE);
    low += speed * band;
    band += speed * (input - low - width * band);
    return band;
  };
};

const scaled = (sound: Sound, loudest: number): Sound => {
  const peak = sound.reduce((most, value) => Math.max(most, Math.abs(value)), 0) || 1;
  return sound.map((value) => (value / peak) * loudest);
};

const boom = (): Sound => {
  const noise = createNoise(1);
  const band = createBand(1.2);
  let phase = 0;
  return make(1.6, (time) => {
    phase += (TURN * (38 + 70 * Math.exp(-time * 18))) / MIX_RATE;
    return (
      Math.sin(phase) * Math.exp(-time * 3.2) + band(noise(), 900) * Math.exp(-time * 20) * 0.7
    );
  });
};

const RISER_SECONDS = 1.6;

const riser = (): Sound => {
  const noise = createNoise(2);
  const band = createBand(0.35);
  return make(RISER_SECONDS, (time) => {
    const part = time / RISER_SECONDS;
    return band(noise(), 300 * 16 ** part) * part ** 2.2;
  });
};

const whoosh = (): Sound => {
  const noise = createNoise(3);
  const band = createBand(0.5);
  return make(0.55, (time) => {
    const shape = Math.sin((Math.PI * time) / 0.55) ** 2;
    return band(noise(), 500 + 3200 * shape) * shape;
  });
};

/** A record pulled back and forth. Made of a buzz, because the song itself is not known here. */
const scratch = (): Sound => {
  const noise = createNoise(4);
  const band = createBand(0.25);
  let phase = 0;
  return make(0.5, (time) => {
    const part = time / 0.5;
    const speed = Math.abs(Math.sin(part * Math.PI * 2.5)) * (1 - part * 0.5);
    phase += (TURN * 420 * speed) / MIX_RATE;
    const buzz = Math.sin(phase) + 0.5 * Math.sin(phase * 2.7);
    return (buzz * 0.4 + band(noise(), 600 + 2600 * speed) * 1.5) * speed ** 0.6 * (1 - part ** 6);
  });
};

const crickets = (): Sound =>
  make(1.6, (time) => {
    const chirp = time % 0.62 < 0.26 ? Math.max(Math.sin(TURN * 30 * time), 0) : 0;
    return Math.sin(TURN * 4300 * time) * chirp;
  });

const beep = (): Sound =>
  make(
    0.09,
    (time) => Math.sin(TURN * 1450 * time) * Math.min(1, time / 0.004, (0.09 - time) / 0.004),
  );

const shutter = (): Sound => {
  const noise = createNoise(5);
  const band = createBand(0.8);
  return make(0.16, (time) => {
    const click = Math.exp(-time * 160) + 0.7 * Math.exp(-Math.abs(time - 0.075) * 190);
    return band(noise(), 3000) * click;
  });
};

const heartbeat = (): Sound =>
  make(0.9, (time) => {
    const hit = (from: number): number =>
      time < from ? 0 : Math.sin(TURN * 52 * (time - from)) * Math.exp(-(time - from) * 14);
    return hit(0) + 0.7 * hit(0.26);
  });

const ding = (): Sound =>
  make(1.8, (time) =>
    [1, 2.76, 5.4].reduce(
      (sum, part, index) =>
        sum +
        (Math.sin(TURN * 1320 * part * time) * Math.exp(-time * (2.6 + 3 * index))) / (index + 1),
      0,
    ),
  );

/** The rattle of an old projector. */
const projector = (): Sound => {
  const noise = createNoise(6);
  const band = createBand(0.6);
  return make(2.4, (time) => {
    const tooth = Math.exp(-((time * 18) % 1) * 9);
    const edge = Math.min(1, time / 0.1, (2.4 - time) / 0.6);
    return band(noise(), 1800) * (0.25 + tooth) * edge;
  });
};

interface Effect {
  /** The loudest value. A song is at about 0.7. */
  level: number;
  make: () => Sound;
  /** The second of the sound that has to fall on the time of the cue. */
  peak: number;
}

const EFFECTS: Record<Cue, Effect> = {
  beep: { level: 0.16, make: beep, peak: 0 },
  boom: { level: 0.62, make: boom, peak: 0 },
  crickets: { level: 0.14, make: crickets, peak: -0.35 },
  ding: { level: 0.2, make: ding, peak: 0 },
  heartbeat: { level: 0.6, make: heartbeat, peak: 0 },
  projector: { level: 0.12, make: projector, peak: 0 },
  // It ends on the cue, so that it leads up to it.
  riser: { level: 0.22, make: riser, peak: RISER_SECONDS },
  scratch: { level: 0.4, make: scratch, peak: 0 },
  shutter: { level: 0.4, make: shutter, peak: 0 },
  whoosh: { level: 0.26, make: whoosh, peak: 0.27 },
};

/** The sound of a cue, made by code, so that no license is needed. */
export const makeEffect = (cue: Cue): { peak: number; sound: Sound } => {
  const { level, make: makeSound, peak } = EFFECTS[cue];
  return { peak, sound: scaled(makeSound(), level) };
};
