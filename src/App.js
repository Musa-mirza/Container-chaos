import React, { useEffect, useState, useRef } from "react";
import "./styles.css";

const ROWS = 6;
const COLS = 5;
const STORAGE_SLOTS_PER_SIDE = 6;
const STORAGE_CAPACITY = STORAGE_SLOTS_PER_SIDE * 2;
const START_TIME = 60;
const INITIAL_FILL_ROWS = 3;
const MAX_EXTRA_PER_ROUND = 3;

export default function App() {
  const [grid, setGrid] = useState([]);
  const [storage, setStorage] = useState([]);
  const [redPos, setRedPos] = useState(null);
  const [round, setRound] = useState(1);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(START_TIME);
  const [loading, setLoading] = useState(true);
  const [tutorial, setTutorial] = useState(true);
  const [gameOver, setGameOver] = useState(false);
  const [awaitingStorageReturn, setAwaitingStorageReturn] = useState(false);
  const [leaderboard, setLeaderboard] = useState([]);

  const timerRef = useRef(null);

  // Load leaderboard
  useEffect(() => {
    const saved = JSON.parse(
      localStorage.getItem("containerChaosLeaderboard") || "[]"
    );
    setLeaderboard(saved);
  }, []);

  // Loading screen
  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(false);
      setTutorial(true);
    }, 1300);
    return () => clearTimeout(t);
  }, []);

  // Timer
  useEffect(() => {
    if (!loading && !tutorial && !gameOver) {
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            setGameOver(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timerRef.current);
    }
  }, [loading, tutorial, gameOver]);

  const makeInitialGrid = () => {
    const g = Array(ROWS)
      .fill(null)
      .map(() => Array(COLS).fill(null));
    for (let r = ROWS - INITIAL_FILL_ROWS; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) g[r][c] = "gray";
    }
    return g;
  };

  const startGame = () => {
    const g = makeInitialGrid();
    placeRandomRed(g);
    setGrid(g);
    setStorage(Array(STORAGE_CAPACITY).fill(null));
    setRedPos((p) => p);
    setRound(1);
    setScore(0);
    setTimeLeft(START_TIME);
    setGameOver(false);
    setAwaitingStorageReturn(false);
    setTutorial(false);
  };

  const placeRandomRed = (g) => {
    const candidates = [];
    for (let r = 1; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (g[r] && g[r][c] === "gray") candidates.push({ r, c });
      }
    }
    if (candidates.length === 0) return null;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    g[pick.r][pick.c] = "red";
    setRedPos({ r: pick.r, c: pick.c });
    return pick;
  };

  const isTopMost = (r, c) => {
    if (!grid || !grid[r]) return false;
    for (let i = 0; i < r; i++) {
      if (grid[i][c]) return false;
    }
    return true;
  };

  const handleGridClick = (r, c) => {
    if (gameOver || loading || tutorial) return;
    if (!grid || !grid[r] || !grid[r][c] || !isTopMost(r, c)) return;

    const cell = grid[r][c];
    if (cell === "gray") {
      const idx = storage.findIndex((s) => s === null);
      if (idx === -1) return;
      animateMoveToStorage(r, c, idx);
    } else if (cell === "red") {
      animateRemoveRed(r, c);
    }
  };

  const animateMoveToStorage = (r, c, storageIndex) => {
    const duration = 150;
    const copyGrid = grid.map((row) => [...row]);
    copyGrid[r][c] = "moving";
    setGrid(copyGrid);

    setTimeout(() => {
      updateGridCell(r, c, null);
      setStorage((prev) => {
        const copy = [...prev];
        copy[storageIndex] = "gray";
        return copy;
      });
    }, duration);
  };

  const animateRemoveRed = (r, c) => {
    const duration = 150;
    const copyGrid = grid.map((row) => [...row]);
    copyGrid[r][c] = "moving-red";
    setGrid(copyGrid);
    setAwaitingStorageReturn(true);

    setTimeout(() => {
      updateGridCell(r, c, null);
      setRedPos(null);
    }, duration);
  };

  const handleStorageClick = (slotIndex) => {
    if (gameOver || loading || tutorial) return;
    if (!storage[slotIndex]) return;

    const pos = findLowestEmptySlot();
    if (!pos) return;

    animateReturnToGrid(slotIndex, pos.r, pos.c);
  };

  const animateReturnToGrid = (slotIndex, r, c) => {
    const duration = 150;
    setStorage((prev) => {
      const copy = [...prev];
      copy[slotIndex] = "moving";
      return copy;
    });
    setTimeout(() => {
      setGrid((prev) => {
        const copy = prev.map((row) => [...row]);
        copy[r][c] = "gray";
        return copy;
      });
      setStorage((prev) => {
        const copy = [...prev];
        copy[slotIndex] = null;
        return copy;
      });
    }, duration);
  };

  const findLowestEmptySlot = () => {
    if (!grid || grid.length === 0) return null;
    for (let r = ROWS - 1; r >= 0; r--) {
      for (let c = 0; c < COLS; c++) {
        if (!grid[r][c]) return { r, c };
      }
    }
    return null;
  };

  useEffect(() => {
    if (
      awaitingStorageReturn &&
      storage.every((s) => s === null) &&
      !gameOver
    ) {
      startNewRound();
    }
  }, [storage, awaitingStorageReturn, gameOver]);

  const startNewRound = () => {
    setGrid((prev) => {
      const newGrid = Array(ROWS)
        .fill(null)
        .map((_, r) =>
          prev[r] ? [...prev[r].slice(0, COLS)] : Array(COLS).fill(null)
        );

      const emptyPositions = [];
      for (let r = ROWS - 1; r >= 0; r--) {
        for (let c = 0; c < COLS; c++) {
          if (!newGrid[r][c]) emptyPositions.push({ r, c });
        }
      }

      const extra = Math.min(
        emptyPositions.length,
        Math.min(round, MAX_EXTRA_PER_ROUND)
      );
      for (let i = 0; i < extra; i++) {
        const p = emptyPositions[i];
        newGrid[p.r][p.c] = "gray";
      }

      const candidates = [];
      for (let r = 1; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (newGrid[r][c] === "gray") candidates.push({ r, c });
        }
      }
      if (candidates.length > 0) {
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        newGrid[pick.r][pick.c] = "red";
        setRedPos({ r: pick.r, c: pick.c });
      } else setRedPos(null);

      return newGrid;
    });

    setStorage(Array(STORAGE_CAPACITY).fill(null));
    setAwaitingStorageReturn(false);
    setScore((s) => s + 1);
    setRound((r) => r + 1);
    setTimeout(checkGameOverAfterOperation, 0);
  };

  const updateGridCell = (r, c, value) => {
    setGrid((prev) => {
      const copy = Array(ROWS)
        .fill(null)
        .map((_, ri) =>
          prev[ri] ? [...prev[ri].slice(0, COLS)] : Array(COLS).fill(null)
        );
      copy[r][c] = value;
      return copy;
    });
  };

  const hasAvailableMoves = () => {
    const grayClickable = grid.some((row, r) =>
      row.some((cell, c) => cell === "gray" && isTopMost(r, c))
    );
    const storageAvailable = storage.some((s) => s === null);
    return grayClickable || storageAvailable;
  };

  const checkGameOverAfterOperation = () => {
    if (timeLeft <= 0 || !hasAvailableMoves()) {
      setGameOver(true);
    }
  };

  useEffect(() => {
    if (gameOver) {
      const newScores = [...leaderboard, score]
        .sort((a, b) => b - a)
        .slice(0, 5);
      setLeaderboard(newScores);
      localStorage.setItem(
        "containerChaosLeaderboard",
        JSON.stringify(newScores)
      );
    }
  }, [gameOver]);

  const restart = () => {
    setLoading(false);
    setTutorial(false);
    setGameOver(false);
    setTimeLeft(START_TIME);
    setRound(1);
    setScore(0);
    setAwaitingStorageReturn(false);
    const g = makeInitialGrid();
    placeRandomRed(g);
    setGrid(g);
    setStorage(Array(STORAGE_CAPACITY).fill(null));
  };

  if (loading) {
    return (
      <div className="overlay">
        <h1>Loading…</h1>
      </div>
    );
  }

  if (tutorial) {
    return (
      <div className="overlay">
        <h1>Container Chaos — Tutorial</h1>
        <ol style={{ textAlign: "left", maxWidth: 520 }}>
          <li>
            Click gray containers (top-most in a column) to move them to storage
            (gray).
          </li>
          <li>
            Click the red target to remove it — then return storage crates
            manually.
          </li>
          <li>
            Click storage crates to return them to lowest empty grid slots.
          </li>
          <li>
            After storage is empty, a new round begins with more gray crates and
            new red target.
          </li>
          <li>
            You have <b>60 seconds</b>. Score increases per round.
          </li>
        </ol>
        <button onClick={startGame} className="big-btn">
          Start Game
        </button>
      </div>
    );
  }

  if (gameOver) {
    return (
      <div className="overlay">
        <h1>Game Over</h1>
        <p>Score: {score}</p>
        <p>Rounds completed: {round - 1}</p>

        <h2>Leaderboard</h2>
        <ol style={{ textAlign: "left" }}>
          {leaderboard.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>

        <button onClick={restart} className="big-btn">
          Restart
        </button>
      </div>
    );
  }

  return (
    <div className="container">
      <header className="hud">
        <h1>Container Chaos</h1>
        <div>Score: {score}</div>
        <div>Time: {timeLeft}s</div>
      </header>
      <div className="game-area">
        {/* Left storage */}
        <div className="storage-column">
          {storage.slice(0, STORAGE_SLOTS_PER_SIDE).map((s, i) => (
            <div
              key={i}
              className={`storage-slot ${s ? "gray-block" : ""}`}
              onClick={() => handleStorageClick(i)}
            />
          ))}
        </div>

        {/* Main grid */}
        <div className="grid">
          {grid.map((row, r) => (
            <div key={r} className="row">
              {row.map((cell, c) => (
                <div
                  key={c}
                  className={`cell ${cell ? `${cell}-block` : ""}`}
                  onClick={() => handleGridClick(r, c)}
                />
              ))}
            </div>
          ))}
        </div>

        {/* Right storage */}
        <div className="storage-column">
          {storage.slice(STORAGE_SLOTS_PER_SIDE).map((s, j) => {
            const i = STORAGE_SLOTS_PER_SIDE + j;
            return (
              <div
                key={i}
                className={`storage-slot ${s ? "gray-block" : ""}`}
                onClick={() => handleStorageClick(i)}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
