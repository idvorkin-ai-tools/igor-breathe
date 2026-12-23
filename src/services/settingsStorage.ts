import { DEFAULT_PATTERNS, Pattern, VISUALIZATIONS } from "../types";

export interface SavedState {
  patterns: Pattern[];
  activePatternId: string;
  visualization: string;
  haptics: boolean;
  voice: boolean;
  voiceStyle: "short" | "guided";
}

export const STORAGE_KEY = "igor-breathe:state";

const DEFAULT_STATE: SavedState = {
  patterns: DEFAULT_PATTERNS,
  activePatternId: "box4",
  visualization: "box",
  haptics: true,
  voice: false,
  voiceStyle: "short",
};

function isPattern(value: unknown): value is Pattern {
  if (typeof value !== "object" || value === null) return false;
  const p = value as Partial<Pattern>;
  return (
    typeof p.id === "string" &&
    typeof p.name === "string" &&
    (p.type === "box" || p.type === "trapezoid") &&
    Array.isArray(p.durations) &&
    p.durations.length === 4 &&
    p.durations.every((d) => Number.isFinite(d) && d >= 0) &&
    p.durations.some((d) => d > 0)
  );
}

/** Reads what was saved, falling back to the default for anything missing or damaged. */
export function loadState(): SavedState {
  let saved: Partial<SavedState>;
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") ?? {};
  } catch {
    return DEFAULT_STATE;
  }

  const patterns = Array.isArray(saved.patterns) ? saved.patterns.filter(isPattern) : [];
  return {
    patterns: patterns.length > 0 ? patterns : DEFAULT_STATE.patterns,
    activePatternId:
      typeof saved.activePatternId === "string"
        ? saved.activePatternId
        : DEFAULT_STATE.activePatternId,
    visualization: VISUALIZATIONS.some((v) => v.id === saved.visualization)
      ? (saved.visualization as string)
      : DEFAULT_STATE.visualization,
    haptics: typeof saved.haptics === "boolean" ? saved.haptics : DEFAULT_STATE.haptics,
    voice: typeof saved.voice === "boolean" ? saved.voice : DEFAULT_STATE.voice,
    voiceStyle: saved.voiceStyle === "guided" ? "guided" : DEFAULT_STATE.voiceStyle,
  };
}

export function saveState(state: SavedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    // Storage full or blocked: the app still works for this visit
    console.warn("Could not save settings:", err);
  }
}
