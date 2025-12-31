"use client";

import { useEffect, useMemo, useState } from "react";

import Game from "@/components/game/Game";
import type { GamePresetId } from "@/lib/game/presets";
import { PRESETS, getDefaultPresetId, getPresetById } from "@/lib/game/presets";
import { decodeConfigFromSearchParams, encodeConfigToSearchParams } from "@/lib/game/url";

export default function Main() {
  const [mounted, setMounted] = useState(false);
  const [runId, setRunId] = useState(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  const todaySeed = useMemo(() => {
    if (!mounted) return null;
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }, [mounted]);

  const initial = useMemo(() => {
    if (!mounted) return null;
    return decodeConfigFromSearchParams(new URLSearchParams(window.location.search));
  }, [mounted]);

  const [presetId, setPresetId] = useState<GamePresetId>(getDefaultPresetId());
  const [seed, setSeed] = useState<string>(() => crypto.randomUUID());
  const [mode, setMode] = useState<"random" | "daily">("random");

  useEffect(() => {
    if (!initial) return;
    setPresetId(initial.presetId);
    setSeed(initial.seed);
    setMode(initial.mode);
  }, [initial]);

  const preset = useMemo(() => getPresetById(presetId), [presetId]);

  useEffect(() => {
    if (!mounted) return;
    const params = encodeConfigToSearchParams({ presetId, seed, mode });
    const nextUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState(null, "", nextUrl);
  }, [mounted, mode, presetId, seed]);

  return (
    <main className="mx-auto flex min-h-full max-w-4xl flex-col px-4 py-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="h-9 w-9 rounded-xl bg-zinc-900 ring-1 ring-zinc-800" />
          <div className="leading-tight">
            <div className="text-sm font-medium text-zinc-200">App</div>
            <div className="text-xs text-zinc-500">Local-first • Vercel-ready</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-zinc-900 p-1 ring-1 ring-zinc-800">
            <button
              type="button"
              onClick={() => {
                setMode("random");
                setSeed(crypto.randomUUID());
                setRunId((v) => v + 1);
              }}
              className={`rounded-lg px-3 py-1 text-xs font-medium ${
                mode === "random"
                  ? "bg-zinc-50 text-zinc-900"
                  : "text-zinc-300 hover:bg-zinc-800"
              }`}
            >
              Random
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("daily");
                if (todaySeed) setSeed(todaySeed);
                setRunId((v) => v + 1);
              }}
              className={`rounded-lg px-3 py-1 text-xs font-medium ${
                mode === "daily"
                  ? "bg-zinc-50 text-zinc-900"
                  : "text-zinc-300 hover:bg-zinc-800"
              }`}
            >
              Daily
            </button>
          </div>

          <select
            value={presetId}
            onChange={(e) => setPresetId(e.target.value as GamePresetId)}
            className="h-9 rounded-xl bg-zinc-900 px-3 text-sm text-zinc-100 ring-1 ring-zinc-800"
            aria-label="Preset"
          >
            {PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              if (mode === "daily") {
                if (todaySeed) setSeed(todaySeed);
              } else {
                setSeed(crypto.randomUUID());
              }
              setRunId((v) => v + 1);
            }}
            className="h-9 rounded-xl bg-zinc-50 px-4 text-sm font-medium text-zinc-900 hover:bg-white"
          >
            New
          </button>
        </div>
      </header>

      <div className="mt-6 rounded-2xl bg-zinc-950/40 p-4 ring-1 ring-zinc-800/70 sm:p-6">
        <Game key={`${mode}:${preset.id}:${seed}:${runId}`} preset={preset} mode={mode} seed={seed} />
      </div>

      <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
        <div>Tip: right-click (or long-press) to toggle.</div>
        <a
          className="rounded-lg px-2 py-1 hover:bg-zinc-900 hover:text-zinc-300"
          href="https://vercel.com"
          target="_blank"
          rel="noreferrer"
        >
          Deploy on Vercel
        </a>
      </footer>
    </main>
  );
}
