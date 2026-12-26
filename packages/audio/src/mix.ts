import { readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { streamTool, toolInput } from "@packages/media/run-tool";
import { makeEffect, MIX_RATE, type Sound } from "./effects";
import type { Loudness, MixInput } from "./mix-schema";

/** Left and right, one after the other in the array. */
const CHANNELS = 2;
const TARGET_LOUDNESS = -14;
/** The encoder of the finished file adds up to two decibels to a peak. */
const MOST_PEAK = 0.7;
/** So many times the rate, because the real peak is mostly between two samples. */
const FINER = 4;
/** The level at which songs come together, so that none is louder than the other. */
const SONG_LEVEL = 0.16;

const FADE_IN = 1.2;
const FADE_OUT = 2.2;
const CLICK_FREE = 0.004;
const TAPE_SECONDS = 0.5;

type MusicPart = MixInput["music"][number];

const run = (args: readonly string[], folder: string, onMessage: (line: string) => boolean) =>
  streamTool(["-nostats", "-progress", "pipe:1", ...args], {
    folder,
    onData: () => undefined,
    onMessage,
  });

const quietly = (args: readonly string[], folder: string): Promise<void> =>
  run(["-v", "error", ...args], folder, () => false);

/** A song goes on after its part while it fades out or slows down. */
const tailOf = ({ end }: MusicPart): number => {
  if (end === "cut") {
    return CLICK_FREE;
  }
  return end === "fade" ? FADE_OUT : TAPE_SECONDS;
};

const readPart = async (part: MusicPart, work: string, name: string): Promise<Float32Array> => {
  const file = path.join(work, name);
  await quietly(
    [
      ...["-ss", part.from.toFixed(4), "-t", (part.seconds + tailOf(part)).toFixed(4)],
      ...["-i", toolInput(part.file), "-map", "0:a:0", "-ac", String(CHANNELS)],
      ...["-ar", String(MIX_RATE), "-f", "f32le", "-y", toolInput(file)],
    ],
    work,
  );
  const bytes = await readFile(file);
  return new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
};

const levelOf = (sound: Float32Array): number => {
  let sum = 0;
  for (const value of sound) {
    sum += value * value;
  }
  return Math.sqrt(sum / Math.max(sound.length, 1)) || 1;
};

/** The place in the song, in frames, that is heard after the tape was stopped. */
const tapePlace = (since: number): number => {
  const length = TAPE_SECONDS * MIX_RATE;
  const part = Math.min(since / length, 1);
  return length * (part - part ** 2 / 2);
};

/** Adds one stretch of a song. `gain` brings all stretches of one song to the same level. */
const addMusic = (mix: Float32Array, part: MusicPart, sound: Float32Array, gain: number): void => {
  const start = Math.round(part.at * MIX_RATE);
  const length = Math.round(part.seconds * MIX_RATE);
  const tail = Math.round(tailOf(part) * MIX_RATE);
  const fadeIn = (part.join === "fade" ? FADE_IN : CLICK_FREE) * MIX_RATE;
  for (let frame = 0; frame < length + tail; frame += 1) {
    const since = frame - length;
    const isTape = part.end === "tape-stop" && since > 0;
    const place = isTape ? length + tapePlace(since) : frame;
    const volume = gain * Math.min(1, frame / fadeIn) * (since > 0 ? 1 - since / tail : 1);
    const whole = Math.floor(place);
    const rest = place - whole;
    for (let channel = 0; channel < CHANNELS; channel += 1) {
      const target = (start + frame) * CHANNELS + channel;
      const one = sound[whole * CHANNELS + channel] ?? 0;
      const next = sound[(whole + 1) * CHANNELS + channel] ?? one;
      if (target < mix.length) {
        mix[target] = (mix[target] ?? 0) + (one + (next - one) * rest) * volume;
      }
    }
  }
};

const addEffect = (mix: Float32Array, at: number, sound: Sound): void => {
  const start = Math.round(at * MIX_RATE);
  for (const [index, value] of sound.entries()) {
    const frame = start + index;
    if (frame >= 0 && (frame + 1) * CHANNELS <= mix.length) {
      mix[frame * CHANNELS] = (mix[frame * CHANNELS] ?? 0) + value;
      mix[frame * CHANNELS + 1] = (mix[frame * CHANNELS + 1] ?? 0) + value;
    }
  }
};

const SILENT = -60;

/** Silence has no number, but the word "-inf". */
const levelAfter = (text: string, label: RegExp): number =>
  Number(label.exec(text)?.groups?.value ?? SILENT);

/** How loud a file is, as a person hears it. */
export const measureLoudness = async (file: string, folder: string): Promise<Loudness> => {
  const lines: string[] = [];
  await run(
    [
      "-hide_banner",
      "-i",
      toolInput(file),
      "-map",
      "0:a:0",
      "-af",
      "ebur128=peak=true",
      "-f",
      "null",
      "-",
    ],
    folder,
    (line) => {
      lines.push(line);
      return true;
    },
  );
  const summary = lines.join("\n").split("Summary:").at(-1) ?? "";
  return {
    loudness: levelAfter(summary, /I:\s*(?<value>-?[\d.]+)/),
    peak: levelAfter(summary, /Peak:\s*(?<value>-?[\d.]+)/),
  };
};

/** Brings a file to the loudness that video sites expect, without a peak that is cut off. */
const master = async (raw: string, target: string, work: string): Promise<Loudness> => {
  const first = await measureLoudness(raw, work);
  let gain = first.loudness > SILENT ? TARGET_LOUDNESS - first.loudness : 0;
  let result = first;
  const unfinished = path.join(work, "finished.wav");
  // The limiter takes some loudness away, so the second round gives that back.
  for (let round = 0; round < 2; round += 1) {
    const limiter = `aresample=${MIX_RATE * FINER},alimiter=limit=${MOST_PEAK}:attack=4:release=80:level=false:latency=1,aresample=${MIX_RATE}`;
    await quietly(
      [
        ...["-i", toolInput(raw), "-af", `volume=${gain.toFixed(2)}dB,${limiter}`],
        ...["-c:a", "pcm_s24le", "-y", toolInput(unfinished)],
      ],
      work,
    );
    result = await measureLoudness(unfinished, work);
    gain += result.loudness > SILENT ? TARGET_LOUDNESS - result.loudness : 0;
  }
  await rename(unfinished, target);
  return result;
};

/** Makes the whole sound of a film. Nothing that a camera recorded is in it. */
export const mixFilm = async ({
  cues,
  music,
  seconds,
  target,
  work,
}: MixInput): Promise<Loudness> => {
  const mix = new Float32Array(Math.round(seconds * MIX_RATE) * CHANNELS);
  const gains = new Map<string, number>();
  for (const [index, part] of music.entries()) {
    const sound = await readPart(part, work, `part-${index}.raw`);
    const gain = gains.get(part.file) ?? SONG_LEVEL / levelOf(sound);
    gains.set(part.file, gain);
    addMusic(mix, part, sound, gain);
  }
  for (const { at, cue } of cues) {
    const { peak, sound } = makeEffect(cue);
    addEffect(mix, at - peak, sound);
  }
  const raw = path.join(work, "mix.raw");
  await writeFile(raw, Buffer.from(mix.buffer));
  const wave = path.join(work, "mix.wav");
  await quietly(
    [
      ...["-f", "f32le", "-ar", String(MIX_RATE), "-ac", String(CHANNELS), "-i", toolInput(raw)],
      ...["-c:a", "pcm_f32le", "-y", toolInput(wave)],
    ],
    work,
  );
  return master(wave, target, work);
};
