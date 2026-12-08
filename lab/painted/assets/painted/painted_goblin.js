// Painted goblin raider for Flistaile: the model-sheet cut-out (assets/flistaile/goblin_m), alive while it waits
// (breathing, a weight shift with the feet planted, the knife hand and claw never quite still, the cape in the
// wind) and flinching when hit, all from the game's own monster state. The game still applies its spawn pop,
// hit shake/squash and death animations around it, so nothing about the rules changes.
//
//   const gob = PaintedGoblin(atlasImage, skinMaskImage, atlasJson);
//   gob.draw(ctx, mon, t, color);   // ctx at the monster's feet (game monster space), faces left
//
// Space: model-sheet px inside (y down); HEIGHT model px are drawn as TOP game px (the game's goblin height).
// `color` recolours the skin only (the game's variants: autumn, flowering, gold, swamp, snow...).
(function (root) {
  const D2R = Math.PI / 180;
  const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) / D2R;
  const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const rot = (p, c, deg) => {
    const r = deg * D2R, s = Math.sin(r), co = Math.cos(r), dx = p[0] - c[0], dy = p[1] - c[1];
    return [c[0] + dx * co - dy * s, c[1] + dx * s + dy * co];
  };
  // second-order dynamics (frequency f Hz, damping z, response r), as in painted_hero.js
  function Spring(f, z, r) {
    const k1 = z / (Math.PI * f), k2 = 1 / ((2 * Math.PI * f) ** 2), k3 = (r * z) / (2 * Math.PI * f);
    let y = null, yd = 0, xp = 0;
    return (x, dt) => {
      if (y === null || !(dt > 0)) { if (y === null) { y = x; xp = x; } return y; }
      const xd = (x - xp) / dt; xp = x;
      const k2s = Math.max(k2, (dt * dt) / 2 + (dt * k1) / 2, dt * k1);
      y += dt * yd; yd += (dt * (x + k3 * xd - y - k1 * yd)) / k2s;
      return y;
    };
  }
  // two-bone IK with the knee on its painted side
  function ik(base, l1, l2, target, bend) {
    const dx = target[0] - base[0], dy = target[1] - base[1];
    const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(l1 - l2) + 1e-3), l1 + l2 - 1e-3);
    const phi = Math.atan2(dy, dx), a = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d));
    const a1 = phi + bend * a, e = [base[0] + l1 * Math.cos(a1), base[1] + l1 * Math.sin(a1)];
    return [a1 / D2R, ang(e, target), e];
  }
  const bendOf = (s, e, g) => ((g[0] - s[0]) * (e[1] - s[1]) - (g[1] - s[1]) * (e[0] - s[0]) < 0 ? -1 : 1);

  // colour helpers for the skin recolour
  const hex = (c) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  function hsv([r, g, b]) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0;
    if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx];
  }
  function rgb(h, s, v) {
    const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
  }

  const BASE = '#7cb342';          // the game's colour for the plain goblin: drawn exactly as painted
  const TOP = 130;                 // the game's goblin height (TOPS.goblin)

  function PaintedGoblin(img, skin, meta) {
    const J = meta.joints, P = meta.parts, DS = meta.ds;
    const REST = {
      upperN: ang(J.shoulderN, J.elbowN), foreN: ang(J.elbowN, J.gripN),
      upperF: ang(J.shoulderF, J.elbowF), foreF: ang(J.elbowF, J.wristF),
      thighF: ang(J.hipF, J.kneeF), shinF: ang(J.kneeF, J.ankleF),
      thighB: ang(J.hipB, J.kneeB), shinB: ang(J.kneeB, J.ankleB),
    };
    const LEN = { thighF: dist(J.hipF, J.kneeF), shinF: dist(J.kneeF, J.ankleF), thighB: dist(J.hipB, J.kneeB), shinB: dist(J.kneeB, J.ankleB) };
    const BEND = { F: bendOf(J.hipF, J.kneeF, J.ankleF), B: bendOf(J.hipB, J.kneeB, J.ankleB) };
    const FOOT = 1000, CX = (J.ankleF[0] + J.ankleB[0]) / 2;   // the soles' line and the stance's middle
    const HEIGHT = FOOT - 30, SCALE = TOP / HEIGHT;

    // recoloured atlas pages, one per game colour, made once on first use
    const pages = new Map();
    let mask = null, skinHue = 0;
    function page(color) {
      if (!color || color.toLowerCase() === BASE) return img;
      if (pages.has(color)) return pages.get(color);
      const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
      const id = g.getImageData(0, 0, w, h), d = id.data;
      if (!mask) {
        const mc = document.createElement('canvas'); mc.width = w; mc.height = h; const mg = mc.getContext('2d');
        mg.drawImage(skin, 0, 0); mask = mg.getImageData(0, 0, w, h).data;
        // the painted skin's own mean hue (olive, not the game's bright base green)
        let sx = 0, sy = 0;
        for (let i = 0; i < d.length; i += 4) if (mask[i] > 128) { const hh = hsv([d[i], d[i + 1], d[i + 2]])[0] * D2R; sx += Math.cos(hh); sy += Math.sin(hh); }
        skinHue = (Math.atan2(sy, sx) / D2R + 360) % 360;
      }
      // the skin takes the variant's hue; it gets lighter, darker, duller or richer as the variant
      // colour differs from the game's base goblin green
      const [, sb, vb] = hsv(hex(BASE)), [ht, st, vt] = hsv(hex(color));
      const dh = ht - skinHue, ks = Math.min(1.8, Math.max(0.15, st / sb)), kv = Math.min(1.6, Math.max(0.4, vt / vb));
      for (let i = 0; i < d.length; i += 4) {
        const m = mask[i] / 255;
        if (m <= 0 || d[i + 3] === 0) continue;
        const [hh, ss, vv] = hsv([d[i], d[i + 1], d[i + 2]]);
        const [r, gg, b] = rgb((hh + dh + 360) % 360, Math.min(1, ss * ks), Math.min(1, vv * kv));
        d[i] += (r - d[i]) * m; d[i + 1] += (gg - d[i + 1]) * m; d[i + 2] += (b - d[i + 2]) * m;
      }
      g.putImageData(id, 0, 0);
      pages.set(color, cv);
      return cv;
    }

    function cut(ctx, src, name, piv, at, deg, flash) {
      const p = P[name], [rx, ry, w, h] = p.rect;
      ctx.save();
      ctx.translate(at[0], at[1]); ctx.rotate(deg * D2R); ctx.translate(-piv[0], -piv[1]);
      ctx.drawImage(src, rx, ry, w, h, p.origin[0], p.origin[1], w / DS, h / DS);
      if (flash > 0.01) {        // the game's hit flash: a warm lift of the part's own colours
        const ga = ctx.globalAlpha, op = ctx.globalCompositeOperation;
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ga * flash * 0.35;
        ctx.drawImage(src, rx, ry, w, h, p.origin[0], p.origin[1], w / DS, h / DS);
        ctx.globalCompositeOperation = op; ctx.globalAlpha = ga;
      }
      ctx.restore();
    }

    // per-monster motion (the arena can hold the live goblin and a dying one)
    const state = new WeakMap();
    function motion(mon) {
      let m = state.get(mon);
      if (!m) {
        m = { t: null, lean: Spring(2.6, 0.35, 0), head: Spring(3.2, 0.4, 0), cape: Spring(1.6, 0.3, 0),
          armN: Spring(3, 0.45, 0), armF: Spring(2.4, 0.35, 0), bob: Spring(4, 0.6, 0) };
        state.set(mon, m);
      }
      return m;
    }

    function draw(ctx, mon, t, color) {
      const m = motion(mon), hit = mon.dying > 0 ? 0 : (mon.hit || 0);
      const dt = m.t === null ? 0 : Math.min(0.1, Math.max(0, t - m.t)); m.t = t;
      // idle: breathing, a slow weight shift, the knife hand and the claw never quite still
      const br = Math.sin(t * 2.3), sway = Math.sin(t * 1.05), fid = Math.sin(t * 1.6 + 0.7);
      // a hit throws the body back (springs overshoot and settle: the follow-through)
      const lean = m.lean(sway * 1.5 + hit * 6, dt);
      const bob = m.bob(br * 5 + (1 + sway) * 6 + hit * 10, dt);
      const head = m.head(Math.sin(t * 1.3 + 1.1) * 2 + hit * 14 - lean * 0.4, dt);
      const armN = m.armN(fid * 5 + hit * 18, dt);
      const armF = m.armF(Math.sin(t * 1.25 - 0.6) * 4 - hit * 7, dt);
      const cape = m.cape(Math.sin(t * 0.85) * 2.5 + Math.sin(t * 2.1 + 2) * 1 + lean * 0.8, dt);

      const body = (p) => { const q = rot(p, J.pelvis, lean); return [q[0], q[1] + bob]; };
      const src = page(color), flash = hit;
      const hipF = body(J.hipF), hipB = body(J.hipB);
      const [thF, shF, kF] = ik(hipF, LEN.thighF, LEN.shinF, J.ankleF, BEND.F);
      const [thB, shB, kB] = ik(hipB, LEN.thighB, LEN.shinB, J.ankleB, BEND.B);
      const shN = body(J.shoulderN), elN = rot(body(J.elbowN), shN, armN);
      const shFa = body(J.shoulderF), elF = rot(body(J.elbowF), shFa, armF);

      ctx.save();
      ctx.scale(SCALE, SCALE); ctx.translate(-CX, -FOOT);
      cut(ctx, src, 'cape', J.capeRoot, body(J.capeRoot), lean + cape, flash);
      cut(ctx, src, 'upperF', J.shoulderF, shFa, lean + armF, flash);
      cut(ctx, src, 'foreF', J.elbowF, elF, lean + armF * 1.6, flash);
      cut(ctx, src, 'shinB', J.kneeB, kB, shB - REST.shinB, flash);
      cut(ctx, src, 'thighB', J.hipB, hipB, thB - REST.thighB, flash);
      cut(ctx, src, 'shinF', J.kneeF, kF, shF - REST.shinF, flash);
      cut(ctx, src, 'thighF', J.hipF, hipF, thF - REST.thighF, flash);
      cut(ctx, src, 'head', J.neck, body(J.neck), lean + head, flash);
      cut(ctx, src, 'body', J.pelvis, body(J.pelvis), lean, flash);
      cut(ctx, src, 'upperN', J.shoulderN, shN, lean + armN, flash);
      cut(ctx, src, 'foreN', J.elbowN, elN, lean + armN * 1.7, flash);
      ctx.restore();
      if (root.__gtele) root.__gtele.push({ t, hit, dying: mon.dying || 0, lean, bob, head, armN, armF, cape });
    }
    return { draw, page, meta };
  }
  root.PaintedGoblin = PaintedGoblin;
})(typeof window !== 'undefined' ? window : globalThis);
