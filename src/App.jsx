import React, { useEffect, useMemo, useState } from "react";

/**
 * Simple built-in puzzle + solution.
 * 0 means empty.
 */
const PUZZLE = [
  [5, 3, 0, 0, 7, 0, 0, 0, 0],
  [6, 0, 0, 1, 9, 5, 0, 0, 0],
  [0, 9, 8, 0, 0, 0, 0, 6, 0],
  [8, 0, 0, 0, 6, 0, 0, 0, 3],
  [4, 0, 0, 8, 0, 3, 0, 0, 1],
  [7, 0, 0, 0, 2, 0, 0, 0, 6],
  [0, 6, 0, 0, 0, 0, 2, 8, 0],
  [0, 0, 0, 4, 1, 9, 0, 0, 5],
  [0, 0, 0, 0, 8, 0, 0, 7, 9],
];

// Correct solution (for mistake checking & win detection)
const SOLUTION = [
  [5, 3, 4, 6, 7, 8, 9, 1, 2],
  [6, 7, 2, 1, 9, 5, 3, 4, 8],
  [1, 9, 8, 3, 4, 2, 5, 6, 7],
  [8, 5, 9, 7, 6, 1, 4, 2, 3],
  [4, 2, 6, 8, 5, 3, 7, 9, 1],
  [7, 1, 3, 9, 2, 4, 8, 5, 6],
  [9, 6, 1, 5, 3, 7, 2, 8, 4],
  [2, 8, 7, 4, 1, 9, 6, 3, 5],
  [3, 4, 5, 2, 8, 6, 1, 7, 9],
];

const deepClone = (x) => JSON.parse(JSON.stringify(x));

function formatTime(seconds) {
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export default function App() {
  // Board state
  const [board, setBoard] = useState(() => deepClone(PUZZLE));
  const fixed = useMemo(
    () =>
      PUZZLE.map((row, r) =>
        row.map((val, c) => (val !== 0 ? true : false))
      ),
    []
  );

  // Notes: for each cell, a set of candidate numbers (1..9)
  const [notes, setNotes] = useState(() =>
    Array.from({ length: 9 }, () =>
      Array.from({ length: 9 }, () => new Set())
    )
  );

  // UI state
  const [selected, setSelected] = useState({ r: 0, c: 0 });
  const [noteMode, setNoteMode] = useState(false);
  const [autoCandidates, setAutoCandidates] = useState(true);

  // Mistakes & game status
  const [mistakes, setMistakes] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const MAX_MISTAKES = 5;

  // Undo / Redo
  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);

  // Timer
  const [seconds, setSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    if (mistakes >= MAX_MISTAKES) {
      setGameOver(true);
      setTimerRunning(false);
    }
  }, [mistakes]);

  // Start timer on first interaction
  const ensureTimer = () => {
    if (!timerRunning && !gameOver) setTimerRunning(true);
  };

  const isComplete = useMemo(() => {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (board[r][c] === 0) return false;
      }
    }
    return true;
  }, [board]);

  useEffect(() => {
    if (isComplete && !gameOver) {
      // Verify solved correctly:
      const ok = board.every((row, r) =>
        row.every((v, c) => v === SOLUTION[r][c])
      );
      if (ok) {
        setGameOver(true);
        setTimerRunning(false);
      }
    }
  }, [isComplete, gameOver, board]);

  // Helper: push to undo stack
  const pushHistory = () => {
    setUndoStack((st) => [
      ...st,
      { board: deepClone(board), notes: snapshotNotes(notes), mistakes },
    ]);
    setRedoStack([]); // new action clears redo
  };

  const snapshotNotes = (n) =>
    n.map((row) => row.map((cell) => Array.from(cell)));

  const restoreNotes = (snap) =>
    snap.map((row) => row.map((arr) => new Set(arr)));

  const undo = () => {
    if (undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    setRedoStack((st) => [
      ...st,
      { board: deepClone(board), notes: snapshotNotes(notes), mistakes },
    ]);
    setBoard(deepClone(last.board));
    setNotes(restoreNotes(last.notes));
    setMistakes(last.mistakes);
    setUndoStack(undoStack.slice(0, -1));
  };

  const redo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((st) => [
      ...st,
      { board: deepClone(board), notes: snapshotNotes(notes), mistakes },
    ]);
    setBoard(deepClone(next.board));
    setNotes(restoreNotes(next.notes));
    setMistakes(next.mistakes);
    setRedoStack(redoStack.slice(0, -1));
  };

  const resetGame = () => {
    setBoard(deepClone(PUZZLE));
    setNotes(
      Array.from({ length: 9 }, () =>
        Array.from({ length: 9 }, () => new Set())
      )
    );
    setUndoStack([]);
    setRedoStack([]);
    setMistakes(0);
    setGameOver(false);
    setSeconds(0);
    setTimerRunning(false);
    setSelected({ r: 0, c: 0 });
  };

  // Input handlers
  const handleCellClick = (r, c) => {
    if (gameOver) return;
    setSelected({ r, c });
    ensureTimer();
  };

  const removeValue = () => {
    if (gameOver) return;
    const { r, c } = selected;
    if (fixed[r][c]) return;
    if (board[r][c] === 0 && notes[r][c].size === 0) return;
    pushHistory();
    const next = deepClone(board);
    next[r][c] = 0;
    const nextNotes = notes.map((row, ri) =>
      row.map((cell, ci) => (ri === r && ci === c ? new Set() : new Set(cell)))
    );
    setBoard(next);
    setNotes(nextNotes);
  };

  // Candidate calculation
  const computeAutoCandidates = (r, c) => {
    if (board[r][c] !== 0) return new Set();
    const used = new Set();
    // Row
    for (let i = 0; i < 9; i++) if (board[r][i] !== 0) used.add(board[r][i]);
    // Col
    for (let i = 0; i < 9; i++) if (board[i][c] !== 0) used.add(board[i][c]);
    // Box
    const br = Math.floor(r / 3) * 3;
    const bc = Math.floor(c / 3) * 3;
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) {
        const v = board[br + i][bc + j];
        if (v !== 0) used.add(v);
      }
    const cand = new Set();
    for (let n = 1; n <= 9; n++) if (!used.has(n)) cand.add(n);
    return cand;
  };

  const placeNumber = (n) => {
    if (gameOver) return;
    ensureTimer();
    const { r, c } = selected;
    if (fixed[r][c]) return;

    // Note mode: toggle note
    if (noteMode) {
      pushHistory();
      const nextNotes = notes.map((row, ri) =>
        row.map((cell, ci) => {
          if (ri !== r || ci !== c) return new Set(cell);
          const s = new Set(cell);
          if (s.has(n)) s.delete(n);
          else s.add(n);
          return s;
        })
      );
      setNotes(nextNotes);
      return;
    }

    // Normal input mode
    // If already same number, do nothing
    if (board[r][c] === n) return;

    pushHistory();

    const next = deepClone(board);
    next[r][c] = n;

    // Check against solution for mistake counting
    if (SOLUTION[r][c] !== n) {
      setMistakes((m) => m + 1);
    }

    // Clear notes in that cell after placing
    const nextNotes = notes.map((row, ri) =>
      row.map((cell, ci) => (ri === r && ci === c ? new Set() : new Set(cell)))
    );

    setBoard(next);
    setNotes(nextNotes);
  };

  // Keyboard input
  useEffect(() => {
    const onKey = (e) => {
      if (gameOver) return;
      const k = e.key;
      if (k >= "1" && k <= "9") {
        placeNumber(Number(k));
      } else if (k === "Backspace" || k === "Delete") {
        removeValue();
      } else if (k === "z" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        undo();
      } else if (k === "y" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        redo();
      } else if (k === "n") {
        setNoteMode((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [placeNumber, removeValue, undo, redo, gameOver]); // eslint-disable-line

  // Render helpers
  const renderCell = (r, c) => {
    const val = board[r][c];
    const isFixed = fixed[r][c];
    const isSelected = selected.r === r && selected.c === c;

    // Dynamic thicker borders for 3×3 boxes
    const thickTop = r % 3 === 0 ? "border-t-4" : "border-t";
    const thickLeft = c % 3 === 0 ? "border-l-4" : "border-l";
    const thickRight = c === 8 ? "border-r-4" : "border-r";
    const thickBottom = r === 8 ? "border-b-4" : "border-b";

    const base =
      "relative w-12 h-12 flex items-center justify-center cursor-pointer select-none bg-white hover:bg-red-50";
    const border = `${thickTop} ${thickRight} ${thickBottom} ${thickLeft} border-black`;

    const selectedStyle = isSelected ? "outline outline-2 outline-black" : "";
    const textStyle = isFixed ? "text-black font-bold" : "text-black";

    const cellNotes = notes[r][c];
    const auto = autoCandidates ? computeAutoCandidates(r, c) : new Set();

    return (
      <div
        key={`${r}-${c}`}
        className={`${base} ${border} ${selectedStyle}`}
        onClick={() => handleCellClick(r, c)}
      >
        {val !== 0 ? (
          <span className={`text-xl ${textStyle}`}>{val}</span>
        ) : (
          <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 text-[10px] leading-none p-1">
            {Array.from({ length: 9 }, (_, i) => i + 1).map((n) => {
              const show =
                cellNotes.has(n) || (autoCandidates && auto.has(n));
              return (
                <div
                  key={n}
                  className={`flex items-center justify-center ${
                    show ? "text-black" : "opacity-0"
                  }`}
                >
                  {n}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen w-full bg-red-600 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl">
        {/* Top bar */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              onClick={resetGame}
              className="px-3 py-2 rounded-2xl bg-white shadow hover:shadow-md active:scale-95"
            >
              New Game
            </button>
            <button
              onClick={undo}
              className="px-3 py-2 rounded-2xl bg-white shadow hover:shadow-md active:scale-95"
            >
              Undo
            </button>
            <button
              onClick={redo}
              className="px-3 py-2 rounded-2xl bg-white shadow hover:shadow-md active:scale-95"
            >
              Redo
            </button>
            <button
              onClick={removeValue}
              className="px-3 py-2 rounded-2xl bg-white shadow hover:shadow-md active:scale-95"
            >
              Remove
            </button>
            <button
              onClick={() => setNoteMode((v) => !v)}
              className={`px-3 py-2 rounded-2xl shadow active:scale-95 ${
                noteMode ? "bg-black text-white" : "bg-white"
              }`}
              title="Toggle note mode (keyboard: N)"
            >
              Note Mode {noteMode ? "ON" : "OFF"}
            </button>
            <label className="flex items-center gap-2 bg-white px-3 py-2 rounded-2xl shadow">
              <input
                type="checkbox"
                checked={autoCandidates}
                onChange={() => setAutoCandidates((v) => !v)}
              />
              Auto Candidates
            </label>
          </div>

          <div className="flex items-center gap-4">
            <div className="bg-white px-3 py-2 rounded-2xl shadow min-w-[90px] text-center">
              ⏱ {formatTime(seconds)}
            </div>
            <div
              className={`px-3 py-2 rounded-2xl shadow min-w-[120px] text-center ${
                mistakes >= MAX_MISTAKES
                  ? "bg-black text-white"
                  : "bg-white text-black"
              }`}
            >
              Mistakes: {mistakes}/{MAX_MISTAKES}
            </div>
          </div>
        </div>

        {/* Grid */}
        <div className="mx-auto w-fit bg-black p-1 rounded-[20px] shadow-2xl">
          <div className="bg-white rounded-[16px] overflow-hidden">
            <div className="grid grid-cols-9">
              {Array.from({ length: 9 }).map((_, r) =>
                Array.from({ length: 9 }).map((__, c) => renderCell(r, c))
              )}
            </div>
          </div>
        </div>

        {/* Number pad */}
        <div className="mt-4 flex items-center justify-center gap-2">
          {Array.from({ length: 9 }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              onClick={() => placeNumber(n)}
              className="w-10 h-10 bg-white rounded-xl shadow hover:shadow-md active:scale-95 text-black"
            >
              {n}
            </button>
          ))}
        </div>

        {/* Help tips */}
        <div className="mt-4 text-sm text-white/90 text-center">
          <p>
            Click a cell, then press <b>1–9</b> to place a number. Press{" "}
            <b>N</b> to toggle notes. <b>Backspace/Delete</b> removes.{" "}
            <b>Ctrl/⌘+Z</b> Undo, <b>Ctrl/⌘+Y</b> Redo.
          </p>
        </div>

        {/* Game over overlay */}
        {gameOver && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl p-6 max-w-sm w-full text-center shadow-2xl">
              <h2 className="text-2xl font-bold mb-2">Game {isComplete ? "Completed" : "Over"}</h2>
              <p className="mb-4">
                {isComplete
                  ? "Great job! You solved the puzzle."
                  : mistakes >= MAX_MISTAKES
                  ? "You reached 5 mistakes. Try again!"
                  : "The game has ended."}
              </p>
              <div className="text-sm mb-4">Time: {formatTime(seconds)}</div>
              <button
                onClick={resetGame}
                className="px-4 py-2 rounded-xl bg-black text-white hover:opacity-90 active:scale-95"
              >
                Play Again
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
