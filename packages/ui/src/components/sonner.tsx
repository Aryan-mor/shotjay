import type { CSSProperties } from "react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

const TOASTER_STYLE = {
  "--normal-bg": "var(--popover)",
  "--normal-border": "var(--border)",
  "--normal-text": "var(--popover-foreground)",
  fontFamily: "inherit",
} as CSSProperties;

export const Toaster = (props: ToasterProps) => (
  <Sonner
    className="toaster group [&_div[data-content]]:w-full"
    style={TOASTER_STYLE}
    theme="system"
    {...props}
  />
);
