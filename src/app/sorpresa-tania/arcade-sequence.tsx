"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./experience.module.css";

type GameId = "snake" | "runner" | "bounce";
type Direction = -1 | 0 | 1;

const games: {
  id: GameId;
  name: string;
  goal: number;
  unit: string;
  help: string;
}[] = [
  {
    id: "snake",
    name: "La ruta de los recuerdos",
    goal: 80,
    unit: "pts",
    help: "Guía la luz con las flechas y recoge 8 destellos.",
  },
  {
    id: "runner",
    name: "Una carrera sin final",
    goal: 300,
    unit: "m",
    help: "Cambia de carril para esquivar los obstáculos.",
  },
  {
    id: "bounce",
    name: "Hacia arriba",
    goal: 500,
    unit: "m",
    help: "Mantén izquierda o derecha para dirigir la pelota.",
  },
];

function CanvasGame({
  game,
  onWin,
  onFail,
}: {
  game: (typeof games)[number];
  onWin: () => void;
  onFail: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const directionRef = useRef<Direction>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const drawing = context as CanvasRenderingContext2D;

    let active = true;
    let frame = 0;
    let last = 0;
    let displayedScore = -1;
    const width = 360;
    const height = 480;
    const colors = {
      ink: "#f6ead9",
      dim: "#bca990",
      gold: "#dfb875",
      red: "#a85e50",
      panel: "#3a2a27",
    };
    canvas.width = width;
    canvas.height = height;

    const finish = (won: boolean) => {
      if (!active) return;
      active = false;
      if (won) onWin();
      else onFail();
    };

    const reportScore = (value: number) => {
      const wholeScore = Math.floor(value);
      const readableScore =
        game.id === "snake" ? wholeScore : Math.floor(wholeScore / 10) * 10;
      if (readableScore === displayedScore) return;
      displayedScore = readableScore;
      setScore(readableScore);
    };

    function roundedRect(
      x: number,
      y: number,
      w: number,
      h: number,
      radius: number,
      fill: string,
    ) {
      drawing.fillStyle = fill;
      drawing.beginPath();
      drawing.roundRect(x, y, w, h, radius);
      drawing.fill();
    }

    function drawBackground() {
      const gradient = drawing.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, "#49342e");
      gradient.addColorStop(1, "#211c1c");
      drawing.fillStyle = gradient;
      drawing.fillRect(0, 0, width, height);
      drawing.strokeStyle = "rgba(241,218,188,.12)";
      drawing.lineWidth = 1;
      drawing.strokeRect(12.5, 12.5, width - 25, height - 25);
    }

    const state =
      game.id === "snake"
        ? {
            snake: [
              { x: 8, y: 13 },
              { x: 7, y: 13 },
              { x: 6, y: 13 },
            ],
            dir: { x: 1, y: 0 },
            next: { x: 1, y: 0 },
            food: { x: 13, y: 13 },
            score: 0,
            step: 0,
            ended: false,
          }
        : game.id === "runner"
          ? {
              lane: 1,
              obstacles: [] as { lane: number; y: number }[],
              score: 0,
              spawn: 0,
              ended: false,
            }
          : {
              x: 180,
              y: 391,
              vy: 0,
              vx: 0,
              previousY: 391,
              camera: 0,
              highest: 0,
              platforms: Array.from({ length: 10 }, (_, index) => ({
                x: 35 + ((index * 71 + 42) % 245),
                y: 420 - index * 72,
                hits: 0,
                broken: false,
              })),
              ended: false,
            };

    const draw = () => {
      drawBackground();
      if (game.id === "snake") {
        const s = state as Extract<typeof state, { snake: unknown }>;
        const cell = 14;
        roundedRect(28, 54, 304, 382, 14, "rgba(18,15,15,.5)");
        drawing.strokeStyle = "rgba(238,220,192,.06)";
        for (let x = 0; x <= 20; x++) {
          drawing.beginPath();
          drawing.moveTo(40 + x * cell, 66);
          drawing.lineTo(40 + x * cell, 430);
          drawing.stroke();
        }
        for (let y = 0; y <= 24; y++) {
          drawing.beginPath();
          drawing.moveTo(40, 66 + y * cell);
          drawing.lineTo(320, 66 + y * cell);
          drawing.stroke();
        }
        drawing.fillStyle = colors.gold;
        drawing.shadowColor = "rgba(223,184,117,.75)";
        drawing.shadowBlur = 12;
        drawing.beginPath();
        drawing.arc(
          40 + s.food.x * cell + cell / 2,
          66 + s.food.y * cell + cell / 2,
          5,
          0,
          Math.PI * 2,
        );
        drawing.fill();
        drawing.shadowBlur = 0;
        s.snake.forEach((part, index) => {
          roundedRect(
            40 + part.x * cell + 1,
            66 + part.y * cell + 1,
            cell - 2,
            cell - 2,
            4,
            index ? "#b77d62" : "#f1d4a9",
          );
        });
        reportScore(s.score);
      } else if (game.id === "runner") {
        const s = state as Extract<typeof state, { lane: number }>;
        roundedRect(43, 52, 274, 384, 18, "rgba(18,15,15,.55)");
        drawing.fillStyle = "rgba(225,201,170,.07)";
        drawing.beginPath();
        drawing.moveTo(111, 52);
        drawing.lineTo(249, 52);
        drawing.lineTo(298, 436);
        drawing.lineTo(62, 436);
        drawing.closePath();
        drawing.fill();
        for (let i = 1; i < 3; i++) {
          drawing.setLineDash([12, 14]);
          drawing.strokeStyle = "rgba(241,218,188,.28)";
          drawing.lineWidth = 2;
          drawing.beginPath();
          drawing.moveTo(111 + i * 46, 60);
          drawing.lineTo(111 + i * 46, 430);
          drawing.stroke();
        }
        drawing.setLineDash([]);
        for (const obstacle of s.obstacles)
          roundedRect(
            82 + obstacle.lane * 72,
            obstacle.y,
            52,
            28,
            6,
            colors.red,
          );
        const playerX = 88 + s.lane * 72;
        roundedRect(playerX, 365, 40, 52, 12, colors.gold);
        drawing.fillStyle = "#45322b";
        drawing.beginPath();
        drawing.arc(playerX + 20, 383, 5, 0, Math.PI * 2);
        drawing.fill();
        reportScore(s.score);
      } else {
        const s = state as Extract<typeof state, { x: number }>;
        const screenY = (worldY: number) => worldY - s.camera;
        for (const platform of s.platforms) {
          if (platform.broken) continue;
          const y = screenY(platform.y);
          if (y < -30 || y > height + 20) continue;
          roundedRect(
            platform.x,
            y,
            78,
            10,
            5,
            platform.hits ? "#c06c5b" : "#d8b27b",
          );
          if (platform.hits) {
            drawing.strokeStyle = "#502e2d";
            drawing.lineWidth = 2;
            drawing.beginPath();
            drawing.moveTo(platform.x + 38, y + 1);
            drawing.lineTo(platform.x + 32, y + 5);
            drawing.lineTo(platform.x + 42, y + 7);
            drawing.stroke();
          }
        }
        drawing.fillStyle = colors.gold;
        drawing.shadowColor = "rgba(223,184,117,.6)";
        drawing.shadowBlur = 18;
        drawing.beginPath();
        drawing.arc(s.x, screenY(s.y), 12, 0, Math.PI * 2);
        drawing.fill();
        drawing.shadowBlur = 0;
        reportScore(s.highest);
      }
      drawing.fillStyle = colors.ink;
      drawing.font = "600 12px Arial, sans-serif";
      drawing.letterSpacing = "2px";
      drawing.fillText(game.name.toUpperCase(), 28, 37);
    };

    const update = (delta: number) => {
      if (game.id === "snake") {
        const s = state as Extract<typeof state, { snake: unknown }>;
        s.step += delta;
        if (s.step < Math.max(72, 132 - s.score / 3)) return;
        s.step = 0;
        s.dir = s.next;
        const head = { x: s.snake[0].x + s.dir.x, y: s.snake[0].y + s.dir.y };
        if (
          head.x < 0 ||
          head.x >= 20 ||
          head.y < 0 ||
          head.y >= 26 ||
          s.snake.some((part) => part.x === head.x && part.y === head.y)
        ) {
          s.ended = true;
          finish(false);
          return;
        }
        s.snake.unshift(head);
        if (head.x === s.food.x && head.y === s.food.y) {
          s.score += 10;
          do {
            s.food = {
              x: Math.floor(Math.random() * 20),
              y: Math.floor(Math.random() * 26),
            };
          } while (
            s.snake.some((part) => part.x === s.food.x && part.y === s.food.y)
          );
          if (s.score >= game.goal) {
            finish(true);
            return;
          }
        } else s.snake.pop();
      } else if (game.id === "runner") {
        const s = state as Extract<typeof state, { lane: number }>;
        s.score += delta * 0.012;
        s.spawn += delta;
        const speed = 140 + s.score * 0.12;
        if (s.spawn > Math.max(520, 1080 - s.score * 0.5)) {
          s.obstacles.push({ lane: Math.floor(Math.random() * 3), y: 54 });
          s.spawn = 0;
        }
        s.obstacles = s.obstacles
          .map((obstacle) => ({
            ...obstacle,
            y: obstacle.y + (speed * delta) / 1000,
          }))
          .filter((obstacle) => obstacle.y < 445);
        if (
          s.obstacles.some(
            (obstacle) =>
              obstacle.lane === s.lane && obstacle.y > 338 && obstacle.y < 425,
          )
        ) {
          finish(false);
          return;
        }
        if (s.score >= game.goal) {
          finish(true);
          return;
        }
      } else {
        const s = state as Extract<typeof state, { x: number }>;
        const dt = Math.min(delta, 34) / 16.67;
        s.previousY = s.y;
        s.vx = Math.max(
          -4.4,
          Math.min(4.4, s.vx + directionRef.current * 0.26 * dt),
        );
        if (!directionRef.current) s.vx *= 0.92 ** dt;
        s.x = Math.max(18, Math.min(342, s.x + s.vx * dt));
        s.vy += 0.24 * dt;
        s.y += s.vy * dt;
        if (s.y - s.camera < 226) s.camera = s.y - 226;
        if (s.vy > 0) {
          for (const platform of s.platforms) {
            if (platform.broken) continue;
            const crossesTop =
              s.previousY + 12 <= platform.y && s.y + 12 >= platform.y;
            if (
              crossesTop &&
              s.x + 10 > platform.x &&
              s.x - 10 < platform.x + 78
            ) {
              s.vy = -7.5;
              platform.hits += 1;
              if (platform.hits >= 2) platform.broken = true;
              break;
            }
          }
        }
        s.highest = Math.max(s.highest, 391 - s.y);
        const highestPlatform = Math.min(
          ...s.platforms
            .filter((platform) => !platform.broken)
            .map((platform) => platform.y),
        );
        while (highestPlatform > s.y - 520) {
          s.platforms.push({
            x: 18 + Math.random() * 264,
            y:
              Math.min(...s.platforms.map((platform) => platform.y)) -
              (66 + Math.random() * 15),
            hits: 0,
            broken: false,
          });
          if (s.platforms.length > 18)
            s.platforms = s.platforms.filter(
              (platform) => platform.y < s.camera + 540,
            );
          break;
        }
        if (s.y - s.camera > height + 25) {
          finish(false);
          return;
        }
        if (s.highest >= game.goal) {
          finish(true);
          return;
        }
      }
    };

    const loop = (now: number) => {
      if (!active) return;
      const delta = last ? Math.min(now - last, 34) : 16;
      last = now;
      update(delta);
      draw();
      frame = window.requestAnimationFrame(loop);
    };

    const onVisibilityChange = () => {
      directionRef.current = 0;
      if (document.hidden) {
        window.cancelAnimationFrame(frame);
        last = 0;
        return;
      }
      last = 0;
      frame = window.requestAnimationFrame(loop);
    };

    const keyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (
        [
          "arrowleft",
          "arrowright",
          "arrowup",
          "arrowdown",
          "a",
          "d",
          "w",
          "s",
        ].includes(key)
      )
        event.preventDefault();
      if (game.id === "snake") {
        const s = state as Extract<typeof state, { snake: unknown }>;
        const direction =
          key === "arrowleft" || key === "a"
            ? { x: -1, y: 0 }
            : key === "arrowright" || key === "d"
              ? { x: 1, y: 0 }
              : key === "arrowup" || key === "w"
                ? { x: 0, y: -1 }
                : key === "arrowdown" || key === "s"
                  ? { x: 0, y: 1 }
                  : null;
        if (direction && (direction.x !== -s.dir.x || direction.y !== -s.dir.y))
          s.next = direction;
      } else if (game.id === "runner") {
        const s = state as Extract<typeof state, { lane: number }>;
        if (key === "arrowleft" || key === "a")
          s.lane = Math.max(0, s.lane - 1);
        if (key === "arrowright" || key === "d")
          s.lane = Math.min(2, s.lane + 1);
      } else {
        if (key === "arrowleft" || key === "a") directionRef.current = -1;
        if (key === "arrowright" || key === "d") directionRef.current = 1;
      }
    };
    const keyUp = (event: KeyboardEvent) => {
      if (
        game.id === "bounce" &&
        ["arrowleft", "arrowright", "a", "d"].includes(event.key.toLowerCase())
      )
        directionRef.current = 0;
    };
    const blur = () => {
      directionRef.current = 0;
    };

    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", onVisibilityChange);
    frame = window.requestAnimationFrame(loop);
    return () => {
      active = false;
      window.cancelAnimationFrame(frame);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [game, onFail, onWin]);

  const press = (direction: Direction) => {
    directionRef.current = direction;
  };

  return (
    <div className={styles.gameStage}>
      <div className={styles.gameCanvasWrap}>
        <canvas
          ref={canvasRef}
          className={styles.gameCanvas}
          aria-label={`${game.name}. Puntuación actualizada en pantalla.`}
        />
        <div className={styles.canvasScore} aria-live="polite">
          {score} <span>{game.unit}</span>
        </div>
      </div>
      <p className={styles.gameHelp}>{game.help}</p>
      <div className={styles.gameControls}>
        {game.id === "snake" ? (
          <fieldset className={styles.dpad}>
            <legend className="sr-only">Controles del juego</legend>
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(
                  new KeyboardEvent("keydown", { key: "ArrowUp" }),
                )
              }
              aria-label="Arriba"
            >
              ↑
            </button>
            <div>
              <button
                type="button"
                onClick={() =>
                  window.dispatchEvent(
                    new KeyboardEvent("keydown", { key: "ArrowLeft" }),
                  )
                }
                aria-label="Izquierda"
              >
                ←
              </button>
              <button
                type="button"
                onClick={() =>
                  window.dispatchEvent(
                    new KeyboardEvent("keydown", { key: "ArrowDown" }),
                  )
                }
                aria-label="Abajo"
              >
                ↓
              </button>
              <button
                type="button"
                onClick={() =>
                  window.dispatchEvent(
                    new KeyboardEvent("keydown", { key: "ArrowRight" }),
                  )
                }
                aria-label="Derecha"
              >
                →
              </button>
            </div>
          </fieldset>
        ) : game.id === "runner" ? (
          <div className={styles.gameArrows}>
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(
                  new KeyboardEvent("keydown", { key: "ArrowLeft" }),
                )
              }
              aria-label="Mover a la izquierda"
            >
              ←
            </button>
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(
                  new KeyboardEvent("keydown", { key: "ArrowRight" }),
                )
              }
              aria-label="Mover a la derecha"
            >
              →
            </button>
          </div>
        ) : (
          <div className={styles.gameArrows}>
            <button
              type="button"
              onPointerDown={() => press(-1)}
              onPointerUp={() => press(0)}
              onPointerLeave={() => press(0)}
              aria-label="Mantener hacia la izquierda"
            >
              ← Mantener
            </button>
            <button
              type="button"
              onPointerDown={() => press(1)}
              onPointerUp={() => press(0)}
              onPointerLeave={() => press(0)}
              aria-label="Mantener hacia la derecha"
            >
              Mantener →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ArcadeSequence({ onExit }: { onExit: () => void }) {
  const [index, setIndex] = useState(0);
  const [state, setState] = useState<
    "playing" | "failed" | "next" | "complete"
  >("playing");
  const [run, setRun] = useState(0);
  const game = games[index];

  useEffect(() => {
    if (state !== "next") return;
    const timer = window.setTimeout(() => {
      setIndex((current) => current + 1);
      setState("playing");
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [state]);

  const win = () => setState(index === games.length - 1 ? "complete" : "next");
  const fail = () => setState("failed");
  const restart = () => {
    setIndex(0);
    setRun((current) => current + 1);
    setState("playing");
  };

  if (state === "complete") {
    return (
      <section className={styles.arcadePage}>
        <p className={styles.kicker}>El hilo llega hasta aquí</p>
        <h1>Lo has conseguido.</h1>
        <p className={styles.arcadeText}>
          Aquí aparecerá la sorpresa final, con las tres partes del regalo.
        </p>
        <div className={styles.arcadeActions}>
          <button type="button" className={styles.enterButton} onClick={onExit}>
            Volver a la habitación
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.arcadePage} aria-labelledby="game-title">
      <header className={styles.arcadeHeader}>
        <button type="button" className={styles.backButton} onClick={onExit}>
          <span aria-hidden="true">←</span> Salir
        </button>
        <p className={styles.kicker}>
          Un hilo escondido · {String(index + 1).padStart(2, "0")} / 03
        </p>
        <span className={styles.gameGoal}>
          Objetivo {game.goal} {game.unit}
        </span>
      </header>
      {state === "playing" ? (
        <>
          <div className={styles.gameTitle}>
            <h1 id="game-title">{game.name}</h1>
            <p>{game.help}</p>
          </div>
          <CanvasGame
            key={`${game.id}-${run}`}
            game={game}
            onWin={win}
            onFail={fail}
          />
        </>
      ) : state === "failed" ? (
        <output className={styles.sequenceMessage}>
          <p className={styles.kicker}>La partida terminó</p>
          <h1 id="game-title">El hilo vuelve al principio.</h1>
          <p>Para avanzar, tendrás que empezar otra vez desde Snake.</p>
          <button
            type="button"
            className={styles.enterButton}
            onClick={restart}
          >
            Volver a intentarlo
          </button>
        </output>
      ) : (
        <output className={styles.sequenceMessage}>
          <p className={styles.kicker}>Objetivo alcanzado</p>
          <h1 id="game-title">Buen pulso.</h1>
          <p>El siguiente reto te espera…</p>
        </output>
      )}
    </section>
  );
}
