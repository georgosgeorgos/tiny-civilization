export type KeybindingGroup = "camera" | "observatory";

export type KeybindingAction =
  | "pause"
  | "speed-down"
  | "speed-up"
  | "trends"
  | "export-chronicle"
  | "copy-seed"
  | "postcard"
  | "sound"
  | "cinematic"
  | "tour"
  | "ecology-lens"
  | "recenter"
  | "shortcuts"
  | "view-local"
  | "view-world"
  | "view-universe"
  | "view-subatomic"
  | "escape";

export type KeybindingDef = {
  action: KeybindingAction;
  group: KeybindingGroup;
  keys: readonly string[];
  /** Human-readable key label shown in the Shortcuts guide. */
  displayKey: string;
  description: string;
};

/**
 * Single source of truth for observer keyboard shortcuts.
 * Both the runtime keydown dispatcher and the `?` Shortcuts dialog read from this table.
 */
export const KEY_BINDINGS: readonly KeybindingDef[] = [
  { action: "view-local", group: "camera", keys: ["1"], displayKey: "1 – 4", description: "Local, World, Universe, Subatomic views" },
  { action: "view-world", group: "camera", keys: ["2"], displayKey: "", description: "" },
  { action: "view-universe", group: "camera", keys: ["3"], displayKey: "", description: "" },
  { action: "view-subatomic", group: "camera", keys: ["4"], displayKey: "", description: "" },
  { action: "tour", group: "camera", keys: ["g", "G"], displayKey: "G", description: "Toggle Cinematic Auto-Tour" },
  { action: "ecology-lens", group: "observatory", keys: ["l", "L"], displayKey: "L", description: "Cycle 3D Ecology Lens (Soil / Drought / Contagion)" },
  { action: "recenter", group: "camera", keys: ["r", "R"], displayKey: "R", description: "Recenter on home settlement" },
  { action: "pause", group: "observatory", keys: [" "], displayKey: "Space", description: "Pause / resume simulation" },
  { action: "speed-down", group: "observatory", keys: ["["], displayKey: "[ / ]", description: "Step speed slower / faster" },
  { action: "speed-up", group: "observatory", keys: ["]"], displayKey: "", description: "" },
  { action: "trends", group: "observatory", keys: ["t", "T"], displayKey: "T", description: "Trends, Society, Eras & Chronicle" },
  { action: "export-chronicle", group: "observatory", keys: ["e", "E"], displayKey: "E", description: "Export World Chronicle (.md)" },
  { action: "copy-seed", group: "observatory", keys: ["c", "C"], displayKey: "C", description: "Copy deterministic ?seed= link" },
  { action: "postcard", group: "observatory", keys: ["p", "P"], displayKey: "P", description: "Save framed PNG Postcard" },
  { action: "sound", group: "observatory", keys: ["m", "M"], displayKey: "M", description: "Toggle ambient ocean soundscape" },
  { action: "cinematic", group: "observatory", keys: ["h", "H"], displayKey: "H", description: "Hide / show HUD" },
  { action: "shortcuts", group: "observatory", keys: ["?"], displayKey: "?", description: "Show this shortcuts guide" },
  { action: "escape", group: "observatory", keys: ["Escape"], displayKey: "Esc", description: "Dismiss inspector or drawer" },
];

export const POINTER_HINTS: readonly { displayKey: string; description: string }[] = [
  { displayKey: "Drag / Scroll", description: "Orbit & zoom camera" },
  { displayKey: "WASD / Arrows", description: "Pan across the world" },
  { displayKey: "Click tile", description: "Travel & inspect tile / resident" },
];

export function matchKeybinding(key: string, code?: string): KeybindingAction | null {
  if (code === "Space") return "pause";
  for (const def of KEY_BINDINGS) {
    if (def.keys.includes(key)) return def.action;
  }
  return null;
}

/** True when keyboard focus is inside a form control or editable region, so global shortcuts stay out of the way. */
export function shouldIgnoreShortcutTarget(tagName: string, isContentEditable: boolean): boolean {
  if (isContentEditable) return true;
  const upper = tagName.toUpperCase();
  return upper === "INPUT" || upper === "TEXTAREA" || upper === "SELECT";
}

export function visibleShortcutsByGroup(group: KeybindingGroup): Array<{ displayKey: string; description: string }> {
  const base = group === "camera" ? [...POINTER_HINTS] : [];
  for (const def of KEY_BINDINGS) {
    if (def.group === group && def.displayKey) {
      base.push({ displayKey: def.displayKey, description: def.description });
    }
  }
  return base;
}
