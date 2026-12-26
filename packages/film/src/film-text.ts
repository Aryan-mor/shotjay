import type { Shot } from "./plan-schema";
import type { Timeline } from "./timeline";
import { FILM_RATE, type TextPlace, type TextStyle } from "./vocabulary";
import { withNames } from "./with-names";

/** The size of the drawing. Another size of the film only scales it. */
const WIDTH = 1920;
const HEIGHT = 1080;

/** The wide space at which a line of large letters still fits. */
const WIDEST = 1700;
const NAME_SIZE = 250;
const TITLE_SIZE = 120;
/** The usual width of a letter in these fonts, as a part of its height. */
const LETTER_WIDTH = 0.52;

const BLUE = "&HFFE27A&";
const WHITE = "&HFFFFFF&";
const ORANGE = "&H3CC8FF&";
const RED = "&H3A3AFF&";

interface StyleLook {
  align: number;
  font: string;
  isItalic?: boolean;
  /** The space left free on both sides. Longer lines are broken. */
  margin?: number;
  outline?: number;
  shadow?: number;
  size: number;
  spacing?: number;
}

const STYLES: Record<string, StyleLook> = {
  Box: { align: 7, font: "Arial", size: 20 },
  Card: { align: 5, font: "Georgia", margin: 230, size: 100, spacing: 1 },
  Elegant: { align: 5, font: "Georgia", isItalic: true, shadow: 2, size: 92, spacing: 4 },
  ElegantLine: { align: 5, font: "Georgia", shadow: 2, size: 42, spacing: 8 },
  Line: { align: 1, font: "Impact", shadow: 3, size: 58, spacing: 6 },
  Meter: { align: 4, font: "Impact", outline: 2, size: 46, spacing: 3 },
  Name: { align: 1, font: "Impact", shadow: 6, size: NAME_SIZE, spacing: 4 },
  Sub: { align: 2, font: "Arial", outline: 3, shadow: 1, size: 54 },
  Title: { align: 5, font: "Impact", shadow: 4, size: TITLE_SIZE, spacing: 14 },
};

const styleLine = (
  name: string,
  {
    align,
    font,
    isItalic = false,
    margin = 60,
    outline = 0,
    shadow = 0,
    size,
    spacing = 0,
  }: StyleLook,
): string =>
  `Style: ${name},${font},${size},&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,${isItalic ? 0 : -1},${isItalic ? -1 : 0},0,0,100,100,${spacing},0,1,${outline},${shadow},${align},${margin},${margin},60,1`;

const HEADER = [
  "[Script Info]",
  "ScriptType: v4.00+",
  `PlayResX: ${WIDTH}`,
  `PlayResY: ${HEIGHT}`,
  "WrapStyle: 0",
  "[V4+ Styles]",
  "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
  ...Object.entries(STYLES).map(([name, look]) => styleLine(name, look)),
  "[Events]",
  "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
];

const clock = (seconds: number): string => {
  const time = Math.max(seconds, 0);
  const minutes = String(Math.floor(time / 60) % 60).padStart(2, "0");
  return `${Math.floor(time / 3600)}:${minutes}:${(time % 60).toFixed(2).padStart(5, "0")}`;
};

/** Braces and backslashes are commands of the format. */
const plain = (words: string): string => words.replaceAll(/[{}\\]/g, "").replaceAll(/\s+/g, " ");

const sizeFor = (words: string, most: number): number =>
  Math.round(Math.min(most, WIDEST / (Math.max(words.length, 1) * LETTER_WIDTH)));

interface Words {
  end: number;
  line: string;
  place: TextPlace;
  start: number;
  words: string;
}

type Drawer = (words: Words) => string[];

/** The middle of large words, clear of the bars of a wide film. */
const MIDDLE: Record<TextPlace, number> = { bottom: 800, center: 540, top: 270 };

const largeAt = (place: TextPlace, line: string): number => MIDDLE[place] - (line ? 40 : 0);

const say = (style: string, start: number, end: number, text: string): string =>
  `Dialogue: 0,${clock(start)},${clock(end)},${style},,0,0,0,,${text}`;

const meterColor = (value: number): string => {
  if (value > 80) {
    return WHITE;
  }
  return value > 30 ? ORANGE : RED;
};

const METER_WIDTH = 5;

const box = (start: number, end: number, tags: string, width: number): string =>
  say(
    "Box",
    start,
    end,
    `{\\pos(290,64)${tags}\\bord0}{\\p1}m 0 0 l ${width} 0 ${width} 36 0 36{\\p0}`,
  );

/** A thin double frame, as around the words of a silent film. */
const cardFrame = (start: number, end: number): string[] =>
  [90, 112].map((inset, index) => {
    const right = WIDTH - 2 * inset;
    const bottom = HEIGHT - 2 * inset;
    const tags = `{\\an7\\pos(${inset},${inset})\\1a&HFF&\\3c&HD8E8F0&\\bord${3 - 2 * index}\\shad0}`;
    return say(
      "Box",
      start,
      end,
      `${tags}{\\p1}m 0 0 l ${right} 0 ${right} ${bottom} 0 ${bottom}{\\p0}`,
    );
  });

/** A soft shadow all around, so that thin letters can be read on a bright picture. */
const HALO = "\\bord7\\blur9\\3a&H60&\\shad0";

const nameCard: Drawer = ({ end, line, start, words }) => [
  say(
    "Name",
    start + 0.12,
    end,
    `{\\pos(110,900)\\fs${sizeFor(words, NAME_SIZE)}\\fscx260\\fscy260\\alpha&HFF&\\t(0,130,\\fscx100\\fscy100\\alpha&H00&)}${words.toUpperCase()}`,
  ),
  ...(line
    ? [
        say(
          "Line",
          start + 0.5,
          end,
          `{\\pos(118,985)\\1c${BLUE}\\fad(120,0)}${line.toUpperCase()}`,
        ),
      ]
    : []),
];

const DRAWERS: Record<TextStyle, Drawer> = {
  elegant: ({ end, line, place, start, words }) => [
    say(
      "Elegant",
      start + 0.15,
      end,
      `{\\pos(960,${largeAt(place, line)})${HALO}\\fad(600,450)}${words}`,
    ),
    ...(line
      ? [
          say(
            "ElegantLine",
            start + 0.5,
            end,
            `{\\pos(960,${MIDDLE[place] + 70})${HALO}\\fad(600,450)}${line}`,
          ),
        ]
      : []),
  ],
  intertitle: ({ end, line, start, words }) => [
    ...cardFrame(start, end),
    say(
      "Card",
      start + 0.05,
      end - 0.05,
      `{\\pos(960,540)\\1c&HD8E8F0&\\fad(120,100)}${words}${line ? `\\N{\\fs62}${line}` : ""}`,
    ),
  ],
  meter: ({ end, line, start, words }) => {
    const value = Math.min(Math.max(Number.parseInt(line, 10) || 0, 0), 100);
    const color = meterColor(value);
    return [
      say("Meter", start, end, `{\\pos(90,82)}${words}`),
      say("Meter", start, end, `{\\pos(812,82)\\1c${color}}${value}%`),
      box(start, end, "\\1a&H90&", 100 * METER_WIDTH),
      ...(value > 0 ? [box(start, end, `\\1c${color}`, value * METER_WIDTH)] : []),
    ];
  },
  "name-card": nameCard,
  subtitle: ({ end, start, words }) => [say("Sub", start + 0.08, end, `{\\pos(960,985)}${words}`)],
  title: ({ end, line, place, start, words }) => [
    say(
      "Title",
      start + 0.1,
      end,
      `{\\pos(960,${largeAt(place, line)})\\fs${sizeFor(words, TITLE_SIZE)}\\fad(150,0)\\t(0,4000,\\fsp24)}${words}`,
    ),
    ...(line
      ? [say("Sub", start + 0.5, end, `{\\pos(960,${MIDDLE[place] + 100})\\fad(150,0)}${line}`)]
      : []),
  ],
};

const isSameText = (one: Shot["text"], other: Shot["text"]): boolean =>
  one !== undefined &&
  one.style === other?.style &&
  one.words === other.words &&
  one.line === other.line &&
  one.place === other.place;

/** All words of a film in the ASS format. Undefined when it has none. */
export const toFilmText = (
  { shots }: Timeline,
  names: Readonly<Partial<Record<string, string>>>,
): string | undefined => {
  const events: { end: number; start: number; text: NonNullable<Shot["text"]> }[] = [];
  for (const [index, { end, shot, start }] of shots.entries()) {
    const last = events.at(-1);
    if (last && isSameText(shot.text, shots[index - 1]?.shot.text)) {
      last.end = end / FILM_RATE;
    } else if (shot.text) {
      events.push({ end: end / FILM_RATE, start: start / FILM_RATE, text: shot.text });
    }
  }
  if (events.length === 0) {
    return undefined;
  }
  const lines = events.flatMap(({ end, start, text: { line = "", place, style, words } }) =>
    DRAWERS[style]({
      end,
      line: plain(withNames(line, names)),
      place,
      start,
      words: plain(withNames(words, names)),
    }),
  );
  return `${[...HEADER, ...lines].join("\n")}\n`;
};
