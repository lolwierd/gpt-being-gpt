"use client";

import { useEffect, useMemo, useReducer, useRef, useState } from "react";

import type { GamePreset } from "@/lib/game/presets";
import {
  chord,
  countFlags,
  createInitialState,
  reveal,
  toggleFlag,
  type GameConfig,
  type GameState
} from "@/lib/game/board";

type Props = Readonly<{
  preset: GamePreset;
  mode: "random" | "daily";
  seed: string;
}>;

type Action =
  | { type: "reveal"; index: number; now: number }
  | { type: "flag"; index: number }
  | { type: "chord"; index: number; now: number }
  | { type: "restart" };

function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "reveal":
      return reveal(state, action.index, action.now);
    case "flag":
      return toggleFlag(state, action.index);
    case "chord":
      return chord(state, action.index, action.now);
    case "restart":
      return createInitialState(state.config);
    default:
      return state;
  }
}

const NUMBER_COLOR: Record<number, string> = {
  1: "text-sky-400",
  2: "text-emerald-400",
  3: "text-rose-400",
  4: "text-indigo-300",
  5: "text-amber-300",
  6: "text-cyan-300",
  7: "text-fuchsia-300",
  8: "text-zinc-300"
};

function formatTimeMs(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  if (m <= 0) return `${s}s`;
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

export default function Game({ preset, mode, seed }: Props) {
  const config = useMemo<GameConfig>(
    () => ({ rows: preset.rows, cols: preset.cols, mines: preset.mines, seed }),
    [preset.cols, preset.mines, preset.rows, seed]
  );

  const [state, dispatch] = useReducer(reducer, config, (cfg) => createInitialState(cfg));
  const [now, setNow] = useState<number>(() => Date.now());
  const [bestMs, setBestMs] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (state.status !== "playing") return;
    const id = window.setInterval(() => setNow(Date.now()), 150);
    return () => window.clearInterval(id);
  }, [state.status]);

  const endedAt = state.endedAt ?? (state.status === "playing" ? now : null);
  const elapsedMs =
    state.startedAt && endedAt ? Math.max(0, endedAt - state.startedAt) : 0;

  const flaggedCount = useMemo(() => countFlags(state.board), [state.board]);
  const minesLeft = state.config.mines - flaggedCount;

  const longPressTimer = useRef<number | null>(null);
  const longPressFired = useRef(false);

  function clearLongPress() {
    if (longPressTimer.current != null) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }

  function handlePointerDown(index: number, pointerType: string) {
    if (pointerType !== "touch") return;
    clearLongPress();
    longPressFired.current = false;
    longPressTimer.current = window.setTimeout(() => {
      longPressFired.current = true;
      dispatch({ type: "flag", index });
    }, 450);
  }

  function handlePointerUp() {
    clearLongPress();
  }

  function handleClick(index: number) {
    if (longPressFired.current) {
      longPressFired.current = false;
      return;
    }
    dispatch({ type: "reveal", index, now: Date.now() });
  }

  function handleRestart() {
    dispatch({ type: "restart" });
    setNow(Date.now());
  }

  const bestKey = useMemo(() => {
    const scope = "best.v1";
    const variant = mode === "daily" ? seed : "all";
    return `${scope}:${preset.id}:${mode}:${variant}`;
  }, [mode, preset.id, seed]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(bestKey);
      if (!raw) {
        setBestMs(null);
        return;
      }
      const n = Number(raw);
      setBestMs(Number.isFinite(n) && n > 0 ? n : null);
    } catch {
      setBestMs(null);
    }
  }, [bestKey]);

  useEffect(() => {
    if (state.status !== "won") return;
    if (!elapsedMs) return;
    const nextBest = bestMs == null ? elapsedMs : Math.min(bestMs, elapsedMs);
    if (bestMs != null && nextBest === bestMs) return;
    try {
      localStorage.setItem(bestKey, String(nextBest));
      setBestMs(nextBest);
    } catch {
      // ignore
    }
  }, [bestKey, bestMs, elapsedMs, state.status]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(id);
  }, [toast]);

  async function handleShare() {
    const url = window.location.href;
    const summary =
      state.status === "won" || state.status === "lost"
        ? `${state.status.toUpperCase()} • ${preset.label} • ${mode.toUpperCase()} • ${formatTimeMs(
            elapsedMs
          )}`
        : `READY • ${preset.label} • ${mode.toUpperCase()}`;

    try {
      if (navigator.share) {
        await navigator.share({ title: "App", text: summary, url });
        return;
      }
    } catch {
      // ignore, fall back to clipboard
    }

    try {
      await navigator.clipboard.writeText(`${summary}\n${url}`);
      setToast("Copied.");
    } catch {
      setToast("Copy failed.");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-3 py-2 text-sm ring-1 ring-zinc-800">
            <span className="text-zinc-400">Left</span>
            <span className="font-semibold tabular-nums text-zinc-100">
              {minesLeft}
            </span>
          </div>

          <div className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-3 py-2 text-sm ring-1 ring-zinc-800">
            <span className="text-zinc-400">Time</span>
            <span className="font-semibold tabular-nums text-zinc-100">
              {formatTimeMs(elapsedMs)}
            </span>
          </div>

          <div className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-3 py-2 text-sm ring-1 ring-zinc-800">
            <span className="text-zinc-400">State</span>
            <span className="font-semibold text-zinc-100">{state.status}</span>
          </div>

          <div className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-3 py-2 text-sm ring-1 ring-zinc-800">
            <span className="text-zinc-400">Best</span>
            <span className="font-semibold tabular-nums text-zinc-100">
              {bestMs ? formatTimeMs(bestMs) : "—"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleShare}
            className="h-10 rounded-xl bg-zinc-900 px-4 text-sm font-medium text-zinc-100 ring-1 ring-zinc-800 hover:bg-zinc-800"
          >
            Share
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="h-10 rounded-xl bg-zinc-900 px-4 text-sm font-medium text-zinc-100 ring-1 ring-zinc-800 hover:bg-zinc-800"
          >
            Restart
          </button>
        </div>
      </div>

      <div className="overflow-auto rounded-2xl bg-zinc-950 p-3 ring-1 ring-zinc-800">
        <div
          className="grid gap-1"
          style={{
            gridTemplateColumns: `repeat(${state.config.cols}, 28px)`
          }}
          role="grid"
          aria-label="Grid"
        >
          {state.board.map((cell, index) => {
            const content = cell.revealed
              ? cell.mine
                ? "✹"
                : cell.adjacent > 0
                  ? String(cell.adjacent)
                  : ""
              : cell.flagged
                ? "⚑"
                : "";

            const numberClass =
              cell.revealed && !cell.mine && cell.adjacent > 0
                ? NUMBER_COLOR[cell.adjacent] ?? "text-zinc-200"
                : "";

            const base =
              "h-7 w-7 select-none rounded-lg text-center text-sm font-semibold leading-7 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-50 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950";

            const styleClass = cell.revealed
              ? cell.mine
                ? cell.exploded
                  ? "bg-rose-500 text-zinc-950"
                  : "bg-zinc-900 text-zinc-100"
                : "bg-zinc-900 text-zinc-100"
              : "bg-zinc-800 text-zinc-100 hover:bg-zinc-700";

            return (
              <button
                key={index}
                type="button"
                role="gridcell"
                aria-label="Cell"
                className={`${base} ${styleClass} ${numberClass}`}
                onClick={() => handleClick(index)}
                onDoubleClick={() => dispatch({ type: "chord", index, now: Date.now() })}
                onContextMenu={(e) => {
                  e.preventDefault();
                  dispatch({ type: "flag", index });
                }}
                onPointerDown={(e) => handlePointerDown(index, e.pointerType)}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onPointerLeave={handlePointerUp}
              >
                {content}
              </button>
            );
          })}
        </div>
      </div>

      <div className="text-xs text-zinc-500">
        Left click / tap to reveal. Right click / long-press to toggle.
      </div>

      {toast ? (
        <div className="text-xs text-zinc-300" role="status" aria-live="polite">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
