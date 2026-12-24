import type { ReactNode } from "react";

interface PageHeaderProps {
  /** Buttons for the whole page. */
  children?: ReactNode;
  summary: ReactNode;
  title: ReactNode;
}

export const PageHeader = ({ children, summary, title }: PageHeaderProps) => (
  <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
    <div className="min-w-0">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-1.5 max-w-[65ch] text-pretty text-muted-foreground">{summary}</p>
    </div>
    {children}
  </div>
);
