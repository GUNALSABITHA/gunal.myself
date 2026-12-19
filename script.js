// One small animation per project. Each factory returns draw(ctx, w, h, t, dt).
// Static frames are drawn instead when the visitor prefers reduced motion.
(() => {
    const C = {};
  const readColors = () => { const cs = getComputedStyle(document.documentElement); const g = n => cs.getPropertyValue(n).trim();
    Object.assign(C, { ink: g('--ink'), signal: g('--signal'), drop: g('--drop'), ok: g('--ok'), line: g('--line'), muted: g('--muted'), paper: g('--paper'), card: g('--card') }); };
  readColors();
  addEventListener('themechange', readColors);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const prog = (t, a, d) => clamp((t - a) / d);
  const ease = x => 1 - Math.pow(1 - x, 3);
  const font = (ctx, s = 13, wgt = 500) => { ctx.font = `${wgt} ${s}px "IBM Plex Sans", sans-serif`; };
  // Fade everything out in the last 0.7s of a loop so restarts are not abrupt.
  const loopAlpha = (t, T) => clamp((T - t) / 0.7);

  /* Innisai: a song gets replies and upvotes */
  function thread() {
    const T = 10;
    const rows = [
      { at: 0.2, indent: 0, bar: 0.55, votes: 0, root: true },
      { at: 1.6, indent: 28, bar: 0.7, votes: 6, parent: 0 },
      { at: 3.2, indent: 28, bar: 0.45, votes: 3, parent: 0 },
      { at: 5.0, indent: 56, bar: 0.6, votes: 2, parent: 2 },
    ];
    return (ctx, w, h, t0) => {
      const t = t0 % T;
      ctx.globalAlpha = loopAlpha(t, T);
      const rh = 28, gap = 12, top = 14, x0 = 16;
      rows.forEach((r, i) => {
        const p = ease(prog(t, r.at, 0.5));
        if (!p) return;
        const y = top + i * (rh + gap);
        const bw = Math.min(w - x0 - r.indent - 90, 380);
        ctx.globalAlpha = p * loopAlpha(t, T);
        if (!r.root) { // connector from parent
          const py = top + r.parent * (rh + gap) + rh;
          const cx = x0 + rows[r.parent].indent + 14;
          ctx.strokeStyle = C.line; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(cx, py); ctx.lineTo(cx, y + rh / 2); ctx.lineTo(x0 + r.indent, y + rh / 2); ctx.stroke();
        }
        ctx.fillStyle = r.root ? C.ink : C.card;
        ctx.strokeStyle = r.root ? C.ink : C.line; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.roundRect(x0 + r.indent, y, bw, rh, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = r.root ? C.paper : C.line;
        ctx.beginPath(); ctx.roundRect(x0 + r.indent + 12, y + rh / 2 - 3, (bw - 24) * r.bar, 6, 3); ctx.fill();
        if (r.root) { font(ctx); ctx.fillStyle = C.signal; ctx.fillText('New song', x0 + bw + 12, y + 19); }
        else {
          const n = Math.round(r.votes * ease(prog(t, r.at + 0.8, 3)));
          font(ctx); ctx.fillStyle = n ? C.signal : C.muted;
          ctx.fillText('▲ ' + n, x0 + r.indent + bw + 12, y + 19);
        }
      });
      ctx.globalAlpha = 1;
    };
  }

  /* Data ingestion pipeline: records flow in, bad ones get dropped */
  function pipeline() {
    const LANES = 4, VAL = 0.5, STORE = 0.8;
    let parts = [], seeded = false;
    const lane = (i, h) => 30 + i * ((h - 60) / (LANES - 1));
    const spawn = () => parts.push({ x: -8, lane: Math.floor(Math.random() * LANES), v: 70 + Math.random() * 50,
      bad: Math.random() < 0.25, fall: false, vy: 0, y: null, a: 1 });
    return (ctx, w, h, t, dt) => {
      if (!seeded && reduce) { for (let i = 0; i < 14; i++) { spawn(); parts[i].x = Math.random() * w; parts[i].bad = false; } seeded = true; }
      if (dt) {
        if (Math.random() < dt * 5) spawn();
        for (const p of parts) {
          if (p.y === null) p.y = lane(p.lane, h);
          if (p.fall) { p.vy += 500 * dt; p.y += p.vy * dt; p.a -= dt * 1.1; continue; }
          p.x += p.v * dt;
          if (p.bad && p.x > w * VAL) { p.fall = true; p.vy = -40; }
          if (p.x > w * STORE) p.a -= dt * 0.9;
        }
        parts = parts.filter(p => p.a > 0 && p.x < w + 10);
      }
      ctx.strokeStyle = C.line; ctx.lineWidth = 1;
      for (let i = 0; i < LANES; i++) { ctx.beginPath(); ctx.moveTo(0, lane(i, h)); ctx.lineTo(w, lane(i, h)); ctx.stroke(); }
      font(ctx);
      [[0, 'Ingest'], [VAL, 'Validate'], [STORE, 'Store']].forEach(([g, name], i) => {
        const x = Math.max(w * g, 0);
        if (i) { ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, 6); ctx.lineTo(x, h - 6); ctx.stroke(); }
        ctx.fillStyle = C.muted; ctx.fillText(name, x + 8, 18);
      });
      for (const p of parts) {
        if (p.y === null) p.y = lane(p.lane, h);
        ctx.globalAlpha = Math.max(p.a, 0);
        ctx.fillStyle = p.fall ? C.drop : p.x > w * VAL ? C.ok : C.signal;
        ctx.fillRect(p.x - 5, p.y - 5, 10, 10);
      }
      ctx.globalAlpha = 1;
    };
  }

  /* Spotify downloader: each track is matched, then becomes a video */
  function playlist() {
    const T = 10, n = 4;
    return (ctx, w, h, t0) => {
      const t = t0 % T;
      ctx.globalAlpha = loopAlpha(t, T);
      const x0 = 16, y0 = 46, step = 31;
      const barX = Math.max(w * 0.36, 150), barW = Math.max(w * 0.34, 100), vidX = barX + barW + 28;
      font(ctx); ctx.fillStyle = C.muted;
      ctx.fillText('Playlist', x0, 22);
      ctx.fillText('Matching', barX, 22);
      if (vidX + 40 < w) ctx.fillText('Video', vidX, 22);
      for (let i = 0; i < n; i++) {
        const y = y0 + i * step;
        const p = prog(t, 0.6 + i * 1.7, 1.8);
        // track row
        ctx.fillStyle = C.ink; ctx.fillRect(x0, y, 20, 20);
        ctx.fillStyle = C.line; ctx.beginPath(); ctx.roundRect(x0 + 30, y + 7, [64, 80, 56, 72][i] * Math.min(1, w / 520 + 0.4), 6, 3); ctx.fill();
        // progress
        ctx.fillStyle = C.line; ctx.beginPath(); ctx.roundRect(barX, y + 7, barW, 6, 3); ctx.fill();
        ctx.fillStyle = p >= 1 ? C.ok : C.signal; ctx.beginPath(); ctx.roundRect(barX, y + 7, barW * p, 6, 3); ctx.fill();
        // video
        if (vidX + 28 < w) {
          ctx.fillStyle = p >= 1 ? C.ok : C.line; ctx.beginPath(); ctx.roundRect(vidX, y, 30, 20, 3); ctx.fill();
          ctx.fillStyle = C.paper; ctx.beginPath(); ctx.moveTo(vidX + 12, y + 5); ctx.lineTo(vidX + 12, y + 15); ctx.lineTo(vidX + 20, y + 10); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };
  }

  /* Science concept visualizer: one input, and one output box holding the text and the diagram */
  function visual() {
    const T = 12;
    const q = 'How do atoms hold together?';
    const ex = 'Protons in the nucleus attract the electrons around them, and that pull holds the atom together.';
    const wrap = (ctx, text, maxW) => {
      const lines = []; let cur = '';
      text.split(' ').forEach(wd => { const nx = cur ? cur + ' ' + wd : wd; if (ctx.measureText(nx).width > maxW && cur) { lines.push(cur); cur = wd; } else cur = nx; });
      lines.push(cur); return lines;
    };
    // Draw `lines` revealing `count` characters in total; returns where the last visible character ended.
    const reveal = (ctx, lines, count, x, y0, step) => {
      let left = count, end = { x, y: y0 };
      lines.forEach((l, i) => {
        if (left < 0) return;
        const part = l.slice(0, left); ctx.fillText(part, x, y0 + i * step);
        end = { x: x + ctx.measureText(part).width, y: y0 + i * step };
        left -= l.length + 1;
      });
      return end;
    };
    return (ctx, w, h, t0) => {
      const t = t0 % T, fade = loopAlpha(t, T), wide = w >= 640;
      ctx.globalAlpha = fade;

      // Input: the question
      const qx = 16, qMax = wide ? w * 0.22 : w - 32;
      font(ctx, 15, 500);
      const qLines = wrap(ctx, q, qMax);
      const qy = wide ? h / 2 - ((qLines.length - 1) * 21) / 2 + 5 : 30;
      if (wide) { font(ctx, 12, 500); ctx.fillStyle = C.muted; ctx.fillText('Input', qx, qy - 26); font(ctx, 15, 500); }
      ctx.fillStyle = C.ink;
      const qp = prog(t, 0.3, 1.8);
      const qEnd = reveal(ctx, qLines, Math.floor(qp * q.length), qx, qy, 21);

      // Output box
      const x0 = wide ? w * 0.34 : 8, y0 = wide ? 12 : 48;
      const pw = w - x0 - (wide ? 16 : 8), ph = h - y0 - (wide ? 12 : 8);
      const pa = ease(prog(t, 2.5, 0.5));
      if (wide) { // arrow from input to output
        const ax = w * 0.27, ap = ease(prog(t, 2.3, 0.5));
        ctx.strokeStyle = C.signal; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(ax, h / 2); ctx.lineTo(ax + 30 * ap, h / 2); ctx.stroke();
        if (ap === 1) { ctx.beginPath(); ctx.moveTo(ax + 24, h / 2 - 5); ctx.lineTo(ax + 32, h / 2); ctx.lineTo(ax + 24, h / 2 + 5); ctx.stroke(); }
      }
      ctx.globalAlpha = fade * pa;
      ctx.fillStyle = C.card; ctx.strokeStyle = C.line; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(x0, y0, pw, ph, 6); ctx.fill(); ctx.stroke();

      // Output, left: the written explanation
      const tx = x0 + 16, textW = pw * (wide ? 0.5 : 0.52) - (wide ? 24 : 20);
      let ly = y0 + 22;
      if (wide) { font(ctx, 12, 500); ctx.fillStyle = C.muted; ctx.fillText('Output', tx, ly); ly += 22; }
      font(ctx, 12, 500); ctx.fillStyle = C.signal; ctx.fillText('LLaMA 3.1 explains', tx, ly);
      const fs = wide ? 13 : 12, step = wide ? 18 : 15;
      font(ctx, fs, 400); ctx.fillStyle = C.muted;
      const exLines = wrap(ctx, ex, textW);
      const ep = prog(t, 3.2, 4);
      ctx.globalAlpha = fade;
      const exEnd = ep > 0 ? reveal(ctx, exLines, Math.floor(ep * ex.length), tx, ly + 20, step) : null;

      // Output, right: the diagram
      const cx = x0 + pw * 0.76, cy = y0 + ph / 2 + (wide ? 10 : 4);
      const rx = Math.min(ph * 0.3, pw * 0.16), ry = rx * 0.36;
      const dp = prog(t, 3.6, 2.4);
      if (wide) { font(ctx, 12, 500); ctx.globalAlpha = fade * ease(prog(t, 3.4, 0.5)); ctx.fillStyle = C.signal; ctx.fillText('Stable Diffusion draws', cx - rx, y0 + 22); ctx.globalAlpha = fade; }
      ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, i * Math.PI / 3, 0, Math.PI * 2 * clamp(dp * 1.4 - i * 0.2)); ctx.stroke();
      }
      if (dp > 0) { ctx.fillStyle = C.signal; ctx.beginPath(); ctx.arc(cx, cy, 7 * ease(clamp(dp * 3)), 0, Math.PI * 2); ctx.fill(); }
      let e0 = null;
      if (dp >= 1) {
        for (let i = 0; i < 3; i++) {
          const rot = i * Math.PI / 3, a = t * (1.6 + i * 0.3) + i * 2;
          const ex2 = rx * Math.cos(a), ey = ry * Math.sin(a);
          const px = cx + ex2 * Math.cos(rot) - ey * Math.sin(rot), py = cy + ex2 * Math.sin(rot) + ey * Math.cos(rot);
          if (i === 0) e0 = [px, py];
          ctx.fillStyle = C.ok; ctx.beginPath(); ctx.arc(px, py, 4.5, 0, Math.PI * 2); ctx.fill();
        }
      }
      const lx = cx + rx + 16;
      if (wide && e0 && lx + 64 < x0 + pw - 6) {
        ctx.globalAlpha = fade * ease(prog(t, 6.4, 0.7));
        ctx.strokeStyle = C.muted; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(cx + 8, cy); ctx.lineTo(lx - 4, cy - 22); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(e0[0] + 6, e0[1]); ctx.lineTo(lx - 4, cy + 28); ctx.stroke();
        font(ctx, 12, 500); ctx.fillStyle = C.ink;
        ctx.fillText('Nucleus', lx, cy - 19); ctx.fillText('Electron', lx, cy + 32);
      }

      // blinking caret at whichever text is currently being written
      ctx.globalAlpha = fade;
      const typing = qp < 1 ? qEnd : (ep > 0 && ep < 1 ? exEnd : null);
      if (typing && Math.floor(t * 2.5) % 2 === 0) { ctx.fillStyle = C.signal; ctx.fillRect(typing.x + 3, typing.y - 12, 2, 15); }
      ctx.globalAlpha = 1;
    };
  }

  /* Stroke risk: several decision trees each vote, the votes set the score */
  function forest() {
    const T = 10, trees = [[0, 1], [1, 0], [1, 1], [0, 0], [1, 0]], risky = [false, true, true, false]; // leaf index = a*2+b
    return (ctx, w, h, t0) => {
      const t = t0 % T;
      ctx.globalAlpha = loopAlpha(t, T);
      const left = 16, span = w * 0.58, sp = span / trees.length, s = Math.min(1, sp / 72);
      let votes = 0, partial = 0;
      trees.forEach(([a, b], i) => {
        const cx = left + sp * (i + 0.5), at = 0.8 + i * 1.0;
        const nodes = [[cx, 24], [cx + (a ? 20 : -20) * s, 68], [cx + ((a ? 20 : -20) + (b ? 10 : -10)) * s, 112]];
        const all = { l1: [[cx - 20 * s, 68], [cx + 20 * s, 68]], leaves: [-30, -10, 10, 30].map(d => [cx + d * s, 112]) };
        ctx.strokeStyle = C.line; ctx.lineWidth = 1.5;
        all.l1.forEach(([x, y]) => { ctx.beginPath(); ctx.moveTo(cx, 24); ctx.lineTo(x, y); ctx.stroke(); });
        all.l1.forEach(([x, y], k) => [0, 1].forEach(j => { const [lx, ly] = all.leaves[k * 2 + j]; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(lx, ly); ctx.stroke(); }));
        const leaf = a * 2 + b, [lx, ly] = all.leaves[leaf];
        const p = prog(t, at, 0.9), isRisk = risky[leaf];
        // highlighted path
        const path = [[cx, 24], all.l1[a], [lx, ly]];
        ctx.strokeStyle = isRisk ? C.drop : C.ok; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(...path[0]);
        const seg = p * 2;
        if (seg > 0) { const f = clamp(seg); ctx.lineTo(path[0][0] + (path[1][0] - path[0][0]) * f, path[0][1] + (path[1][1] - path[0][1]) * f); }
        if (seg > 1) { const f = seg - 1; ctx.lineTo(path[1][0] + (path[2][0] - path[1][0]) * f, path[1][1] + (path[2][1] - path[1][1]) * f); }
        ctx.stroke();
        ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(cx, 24, 4, 0, Math.PI * 2); ctx.fill();
        all.leaves.forEach(([x, y], k) => { ctx.fillStyle = k === leaf && p >= 1 ? (isRisk ? C.drop : C.ok) : C.line; ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill(); });
        // vote chip
        if (p >= 1) { ctx.fillStyle = isRisk ? C.drop : C.ok; ctx.fillRect(cx - 6, 142, 12, 12); }
        if (isRisk) { votes += 1; if (p < 1) partial = p; else partial = 0; }
      });
      // score bar
      const bx = w * 0.68, bw = w - bx - 20, by = h / 2 + 6;
      font(ctx); ctx.fillStyle = C.muted; ctx.fillText('Risk score', bx, by - 16);
      const done = trees.reduce((n, [a, b], i) => n + (risky[a * 2 + b] && t > 0.8 + i * 1.0 + 0.9 ? 1 : 0), 0);
      ctx.fillStyle = C.line; ctx.beginPath(); ctx.roundRect(bx, by, bw, 12, 6); ctx.fill();
      ctx.fillStyle = C.drop; ctx.beginPath(); ctx.roundRect(bx, by, Math.max(bw * done / trees.length, 0.01), 12, 6); ctx.fill();
      ctx.globalAlpha = 1;
    };
  }

  const FACTORIES = { thread, pipeline, playlist, visual, forest };
  const STATIC_T = { thread: 7, pipeline: 0, playlist: 7, visual: 8, forest: 7.5 };

  document.querySelectorAll('canvas.viz').forEach(canvas => {
    const make = FACTORIES[canvas.dataset.anim];
    if (!make) return;
    const draw = make(), ctx = canvas.getContext('2d');
    let w = 0, h = 0, t = 0, last = 0, running = false;
    const render = dt => { ctx.clearRect(0, 0, w, h); draw(ctx, w, h, t, dt); };
    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduce) { t = STATIC_T[canvas.dataset.anim]; render(0); }
    };
    const frame = now => {
      if (!running) return;
      const dt = Math.min((now - last) / 1000, 0.05); last = now; t += dt;
      render(dt); requestAnimationFrame(frame);
    };
    resize();
    addEventListener('resize', resize);
    addEventListener('themechange', () => { if (reduce) render(0); });
    if (reduce) return;
    // Only animate while on screen.
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
      else if (!e.isIntersecting) running = false;
    }).observe(canvas);
  });
})();

// Theme toggle, active section in the nav, copy email.
(() => {
  const root = document.documentElement, btn = document.getElementById('theme');
  const label = () => { btn.setAttribute('aria-label', root.dataset.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'); };
  label();
  btn.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('theme', root.dataset.theme);
    label(); dispatchEvent(new Event('themechange'));
  });

  // Section tracking drives the top nav and the console rail.
  const railEl = document.getElementById('rail');
  const railList = railEl.querySelector('ol');
  const railLinks = [...railEl.querySelectorAll('a')];
  const ids = railLinks.map(a => a.hash.slice(1));
  const secs = ids.map(id => document.getElementById(id));
  const topLinks = [...document.querySelectorAll('.top nav a')];
  const topBar = document.querySelector('.top'), topNav = document.querySelector('.top nav');
  const update = () => {
    const doc = document.documentElement, y = scrollY, probe = y + innerHeight * 0.35;
    const atEnd = y + innerHeight >= doc.scrollHeight - 4;
    const tops = secs.map(el => el.getBoundingClientRect().top + y);
    let i = 0; tops.forEach((t, k) => { if (probe >= t) i = k; });
    if (atEnd) i = secs.length - 1;
    const next = i < secs.length - 1 ? tops[i + 1] : doc.scrollHeight;
    const frac = atEnd || i === secs.length - 1 ? 0 : Math.min(1, Math.max(0, (probe - tops[i]) / Math.max(1, next - tops[i])));
    railLinks.forEach((a, k) => {
      if (k === i) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
    topLinks.forEach(a => { if (a.hash === '#' + ids[i]) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    // "Scrolled" state of the top bar
    topBar.classList.toggle('scrolled', y > 8);
    // Keep the active link in view when the nav scrolls sideways on small screens
    const cur = topNav && topNav.querySelector('a[aria-current="true"]');
    if (cur && topNav.scrollWidth > topNav.clientWidth) topNav.scrollTo({ left: cur.offsetLeft - (topNav.clientWidth - cur.offsetWidth) / 2, behavior: 'smooth' });
  };
  let ticking = false;
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; update(); }); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', update);
  update();

  const copy = document.getElementById('copy'), note = document.getElementById('copied');
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText('dsgunal007@gmail.com'); note.textContent = 'Copied'; }
    catch { note.textContent = 'Copy failed. Select the address above instead.'; }
    setTimeout(() => { note.textContent = ''; }, 2500);
  });
})();
