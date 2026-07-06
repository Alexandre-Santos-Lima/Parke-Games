"use client";

import { useEffect, useRef } from "react";

/**
 * Interactive water surface behind everything.
 * A height-field ripple simulation (two buffers + damping) runs on a small
 * offscreen grid and is rendered as a soft-light specular overlay that gets
 * blurred by the glass cards' backdrop-filter — so it reads like the whole
 * background is water moving under the mouse.
 */
export function WaterBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduce) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Offscreen grid (low-res — the aurora behind is smooth, so it upscales well)
    const SCALE = 0.16;
    const DAMPING = 0.965;
    const buf = document.createElement("canvas");
    const bctx = buf.getContext("2d");
    if (!bctx) return;

    let cols = 0;
    let rows = 0;
    let cur = new Float32Array(0);
    let prev = new Float32Array(0);
    let image: ImageData | null = null;

    let dispW = 0;
    let dispH = 0;

    function resize() {
      dispW = Math.max(1, window.innerWidth);
      dispH = Math.max(1, window.innerHeight);
      canvas!.width = dispW;
      canvas!.height = dispH;

      cols = Math.max(4, Math.round(dispW * SCALE));
      rows = Math.max(4, Math.round(dispH * SCALE));
      buf.width = cols;
      buf.height = rows;
      cur = new Float32Array(cols * rows);
      prev = new Float32Array(cols * rows);
      image = bctx!.createImageData(cols, rows);
    }

    // Drop energy into the field (rounded splash)
    function disturb(px: number, py: number, amp: number) {
      const gx = Math.round((px / dispW) * (cols - 1));
      const gy = Math.round((py / dispH) * (rows - 1));
      const r = 2;
      for (let y = -r; y <= r; y++) {
        for (let x = -r; x <= r; x++) {
          const cx = gx + x;
          const cy = gy + y;
          if (cx < 1 || cy < 1 || cx >= cols - 1 || cy >= rows - 1) continue;
          const d = 1 - Math.min(1, Math.hypot(x, y) / (r + 1));
          cur[cy * cols + cx] += amp * d;
        }
      }
    }

    let lastX = -1;
    let lastY = -1;
    function onPointer(e: PointerEvent) {
      const x = e.clientX;
      const y = e.clientY;
      if (lastX >= 0) {
        // interpolate along the movement so fast moves leave a trail
        const steps = Math.min(
          8,
          Math.max(1, Math.round(Math.hypot(x - lastX, y - lastY) / 14)),
        );
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          disturb(lastX + (x - lastX) * t, lastY + (y - lastY) * t, 90);
        }
      } else {
        disturb(x, y, 90);
      }
      lastX = x;
      lastY = y;
    }
    function onDown(e: PointerEvent) {
      disturb(e.clientX, e.clientY, 320);
    }

    resize();

    let frame = 0;
    let raf = 0;
    function tick() {
      frame++;

      // faint ambient life so idle water still breathes
      if (frame % 22 === 0) {
        disturb(
          Math.random() * dispW,
          Math.random() * dispH,
          6 + Math.random() * 8,
        );
      }

      // simulation step: write next heights into prev, then swap
      for (let y = 1; y < rows - 1; y++) {
        const row = y * cols;
        for (let x = 1; x < cols - 1; x++) {
          const i = row + x;
          const v =
            (cur[i - 1] + cur[i + 1] + cur[i - cols] + cur[i + cols]) * 0.5 -
            prev[i];
          prev[i] = v * DAMPING;
        }
      }
      const tmp = cur;
      cur = prev;
      prev = tmp;

      // render specular overlay from the slope of the height field
      const data = image!.data;
      const STRENGTH = 0.32;
      for (let y = 0; y < rows; y++) {
        const row = y * cols;
        for (let x = 0; x < cols; x++) {
          const i = row + x;
          const p = i * 4;
          if (x === 0 || y === 0 || x === cols - 1 || y === rows - 1) {
            data[p] = 128;
            data[p + 1] = 128;
            data[p + 2] = 128;
            data[p + 3] = 255;
            continue;
          }
          const xo = cur[i - 1] - cur[i + 1];
          const yo = cur[i - cols] - cur[i + cols];
          // directional light (top-left) → specular shading
          let s = (xo * 0.6 + yo * 0.8) * STRENGTH;
          if (s > 120) s = 120;
          else if (s < -120) s = -120;
          data[p] = 128 + s * 0.85; // r
          data[p + 1] = 128 + s * 1.0; // g
          data[p + 2] = 128 + s * 1.35; // b (highlights skew cyan → water)
          data[p + 3] = 255;
        }
      }
      bctx!.putImageData(image!, 0, 0);

      ctx!.clearRect(0, 0, dispW, dispH);
      ctx!.imageSmoothingEnabled = true;
      ctx!.drawImage(buf, 0, 0, dispW, dispH);

      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);

    let resizeTimer = 0;
    function onResize() {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(resize, 150);
    }

    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full"
      style={{ mixBlendMode: "soft-light", opacity: 0.9 }}
    />
  );
}
