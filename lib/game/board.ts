import { hashStringToUint32, mulberry32, shuffleInPlace } from "@/lib/game/random";

export type Cell = Readonly<{
  mine: boolean;
  adjacent: number;
  revealed: boolean;
  flagged: boolean;
  exploded: boolean;
}>;

export type GameConfig = Readonly<{
  rows: number;
  cols: number;
  mines: number;
  seed: string;
}>;

export type GameStatus = "ready" | "playing" | "won" | "lost";

export type GameState = Readonly<{
  config: GameConfig;
  status: GameStatus;
  startedAt: number | null;
  endedAt: number | null;
  generated: boolean;
  board: readonly Cell[];
}>;

export function createEmptyBoard(rows: number, cols: number): Cell[] {
  const total = rows * cols;
  const next: Cell[] = new Array(total);
  for (let i = 0; i < total; i++) {
    next[i] = { mine: false, adjacent: 0, revealed: false, flagged: false, exploded: false };
  }
  return next;
}

export function createInitialState(config: GameConfig): GameState {
  return {
    config,
    status: "ready",
    startedAt: null,
    endedAt: null,
    generated: false,
    board: createEmptyBoard(config.rows, config.cols)
  };
}

export function countFlags(board: readonly Cell[]): number {
  let flags = 0;
  for (const cell of board) if (cell.flagged) flags++;
  return flags;
}

export function countRevealedSafe(config: GameConfig, board: readonly Cell[]): number {
  let revealed = 0;
  for (const cell of board) if (cell.revealed && !cell.mine) revealed++;
  return revealed;
}

export function neighbors(index: number, rows: number, cols: number): number[] {
  const r = Math.floor(index / cols);
  const c = index % cols;
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const rr = r + dr;
      const cc = c + dc;
      if (rr < 0 || rr >= rows || cc < 0 || cc >= cols) continue;
      out.push(rr * cols + cc);
    }
  }
  return out;
}

function bannedForFirstClick(index: number, rows: number, cols: number): Set<number> {
  const banned = new Set<number>();
  banned.add(index);
  for (const n of neighbors(index, rows, cols)) banned.add(n);
  return banned;
}

export function generateBoard(config: GameConfig, safeIndex: number): Cell[] {
  const { rows, cols, mines, seed } = config;
  const total = rows * cols;
  const banned = bannedForFirstClick(safeIndex, rows, cols);

  const candidates: number[] = [];
  for (let i = 0; i < total; i++) {
    if (!banned.has(i)) candidates.push(i);
  }

  const maxMines = Math.min(mines, candidates.length);
  const rng = mulberry32(hashStringToUint32(`${seed}|${rows}x${cols}|${mines}`));
  shuffleInPlace(candidates, rng);
  const mineSet = new Set<number>(candidates.slice(0, maxMines));

  const board: Cell[] = createEmptyBoard(rows, cols);
  for (let i = 0; i < total; i++) {
    if (mineSet.has(i)) {
      board[i] = { ...board[i], mine: true };
    }
  }

  for (let i = 0; i < total; i++) {
    if (board[i].mine) continue;
    let adjacent = 0;
    for (const n of neighbors(i, rows, cols)) if (board[n].mine) adjacent++;
    board[i] = { ...board[i], adjacent };
  }

  return board;
}

function revealFlood(board: Cell[], rows: number, cols: number, startIndex: number): void {
  const stack: number[] = [startIndex];
  while (stack.length) {
    const index = stack.pop()!;
    const cell = board[index];
    if (cell.revealed || cell.flagged) continue;
    if (cell.mine) continue;

    board[index] = { ...cell, revealed: true };

    if (cell.adjacent !== 0) continue;
    for (const n of neighbors(index, rows, cols)) {
      const nn = board[n];
      if (nn.revealed || nn.flagged) continue;
      if (nn.mine) continue;
      stack.push(n);
    }
  }
}

function revealAllMines(board: Cell[]): void {
  for (let i = 0; i < board.length; i++) {
    const cell = board[i];
    if (!cell.mine) continue;
    board[i] = { ...cell, revealed: true };
  }
}

function flagAllMines(board: Cell[]): void {
  for (let i = 0; i < board.length; i++) {
    const cell = board[i];
    if (!cell.mine) continue;
    board[i] = { ...cell, flagged: true };
  }
}

export function toggleFlag(state: GameState, index: number): GameState {
  if (state.status === "won" || state.status === "lost") return state;
  const cell = state.board[index];
  if (!cell || cell.revealed) return state;

  const board = state.board.map((c, i) => (i === index ? { ...c, flagged: !c.flagged } : c));
  return { ...state, board };
}

export function reveal(state: GameState, index: number, now: number): GameState {
  if (state.status === "won" || state.status === "lost") return state;
  const { rows, cols, mines } = state.config;
  const cell = state.board[index];
  if (!cell || cell.revealed || cell.flagged) return state;

  let board: Cell[];
  let generated = state.generated;
  let startedAt = state.startedAt;
  let status: GameStatus = state.status;

  if (!generated) {
    board = generateBoard(state.config, index);
    generated = true;
    startedAt = now;
    status = "playing";
  } else {
    board = state.board.map((c) => ({ ...c }));
    if (status === "ready") {
      status = "playing";
      startedAt = startedAt ?? now;
    }
  }

  const nextCell = board[index];
  if (nextCell.mine) {
    board[index] = { ...nextCell, revealed: true, exploded: true };
    revealAllMines(board);
    return {
      ...state,
      board,
      generated,
      status: "lost",
      startedAt: startedAt ?? now,
      endedAt: now
    };
  }

  revealFlood(board, rows, cols, index);

  const revealedSafe = countRevealedSafe(state.config, board);
  const totalSafe = rows * cols - mines;
  if (revealedSafe >= totalSafe) {
    flagAllMines(board);
    return {
      ...state,
      board,
      generated,
      status: "won",
      startedAt: startedAt ?? now,
      endedAt: now
    };
  }

  return { ...state, board, generated, status, startedAt, endedAt: null };
}

export function chord(state: GameState, index: number, now: number): GameState {
  if (!state.generated) return state;
  if (state.status === "won" || state.status === "lost") return state;
  const cell = state.board[index];
  if (!cell || !cell.revealed || cell.adjacent === 0) return state;

  const { rows, cols, mines } = state.config;
  const board = state.board.map((c) => ({ ...c }));

  const neigh = neighbors(index, rows, cols);
  let flagged = 0;
  for (const n of neigh) if (board[n].flagged) flagged++;
  if (flagged !== cell.adjacent) return state;

  for (const n of neigh) {
    const nn = board[n];
    if (nn.revealed || nn.flagged) continue;
    if (nn.mine) {
      board[n] = { ...nn, revealed: true, exploded: true };
      revealAllMines(board);
      return {
        ...state,
        board,
        status: "lost",
        startedAt: state.startedAt ?? now,
        endedAt: now
      };
    }
    revealFlood(board, rows, cols, n);
  }

  const revealedSafe = countRevealedSafe(state.config, board);
  const totalSafe = rows * cols - mines;
  if (revealedSafe >= totalSafe) {
    flagAllMines(board);
    return {
      ...state,
      board,
      status: "won",
      startedAt: state.startedAt ?? now,
      endedAt: now
    };
  }

  return { ...state, board };
}
