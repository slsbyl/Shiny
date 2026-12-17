/**
 * Draws the leopard "S" of the opening screen on a canvas and moves its tail like a real tail.
 *
 * The tail is cut into rigid pieces along its spine. Each joint is a point on the centre line,
 * and each piece turns about the joint below it, a little later than the one before, so the
 * motion travels up the tail. A rigid piece keeps its width and size exactly, so the tail never
 * thins or swells while it moves. The lower part of the S, below the first joint, stays still.
 *
 * Coordinates are source pixels of shiny-logo.webp (640 x 419). Only the S is used: the left
 * part of the image, with the black stroke of the next letter cut away on its right edge.
 */

const SRC_H = 419;
/** The S is the left part of the image; the next letter starts after this x. */
const SRC_CROP_W = 211;
/** Right edge of the S per row: the cut that hides the next letter's stroke. */
const CUT: Array<[number, number]> = [
  [188.6, 203.5],
  [SRC_H * 0.62, 203.5],
  [SRC_H * 0.7, 192],
  [SRC_H * 0.765, 176],
  [SRC_H * 0.825, 156.8],
  [SRC_H * 0.885, 140.8],
  [SRC_H * 0.9, 0],
];
/** Joints from the bottom of the moving tail upwards (source y). Each one is where a piece turns. */
const JOINT_Y = [188.6, 150, 110, 70];
/** Peak angle of each joint (degrees), and how far each one lags the one below it (radians). */
const JOINT_DEG = [3, 4.5, 6, 7];
const JOINT_LAG = [0, 0.55, 1.1, 1.65];
const PERIOD_MS = 2400;
/** Rows shared by neighbouring pieces, so no hairline shows at a joint. */
const OVERLAP = 2;

const rightEdge = (y: number) => {
  if (y <= CUT[0][0]) return CUT[0][1];
  for (let i = 1; i < CUT.length; i++) {
    const [y1, x1] = CUT[i];
    const [y0, x0] = CUT[i - 1];
    if (y <= y1) return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0);
  }
  return 0;
};

/** Centre line of the S: the middle of its opaque pixels in each row, read from the image. */
const centreLine = (image: HTMLImageElement) => {
  const off = document.createElement("canvas");
  off.width = SRC_CROP_W;
  off.height = SRC_H;
  const octx = off.getContext("2d", { willReadFrequently: true });
  if (!octx) return null;
  octx.drawImage(image, 0, 0, SRC_CROP_W, SRC_H, 0, 0, SRC_CROP_W, SRC_H);
  const data = octx.getImageData(0, 0, SRC_CROP_W, SRC_H).data;
  const xc: number[] = [];
  for (let y = 0; y < SRC_H; y++) {
    let lo = -1;
    let hi = -1;
    for (let x = 0; x < SRC_CROP_W; x++) {
      if (data[(y * SRC_CROP_W + x) * 4 + 3] > 128) {
        if (lo < 0) lo = x;
        hi = x;
      }
    }
    xc.push(lo < 0 ? -1 : (lo + hi) / 2);
  }
  // Rows with no ink (between the strokes) take the nearest row that has some.
  for (let y = 0; y < SRC_H; y++) {
    if (xc[y] < 0) {
      let k = 1;
      while (y - k >= 0 && xc[y - k] < 0 && y + k < SRC_H && xc[y + k] < 0) k++;
      xc[y] = y - k >= 0 && xc[y - k] >= 0 ? xc[y - k] : y + k < SRC_H && xc[y + k] >= 0 ? xc[y + k] : 0;
    }
  }
  return xc;
};

/** Starts the tail animation on #splash's canvas. Stops by itself once the canvas is removed. */
export const startSplashTail = () => {
  const canvas = document.querySelector<HTMLCanvasElement>("#splash .splash-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const image = new Image();
  image.src = "/brand/shiny-logo.webp";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const start = performance.now();
  let xc: number[] | null = null;
  let scale = 1;

  const size = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    scale = canvas.height / SRC_H;
    canvas.width = Math.max(1, Math.round(SRC_CROP_W * scale));
  };

  const drawRows = (y0: number, y1: number) => {
    const top = Math.max(0, Math.floor(y0));
    const bottom = Math.min(SRC_H - 1, Math.ceil(y1));
    for (let y = top; y <= bottom; y++) {
      const w = Math.round(rightEdge(y + 0.5));
      if (w <= 0) continue;
      ctx.drawImage(image, 0, y, w, 1, 0, y, w, 1);
    }
  };

  const bend = (t: number) => {
    // Angle of joint j at time t, in radians. Each joint lags the one below it.
    const angle = (j: number) =>
      (JOINT_DEG[j] * Math.PI) / 180 * Math.sin((2 * Math.PI * t) / PERIOD_MS - JOINT_LAG[j]);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, SRC_CROP_W, SRC_H);
    if (!xc) return;

    // Piece 0: the fixed lower part, from the first joint to the bottom of the S.
    ctx.save();
    drawRows(JOINT_Y[0] - OVERLAP, SRC_H);
    ctx.restore();

    // Pieces 1..n: each one sits above joint j-1 and is turned about it, after the joints below.
    for (let piece = 1; piece <= JOINT_Y.length; piece++) {
      const top = piece < JOINT_Y.length ? JOINT_Y[piece] : 0;
      const bottom = JOINT_Y[piece - 1];
      ctx.save();
      for (let j = 0; j < piece; j++) {
        const jy = JOINT_Y[j];
        const jx = xc[Math.min(SRC_H - 1, Math.round(jy))];
        ctx.translate(jx, jy);
        ctx.rotate(angle(j));
        ctx.translate(-jx, -jy);
      }
      drawRows(top - OVERLAP, bottom + OVERLAP);
      ctx.restore();
    }
  };

  const frame = (now: number) => {
    if (!canvas.isConnected) return;
    bend(now - start);
    requestAnimationFrame(frame);
  };

  image.onload = () => {
    size();
    xc = centreLine(image);
    if (reduced) {
      bend(0);
      return;
    }
    requestAnimationFrame(frame);
  };
};
