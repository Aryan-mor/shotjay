interface ProgressBarProps {
  name: string;
  percent: number;
}

export const ProgressBar = ({ name, percent }: ProgressBarProps) => (
  <div
    aria-label={name}
    aria-valuemax={100}
    aria-valuemin={0}
    aria-valuenow={percent}
    className="h-3 overflow-hidden rounded-full bg-muted shadow-key-pressed"
    role="progressbar"
  >
    <div
      className="h-full rounded-full bg-primary transition-[width]"
      style={{ width: `${percent}%` }}
    />
  </div>
);
