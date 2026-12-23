const lifetime = 2100;

const controls = "button, a, nav, dialog, select, input, textarea, label, img, video, [contenteditable]";

// The banner and hero sit behind the content, so listen on their container.
// The banner's container spans the whole page. Limit taps to the visible sky.
export function enableRipples(sky, overlay, { horizon, depth, scale }) {
  const host = sky.parentElement;
  const ctx = overlay.getContext("2d");
  if (!ctx) return;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const width = sky.clientWidth;
  let down, frame, moveWater;
  let drops = [];

  function press(event) {
    down = event.isPrimary && event.button === 0 && !event.target.closest(controls)
      ? event : null;
  }

  function release(event) {
    const start = down;
    down = null;
    if (!start || start.pointerId !== event.pointerId || event.button !== 0 || motion.matches ||
      event.target.closest(controls) ||
      Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) > 9) return;

    const bounds = sky.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    if (x < 0 || x >= bounds.width || y < 0 || y >= bounds.height) return;
    const sea = y >= horizon - depth * .32 - 10;
    if (sea && !moveWater) moveWater = cacheSurface(sky, horizon, depth, scale);
    if (drops.length >= 6) drops.shift();
    drops.push({ x, y, sea, start: performance.now(), reach: Math.min(450, width * .54) * (sea ? 1 : .67) });
    if (!frame) {
      overlay.width = sky.width;
      overlay.height = sky.height;
      ctx.scale(scale, scale);
      frame = requestAnimationFrame(draw);
    }
  }

  function draw(now) {
    ctx.clearRect(0, 0, overlay.width / scale, overlay.height / scale);
    if (motion.matches) drops = [];
    drops = drops.filter(drop => now - drop.start < lifetime);
    for (const drop of drops) {
      const t = Math.max(0, now - drop.start) / lifetime;
      drop.radius = 3 + drop.reach * (1 - (1 - t) ** 1.6);
      drop.fade = (1 - t) ** 1.3;
      drawLight(ctx, drop);
    }
    if (moveWater) {
      const waves = drops.filter(drop => drop.sea);
      moveWater(waves);
      if (!waves.length) moveWater = null;
    }
    frame = drops.length ? requestAnimationFrame(draw) : null;
  }

  host.addEventListener("pointerdown", press);
  host.addEventListener("pointerup", release);
  return () => {
    host.removeEventListener("pointerdown", press);
    host.removeEventListener("pointerup", release);
    if (frame) cancelAnimationFrame(frame);
    ctx.clearRect(0, 0, overlay.width / scale, overlay.height / scale);
  };
}

// Cache just the band of water. Displace narrow strips of the original
// contours and reflections together, then restore them exactly at rest.
function cacheSurface(sky, horizon, depth, scale) {
  const ctx = sky.getContext("2d");
  const top = Math.floor((horizon - depth * .36) * scale);
  const band = document.createElement("canvas");
  band.width = sky.width;
  band.height = sky.height - top;
  const snapshot = band.getContext("2d");
  if (!snapshot) return null;
  snapshot.drawImage(sky, 0, -top);
  const strip = (x, w, dy) => ctx.drawImage(band, x, 0, w, band.height, x, top - dy, w, band.height);
  return waves => {
    ctx.clearRect(0, top, band.width, band.height);
    if (!waves.length) {
      ctx.drawImage(band, 0, top);
      return;
    }
    // Clip the lifted strips so they never leave pixels above the band.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, band.width, band.height);
    ctx.clip();
    const stride = Math.max(1, Math.round(scale));
    let start = 0;
    for (let x = 0; x < band.width; x += stride) {
      let lift = 0;
      for (const wave of waves) {
        const d = (Math.abs(x / scale - wave.x) - wave.radius) / 54;
        if (Math.abs(d) < 2.5) lift += Math.cos(4 * d) * Math.exp(-d * d) * wave.fade;
      }
      const dy = Math.min(12, depth * .08) * scale * Math.tanh(lift);
      if (Math.abs(dy) < .1) continue;
      if (x > start) strip(start, x - start, 0);
      strip(x, stride, dy);
      start = x + stride;
    }
    if (start < band.width) strip(start, band.width - start, 0);
    ctx.restore();
  };
}

function drawLight(ctx, { x, y, radius, reach, fade, sea }) {
  ctx.save();
  ctx.translate(x, y);
  const aspect = sea ? .21 : 1;
  const core = Math.min(70, radius + 12);
  ctx.save();
  if (sea) ctx.scale(1, .4);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, core);
  glow.addColorStop(0, "white");
  glow.addColorStop(.13, "#d5f6ff99");
  glow.addColorStop(1, "#82caff00");
  ctx.globalAlpha = fade * Math.exp(-radius / 55);
  ctx.fillStyle = glow;
  ctx.fillRect(-core, -core, 2 * core, 2 * core);
  ctx.restore();

  // A bright crest followed by softer echoes, foreshortened on the water.
  for (let i = 0; i < 3; i++) {
    const r = radius - i * Math.min(36, reach * .15);
    if (r <= 0) break;
    const alpha = fade * (.6 ** i) * Math.min(1, r / 14);
    const blur = Math.min(sea ? 38 : 21, r);
    ctx.save();
    ctx.scale(1, aspect);
    const halo = ctx.createRadialGradient(0, 0, r - blur, 0, 0, r + blur);
    halo.addColorStop(0, "#9addff00");
    halo.addColorStop(.37, "#9addff40");
    halo.addColorStop(.5, "#efffff99");
    halo.addColorStop(.58, "#b1dbff26");
    halo.addColorStop(1, "#9addff00");
    ctx.fillStyle = halo;
    ctx.globalAlpha = alpha;
    const edge = r + blur;
    ctx.fillRect(-edge, -edge, edge * 2, edge * 2);
    ctx.restore();

    // Keep samples at fixed angles so the glints drift with their wave.
    ctx.beginPath();
    ctx.fillStyle = "white";
    const height = Math.min(1, r / 100) * (sea ? .75 : .28);
    for (let j = 0; j < 300; j++) {
      const a = Math.PI * 2 * j / 300;
      const offset = Math.sin(9 * a - r / 29) + .55 * Math.cos(17 * a + r / 16);
      const px = r * Math.cos(a);
      const py = r * aspect * Math.sin(a) + offset * height;
      ctx.lineTo(px, py);
      const glint = Math.sin(83 * a + 5 * i) * Math.sin(37 * a - r / 21);
      if (glint > .15) {
        ctx.globalAlpha = alpha * glint;
        const scatter = Math.sin(j * 43) * Math.cos(j * 3.7 + i);
        ctx.fillRect(px, py + (sea ? 9 : 14) * scatter, sea ? 6 * glint : 1.6, 1.2);
      }
    }
    ctx.closePath();
    ctx.strokeStyle = "#f8fdff";
    ctx.globalAlpha = alpha * .85;
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
  ctx.restore();
}
