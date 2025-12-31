import { getDefaultPresetId, isPresetId, type GamePresetId } from "@/lib/game/presets";

export type UrlConfig = Readonly<{
  presetId: GamePresetId;
  seed: string;
  mode: "random" | "daily";
}>;

export function encodeConfigToSearchParams(config: UrlConfig): URLSearchParams {
  const params = new URLSearchParams();
  params.set("p", config.presetId);
  params.set("s", config.seed);
  params.set("m", config.mode === "daily" ? "d" : "r");
  return params;
}

export function decodeConfigFromSearchParams(params: URLSearchParams): UrlConfig | null {
  const seed = params.get("s");
  if (!seed) return null;

  const presetRaw = params.get("p");
  const presetId = isPresetId(presetRaw) ? presetRaw : getDefaultPresetId();

  const modeRaw = params.get("m");
  const mode = modeRaw === "d" ? "daily" : "random";

  return { presetId, seed, mode };
}
