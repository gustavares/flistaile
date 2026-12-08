// Painted hero for Flistaile: the model-sheet cut-out (assets/flistaile/warrior_m), posed every frame
// from the game's own hero state, so the motion follows gameplay exactly (dash out, steps home, bashes).
//
//   const hero = PaintedHero(atlasImage, atlasJson);
//   hero.draw(ctx, x, groundY, {t, run, step, vel, pos, bL, bR, scale});
//
// Fluid motion without touching the game: the hero's x and the bash timing are drawn exactly as the game
// gives them; only the pose is smoothed. The game's speed ramps in ~3 frames, so the rig eases its own copy
// of run and lean (second-order springs), plays the dash as one bound (push-off, flight, plant: from the
// game's dash progress `pos`) instead of a third of a run cycle, smears the figure while it travels more
// than a few px a frame, keeps each elbow on its painted side with soft reach (no flips, no snap at full
// stretch), plants the feet with a soft minimum, and lets the head, skirt and shields follow through.
//
// Space: model-sheet px (y down) inside; `scale` arena px per model px outside. Angles in degrees,
// screen convention (0 = +x, 90 = down). The figure faces +x.
(function (root) {
  const D2R = Math.PI / 180;
  const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) / D2R;
  const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const lerp = (a, b, k) => a + (b - a) * k;
  const rot = (p, c, deg) => {
    const r = deg * D2R, s = Math.sin(r), co = Math.cos(r), dx = p[0] - c[0], dy = p[1] - c[1];
    return [c[0] + dx * co - dy * s, c[1] + dx * s + dy * co];
  };
  // two-bone IK: world angles (upper, lower) and the elbow, from base to target. `bend` (+1/-1) is the side
  // the elbow is painted on and never changes, so it cannot flip; past 92% of full reach the distance is
  // eased (soft IK), so the elbow never snaps straight
  function ik(base, l1, l2, target, bend) {
    const dx = target[0] - base[0], dy = target[1] - base[1], L = l1 + l2, ds = L * 0.92;
    let d = Math.max(Math.hypot(dx, dy), Math.abs(l1 - l2) + 1e-3);
    if (d > ds) d = ds + (L - ds) * (1 - Math.exp(-(d - ds) / (L - ds)));
    const phi = Math.atan2(dy, dx), a = Math.acos(Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
    const a1 = phi + bend * a, e = [base[0] + l1 * Math.cos(a1), base[1] + l1 * Math.sin(a1)];
    const h = [base[0] + d * Math.cos(phi), base[1] + d * Math.sin(phi)];   // the hand, on the eased reach
    return [a1 / D2R, ang(e, h), e, h];
  }
  // the bend side that reproduces the painted elbow
  const bendOf = (s, e, g) => ((g[0] - s[0]) * (e[1] - s[1]) - (g[1] - s[1]) * (e[0] - s[0]) < 0 ? -1 : 1);
  // second-order dynamics (frequency f Hz, damping z, response r): smooth follow, or follow-through when z < 1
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
  const smooth = (u) => u * u * (3 - 2 * u);
  // piecewise smooth keys [[u, value], ...]
  const keyed = (keys, u) => {
    if (u <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (u <= keys[i][0]) {
      const [u0, a] = keys[i - 1], [u1, b] = keys[i];
      return lerp(a, b, smooth((u - u0) / (u1 - u0)));
    }
    return keys[keys.length - 1][1];
  };

  function PaintedHero(img, meta) {
    const J = meta.joints, P = meta.parts, DS = meta.ds;
    const REST = {
      thighB: ang(J.hipB, J.kneeB), shinB: ang(J.kneeB, J.ankleB),
      thighF: ang(J.hipF, J.kneeF), shinF: ang(J.kneeF, J.ankleF),
      upperN: ang(J.shoulderN, J.elbowN), upperF: ang(J.shoulderF, J.elbowF),
    };
    const LEN = {
      upperN: dist(J.shoulderN, J.elbowN), foreN: dist(J.elbowN, J.gripN),
      upperF: dist(J.shoulderF, J.elbowF), foreF: dist(J.elbowF, J.gripF),
    };
    // the painted side of each elbow, kept for good (see ik)
    const BEND = { N: bendOf(J.shoulderN, J.elbowN, J.gripN), F: bendOf(J.shoulderF, J.elbowF, J.gripF) };
    // sole points (model px); the lowest is planted with a soft maximum, so the plant slides between feet
    // instead of switching; GROUND is the same soft maximum at rest, so the rest pose stands where it did
    const SOLE = { B: [[70, 1405], [130, 1428], [185, 1425]], F: [[795, 1385], [920, 1392], [1040, 1385]] };
    const SOFT = 12;
    const softLow = (ys) => { const m = Math.max(...ys); return m + SOFT * Math.log(ys.reduce((a, y) => a + Math.exp((y - m) / SOFT), 0)); };
    const GROUND = softLow(SOLE.B.concat(SOLE.F).map((p) => p[1]));

    // a model-cut part: rotate `deg` about its model-space pivot `piv`, which lands at `at`
    function cut(ctx, name, piv, at, deg) {
      const p = P[name], [rx, ry, w, h] = p.rect;
      ctx.save();
      ctx.translate(at[0], at[1]); ctx.rotate(deg * D2R); ctx.translate(-piv[0], -piv[1]);
      ctx.drawImage(img, rx, ry, w, h, p.origin[0], p.origin[1], w / DS, h / DS);
      ctx.restore();
    }
    // a parts-sheet piece (forearm, fist): its pivot at `at`, its pivot->end along world angle `deg`,
    // stretched to `len` model px long and `wide` model px per part px across
    function piece(ctx, name, at, deg, len, wide) {
      const p = P[name], [rx, ry, w, h] = p.rect, k = p.scale * DS;
      const nat = ang(p.pivot, p.end), plen = dist(p.pivot, p.end);
      ctx.save();
      ctx.translate(at[0], at[1]); ctx.rotate(deg * D2R); ctx.scale(len ? len / plen : wide, wide);
      ctx.rotate(-nat * D2R); ctx.translate(-p.pivot[0], -p.pivot[1]);
      ctx.drawImage(img, rx, ry, w, h, 0, 0, w / k, h / k);
      ctx.restore();
    }

    // the dash as one bound, by the game's dash progress u (0 home .. 1 at the monster): push off the back
    // foot with the front knee rising, fly with the front leg reaching and the back heel kicked up, plant
    // into the lunge. Screen degrees; grips are offsets in model px.
    const BOUND = {
      thF: [[0, 38], [0.45, 10], [1, 12]], shF: [[0, 128], [0.45, 60], [0.8, 78], [1, 92]],
      thB: [[0, 124], [0.45, 108], [1, 122]], shB: [[0, 118], [0.45, 168], [0.8, 150], [1, 114]],
      lean: [[0, 16], [0.5, 13], [1, 9]],
      gNx: [[0, -40], [0.5, 10], [1, 30]], gNy: [[0, -25], [0.5, -35], [1, 0]],
      gFx: [[0, 40], [0.5, 10], [1, -15]], gFy: [[0, -35], [0.5, -20], [1, 0]],
    };

    // pose targets from the game state (pure); the springs in draw() smooth them
    function pose(s) {
      const step = s.step || 0, t = s.t || 0, vel = s.vel || 0, u = Math.min(1, Math.max(0, s.pos || 0));
      const bL = s.bL || 0, bR = s.bR || 0, bash = Math.max(bL, bR);
      // going out is always a dash (the bound); stepping home is a backpedal (the cycle, played backwards)
      const wB = s.wBound !== undefined ? s.wBound : Math.min(1, Math.max(0, vel * 1.5));
      const wC = s.wCycle !== undefined ? s.wCycle : Math.min(1, Math.max(0, -vel));
      const ph = -step, sn = Math.sin(ph), cs = Math.cos(ph);
      const idle = Math.max(0, 1 - wB - wC);
      const breath = Math.sin(t * 2.6) * idle;
      const lean = lerp(Math.max(-7, Math.min(0, vel * 9)), keyed(BOUND.lean, u), wB) + bash * 9;
      const L = {};
      for (const k of ['B', 'F']) {
        const sg = k === 'F' ? -1 : 1;
        const thRun = 92 + sg * 34 * sn, bendRun = 12 + 62 * Math.max(0, -sg * cs);
        let th = lerp(REST['thigh' + k], thRun, wC), sh = lerp(REST['shin' + k], thRun + bendRun, wC);
        th = lerp(th, keyed(BOUND['th' + k], u), wB); sh = lerp(sh, keyed(BOUND['sh' + k], u), wB);
        if (k === 'F') { th -= bash * 8; sh -= bash * 6; } else { th += bash * 6; sh += bash * 8; }
        L[k] = { th, sh };
      }
      // a smooth bob: the bound's arc, and a footfall dip twice per backpedal stride
      const hop = -Math.sin(Math.PI * u) * 9 * wB - sn * sn * 5 * wC;
      // near (back) shield: its bash carries it across the body to the front; far (front) shield: a shove
      const gripN = [lerp(J.gripN[0], 650, bL) + keyed(BOUND.gNx, u) * wB + sn * 18 * wC,
        lerp(J.gripN[1], 600, bL) - breath * 4 + keyed(BOUND.gNy, u) * wB];
      const gripF = [lerp(J.gripF[0], 1010, bR) + keyed(BOUND.gFx, u) * wB - sn * 18 * wC,
        lerp(J.gripF[1], 520, bR) - breath * 6 + keyed(BOUND.gFy, u) * wB];
      const tiltN = -bL * 16 - wB * 4, tiltF = -bR * 6 + wB * 4;
      return { lean, L, gripN, gripF, tiltN, tiltF, breath, hop, wB, wC };
    }

    // per-hero motion state: springs on the pose inputs, follow-through on the loose parts, the last x
    const sp = {
      wB: Spring(14, 1, 0), wC: Spring(5, 1, 0), lean: Spring(6, 0.9, 0), lift: Spring(9, 1, 0), hop: Spring(8, 1, 0),
      thB: Spring(14, 1, 0), shB: Spring(14, 1, 0), thF: Spring(14, 1, 0), shF: Spring(14, 1, 0),
      shieldN: Spring(3.6, 0.4, 1), shieldF: Spring(3.6, 0.4, 1), head: Spring(3, 0.5, 0), skirt: Spring(2.6, 0.35, 0),
    };
    let last = null, off = null;

    function figure(ctx, x, groundY, scale, q, lift, extra) {
      const body = (p) => { const r = rot(p, J.pelvis, q.lean); return [r[0], r[1] + q.breath * 5]; };
      const hipB = body(J.hipB), hipF = body(J.hipF);
      const kneeB = [hipB[0] + Math.cos(q.L.B.th * D2R) * dist(J.hipB, J.kneeB), hipB[1] + Math.sin(q.L.B.th * D2R) * dist(J.hipB, J.kneeB)];
      const kneeF = [hipF[0] + Math.cos(q.L.F.th * D2R) * dist(J.hipF, J.kneeF), hipF[1] + Math.sin(q.L.F.th * D2R) * dist(J.hipF, J.kneeF)];
      const shN = body(J.shoulderN), shF = body(J.shoulderF);
      const [uN, fN, eN, gN] = ik(shN, LEN.upperN, LEN.foreN, body(q.gripN), BEND.N);
      const [uF, fF, eF, gF] = ik(shF, LEN.upperF, LEN.foreF, body(q.gripF), BEND.F);
      ctx.save();
      ctx.translate(x, groundY + q.hop); ctx.scale(scale, scale);
      ctx.translate(-J.pelvis[0], -GROUND - lift);
      // far side: arm, its shield, then the legs (thigh over shin), skirt and head under the body, the near arm and shield
      cut(ctx, 'upperF', J.shoulderF, shF, uF - REST.upperF);
      piece(ctx, 'foreF', eF, fF, LEN.foreF + 30, 1.25);
      cut(ctx, 'shieldF', J.gripF, gF, q.lean * 0.4 + extra.shieldF);
      cut(ctx, 'shinF', J.kneeF, kneeF, q.L.F.sh - REST.shinF);
      cut(ctx, 'thighF', J.hipF, hipF, q.L.F.th - REST.thighF);
      cut(ctx, 'shinB', J.kneeB, kneeB, q.L.B.sh - REST.shinB);
      cut(ctx, 'thighB', J.hipB, hipB, q.L.B.th - REST.thighB);
      // the skirt hangs: it takes under half the torso's lean, plus its own trail
      if (P.skirt) cut(ctx, 'skirt', J.waist, body(J.waist), q.lean * 0.45 + extra.skirt);
      if (P.head) cut(ctx, 'head', J.neck, body(J.neck), q.lean + extra.head);
      cut(ctx, 'body', J.pelvis, body(J.pelvis), q.lean);
      cut(ctx, 'upperN', J.shoulderN, shN, uN - REST.upperN);
      piece(ctx, 'foreN', eN, fN, LEN.foreN + 30, 1.3);
      piece(ctx, 'fistN', gN, fN, 0, 1.3);
      cut(ctx, 'shieldN', J.gripN, gN, q.lean * 0.4 + extra.shieldN);
      ctx.restore();
      if (root.__tele) root.__tele.push({ x, lean: q.lean, lift, hop: q.hop, wB: q.wB, wC: q.wC, thB: q.L.B.th, shB: q.L.B.sh,
        thF: q.L.F.th, shF: q.L.F.sh, uN, fN, uF, fF, gNx: gN[0], gNy: gN[1], gFx: gF[0], gFy: gF[1], ...extra });
    }

    function draw(ctx, x, groundY, s) {
      const scale = s.scale || 0.114, t = s.t || 0;
      const dt = last ? Math.min(0.1, Math.max(0, t - last.t)) : 0;
      const vel = s.vel || 0;
      // the weights of the bound and the backpedal are eased, so the legs never jump between them
      const wB = sp.wB(Math.min(1, Math.max(0, vel * 1.5)), dt), wC = sp.wC(Math.min(1, Math.max(0, -vel)), dt);
      const q = pose({ ...s, wBound: wB, wCycle: wC });
      q.lean = sp.lean(q.lean, dt); q.hop = sp.hop(q.hop, dt);
      for (const k of ['B', 'F']) { q.L[k].th = sp['th' + k](q.L[k].th, dt); q.L[k].sh = sp['sh' + k](q.L[k].sh, dt); }
      // the plant: soft lowest sole of both feet, eased
      const body = (p) => { const r = rot(p, J.pelvis, q.lean); return [r[0], r[1] + q.breath * 5]; };
      const ys = [];
      for (const k of ['B', 'F']) {
        const hip = body(J['hip' + k]), th = q.L[k].th, lt = dist(J['hip' + k], J['knee' + k]);
        const knee = [hip[0] + Math.cos(th * D2R) * lt, hip[1] + Math.sin(th * D2R) * lt];
        for (const p of SOLE[k]) ys.push(rot(p, J['knee' + k], q.L[k].sh - REST['shin' + k])[1] - J['knee' + k][1] + knee[1]);
      }
      const lift = sp.lift(softLow(ys) - GROUND, dt);
      // follow-through: shields swing on their grips, the head steadies, the skirt trails and settles
      const extra = {
        shieldN: sp.shieldN(q.tiltN + vel * 5, dt), shieldF: sp.shieldF(q.tiltF + vel * 5, dt),
        head: sp.head(-q.lean * 0.35 - vel * 3, dt), skirt: sp.skirt(vel * 5 + Math.max(s.bL || 0, s.bR || 0) * 3, dt),
      };
      // smear: when the figure travels more than a few px in a frame, two fading copies fill the gap behind it
      const dx = last && dt > 0 ? x - last.x : 0;
      last = { t, x };
      if (Math.abs(dx) < 5) { figure(ctx, x, groundY, scale, q, lift, extra); return; }
      const m = ctx.getTransform(), X0 = x - 110, Y0 = groundY - 230, BW = 240, BH = 250;
      const w = Math.ceil(BW * m.a), h = Math.ceil(BH * m.d);
      if (!off) off = document.createElement('canvas');
      if (off.width < w || off.height < h) { off.width = Math.max(off.width, w); off.height = Math.max(off.height, h); }
      const o = off.getContext('2d');
      o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, off.width, off.height);
      o.setTransform(m.a, 0, 0, m.d, -X0 * m.a, -Y0 * m.d);
      figure(o, x, groundY, scale, q, lift, extra);
      const ga = ctx.globalAlpha, sw = w / m.a, sh = h / m.d;
      ctx.globalAlpha = ga * 0.16; ctx.drawImage(off, 0, 0, w, h, X0 - dx * 0.66, Y0, sw, sh);
      ctx.globalAlpha = ga * 0.32; ctx.drawImage(off, 0, 0, w, h, X0 - dx * 0.33, Y0, sw, sh);
      ctx.globalAlpha = ga; ctx.drawImage(off, 0, 0, w, h, X0, Y0, sw, sh);
    }
    return { draw, pose, meta };
  }
  root.PaintedHero = PaintedHero;
})(typeof window !== 'undefined' ? window : globalThis);
