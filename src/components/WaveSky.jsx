import { useEffect, useRef } from "react";
import { enableRipples } from "./ripples";

export function WaveSky({ compact = false }) {
  const ref = useRef(null);
  const ripples = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    let stop;
    const resize = new ResizeObserver(() => {
      stop?.();
      const surface = paint(canvas, compact);
      if (surface && ripples.current) stop = enableRipples(canvas, ripples.current, surface);
    });
    resize.observe(canvas);
    return () => {
      resize.disconnect();
      stop?.();
    };
  }, [compact]);

  return (
    <>
      <canvas ref={ref} className={compact ? "wave-sky wave-sky--banner" : "wave-sky"} aria-hidden="true" />
      {!compact && <canvas ref={ripples} className="wave-ripples" aria-hidden="true" />}
    </>
  );
}

function paint(canvas, compact) {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx || !w || !h) return;
  const scale = Math.min(devicePixelRatio, 2, 2400 / w);
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  ctx.scale(scale, scale);
  // Keep stars and surface glints in the same positions across language changes.
  let seed = 621;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  const stacked = w <= 960;
  const horizon = h * (compact ? .6 : stacked ? .85 : .758);
  const span = Math.min(h, w * .95);
  const center = stacked && !compact ? .5 : .71;

  // A diffuse curtain of light above the model.
  const curtain = ctx.createLinearGradient(0, -span * .21, 0, span * .04);
  curtain.addColorStop(0, "rgba(94,156,254,0)");
  curtain.addColorStop(.72, "rgba(106,220,238,.34)");
  curtain.addColorStop(.9, "rgba(87,247,201,.65)");
  curtain.addColorStop(1, "rgba(87,247,201,0)");
  ctx.fillStyle = curtain;
  for (let x = 0; x < w; x++) {
    const u = x / w;
    const edge = Math.sin(9*u + .6*Math.sin(18*u)) * .04 + Math.cos(24*u) * .014;
    const light = .45 + .27*Math.cos(17*u) + .16*Math.sin(u*54) + .12*random();
    const y = (compact ? .34 : stacked ? .51 : .23)*h + span*edge;
    ctx.setTransform(scale, 0, 0, scale, 0, y*scale);
    ctx.globalAlpha = Math.max(0, light) * (.06 + .4*u);
    ctx.fillRect(x, -span*.21, 1.25, span*.25);
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = "#ddf6ff";
  for (let i = 0; i < w * horizon / 1450; i++) {
    const x = random()*w;
    const y = random()*horizon;
    const r = .35 + Math.pow(random(), 6)*1.7;
    ctx.globalAlpha = (.18 + random()*.6) * (x < .44*w && !stacked ? .47 : .86);
    ctx.beginPath();
    ctx.arc(x, y, r*.6, 0, Math.PI*2);
    ctx.fill();
    if (r > 1.8) {
      ctx.globalAlpha *= .35;
      ctx.fillRect(x-.35, y-4, .7, 8);
      ctx.fillRect(x-3, y-.35, 6, .7);
    }
  }

  // Overlapping phase contours form a low, receding surface. The brighter
  // samples trace a reflection under the brain.
  const palette = ctx.createLinearGradient(0, 0, w, 0);
  palette.addColorStop(0, "#b4a4ff");
  palette.addColorStop(.4, "#91bdfb");
  palette.addColorStop(.67, "#c3dfff");
  palette.addColorStop(1, "#75ece1");
  ctx.fillStyle = ctx.strokeStyle = palette;
  ctx.lineWidth = .55;
  const depth = span * (compact ? .4 : .23);
  const rows = compact ? 56 : 88;
  for (let i = 0; i < rows; i++) {
    const z = i / rows;
    const fade = (1-z)**1.6;
    const phase = z*6;
    ctx.beginPath();
    for (let x = 0; x < w+3; x += 2) {
      const u = x/w;
      const wave = .16*Math.sin(u*10 - phase) + .09*Math.cos(u*17 + phase*.7)
        + .035*Math.sin(u*26 + phase*2);
      const y = horizon + depth*(z*z + wave*(1-z));
      ctx.lineTo(x, y);
      const reflection = Math.exp(-(((u-center)*9)**2));
      const glint = random();
      if (glint > .58) {
        ctx.globalAlpha = fade * (.26 + .6*reflection) * glint**4;
        ctx.fillRect(x, y + (random()-.5)*(3+z*18), .7 + random()*(1+z*4), .8);
      }
    }
    ctx.globalAlpha = fade * (.08 + .11*Math.cos(z*14)**2);
    ctx.stroke();
  }
  ctx.resetTransform();
  ctx.globalAlpha = 1;
  return { horizon, depth, scale };
}
