(() => {
  const cfg = window.WINTER_BG_CONFIG || {};
  if (cfg.animate === false) return;

  // 1. Inject styles once
  if (!document.getElementById('claude-winter-snowman-css')) {
    const style = document.createElement('style');
    style.id = 'claude-winter-snowman-css';
    style.textContent = `
@import url('https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&display=swap');

#winter {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100vh;
  height: 100dvh;
  z-index: 1;
  pointer-events: none;
}

#winter-ground {
  position: fixed;
  left: 0;
  right: 0;
  bottom: env(safe-area-inset-bottom, 0px);
  width: 100%;
  height: 180px;
  z-index: 45;
  pointer-events: none;
}

@media (min-width: 993px) {
  body:not(.sidebar-collapsed) #winter-ground {
    left: var(--sidebar-width, 260px);
    width: calc(100% - var(--sidebar-width, 260px));
  }
}

#ny-sky,
#ny-greeting {
  position: fixed;
  pointer-events: none;
  z-index: 48;
}

#ny-sky {
  inset: 0;
  width: 100%;
  height: 100%;
}

#ny-greeting {
  top: 18%;
  left: 16px;
  right: 16px;
  text-align: center;
  font: 700 clamp(38px, 8vw, 86px)/1.18 'Caveat', cursive;
  color: #fffdf5;
  text-shadow:
    0 2px 18px rgba(15, 23, 42, 0.78),
    0 0 28px rgba(245, 158, 11, 0.45);
  animation: ny-write 6s ease-in-out 9s both;
}

html[data-theme="dark"] #ny-greeting {
  color: #fef9c3;
  text-shadow:
    0 2px 20px rgba(0, 0, 0, 0.85),
    0 0 32px rgba(251, 191, 36, 0.55);
}

@media (min-width: 993px) {
  body:not(.sidebar-collapsed) #ny-greeting {
    left: var(--sidebar-width, 260px);
  }
}

#ny-badge {
  position: fixed;
  right: 16px;
  bottom: calc(24px + env(safe-area-inset-bottom, 0px));
  z-index: 50;
  pointer-events: none;
  font: 700 20px 'Caveat', cursive;
  color: #1e3a5f;
  text-shadow: 0 1px 10px rgba(255, 255, 255, 0.92);
}

html[data-theme="dark"] #ny-badge {
  color: #fef3c7;
  text-shadow: 0 1px 12px rgba(0, 0, 0, 0.75);
}

#ny-badge.later {
  animation: ny-appear 0.8s 15s both;
}

@keyframes ny-write {
  0% { clip-path: inset(0 100% 0 0); opacity: 1; }
  36% { clip-path: inset(0 0 0 0); }
  84% { opacity: 1; }
  100% { clip-path: inset(0 0 0 0); opacity: 0; }
}

@keyframes ny-appear {
  from { opacity: 0; }
  to { opacity: 1; }
}

@media print {
  #winter,
  #winter-ground,
  #ny-sky,
  #ny-greeting,
  #ny-badge {
    display: none !important;
  }
}
`;
    document.head.appendChild(style);
  }

  // 2. Winter snowfall + 15s corner frost (3s reverse retraction) + interactive bottom snow drift
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const canvas = document.createElement('canvas');
  canvas.id = 'winter';
  canvas.setAttribute('aria-hidden', 'true');

  const dashboardRoot = document.querySelector('.dashboard-premium');
  const dashboardHero = dashboardRoot ? dashboardRoot.querySelector('.dashboard-hero') : null;
  if (dashboardRoot && dashboardHero && dashboardHero.parentNode === dashboardRoot) {
    dashboardHero.insertAdjacentElement('afterend', canvas);
  } else if (dashboardRoot) {
    dashboardRoot.prepend(canvas);
  } else {
    document.body.prepend(canvas);
  }

  const ctx = canvas.getContext('2d');
  const frost = document.createElement('canvas');
  const fctx = frost.getContext('2d');

  const ground = document.createElement('canvas');
  ground.id = 'winter-ground';
  ground.setAttribute('aria-hidden', 'true');
  document.body.appendChild(ground);
  const gctx = ground.getContext('2d');

  let W = 0, H = 0, GW = 0, GH = 0;
  let flakes = [], segs = [], drawn = 0;
  let t = 0, last = 0, lastW = 0;

  const STEP = 4;
  let drift = [];
  let snowballs = [];
  let puffs = [];
  let drag = null;
  let pointerX = -9999;
  let pointerY = -9999;

  const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark';
  const getColor = () => (isDark() ? '235,245,255' : '100,135,168');
  let lastColor = getColor();

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ramp = (a, b) => {
    const x = clamp((t - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };

  function arm(x, y, angle, len, start, dur, depth) {
    const steps = 10;
    for (let i = 0; i < steps; i++) {
      angle += rand(-0.14, 0.14);
      const nx = x + Math.cos(angle) * len / steps;
      const ny = y + Math.sin(angle) * len / steps;
      const at = start + dur * i / steps;
      segs.push({ x, y, nx, ny, at, w: 0.35 + depth * 0.35 });
      if (depth && i % 2) {
        const side = i % 4 === 1 ? 1 : -1;
        arm(nx, ny, angle + side * 1.05, len * rand(0.2, 0.4), at, dur * 0.4, depth - 1);
      }
      x = nx;
      y = ny;
    }
  }

  function redrawFrost(color, count) {
    fctx.clearRect(0, 0, W, H);
    for (let i = 0; i < count; i++) {
      const s = segs[i];
      fctx.strokeStyle = `rgba(${color},0.55)`;
      fctx.lineWidth = s.w;
      fctx.beginPath();
      fctx.moveTo(s.x, s.y);
      fctx.lineTo(s.nx, s.ny);
      fctx.stroke();
    }
  }

  function initDrift() {
    const count = Math.max(2, Math.ceil(GW / STEP) + 1);
    const minBase = GW < 700 ? 13 : 11;
    drift = new Array(count);
    for (let i = 0; i < count; i++) {
      const u = i / count;
      drift[i] = minBase + 4 * Math.sin(u * 12) + 2.5 * Math.cos(u * 23);
    }
  }

  function driftAt(x) {
    if (!drift.length) return 11;
    const idx = clamp(Math.round(x / STEP), 0, drift.length - 1);
    return drift[idx];
  }

  function addSnowAt(x, amount) {
    if (!drift.length) return;
    const center = clamp(Math.round(x / STEP), 0, drift.length - 1);
    for (let dx = -3; dx <= 3; dx++) {
      const idx = center + dx;
      if (idx >= 0 && idx < drift.length) {
        const w = 1 - Math.abs(dx) / 4;
        drift[idx] = Math.min(46, drift[idx] + amount * w);
      }
    }
  }

  function scoopSnowAt(x, radiusPx) {
    if (!drift.length) return 0;
    const center = clamp(Math.round(x / STEP), 0, drift.length - 1);
    const span = Math.max(2, Math.round(radiusPx / STEP));
    let scooped = 0;
    for (let dx = -span; dx <= span; dx++) {
      const idx = center + dx;
      if (idx >= 0 && idx < drift.length && drift[idx] > 2) {
        const available = drift[idx] - 2;
        const take = Math.min(available, 1.4 * (1 - Math.abs(dx) / (span + 1)));
        drift[idx] -= take;
        scooped += take;
      }
    }
    return scooped;
  }

  function emitPuffs(x, y, count) {
    for (let i = 0; i < count; i++) {
      const a = rand(-Math.PI, 0);
      const v = rand(30, 110);
      puffs.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 18,
        r: rand(1.5, 3.4),
        life: rand(0.35, 0.75)
      });
    }
  }

  function build() {
    const phone = innerWidth < 700;
    const dpr = Math.min(devicePixelRatio || 1, phone ? 1.5 : 2);
    W = lastW = innerWidth;
    H = canvas.clientHeight || innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    frost.width = W * dpr;
    frost.height = H * dpr;
    fctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const gRect = ground.getBoundingClientRect();
    GW = Math.max(1, gRect.width || W);
    GH = Math.max(1, gRect.height || 180);
    ground.width = GW * dpr;
    ground.height = GH * dpr;
    gctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (!drift.length || Math.abs(drift.length * STEP - GW) > 24) {
      initDrift();
    }

    flakes = Array.from({ length: phone ? 65 : 140 }, () => ({
      x: rand(0, W),
      y: rand(0, H),
      z: Math.random(),
      phase: rand(0, 6.28)
    }));

    segs = [];
    drawn = 0;
    const arms = phone ? 4 : 6;
    const reach = Math.min(W, H) * 0.32;
    [[0, 0, 0], [W, 0, 1.57], [W, H, 3.14], [0, H, 4.71]].forEach(([x, y, base]) => {
      for (let i = 0; i < arms; i++) {
        arm(x, y, base + (i + 0.5) * 1.57 / arms, reach * rand(0.5, 1), rand(1.0, 2.4), rand(3.2, 5.0), 2);
      }
    });
    segs.sort((a, b) => a.at - b.at);
  }

  function drawBall(x, y, r, dark) {
    const grad = gctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.15, x, y, r);
    if (dark) {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.75, '#e2e8f0');
      grad.addColorStop(1, '#cbd5e1');
    } else {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.75, '#e5eff8');
      grad.addColorStop(1, '#c3d6e8');
    }
    gctx.fillStyle = grad;
    gctx.beginPath();
    gctx.arc(x, y, r, 0, 6.29);
    gctx.fill();
    gctx.strokeStyle = dark ? 'rgba(255,255,255,0.45)' : 'rgba(92,126,162,0.5)';
    gctx.lineWidth = 1;
    gctx.stroke();
  }

  function drawSnowmanFace(b, x, y, headR) {
    const gRect = ground.getBoundingClientRect();
    let targetLx = Math.sin(t * 1.1 + b.phase) * 0.45;
    let targetLy = Math.sin(t * 0.75 + b.phase) * 0.35;

    if (pointerX > -9000) {
      const dx = (pointerX - gRect.left) - x;
      const dy = (pointerY - gRect.top) - y;
      targetLx = clamp(dx / 160, -1, 1);
      targetLy = clamp(dy / 160, -1, 1);
    }

    b.lookX += (targetLx - b.lookX) * 0.18;
    b.lookY += (targetLy - b.lookY) * 0.18;

    const shiftX = b.lookX * headR * 0.24;
    const shiftY = b.lookY * headR * 0.32;

    const eyeY = y - headR * 0.16 + shiftY;
    const eyeSpan = headR * 0.32;
    gctx.fillStyle = '#0f172a';
    gctx.beginPath();
    gctx.arc(x + shiftX - eyeSpan, eyeY, Math.max(1.3, headR * 0.12), 0, 6.29);
    gctx.arc(x + shiftX + eyeSpan, eyeY, Math.max(1.3, headR * 0.12), 0, 6.29);
    gctx.fill();

    const noseDir = b.lookX >= -0.05 ? 1 : -1;
    const noseBaseX = x + shiftX;
    const noseBaseY = y + headR * 0.06 + shiftY;
    const noseTipY = noseBaseY + headR * 0.04 + b.lookY * headR * 0.28;
    gctx.fillStyle = '#f97316';
    gctx.beginPath();
    gctx.moveTo(noseBaseX, noseBaseY - headR * 0.09);
    gctx.lineTo(noseBaseX + noseDir * headR * 0.56, noseTipY);
    gctx.lineTo(noseBaseX, noseBaseY + headR * 0.13);
    gctx.closePath();
    gctx.fill();
  }

  function renderGround(dt) {
    const dark = isDark();
    gctx.clearRect(0, 0, GW, GH);

    for (let i = snowballs.length - 1; i >= 0; i--) {
      const b = snowballs[i];
      const floorY = GH - driftAt(b.x) - b.r * 0.78;

      if (!drag || drag.ball !== b) {
        if (Math.abs(b.vx) > 2) {
          b.x += b.vx * dt;
          b.vx *= Math.pow(0.12, dt);
          if (!b.head && !b.torso && b.y >= floorY - 8 && b.r < 56) {
            const scooped = scoopSnowAt(b.x, Math.max(8, b.r * 0.85));
            if (scooped > 0) {
              b.r = Math.min(56, Math.sqrt(b.r * b.r + scooped * 5.2));
            }
          }
          if (b.x < -b.r * 2.5 || b.x > GW + b.r * 2.5) {
            snowballs.splice(i, 1);
            continue;
          }
        } else {
          b.vx = 0;
        }

        if (b.y < floorY) {
          b.vy += 880 * dt;
          b.y += b.vy * dt;
          if (b.y >= floorY) {
            b.y = floorY;
            if (Math.abs(b.vy) > 90) {
              emitPuffs(b.x, GH - driftAt(b.x), 4);
            }
            b.vy = 0;
          }
        } else {
          b.y = floorY;
          b.vy = 0;
        }
      }
    }

    for (let i = 1; i < drift.length - 1; i++) {
      drift[i] = drift[i] * 0.96 + (drift[i - 1] + drift[i + 1]) * 0.02;
    }

    gctx.beginPath();
    gctx.moveTo(0, GH);
    for (let i = 0; i < drift.length; i++) {
      const x = Math.min(GW, i * STEP);
      const y = GH - drift[i];
      gctx.lineTo(x, y);
    }
    gctx.lineTo(GW, GH);
    gctx.closePath();

    const driftGrad = gctx.createLinearGradient(0, GH - 40, 0, GH);
    if (dark) {
      driftGrad.addColorStop(0, '#f8fafc');
      driftGrad.addColorStop(1, '#dbe6f2');
    } else {
      driftGrad.addColorStop(0, '#ffffff');
      driftGrad.addColorStop(1, '#d6e6f5');
    }
    gctx.fillStyle = driftGrad;
    gctx.fill();

    gctx.beginPath();
    for (let i = 0; i < drift.length; i++) {
      const x = Math.min(GW, i * STEP);
      const y = GH - drift[i];
      if (i === 0) gctx.moveTo(x, y);
      else gctx.lineTo(x, y);
    }
    gctx.strokeStyle = dark ? 'rgba(255,255,255,0.72)' : 'rgba(92,126,162,0.62)';
    gctx.lineWidth = 1.6;
    gctx.stroke();

    for (const b of snowballs) {
      const isSnowman = Boolean(b.head || b.torso);
      const sway = isSnowman && (!drag || drag.ball !== b) ? Math.sin(t * 2.2 + b.phase) * 0.8 : 0;
      const bx = b.x;
      const by = b.y;

      drawBall(bx, by, b.r, dark);
      if (b.torso) {
        const torsoY = by - b.r * 0.8 - b.torso.r * 0.75;
        drawBall(bx + sway * 0.4, torsoY, b.torso.r, dark);
        if (b.head) {
          const headY = torsoY - b.torso.r * 0.78 - b.head.r * 0.75;
          drawBall(bx + sway, headY, b.head.r, dark);
          drawSnowmanFace(b, bx + sway, headY, b.head.r);
        }
      } else if (b.head) {
        const headY = by - b.r * 0.8 - b.head.r * 0.75;
        drawBall(bx + sway, headY, b.head.r, dark);
        drawSnowmanFace(b, bx + sway, headY, b.head.r);
      }
    }

    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.vy += 240 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        puffs.splice(i, 1);
        continue;
      }
      gctx.fillStyle = dark
        ? `rgba(255,255,255,${clamp(p.life * 1.4, 0, 1)})`
        : `rgba(100,135,168,${clamp(p.life * 1.4, 0, 1)})`;
      gctx.beginPath();
      gctx.arc(p.x, p.y, p.r, 0, 6.29);
      gctx.fill();
    }
  }

  function paint(dt) {
    const color = getColor();
    if (color !== lastColor) {
      lastColor = color;
      redrawFrost(color, drawn);
    }

    if (t <= 15) {
      while (drawn < segs.length && segs[drawn].at <= t) {
        const s = segs[drawn++];
        fctx.strokeStyle = `rgba(${color},0.55)`;
        fctx.lineWidth = s.w;
        fctx.beginPath();
        fctx.moveTo(s.x, s.y);
        fctx.lineTo(s.nx, s.ny);
        fctx.stroke();
      }
    } else if (t <= 18 && drawn > 0) {
      const revProgress = clamp((t - 15) / 3, 0, 1);
      const targetDrawn = Math.max(0, Math.round(segs.length * (1 - revProgress)));
      if (targetDrawn < drawn) {
        drawn = targetDrawn;
        redrawFrost(color, drawn);
      }
    } else if (t > 18 && drawn > 0) {
      drawn = 0;
      fctx.clearRect(0, 0, W, H);
    }

    ctx.clearRect(0, 0, W, H);
    if (drawn > 0) {
      ctx.drawImage(frost, 0, 0, W, H);
    }

    if (!still) {
      const gust = ramp(7, 8.2) * (1 - ramp(8.8, 10.5));
      const pace = 1 - 0.45 * ramp(13, 15);
      const wind = 6 + 8 * Math.sin(t * 0.23) * Math.sin(t * 0.61) + 120 * gust;
      const gRect = ground.getBoundingClientRect();

      for (const f of flakes) {
        f.y += (14 + f.z * 40) * pace * dt;
        f.x += (wind * (0.3 + f.z) + Math.sin(t * 0.9 + f.phase) * 9) * dt;
        if (f.y > H + 4) {
          if (f.x >= gRect.left && f.x <= gRect.right) {
            addSnowAt(f.x - gRect.left, 0.38 + f.z * 0.42);
          }
          f.y = -4;
          f.x = rand(0, W);
        }
        if (f.x > W + 4) f.x = -4;
        if (f.x < -4) f.x = W + 4;
        ctx.fillStyle = `rgba(${color},${0.3 + f.z * 0.55})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, 0.7 + f.z * f.z * 2.3, 0, 6.29);
        ctx.fill();
      }
    }

    renderGround(dt);
  }

  function toGroundCoords(e) {
    const rect = ground.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top, rect };
  }

  function findHitBall(gx, gy) {
    for (let i = snowballs.length - 1; i >= 0; i--) {
      const b = snowballs[i];
      const topR = b.head ? b.head.r : b.r;
      const totalH = b.r * 1.6 + (b.torso ? b.torso.r * 1.5 : 0) + (b.head ? b.head.r * 1.5 : 0);
      if (
        Math.abs(gx - b.x) <= Math.max(b.r, topR) + 14 &&
        gy >= b.y - totalH - 12 &&
        gy <= b.y + b.r + 12
      ) {
        return b;
      }
    }
    return null;
  }

  function tryStackOntoTarget(b) {
    if (b.head || b.torso) return false;
    for (const target of snowballs) {
      if (target === b || target.head) continue;
      const distX = Math.abs(b.x - target.x);
      const stackY = target.y - target.r - (target.torso ? target.torso.r * 1.5 : 0);
      if (distX <= target.r + b.r * 0.85 && b.y <= target.y + 8 && b.y >= stackY - 40) {
        if (!target.torso && b.r <= target.r * 1.08) {
          if (target.r >= 15) {
            target.head = { r: clamp(b.r, 7, target.r * 0.72) };
          } else {
            target.torso = { r: clamp(b.r, 9, target.r * 0.85) };
          }
          emitPuffs(target.x, target.y - target.r * 1.4, 8);
          snowballs = snowballs.filter((item) => item !== b);
          return true;
        }
        if (target.torso && !target.head && b.r <= target.torso.r * 1.08) {
          target.head = { r: clamp(b.r, 6, target.torso.r * 0.78) };
          emitPuffs(target.x, target.y - target.r * 2.1, 8);
          snowballs = snowballs.filter((item) => item !== b);
          return true;
        }
      }
    }
    return false;
  }

  window.addEventListener('pointerdown', (e) => {
    pointerX = e.clientX;
    pointerY = e.clientY;

    const { x, y, rect } = toGroundCoords(e);
    if (x < 0 || x > rect.width || y < 0 || y > rect.height) return;

    const hit = findHitBall(x, y);
    if (hit) {
      drag = {
        ball: hit,
        offsetX: hit.x - x,
        offsetY: hit.y - y,
        lastX: x,
        lastY: y,
        moved: 0,
        vx: 0,
        vy: 0
      };
      hit.vx = 0;
      hit.vy = 0;
      return;
    }

    const d = driftAt(x);
    if (y >= GH - d - 18) {
      drag = {
        ball: null,
        pendingSnow: true,
        offsetX: 0,
        offsetY: 0,
        lastX: x,
        lastY: y,
        moved: 0,
        vx: 0,
        vy: 0
      };
    }
  });

  window.addEventListener('pointermove', (e) => {
    pointerX = e.clientX;
    pointerY = e.clientY;
    if (!drag) return;

    const { x, y } = toGroundCoords(e);
    const dx = x - drag.lastX;
    const dy = y - drag.lastY;
    drag.moved += Math.hypot(dx, dy);
    drag.vx = dx * 28;
    drag.vy = dy * 22;
    drag.lastX = x;
    drag.lastY = y;

    if (!drag.ball && drag.pendingSnow) {
      if (drag.moved < 3) return;
      const d = driftAt(x);
      const startScoop = scoopSnowAt(x, 6);
      if (startScoop <= 0) return;
      const newBall = {
        x,
        y: GH - d - 1.5,
        vx: 0,
        vy: 0,
        r: 1.5,
        torso: null,
        head: null,
        lookX: 0,
        lookY: 0,
        phase: rand(0, 6.28)
      };
      snowballs.push(newBall);
      if (snowballs.length > 10) snowballs.shift();
      drag.ball = newBall;
      drag.pendingSnow = false;
      emitPuffs(x, GH - d, 3);
      return;
    }

    const b = drag.ball;
    const floorY = GH - driftAt(b.x) - b.r * 0.78;
    b.x = clamp(x + drag.offsetX, -20, GW + 20);
    b.y = clamp(y + drag.offsetY, 12, floorY);

    if (!b.head && !b.torso && Math.abs(dx) > 0.2 && b.y >= floorY - 24 && b.r < 56) {
      const scooped = scoopSnowAt(b.x, Math.max(8, b.r * 0.85));
      if (scooped > 0) {
        b.r = Math.min(56, Math.sqrt(b.r * b.r + scooped * 5.2));
        if (Math.abs(dx) > 1.5) {
          emitPuffs(b.x, GH - driftAt(b.x), 1);
        }
      }
    }
  });

  window.addEventListener('touchmove', (e) => {
    if (drag) {
      e.preventDefault();
    }
  }, { passive: false });

  function releaseDrag() {
    if (!drag) return;
    if (!drag.ball) {
      drag = null;
      return;
    }
    const b = drag.ball;

    if (drag.moved < 5 && (b.head || b.torso)) {
      emitPuffs(b.x, b.y - b.r * 0.5, 20);
      addSnowAt(b.x, 4);
      snowballs = snowballs.filter((item) => item !== b);
      drag = null;
      return;
    }

    if (tryStackOntoTarget(b)) {
      drag = null;
      return;
    }

    b.vx = clamp(drag.vx, -280, 280);
    b.vy = clamp(drag.vy, -240, 200);
    drag = null;
  }

  window.addEventListener('pointerup', releaseDrag);
  window.addEventListener('pointercancel', releaseDrag);

  function loop(ms) {
    const dt = last ? Math.min((ms - last) / 1000, 0.05) : 0;
    last = ms;
    t += dt;
    paint(dt);
    requestAnimationFrame(loop);
  }

  build();
  addEventListener('resize', () => {
    if (innerWidth !== lastW) {
      build();
      paint(0);
    }
  });
  addEventListener('orientationchange', () => setTimeout(() => { build(); paint(0); }, 150));

  if (still) {
    paint(0);
  } else {
    requestAnimationFrame(loop);
  }

  // 3. Happy New Year 2027 writing + 15s fireworks (Jan 1 - Jan 15, 2027 or preview)
  const params = new URLSearchParams(location.search);
  const preview = Boolean(
    cfg.preview ||
    window.WINTER_PREVIEW ||
    params.get('winter') === '1' ||
    params.get('newyear') === '1'
  );

  let showNewYear = typeof cfg.showNewYear === 'boolean' ? cfg.showNewYear : false;
  if (typeof cfg.showNewYear !== 'boolean') {
    const now = typeof window.getServerTime === 'function' ? window.getServerTime() : new Date();
    showNewYear = now.getFullYear() === 2027 && now.getMonth() === 0 && now.getDate() >= 1 && now.getDate() <= 15;
  }
  if (!preview && !showNewYear) return;

  const label = cfg.newYearText || 'Happy New Year 2027';
  const add = (tag, id, text) => {
    const el = document.createElement(tag);
    el.id = id;
    if (text) el.textContent = text;
    document.body.append(el);
    return el;
  };
  const badge = add('div', 'ny-badge', label);
  if (still) return;

  badge.classList.add('later');
  const greeting = add('div', 'ny-greeting', label);
  const sky = add('canvas', 'ny-sky');
  sky.setAttribute('aria-hidden', 'true');
  const sctx = sky.getContext('2d');
  const SW = innerWidth;
  const SH = innerHeight;
  const phone = SW < 700;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  sky.width = SW * dpr;
  sky.height = SH * dpr;
  sctx.scale(dpr, dpr);

  const bursts = [[10, 0.25, 0.22], [11, 0.75, 0.16], [12, 0.52, 0.3]];
  let sparks = [];
  let nt = 0;
  let nlast = 0;

  function burst(x, y) {
    const n = phone ? 28 : 46;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283;
      const v = Math.sqrt(Math.random()) * (phone ? 110 : 170);
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1 + Math.random() * 0.7 });
    }
  }

  function nyLoop(ms) {
    const dt = nlast ? Math.min((ms - nlast) / 1000, 0.05) : 0;
    nlast = ms;
    nt += dt;

    sctx.globalCompositeOperation = 'destination-out';
    sctx.fillStyle = 'rgba(0,0,0,0.18)';
    sctx.fillRect(0, 0, SW, SH);
    sctx.globalCompositeOperation = 'source-over';

    while (bursts.length && nt >= bursts[0][0]) {
      const [, x, y] = bursts.shift();
      burst(SW * x, SH * y);
    }
    const darkTheme = isDark();
    for (const s of sparks) {
      const px = s.x;
      const py = s.y;
      s.vx *= Math.pow(0.3, dt);
      s.vy = s.vy * Math.pow(0.3, dt) + 60 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      const alpha = Math.max(0, Math.min(1, s.life));
      sctx.strokeStyle = darkTheme
        ? `rgba(253,224,71,${alpha})`
        : `rgba(245,158,11,${alpha})`;
      sctx.lineWidth = 1.6;
      sctx.beginPath();
      sctx.moveTo(px, py);
      sctx.lineTo(s.x, s.y);
      sctx.stroke();
    }
    sparks = sparks.filter(s => s.life > 0);

    if (nt < 15.0) return requestAnimationFrame(nyLoop);
    sky.remove();
    greeting.remove();
  }
  requestAnimationFrame(nyLoop);
})();
