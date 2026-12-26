const LANGUAGE = "en";
const SECOND = 1000;
const MINUTE = 60;

const numbers = new Intl.NumberFormat(LANGUAGE);
const hours = new Intl.NumberFormat(LANGUAGE, { maximumFractionDigits: 1 });
const rates = new Intl.NumberFormat(LANGUAGE, { maximumFractionDigits: 2 });
const dates = new Intl.DateTimeFormat(LANGUAGE, { dateStyle: "medium", timeStyle: "short" });

const days = new Intl.DateTimeFormat(LANGUAGE, { dateStyle: "medium" });

const SIZE_UNITS = ["kilobyte", "megabyte", "gigabyte", "terabyte"] as const;
const UNIT_STEP = 1000;

export const formatNumber = (value: number): string => numbers.format(value);

export const formatDate = (date: Date): string => dates.format(date);

export const formatDay = (date: Date): string => days.format(date);

/** The time of this computer in the form that a date and time field takes. */
export const toDateTimeInput = (date: Date): string => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * MINUTE * SECOND);
  return local.toISOString().slice(0, "2024-05-01T12:00:00".length);
};

/** "1 video", "2 videos" */
export const formatCount = (count: number, one: string): string =>
  `${formatNumber(count)} ${one}${count === 1 ? "" : "s"}`;

/** 0:07, 12:30 or 1:02:05 */
export const formatLength = (milliseconds: number): string => {
  const total = Math.round(milliseconds / SECOND);
  const seconds = String(total % MINUTE).padStart(2, "0");
  const minutes = Math.floor(total / MINUTE);
  const isLong = minutes >= MINUTE;
  return isLong
    ? `${Math.floor(minutes / MINUTE)}:${String(minutes % MINUTE).padStart(2, "0")}:${seconds}`
    : `${minutes}:${seconds}`;
};

/** For the sum of many clips: "10.4 hours" or "25 minutes" */
export const formatTotalLength = (milliseconds: number): string => {
  const minutes = milliseconds / SECOND / MINUTE;
  return minutes >= MINUTE
    ? `${hours.format(minutes / MINUTE)} hours`
    : formatCount(Math.round(minutes), "minute");
};

const ROUND_MINUTES = 5;

/** For an estimate: "less than a minute", "25 minutes" or "1.5 hours" */
export const formatDuration = (milliseconds: number): string => {
  const minutes = Math.ceil(milliseconds / SECOND / MINUTE);
  if (minutes > MINUTE - ROUND_MINUTES) {
    const rounded = Math.round((minutes / MINUTE) * 2) / 2;
    return `${hours.format(rounded)} ${rounded === 1 ? "hour" : "hours"}`;
  }
  if (minutes <= 1) {
    return "a minute";
  }
  const rounded =
    minutes > 2 * ROUND_MINUTES ? Math.ceil(minutes / ROUND_MINUTES) * ROUND_MINUTES : minutes;
  return formatCount(rounded, "minute");
};

/** The place of a file inside the folder that the user added. */
export const formatPlace = ({ folder, name }: { folder: string; name: string }): string =>
  folder ? `${folder}/${name}` : name;

export const formatPercent = (share: number): string => `${Math.round(share * 100)} %`;

export const formatSize = (bytes: number): string => {
  let value = bytes / UNIT_STEP;
  let unit = 0;
  while (value >= UNIT_STEP && unit < SIZE_UNITS.length - 1) {
    value /= UNIT_STEP;
    unit += 1;
  }
  return new Intl.NumberFormat(LANGUAGE, {
    maximumFractionDigits: value < 10 ? 1 : 0,
    style: "unit",
    unit: SIZE_UNITS[unit],
  }).format(value);
};

/** "60000/1001" becomes "59.94" */
export const formatFrameRate = (frameRate: string): string => {
  const [frames = 0, seconds = 1] = frameRate.split("/").map(Number);
  return rates.format(frames / seconds);
};
