"use client";

import { useEffect, useRef, useCallback } from "react";

const BALL_RADIUS = 10;
const FLIPPER_LENGTH = 85;
const FLIPPER_WIDTH = 16;
const GRAVITY = 0.4;
const BOUNCE = 0.65;

// Style #124: Serene Silhouette Vector
const C_DARK = "#3B525F";
const C_MID = "#6C89A1";
const C_LIGHT = "#CDE0E8";
const C_BLACK = "#1a1a1a";

interface Ball { x: number; y: number; vx: number; vy: number; radius: number; }
interface Bumper { x: number; y: number; radius: number; lit: number; }
interface Flipper { x: number; y: number; angle: number; targetAngle: number; direction: 1 | -1; angularVel: number; }
interface Wall { x1: number; y1: number; x2: number; y2: number; }

interface GameState {
  ball: Ball;
  leftFlipper: Flipper;
  rightFlipper: Flipper;
  bumpers: Bumper[];
  walls: Wall[];
  score: number;
  lives: number;
  phase: "start" | "playing" | "lost-ball" | "game-over";
  animFrame: number | null;
}

function createGame(W: number, H: number): GameState {
  return {
    ball: { x: W / 2, y: H * 0.45, vx: 2, vy: -5, radius: BALL_RADIUS },
    leftFlipper: { x: W * 0.27, y: H * 0.87, angle: 0.2, targetAngle: 0.2, direction: 1, angularVel: 0 },
    rightFlipper: { x: W * 0.73, y: H * 0.87, angle: -0.2, targetAngle: -0.2, direction: -1, angularVel: 0 },
    bumpers: [
      // Large central top
      { x: W * 0.5,  y: H * 0.26, radius: 28, lit: 0 },
      // Medium upper pair
      { x: W * 0.25, y: H * 0.36, radius: 22, lit: 0 },
      { x: W * 0.75, y: H * 0.36, radius: 22, lit: 0 },
      // Medium-small mid pair
      { x: W * 0.38, y: H * 0.48, radius: 17, lit: 0 },
      { x: W * 0.62, y: H * 0.48, radius: 17, lit: 0 },
      // Small lower singles
      { x: W * 0.5,  y: H * 0.42, radius: 13, lit: 0 },
      { x: W * 0.22, y: H * 0.56, radius: 13, lit: 0 },
      { x: W * 0.78, y: H * 0.56, radius: 13, lit: 0 },
    ],
    walls: [
      { x1: W * 0.08, y1: H * 0.52, x2: W * 0.19, y2: H * 0.83 },
      { x1: W * 0.92, y1: H * 0.52, x2: W * 0.81, y2: H * 0.83 },
    ],
    score: 0,
    lives: 3,
    phase: "start",
    animFrame: null,
  };
}

function drawHibiscus(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, alpha: number) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.rotate((i / 5) * Math.PI * 2);
    ctx.fillStyle = C_MID;
    ctx.beginPath();
    ctx.ellipse(0, -size * 0.72, size * 0.28, size * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Inner petals (lighter)
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.rotate((i / 5) * Math.PI * 2 + Math.PI / 5);
    ctx.fillStyle = C_LIGHT;
    ctx.beginPath();
    ctx.ellipse(0, -size * 0.45, size * 0.14, size * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Center
  ctx.fillStyle = C_DARK;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C_LIGHT;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBubble(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number) {
  ctx.save();
  ctx.globalAlpha = alpha;
  // Bubble ring
  ctx.strokeStyle = C_LIGHT;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  // Inner fill very faint
  ctx.fillStyle = "rgba(205,224,232,0.08)";
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  // Gloss highlight
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.arc(x - r * 0.32, y - r * 0.32, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  // Secondary small glint
  ctx.fillStyle = "rgba(255,255,255,0.3)";
  ctx.beginPath();
  ctx.arc(x + r * 0.25, y - r * 0.15, r * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDecorations(ctx: CanvasRenderingContext2D, W: number, H: number) {
  // Left vine — flowing S-curve
  ctx.save();
  ctx.strokeStyle = C_DARK;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  ctx.moveTo(W * 0.04, H * 0.12);
  ctx.bezierCurveTo(W * 0.22, H * 0.18, W * -0.04, H * 0.33, W * 0.1, H * 0.48);
  ctx.bezierCurveTo(W * 0.22, H * 0.62, W * 0.02, H * 0.72, W * 0.08, H * 0.82);
  ctx.stroke();
  // Leaf buds off left vine
  for (const [lx, ly, la] of [[W * 0.12, H * 0.2, 0.6], [W * 0.06, H * 0.38, -0.5], [W * 0.14, H * 0.55, 0.7]] as [number,number,number][]) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(la);
    ctx.fillStyle = C_MID;
    ctx.beginPath();
    ctx.ellipse(0, 0, 5, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Right vine — mirror
  ctx.save();
  ctx.strokeStyle = C_DARK;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  ctx.moveTo(W * 0.96, H * 0.12);
  ctx.bezierCurveTo(W * 0.78, H * 0.18, W * 1.04, H * 0.33, W * 0.9, H * 0.48);
  ctx.bezierCurveTo(W * 0.78, H * 0.62, W * 0.98, H * 0.72, W * 0.92, H * 0.82);
  ctx.stroke();
  for (const [lx, ly, la] of [[W * 0.88, H * 0.2, -0.6], [W * 0.94, H * 0.38, 0.5], [W * 0.86, H * 0.55, -0.7]] as [number,number,number][]) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(la);
    ctx.fillStyle = C_MID;
    ctx.beginPath();
    ctx.ellipse(0, 0, 5, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Hibiscus flowers — corners and accent spots
  drawHibiscus(ctx, W * 0.08, H * 0.1, 18, 0.28);
  drawHibiscus(ctx, W * 0.92, H * 0.1, 18, 0.28);
  drawHibiscus(ctx, W * 0.06, H * 0.65, 14, 0.22);
  drawHibiscus(ctx, W * 0.94, H * 0.65, 14, 0.22);
  drawHibiscus(ctx, W * 0.5,  H * 0.14, 12, 0.2);

  // Swirl accent curves mid-board
  ctx.save();
  ctx.strokeStyle = C_MID;
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.18;
  ctx.beginPath();
  ctx.moveTo(W * 0.15, H * 0.63);
  ctx.bezierCurveTo(W * 0.22, H * 0.58, W * 0.28, H * 0.68, W * 0.2, H * 0.73);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W * 0.85, H * 0.63);
  ctx.bezierCurveTo(W * 0.78, H * 0.58, W * 0.72, H * 0.68, W * 0.8, H * 0.73);
  ctx.stroke();
  ctx.restore();

  // Floating bubbles
  drawBubble(ctx, W * 0.12, H * 0.28, 14, 0.45);
  drawBubble(ctx, W * 0.88, H * 0.32, 10, 0.4);
  drawBubble(ctx, W * 0.07, H * 0.45, 7,  0.38);
  drawBubble(ctx, W * 0.93, H * 0.55, 12, 0.42);
  drawBubble(ctx, W * 0.15, H * 0.72, 8,  0.35);
  drawBubble(ctx, W * 0.85, H * 0.74, 6,  0.32);
  drawBubble(ctx, W * 0.5,  H * 0.2,  9,  0.3);
}

function drawBackground(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#ffffff");
  bg.addColorStop(0.45, C_LIGHT);
  bg.addColorStop(1, C_MID);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Wave silhouettes at bottom
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(0, H * (0.85 + i * 0.05));
    for (let x = 0; x <= W; x += 8) {
      ctx.lineTo(x, H * (0.85 + i * 0.05) + Math.sin(x / 22 + i * 1.8) * 5);
    }
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fillStyle = C_DARK;
    ctx.globalAlpha = 0.1 + i * 0.07;
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Decorative botanical layer
  drawDecorations(ctx, W, H);

  // Side wall shading
  ctx.fillStyle = C_DARK;
  ctx.globalAlpha = 0.1;
  ctx.fillRect(0, 0, 8, H);
  ctx.fillRect(W - 8, 0, 8, H);
  ctx.globalAlpha = 1;
}

function drawWalls(ctx: CanvasRenderingContext2D, walls: Wall[]) {
  ctx.strokeStyle = C_DARK;
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  for (const w of walls) {
    ctx.beginPath();
    ctx.moveTo(w.x1, w.y1);
    ctx.lineTo(w.x2, w.y2);
    ctx.stroke();
  }
  ctx.strokeStyle = C_MID;
  ctx.lineWidth = 2;
  for (const w of walls) {
    ctx.beginPath();
    ctx.moveTo(w.x1, w.y1);
    ctx.lineTo(w.x2, w.y2);
    ctx.stroke();
  }
}

function drawBumper(ctx: CanvasRenderingContext2D, b: Bumper) {
  const lit = b.lit > 0;
  if (lit) { ctx.shadowColor = C_MID; ctx.shadowBlur = 24; }
  ctx.fillStyle = C_BLACK;
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Outer ring
  ctx.strokeStyle = lit ? C_LIGHT : C_MID;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.radius - 3, 0, Math.PI * 2);
  ctx.stroke();
  // Inner ring for larger bumpers
  if (b.radius >= 20) {
    ctx.strokeStyle = lit ? "rgba(205,224,232,0.4)" : "rgba(108,137,161,0.35)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius - 9, 0, Math.PI * 2);
    ctx.stroke();
  }
  // White glint
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.arc(b.x - b.radius * 0.28, b.y - b.radius * 0.3, b.radius * 0.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawFlipper(ctx: CanvasRenderingContext2D, f: Flipper) {
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.angle);
  ctx.fillStyle = C_DARK;
  ctx.strokeStyle = C_MID;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse((FLIPPER_LENGTH * f.direction) / 2, 0, FLIPPER_LENGTH / 2, FLIPPER_WIDTH / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  ctx.beginPath();
  ctx.ellipse((FLIPPER_LENGTH * f.direction) / 2, -FLIPPER_WIDTH * 0.15, FLIPPER_LENGTH / 2 * 0.65, FLIPPER_WIDTH / 4, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C_MID;
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBall(ctx: CanvasRenderingContext2D, ball: Ball) {
  ctx.shadowColor = "rgba(0,0,0,0.4)";
  ctx.shadowBlur = 10;
  ctx.fillStyle = C_BLACK;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.beginPath();
  ctx.arc(ball.x - ball.radius * 0.3, ball.y - ball.radius * 0.33, ball.radius * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

function drawHUD(ctx: CanvasRenderingContext2D, W: number, score: number, lives: number) {
  ctx.fillStyle = "rgba(59,82,95,0.88)";
  ctx.fillRect(0, 0, W, 36);
  ctx.fillStyle = C_LIGHT;
  ctx.font = "bold 16px Arial";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(`Score: ${score}`, 16, 18);
  ctx.textAlign = "right";
  ctx.fillText("●".repeat(lives), W - 12, 18);
}

function resolveFlipperCollision(ball: Ball, f: Flipper): boolean {
  const tipX = f.x + Math.cos(f.angle) * FLIPPER_LENGTH * f.direction;
  const tipY = f.y + Math.sin(f.angle) * FLIPPER_LENGTH * f.direction;
  const dx = tipX - f.x;
  const dy = tipY - f.y;
  const lenSq = dx * dx + dy * dy;
  const t = Math.max(0, Math.min(1, ((ball.x - f.x) * dx + (ball.y - f.y) * dy) / lenSq));
  const closestX = f.x + t * dx;
  const closestY = f.y + t * dy;
  const cdx = ball.x - closestX;
  const cdy = ball.y - closestY;
  const distSq = cdx * cdx + cdy * cdy;
  const minDist = ball.radius + FLIPPER_WIDTH / 2;
  if (distSq >= minDist * minDist || distSq === 0) return false;
  const dist = Math.sqrt(distSq);
  const nx = cdx / dist;
  const ny = cdy / dist;
  ball.x = closestX + nx * (minDist + 1);
  ball.y = closestY + ny * (minDist + 1);
  const dot = ball.vx * nx + ball.vy * ny;
  ball.vx -= 2 * dot * nx;
  ball.vy -= 2 * dot * ny;
  if (ny < 0) {
    // tipSpeed: how fast the flipper tip is swinging — more swing = more power
    const tipSpeed = Math.abs(f.angularVel) * FLIPPER_LENGTH;
    const launchSpeed = Math.max(tipSpeed * 3 + 16, 20);
    ball.vy = -launchSpeed;
  }
  ball.vx += f.direction === 1 ? 2 : -2;
  return true;
}

function resolveWallCollision(ball: Ball, w: Wall): boolean {
  const dx = w.x2 - w.x1;
  const dy = w.y2 - w.y1;
  const lenSq = dx * dx + dy * dy;
  const t = Math.max(0, Math.min(1, ((ball.x - w.x1) * dx + (ball.y - w.y1) * dy) / lenSq));
  const closestX = w.x1 + t * dx;
  const closestY = w.y1 + t * dy;
  const cdx = ball.x - closestX;
  const cdy = ball.y - closestY;
  const distSq = cdx * cdx + cdy * cdy;
  const minDist = ball.radius + 4;
  if (distSq >= minDist * minDist || distSq === 0) return false;
  const dist = Math.sqrt(distSq);
  const nx = cdx / dist;
  const ny = cdy / dist;
  ball.x = closestX + nx * (minDist + 1);
  ball.y = closestY + ny * (minDist + 1);
  const dot = ball.vx * nx + ball.vy * ny;
  ball.vx = (ball.vx - 2 * dot * nx) * BOUNCE;
  ball.vy = (ball.vy - 2 * dot * ny) * BOUNCE;
  return true;
}

export default function PinballGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GameState | null>(null);
  const keysRef = useRef({ left: false, right: false });

  const getSize = () => ({
    W: Math.min(window.innerWidth, 400),
    H: Math.min(window.innerHeight, 700),
  });

  const startGame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { W, H } = getSize();
    canvas.width = W;
    canvas.height = H;
    const gs = createGame(W, H);
    gs.phase = "playing";
    stateRef.current = gs;
  }, []);

  const gameLoop = useCallback(() => {
    const canvas = canvasRef.current;
    const gs = stateRef.current;
    if (!canvas || !gs) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;

    if (gs.phase === "playing") {
      gs.leftFlipper.targetAngle = keysRef.current.left ? -0.45 : 0.2;
      gs.rightFlipper.targetAngle = keysRef.current.right ? 0.45 : -0.2;
      const prevLeft = gs.leftFlipper.angle;
      gs.leftFlipper.angle += (gs.leftFlipper.targetAngle - gs.leftFlipper.angle) * 0.35;
      gs.leftFlipper.angularVel = gs.leftFlipper.angle - prevLeft;
      const prevRight = gs.rightFlipper.angle;
      gs.rightFlipper.angle += (gs.rightFlipper.targetAngle - gs.rightFlipper.angle) * 0.35;
      gs.rightFlipper.angularVel = gs.rightFlipper.angle - prevRight;

      const b = gs.ball;
      b.vy += GRAVITY;
      b.x += b.vx;
      b.y += b.vy;

      if (b.x - b.radius < 8) { b.x = 8 + b.radius; b.vx = Math.abs(b.vx) * BOUNCE; }
      if (b.x + b.radius > W - 8) { b.x = W - 8 - b.radius; b.vx = -Math.abs(b.vx) * BOUNCE; }
      if (b.y - b.radius < 36) { b.y = 36 + b.radius; b.vy = Math.abs(b.vy) * BOUNCE; }

      if (b.y > H + 20) {
        gs.lives -= 1;
        if (gs.lives <= 0) {
          gs.phase = "game-over";
        } else {
          gs.phase = "lost-ball";
          gs.ball = { x: W / 2, y: H * 0.45, vx: (Math.random() - 0.5) * 4, vy: -6, radius: BALL_RADIUS };
        }
      }

      for (const bumper of gs.bumpers) {
        const dx = b.x - bumper.x;
        const dy = b.y - bumper.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < b.radius + bumper.radius) {
          const nx = dx / dist;
          const ny = dy / dist;
          const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
          b.vx = nx * Math.max(speed, 7);
          b.vy = ny * Math.max(speed, 7);
          b.x = bumper.x + nx * (b.radius + bumper.radius + 1);
          b.y = bumper.y + ny * (b.radius + bumper.radius + 1);
          bumper.lit = 12;
          gs.score += 100;
        }
        if (bumper.lit > 0) bumper.lit--;
      }

      for (const flipper of [gs.leftFlipper, gs.rightFlipper]) {
        resolveFlipperCollision(b, flipper);
      }
      for (const wall of gs.walls) {
        resolveWallCollision(b, wall);
      }
    }

    drawBackground(ctx, W, H);
    drawWalls(ctx, gs.walls);
    for (const bumper of gs.bumpers) drawBumper(ctx, bumper);
    drawFlipper(ctx, gs.leftFlipper);
    drawFlipper(ctx, gs.rightFlipper);
    if (gs.phase === "playing" || gs.phase === "lost-ball") drawBall(ctx, gs.ball);
    drawHUD(ctx, W, gs.score, gs.lives);

    ctx.fillStyle = "rgba(59,82,95,0.55)";
    ctx.font = "11px Arial";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText("← tap left", 12, H - 8);
    ctx.textAlign = "right";
    ctx.fillText("tap right →", W - 12, H - 8);

    if (gs.phase === "start") {
      ctx.fillStyle = "rgba(59,82,95,0.78)";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 28px Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("🏄 Beach Pinball", W / 2, H / 2 - 50);
      ctx.font = "16px Arial";
      ctx.fillStyle = C_LIGHT;
      ctx.fillText("Press Space or tap to start", W / 2, H / 2);
      ctx.font = "13px Arial";
      ctx.fillStyle = "rgba(205,224,232,0.7)";
      ctx.fillText("Z / ← = left flipper", W / 2, H / 2 + 40);
      ctx.fillText("/ / → = right flipper", W / 2, H / 2 + 60);
    }

    if (gs.phase === "lost-ball") {
      ctx.fillStyle = "rgba(59,82,95,0.65)";
      ctx.fillRect(0, H / 2 - 40, W, 80);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 20px Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`🌊 Wiped out! ${gs.lives} left`, W / 2, H / 2 - 10);
      ctx.font = "14px Arial";
      ctx.fillStyle = C_LIGHT;
      ctx.fillText("Space or tap to continue", W / 2, H / 2 + 18);
    }

    if (gs.phase === "game-over") {
      ctx.fillStyle = "rgba(59,82,95,0.88)";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 26px Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("🌊 Game Over!", W / 2, H / 2 - 50);
      ctx.font = "20px Arial";
      ctx.fillStyle = C_LIGHT;
      ctx.fillText(`Score: ${gs.score}`, W / 2, H / 2);
      ctx.font = "15px Arial";
      ctx.fillStyle = "rgba(205,224,232,0.8)";
      ctx.fillText("Space or tap to play again", W / 2, H / 2 + 45);
    }

    gs.animFrame = requestAnimationFrame(gameLoop);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { W, H } = getSize();
    canvas.width = W;
    canvas.height = H;
    const gs = createGame(W, H);
    stateRef.current = gs;
    gs.animFrame = requestAnimationFrame(gameLoop);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === " ") {
        const gs = stateRef.current;
        if (!gs) return;
        if (gs.phase === "start" || gs.phase === "game-over") startGame();
        else if (gs.phase === "lost-ball") gs.phase = "playing";
        e.preventDefault();
      }
      if (e.key === "z" || e.key === "Z" || e.key === "ArrowLeft") keysRef.current.left = true;
      if (e.key === "/" || e.key === "ArrowRight") keysRef.current.right = true;
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === "z" || e.key === "Z" || e.key === "ArrowLeft") keysRef.current.left = false;
      if (e.key === "/" || e.key === "ArrowRight") keysRef.current.right = false;
    };

    const handleClick = () => {
      const gs = stateRef.current;
      if (!gs) return;
      if (gs.phase === "start" || gs.phase === "game-over") startGame();
      else if (gs.phase === "lost-ball") gs.phase = "playing";
    };

    const handleTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      const canvas = canvasRef.current;
      if (!canvas) return;
      const gs = stateRef.current;
      if (!gs) return;
      if (gs.phase === "start" || gs.phase === "game-over") { startGame(); return; }
      if (gs.phase === "lost-ball") { gs.phase = "playing"; return; }
      const rect = canvas.getBoundingClientRect();
      const midX = rect.left + rect.width / 2;
      for (let i = 0; i < e.touches.length; i++) {
        if (e.touches[i].clientX < midX) keysRef.current.left = true;
        else keysRef.current.right = true;
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      e.preventDefault();
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const midX = rect.left + rect.width / 2;
      let left = false, right = false;
      for (let i = 0; i < e.touches.length; i++) {
        if (e.touches[i].clientX < midX) left = true;
        else right = true;
      }
      keysRef.current.left = left;
      keysRef.current.right = right;
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    canvas.addEventListener("click", handleClick);
    canvas.addEventListener("touchstart", handleTouchStart, { passive: false });
    canvas.addEventListener("touchend", handleTouchEnd, { passive: false });

    return () => {
      if (stateRef.current?.animFrame) cancelAnimationFrame(stateRef.current.animFrame);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [gameLoop, startGame]);

  return (
    <div className="flex items-center justify-center min-h-screen bg-[#6C89A1]">
      <canvas ref={canvasRef} className="rounded-2xl shadow-2xl" />
    </div>
  );
}
