export type GamePresetId = "s" | "m" | "l";

export type GamePreset = Readonly<{
  id: GamePresetId;
  label: string;
  rows: number;
  cols: number;
  mines: number;
}>;

export const PRESETS: readonly GamePreset[] = [
  { id: "s", label: "Small", rows: 9, cols: 9, mines: 10 },
  { id: "m", label: "Medium", rows: 16, cols: 16, mines: 40 },
  { id: "l", label: "Large", rows: 16, cols: 30, mines: 99 }
];

export function getDefaultPresetId(): GamePresetId {
  return PRESETS[0].id;
}

export function isPresetId(value: string | null): value is GamePresetId {
  return value === "s" || value === "m" || value === "l";
}

export function getPresetById(id: GamePresetId): GamePreset {
  const preset = PRESETS.find((p) => p.id === id);
  if (!preset) return PRESETS[0];
  return preset;
}
