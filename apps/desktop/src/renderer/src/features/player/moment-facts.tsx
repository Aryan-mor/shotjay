import { describeReasons } from "@/features/moments/reasons";
import type { MomentDetails, Reason } from "@/features/moments/use-moments";
import { formatDate, formatPercent, formatPlace } from "@/lib/format";

/** As a share of the width of the picture. */
const STEADY = 0.004;
const SHAKY = 0.02;

const describeShake = (shake: number): string => {
  if (shake < STEADY) {
    return "Steady";
  }
  return shake < SHAKY ? "Moves a little" : "Shaky";
};

const share = (value: null | number): string => (value === null ? "–" : formatPercent(value));

const PLACES = { indoor: "Indoors", outdoor: "Outdoors" };
const TIMES = { day: "By day", night: "At night" };

const describeScene = ({ place, time }: MomentDetails["labels"]): string =>
  [place && PLACES[place], time && TIMES[time]].filter(Boolean).join(", ");

interface MomentFactsProps {
  moment: MomentDetails;
  reasons: readonly Reason[] | undefined;
}

const listFacts = ({ moment, reasons = [] }: MomentFactsProps): [string, string][] => {
  const {
    camera,
    capturedAt,
    height,
    isDateCorrected,
    kind,
    labels,
    light,
    loudness,
    quality,
    shake,
    sharpness,
    width,
  } = moment;
  const facts: [string, string | undefined][] = [
    ["Quality", share(quality)],
    ["Sharpness", share(sharpness)],
    ["Light", share(light)],
    ["Steadiness", kind === "video" && shake !== null ? describeShake(shake) : undefined],
    ["Sound", loudness === null ? undefined : `${Math.round(loudness)} dB`],
    ["Size", width && height ? `${width} × ${height}` : undefined],
    ["Camera", camera ?? undefined],
    [
      isDateCorrected ? "Taken (corrected)" : "Taken",
      capturedAt ? formatDate(capturedAt) : undefined,
    ],
    ["Looks like", describeScene(labels) || undefined],
    ["Found by", describeReasons(reasons) || undefined],
  ];
  return facts.filter((fact): fact is [string, string] => fact[1] !== undefined);
};

export const MomentFacts = ({ moment, reasons }: MomentFactsProps) => (
  <div className="space-y-3 text-sm">
    <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
      {listFacts({ moment, reasons }).map(([name, value]) => (
        <div key={name}>
          <dt className="text-xs text-muted-foreground">{name}</dt>
          <dd className="truncate" title={value}>
            <bdi>{value}</bdi>
          </dd>
        </div>
      ))}
    </dl>
    <p className="break-all text-muted-foreground" title={moment.root}>
      <bdi>{formatPlace(moment)}</bdi>
    </p>
  </div>
);
