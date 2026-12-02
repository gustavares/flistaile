/* Flistaile: folha de estilo "Forja Heráldica" (laboratório, não faz parte do jogo).
   Cada desenho segue as convenções do game.js para poder ser levado para lá:
   origem nos pés, herói olhando para a direita, monstros para a esquerda, cor do monstro em `c`. */
'use strict';
(() => {
  // ====================================================================
  // Regras do estilo
  // ====================================================================
  const INK = '#170c14';                 // tinta do contorno
  const LW = 3.6;                        // contorno externo
  const LWI = 1.7;                       // traço interno
  const SH = 6.5, HI = 3.2;              // deslocamento da sombra e do brilho (luz do alto à esquerda)
  const TINCT = {                        // tinturas heráldicas
    or: '#f2b42c', argent: '#eef1f6', gules: '#c8262f', azure: '#2652b6', vert: '#2f8c3c',
    sable: '#251a22', purpure: '#7a389c', tenne: '#c4661c', sanguine: '#8a1c24',
  };
  const STEEL = { hi: '#ffffff', base: '#b9c4d3', lo: '#6b7891', deep: '#3d4659' };
  const BRASS = { hi: '#fff1b0', base: '#e2a83a', lo: '#9a5e18', deep: '#5a330c' };

  let ctx;
  function rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function mix(a, b, t) { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
  const shade = (c, t) => (t >= 0 ? mix(c, '#ffffff', t) : mix(c, '#000000', -t));
  // três tons por material: brilho quente, base, sombra fria (e uma sombra funda para o hachurado)
  function tones(c) {
    return { hi: mix(shade(c, 0.34), '#fff4d0', 0.18), base: c, lo: mix(shade(c, -0.3), '#26124a', 0.16), deep: mix(shade(c, -0.56), '#1a0c2e', 0.2) };
  }
  const T = (c) => (typeof c === 'string' ? tones(c) : c);

  function ink(w, col) { ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = col || INK; ctx.lineWidth = w; ctx.stroke(); }
  function line(fn, w, col) { ctx.beginPath(); fn(); ink(w || LWI, col); }
  const BIG = () => ctx.rect(-6000, -6000, 12000, 12000);

  // Peça sombreada: base, crescente de sombra (embaixo à direita), crescente de brilho (em cima à esquerda),
  // detalhes recortados dentro da peça e contorno de tinta. `path` só acrescenta subcaminhos (sem beginPath).
  function cel(path, col, o = {}) {
    const t = T(col), d = o.d ?? SH, h = o.h ?? HI, lw = o.lw ?? LW;
    ctx.save();
    ctx.beginPath(); path(); ctx.fillStyle = t.base; ctx.fill(); ctx.clip();
    if (d) {
      ctx.beginPath(); BIG(); ctx.save(); ctx.translate(-d * 0.75, -d); path(); ctx.restore();
      ctx.fillStyle = t.lo; ctx.fill('evenodd');
      if (o.hatch !== false) { // hachurado heráldico na parte mais funda da sombra
        ctx.save(); ctx.beginPath(); BIG(); ctx.save(); ctx.translate(-d * 1.9, -d * 2.4); path(); ctx.restore(); ctx.clip('evenodd');
        ctx.beginPath(); ctx.rect(-6000, -6000, 12000, 12000); ctx.fillStyle = t.lo; ctx.fill();
        ctx.beginPath(); BIG(); ctx.save(); ctx.translate(-d * 0.75, -d); path(); ctx.restore(); ctx.clip('evenodd');
        ctx.strokeStyle = t.deep; ctx.lineWidth = 1.1; ctx.globalAlpha *= 0.55; ctx.beginPath();
        for (let x = -400; x < 400; x += 4.2) { ctx.moveTo(x, -400); ctx.lineTo(x + 400, 0); }
        ctx.stroke(); ctx.restore();
      }
    }
    if (h) { ctx.beginPath(); BIG(); ctx.save(); ctx.translate(h, h); path(); ctx.restore(); ctx.fillStyle = t.hi; ctx.fill('evenodd'); }
    if (o.spec) { ctx.fillStyle = '#ffffffcc'; ctx.beginPath(); o.spec(); ctx.fill(); }
    if (o.extra) o.extra(t);
    ctx.restore();
    if (lw) { ctx.beginPath(); path(); ink(lw); }
  }
  // formas
  const P = Math.PI, H2 = P / 2;
  const capsule = (x1, y1, x2, y2, r) => () => { const a = Math.atan2(y2 - y1, x2 - x1); ctx.arc(x2, y2, r, a + H2, a - H2, true); ctx.arc(x1, y1, r, a - H2, a + H2, true); ctx.closePath(); };
  const ell = (x, y, rx, ry, rot = 0) => () => { ctx.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot)); ctx.ellipse(x, y, rx, ry, rot, 0, P * 2); };
  const poly = (pts) => () => { ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); };
  // escudo de bico (heater)
  const heater = (w, h) => () => {
    ctx.moveTo(-w / 2, -h / 2); ctx.quadraticCurveTo(0, -h / 2 - h * 0.07, w / 2, -h / 2);
    ctx.lineTo(w / 2, -h * 0.06); ctx.quadraticCurveTo(w * 0.47, h * 0.3, 0, h / 2); ctx.quadraticCurveTo(-w * 0.47, h * 0.3, -w / 2, -h * 0.06); ctx.closePath();
  };
  function rivet(x, y, r = 2.2) { ctx.fillStyle = BRASS.lo; ctx.beginPath(); ctx.arc(x + 0.6, y + 0.7, r, 0, P * 2); ctx.fill(); ctx.fillStyle = BRASS.hi; ctx.beginPath(); ctx.arc(x - 0.4, y - 0.4, r * 0.62, 0, P * 2); ctx.fill(); }
  // estrela heráldica (mullet)
  const mullet = (x, y, r, n = 5, inner = 0.45, rot = -H2) => () => {
    for (let i = 0; i < n * 2; i++) { const a = rot + (i * P) / n, rr = i % 2 ? r * inner : r; const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
    ctx.closePath();
  };
  // tufo em chama (crinas, caudas, plumas do bestiário)
  function flameTuft(x, y, ang, len, wid, col, o = {}) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    cel(() => { ctx.moveTo(0, -wid); ctx.bezierCurveTo(len * 0.45, -wid * 1.3, len * 0.7, -wid * 0.2, len, -wid * 0.9); ctx.bezierCurveTo(len * 0.78, wid * 0.2, len * 0.42, wid * 1.1, 0, wid); ctx.closePath(); }, col, { d: 3, h: 1.8, lw: o.lw ?? 2.6, hatch: false });
    ctx.restore();
  }

  // ====================================================================
  // Escudos: um por nível (aqui, uma amostra de quatro)
  // ====================================================================
  const TIERS = {
    madeira: { name: 'Madeira', rim: tones('#7a4a22'), field: ['#b37a3e'], planks: true },
    ferro: { name: 'Ferro', rim: STEEL, field: ['#4e5a72'], charge: 'boss' },
    ouro: { name: 'Ouro', rim: BRASS, field: [TINCT.gules, TINCT.azure], div: 'pale', charge: 'mullet' },
    runico: { name: 'Rúnico', rim: tones('#5ad8ff'), field: [TINCT.sable, TINCT.purpure], div: 'bend', charge: 'rune', glow: '#6fe6ff' },
  };
  function drawShield(tier, w, h, t, back) {
    const S = TIERS[tier];
    ctx.save();
    if (S.glow) { ctx.shadowColor = S.glow; ctx.shadowBlur = 14 + Math.sin(t * 3) * 4; ctx.fillStyle = S.glow; ctx.beginPath(); heater(w, h)(); ctx.fill(); ctx.shadowBlur = 0; }
    cel(heater(w, h), S.rim, { d: 5, h: 2.6, lw: LW + 0.6, hatch: false });
    const fw = w * 0.78, fh = h * 0.8;
    ctx.save(); ctx.translate(0, -h * 0.015);
    // campo com divisão heráldica
    cel(heater(fw, fh), S.field[0], {
      d: 7, h: 0, lw: 2,
      extra: (tn) => {
        if (S.div) {
          const t2 = tones(S.field[1]);
          ctx.beginPath(); if (S.div === 'pale') ctx.rect(0, -fh, fw, fh * 2); else { ctx.moveTo(-fw, -fh); ctx.lineTo(fw, fh); ctx.lineTo(fw, -fh); ctx.closePath(); }
          ctx.fillStyle = t2.base; ctx.fill();
          ctx.save(); ctx.clip(); ctx.beginPath(); BIG(); ctx.save(); ctx.translate(-5, -7); heater(fw, fh)(); ctx.restore(); ctx.fillStyle = t2.lo; ctx.fill('evenodd'); ctx.restore();
          line(() => { if (S.div === 'pale') { ctx.moveTo(0, -fh / 2 - 4); ctx.lineTo(0, fh / 2); } else { ctx.moveTo(-fw / 2, -fh / 2); ctx.lineTo(fw / 2, fh / 2); } }, 2);
        }
        if (S.planks) {
          ctx.strokeStyle = tn.deep; ctx.lineWidth = 1.6;
          ctx.beginPath(); for (const x of [-fw * 0.25, 0, fw * 0.25]) { ctx.moveTo(x, -fh); ctx.lineTo(x, fh); } ctx.stroke();
          ctx.strokeStyle = tn.lo; ctx.lineWidth = 1; ctx.beginPath();
          for (const [x, y] of [[-fw * 0.38, -fh * 0.1], [-fw * 0.12, fh * 0.12], [fw * 0.12, -fh * 0.22], [fw * 0.36, fh * 0.05]]) { ctx.moveTo(x - 3, y); ctx.quadraticCurveTo(x, y - 4, x + 3, y); }
          ctx.stroke();
        }
      },
    });
    // faixa de ferro na madeira
    if (S.planks) { cel(() => ctx.rect(-fw / 2 - 2, -fh * 0.08, fw + 4, 7), STEEL, { d: 2.5, h: 1.2, lw: 2, hatch: false }); rivet(-fw * 0.3, -fh * 0.08 + 3.5, 1.8); rivet(fw * 0.3, -fh * 0.08 + 3.5, 1.8); }
    // figura central
    if (S.charge === 'boss') { cel(ell(0, -2, fw * 0.24, fw * 0.24), STEEL, { d: 4, h: 2, lw: 2.4, hatch: false }); ctx.fillStyle = '#ffffffaa'; ctx.beginPath(); ctx.arc(-3, -6, 3, 0, P * 2); ctx.fill(); }
    if (S.charge === 'mullet') cel(mullet(0, -3, fw * 0.3), BRASS, { d: 3, h: 1.6, lw: 2.4, hatch: false });
    if (S.charge === 'rune') {
      ctx.save(); ctx.shadowColor = S.glow; ctx.shadowBlur = 10; ctx.strokeStyle = '#bff6ff'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(0, -fh * 0.32); ctx.lineTo(0, fh * 0.28); ctx.moveTo(-fw * 0.2, -fh * 0.12); ctx.lineTo(0, fh * 0.02); ctx.lineTo(fw * 0.2, -fh * 0.12); ctx.moveTo(-fw * 0.16, fh * 0.16); ctx.lineTo(fw * 0.16, fh * 0.16); ctx.stroke(); ctx.restore();
    }
    ctx.restore();
    // rebites na borda
    if (!S.planks) for (const [x, y] of [[-w * 0.38, -h * 0.4], [w * 0.38, -h * 0.4], [-w * 0.4, h * 0.02], [w * 0.4, h * 0.02], [0, h * 0.42]]) rivet(x, y, 2);
    if (back) { ctx.beginPath(); heater(w + 4, h + 4)(); ctx.clip(); ctx.fillStyle = 'rgba(20,10,40,.2)'; ctx.fillRect(-w, -h, w * 2, h * 2); }
    ctx.restore();
  }

  // ====================================================================
  // Herói
  // ====================================================================
  const SKINS = {
    padrao: { name: 'Flistóvão Colombo', tabard: TINCT.azure, trim: TINCT.or, cape: TINCT.gules, steel: STEEL, mail: '#9aa6b8', skin: '#f0bd94', belt: '#6a3a1c', plume: TINCT.gules, charge: TINCT.or },
    gelo: { name: 'Abominável Flister das Neves', tabard: '#7fc6ee', trim: TINCT.argent, cape: '#e4f4ff', steel: tones('#cfe6fb'), mail: '#a9cbe6', skin: '#f0bd94', belt: '#4a6a8a', plume: 'ice', charge: TINCT.argent },
    vulcao: { name: 'Chama Flistinho', tabard: '#2c1c1e', trim: '#ff6a1a', cape: '#8a160c', steel: tones('#5b4644'), mail: '#4a3634', skin: '#f0bd94', belt: '#24120c', plume: 'fire', charge: '#ff8a2a' },
  };
  // braço com cotovelo: malha no braço, aço no antebraço, punho de latão
  function arm(x1, y1, x2, y2, bend, sk) {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, a = Math.atan2(y2 - y1, x2 - x1);
    const ex = mx + Math.cos(a + H2) * bend, ey = my + Math.sin(a + H2) * bend;
    cel(capsule(x1, y1, ex, ey, 6), sk.mail, { d: 3, h: 1.6, hatch: false });
    cel(capsule(ex, ey, x2, y2, 6.4), sk.steel, { d: 3, h: 1.6, hatch: false });
    cel(ell(ex, ey, 6.5, 6.5), BRASS, { d: 2, h: 1, lw: 2.2, hatch: false });
  }
  function drawHero(o) {
    const sk = SKINS[o.skin || 'padrao'], t = o.t || 0, bL = o.bL || 0, bR = o.bR || 0;
    const br = Math.sin(t * 2.6) * 1.2 * (1 - Math.max(bL, bR));
    ctx.save();
    ctx.fillStyle = 'rgba(20,8,24,.35)'; ctx.beginPath(); ctx.ellipse(0, 2, 46, 9, 0, 0, P * 2); ctx.fill();
    ctx.rotate(Math.max(bL, bR) * 0.12);
    // capa (atrás de tudo)
    cel(() => { ctx.moveTo(-8, -110 + br); ctx.quadraticCurveTo(-30, -96, -40 - Math.sin(t * 3) * 3, -40); ctx.quadraticCurveTo(-30, -30, -22, -38); ctx.quadraticCurveTo(-16, -30, -8, -40); ctx.quadraticCurveTo(-2, -70, 8, -104 + br); ctx.closePath(); }, sk.cape, {
      extra: (tn) => { line(() => { ctx.moveTo(-14, -98); ctx.quadraticCurveTo(-26, -70, -28, -42); ctx.moveTo(-4, -96); ctx.quadraticCurveTo(-12, -70, -16, -44); }, 1.6, tn.deep); ctx.fillStyle = TINCT.or; ctx.fillRect(-60, -42, 80, 0); },
    });
    line(() => { ctx.moveTo(-40 - Math.sin(t * 3) * 3, -40); ctx.quadraticCurveTo(-30, -30, -22, -38); ctx.quadraticCurveTo(-16, -30, -8, -40); }, 4.5, sk.trim);
    // braço e escudo de trás (esquerdo)
    {
      const sx = -34 + bL * 104, sy = -84 - bL * 10 + br;
      arm(-4, -102 + br, sx + 10, sy + 2, 6 + bL * 4, sk);
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(-0.14 + bL * 0.3); drawShield(o.shieldL || 'ferro', 50, 62, t, bL < 0.35); ctx.restore();
    }
    // pernas
    const leg = (x, a) => {
      ctx.save(); ctx.translate(x, -56); ctx.rotate(a);
      cel(capsule(0, 0, 0, 30, 8), sk.mail, { d: 4, h: 2, hatch: false });
      cel(capsule(0, 26, 0, 48, 7.5), sk.steel, { d: 4, h: 2, hatch: false, spec: () => ctx.rect(-4.5, 28, 2.2, 16) });
      cel(() => { ctx.moveTo(-8, 46); ctx.lineTo(8, 46); ctx.quadraticCurveTo(20, 48, 21, 56); ctx.lineTo(-9, 56); ctx.closePath(); }, sk.steel, { d: 3, h: 1.6, hatch: false });
      cel(ell(0, 28, 7, 6), BRASS, { d: 2.5, h: 1.4, lw: 2.2, hatch: false });
      ctx.restore();
    };
    const step = o.step || 0;
    leg(-8, -0.1 - step * 0.3 - bR * 0.2); leg(9, 0.06 + step * 0.3 + bR * 0.25);
    ctx.save(); ctx.translate(0, br * 0.7);
    // fraldão de malha
    cel(() => { ctx.moveTo(-20, -66); ctx.lineTo(22, -66); ctx.lineTo(26, -42); ctx.quadraticCurveTo(2, -36, -22, -42); ctx.closePath(); }, sk.mail, {
      extra: (tn) => { ctx.strokeStyle = tn.lo; ctx.lineWidth = 1; ctx.beginPath(); for (let y = -62; y < -38; y += 4) for (let x = -22; x < 26; x += 5) { ctx.moveTo(x + ((y / 4) % 2) * 2.5, y); ctx.arc(x + ((y / 4) % 2) * 2.5, y, 1.8, P, 0); } ctx.stroke(); },
    });
    // tabardo
    cel(() => { ctx.moveTo(-18, -110); ctx.quadraticCurveTo(2, -114, 22, -110); ctx.lineTo(26, -50); ctx.lineTo(14, -40); ctx.lineTo(2, -48); ctx.lineTo(-10, -40); ctx.lineTo(-22, -50); ctx.closePath(); }, sk.tabard, {
      extra: () => {
        // orla e figura: os dois escudos cruzados
        line(() => { ctx.moveTo(-18, -110); ctx.quadraticCurveTo(2, -114, 22, -110); ctx.lineTo(26, -50); ctx.lineTo(14, -40); ctx.lineTo(2, -48); ctx.lineTo(-10, -40); ctx.lineTo(-22, -50); ctx.closePath(); }, 5, sk.trim);
        for (const [x, r] of [[-3, -0.35], [9, 0.35]]) { ctx.save(); ctx.translate(x, -82); ctx.rotate(r); cel(heater(13, 16), sk.charge, { d: 2, h: 1, lw: 1.6, hatch: false }); ctx.restore(); }
      },
    });
    // cinto
    cel(() => ctx.rect(-22, -66, 48, 8), sk.belt, { d: 3, h: 1.4, lw: 2.4, hatch: false });
    cel(() => ctx.rect(-1, -68, 10, 12), BRASS, { d: 2, h: 1.2, lw: 2, hatch: false });
    // ombreira de trás
    cel(() => { ctx.moveTo(-22, -100); ctx.quadraticCurveTo(-18, -118, 0, -114); ctx.quadraticCurveTo(-6, -100, -20, -94); ctx.closePath(); }, sk.steel, { d: 3, h: 2, hatch: false });
    // cabeça: gorjal, rosto, elmo, penacho
    cel(() => ctx.rect(-7, -122, 20, 12), sk.mail, { d: 2.5, h: 1.2, lw: 2.6, hatch: false });
    cel(ell(8, -134, 15, 16), sk.skin, { d: 4, h: 2, hatch: false });
    // olhos decididos
    ctx.fillStyle = INK; for (const ex of [3, 15]) { ctx.beginPath(); ctx.ellipse(ex, -133, 2.6, 3.4, 0, 0, P * 2); ctx.fill(); }
    ctx.fillStyle = '#fff'; for (const ex of [2.2, 14.2]) { ctx.beginPath(); ctx.arc(ex, -134.4, 1, 0, P * 2); ctx.fill(); }
    line(() => { ctx.moveTo(-1, -140); ctx.lineTo(6, -138); ctx.moveTo(12, -138.5); ctx.lineTo(19, -141); }, 2.4);
    line(() => { ctx.moveTo(6, -124); ctx.quadraticCurveTo(10, -122.5, 14, -124.5); }, 1.8);
    // penacho / crista da skin
    if (sk.plume === 'ice') {
      for (const [x, y, a, l] of [[-12, -154, -2.4, 22], [-2, -160, -1.9, 24], [10, -158, -1.4, 20], [-18, -144, -2.8, 16]]) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); cel(poly([[0, -5], [l, 0], [0, 5]]), '#cfefff', { d: 2.5, h: 1.6, lw: 2.4, hatch: false }); ctx.restore(); }
    } else if (sk.plume === 'fire') {
      for (const [x, y, a, l, c] of [[-10, -154, -2.5, 30, '#ff5a1a'], [0, -158, -2.0, 34, '#ffb02a'], [-16, -146, -2.8, 24, '#ff8a1a']]) flameTuft(x, y, a + Math.sin(t * 9 + x) * 0.06, l, 6, c);
    } else {
      cel(() => { ctx.moveTo(-2, -156); ctx.bezierCurveTo(6, -186, -30, -184, -44, -166 + Math.sin(t * 3) * 2); ctx.bezierCurveTo(-36, -170, -26, -168, -20, -160); ctx.bezierCurveTo(-30, -158, -36, -150, -40, -140); ctx.bezierCurveTo(-22, -150, -14, -152, -8, -150); ctx.closePath(); }, sk.plume, {
        extra: (tn) => line(() => { ctx.moveTo(-4, -164); ctx.quadraticCurveTo(-20, -176, -36, -168); ctx.moveTo(-10, -158); ctx.quadraticCurveTo(-24, -160, -34, -150); }, 1.4, tn.deep),
      });
    }
    // elmo aberto com nasal
    cel(() => { ctx.moveTo(-20, -130); ctx.bezierCurveTo(-24, -170, 30, -172, 26, -140); ctx.lineTo(22, -142); ctx.quadraticCurveTo(10, -148, -2, -144); ctx.lineTo(-4, -122); ctx.quadraticCurveTo(-14, -118, -20, -130); ctx.closePath(); }, sk.steel, {
      spec: () => { ctx.moveTo(-12, -150); ctx.quadraticCurveTo(-6, -162, 6, -163); ctx.lineTo(4, -160); ctx.quadraticCurveTo(-4, -158, -9, -148); ctx.closePath(); },
      extra: () => { cel(() => { ctx.moveTo(-22, -140); ctx.quadraticCurveTo(2, -150, 27, -146); ctx.lineTo(26, -140); ctx.quadraticCurveTo(2, -144, -21, -134); ctx.closePath(); }, BRASS, { d: 2, h: 1.2, lw: 1.8, hatch: false }); },
    });
    cel(() => ctx.rect(7.5, -146, 4.5, 18), sk.steel, { d: 1.6, h: 1, lw: 2.2, hatch: false });
    rivet(-12, -136, 1.8); rivet(-4, -127, 1.6);
    ctx.restore();
    // ombreira e braço da frente (direito) com o escudo
    cel(() => { ctx.moveTo(4, -104); ctx.quadraticCurveTo(8, -122, 28, -114); ctx.quadraticCurveTo(30, -100, 18, -94); ctx.closePath(); }, sk.steel, { d: 3.5, h: 2, hatch: false, extra: () => line(() => { ctx.moveTo(10, -112); ctx.quadraticCurveTo(18, -114, 26, -108); }, 1.4) });
    {
      const sx = 34 + bR * 52, sy = -80 - bR * 10 + br;
      arm(14, -102 + br, sx - 4, sy + 2, 8 - bR * 2, sk);
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(0.08 - bR * 0.2); drawShield(o.shieldR || 'ouro', 54, 66, t, false); ctx.restore();
    }
    ctx.restore();
  }

  // escudeiro: menor, sem penacho, broquel redondo
  function drawSquire(t, ph) {
    const b = Math.abs(Math.sin(t * 6 + ph)) * 3;
    ctx.save(); ctx.translate(0, -b);
    ctx.fillStyle = 'rgba(20,8,24,.3)'; ctx.beginPath(); ctx.ellipse(0, 2 + b, 22, 5, 0, 0, P * 2); ctx.fill();
    for (const x of [-5, 5]) cel(capsule(x, -26, x + 1, -4, 4.5), STEEL, { d: 2, h: 1, lw: 2.6, hatch: false });
    cel(() => { ctx.moveTo(-11, -52); ctx.lineTo(13, -52); ctx.lineTo(15, -24); ctx.lineTo(-13, -24); ctx.closePath(); }, TINCT.azure, { d: 3, h: 1.6, lw: 2.8, hatch: false, extra: () => cel(heater(8, 10), TINCT.or, { d: 1, h: 0, lw: 1.2, hatch: false }) });
    cel(ell(3, -62, 10, 11), '#f0bd94', { d: 2.5, h: 1.2, lw: 2.8, hatch: false });
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(1, -62, 1.7, 0, P * 2); ctx.arc(8, -62, 1.7, 0, P * 2); ctx.fill();
    cel(() => { ctx.moveTo(-11, -62); ctx.bezierCurveTo(-12, -80, 18, -80, 15, -64); ctx.lineTo(-11, -60); ctx.closePath(); }, STEEL, { d: 2.5, h: 1.4, lw: 2.8, hatch: false });
    cel(ell(14, -36, 10, 10), STEEL, { d: 3, h: 1.6, lw: 2.8, hatch: false, extra: () => { cel(ell(14, -36, 5.5, 5.5), TINCT.gules, { d: 1.5, h: 1, lw: 1.4, hatch: false }); } });
    ctx.restore();
  }

  // ====================================================================
  // Bestiário (olhando para a esquerda; c = cor da criatura)
  // ====================================================================
  function angryEyes(pts, r, iris) {
    for (const [x, y] of pts) {
      cel(ell(x, y, r, r * 0.86), '#fff8ec', { d: 2, h: 0, lw: 2.4, hatch: false });
      ctx.fillStyle = iris || '#ffd02a'; ctx.beginPath(); ctx.arc(x - r * 0.28, y + r * 0.08, r * 0.55, 0, P * 2); ctx.fill();
      ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(x - r * 0.32, y + r * 0.08, r * 0.16, r * 0.46, 0, 0, P * 2); ctx.fill();
      line(() => { ctx.moveTo(x - r * 1.1, y - r * 1.25); ctx.lineTo(x + r * 1.0, y - r * 0.55); }, 3);
    }
  }
  const SHAPES = {
    // Gosma: uma "gota" heráldica de ponta enrolada, com coisas engolidas dentro
    slime(c, t) {
      const q = Math.sin(t * 4) * 0.05, w = 64 * (1 + q), h = 60 * (1 - q);
      flameTuft(4, -h * 1.5, -2.2 + Math.sin(t * 3) * 0.06, 30, 9, c, { lw: 3 });
      const body = () => { ctx.moveTo(-w, -4); ctx.bezierCurveTo(-w * 1.02, -h * 1.25, -w * 0.5, -h * 1.66, 2, -h * 1.62); ctx.bezierCurveTo(w * 0.5, -h * 1.6, w * 1.02, -h * 1.2, w, -4); ctx.quadraticCurveTo(0, 6, -w, -4); ctx.closePath(); };
      cel(body, c, {
        d: 11, h: 5,
        extra: (tn) => {
          ctx.globalAlpha = 0.6;
          cel(ell(30, -h * 1.0, 9, 9), BRASS, { d: 2, h: 1, lw: 1.8, hatch: false }); // moeda engolida
          ctx.save(); ctx.translate(26, -h * 0.42); ctx.rotate(-0.6); cel(capsule(-12, 0, 12, 0, 3), '#efe6d2', { d: 1.5, h: 0.8, lw: 1.6, hatch: false }); for (const x of [-12, 12]) for (const y of [-2.5, 2.5]) cel(ell(x, y, 3.2, 3.2), '#efe6d2', { d: 0, h: 0, lw: 1.4, hatch: false }); ctx.restore(); // osso
          ctx.globalAlpha = 1;
          ctx.fillStyle = tn.hi; for (const [x, y, r] of [[w * 0.62, -h * 0.7, 3.5], [w * 0.5, -h * 1.25, 2.5], [-w * 0.1, -h * 0.2, 2.5]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, P * 2); ctx.fill(); }
          ctx.fillStyle = '#ffffffd8'; ctx.beginPath(); ctx.ellipse(-w * 0.5, -h * 1.12, 6, 15, 0.6, 0, P * 2); ctx.fill(); ctx.beginPath(); ctx.arc(-w * 0.7, -h * 0.78, 3.4, 0, P * 2); ctx.fill();
        },
      });
      angryEyes([[-34, -h * 0.98], [-10, -h * 1.02]], 9.5);
      cel(() => { ctx.moveTo(-38, -h * 0.56); ctx.quadraticCurveTo(-22, -h * 0.68, -4, -h * 0.58); ctx.quadraticCurveTo(-20, -h * 0.24, -38, -h * 0.56); ctx.closePath(); }, '#3a0a1a', { d: 2, h: 0, lw: 2.6, hatch: false, extra: () => { ctx.fillStyle = '#fff6e0'; ctx.beginPath(); for (const x of [-31, -21, -12]) { ctx.moveTo(x - 3, -h * 0.64); ctx.lineTo(x, -h * 0.52); ctx.lineTo(x + 3, -h * 0.64); } ctx.fill(); ctx.fillStyle = '#ff7a9a'; ctx.beginPath(); ctx.ellipse(-20, -h * 0.4, 7, 3, 0, 0, P * 2); ctx.fill(); } });
    },
    // Lobo: fera heráldica de juba em cachos, língua de goles (lampassado) e garras de ouro (armado)
    beast(c, t) {
      const st = Math.sin(t * 6) * 3, tn = tones(c), dk = shade(c, -0.2), ruff = mix(shade(c, 0.22), '#fff0d8', 0.12);
      // cauda: três mechas em chama subindo
      for (const [a, l, w2] of [[-1.0, 50, 10], [-0.62, 42, 8], [-1.38, 36, 7]]) flameTuft(56, -66, a + Math.sin(t * 5) * 0.08, l, w2, dk);
      // perna traseira (jarrete dobrado) e dianteira do lado de lá
      const hind = (x, y, k, col) => { cel(capsule(x, y, x + 12, y + 24, 7.5), col, { d: 3, h: 1.4, hatch: false }); cel(capsule(x + 12, y + 24, x + 4 + k, -6, 6.5), col, { d: 3, h: 1.4, hatch: false }); clawFoot(x + 4 + k, -2); };
      const fore = (x, k, col) => { cel(() => { ctx.moveTo(x - 9, -48); ctx.lineTo(x + 9, -48); ctx.lineTo(x + 6 + k, -8); ctx.lineTo(x - 6 + k, -8); ctx.closePath(); }, col, { d: 3, h: 1.4, hatch: false }); clawFoot(x + k, -2); };
      hind(36, -46, st * 0.4, tn.lo); fore(-14, -st * 0.4, tn.lo);
      // corpo
      cel(() => { ctx.moveTo(-38, -56); ctx.bezierCurveTo(-40, -90, -6, -96, 16, -88); ctx.bezierCurveTo(40, -82, 66, -82, 66, -58); ctx.bezierCurveTo(66, -38, 50, -34, 34, -36); ctx.bezierCurveTo(14, -38, -6, -34, -22, -38); ctx.bezierCurveTo(-32, -40, -38, -46, -38, -56); ctx.closePath(); }, c, {
        d: 9, h: 4,
        extra: (k) => line(() => { ctx.moveTo(30, -76); ctx.bezierCurveTo(48, -78, 56, -62, 50, -46); ctx.moveTo(12, -42); ctx.quadraticCurveTo(16, -52, 10, -60); ctx.moveTo(0, -42); ctx.quadraticCurveTo(2, -48, -2, -54); }, 1.7, k.deep),
      });
      hind(48, -48, -st * 0.4, c); fore(-28, st * 0.4, c);
      // gola de cachos (vírgulas heráldicas), mais clara que o corpo
      const curl = (x, y, r, rot) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
        cel(() => { ctx.moveTo(0, -r); ctx.arc(0, 0, r, -H2, H2 + 0.5, false); ctx.quadraticCurveTo(r * 1.5, r * 1.5, r * 2.5, r * 0.7); ctx.quadraticCurveTo(r * 1.3, r * 0.1, r * 0.3, -r); ctx.closePath(); }, ruff, { d: 3, h: 1.6, lw: 2.6, hatch: false, extra: (k) => line(() => ctx.arc(-r * 0.05, 0, r * 0.45, -P * 0.9, P * 0.6), 1.8, k.lo) });
        ctx.restore();
      };
      for (const [x, y, r, rot] of [[-2, -92, 10, 0.4], [-16, -100, 10, 0.1], [8, -76, 10, 1.0], [2, -58, 10, 1.5], [-12, -46, 9, 2.1], [-30, -102, 9, -0.2], [-26, -44, 8, 2.6]]) curl(x, y + Math.sin(t * 4 + x) * 0.8, r, rot);
      // cabeça
      cel(() => { ctx.moveTo(-70, -106); ctx.lineTo(-60, -134); ctx.lineTo(-48, -108); ctx.closePath(); }, c, { d: 3, h: 1.6, hatch: false, extra: () => { ctx.fillStyle = '#e8a0a8'; ctx.beginPath(); ctx.moveTo(-66, -110); ctx.lineTo(-60, -126); ctx.lineTo(-54, -110); ctx.fill(); } });
      cel(ell(-46, -86, 28, 25), c, { d: 7, h: 3.5 });
      cel(() => { ctx.moveTo(-56, -94); ctx.quadraticCurveTo(-94, -100, -104, -86); ctx.lineTo(-98, -76); ctx.quadraticCurveTo(-80, -78, -58, -74); ctx.closePath(); }, shade(c, 0.12), { d: 3, h: 1.6, hatch: false });
      cel(() => { ctx.moveTo(-60, -72); ctx.quadraticCurveTo(-82, -72, -96, -68); ctx.quadraticCurveTo(-90, -56, -62, -58); ctx.closePath(); }, shade(c, -0.05), { d: 3, h: 1, hatch: false });
      cel(() => { ctx.moveTo(-84, -70); ctx.quadraticCurveTo(-96, -66, -102, -52); ctx.quadraticCurveTo(-96, -48, -92, -56); ctx.quadraticCurveTo(-88, -64, -78, -66); ctx.closePath(); }, TINCT.gules, { d: 2, h: 1, lw: 2.4, hatch: false });
      const teeth = () => { for (const x of [-94, -84, -74]) { ctx.moveTo(x - 3, -76); ctx.lineTo(x, -68); ctx.lineTo(x + 3, -76); } };
      ctx.fillStyle = '#fff'; ctx.beginPath(); teeth(); ctx.fill(); line(teeth, 1.2);
      cel(ell(-102, -90, 5, 4), INK, { d: 0, h: 0, lw: 0 });
      angryEyes([[-60, -94]], 7);
      // bochecha de cachos
      curl(-36, -70, 8, 2.9);
    },
    // Goblin: saqueador com escudo de tábuas roubado e clava cravejada
    goblin(c, t) {
      const b = Math.sin(t * 5) * 2, sw = Math.sin(t * 4) * 0.3, tn = tones(c);
      for (const x of [-18, 10]) { cel(capsule(x, -40, x - 2, -6, 7), tn.lo, { d: 3, h: 1.4, hatch: false }); cel(() => { ctx.moveTo(x - 14, 0); ctx.quadraticCurveTo(x - 12, -10, x + 4, -8); ctx.lineTo(x + 6, 0); ctx.closePath(); }, '#5a3418', { d: 2, h: 1, lw: 2.6, hatch: false }); }
      // clava
      ctx.save(); ctx.translate(26, -70 + b); ctx.rotate(-0.5 + sw);
      cel(capsule(0, 0, 0, -50, 5), '#8a5a2c', { d: 3, h: 1.4, hatch: false });
      cel(ell(0, -58, 12, 16), '#6e4220', { d: 4, h: 2 });
      for (const [px, py] of [[-12, -62], [11, -54], [-3, -74], [8, -68]]) cel(poly([[px, py - 3], [px + (px < 0 ? -7 : 7), py], [px, py + 3]]), STEEL, { d: 1, h: 0.6, lw: 1.6, hatch: false });
      ctx.restore();
      // corpo com gibão de couro costurado
      cel(() => { ctx.moveTo(-28, -84 + b); ctx.quadraticCurveTo(0, -92 + b, 28, -84 + b); ctx.lineTo(30, -40); ctx.quadraticCurveTo(0, -32, -30, -40); ctx.closePath(); }, '#9a6634', {
        extra: (k) => { line(() => { ctx.moveTo(-2, -86 + b); ctx.lineTo(-2, -38); }, 1.6, k.deep); ctx.strokeStyle = '#f2e2c0'; ctx.lineWidth = 1.4; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(-24, -80 + b); ctx.quadraticCurveTo(-26, -60, -24, -42); ctx.moveTo(22, -80 + b); ctx.quadraticCurveTo(24, -60, 22, -42); ctx.stroke(); ctx.setLineDash([]); },
      });
      cel(() => ctx.rect(-30, -52 + b, 60, 7), '#4a2a14', { d: 2, h: 1, lw: 2.2, hatch: false });
      cel(() => ctx.rect(-5, -54 + b, 10, 11), BRASS, { d: 2, h: 1, lw: 2, hatch: false });
      // escudo de tábuas na frente
      ctx.save(); ctx.translate(-34, -58 + b); ctx.rotate(0.12);
      cel(ell(0, 0, 20, 22), '#a8743a', { d: 5, h: 2.5, extra: (k) => { ctx.strokeStyle = k.deep; ctx.lineWidth = 1.5; ctx.beginPath(); for (const x of [-9, 0, 9]) { ctx.moveTo(x, -24); ctx.lineTo(x, 24); } ctx.stroke(); } });
      cel(ell(0, 0, 6, 6), STEEL, { d: 2, h: 1, lw: 2, hatch: false });
      line(() => { ctx.moveTo(8, -18); ctx.lineTo(14, -10); ctx.lineTo(10, -6); }, 2.2); // dente da batalha
      ctx.restore();
      // cabeça
      cel(poly([[-26, -112 + b], [-64, -130 + b], [-30, -96 + b]]), c, { d: 4, h: 2, hatch: false, extra: () => { ctx.fillStyle = '#e88a90'; ctx.beginPath(); ctx.moveTo(-32, -110 + b); ctx.lineTo(-54, -124 + b); ctx.lineTo(-32, -102 + b); ctx.fill(); } });
      cel(poly([[20, -114 + b], [52, -132 + b], [24, -96 + b]]), c, { d: 4, h: 2, hatch: false });
      cel(ell(-4, -106 + b, 30, 26), c, { d: 7, h: 3.5 });
      cel(ell(-30, -100 + b, 9, 7), shade(c, -0.06), { d: 2, h: 1, lw: 2.6, hatch: false });
      angryEyes([[-20, -112 + b], [0, -113 + b]], 6.5, '#ff4a2a');
      cel(() => { ctx.moveTo(-24, -92 + b); ctx.quadraticCurveTo(-10, -84 + b, 6, -92 + b); ctx.quadraticCurveTo(-8, -78 + b, -24, -92 + b); ctx.closePath(); }, '#3a0a1a', { d: 1.5, h: 0, lw: 2.4, hatch: false, extra: () => { ctx.fillStyle = TINCT.or; ctx.fillRect(-10, -92 + b, 6, 6); ctx.fillStyle = '#fff6e0'; ctx.fillRect(-18, -92 + b, 5, 5); ctx.fillRect(-1, -92 + b, 4, 5); } });
    },
    // Morcego: asas recortadas com nervuras, tufos em chama nas orelhas
    bat(c, t) {
      const fy = -120 + Math.sin(t * 3) * 10, flap = Math.sin(t * 12) * 0.5, tn = tones(c);
      ctx.save(); ctx.translate(0, fy);
      for (const s of [1, -1]) {
        ctx.save(); ctx.scale(s, 1); ctx.rotate(flap * 0.5);
        const wing = () => { ctx.moveTo(10, -8); ctx.quadraticCurveTo(48, -60, 98, -34); ctx.quadraticCurveTo(84, -16, 90, 4); ctx.quadraticCurveTo(70, -6, 62, 12); ctx.quadraticCurveTo(46, 0, 34, 18); ctx.quadraticCurveTo(22, 6, 10, 12); ctx.closePath(); };
        cel(wing, s > 0 ? tn.lo : shade(c, -0.36), { d: 6, h: 3, extra: (k) => line(() => { ctx.moveTo(14, -4); ctx.lineTo(92, 0); ctx.moveTo(14, 0); ctx.lineTo(62, 10); ctx.moveTo(14, 3); ctx.lineTo(34, 16); ctx.moveTo(14, -6); ctx.quadraticCurveTo(50, -50, 96, -32); }, 2, k.deep) });
        ctx.restore();
      }
      flameTuft(-14, -24, -2.0, 22, 6, shade(c, -0.1)); flameTuft(14, -24, -1.15, 22, 6, shade(c, -0.1));
      cel(ell(0, 0, 26, 30), c, { d: 7, h: 3.5, extra: (k) => { cel(ell(2, 10, 14, 16), shade(c, 0.28), { d: 3, h: 0, lw: 0, hatch: false }); } });
      angryEyes([[-12, -6], [8, -6]], 6, '#ff3a2a');
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-10, 8); ctx.lineTo(-7, 20); ctx.lineTo(-4, 8); ctx.moveTo(2, 8); ctx.lineTo(5, 20); ctx.lineTo(8, 8); ctx.fill();
      line(() => { ctx.moveTo(-10, 8); ctx.lineTo(-7, 20); ctx.lineTo(-4, 8); ctx.moveTo(2, 8); ctx.lineTo(5, 20); ctx.lineTo(8, 8); }, 1.6);
      for (const x of [-10, 10]) { cel(capsule(x, 26, x - 2, 38, 3.2), tn.lo, { d: 1, h: 0.6, lw: 2.2, hatch: false }); for (const k of [-3, 0, 3]) cel(poly([[x - 2 + k, 40], [x - 3 + k, 46], [x + k, 40]]), TINCT.or, { d: 0, h: 0, lw: 1.4, hatch: false }); }
      ctx.restore();
    },
  };
  function clawFoot(x, y) {
    cel(ell(x, y - 2, 10, 6), '#3a2a2a', { d: 2, h: 1, lw: 2.4, hatch: false });
    for (const k of [-7, -2, 3]) cel(poly([[x + k, y - 1], [x + k - 6, y + 3], [x + k + 2, y + 2]]), TINCT.or, { d: 0, h: 0, lw: 1.4, hatch: false });
  }
  const TOPS = { slime: 118, beast: 128, goblin: 132, bat: 176 };
  function drawMonster(shape, c, t, o = {}) {
    const s = o.size || 1;
    ctx.save();
    ctx.fillStyle = 'rgba(20,8,24,.38)'; ctx.beginPath(); ctx.ellipse(0, 2, 62 * s, 10 * s, 0, 0, P * 2); ctx.fill();
    if (o.boss) {
      // estandarte de chefe: flâmula preta com caveira
      ctx.save(); ctx.translate(0, -TOPS[shape] * s - 40);
      cel(() => ctx.rect(-2, -30, 4, 62), BRASS, { d: 1.5, h: 1, lw: 2, hatch: false });
      cel(() => { ctx.moveTo(2, -28); ctx.lineTo(40, -28); ctx.lineTo(32, -14); ctx.lineTo(40, 0); ctx.lineTo(2, 0); ctx.closePath(); }, TINCT.sable, { d: 3, h: 1.6, lw: 2.6, hatch: false, extra: () => { cel(ell(19, -16, 7, 6.5), TINCT.argent, { d: 1.5, h: 0.8, lw: 1.4, hatch: false }); ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(16.5, -16, 1.8, 0, P * 2); ctx.arc(21.5, -16, 1.8, 0, P * 2); ctx.fill(); } });
      ctx.restore();
    }
    ctx.scale(s, s);
    SHAPES[shape](c, t);
    ctx.restore();
  }

  // ====================================================================
  // Bioma: Campos Verdejantes como uma tapeçaria
  // ====================================================================
  const W = 900, H = 440, GROUND = 368;
  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
  function drawFields(X0, Y0, X1, Y1, t) {
    const R = rng(7), SW = X1 - X0;
    // céu em faixas de esmalte
    const bands = ['#2f7fe0', '#3f93ec', '#58a8f2', '#7cc0f6', '#a6d8fa', '#cdeefe'];
    const top = Math.min(Y0, 0), step = (GROUND - 150 - top) / bands.length;
    bands.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(X0, top + i * step, SW, step + 1 + (i === bands.length - 1 ? 200 : 0)); });
    // sol em esplendor: raios alternados retos e ondulados
    ctx.save(); ctx.translate(720, 78);
    for (let i = 0; i < 16; i++) {
      ctx.save(); ctx.rotate((i * P) / 8 + t * 0.05);
      if (i % 2) cel(() => { ctx.moveTo(30, -5); ctx.lineTo(70, 0); ctx.lineTo(30, 5); ctx.closePath(); }, TINCT.or, { d: 0, h: 0, lw: 2.2 });
      else cel(() => { ctx.moveTo(30, -5); ctx.bezierCurveTo(44, -12, 52, 6, 64, -2); ctx.lineTo(66, 2); ctx.bezierCurveTo(52, 10, 44, -6, 30, 5); ctx.closePath(); }, '#ffd560', { d: 0, h: 0, lw: 2.2 });
      ctx.restore();
    }
    cel(ell(0, 0, 30, 30), TINCT.or, { d: 6, h: 3, lw: 3, hatch: false });
    ctx.restore();
    // nuvens em faixas com contorno embaixo
    for (const [cx, cy, rw] of [[180, 74, 120], [420, 46, 90], [560, 112, 150], [880, 150, 110], [40, 160, 90]]) {
      ctx.fillStyle = '#f4fbff'; ctx.beginPath(); ctx.moveTo(cx - rw, cy); for (let k = 0; k <= 6; k++) { const x = cx - rw + (k * rw) / 3; ctx.arc(x, cy, 10 + (k % 3) * 6, P, 0); } ctx.lineTo(cx + rw, cy + 8); ctx.lineTo(cx - rw, cy + 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#bfdcf2'; ctx.fillRect(cx - rw, cy + 4, rw * 2 + 12, 5);
      line(() => { ctx.moveTo(cx - rw, cy + 9); ctx.lineTo(cx + rw + 12, cy + 9); }, 1.8, '#5a86b0');
    }
    // colinas distantes com castelo
    const far = '#8ec4a8', farLo = '#74ad94';
    ctx.fillStyle = far; ctx.beginPath(); ctx.moveTo(X0, GROUND);
    for (let x = X0; x <= X1 + 10; x += 10) ctx.lineTo(x, GROUND - 150 + Math.sin(x * 0.006 + 1) * 26 + Math.sin(x * 0.017) * 9);
    ctx.lineTo(X1 + 10, GROUND); ctx.closePath(); ctx.fill();
    // castelo no morro (à esquerda, longe dos lutadores)
    ctx.save(); ctx.translate(96, GROUND - 168);
    const cst = '#a7b9c9', cstLo = '#8094aa';
    const tower = (x, w, h) => { ctx.fillStyle = cst; ctx.fillRect(x, -h, w, h); ctx.fillStyle = cstLo; ctx.fillRect(x + w * 0.62, -h, w * 0.38, h); for (let k = 0; k < w; k += 6) { ctx.fillStyle = cst; ctx.fillRect(x + k, -h - 5, 3.5, 5); } ctx.fillStyle = '#4a5a70'; ctx.fillRect(x + w / 2 - 1.5, -h * 0.6, 3, 6); };
    tower(-26, 18, 44); tower(18, 18, 52); ctx.fillStyle = cst; ctx.fillRect(-10, -30, 30, 30); ctx.fillStyle = cstLo; ctx.fillRect(10, -30, 10, 30);
    for (const [x, h] of [[-17, 49], [27, 57]]) { ctx.strokeStyle = '#4a5a70'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, -h); ctx.lineTo(x, -h - 16); ctx.stroke(); ctx.fillStyle = TINCT.gules; ctx.beginPath(); ctx.moveTo(x, -h - 16); ctx.lineTo(x + 12 + Math.sin(t * 4 + x) * 2, -h - 12); ctx.lineTo(x, -h - 8); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = farLo; ctx.beginPath(); ctx.moveTo(X0, GROUND);
    for (let x = X0; x <= X1 + 10; x += 10) ctx.lineTo(x, GROUND - 118 + Math.sin(x * 0.008 + 3) * 18);
    ctx.lineTo(X1 + 10, GROUND); ctx.closePath(); ctx.fill();
    // colina do meio: retalhos de plantação com padrão em losangos e sebes
    const midY = (x) => GROUND - 86 + Math.sin(x * 0.009 + 0.6) * 22 + Math.sin(x * 0.023) * 6;
    const midPath = () => { ctx.moveTo(X0 - 10, GROUND); for (let x = X0 - 10; x <= X1 + 10; x += 8) ctx.lineTo(x, midY(x)); ctx.lineTo(X1 + 10, GROUND); ctx.closePath(); };
    cel(midPath, '#62b04a', {
      d: 0, h: 0, lw: 2.4,
      extra: () => {
        const patches = ['#6fbd52', '#86c44e', '#58a442', '#a8c65a', '#6fbd52'];
        let x = X0 - 10; let i = 0;
        while (x < X1) { const w = 80 + R() * 90; ctx.fillStyle = patches[i++ % patches.length]; ctx.beginPath(); ctx.moveTo(x, GROUND); ctx.lineTo(x + 18, GROUND - 120); ctx.lineTo(x + w + 18, GROUND - 120); ctx.lineTo(x + w, GROUND); ctx.closePath(); ctx.fill();
          ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(30,70,20,.2)'; ctx.lineWidth = 1.4; ctx.beginPath(); for (let k = 0; k < w + 20; k += 8) { ctx.moveTo(x + k, GROUND); ctx.lineTo(x + k + 18, GROUND - 120); } ctx.stroke(); ctx.restore();
          line(() => { ctx.moveTo(x, GROUND); ctx.lineTo(x + 18, GROUND - 120); }, 4, '#2e6a26'); x += w; }
        // sombra em faixa na base da colina
        ctx.fillStyle = 'rgba(30,60,40,.28)'; ctx.beginPath(); ctx.moveTo(X0 - 10, GROUND); for (let x2 = X0 - 10; x2 <= X1 + 10; x2 += 8) ctx.lineTo(x2, midY(x2) + 34 + Math.sin(x2 * 0.02) * 6); ctx.lineTo(X1 + 10, GROUND); ctx.closePath(); ctx.fill();
      },
    });
    // árvores só nas bordas
    const tree = (x, y, s) => {
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
      cel(() => { ctx.moveTo(-6, 0); ctx.lineTo(-4, -40); ctx.lineTo(4, -40); ctx.lineTo(7, 0); ctx.closePath(); }, '#7a4a24', { d: 3, h: 1.4, hatch: false });
      const crown = () => { ctx.moveTo(-34, -50); ctx.arc(-18, -62, 20, P * 0.8, P * 1.6); ctx.arc(4, -84, 24, P * 1.1, P * 1.95); ctx.arc(24, -60, 20, P * 1.4, P * 0.25); ctx.quadraticCurveTo(0, -32, -34, -50); ctx.closePath(); };
      cel(crown, '#3f9a38', { d: 10, h: 5, extra: (k) => { ctx.fillStyle = k.hi; for (const [px, py] of [[-14, -74], [-2, -92], [8, -70], [-22, -60]]) { ctx.beginPath(); ctx.arc(px, py, 3.5, 0, P * 2); ctx.fill(); } ctx.fillStyle = TINCT.gules; for (const [px, py] of [[16, -62], [-6, -58], [2, -78]]) { ctx.beginPath(); ctx.arc(px, py, 3.2, 0, P * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke(); } } });
      ctx.restore();
    };
    tree(70, GROUND - 4, 1.05); tree(150, GROUND - 2, 0.8); tree(820, GROUND - 2, 1.1);
    // cerca e flâmula à direita
    ctx.save(); ctx.translate(770, GROUND);
    for (const x of [0, 34, 68]) cel(() => ctx.rect(x - 4, -40, 8, 42), '#8a5a2c', { d: 3, h: 1.4, lw: 2.6, hatch: false });
    for (const y of [-30, -16]) cel(() => ctx.rect(-6, y, 82, 6), '#a06a34', { d: 2.5, h: 1.2, lw: 2.4, hatch: false });
    cel(() => ctx.rect(84, -110, 5, 112), '#7a4a24', { d: 2, h: 1, lw: 2.4, hatch: false });
    const fl = Math.sin(t * 3) * 3;
    cel(() => { ctx.moveTo(89, -108); ctx.quadraticCurveTo(110, -104 + fl, 128, -106); ctx.lineTo(116, -94); ctx.lineTo(128, -82 + fl); ctx.quadraticCurveTo(110, -86, 89, -82); ctx.closePath(); }, TINCT.azure, { d: 4, h: 2, lw: 2.6, extra: () => cel(mullet(104, -95, 6), TINCT.or, { d: 1, h: 0.6, lw: 1.4, hatch: false }) });
    cel(ell(86.5, -112, 4, 4), BRASS, { d: 1.2, h: 0.8, lw: 1.8, hatch: false });
    ctx.restore();
    // chão: faixa de grama, trilha de terra, pedras e flores nas tinturas
    cel(() => ctx.rect(X0 - 10, GROUND - 10, SW + 20, Y1 - GROUND + 20), '#4fa832', {
      d: 0, h: 0, lw: 0,
      extra: () => {
        ctx.fillStyle = '#9a6a3a'; ctx.fillRect(X0 - 10, GROUND + 14, SW + 20, Y1 - GROUND);
        ctx.fillStyle = '#86582c'; for (let L = 0; L < 5; L++) { const y0 = GROUND + 40 + L * 30; ctx.beginPath(); ctx.moveTo(X0 - 10, Y1 + 10); for (let x = X0 - 10; x <= X1 + 12; x += 12) ctx.lineTo(x, y0 + Math.sin(x * 0.018 + L * 2) * 4); ctx.lineTo(X1 + 12, Y1 + 10); ctx.closePath(); ctx.globalAlpha = 0.5; ctx.fill(); ctx.globalAlpha = 1; }
        ctx.fillStyle = '#3c8a26'; ctx.fillRect(X0 - 10, GROUND + 6, SW + 20, 8);
        line(() => { ctx.moveTo(X0 - 10, GROUND + 14); ctx.lineTo(X1 + 10, GROUND + 14); }, 2.4);
        for (let i = 0; i < SW / 7; i++) { const x = X0 + R() * SW; ctx.strokeStyle = R() < 0.5 ? '#2e7a1e' : '#7ccc4a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, GROUND + 6); ctx.lineTo(x + (R() - 0.5) * 8, GROUND - 6 - R() * 10); ctx.stroke(); }
        for (let i = 0; i < SW / 14; i++) { const x = X0 + R() * SW, y = GROUND + 26 + R() * (Y1 - GROUND - 30), r = 2 + R() * 5; cel(ell(x, y, r, r * 0.62), '#8c8478', { d: 1.6, h: 0.8, lw: 1.3, hatch: false }); }
        for (let i = 0; i < SW / 22; i++) { const x = X0 + R() * SW; if (x > 200 && x < 740) continue; const c = [TINCT.or, TINCT.gules, TINCT.argent][i % 3]; cel(mullet(x, GROUND - 4 - R() * 6, 4.2, 5, 0.5), c, { d: 0, h: 0, lw: 1.3, hatch: false }); }
      },
    });
  }

  // ====================================================================
  // Efeitos
  // ====================================================================
  function hitStar(x, y, k, crit) { // estrela de impacto: aparece grande e encolhe
    const r = (crit ? 46 : 26) * (1.2 - k * 0.5);
    ctx.save(); ctx.globalAlpha = 1 - k * k;
    if (crit) { ctx.save(); ctx.translate(x, y); for (let i = 0; i < 12; i++) { ctx.rotate(P / 6); cel(() => { ctx.moveTo(r * 0.6, -4); ctx.lineTo(r * 1.75, 0); ctx.lineTo(r * 0.6, 4); ctx.closePath(); }, i % 2 ? '#ffd560' : '#ff8a2a', { d: 0, h: 0, lw: 2 }); } ctx.restore(); }
    cel(mullet(x, y, r, crit ? 8 : 6, 0.42, k * 0.6), crit ? '#ffcf3a' : '#fff4c0', { d: crit ? 6 : 3, h: 2, lw: crit ? 3 : 2.4, hatch: false });
    // estilhaços de latão
    for (let i = 0; i < (crit ? 9 : 5); i++) { const a = i * 2.3 + 0.4, dd = r * (0.9 + k * 1.6); ctx.save(); ctx.translate(x + Math.cos(a) * dd, y + Math.sin(a) * dd); ctx.rotate(a); cel(poly([[-5, -2], [6, 0], [-5, 2]]), BRASS, { d: 0, h: 0, lw: 1.4 }); ctx.restore(); }
    ctx.restore();
  }
  function coin(x, y, s, flip) { // moeda cunhada com o escudo
    ctx.save(); ctx.translate(x, y); ctx.scale(Math.max(0.15, Math.abs(Math.cos(flip))), 1);
    cel(ell(0, 0, 10 * s, 10 * s), BRASS, { d: 3, h: 1.6, lw: 2.4, hatch: false, extra: () => { line(() => ctx.arc(0, 0, 7 * s, 0, P * 2), 1.2, BRASS.lo); cel(heater(7 * s, 9 * s), BRASS, { d: 1.2, h: 0.8, lw: 1, hatch: false }); } });
    ctx.restore();
  }
  function stampNumber(x, y, text, size, kind) { // números estampados (os mesmos da versão A)
    const inks = { hit: ['#ffffff', '#e4eaf2', '#9aa8bc'], crit: ['#fff2b8', '#ffb030', '#d8401a'], gold: ['#fff8cc', '#ffd24a', '#c0800e'] }[kind];
    ctx.save(); ctx.translate(x, y); ctx.rotate(kind === 'crit' ? -0.08 : 0.02);
    ctx.font = `800 ${size}px "Barlow Condensed", sans-serif`; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    const lw = size * 0.24, dp = size * 0.1;
    ctx.fillStyle = INK; ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.strokeText(text, 0, dp); ctx.fillText(text, 0, dp); ctx.strokeText(text, 0, 0);
    const g = ctx.createLinearGradient(0, -size * 0.72, 0, 0); g.addColorStop(0, inks[0]); g.addColorStop(0.42, inks[1]); g.addColorStop(0.58, inks[1]); g.addColorStop(0.6, inks[2]); g.addColorStop(1, inks[2]);
    ctx.fillStyle = g; ctx.fillText(text, 0, 0); ctx.restore();
  }
  function spectralShields(cx, cy, t, n = 5) { // Escudo Giratório / tempestade de escudos
    for (let i = 0; i < n; i++) {
      const a = t * 2.4 + (i * P * 2) / n, x = cx + Math.cos(a) * 92, y = cy + Math.sin(a) * 34;
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(a) * 0.3); ctx.globalAlpha = 0.85;
      ctx.shadowColor = '#7fd0ff'; ctx.shadowBlur = 12;
      cel(heater(30, 38), tones('#4a8cff'), { d: 4, h: 2, lw: 2.6, hatch: false, extra: () => { line(heater(24, 31), 2.4, TINCT.or); cel(mullet(0, -2, 6), '#dff2ff', { d: 1, h: 0.6, lw: 1.2, hatch: false }); } });
      ctx.restore();
    }
  }

  // ====================================================================
  // Folha
  // ====================================================================
  function setup(id, w, h) {
    const cv = document.getElementById(id), dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + 'px'; cv.style.height = h + 'px';
    ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); return dpr;
  }
  function plate(w, h) { // fundo neutro das pranchas
    ctx.fillStyle = '#1b2440'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,.04)'; ctx.lineWidth = 1; ctx.beginPath(); for (let x = -h; x < w; x += 14) { ctx.moveTo(x, h); ctx.lineTo(x + h, 0); } ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(0, h - 40, w, 40);
  }
  function label(x, y, text, sub) {
    ctx.textAlign = 'center'; ctx.fillStyle = '#f3e3b0'; ctx.font = '700 15px "Barlow Condensed", sans-serif'; ctx.fillText(text.toUpperCase(), x, y);
    if (sub) { ctx.fillStyle = '#9fb0d0'; ctx.font = '500 12px Barlow, sans-serif'; ctx.fillText(sub, x, y + 15); }
  }
  const TIME = 1.3; // instante congelado (as animações dependem de t)

  function arena(id, cssW) {
    const cssH = Math.round(cssW * H / W);
    setup(id, cssW, cssH); const s = cssW / W; ctx.scale(s, s);
    drawFields(0, 0, W, H, TIME);
    // escudeiros, monstro, herói na escudada, efeitos e números
    for (const [x, ph] of [[700, 0], [742, 1.7]]) { ctx.save(); ctx.translate(x, GROUND + 8); ctx.scale(-1, 1); drawSquire(TIME, ph); ctx.restore(); }
    ctx.save(); ctx.translate(640, GROUND); drawMonster('beast', '#8a8f99', TIME, { size: 1 }); ctx.restore();
    ctx.save(); ctx.translate(402, GROUND); drawHero({ t: TIME, bR: 0.85, shieldL: 'ferro', shieldR: 'ouro' }); ctx.restore();
    spectralShields(300, GROUND - 90, TIME, 3);
    hitStar(560, GROUND - 78, 0.55, true);
    for (const [x, y, f] of [[610, 230, 0.3], [650, 214, 1.2], [690, 240, 2.1], [560, 250, 0.8]]) coin(x, y, 1, f);
    stampNumber(590, 170, 'CRÍTICO 1,27M', 34, 'crit');
    stampNumber(712, 226, '424K', 24, 'hit'); stampNumber(486, 200, '424K', 20, 'hit');
    stampNumber(560, 118, '+18,4K', 26, 'gold');
  }

  function heroes() {
    const w = 1100, h = 330; setup('cvHeroes', w, h); plate(w, h);
    const list = [['padrao', 0, 0, 'ferro', 'ouro', 'Flistóvão Colombo', 'padrão · descansando'], ['padrao', 0, 0.9, 'madeira', 'runico', 'Flistóvão Colombo', 'escudada com o direito'], ['gelo', 0, 0, 'ferro', 'ouro', 'Abominável Flister das Neves', 'skin de gelo'], ['vulcao', 0, 0, 'ferro', 'runico', 'Chama Flistinho', 'skin de fogo']];
    list.forEach(([sk, bL, bR, sL, sR, name, sub], i) => {
      const x = 150 + i * 268;
      ctx.save(); ctx.translate(x - (bR ? 40 : 0), 272); ctx.scale(1.4, 1.4); drawHero({ skin: sk, t: TIME + i, bL, bR, shieldL: sL, shieldR: sR }); ctx.restore();
      label(x, 310, name, sub);
    });
  }
  function shields() {
    const w = 1100, h = 210; setup('cvShields', w, h); plate(w, h);
    const list = ['madeira', 'ferro', 'ouro', 'runico'];
    list.forEach((k, i) => { const x = 150 + i * 268; ctx.save(); ctx.translate(x, 92); ctx.scale(1.9, 1.9); drawShield(k, 54, 66, TIME, false); ctx.restore(); label(x, 188, TIERS[k].name, ['tábuas e faixa de ferro', 'campo de ferro e umbo', 'partido: goles e blau, estrela de ouro', 'talhado: sable e púrpura, runa acesa'][i]); });
  }
  function monsters() {
    const w = 1100, h = 330; setup('cvMonsters', w, h); plate(w, h);
    const list = [['slime', '#6ad04a', 'Gosma', 'gota heráldica com coisas engolidas'], ['beast', '#8a8f99', 'Lobo Cinzento', 'lampassado de goles, armado de ouro'], ['goblin', '#7cb342', 'Goblin Saqueador', 'escudo roubado e clava cravejada'], ['bat', '#5b3f7a', 'Morcego Noturno', 'asas recortadas, orelhas em chama']];
    list.forEach(([sh, c, name, sub], i) => { const x = 150 + i * 268; ctx.save(); ctx.translate(x + 10, 262); ctx.scale(1.25, 1.25); drawMonster(sh, c, TIME + i * 0.7); ctx.restore(); label(x, 300, name, sub); });
  }
  function variants() {
    const w = 1100, h = 300; setup('cvVariants', w, h); plate(w, h);
    const list = [['beast', '#3e3a52', false, 'Lobo Sombrio', 'Floresta Sombria'], ['beast', '#cfe6f5', false, 'Lobo do Gelo', 'Tundra Congelada'], ['beast', '#6a1a8a', false, 'Devorador', 'Abismo Eterno'], ['slime', '#ff6a1a', true, 'Gosma de Magma · chefe', 'Cratera Vulcânica']];
    list.forEach(([sh, c, boss, name, sub], i) => { const x = 150 + i * 268; ctx.save(); ctx.translate(x + 10, 240); ctx.scale(boss ? 1.05 : 1.05, 1.05); drawMonster(sh, c, TIME + i, { boss, size: boss ? 1.1 : 1 }); ctx.restore(); label(x, 276, name, sub); });
  }
  function effects() {
    const w = 1100, h = 230; setup('cvFx', w, h); plate(w, h);
    hitStar(150, 100, 0.1, false); label(150, 200, 'Golpe', 'estrela de 6 pontas e estilhaços de latão');
    hitStar(418, 100, 0.15, true); stampNumber(418, 60, 'CRÍTICO 1,27M', 26, 'crit'); label(418, 200, 'Crítico', 'sol em esplendor por trás');
    for (const [x, y, f] of [[650, 70, 0], [690, 100, 0.9], [640, 120, 1.5], [700, 60, 2.6]]) coin(x, y, 1.4, f); stampNumber(670, 160, '+18,4K', 22, 'gold'); label(670, 200, 'Ouro', 'moedas cunhadas com o escudo');
    spectralShields(940, 100, TIME, 5); label(940, 200, 'Escudo Giratório', 'escudos espectrais de blau e ouro');
  }
  function draw() {
    arena('cvArena', 1100);
    arena('cvPhone', 360);
    heroes(); shields(); monsters(); variants(); effects();
  }
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(draw);
})();
