import { useSyncExternalStore } from "react";
import { DEFAULT_THEME, THEMES, type Theme } from "../../../../shared/theme";

const STORAGE_KEY = "theme";
const listeners = new Set<() => void>();

export const THEME_LABELS: Record<Theme, string> = {
  dark: "Dark",
  light: "Light",
  system: "Same as the computer",
};

const toTheme = (value: null | string): Theme =>
  THEMES.find((theme) => theme === value) ?? DEFAULT_THEME;

const savedTheme = (): Theme => toTheme(localStorage.getItem(STORAGE_KEY));

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** The chosen theme. Every control that shows it stays in step. */
export const useTheme = (): Theme => useSyncExternalStore(subscribe, savedTheme);

export const applySavedTheme = (): void => {
  void window.shotjay.setTheme(savedTheme());
};

export const saveTheme = (value: string): void => {
  localStorage.setItem(STORAGE_KEY, toTheme(value));
  applySavedTheme();
  for (const listener of listeners) {
    listener();
  }
};
