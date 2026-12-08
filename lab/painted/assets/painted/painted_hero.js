// Painted hero for Flistaile: the model-sheet cut-out (assets/flistaile/warrior_m), posed every frame
// from the game's own hero state, so the motion follows gameplay exactly (dash out, steps home, bashes).
//
//   const hero = PaintedHero(atlasImage, atlasJson);
//   hero.draw(ctx, x, groundY, {t, run, step, vel, bL, bR, scale});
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
  // two-bone IK: world angles (upper, lower) and the elbow, from base to target; of the two
  // solutions the elbow that hangs lower is taken, so it never flips over the shoulder
  function ik(base, l1, l2, target) {
    const dx = target[0] - base[0], dy = target[1] - base[1];
    const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(l1 - l2) + 1e-3), l1 + l2 - 1e-3);
    const phi = Math.atan2(dy, dx), a = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d));
    let best = null;
    for (const bend of [1, -1]) {
      const a1 = phi + bend * a, e = [base[0] + l1 * Math.cos(a1), base[1] + l1 * Math.sin(a1)];
      if (!best || e[1] > best[2][1]) best = [a1 / D2R, ang(e, target), e];
    }
    return best;
  }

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
    // sole points (model px) for planting the lowest foot on the ground
    const SOLE = { B: [[70, 1405], [130, 1428], [185, 1425]], F: [[795, 1385], [920, 1392], [1040, 1385]] };
    const GROUND = Math.max(...SOLE.B.concat(SOLE.F).map((p) => p[1]));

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

    function pose(s) {
      const run = s.run || 0, step = s.step || 0, t = s.t || 0;
      const bL = s.bL || 0, bR = s.bR || 0, bash = Math.max(bL, bR);
      // stepping home (vel < 0) plays the cycle backwards: a backpedal, not a moonwalk
      const ph = (s.vel || 0) < 0 ? -step : step;
      const idle = 1 - run, sn = Math.sin(ph), cs = Math.cos(ph);
      const breath = Math.sin(t * 2.6) * idle;
      const lean = Math.max(-7, Math.min(12.6, (s.vel || 0) * 9)) + bash * 9;
      const pel = J.pelvis;
      const body = (p) => { const q = rot(p, pel, lean); return [q[0], q[1] + breath * 5]; };

      // legs: the lunge at rest; a run cycle (thigh swing, knee bent on the forward swing) as `run` rises;
      // a bash drives the front knee forward and straightens the back leg
      const L = {};
      for (const k of ['B', 'F']) {
        const sg = k === 'F' ? -1 : 1;
        const thRun = 92 + sg * 34 * sn, bendRun = 12 + 62 * Math.max(0, -sg * cs);
        let th = lerp(REST['thigh' + k], thRun, run), sh = lerp(REST['shin' + k], thRun + bendRun, run);
        if (k === 'F') { th -= bash * 8; sh -= bash * 6; } else { th += bash * 6; sh += bash * 8; }
        L[k] = { th, sh };
      }
      // near (back) shield: its bash carries it across the body to the front; far (front) shield: a shove
      const gripN = [lerp(J.gripN[0], 650, bL), lerp(J.gripN[1], 600, bL) - breath * 4 + run * 10];
      const gripF = [lerp(J.gripF[0], 1010, bR) + run * 10, lerp(J.gripF[1], 520, bR) - breath * 6 - run * 25];
      const tiltN = -bL * 16 - run * 4, tiltF = -bR * 6 + run * 4;
      return { lean, body, L, gripN, gripF, tiltN, tiltF, breath };
    }

    function draw(ctx, x, groundY, s) {
      const q = pose(s), scale = s.scale || 0.114;
      const hipB = q.body(J.hipB), hipF = q.body(J.hipF);
      const kneeB = [hipB[0] + Math.cos(q.L.B.th * D2R) * dist(J.hipB, J.kneeB), hipB[1] + Math.sin(q.L.B.th * D2R) * dist(J.hipB, J.kneeB)];
      const kneeF = [hipF[0] + Math.cos(q.L.F.th * D2R) * dist(J.hipF, J.kneeF), hipF[1] + Math.sin(q.L.F.th * D2R) * dist(J.hipF, J.kneeF)];
      const dShB = q.L.B.sh - REST.shinB, dShF = q.L.F.sh - REST.shinF;
      // plant: the lowest sole sits on the ground
      let low = -1e9;
      for (const [k, knee, d] of [['B', kneeB, dShB], ['F', kneeF, dShF]])
        for (const p of SOLE[k]) { const w = rot(p, J['knee' + k], d); low = Math.max(low, w[1] - J['knee' + k][1] + knee[1]); }
      const lift = low - GROUND;

      const shN = q.body(J.shoulderN), shF = q.body(J.shoulderF);
      const gN = q.body(q.gripN), gF = q.body(q.gripF);
      const [uN, fN, eN] = ik(shN, LEN.upperN, LEN.foreN, gN);
      const [uF, fF, eF] = ik(shF, LEN.upperF, LEN.foreF, gF);

      ctx.save();
      ctx.translate(x, groundY + (s.hop || 0)); ctx.scale(scale, scale);
      ctx.translate(-J.pelvis[0], -GROUND - lift);
      // far side: arm, its shield, then the legs (thigh over shin), the body, the near arm and shield
      cut(ctx, 'upperF', J.shoulderF, shF, uF - REST.upperF);
      piece(ctx, 'foreF', eF, fF, LEN.foreF + 30, 1.25);
      cut(ctx, 'shieldF', J.gripF, gF, q.lean * 0.4 + q.tiltF);
      cut(ctx, 'shinF', J.kneeF, kneeF, dShF);
      cut(ctx, 'thighF', J.hipF, hipF, q.L.F.th - REST.thighF);
      cut(ctx, 'shinB', J.kneeB, kneeB, dShB);
      cut(ctx, 'thighB', J.hipB, hipB, q.L.B.th - REST.thighB);
      cut(ctx, 'body', J.pelvis, q.body(J.pelvis), q.lean);
      cut(ctx, 'upperN', J.shoulderN, shN, uN - REST.upperN);
      piece(ctx, 'foreN', eN, fN, LEN.foreN + 30, 1.3);
      piece(ctx, 'fistN', gN, fN, 0, 1.3);
      cut(ctx, 'shieldN', J.gripN, gN, q.lean * 0.4 + q.tiltN);
      ctx.restore();
    }
    return { draw, pose, meta };
  }
  root.PaintedHero = PaintedHero;
})(typeof window !== 'undefined' ? window : globalThis);
