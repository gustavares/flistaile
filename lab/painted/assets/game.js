/* Flistaile — o guardião dos dois escudos. Jogo incremental. */
'use strict';
(() => {
  // ======================================================================
  // Idioma: textos em português são a chave; assets/i18n.js traz as traduções
  // ======================================================================
  const LANG = window.FL_LANG === 'en' ? 'en' : 'pt';
  const DICT = (window.FL_I18N && window.FL_I18N[LANG]) || {};
  function T(s, v) { let r = DICT[s] || s; if (v) for (const k in v) r = r.split('{' + k + '}').join(v[k]); return r; }
  const DEC = LANG === 'en' ? '.' : ','; // separador decimal
  // ======================================================================
  // Constantes
  // ======================================================================
  const W = 900, H = 440, GROUND = 368, HX = 250, MX = 640;
  const SAVE_KEY = 'flistaile-save-v1';
  const KILLS_PER_ZONE = 10;
  const BOSS_TIME = 30;
  const PRESTIGE_ZONE = 50;
  const MAX_KILLS_PER_SEC = 4;

  // ======================================================================
  // Formatação
  // ======================================================================
  const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'UDc', 'DDc', 'TDc', 'QaDc', 'QiDc', 'SxDc', 'SpDc', 'OcDc', 'NoDc', 'Vg'];
  function fmt(n) {
    if (!isFinite(n)) return '∞';
    if (n < 0) return '-' + fmt(-n);
    if (n < 1000) {
      const s = (n < 100 && n % 1 !== 0) ? (Math.floor(n * 10) / 10).toString() : Math.floor(n).toString();
      return s.replace('.', DEC);
    }
    let e = Math.floor(Math.log10(n) / 3);
    let v = n / Math.pow(1000, e);
    if (v >= 1000) { e++; v /= 1000; }
    if (e < UNITS.length) {
      const s = v < 10 ? (Math.floor(v * 100) / 100).toFixed(2) : v < 100 ? (Math.floor(v * 10) / 10).toFixed(1) : Math.floor(v).toString();
      return s.replace('.', DEC) + UNITS[e];
    }
    return n.toExponential(2).replace('e+', 'e').replace('.', DEC);
  }
  function fmtTime(s) {
    s = Math.max(0, Math.floor(s));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
    if (m > 0) return `${m}m ${String(sec).padStart(2, '0')}s`;
    return `${sec}s`;
  }
  const pct = (x) => (Math.round(x * 1000) / 10).toString().replace('.', DEC) + '%';
  function roman(n) {
    const map = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    let r = '';
    for (const [v, s] of map) while (n >= v) { r += s; n -= v; }
    return r;
  }

  // ======================================================================
  // Dados do jogo
  // ======================================================================
  const TRAININGS = [
    { id: 'forca', icon: '💪', name: T('Força do Braço'), type: 'click', base: 5, growth: 1.07, per: 1, unlock: 1,
      desc: T('Golpes de escudo mais pesados. Aumenta o dano por clique.') },
    { id: 'arremesso', icon: '🛡️', name: T('Arremesso de Escudo'), type: 'dps', base: 25, growth: 1.07, per: 1.5, unlock: 1,
      desc: T('Um escudo espectral é arremessado sozinho contra o inimigo.') },
    { id: 'giro', icon: '🌀', name: T('Escudo Giratório'), type: 'dps', base: 600, growth: 1.072, per: 10, unlock: 3,
      desc: T('Os escudos giram ao redor de Flistaile cortando tudo.') },
    { id: 'eco', icon: '🔔', name: T('Eco do Impacto'), type: 'dps', base: 2.5e4, growth: 1.075, per: 90, unlock: 8,
      desc: T('Cada pancada ecoa e golpeia de novo.') },
    { id: 'bastiao', icon: '🔥', name: T('Fúria do Bastião'), type: 'dps', base: 1.5e6, growth: 1.08, per: 800, unlock: 15,
      desc: T('A defesa vira ataque: os escudos ardem em chamas.') },
    { id: 'tempestade', icon: '⛈️', name: T('Tempestade de Escudos'), type: 'dps', base: 2e8, growth: 1.085, per: 1e4, unlock: 25,
      desc: T('Uma chuva de escudos de luz cai do céu.') },
    { id: 'cometa', icon: '☄️', name: T('Cometa de Égide'), type: 'dps', base: 5e10, growth: 1.09, per: 1.5e5, unlock: 40,
      desc: T('Flistaile lança o escudo como um cometa.') },
    { id: 'eclipse', icon: '🌑', name: T('Eclipse Gêmeo'), type: 'dps', base: 2e13, growth: 1.095, per: 3e6, unlock: 60,
      desc: T('Os dois escudos se unem e apagam o sol do inimigo.') },
    { id: 'juramento', icon: '⚜️', name: T('Juramento Eterno'), type: 'dps', base: 1e19, growth: 1.1, per: 4e9, unlock: 100,
      desc: T('Flistaile jura proteger Égide, e cada escudo responde ao chamado.') },
    { id: 'genese', icon: '🌌', name: T('Gênese da Égide'), type: 'dps', base: 1e27, growth: 1.105, per: 2e13, unlock: 160,
      desc: T('O poder que forjou o primeiro escudo do mundo desperta.') },
    { id: 'aurora', icon: '🌅', name: T('Aurora dos Escudos'), type: 'dps', base: 1e35, growth: 1.11, per: 1e17, unlock: 220,
      desc: T('Mil escudos de luz nascem no horizonte e marcham com Flistaile.') },
    { id: 'coroa', icon: '👑', name: T('Coroa Celestial'), type: 'dps', base: 1e44, growth: 1.115, per: 5e21, unlock: 300,
      desc: T('Os céus coroam Flistaile, e cada estrela vira um escudo.') },
    { id: 'infinita', icon: '♾️', name: T('Égide Infinita'), type: 'dps', base: 1e54, growth: 1.12, per: 3e26, unlock: 400,
      desc: T('Um escudo sem fim, que protege tudo o que existe.') },
  ];

  const ATTRS = [
    { id: 'precisao', icon: '🎯', name: T('Precisão'), base: 150, growth: 1.55, max: 50, unlock: 1,
      desc: T('+1% de chance de golpe crítico (máx. 50%).') },
    { id: 'impacto', icon: '💥', name: T('Impacto Esmagador'), base: 400, growth: 1.6, unlock: 1,
      desc: T('+15% de dano nos golpes críticos.') },
    { id: 'ganancia', icon: '💰', name: T('Ganância'), base: 80, growth: 2.2, unlock: 1,
      desc: T('+15% de ouro por criatura (multiplicativo).') },
    { id: 'sinergia', icon: '🔗', name: T('Sinergia'), base: 3000, growth: 2.2, max: 25, unlock: 6,
      desc: T('Cada golpe recebe +1% do seu DPS.') },
  ];

  const TIERS = [
    { n: T('Madeira'), c: '#9a6532', r: '#5a3a1a' },
    { n: T('Couro Batido'), c: '#a8743e', r: '#6b4423' },
    { n: T('Bronze'), c: '#cd7f32', r: '#7d4a1a' },
    { n: T('Ferro'), c: '#8e959c', r: '#4f555c' },
    { n: T('Aço'), c: '#c4ccd4', r: '#6e7882' },
    { n: T('Prata'), c: '#e8edf3', r: '#8e9aa8' },
    { n: T('Ouro'), c: '#ffd24a', r: '#a87e12' },
    { n: T('Mithril'), c: '#a8f0ff', r: '#3f9cb8', glow: '#a8f0ff' },
    { n: T('Adamantina'), c: '#8a52ff', r: '#3d1a8a', glow: '#b48aff' },
    { n: T('Rúnico'), c: '#3cffb4', r: '#147a52', glow: '#3cffb4' },
    { n: T('Dracônico'), c: '#ff5a2a', r: '#7a1606', glow: '#ff7a2a' },
    { n: T('Celestial'), c: '#fff6c8', r: '#c9a43a', glow: '#fff2a0' },
    { n: T('Abissal'), c: '#3a1a5a', r: '#ff2a9a', glow: '#ff2a9a' },
    { n: T('Eterno'), c: '#ffffff', r: '#ffc800', glow: '#ffffff' },
    { n: T('Estelar'), c: '#9fc4ff', r: '#2a4aa8', glow: '#9fc4ff' },
    { n: T('Solar'), c: '#ffb03a', r: '#b0400a', glow: '#ffd06a' },
    { n: T('Lunar'), c: '#dfe8ff', r: '#5a6a9a', glow: '#cfe0ff' },
    { n: T('Primordial'), c: '#2aff8a', r: '#0a5a3a', glow: '#6affb0' },
    { n: T('Divino'), c: '#fff0a0', r: '#ffffff', glow: '#fff6c8' },
    { n: T('Cósmico'), c: '#5a2aff', r: '#ff6af0', glow: '#a88aff' },
    { n: T('Infinito'), c: '#ffffff', r: '#ff3a6a', glow: '#ffb0d0' },
  ];
  const tierOf = (l) => TIERS[Math.min(l, TIERS.length - 1)];
  const tierName = (l) => l < TIERS.length ? TIERS[l].n : `${TIERS[TIERS.length - 1].n} +${l - TIERS.length + 1}`;

  const SKILLS = [
    { id: 'furia', icon: '⚔️', name: T('Fúria Dupla'), dur: 30, cd: 300, unlock: 10, desc: T('DPS ×2 por 30s.') },
    { id: 'rajada', icon: '👊', name: T('Rajada'), dur: 30, cd: 420, unlock: 25, desc: T('10 golpes automáticos por segundo durante 30s.') },
    { id: 'falcao', icon: '🦅', name: T('Olho do Falcão'), dur: 30, cd: 480, unlock: 45, desc: T('+50% de chance de crítico por 30s.') },
    { id: 'ouro', icon: '🪙', name: T('Chuva de Ouro'), dur: 30, cd: 600, unlock: 70, desc: T('Ouro ×3 por 30s.') },
    { id: 'sismo', icon: '💢', name: T('Impacto Sísmico'), dur: 0, cd: 600, unlock: 100, desc: T('Causa de uma vez 60s de DPS + 100 golpes.') },
    { id: 'grito', icon: '📯', name: T('Grito de Guerra'), dur: 30, cd: 600, unlock: 140, desc: T('Golpes ×3 por 30s.') },
    { id: 'muralha', icon: '🧱', name: T('Muralha do Tempo'), dur: 15, cd: 900, unlock: 185, desc: T('Congela o relógio do chefe por 15s.') },
    { id: 'ima', icon: '🧲', name: T('Ímã de Tesouros'), dur: 30, cd: 1200, unlock: 240, desc: T('Baús Vivos aparecem muito mais por 30s.') },
    { id: 'eco', icon: '⏪', name: T('Eco Temporal'), dur: 0, cd: 3600, unlock: 310, desc: T('Recarrega na hora todas as outras habilidades.') },
    { id: 'ascensao', icon: '🌟', name: T('Ascensão Gêmea'), dur: 30, cd: 1800, unlock: 390, desc: T('Todo o dano ×5 por 30s.') },
  ];
  const SKILL_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

  const RELICS = [
    { id: 'egide', icon: '🏺', name: T('Égide Ancestral'), desc: T('+25% de todo o dano por nível.'), cost: (l) => l + 1 },
    { id: 'bolsa', icon: '👝', name: T('Bolsa do Andarilho'), desc: T('+20% de ouro por nível.'), cost: (l) => l + 1 },
    { id: 'mao', icon: '🧤', name: T('Luvas do Escudeiro'), desc: T('Cada Escudeiro dá +1 toque por segundo.'), cost: (l) => (l + 1) * 2, max: 20 },
    { id: 'ampulheta', icon: '⏳', name: T('Ampulheta de Bronze'), desc: T('+3s para derrotar chefes.'), cost: (l) => Math.pow(2, l), max: 10 },
    { id: 'pressa', icon: '📜', name: T('Pergaminho da Pressa'), desc: T('Habilidades recarregam 5% mais rápido (máx. 50%).'), cost: (l) => 2 + l * 2, max: 10 },
    { id: 'ferreiro', icon: '🔨', name: T('Bênção do Ferreiro'), desc: T('Forjar escudos fica 3% mais barato (máx. 30%).'), cost: (l) => 2 + l * 2, max: 10 },
    { id: 'tesouro', icon: '🗝️', name: T('Faro de Tesouro'), desc: T('+1% de chance de aparecer um Baú Vivo.'), cost: (l) => Math.round(5 * Math.pow(2.2, l)), max: 10 },
    { id: 'marcha', icon: '🥾', name: T('Botas da Marcha'), desc: T('Precisa derrotar 1 criatura a menos para liberar a próxima zona (mínimo 5).'), cost: (l) => 1000 * Math.pow(10, l), max: 5 },
    { id: 'atalho', icon: '🧭', name: T('Bússola do Atalho'), desc: T('Ao renascer, começa 5 zonas mais à frente, já com o ouro que essas zonas dariam.'), cost: (l) => Math.round(100 * Math.pow(2.5, l)), max: 20 },
    { id: 'calice', icon: '🏆', name: T('Cálice das Égides'), desc: T('+5% de Égides ao renascer por nível (máx. +50%).'), cost: (l) => Math.round(50 * Math.pow(3, l)), max: 10 },
  ];

  // Escudeiros (auto clickers): comprados com gemas, ficam após renascer
  const AC_COSTS = [40, 45, 50, 50, 50, 55, 55, 60, 60, 60];
  const FREE_GEM_CAP = AC_COSTS.reduce((a, b) => a + b, 0); // 525: o jogo dá só o suficiente para 10
  const AC_BASE_RATE = 5;

  const BIOMES = [
    { name: T('Campos Verdejantes'), lore: T('Onde tudo começa: gosmas e lobos rondam as fazendas de Égide.'), sky: ['#3f9cff', '#c4ecff'], hills: ['#6cc453', '#3f9a3a'], ground: '#4caa2c', dirt: '#7a4a22', fx: 'leaves', clouds: true, sun: '#fff6c0',
      variants: [['Outonal', 'Outonal', '#d98a2b'], ['Florido', 'Florida', '#e58fb6']],
      monsters: [['Gosma', 'slime', '#6ad04a'], ['Cogumelo Raivoso', 'mushroom', '#d9473f'], ['Lobo Cinzento', 'beast', '#8a8f99'], ['Goblin Saqueador', 'goblin', '#7cb342', 'm'], ['Planta Faminta', 'plant', '#4caf50', 'f']] },
    { name: T('Floresta Sombria'), lore: T('As árvores sussurram. Algo voa entre os galhos.'), sky: ['#0f3226', '#4f9a68'], hills: ['#226238', '#164a28'], ground: '#2a6e28', dirt: '#3a2414', fx: 'fireflies', moon: '#e8f5d0',
      variants: [['Musgoso', 'Musgosa', '#4f7a3a'], ['Noturno', 'Noturna', '#2e2a48']],
      monsters: [['Morcego Noturno', 'bat', '#5b3f7a'], ['Espírito do Bosque', 'ghost', '#9fe0c0'], ['Lobo Sombrio', 'beast', '#3e3a52'], ['Aranha da Mata', 'spider', '#5a4632', 'f'], ['Planta Carnívora', 'plant', '#3f8f3a', 'f']] },
    { name: T('Cavernas de Cristal'), lore: T('Cristais brilham no escuro e golems guardam cada veio.'), sky: ['#0e0b2e', '#3a2c88'], hills: ['#2a2468', '#1c184e'], ground: '#4a3e78', dirt: '#28224a', fx: 'sparkle', stars: true, crystals: true,
      variants: [['Ametista', 'Ametista', '#9a5ae0'], ['Safira', 'Safira', '#3a7ae0']],
      monsters: [['Golem de Cristal', 'golem', '#7fd6ff'], ['Olho Errante', 'eye', '#c86bff'], ['Gosma Cristalina', 'slime', '#58e0e0'], ['Aranha de Cristal', 'spider', '#7fb0ff', 'f'], ['Esqueleto Mineiro', 'skeleton', '#e8e0cc', 'm']] },
    { name: T('Deserto Escaldante'), lore: T('O sol castiga. Nas dunas, os mortos ainda caminham.'), sky: ['#e2582a', '#ffd070'], hills: ['#e8923e', '#c96e2a'], ground: '#e3a246', dirt: '#b0662a', fx: 'dust', sun: '#fff1b0',
      variants: [['Arenoso', 'Arenosa', '#d8b070'], ['Escaldante', 'Escaldante', '#e0602a']],
      monsters: [['Chacal de Areia', 'beast', '#c08a4a'], ['Múmia Errante', 'ghost', '#e8dcb5'], ['Golem de Arenito', 'golem', '#d2a35f'], ['Serpente das Dunas', 'serpent', '#d9a441', 'f'], ['Esqueleto do Deserto', 'skeleton', '#f0e2c0', 'm']] },
    { name: T('Pântano Pútrido'), lore: T('O ar pesa. Cada passo afunda na lama tóxica.'), sky: ['#24402a', '#8aaa50'], hills: ['#3f6a2a', '#2e521e'], ground: '#456e24', dirt: '#2e2a12', fx: 'spores',
      variants: [['Lodoso', 'Lodosa', '#5d5a2c'], ['Venenoso', 'Venenosa', '#8a3fbf']],
      monsters: [['Gosma Tóxica', 'slime', '#9acd32'], ['Cogumelo Venenoso', 'mushroom', '#8a4fbf'], ['Olho do Lodo', 'eye', '#7aa83a'], ['Serpente do Lodo', 'serpent', '#5f7a2a', 'f'], ['Goblin do Brejo', 'goblin', '#6b8e23', 'm']] },
    { name: T('Tundra Congelada'), lore: T('Um vento cortante. Os escudos de Flistaile ficam cobertos de gelo.'), sky: ['#3f86d0', '#e4f4ff'], hills: ['#cfe4f8', '#a6c6e6'], ground: '#e6f2fc', dirt: '#7c9cc4', fx: 'snow', clouds: true,
      variants: [['Ártico', 'Ártica', '#bfe6ff'], ['Nevado', 'Nevada', '#f4f8ff']],
      monsters: [['Lobo do Gelo', 'beast', '#cfe6f5'], ['Golem de Gelo', 'golem', '#9fd8ff'], ['Espectro Gélido', 'ghost', '#bfe8ff'], ['Goblin da Neve', 'goblin', '#9fc3d6', 'm'], ['Aranha Glacial', 'spider', '#bfe0f5', 'f']] },
    { name: T('Cratera Vulcânica'), lore: T('O chão ferve. Até as gosmas aqui são de magma.'), sky: ['#260404', '#cc3a14'], hills: ['#52140a', '#340c06'], ground: '#3e1c14', dirt: '#200a06', fx: 'embers', lava: true,
      variants: [['Incandescente', 'Incandescente', '#ffb43a'], ['Carbonizado', 'Carbonizada', '#3a2e2a']],
      monsters: [['Gosma de Magma', 'slime', '#ff6a1a'], ['Morcego Ígneo', 'bat', '#ff4a2a'], ['Golem de Obsidiana', 'golem', '#3a2f45'], ['Serpente de Fogo', 'serpent', '#ff5a1a', 'f'], ['Esqueleto Ardente', 'skeleton', '#ffcf9a', 'm']] },
    { name: T('Ruínas Celestes'), lore: T('Templos flutuam acima das nuvens, vigiados por olhos dourados.'), sky: ['#4f5cff', '#ffc4ee'], hills: ['#b2a4ff', '#9684f0'], ground: '#c6bcf2', dirt: '#8a76d2', fx: 'motes', clouds: true,
      variants: [['Estelar', 'Estelar', '#7fa0ff'], ['Rosado', 'Rosada', '#ffa8d8']],
      monsters: [['Olho Celestial', 'eye', '#ffd84a'], ['Guardião Alado', 'bat', '#f0f0ff'], ['Espírito Astral', 'ghost', '#c9a8ff'], ['Planta Celeste', 'plant', '#ff9ad5', 'f'], ['Serpente Alada', 'serpent', '#a8e0ff', 'f']] },
    { name: T('Abismo Eterno'), lore: T('O fim do mundo conhecido. Lá no fundo, algo devora estrelas.'), sky: ['#05020e', '#3c0f58'], hills: ['#220c3a', '#150626'], ground: '#1e0e30', dirt: '#0d0616', fx: 'void', stars: true,
      variants: [['Abissal', 'Abissal', '#2a1a5a'], ['Carmesim', 'Carmesim', '#c0103a']],
      monsters: [['Devorador', 'beast', '#6a1a8a'], ['Olho do Vazio', 'eye', '#ff2a6a'], ['Sombra Primordial', 'ghost', '#4a3a7a'], ['Aranha do Vazio', 'spider', '#3a2a4a', 'f'], ['Esqueleto Ancestral', 'skeleton', '#b8a8d8', 'm']] },
  ];
  const biomeIndex = (z) => Math.floor((z - 1) / 10) % BIOMES.length;
  const biomeOf = (z) => BIOMES[biomeIndex(z)];

  // Conquistas: cada uma dá +3% de todo o dano; algumas dão gemas
  const ACH = [];
  {
    // cur(): valor atual; goal: meta. unit: como mostrar o que falta
    const add = (id, icon, name, desc, cur, goal, gems, unit) => ACH.push({ id, icon, name, desc, cur, goal, unit: unit || '', test: () => cur() >= goal, gems: gems || 0 });
    const minShield = () => Math.min(S.shields.left, S.shields.right);
    const nm = (base, i) => `${T(base)} ${roman(i + 1)}`;
    [10, 25, 50, 100, 150, 200, 300, 400, 500].forEach((z, i) => add('z' + z, '🗺️', nm('Explorador', i), T('Alcance a zona {n}.', { n: z }), () => S.stats.maxZoneEver, z, [0, 1, 3, 6, 10, 15, 25, 40, 70][i], 'zona'));
    [100, 1e3, 1e4, 1e5, 1e6].forEach((n, i) => add('k' + n, '⚔️', nm('Caçador', i), T('Derrote {n} criaturas.', { n: fmt(n) }), () => S.stats.kills, n, [0, 2, 5, 10, 0][i], 'criatura'));
    [10, 100, 1000, 5000].forEach((n, i) => add('b' + n, '☠️', nm('Matador de Chefes', i), T('Derrote {n} chefes.', { n: fmt(n) }), () => S.stats.bosses, n, [1, 4, 10, 20][i], 'chefe'));
    [1000, 1e4, 1e5, 1e6].forEach((n, i) => add('c' + n, '👆', nm('Braço de Ferro', i), T('Dê {n} golpes (seus ou dos Escudeiros).', { n: fmt(n) }), () => S.stats.clicks, n, [0, 3, 8, 14][i], 'golpe'));
    [1e6, 1e15, 1e30, 1e60, 1e100].forEach((n, i) => add('g' + i, '💰', nm('Tesoureiro', i), T('Junte {n} de ouro no total.', { n: fmt(n) }), () => S.stats.goldTotal, n, [1, 3, 8, 12, 16][i], 'ouro'));
    [1, 5, 20, 50].forEach((n, i) => add('p' + n, '✨', nm('Renascido', i), n > 1 ? T('Renasça {n} vezes.', { n }) : T('Renasça 1 vez.'), () => S.stats.prestiges, n, [3, 8, 12, 16][i], 'renascimento'));
    [10, 100, 500].forEach((n, i) => add('t' + n, '🗝️', nm('Caçador de Tesouros', i), T('Abra {n} Baús Vivos.', { n }), () => S.stats.chests, n, [2, 4, 8][i], 'baú'));
    add('mithril', '🛡️', T('Mithril nos Dois Braços'), T('Forje os dois escudos até Mithril.'), minShield, 7, 4, 'forja');
    add('eterno', '💠', T('Escudos Eternos'), T('Forje os dois escudos até Eterno.'), minShield, 13, 8, 'forja');
    add('ac1', '🧤', T('Primeiro Escudeiro'), T('Contrate um Escudeiro.'), () => S.ac.owned, 1, 0, 'escudeiro');
    add('ac10', '🎖️', T('Exército de Escudeiros'), T('Tenha 10 Escudeiros.'), () => S.ac.owned, 10, 0, 'escudeiro');
    add('skills', '📖', T('Mestre das Técnicas'), T('Use cada uma das 10 habilidades.'), () => Object.keys(S.stats.skillUses || {}).length, SKILLS.length, 2, 'habilidade');
    add('lenda', '🏋️', T('Lenda do Treino'), T('Leve um treino ao nível 1000.'), () => Math.max(0, ...Object.values(S.trainings)), 1000, 2, 'nível');
    // metas de nível para cada treino (as mais altas também dão algumas gemas)
    for (const tdef of TRAININGS) {
      [25, 50, 100, 500, 1000, 2000].forEach((n, i) => add(`tr_${tdef.id}_${n}`, tdef.icon, `${tdef.name} ${roman(i + 1)}`, T('Leve {t} ao nível {n}.', { t: tdef.name, n }), () => lvl(tdef.id), n, [0, 0, 1, 3, 9, 0][i], 'nível'));
    }
  }

  // Parâmetros de balanceamento (ajustados com tools/sim.html)
  const BAL = {
    hpGrowth: 1.55, hpLateGrowth: 1.0, hpLateStart: 100, goldDiv: 5.5, bossHp: 7, finalHp: 10,
    soulsBase: 22, soulsGrowth: 1.2155, soulsStep: 5, ms10: 10, ms25: 2, ms100: 1, shieldMult: 1.6, shieldCost: 10,
  };

  // ======================================================================
  // Estado
  // ======================================================================
  function defaultState() {
    return {
      v: 2,
      gold: 0,
      zone: 1,
      maxZone: 1,
      zoneKills: 0,
      autoAdvance: true,
      trainings: {},
      shields: { left: 0, right: 0 },
      relics: {},
      souls: 0,
      gems: 0,
      ac: { owned: 0, assign: [] },
      achievements: {},
      skills: {},
      boosts: { goldUntil: 0, dmgUntil: 0 },
      perks: { dmg2: false, gold2: false },
      skins: { owned: {}, current: 'padrao' },
      unlocks: {},
      sky: { nextAt: Date.now() + skyDelay(), x: null, tilt: 0 },
      buyMode: 1,
      settings: { sound: true, numbers: true },
      stats: { clicks: 0, kills: 0, bosses: 0, goldTotal: 0, prestiges: 0, maxZoneEver: 1, playTime: 0, soulsTotal: 0, chests: 0, gemsTotal: 0, freeGems: 0, paidGems: 0, gemZone: 0, finalBeaten: false, skillUses: {}, startedAt: Date.now() },
      seenIntro: false,
      lastSave: Date.now(),
    };
  }
  function merge(def, d) {
    for (const k in d) {
      if (def[k] && typeof def[k] === 'object' && !Array.isArray(def[k]) && d[k] && typeof d[k] === 'object') def[k] = merge(def[k], d[k]);
      else def[k] = d[k];
    }
    return def;
  }
  let S = defaultState();
  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) S = merge(defaultState(), JSON.parse(raw));
    } catch (e) { S = defaultState(); }
    sanitize();
  }
  function sanitize() {
    const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
    S.gold = Math.max(0, num(S.gold, 0));
    S.maxZone = Math.max(1, Math.floor(num(S.maxZone, 1)));
    S.zone = Math.min(S.maxZone, Math.max(1, Math.floor(num(S.zone, 1))));
    S.souls = Math.max(0, Math.floor(num(S.souls, 0)));
    S.gems = Math.max(0, Math.floor(num(S.gems, 0)));
    S.ac.owned = Math.max(0, Math.min(500, Math.floor(num(S.ac.owned, 0))));
    if (!Array.isArray(S.ac.assign)) S.ac.assign = [];
    S.ac.assign.length = S.ac.owned;
    for (let i = 0; i < S.ac.owned; i++) if (typeof S.ac.assign[i] !== 'string') S.ac.assign[i] = null;
    if (![1, 10, 25, 'max'].includes(S.buyMode)) S.buyMode = 1;
    if (!S.boosts || typeof S.boosts !== 'object') S.boosts = { goldUntil: 0, dmgUntil: 0 };
    if (!S.perks || typeof S.perks !== 'object') S.perks = { dmg2: false, gold2: false };
    if (!S.skins || typeof S.skins !== 'object') S.skins = { owned: {}, current: 'padrao' };
    if (!S.skins.owned) S.skins.owned = {};
    if (!S.unlocks || typeof S.unlocks !== 'object') S.unlocks = {};
    if (!S.sky || typeof S.sky !== 'object') S.sky = { nextAt: Date.now() + skyDelay(), x: null, tilt: 0 };
    // saves antigos: gemas já ganhas contam no limite das grátis
    if (typeof S.stats.freeGems !== 'number') S.stats.freeGems = Math.min(FREE_GEM_CAP, num(S.stats.gemsTotal, 0));
    if (typeof S.stats.paidGems !== 'number') S.stats.paidGems = 0;
  }
  function save() {
    S.lastSave = Date.now();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* armazenamento indisponível */ }
  }
  function exportSave() {
    S.lastSave = Date.now();
    return btoa(unescape(encodeURIComponent(JSON.stringify(S))));
  }
  function importSave(str) {
    const data = JSON.parse(decodeURIComponent(escape(atob(str.trim()))));
    if (!data || typeof data !== 'object' || !('gold' in data)) throw new Error('inválido');
    S = merge(defaultState(), data);
    sanitize();
    save();
  }

  // ======================================================================
  // Fórmulas
  // ======================================================================
  let clock = () => Date.now();
  const lvl = (id) => S.trainings[id] || 0;
  const rl = (id) => S.relics[id] || 0;
  const milestone = (l) => (l >= 10 ? BAL.ms10 : 1) * Math.pow(BAL.ms25, Math.floor(l / 25)) * Math.pow(BAL.ms100, Math.floor(l / 100));
  const nextMilestone = (l) => (l < 10 ? 10 : (Math.floor(l / 25) + 1) * 25);
  const shieldMult = (l) => Math.pow(BAL.shieldMult, l);
  const harmony = () => 1 + 0.15 * Math.min(S.shields.left, S.shields.right);
  const achCount = () => { let n = 0; for (const k in S.achievements) if (S.achievements[k]) n++; return n; };
  const achMult = () => 1 + 0.01 * achCount();
  const SOUL_PER = 0.03; // cada Égide guardada: +3% de dano
  const globalMult = () => (1 + SOUL_PER * S.souls) * (1 + 0.25 * rl('egide')) * harmony() * achMult();
  const trainPower = (t, l) => t.per * l * milestone(l);
  // compras permanentes da loja de gemas
  const perk = (k) => !!(S.perks && S.perks[k]);
  const buffAll = () => (skillActive('ascensao') ? 5 : 1) * (perk('dmg2') ? 2 : 1);

  function monsterHP(z) {
    return Math.ceil(10 * Math.pow(BAL.hpGrowth, z - 1) * (z > BAL.hpLateStart ? Math.pow(BAL.hpLateGrowth, z - BAL.hpLateStart) : 1));
  }
  function baseGold(z) { return Math.max(1, Math.ceil(monsterHP(z) / BAL.goldDiv)); }
  const isBoss = (z) => z % 5 === 0;

  function rawDps() { let s = 0; for (const t of TRAININGS) if (t.type === 'dps') s += trainPower(t, lvl(t.id)); return s; }
  // Ritmo do Arremesso (aba Escudos): mais arremessos do escudo espectral = mais DPS
  const THROW = { base: 1000, growth: 7, max: 20, per: 0.1 };
  const throwMult = () => 1 + THROW.per * lvl('ritmo');
  const throwCost = () => THROW.base * Math.pow(THROW.growth, lvl('ritmo'));
  // Vigília dos Escudos (aba Escudos): +1h de ganhos com o jogo fechado por nível (12h → 24h)
  const VIGIL = { base: 5000, growth: 10, max: 12 };
  const offlineCap = () => (12 + lvl('vigilia')) * 3600;
  const vigilCost = () => VIGIL.base * Math.pow(VIGIL.growth, lvl('vigilia'));
  function baseDps() { return rawDps() * shieldMult(S.shields.right) * globalMult() * throwMult(); }
  function dps() { return baseDps() * (skillActive('furia') ? 2 : 1) * buffAll(); }
  function baseClick() {
    return (1 + trainPower(TRAININGS[0], lvl('forca'))) * shieldMult(S.shields.left) * globalMult() + baseDps() * 0.01 * lvl('sinergia');
  }
  function clickDmg() { return baseClick() * (skillActive('grito') ? 3 : 1) * buffAll(); }
  function critChance() { return Math.min(0.5, 0.01 * lvl('precisao')) + (skillActive('falcao') ? 0.5 : 0); }
  function critMult() { return 2 + 0.15 * lvl('impacto'); }
  function goldMult(withBuff = true) { return Math.pow(1.15, lvl('ganancia')) * (1 + 0.2 * rl('bolsa')) * (withBuff && skillActive('ouro') ? 3 : 1) * (perk('gold2') ? 2 : 1); }
  function autoClicks() { return skillActive('rajada') ? 10 : 0; }
  function acRate() { return 1 + rl('mao'); }
  function acOn(target) { let n = 0; for (let i = 0; i < S.ac.owned; i++) if (S.ac.assign[i] === target) n++; return n; }
  // treinos e atributos: liberados ao juntar metade do preço base (ficam liberados até renascer)
  const unlockGold = (def) => def.base * 0.5;
  function itemUnlocked(def) {
    if (!def.unlock || def.unlock <= 1 || S.unlocks[def.id]) return true;
    if (S.gold < unlockGold(def)) return false;
    S.unlocks[def.id] = true;
    if (!window.FL_SIM) toast(`${TRAININGS.includes(def) ? T('Novo treino') : T('Novo atributo')}: ${def.icon} ${def.name}`);
    return true;
  }
  // Bússola do Atalho: renasce mais à frente, recebendo o ouro das zonas puladas
  function applyHeadStart() {
    const start = 1 + 5 * rl('atalho');
    if (start <= 1) return;
    let g = 0;
    for (let z = 1; z < start; z++) g += baseGold(z) * (isBoss(z) ? 6 : killsPerZone());
    g *= goldMult(false);
    S.gold += g; S.stats.goldTotal += g;
    S.zone = S.maxZone = start; S.zoneKills = 0;
    if (start > S.stats.maxZoneEver) S.stats.maxZoneEver = start;
  }
  function killsPerZone() { return Math.max(5, KILLS_PER_ZONE - rl('marcha')); }
  function bossTime() { return BOSS_TIME + 3 * rl('ampulheta'); }
  function chestChance() { return Math.min(0.6, 0.015 + 0.01 * rl('tesouro') + (skillActive('ima') ? 0.3 : 0)); }
  function cdMult() { return 1 - 0.05 * rl('pressa'); }
  function shieldCost(side) {
    const l = S.shields[side];
    return (side === 'left' ? 80 : 300) * Math.pow(BAL.shieldCost, l) * (1 - 0.03 * rl('ferreiro'));
  }
  function soulsFor(z) { return z < PRESTIGE_ZONE ? 0 : Math.floor(BAL.soulsBase * Math.pow(BAL.soulsGrowth, (z - PRESTIGE_ZONE) / BAL.soulsStep) * (1 + 0.05 * rl('calice'))); }
  function costBulk(base, g, l, n) { return base * Math.pow(g, l) * (Math.pow(g, n) - 1) / (g - 1); }
  function maxAffordable(base, g, l, gold) {
    const first = base * Math.pow(g, l);
    if (gold < first) return 0;
    return Math.floor(Math.log(gold * (g - 1) / first + 1) / Math.log(g));
  }
  function avgClick() { const c = Math.min(1, critChance()); return clickDmg() * (1 - c + c * critMult()); }

  // ======================================================================
  // Habilidades
  // ======================================================================
  function skillActive(id) { const s = S.skills[id]; return !!s && s.until > clock(); }
  function skillReady(id) { const s = S.skills[id]; return !s || s.ready <= clock(); }
  function useSkill(id, silent) {
    const sk = SKILLS.find((s) => s.id === id);
    if (!sk || S.maxZone < sk.unlock || !skillReady(id)) return false;
    const now = clock();
    S.skills[id] = { until: now + sk.dur * 1000, ready: now + sk.cd * cdMult() * 1000 };
    S.stats.skillUses[id] = (S.stats.skillUses[id] || 0) + 1;
    Sfx.skill();
    if (id === 'sismo') {
      shakeT = 0.6;
      // onda de choque no chão
      for (let i = 0; i < 3; i++) parts.push({ x: MX - 60, y: GROUND - 2, vx: 0, vy: 0, g: 0, life: -i * 0.12, max: 0.7, type: 'quake', color: '#ffcf8a', r0: 20, r1: 360 });
      puff(MX - 60, GROUND - 10, 8);
      if (M && !M.dying) {
        const d = (baseDps() * 60 + baseClick() * 100) * buffAll();
        addFloat(MX, GROUND - 170, fmt(d), '#ffb14a', 34);
        burst(MX, GROUND - 60, '#ffb14a', 30);
        damage(d, false);
      }
    }
    if (id === 'eco') {
      // anel azul de "voltar no tempo" em volta do herói
      parts.push({ x: hero.x, y: GROUND - 80, vx: 0, vy: 0, g: 0, life: 0, max: 0.6, type: 'ring', color: '#8fd0ff', r0: 160, r1: 20 });
      parts.push({ x: hero.x, y: GROUND - 80, vx: 0, vy: 0, g: 0, life: -0.15, max: 0.6, type: 'ring', color: '#cfe8ff', r0: 120, r1: 10 });
      for (const o of SKILLS) if (o.id !== 'eco' && S.skills[o.id]) S.skills[o.id].ready = now;
    }
    if (!silent) toast(`${sk.icon} ${sk.name}!`);
    return true;
  }

  // ======================================================================
  // Gemas, escudeiros e conquistas
  // ======================================================================
  // gemas grátis (chefes, baús, conquistas): somam no máximo o preço dos 10 primeiros Escudeiros
  function freeGemsLeft() { return Math.max(0, FREE_GEM_CAP - (S.stats.freeGems || 0)); }
  function addGems(n, why) {
    n = Math.min(n, freeGemsLeft());
    if (n <= 0) return;
    S.gems += n;
    S.stats.gemsTotal += n;
    S.stats.freeGems = (S.stats.freeGems || 0) + n;
    toast(`💎 +${n} ${n > 1 ? T('gemas') : T('gema')}${why ? ' — ' + why : ''}`, 'gem');
    if (freeGemsLeft() === 0) toast(T('💎 Você juntou todas as gemas do jogo — o bastante para 10 Escudeiros!'), 'gem');
  }
  // gemas compradas (loja): não contam no limite das grátis
  function grantPaidGems(n) {
    if (n <= 0) return;
    S.gems += n;
    S.stats.gemsTotal += n;
    S.stats.paidGems = (S.stats.paidGems || 0) + n;
    toast(`💎 +${n} ${T('gemas')}`, 'gem');
    acDirty = true;
  }
  // depois do 10º, todo Escudeiro custa o mesmo que o 10º
  function acCost(n) { return AC_COSTS[Math.min(n, AC_COSTS.length - 1)]; }
  function acNextCost() { return acCost(S.ac.owned); }
  function buyAutoclicker() {
    const c = acNextCost();
    if (S.gems < c) return;
    S.gems -= c;
    S.ac.owned++;
    S.ac.assign.push(null);
    Sfx.buy();
    toast(T('🧤 Novo Escudeiro! Arraste-o para o monstro, uma habilidade ou um botão de compra.'), 'gold');
    acDirty = true;
  }
  function checkAchievements() {
    for (const a of ACH) {
      if (S.achievements[a.id] || !a.test()) continue;
      S.achievements[a.id] = true;
      toast(`🏆 ${T('Conquista')}: ${a.name}`, 'gold');
      if (a.gems) addGems(a.gems);
      shopDirty = true;
    }
    // skins liberadas por conquistas
    if (!S.skins.notified) S.skins.notified = {};
    for (const sk of SKINS) if (sk.ach && !S.skins.notified[sk.id] && achCount() >= skinNeed(sk)) { S.skins.notified[sk.id] = true; toast(T('🎨 Skin {s} liberada nas Opções!', { s: sk.name }), 'gold'); }
  }

  // ======================================================================
  // Monstros e combate
  // ======================================================================
  let M = null;
  let corpses = [];
  const DEATH_T = 0.9;
  const DEATHS = ['launch', 'squash', 'sink', 'spin', 'pop', 'soul'];
  // a Dourada é rara e vale em todo lugar; as outras cores vêm de cada mapa (BIOMES[].variants)
  const GOLD_VARIANT = { id: 'ouro', m: 'Dourado', f: 'Dourada', color: '#ffc83a', gold: 3 };
  function spawnMonster() {
    const z = S.zone;
    const boss = isBoss(z);
    const chest = !boss && Math.random() < chestChance();
    const b = biomeOf(z);
    const cycle = Math.floor((z - 1) / (10 * BIOMES.length));
    let spec;
    if (chest) spec = ['Baú Vivo', 'chest', '#b07a3a', 'm'];
    else if (boss) spec = b.monsters[Math.floor(z / 5) % b.monsters.length];
    else spec = b.monsters[Math.floor(Math.random() * b.monsters.length)];
    let name = spec[0], color = spec[2];
    const fem = (spec[3] || (/^(Gosma|Múmia|Sombra|Aranha|Serpente|Planta)/.test(name) ? 'f' : 'm')) === 'f';
    // variações de cor: mudam a cor e o nome (a dourada é rara e dá mais ouro)
    let variant = null;
    if (!chest) {
      if (!boss && Math.random() < 0.02) variant = GOLD_VARIANT;
      else if (b.variants && Math.random() < (boss ? 0.12 : 0.22)) {
        const v = b.variants[Math.floor(Math.random() * b.variants.length)];
        if (!name.includes(v[0].slice(0, 5))) variant = { id: 'cor', m: v[0], f: v[1], color: v[2] };
      }
    }
    if (variant) color = variant.color;
    if (LANG === 'en') {
      // inglês: adjetivos antes do nome ("Sovereign Mossy Slime")
      name = T(name);
      if (variant) name = T(variant.m) + ' ' + name;
      if (boss) name = (z % 10 === 0 ? 'Sovereign ' : 'Colossal ') + name;
    } else {
      if (variant) name += ' ' + (fem ? variant.f : variant.m);
      if (boss) name += z % 10 === 0 ? (fem ? ' Soberana' : ' Soberano') : ' Colossal';
    }
    if (cycle > 0) name += ' ' + roman(Math.min(cycle + 1, 39));
    const hp = monsterHP(z) * (boss ? BAL.bossHp : 1) * (chest ? 0.5 : 1);
    M = {
      name, shape: spec[1], color, fem, variant: variant ? variant.id : null, boss, chest, hp, maxHp: hp,
      gold: baseGold(z) * (boss ? 6 : 1) * (chest ? 15 : 1) * (variant && variant.gold ? variant.gold : 1),
      size: boss ? 1.4 : 0.9 + Math.random() * 0.2,
      hit: 0, dying: 0, spawn: 0, time: boss ? bossTime() : 0, seed: Math.random() * 10,
    };
    hudDirty = true;
    puff(MX, GROUND - 30, 6);
  }

  function damage(d, silent) {
    if (!M || M.dying > 0) return;
    M.hp -= d;
    if (!silent) M.hit = 1;
    if (M.hp <= 0) kill();
  }

  function kill() {
    const g = M.gold * goldMult();
    S.gold += g;
    S.stats.goldTotal += g;
    S.stats.kills++;
    if (M.boss) S.stats.bosses++;
    if (M.chest) S.stats.chests++;
    M.hp = 0;
    M.dying = 0.0001;
    // jeito de morrer: fantasmas sobem como alma, o resto varia
    M.death = M.shape === 'ghost' && Math.random() < 0.6 ? 'soul' : DEATHS[Math.floor(Math.random() * DEATHS.length)];
    burst(MX, GROUND - 60 * M.size, M.color, (M.boss ? 30 : 16) + (M.death === 'pop' ? 20 : 0));
    if (M.death === 'pop') parts.push({ x: MX, y: GROUND - 70 * M.size, vx: 0, vy: 0, g: 0, life: 0, max: 0.35, type: 'ring', color: M.color, r0: 20, r1: 120 * M.size });
    if (M.death === 'squash' || M.death === 'sink') puff(MX, GROUND - 6, 5);
    if (M.variant === 'ouro') coins(MX, GROUND - 80, 10);
    coins(MX, GROUND - 60, M.boss || M.chest ? 14 : 6);
    addFloat(MX, GROUND - 130 * M.size - 20, '+' + fmt(g), '#ffd24a', M.boss || M.chest ? 28 : 22);
    Sfx.coin();
    if (M.boss) toast(LANG === 'en' ? `☠ ${M.name} defeated!` : `☠ ${M.name} derrotad${M.fem ? 'a' : 'o'}!`, 'gold');
    else if (M.variant === 'ouro') toast(`✨ ${M.name}! ${T('Ouro')} ×3`, 'gold');
    if (M.chest) toast(T('🗝️ Baú Vivo! +{g} de ouro', { g: fmt(g) }), 'gold');
    // gemas vêm só das conquistas (total fixo); chefes e baús não dão gemas
    if (S.zone === S.maxZone) {
      if (M.boss) unlockNext();
      else if (++S.zoneKills >= killsPerZone()) unlockNext();
    }
    hudDirty = true;
  }

  function unlockNext() {
    const firstTime = S.maxZone + 1 > S.stats.maxZoneEver;
    S.maxZone++;
    S.zoneKills = 0;
    if (S.maxZone > S.stats.maxZoneEver) S.stats.maxZoneEver = S.maxZone;
    if (S.autoAdvance) S.zone = S.maxZone;
    for (const sk of SKILLS) if (sk.unlock === S.maxZone) toast(`${T('Nova habilidade')}: ${sk.icon} ${sk.name}`, 'gold');
    if (S.maxZone === PRESTIGE_ZONE) toast(T('✨ Renascimento liberado na aba Relíquias!'), 'gold');
    if (biomeIndex(S.maxZone) !== biomeIndex(S.maxZone - 1)) {
      const b = biomeOf(S.maxZone);
      toast(firstTime ? `${b.name}: ${b.lore}` : `${T('Você chegou a')}: ${b.name}`);
    }
    shopDirty = true;
    zonesDirty = true;
  }

  function bossFail() {
    toast(T('{m} resistiu! Fortaleça Flistaile e tente de novo.', { m: M.name }), 'bad');
    S.autoAdvance = false;
    S.zone = Math.max(1, S.zone - 1);
    zonesDirty = true;
    spawnMonster();
  }

  let autoSide = 'L';
  function attack(auto, side) {
    if (!auto) { S.stats.clicks++; if (introClicks < 6) introClicks++; }
    side = side || (autoSide = autoSide === 'L' ? 'R' : 'L');
    if (!M || M.dying > 0 || M.spawn < 0.5) { if (!auto) heroCharge(side); return; }
    const crit = Math.random() < critChance();
    const d = clickDmg() * (crit ? critMult() : 1);
    if (crit) side = 'B';
    if (!auto) heroCharge(side); else if (hero.pos > 0.9 && Math.max(hero.bashL, hero.bashR) < 0.3) heroBash(side, 0.7);
    const fx = MX + (Math.random() - 0.5) * 80, fy = GROUND - 110 * M.size - Math.random() * 40;
    if (crit) addFloat(fx, fy, 'CRÍTICO ' + fmt(d), '#ff9a3c', 26);
    else if (!auto || Math.random() < 0.25) addFloat(fx, fy, fmt(d), '#ffffff', auto ? 16 : 20);
    sparks(MX - 40 * M.size, GROUND - 70 * M.size, crit ? '#ffb14a' : '#fff6c0', crit ? 10 : 5);
    if (!auto || Math.random() < 0.25) impact(MX - 40 * M.size, GROUND - 75 * M.size, crit);
    if (!auto || Math.random() < 0.2) Sfx.hit(crit);
    damage(d, false);
  }

  function setZone(z) {
    z = Math.max(1, Math.min(S.maxZone, z));
    if (z === S.zone) return;
    if (z < S.maxZone) S.autoAdvance = false;
    S.zone = z;
    zonesDirty = true;
    spawnMonster();
  }

  // Ganhos em bloco (aba em segundo plano ou ausência)
  function bulkGains(secs, dry) {
    if (dry) {
      let z = S.zone; if (isBoss(z) && z > 1) z--;
      const kps = Math.min(MAX_KILLS_PER_SEC, (baseDps() + acOn('arena') * acRate() * avgClick()) / monsterHP(z));
      const kills = Math.floor(kps * secs);
      return { kills, gold: kills * baseGold(z) * goldMult(false) };
    }
    let z = S.zone;
    if (isBoss(z) && z > 1) z--;
    const hp = monsterHP(z);
    const eff = baseDps() + acOn('arena') * acRate() * avgClick();
    const kps = Math.min(MAX_KILLS_PER_SEC, eff / hp);
    const kills = Math.floor(kps * secs);
    const gold = kills * baseGold(z) * goldMult(false);
    S.gold += gold;
    S.stats.goldTotal += gold;
    S.stats.kills += kills;
    return { kills, gold };
  }

  // ======================================================================
  // Renascimento
  // ======================================================================
  function prestige() {
    const gain = soulsFor(S.maxZone);
    if (gain <= 0) return;
    const keep = {
      souls: S.souls + gain, relics: S.relics, settings: S.settings, seenIntro: true, buyMode: S.buyMode,
      gems: S.gems, ac: S.ac, achievements: S.achievements, boosts: S.boosts, perks: S.perks, skins: S.skins, sky: S.sky,
      stats: Object.assign({}, S.stats, { prestiges: S.stats.prestiges + 1, soulsTotal: S.stats.soulsTotal + gain }),
    };
    S = Object.assign(defaultState(), keep);
    applyHeadStart();
    save();
    spawnMonster();
    shopDirty = true; zonesDirty = true; acDirty = true;
    toast(T('✨ Flistaile renasceu com +{n} Égides!', { n: fmt(gain) }), 'gold');
    Sfx.skill();
  }

  // ======================================================================
  // Efeitos visuais
  // ======================================================================
  let coinRainT = 0;
  const hero = { pos: 0, vel: 0, step: 0, bashL: 0, bashR: 0, throwT: 0, dashT: 0, pendingBash: null, x: HX };
  // side: 'L' (escudo esquerdo), 'R' (escudo direito) ou 'B' (os dois, no crítico)
  function heroBash(side, v) {
    if (side !== 'R') hero.bashL = Math.max(hero.bashL, v);
    if (side !== 'L') hero.bashR = Math.max(hero.bashR, v);
  }
  // clique: Flistaile corre até o monstro e dá uma escudada; se continuar clicando, fica lá golpeando
  function heroCharge(side) {
    hero.dashT = 0.55;
    if (hero.pos >= 0.9) { hero.bashL = hero.bashR = 0; heroBash(side, 1); }
    else hero.pendingBash = hero.pendingBash && hero.pendingBash !== side ? 'B' : side;
  }
  function updateHero(dt) {
    const prev = hero.pos;
    hero.dashT = Math.max(0, hero.dashT - dt);
    if (hero.dashT > 0) hero.pos = Math.min(1, hero.pos + dt * 5.5);
    else hero.pos = Math.max(0, hero.pos - dt * 2.4);
    const v = dt > 0 ? (hero.pos - prev) / dt : 0;
    hero.vel += ((v / 5.5) * 1.6 - hero.vel) * Math.min(1, dt * 20);
    if (Math.abs(v) > 0.01) hero.step += dt * 16;
    hero.bashL = Math.max(0, hero.bashL - dt * 5);
    hero.bashR = Math.max(0, hero.bashR - dt * 5);
    hero.throwT = Math.max(0, hero.throwT - dt * 4);
    if (hero.pendingBash && hero.pos >= 0.9) {
      heroBash(hero.pendingBash, 1);
      hero.pendingBash = null;
      shakeT = Math.max(shakeT, 0.18);
      if (M && !M.dying) impact(heroX() + 100, GROUND - 76, false);
    }
    hero.x = heroX();
  }
  let floats = [], parts = [], projs = [];
  let shakeT = 0, critFlash = 0, projTimer = 0, dpsAcc = 0, dpsTimer = 0, autoAcc = 0, introClicks = 0;

  function addFloat(x, y, text, color, size) {
    if (!S.settings.numbers && color !== '#ffd24a') return;
    floats.push({ x, y, text, color, size, life: 0, max: 1.1 });
    if (floats.length > 40) floats.shift();
  }
  function burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 80 + Math.random() * 220;
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0, max: 0.5 + Math.random() * 0.4, color, size: 3 + Math.random() * 5, g: 400, type: 'puff' });
    }
  }
  function sparks(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.PI + (Math.random() - 0.5) * 2.2, s = 120 + Math.random() * 260;
      parts.push({ x, y, vx: -Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0, max: 0.25 + Math.random() * 0.25, color, size: 2 + Math.random() * 2.5, g: 300, type: 'spark' });
    }
    if (parts.length > 260) parts.splice(0, parts.length - 260);
  }
  function coins(x, y, n) {
    for (let i = 0; i < n; i++) {
      parts.push({ x, y, vx: (Math.random() - 0.5) * 260, vy: -220 - Math.random() * 200, life: 0, max: 0.9 + Math.random() * 0.3, color: '#ffd24a', size: 6, g: 700, type: 'coin', floor: GROUND - 4 });
    }
  }

  // ======================================================================
  // Som (WebAudio sintetizado)
  // ======================================================================
  const Sfx = {
    ac: null,
    init() { if (!this.ac) { try { this.ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ac = null; } } },
    tone(freq, dur, type, vol, slide) {
      if (!S.settings.sound || !this.ac) return;
      const t = this.ac.currentTime;
      const o = this.ac.createOscillator(), g = this.ac.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(this.ac.destination); o.start(t); o.stop(t + dur);
    },
    hit(crit) { this.tone(crit ? 220 : 160, 0.12, 'square', 0.035, 60); },
    coin() { this.tone(880, 0.08, 'triangle', 0.05); setTimeout(() => this.tone(1320, 0.12, 'triangle', 0.04), 60); },
    skill() { this.tone(330, 0.3, 'sawtooth', 0.04, 990); },
    buy() { this.tone(660, 0.07, 'triangle', 0.04, 990); },
  };

  // ======================================================================
  // Canvas e desenho
  // ======================================================================
  const cv = document.getElementById('cv') || document.createElement('canvas');
  let ctx = cv.getContext('2d'); // "let": as prévias de skin desenham o herói em outro canvas
  window.__gameCtx = ctx; // lab: the painted hero only replaces the arena's hero, not skin previews
  // Câmera: o cenário ocupa qualquer formato de tela. A área da ação (herói, monstro, escudeiros)
  // sempre cabe inteira; o que sobrar vira mais céu (em cima) ou mais paisagem (dos lados).
  const FOCUS = { x0: 140, x1: 905, y0: 40, y1: H };
  const cam = { s: 1, ox: 0, oy: 0, vw: W, vh: H };
  function resize() {
    const r = cv.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    // limita a resolução em telas muito grandes para não pesar
    const dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(3.5e6 / (w * h)));
    cv.width = Math.max(1, Math.round(w * dpr));
    cv.height = Math.max(1, Math.round(h * dpr));
    const s = Math.min(cv.width / (FOCUS.x1 - FOCUS.x0), cv.height / (FOCUS.y1 - FOCUS.y0));
    cam.s = s; cam.vw = cv.width / s; cam.vh = cv.height / s;
    cam.ox = (FOCUS.x0 + FOCUS.x1) / 2 - cam.vw / 2;
    // espaço que sobra na vertical: 65% vira céu e 35% vira chão, deixando a luta mais ao centro
    const extra = Math.max(0, cam.vh - (FOCUS.y1 - FOCUS.y0));
    cam.oy = FOCUS.y0 - extra * 0.65;
  }

  function hexToRgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(a, b, t) {
    const A = hexToRgb(a), B = hexToRgb(b);
    const r = Math.round(A[0] + (B[0] - A[0]) * t), g = Math.round(A[1] + (B[1] - A[1]) * t), bl = Math.round(A[2] + (B[2] - A[2]) * t);
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1);
  }
  const shade = (c, t) => (t >= 0 ? mix(c, '#ffffff', t) : mix(c, '#000000', -t));
  // ---- contorno estilo desenho animado ----
  const OLC = '#0e0812';
  let OL = false;
  function outline(on) { OL = on; }
  function strokeOL(lw) { ctx.strokeStyle = OLC; ctx.lineWidth = lw || 3.8; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
  function fillOL() { ctx.fill(); if (OL) strokeOL(); }
  function ellipse(x, y, rx, ry, rot) {
    rx = Math.max(0, rx); ry = Math.max(0, ry);
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); ctx.fill();
    if (OL && rx > 2.5 && ry > 2.5) strokeOL(Math.min(3.8, Math.min(rx, ry) * 0.36));
  }
  function rrect(x, y, w, h, r) {
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); ctx.fill();
    if (OL) strokeOL(Math.min(3.8, Math.min(w, h) * 0.3));
  }
  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ---- cenário (pré-renderizado por bioma) ----
  const bgCache = { idx: -1, key: null, canvas: null, x: 0, y: 0, w: W, h: H };
  let vignette = null;
  const BIOME_PROPS = [
    { far: ['tree', '#4f9a3a'], near: ['tree', '#5fb244'], rock: '#8c8c84' },
    { far: ['pine', '#1f4a30'], near: ['pine', '#2a5a3a'], rock: '#4a4a52' },
    { far: ['crystal', '#5fa8d8'], near: ['crystal', '#b66bff'], rock: '#3a3658' },
    { far: ['cactus', '#7aa05a'], near: ['cactus', '#5f9a4a'], rock: '#b38a56' },
    { far: ['deadtree', '#3a3a28'], near: ['deadtree', '#2a281a'], rock: '#4a4a36' },
    { far: ['ice', '#cfe4f4'], near: ['ice', '#dff0ff'], rock: '#9fb5c8' },
    { far: ['spire', '#3a1a14'], near: ['spire', '#2a120e'], rock: '#2a1a18' },
    { far: ['pillar', '#e6e0ff'], near: ['pillar', '#f4f0ff'], rock: '#b0a6d8' },
    { far: ['spire', '#24103a'], near: ['spire', '#1a0a2a'], rock: '#1a0f26' },
  ];
  function rrg(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); g.fill(); }
  const PROPS = {
    tree(g, x, y, s, col) {
      g.fillStyle = shade(col, -0.6); rrg(g, x - 6 * s, y - 64 * s, 12 * s, 64 * s, 3 * s);
      for (const [dx, dy, r] of [[-22, -72, 28], [22, -76, 30], [0, -102, 34]]) {
        const cx = x + dx * s, cy = y + dy * s, rr = r * s;
        const gr = g.createRadialGradient(cx - rr * 0.4, cy - rr * 0.5, rr * 0.1, cx, cy, rr);
        gr.addColorStop(0, shade(col, 0.3)); gr.addColorStop(1, shade(col, -0.2));
        g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, rr, 0, Math.PI * 2); g.fill();
      }
    },
    pine(g, x, y, s, col) {
      g.fillStyle = shade(col, -0.45); g.fillRect(x - 4 * s, y - 22 * s, 8 * s, 22 * s);
      for (let i = 0; i < 4; i++) {
        const w = (36 - i * 7) * s, base = y - (16 + 26 * i) * s;
        g.fillStyle = shade(col, -0.08 + i * 0.07);
        g.beginPath(); g.moveTo(x - w, base); g.lineTo(x, base - 44 * s); g.lineTo(x + w, base); g.closePath(); g.fill();
      }
    },
    cactus(g, x, y, s, col) {
      g.fillStyle = col;
      rrg(g, x - 9 * s, y - 74 * s, 18 * s, 74 * s, 9 * s);
      rrg(g, x - 28 * s, y - 52 * s, 11 * s, 28 * s, 5.5 * s); rrg(g, x - 28 * s, y - 32 * s, 22 * s, 10 * s, 5 * s);
      rrg(g, x + 17 * s, y - 62 * s, 11 * s, 26 * s, 5.5 * s); rrg(g, x + 6 * s, y - 44 * s, 22 * s, 10 * s, 5 * s);
      g.fillStyle = shade(col, 0.25); rrg(g, x - 5 * s, y - 70 * s, 4 * s, 62 * s, 2 * s);
    },
    deadtree(g, x, y, s, col, R) {
      g.strokeStyle = col; g.lineCap = 'round';
      const br = (bx, by, ang, len, w, d) => {
        const ex = bx + Math.cos(ang) * len, ey = by + Math.sin(ang) * len;
        g.lineWidth = w; g.beginPath(); g.moveTo(bx, by); g.lineTo(ex, ey); g.stroke();
        if (d > 0) { br(ex, ey, ang - 0.5 - R() * 0.3, len * 0.68, w * 0.62, d - 1); br(ex, ey, ang + 0.45 + R() * 0.3, len * 0.62, w * 0.62, d - 1); }
      };
      br(x, y, -Math.PI / 2 + (R() - 0.5) * 0.2, 50 * s, 10 * s, 3);
    },
    ice(g, x, y, s, col) {
      for (const [dx, h, w] of [[-14, 70, 14], [8, 96, 16], [26, 54, 11]]) {
        const bx = x + dx * s;
        g.fillStyle = col; g.beginPath(); g.moveTo(bx - w * s, y); g.lineTo(bx, y - h * s); g.lineTo(bx + w * s, y); g.closePath(); g.fill();
        g.save(); g.globalAlpha *= 0.6; g.fillStyle = '#ffffff';
        g.beginPath(); g.moveTo(bx - w * s * 0.6, y); g.lineTo(bx, y - h * s); g.lineTo(bx - w * s * 0.1, y); g.closePath(); g.fill(); g.restore();
      }
    },
    rock(g, x, y, s, col, R) {
      const pts = [];
      for (let i = 0; i <= 6; i++) { const a = Math.PI + (i / 6) * Math.PI; pts.push([x + Math.cos(a) * (30 + R() * 10) * s, y + Math.sin(a) * (22 + R() * 14) * s]); }
      g.fillStyle = col; g.beginPath(); g.moveTo(pts[0][0], y); for (const p of pts) g.lineTo(p[0], p[1]); g.closePath(); g.fill();
      g.fillStyle = shade(col, 0.2); g.beginPath(); g.moveTo(pts[1][0], pts[1][1]); g.lineTo(pts[2][0], pts[2][1]); g.lineTo(pts[3][0], pts[3][1]); g.lineTo(x - 4 * s, y - 8 * s); g.closePath(); g.fill();
    },
    spire(g, x, y, s, col, R) {
      const h = (90 + R() * 70) * s, w = (16 + R() * 8) * s;
      g.fillStyle = col; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w * 0.3, y - h * 0.6); g.lineTo(x, y - h); g.lineTo(x + w * 0.4, y - h * 0.55); g.lineTo(x + w, y); g.closePath(); g.fill();
      g.fillStyle = shade(col, 0.15); g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w * 0.3, y - h * 0.6); g.lineTo(x, y - h); g.lineTo(x - w * 0.05, y); g.closePath(); g.fill();
    },
    pillar(g, x, y, s, col, R) {
      const h = (80 + R() * 60) * s, w = 22 * s;
      g.fillStyle = shade(col, -0.12); g.fillRect(x - w * 0.8, y - h, w * 1.6, h);
      g.fillStyle = col; g.fillRect(x - w * 0.8, y - h, w * 0.7, h);
      g.fillStyle = shade(col, -0.25); for (let i = 1; i < 4; i++) g.fillRect(x - w * 0.8 + i * w * 0.4, y - h, 2 * s, h);
      g.fillStyle = shade(col, 0.05); g.fillRect(x - w * 1.1, y - 10 * s, w * 2.2, 10 * s);
      g.fillStyle = shade(col, -0.12); g.beginPath(); g.moveTo(x - w * 0.8, y - h); g.lineTo(x - w * 0.3, y - h - 12 * s); g.lineTo(x + w * 0.1, y - h - 4 * s); g.lineTo(x + w * 0.5, y - h - 16 * s); g.lineTo(x + w * 0.8, y - h); g.closePath(); g.fill();
    },
    crystal(g, x, y, s, col) {
      for (const [dx, h, w, a] of [[-12, 60, 12, -0.25], [4, 92, 15, 0.05], [20, 50, 10, 0.3]]) {
        g.save(); g.translate(x + dx * s, y); g.rotate(a);
        g.fillStyle = col; g.beginPath(); g.moveTo(-w * s, 0); g.lineTo(-w * s, -h * s * 0.75); g.lineTo(0, -h * s); g.lineTo(w * s, -h * s * 0.75); g.lineTo(w * s, 0); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(-w * s, 0); g.lineTo(-w * s, -h * s * 0.75); g.lineTo(0, -h * s); g.lineTo(0, 0); g.closePath(); g.fill();
        g.restore();
      }
    },
  };

  function buildVignette() {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const v = g.createRadialGradient(W / 2, H * 0.55, H * 0.3, W / 2, H * 0.55, W * 0.66);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.6, 'rgba(14,6,18,.18)'); v.addColorStop(1, 'rgba(10,4,16,.66)');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    vignette = c;
  }

  // Cenário: desenhado uma vez no tamanho e na resolução exatos da área visível (sem esticar),
  // e refeito só quando muda a região ou o tamanho da tela.
  function buildBg(idx, key) {
    const b = BIOMES[idx], P = BIOME_PROPS[idx];
    const M2 = 14; // margem para o tremor da tela
    const X0 = cam.ox - M2, Y0 = cam.oy - M2, X1 = cam.ox + cam.vw + M2, Y1 = cam.oy + cam.vh + M2;
    const SW = X1 - X0, s = Math.min(3, cam.s);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(SW * s)); c.height = Math.max(1, Math.ceil((Y1 - Y0) * s));
    const g = c.getContext('2d');
    g.setTransform(s, 0, 0, s, -X0 * s, -Y0 * s);
    const R = rng(idx * 131 + 7);
    // desenha um grupo num calque próprio e contorna com tinta (8 cópias deslocadas da silhueta)
    const inked = (draw, lw, col) => {
      const L = document.createElement('canvas'); L.width = c.width; L.height = c.height;
      const lg = L.getContext('2d'); lg.setTransform(s, 0, 0, s, -X0 * s, -Y0 * s); draw(lg);
      const Sx = document.createElement('canvas'); Sx.width = c.width; Sx.height = c.height;
      const sx = Sx.getContext('2d'); sx.drawImage(L, 0, 0); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = col; sx.fillRect(0, 0, Sx.width, Sx.height);
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
      const d = lw * s;
      for (let a = 0; a < 8; a++) g.drawImage(Sx, Math.cos(a * Math.PI / 4) * d, Math.sin(a * Math.PI / 4) * d);
      g.drawImage(L, 0, 0); g.restore();
    };

    // céu: do topo visível até o horizonte, com brilho perto do horizonte
    const sky = g.createLinearGradient(0, Math.min(0, Y0), 0, GROUND);
    sky.addColorStop(0, shade(b.sky[0], -0.08)); sky.addColorStop(0.55, b.sky[0]); sky.addColorStop(0.85, mix(b.sky[0], b.sky[1], 0.75)); sky.addColorStop(1, b.sky[1]);
    g.fillStyle = sky; g.fillRect(X0, Y0, SW, GROUND - Y0 + 2);
    const glow = g.createRadialGradient(W / 2, GROUND - 40, 20, W / 2, GROUND - 40, Math.max(SW, 600) * 0.7);
    glow.addColorStop(0, b.sky[1] + '66'); glow.addColorStop(1, b.sky[1] + '00');
    g.fillStyle = glow; g.fillRect(X0, Y0, SW, GROUND - Y0);
    if (b.stars) {
      const n = Math.round(SW * (GROUND - Y0) / 2600);
      for (let i = 0; i < n; i++) {
        g.globalAlpha = 0.25 + R() * 0.75; g.fillStyle = R() < 0.15 ? '#cfe0ff' : '#ffffff';
        const r = R() < 0.08 ? 1.7 : 0.8 + R() * 0.4;
        g.beginPath(); g.arc(X0 + R() * SW, Y0 + R() * (GROUND - 120 - Y0), r, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
    }
    if (!b.stars) {
      for (let i = 0; i < 7; i++) {
        const cy = Y0 + 30 + R() * Math.max(40, GROUND - 190 - Y0), cx = X0 + R() * SW, rw = 110 + R() * 220, rh = 5 + R() * 8;
        const tone = Math.min(1, Math.max(0, (cy - Y0) / (GROUND - Y0)));
        g.globalAlpha = 0.75; g.fillStyle = mix(mix(b.sky[0], b.sky[1], Math.min(1, tone + 0.45)), '#ffffff', 0.12);
        g.beginPath(); g.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2); g.fill();
        g.globalAlpha = 0.5; g.fillStyle = mix(b.sky[0], OLC, 0.25);
        g.beginPath(); g.ellipse(cx + rw * 0.08, cy + rh * 0.55, rw * 0.8, rh * 0.32, 0, 0, Math.PI * 2); g.fill();
        g.globalAlpha = 0.55; g.fillStyle = mix(b.sky[1], '#ffffff', 0.5);
        g.beginPath(); g.ellipse(cx - rw * 0.12, cy - rh * 0.4, rw * 0.66, rh * 0.42, 0, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
    }
    if (b.sun) {
      g.save(); g.lineWidth = 7;
      for (const [r, a] of [[52, 0.28], [74, 0.18], [100, 0.11], [130, 0.06]]) { g.globalAlpha = a; g.strokeStyle = b.sun; g.beginPath(); g.arc(720, 80, r, 0, Math.PI * 2); g.stroke(); }
      g.restore();
      g.save(); g.globalAlpha = 0.08; g.fillStyle = b.sun;
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * 0.5 + i * 0.17 + R() * 0.05, len = 900;
        g.beginPath(); g.moveTo(720, 80); g.lineTo(720 + Math.cos(a - 0.035) * len, 80 + Math.sin(a - 0.035) * len); g.lineTo(720 + Math.cos(a + 0.035) * len, 80 + Math.sin(a + 0.035) * len); g.closePath(); g.fill();
      }
      g.restore();
      const sg = g.createRadialGradient(720, 80, 10, 720, 80, 150);
      sg.addColorStop(0, b.sun); sg.addColorStop(0.25, b.sun + 'aa'); sg.addColorStop(1, b.sun + '00');
      g.fillStyle = sg; g.fillRect(560, -80, 320, 320);
      g.fillStyle = b.sun; g.beginPath(); g.arc(720, 80, 30, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff88'; g.beginPath(); g.arc(714, 74, 14, 0, Math.PI * 2); g.fill();
    }
    if (b.moon) {
      const mg = g.createRadialGradient(160, 70, 10, 160, 70, 110);
      mg.addColorStop(0, b.moon + '55'); mg.addColorStop(1, b.moon + '00');
      g.fillStyle = mg; g.fillRect(40, -40, 240, 230);
      g.fillStyle = b.moon; g.globalAlpha = 0.95; g.beginPath(); g.arc(160, 70, 26, 0, Math.PI * 2); g.fill();
      g.fillStyle = shade(b.moon, -0.12); g.beginPath(); g.arc(152, 64, 4, 0, Math.PI * 2); g.arc(164, 80, 3, 0, Math.PI * 2); g.fill();
      g.fillStyle = b.sky[0]; g.beginPath(); g.arc(174, 62, 24, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    }

    // duas cordilheiras distantes, com o cume iluminado de um lado
    const range = (baseY, peak, col, light) => {
      const pts = [];
      let mx = X0 - 40;
      pts.push([mx, baseY]);
      while (mx < X1 + 60) { const px = mx + 40 + R() * 40, py = baseY - peak * (0.55 + R() * 0.45); pts.push([px, py]); mx = px + 50 + R() * 60; pts.push([mx, baseY - peak * (0.15 + R() * 0.25)]); }
      g.fillStyle = col; g.beginPath(); g.moveTo(X0 - 40, GROUND);
      for (const [px, py] of pts) g.lineTo(px, py);
      g.lineTo(X1 + 60, GROUND); g.closePath(); g.fill();
      g.fillStyle = light;
      for (let i = 1; i < pts.length - 1; i += 2) {
        const [ax, ay] = pts[i - 1], [px, py] = pts[i], [bx2, by] = pts[i + 1];
        g.beginPath(); g.moveTo(px, py); g.lineTo(px + (bx2 - px) * 0.5, py + (by - py) * 0.5); g.lineTo(px + (ax - px) * 0.12, py + (ay - py) * 0.35); g.closePath(); g.fill();
      }
    };
    range(GROUND - 150, 150, mix(b.hills[0], b.sky[1], 0.84), mix(b.sky[1], '#ffffff', 0.45) + '55');
    range(GROUND - 120, 120, mix(b.hills[0], b.sky[1], 0.66), mix(b.sky[1], '#ffffff', 0.35) + '66');
    range(GROUND - 95, 95, mix(shade(b.hills[1], -0.1), b.sky[1], 0.42), mix(b.hills[0], '#ffffff', 0.3) + '66');
    // névoa sobre as montanhas
    const haze = g.createLinearGradient(0, GROUND - 210, 0, GROUND);
    haze.addColorStop(0, b.sky[1] + '00'); haze.addColorStop(1, b.sky[1] + '99');
    g.fillStyle = haze; g.fillRect(X0, GROUND - 210, SW, 210);

    // colinas com sombreado e borda iluminada
    const hill = (layer) => {
      const base = GROUND - (layer === 0 ? 110 : 50), amp = layer === 0 ? 40 : 26, f1 = 0.006 + layer * 0.004, ph = R() * 10;
      const yAt = (x) => base - Math.sin(x * f1 + ph) * amp - Math.sin(x * f1 * 2.7 + ph * 2) * amp * 0.4;
      const hg = g.createLinearGradient(0, base - amp * 1.4, 0, GROUND);
      hg.addColorStop(0, shade(b.hills[layer], 0.1)); hg.addColorStop(1, shade(b.hills[layer], -0.18));
      g.fillStyle = hg; g.beginPath(); g.moveTo(X0, GROUND);
      for (let x = X0; x <= X1 + 10; x += 8) g.lineTo(x, yAt(x));
      g.lineTo(X1 + 10, GROUND); g.closePath(); g.fill();
      // faixa de sombra nítida (sombreado em degraus)
      g.fillStyle = shade(b.hills[layer], -0.22); g.beginPath(); g.moveTo(X0, GROUND);
      for (let x = X0; x <= X1 + 10; x += 8) g.lineTo(x, yAt(x) + amp * 0.55 + Math.sin(x * f1 * 3.1 + ph) * amp * 0.25 + 10);
      g.lineTo(X1 + 10, GROUND); g.closePath(); g.fill();
      g.strokeStyle = shade(b.hills[layer], 0.32); g.lineWidth = 3; g.lineJoin = 'round';
      g.beginPath(); for (let x = X0; x <= X1 + 10; x += 8) { const y = yAt(x) + 2.5; if (x === X0) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke();
      g.strokeStyle = mix(shade(b.hills[layer], -0.6), OLC, 0.4); g.globalAlpha = layer ? 0.8 : 0.5; g.lineWidth = layer ? 2.4 : 1.6;
      g.beginPath(); for (let x = X0; x <= X1 + 10; x += 8) { const y = yAt(x); if (x === X0) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); g.globalAlpha = 1;
    };
    hill(0);
    // elementos distantes espalhados por toda a largura
    const nFar = Math.ceil(SW / 110);
    inked((lg) => {
      for (let i = 0; i < nFar; i++) {
        const x = X0 + (i + R() * 0.8) * (SW / nFar), sc = 0.42 + R() * 0.2;
        PROPS[P.far[0]](lg, x, GROUND - 55 - R() * 22, sc, mix(P.far[1], b.sky[1], 0.25), R);
      }
    }, 1, mix(shade(b.hills[0], -0.55), b.sky[1], 0.25));
    hill(1);
    if (b.crystals) {
      const nc = Math.ceil(SW / 150);
      for (let i = 0; i < nc; i++) PROPS.crystal(g, X0 + R() * SW, GROUND - 8, 0.35 + R() * 0.2, ['#7fd6ff', '#c86bff', '#58e0e0'][i % 3] + 'aa', R);
    }
    // elementos próximos só nas bordas, longe dos lutadores
    inked((lg) => {
      for (let x = X0 + 20 + R() * 30; x < X1; x += 80 + R() * 40) {
        if (x > 195 && x < 755) continue;
        PROPS[P.near[0]](lg, x, GROUND - 2, 0.8 + R() * 0.35, P.near[1], R);
      }
      PROPS.rock(lg, 120 + R() * 40, GROUND - 2, 0.6, P.rock, R);
      PROPS.rock(lg, 820 + R() * 40, GROUND - 2, 0.75, P.rock, R);
    }, 2.2, OLC);

    // chão: faixa de grama, terra com camadas e pedrinhas
    const gg = g.createLinearGradient(0, GROUND - 8, 0, Y1);
    gg.addColorStop(0, shade(b.ground, 0.12)); gg.addColorStop(Math.min(0.2, 16 / (Y1 - GROUND + 8)), b.ground);
    gg.addColorStop(Math.min(0.21, 17 / (Y1 - GROUND + 8)), shade(b.dirt, 0.1)); gg.addColorStop(1, shade(b.dirt, -0.5));
    g.fillStyle = gg; g.fillRect(X0, GROUND - 8, SW, Y1 - GROUND + 8);
    // camadas onduladas da terra
    for (let L = 0; L < 5; L++) {
      const y0 = GROUND + 30 + L * 30 + R() * 8;
      if (y0 > Y1) break;
      const wv = (x) => y0 + Math.sin(x * 0.018 + L * 2) * 4 + Math.sin(x * 0.05 + L) * 1.5;
      g.fillStyle = shade(b.dirt, -0.06 - L * 0.07); g.globalAlpha = 0.7;
      g.beginPath(); g.moveTo(X0, Y1 + 2);
      for (let x = X0; x <= X1 + 12; x += 12) g.lineTo(x, wv(x));
      g.lineTo(X1 + 12, Y1 + 2); g.closePath(); g.fill();
      g.strokeStyle = shade(b.dirt, -0.42 - L * 0.04); g.lineWidth = 1.6; g.globalAlpha = 0.55;
      g.beginPath(); for (let x = X0; x <= X1 + 12; x += 12) { if (x === X0) g.moveTo(x, wv(x)); else g.lineTo(x, wv(x)); } g.stroke();
      g.globalAlpha = 1;
    }
    // borda da grama
    g.fillStyle = shade(b.ground, 0.12);
    for (let x = X0; x <= X1; x += 14) { g.beginPath(); g.arc(x + R() * 4, GROUND - 7, 7 + R() * 3, Math.PI, 0); g.fill(); }
    g.fillStyle = shade(b.ground, -0.3); g.fillRect(X0, GROUND + 3, SW, 4);
    g.fillStyle = mix(shade(b.ground, -0.6), OLC, 0.35); g.fillRect(X0, GROUND + 7, SW, 1.6);
    // pedrinhas com luz e sombra
    const nStones = Math.round(SW * (Y1 - GROUND) / 1100);
    for (let i = 0; i < nStones; i++) {
      const sx2 = X0 + R() * SW, sy2 = GROUND + 16 + R() * (Y1 - GROUND - 18), r = 2 + R() * 6;
      g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(sx2 + 1, sy2 + r * 0.4, r, r * 0.45, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = shade(b.dirt, -0.22); g.beginPath(); g.ellipse(sx2, sy2, r, r * 0.6, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = mix(shade(b.dirt, -0.6), OLC, 0.3); g.lineWidth = r > 4 ? 1.4 : 0.9; g.stroke();
      g.fillStyle = shade(b.dirt, 0.22); g.beginPath(); g.ellipse(sx2 - r * 0.25, sy2 - r * 0.2, r * 0.45, r * 0.22, 0, 0, Math.PI * 2); g.fill();
    }
    // tufos de capim
    const nTufts = Math.round(SW / 9);
    g.lineCap = 'round';
    for (let i = 0; i < nTufts; i++) {
      const x = X0 + R() * SW;
      for (let j = 0; j < 3; j++) {
        g.strokeStyle = shade(b.ground, -0.25 + R() * 0.4); g.lineWidth = 1.8;
        g.beginPath(); g.moveTo(x + j * 2, GROUND - 6); g.lineTo(x + j * 2 + (R() - 0.5) * 8, GROUND - 12 - R() * 10); g.stroke();
      }
    }
    // trilha clara sob os lutadores
    const tr = g.createRadialGradient(W / 2 - 10, GROUND + 6, 10, W / 2 - 10, GROUND + 6, 340);
    tr.addColorStop(0, 'rgba(255,255,255,.12)'); tr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = tr; g.fillRect(X0, GROUND - 10, SW, 60);
    if (b.lava) {
      const nl = Math.ceil(SW / 180);
      for (let i = 0; i < nl; i++) {
        const lx = X0 + R() * SW, ly = GROUND + 45 + R() * Math.max(20, Y1 - GROUND - 60), rx = 40 + R() * 50;
        const lg = g.createRadialGradient(lx, ly, 2, lx, ly, rx);
        lg.addColorStop(0, '#ffd06a'); lg.addColorStop(0.5, '#ff6a1a'); lg.addColorStop(1, 'rgba(163,32,10,0)');
        g.fillStyle = lg; g.beginPath(); g.ellipse(lx, ly, rx, 8, 0, 0, Math.PI * 2); g.fill();
      }
    }
    Object.assign(bgCache, { idx, key, canvas: c, x: X0, y: Y0, w: SW, h: Y1 - Y0 });
  }

  function drawAmbient(t, b) {
    if (b.clouds) {
      for (let i = 0; i < 3; i++) {
        const x = ((i * 340 + t * (8 + i * 4)) % (W + 240)) - 120, y = 50 + i * 38;
        ctx.fillStyle = 'rgba(160,180,220,.35)'; ellipse(x + 4, y + 6, 50, 15);
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        ellipse(x, y, 46, 16); ellipse(x + 30, y - 10, 30, 16); ellipse(x - 28, y - 4, 26, 12); ellipse(x + 8, y - 16, 22, 14);
      }
    }
    const n = 28;
    for (let i = 0; i < n; i++) {
      const f = (i * 0.6180339) % 1, f2 = (i * 0.3819) % 1;
      let x, y, r = 2, col, a = 1;
      switch (b.fx) {
        case 'snow': x = (f * W + Math.sin(t + i) * 20 + t * 15) % W; y = (f2 * H + t * (30 + f * 30)) % GROUND; col = '#ffffff'; r = 1.5 + f * 2; break;
        case 'embers': x = (f * W + Math.sin(t * 2 + i) * 15) % W; y = GROUND - ((f2 * GROUND + t * (30 + f * 40)) % GROUND); col = f > 0.5 ? '#ffb14a' : '#ff5a2a'; r = 1.5 + f * 1.5; break;
        case 'fireflies': x = f * W + Math.sin(t * 0.7 + i) * 30; y = 120 + f2 * 220 + Math.cos(t * 0.9 + i * 2) * 20; col = '#e8ff8a'; a = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i)); r = 2; break;
        case 'sparkle': x = f * W; y = 30 + f2 * 300; col = '#bfefff'; a = Math.max(0, Math.sin(t * 2 + i * 1.7)); r = 1.5; break;
        case 'dust': x = (f * W + t * (40 + f * 60)) % W; y = GROUND - 10 - f2 * 120; col = '#fff0c8'; a = 0.5; r = 1.5; break;
        case 'spores': x = f * W + Math.sin(t * 0.5 + i) * 25; y = GROUND - ((f2 * 300 + t * 12) % 300); col = '#d8ff9a'; a = 0.6; r = 2; break;
        case 'motes': x = f * W + Math.sin(t * 0.4 + i) * 20; y = 40 + ((f2 * 300 + t * 10) % 300); col = '#fff7d6'; a = 0.4 + 0.6 * Math.abs(Math.sin(t + i)); r = 2; break;
        case 'void': x = f * W + Math.sin(t * 0.3 + i) * 40; y = 60 + f2 * 280; col = '#c46bff'; a = 0.3 + 0.4 * Math.abs(Math.sin(t * 1.3 + i)); r = 2.5; break;
        default: x = (f * W + t * (20 + f * 20)) % W; y = 150 + f2 * 180 + Math.sin(t * 2 + i) * 10; col = '#9fdc6a'; a = 0.7; r = 2.5; break;
      }
      ctx.globalAlpha = a; ctx.fillStyle = col; ellipse(x, y, r, r);
      if (b.fx === 'fireflies' || b.fx === 'void' || b.fx === 'embers') { ctx.globalAlpha = a * 0.25; ellipse(x, y, r * 3, r * 3); }
    }
    ctx.globalAlpha = 1;
  }

  // ---- escudo ----
  function shieldPath(w, h) {
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h / 2 + 7);
    ctx.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + 7, -h / 2);
    ctx.lineTo(w / 2 - 7, -h / 2);
    ctx.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + 7);
    ctx.lineTo(w / 2, -h * 0.05);
    ctx.quadraticCurveTo(w / 2, h * 0.3, 0, h / 2);
    ctx.quadraticCurveTo(-w / 2, h * 0.3, -w / 2, -h * 0.05);
    ctx.closePath();
  }
  function drawShield(level, w, h, t, back, alpha) {
    const tier = tierOf(level);
    const prevOL = OL;
    ctx.save();
    if (alpha !== undefined) ctx.globalAlpha = alpha;
    if (prevOL) { shieldPath(w, h); ctx.lineWidth = 11; ctx.strokeStyle = OLC; ctx.lineJoin = 'round'; ctx.stroke(); }
    OL = false;
    if (tier.glow) { ctx.shadowColor = tier.glow; ctx.shadowBlur = 16 + Math.sin(t * 3) * 6 + Math.max(0, level - TIERS.length + 1) * 2; }
    shieldPath(w, h);
    const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    g.addColorStop(0, shade(tier.c, 0.4)); g.addColorStop(0.45, tier.c); g.addColorStop(1, shade(tier.c, -0.35));
    ctx.fillStyle = g; ctx.fill();
    ctx.shadowBlur = 0;
    ctx.save(); shieldPath(w, h); ctx.clip();
    if (level < 2) {
      ctx.strokeStyle = shade(tier.c, -0.35); ctx.lineWidth = 2;
      for (const x of [-w / 4, 0, w / 4]) { ctx.beginPath(); ctx.moveTo(x, -h / 2); ctx.lineTo(x, h / 2); ctx.stroke(); }
      ctx.strokeStyle = shade(tier.c, -0.2); ctx.lineWidth = 1;
      for (const x of [-w / 8 * 3, -w / 8, w / 8, w / 8 * 3]) { ctx.beginPath(); ctx.moveTo(x, -h / 2); ctx.quadraticCurveTo(x + 3, 0, x - 1, h / 2); ctx.stroke(); }
    }
    if (level >= 4) {
      ctx.strokeStyle = shade(tier.r, 0.15); ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, -h / 2); ctx.lineTo(0, h / 2); ctx.moveTo(-w / 2, -h * 0.1); ctx.lineTo(w / 2, -h * 0.1); ctx.stroke();
    }
    // brilho que corre pelo escudo
    const sweep = ((t * 0.35 + level * 0.13) % 1.6) - 0.3;
    const sg = ctx.createLinearGradient(-w / 2 + sweep * w * 1.4 - 12, -h / 2, -w / 2 + sweep * w * 1.4 + 12, h / 2);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, `rgba(255,255,255,${level >= 3 ? 0.35 : 0.12})`); sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = 'rgba(255,255,255,.22)';
    ctx.beginPath(); ctx.ellipse(-w * 0.18, -h * 0.25, w * 0.2, h * 0.16, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.lineWidth = 5; ctx.strokeStyle = tier.r; shieldPath(w, h); ctx.stroke();
    ctx.save(); ctx.scale(0.84, 0.86); ctx.lineWidth = 1.5; ctx.strokeStyle = shade(tier.c, 0.45); ctx.globalAlpha *= 0.7; shieldPath(w, h); ctx.stroke(); ctx.restore();
    if (level >= 3) {
      ctx.fillStyle = shade(tier.r, 0.35);
      for (const [rx, ry] of [[-w / 2 + 6, -h / 2 + 6], [w / 2 - 6, -h / 2 + 6], [-w / 2 + 5, -h * 0.05], [w / 2 - 5, -h * 0.05]]) ellipse(rx, ry, 2.2, 2.2);
    }
    if (level >= 2) {
      ctx.fillStyle = tier.r; ellipse(0, -h * 0.1, w * 0.17, w * 0.17);
      const bg = ctx.createRadialGradient(-w * 0.03, -h * 0.13, 1, 0, -h * 0.1, w * 0.1);
      bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, shade(tier.c, 0.2));
      ctx.fillStyle = bg; ellipse(0, -h * 0.1, w * 0.09, w * 0.09);
    } else {
      ctx.strokeStyle = tier.r; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-w * 0.18, -h * 0.05); ctx.lineTo(0, h * 0.1); ctx.lineTo(w * 0.18, -h * 0.05); ctx.stroke();
    }
    if (level >= 7) {
      ctx.strokeStyle = tier.glow || '#fff'; ctx.lineWidth = 1.5; ctx.globalAlpha *= 0.7 + 0.3 * Math.sin(t * 4);
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5, r = w * 0.3;
        const px = Math.cos(a) * r, py = -h * 0.1 + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.stroke();
    }
    if (back) { ctx.globalAlpha = (alpha === undefined ? 1 : alpha) * 0.22; ctx.fillStyle = '#000'; shieldPath(w, h); ctx.fill(); }
    ctx.restore();
    OL = prevOL;
  }

  // ---- herói ----
  function limb(x1, y1, x2, y2, col, w) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = OLC; ctx.lineWidth = w + 6.5; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  function steel(x0, y0, x1, y1) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, '#d8e0ea'); g.addColorStop(0.31, '#aab6c6'); g.addColorStop(0.62, '#94a2b6'); g.addColorStop(0.63, '#5c6880'); g.addColorStop(1, '#3e4860');
    return g;
  }
  // ---- skins do herói: só mudam as cores ----
  const SKINS = [
    { id: 'padrao', name: T('Flistóvão Colombo'), cost: 0, pal: { cape1: '#e8503f', cape2: '#7a1a16', cape3: '#a8261e', sleeve: '#24507f', tunic: '#2f6fb3', tunicDark: '#1f4f88', trim: '#ffd24a', emblem: '#d99a24', belt: '#5a3a22', plume1: '#ff7a54', plume2: '#a8221a', legs: '#34395a', boot1: '#8a5a34', boot2: '#4e3018', band: '#8e99a8', metal: ['#f4f7fb', '#b4bfcc', '#5f6b7e'], chest: ['#ffffff', '#c9d2de', '#5f6b7e'] } },
    { id: 'floresta', name: T('Flistão Mato Grandão'), cost: 300, pal: { cape1: '#6fc24a', cape2: '#24501a', cape3: '#3f8a2a', sleeve: '#3a5a2a', tunic: '#4f8a36', tunicDark: '#2f5a22', trim: '#e8c860', emblem: '#8a6a2a', belt: '#5a3a1e', plume1: '#ffd24a', plume2: '#b08a1a', legs: '#3a3424', boot1: '#7a5a2e', boot2: '#3e2a14', band: '#b07a3a', metal: ['#ffe8c0', '#c88a4a', '#6a3a1a'], chest: ['#fff3d8', '#d09a5a', '#6a3a1a'] } },
    { id: 'gelo', name: T('Abominável Flister das Neves'), cost: 300, pal: { cape1: '#eaf6ff', cape2: '#6aa0c8', cape3: '#b0d4f0', sleeve: '#3a6a9a', tunic: '#5aa0d8', tunicDark: '#3a78b0', trim: '#bff4ff', emblem: '#7fd6ff', belt: '#2a4a6a', plume1: '#dff8ff', plume2: '#5a9ad0', legs: '#2a3a5a', boot1: '#8ab0d0', boot2: '#3a5a7a', band: '#9fd0f0', metal: ['#ffffff', '#cfe8ff', '#6a8aa8'], chest: ['#ffffff', '#dff2ff', '#7a9ab8'] } },
    { id: 'sombra', name: T('Flister sem cabeça'), cost: 300, pal: { cape1: '#8a4ac8', cape2: '#24083a', cape3: '#4a1a6a', sleeve: '#1e1a2a', tunic: '#2e2840', tunicDark: '#18141f', trim: '#c86bff', emblem: '#9a4ae0', belt: '#1a1420', plume1: '#c08aff', plume2: '#4a1a6a', legs: '#1a1726', boot1: '#3a3040', boot2: '#141018', band: '#4a4e60', metal: ['#a8aec0', '#4a4e60', '#1a1c28'], chest: ['#c8ccd8', '#5a5e70', '#1e2028'] } },
    { id: 'vulcao', name: T('Chama Flistinho'), cost: 300, pal: { cape1: '#2a1010', cape2: '#0a0404', cape3: '#ff5a1a', sleeve: '#3a1414', tunic: '#5a1a14', tunicDark: '#2a0c08', trim: '#ff8a2a', emblem: '#ffb03a', belt: '#1a0a08', plume1: '#ff8a2a', plume2: '#a8221a', legs: '#2a1410', boot1: '#4a2018', boot2: '#1a0808', band: '#ff6a1a', metal: ['#ff9a7a', '#c02818', '#4a0a06'], chest: ['#ffb08a', '#c8301e', '#3a0806'] } },
    { id: 'prata', name: T('Flistercúrio'), cost: 0, ach: 50, pal: { cape1: '#ffffff', cape2: '#9aa8c0', cape3: '#dfe6f2', sleeve: '#5a6a88', tunic: '#8a9ab8', tunicDark: '#5a6a88', trim: '#ffffff', emblem: '#cfe0ff', belt: '#3a4458', plume1: '#ffffff', plume2: '#aab8d0', legs: '#3a4458', boot1: '#aab4c8', boot2: '#4a5468', band: '#e8f0ff', metal: ['#ffffff', '#d6deea', '#7a869a'], chest: ['#ffffff', '#e6ecf6', '#7a869a'] } },
    { id: 'ouro', name: T('Midas Flistólico'), cost: 0, ach: 70, pal: { cape1: '#ffffff', cape2: '#bfae8a', cape3: '#e8e0d0', sleeve: '#8a6a1a', tunic: '#c8962a', tunicDark: '#8a6418', trim: '#fff3c0', emblem: '#ffffff', belt: '#6a4a12', plume1: '#ffffff', plume2: '#d8c8a0', legs: '#5a4420', boot1: '#d8aa4a', boot2: '#6a4a12', band: '#ffe08a', metal: ['#fff8d0', '#ffcf4a', '#a8700f'], chest: ['#fffbe8', '#ffd65e', '#a8700f'] } },
    { id: 'flistaile', name: T('O Último Flistólico'), cost: 0, ach: 'all', pal: { cape1: '#3a5ae8', cape2: '#14206a', cape3: '#ffd24a', sleeve: '#1e2f8a', tunic: '#2a44c0', tunicDark: '#1a2c8a', trim: '#ffd24a', emblem: '#ffd24a', belt: '#4a2a10', plume1: '#ffe68a', plume2: '#d99a24', legs: '#1a2058', boot1: '#9a6a34', boot2: '#4e3018', band: '#ffd24a', metal: ['#ffffff', '#e4eaf4', '#8a96aa'], chest: ['#ffffff', '#eef2f8', '#8a96aa'] } },
  ];
  let HP = SKINS[0].pal;
  const skinNeed = (sk) => (sk.ach === 'all' ? ACH.length : sk.ach || 0);
  function skinOwned(sk) { return sk.id === 'padrao' || (sk.ach ? achCount() >= skinNeed(sk) : !!S.skins.owned[sk.id]); }
  function currentSkin() { const sk = SKINS.find((x) => x.id === S.skins.current); return sk && skinOwned(sk) ? sk : SKINS[0]; }
  function hsteel(x0, y0, x1, y1) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, HP.metal[0]); g.addColorStop(0.45, HP.metal[1]); g.addColorStop(1, HP.metal[2]);
    return g;
  }
  // posição de contato: na frente do monstro, com o escudo encostando nele
  function heroContactX() { return M ? MX - 78 - 58 * M.size : MX - 150; }
  const easeIO = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
  function heroX() { return HX + easeIO(hero.pos) * (heroContactX() - HX); }

  function drawLeg(hipX, ang, bend) {
    ctx.save(); ctx.translate(hipX, -46); ctx.rotate(ang);
    // coxa e canela
    ctx.fillStyle = HP.legs; rrect(-6.5, -2, 13, 26, 5);
    ctx.save(); ctx.translate(0, 22); ctx.rotate(bend);
    ctx.fillStyle = HP.legs; rrect(-6, -2, 12, 14, 4);
    // bota com bico para a frente
    const bg = ctx.createLinearGradient(0, 8, 0, 24); bg.addColorStop(0, HP.boot1); bg.addColorStop(1, HP.boot2);
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.moveTo(-8, 8); ctx.lineTo(7, 8); ctx.quadraticCurveTo(9, 16, 17, 17); ctx.quadraticCurveTo(21, 19, 19, 24); ctx.lineTo(-8, 24); ctx.closePath(); fillOL();
    ctx.fillStyle = HP.trim; noOL(() => rrect(-7, 10, 13, 3, 1.5));
    ctx.restore();
    // joelheira
    ctx.fillStyle = hsteel(-7, 16, 7, 28); ellipse(0.5, 22, 8, 6.5);
    ctx.restore();
  }

  // ---- peças próprias de cada skin (mesmo tamanho do herói) ----
  let HSKIN = 'padrao';
  function leaf(x, y, a, s, col) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = col || '#5fb244'; ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.48, 0, 0, Math.PI * 2); ctx.fill();
    if (OL) { ctx.strokeStyle = OLC; ctx.lineWidth = 1.6; ctx.stroke(); }
    ctx.strokeStyle = 'rgba(30,70,20,.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-s * 0.8, 0); ctx.lineTo(s * 0.8, 0); ctx.stroke();
    ctx.restore();
  }
  // espinho (gelo ou sombra): triângulo apontando no ângulo "ang"
  function spike(x, y, ang, len, wid, c1, c2) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    const g = ctx.createLinearGradient(0, 0, len, 0); g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -wid); ctx.lineTo(len, 0); ctx.lineTo(0, wid); ctx.closePath(); ctx.fill();
    if (OL) { ctx.strokeStyle = OLC; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.moveTo(0, -wid * 0.55); ctx.lineTo(len * 0.8, -0.5); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  const iceSpike = (x, y, a, l, w2) => spike(x, y, a, l, w2, '#9fd8ff', '#ffffff');
  const shadowSpike = (x, y, a, l, w2) => spike(x, y, a, l, w2, '#2a1a3a', '#9a6ad8');
  function sparkleAt(x, y, r, a, col) {
    if (a <= 0.02) return;
    ctx.save(); ctx.globalAlpha *= a; ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = col || '#fff6c8'; starPath(x, y, r); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, r * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // escudo da skin (a padrão usa o escudo da forja)
  function skinShield(level, w, h, t, back) {
    if (HSKIN === 'padrao') { drawShield(level, w, h, t, back); return; }
    const ol = OL;
    ctx.save();
    if (HSKIN === 'floresta') {
      const r = Math.min(w, h) * 0.52;
      if (ol) { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.lineWidth = 11; ctx.strokeStyle = OLC; ctx.stroke(); }
      OL = false;
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
      g.addColorStop(0, back ? '#94643a' : '#b8844c'); g.addColorStop(0.6, '#7a4e26'); g.addColorStop(1, '#4a2e14');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(60,34,14,.55)'; ctx.lineWidth = 1.5;
      for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.ellipse(2, 1, r * 0.24 * i, r * 0.2 * i, 0.3, 0, Math.PI * 2); ctx.stroke(); }
      ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, r - 2.5, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#3f7a2a'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-r * 0.85, -r * 0.45); ctx.quadraticCurveTo(-r * 0.1, -r * 0.05, r * 0.75, r * 0.5); ctx.stroke();
      OL = ol;
      for (const [lx, ly, a] of [[-r * 0.6, -r * 0.4, -0.7], [-r * 0.15, -r * 0.14, 0.5], [r * 0.28, r * 0.14, -0.4], [r * 0.62, r * 0.45, 0.8]]) leaf(lx, ly, a, 7);
      ctx.fillStyle = '#ffd24a'; ellipse(0, 0, 4, 4);
    } else if (HSKIN === 'gelo') {
      for (const [x, y, a, l] of [[-w * 0.4, -h * 0.4, -2.3, 15], [w * 0.4, -h * 0.4, -0.84, 15], [0, -h * 0.5, -Math.PI / 2, 13], [-w * 0.5, -h * 0.02, Math.PI, 12], [w * 0.5, -h * 0.02, 0, 12], [-w * 0.3, h * 0.32, 2.3, 11], [w * 0.3, h * 0.32, 0.84, 11]]) iceSpike(x, y, a, l, 5);
      if (ol) { shieldPath(w, h); ctx.lineWidth = 11; ctx.strokeStyle = OLC; ctx.lineJoin = 'round'; ctx.stroke(); }
      OL = false;
      shieldPath(w, h);
      const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
      g.addColorStop(0, '#f4fcff'); g.addColorStop(0.45, back ? '#8ac4ec' : '#a8dcff'); g.addColorStop(1, '#3a7ab8');
      ctx.fillStyle = g; ctx.fill();
      ctx.save(); shieldPath(w, h); ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (const [x, y] of [[-w / 2, -h / 2], [w / 2, -h / 2], [-w / 2, h * 0.1], [w / 2, h * 0.1], [0, h / 2]]) { ctx.moveTo(0, -h * 0.08); ctx.lineTo(x, y); }
      ctx.stroke();
      const sw = ((t * 0.5) % 1.6) - 0.3;
      const sg = ctx.createLinearGradient(-w / 2 + sw * w * 1.4 - 10, -h / 2, -w / 2 + sw * w * 1.4 + 10, h / 2);
      sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,.5)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg; ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.restore();
      ctx.strokeStyle = '#e8f8ff'; ctx.lineWidth = 4; shieldPath(w, h); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(0, -h * 0.3); ctx.lineTo(w * 0.12, -h * 0.08); ctx.lineTo(0, h * 0.14); ctx.lineTo(-w * 0.12, -h * 0.08); ctx.closePath(); ctx.fill();
    } else if (HSKIN === 'sombra') {
      if (ol) { shieldPath(w, h); ctx.lineWidth = 11; ctx.strokeStyle = OLC; ctx.lineJoin = 'round'; ctx.stroke(); }
      OL = false;
      shieldPath(w, h);
      const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
      g.addColorStop(0, '#4a3a5e'); g.addColorStop(0.5, '#1e1628'); g.addColorStop(1, '#08060c');
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = '#2a1f38'; ctx.lineWidth = 5; shieldPath(w, h); ctx.stroke();
      ctx.save(); ctx.scale(0.84, 0.86); ctx.strokeStyle = '#6a3aa0'; ctx.lineWidth = 1.5; shieldPath(w, h); ctx.stroke(); ctx.restore();
      // runa roxa brilhando
      const p = 0.65 + 0.35 * Math.sin(t * 3);
      ctx.shadowColor = '#b66bff'; ctx.shadowBlur = 10 + p * 10;
      ctx.strokeStyle = `rgba(214,170,255,${0.6 + 0.4 * p})`; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, -h * 0.08, w * 0.2, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-w * 0.16, -h * 0.08); ctx.quadraticCurveTo(0, -h * 0.22, w * 0.16, -h * 0.08); ctx.quadraticCurveTo(0, h * 0.06, -w * 0.16, -h * 0.08); ctx.stroke();
      ctx.fillStyle = '#e6c8ff'; ellipse(0, -h * 0.08, 2.6, 2.6);
      ctx.shadowBlur = 0;
    } else if (HSKIN === 'ouro' || HSKIN === 'prata') {
      const C = HSKIN === 'ouro'
        ? { glow: '#ffe27a', stops: ['#fffbe0', '#ffd84a', '#c8891c', '#ffe68a', '#a8700f'], rim: '#fff3c0', inner: '#a8700f', gem: '#ffcf4a', spark: '#fff6c8' }
        : { glow: '#dfeaff', stops: ['#ffffff', '#e2e8f2', '#8e9ab0', '#f4f8ff', '#5e687c'], rim: '#ffffff', inner: '#5e687c', gem: '#cfe0ff', spark: '#ffffff' };
      if (ol) { shieldPath(w, h); ctx.lineWidth = 11; ctx.strokeStyle = OLC; ctx.lineJoin = 'round'; ctx.stroke(); }
      OL = false;
      ctx.shadowColor = C.glow; ctx.shadowBlur = 16 + Math.sin(t * 3) * 6;
      shieldPath(w, h);
      const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
      C.stops.forEach((c, i) => g.addColorStop([0, 0.3, 0.55, 0.8, 1][i], c));
      ctx.fillStyle = g; ctx.fill();
      ctx.shadowBlur = 0;
      ctx.save(); shieldPath(w, h); ctx.clip();
      const sw = ((t * 0.8) % 1.5) - 0.25;
      const sg = ctx.createLinearGradient(-w / 2 + sw * w * 1.4 - 14, -h / 2, -w / 2 + sw * w * 1.4 + 14, h / 2);
      sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,.85)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg; ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.restore();
      ctx.strokeStyle = C.rim; ctx.lineWidth = 4.5; shieldPath(w, h); ctx.stroke();
      ctx.save(); ctx.scale(0.82, 0.84); ctx.strokeStyle = C.inner; ctx.lineWidth = 2; shieldPath(w, h); ctx.stroke(); ctx.restore();
      const gg = ctx.createRadialGradient(-2, -h * 0.13, 1, 0, -h * 0.1, w * 0.16);
      gg.addColorStop(0, '#ffffff'); gg.addColorStop(1, C.gem);
      ctx.fillStyle = gg; ellipse(0, -h * 0.1, w * 0.13, w * 0.13);
      sparkleAt(-w * 0.22, -h * 0.28, 7, Math.max(0, Math.sin(t * 2.3)), C.spark);
      sparkleAt(w * 0.2, h * 0.12, 6, Math.max(0, Math.sin(t * 2.3 + 2)), C.spark);
    } else if (HSKIN === 'vulcao') {
      if (ol) { shieldPath(w, h); ctx.lineWidth = 11; ctx.strokeStyle = OLC; ctx.lineJoin = 'round'; ctx.stroke(); }
      OL = false;
      shieldPath(w, h);
      const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
      g.addColorStop(0, '#4a2a26'); g.addColorStop(0.5, '#1e1210'); g.addColorStop(1, '#0a0606');
      ctx.fillStyle = g; ctx.fill();
      // fendas de lava pulsando
      const p = 0.65 + 0.35 * Math.sin(t * 3.4);
      ctx.save(); shieldPath(w, h); ctx.clip();
      ctx.shadowColor = '#ff6a1a'; ctx.shadowBlur = 8 + p * 8;
      ctx.strokeStyle = `rgba(255,${140 + Math.round(p * 60)},60,${0.75 + 0.25 * p})`; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-w * 0.1, -h / 2); ctx.lineTo(-w * 0.02, -h * 0.25); ctx.lineTo(-w * 0.18, -h * 0.05); ctx.lineTo(-w * 0.05, h * 0.18); ctx.lineTo(-w * 0.12, h / 2);
      ctx.moveTo(-w * 0.02, -h * 0.25); ctx.lineTo(w * 0.2, -h * 0.18); ctx.lineTo(w * 0.32, -h * 0.32);
      ctx.moveTo(-w * 0.05, h * 0.18); ctx.lineTo(w * 0.18, h * 0.12); ctx.lineTo(w * 0.28, h * 0.3);
      ctx.moveTo(-w * 0.18, -h * 0.05); ctx.lineTo(-w * 0.4, -h * 0.1);
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = '#3a1a14'; ctx.lineWidth = 5; shieldPath(w, h); ctx.stroke();
      ctx.save(); ctx.scale(0.86, 0.88); ctx.strokeStyle = '#c02818'; ctx.lineWidth = 1.5; shieldPath(w, h); ctx.stroke(); ctx.restore();
      ctx.shadowColor = '#ff8a2a'; ctx.shadowBlur = 10;
      const cg = ctx.createRadialGradient(-1, -h * 0.12, 1, 0, -h * 0.1, w * 0.12);
      cg.addColorStop(0, '#fff0b0'); cg.addColorStop(1, '#ff5a1a');
      ctx.fillStyle = cg; ellipse(0, -h * 0.1, w * 0.1, w * 0.1);
      ctx.shadowBlur = 0;
    } else if (HSKIN === 'flistaile') {
      drawRoyalShield(w, h, t, ol);
    }
    OL = ol;
    ctx.restore();
  }
  // escudo real do Flistaile: campo azul, borda de ouro e estrela branca
  function drawRoyalShield(w, h, t, ol) {
    if (ol) { shieldPath(w, h); ctx.lineWidth = 11; ctx.strokeStyle = OLC; ctx.lineJoin = 'round'; ctx.stroke(); }
    const was = OL; OL = false;
    ctx.save();
    ctx.shadowColor = '#ffe68a'; ctx.shadowBlur = 10 + Math.sin(t * 2.5) * 4;
    shieldPath(w, h);
    const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    g.addColorStop(0, '#5a7aff'); g.addColorStop(0.5, '#2a44c0'); g.addColorStop(1, '#101c66');
    ctx.fillStyle = g; ctx.fill();
    ctx.shadowBlur = 0;
    ctx.save(); shieldPath(w, h); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(-w / 2, -h / 2, w / 2, h);
    const sw = ((t * 0.5) % 1.6) - 0.3;
    const sg = ctx.createLinearGradient(-w / 2 + sw * w * 1.4 - 12, -h / 2, -w / 2 + sw * w * 1.4 + 12, h / 2);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,.4)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.restore();
    const rg = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    rg.addColorStop(0, '#fff3c0'); rg.addColorStop(0.5, '#ffd24a'); rg.addColorStop(1, '#b07a1a');
    ctx.strokeStyle = rg; ctx.lineWidth = Math.max(4, w * 0.08); shieldPath(w, h); ctx.stroke();
    ctx.save(); ctx.scale(0.8, 0.82); ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 1.6; shieldPath(w, h); ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#ffffff'; ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 6;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? w * 0.09 : w * 0.22; ctx.lineTo(Math.cos(a) * r, -h * 0.1 + Math.sin(a) * r); }
    ctx.closePath(); ctx.fill();
    ctx.restore();
    OL = was;
  }
  // aura em volta do herói (atrás = antes do corpo; frente = depois)
  function skinAura(t, behind) {
    if (HSKIN === 'sombra') {
      ctx.save();
      if (behind) {
        const gl = ctx.createRadialGradient(0, -80, 10, 0, -80, 110);
        gl.addColorStop(0, 'rgba(90,30,160,.4)'); gl.addColorStop(1, 'rgba(90,30,160,0)');
        ctx.fillStyle = gl; ctx.fillRect(-120, -200, 240, 220);
        // poça de escuridão no chão
        const pg = ctx.createRadialGradient(0, 0, 4, 0, 0, 70);
        pg.addColorStop(0, 'rgba(10,4,20,.75)'); pg.addColorStop(1, 'rgba(10,4,20,0)');
        ctx.fillStyle = pg; ctx.beginPath(); ctx.ellipse(0, 0, 70, 16, 0, 0, Math.PI * 2); ctx.fill();
      }
      const n = behind ? 12 : 6;
      for (let i = 0; i < n; i++) {
        const ph = (t * 0.35 + i / n) % 1, a = i * 1.3 + t * (behind ? 0.5 : -0.6);
        const x = Math.cos(a) * (behind ? 44 : 32), y = (behind ? -60 : -18) + Math.sin(a) * (behind ? 50 : 18) - ph * 60;
        const r = (behind ? 22 : 13) * (1 - ph) + 6;
        const sg = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
        sg.addColorStop(0, `rgba(10,4,22,${(behind ? 0.75 : 0.55) * (1 - ph)})`); sg.addColorStop(0.75, `rgba(40,14,70,${(behind ? 0.55 : 0.4) * (1 - ph)})`); sg.addColorStop(1, 'rgba(120,60,200,0)');
        ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    } else if (HSKIN === 'vulcao') {
      if (behind) {
        const gl = ctx.createRadialGradient(0, -60, 10, 0, -60, 100);
        gl.addColorStop(0, 'rgba(255,90,20,.3)'); gl.addColorStop(1, 'rgba(255,90,20,0)');
        ctx.fillStyle = gl; ctx.fillRect(-110, -170, 220, 190);
      }
      // brasas subindo
      for (let i = 0; i < (behind ? 8 : 4); i++) {
        const ph = (t * 0.5 + i / (behind ? 8 : 4) + (behind ? 0 : 0.13)) % 1;
        const x = Math.sin(i * 2.4 + t) * 34, y = -6 - ph * 150;
        ctx.fillStyle = `rgba(255,${150 + Math.round((1 - ph) * 90)},60,${0.85 * (1 - ph)})`;
        ctx.beginPath(); ctx.arc(x, y, 2.6 * (1 - ph) + 1, 0, Math.PI * 2); ctx.fill();
      }
    } else if (HSKIN === 'ouro' || HSKIN === 'prata' || HSKIN === 'flistaile') {
      const AC = HSKIN === 'prata' ? '210,225,255' : HSKIN === 'flistaile' ? '255,236,170' : '255,224,110';
      const SP = HSKIN === 'prata' ? '#ffffff' : '#fff6c8';
      if (behind) {
        const p = 0.8 + 0.2 * Math.sin(t * 2.5);
        const gl = ctx.createRadialGradient(0, -80, 10, 0, -80, 110 * p);
        gl.addColorStop(0, `rgba(${AC},${HSKIN === 'flistaile' ? 0.26 : 0.38})`); gl.addColorStop(1, `rgba(${AC},0)`);
        ctx.fillStyle = gl; ctx.fillRect(-120, -200, 240, 220);
      } else {
        // cintilações pela armadura
        sparkleAt(12, -96, 8, Math.max(0, Math.sin(t * 2.1)), SP);
        sparkleAt(-6, -150, 7, Math.max(0, Math.sin(t * 2.1 + 1.6)), SP);
        sparkleAt(20, -100, 6, Math.max(0, Math.sin(t * 2.1 + 3.1)), SP);
        sparkleAt(-14, -70, 6, Math.max(0, Math.sin(t * 2.1 + 4.4)), SP);
      }
    }
  }
  // detalhes no peitoral
  function skinChest(t) {
    if (HSKIN === 'vulcao') {
      ctx.save(); ctx.shadowColor = '#ff6a1a'; ctx.shadowBlur = 8;
      ctx.strokeStyle = `rgba(255,170,70,${0.6 + 0.35 * Math.sin(t * 3.4)})`; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-10, -100); ctx.lineTo(-4, -90); ctx.lineTo(-12, -80); ctx.lineTo(-6, -68); ctx.moveTo(-4, -90); ctx.lineTo(10, -94); ctx.moveTo(-12, -80); ctx.lineTo(4, -76); ctx.lineTo(14, -66); ctx.stroke();
      ctx.restore();
      return;
    }
    if (HSKIN === 'floresta') {
      curveOL('#6a4422', 3.5, () => { ctx.moveTo(-17, -100); ctx.quadraticCurveTo(-2, -86, 20, -66); });
      curveOL('#6a4422', 2.5, () => { ctx.moveTo(-14, -72); ctx.quadraticCurveTo(-4, -80, 4, -96); });
      leaf(-8, -92, -0.6, 6); leaf(10, -76, 0.6, 6); leaf(0, -84, 2.2, 5, '#4f9a36');
    } else if (HSKIN === 'gelo') {
      iceSpike(-15, -96, -2.5, 11, 3.2); iceSpike(-18, -80, -2.9, 9, 2.8); iceSpike(22, -88, -0.3, 9, 2.8);
    } else if (HSKIN === 'sombra') {
      ctx.save(); ctx.shadowColor = '#b66bff'; ctx.shadowBlur = 8;
      ctx.strokeStyle = `rgba(200,150,255,${0.55 + 0.35 * Math.sin(t * 3)})`; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-6, -98); ctx.lineTo(4, -84); ctx.lineTo(14, -98); ctx.moveTo(4, -84); ctx.lineTo(4, -66); ctx.stroke();
      ctx.restore();
    }
  }
  // cabeça de escuridão do Cavaleiro Sombrio (no lugar do rosto e do elmo)
  function voidHead(t) {
    for (let i = 0; i < 6; i++) {
      const ph = (t * 0.6 + i / 6) % 1;
      ctx.fillStyle = `rgba(20,8,36,${0.5 * (1 - ph)})`;
      ctx.beginPath(); ctx.arc(2 + Math.sin(t * 2 + i) * 6, -8 - ph * 30, 9 * (1 - ph) + 3, 0, Math.PI * 2); ctx.fill();
    }
    const g = ctx.createRadialGradient(8, -2, 2, 5, 3, 21);
    g.addColorStop(0, '#2a1840'); g.addColorStop(0.7, '#0c0616'); g.addColorStop(1, '#050208');
    ctx.fillStyle = g; ellipse(5, 3, 18, 18.5);
    // capuz de sombra com pontas
    shadowSpike(-10, -12, -2.2, 14, 4); shadowSpike(2, -16, -1.75, 12, 3.5);
    ctx.save();
    ctx.shadowColor = '#c890ff'; ctx.shadowBlur = 12;
    const blink = (t % 3.7) > 3.58 ? 0.2 : 1;
    ctx.fillStyle = '#e8ccff'; ellipse(11, 2, 3.4, 1.8 * blink); ellipse(18, 2.6, 2.8, 1.5 * blink);
    ctx.restore();
  }
  // enfeite no lugar do penacho (cabeça, coordenadas do elmo)
  function skinCrest(t, wave, run) {
    if (HSKIN === 'vulcao') {
      const bone1 = '#5a1a10', bone2 = '#f0d6a8';
      // chifres curvados para trás
      spike(-8, -22, -2.55, 30, 5, bone1, bone2); spike(3, -24, -2.05, 26, 4.5, bone1, bone2);
      // crista de espinhos na nuca
      spike(-18, -14, -2.95, 13, 3.6, '#8a1a10', '#ff6a3a'); spike(-21, -2, 3.08, 12, 3.4, '#8a1a10', '#ff6a3a'); spike(-18, 10, 2.75, 10, 3, '#8a1a10', '#ff6a3a');
      // escamas no topo do elmo
      noOL(() => { ctx.strokeStyle = 'rgba(60,6,4,.5)'; ctx.lineWidth = 1.4; for (const [sx, sy] of [[-12, -16], [-4, -20], [-14, -6], [-6, -11]]) { ctx.beginPath(); ctx.arc(sx, sy, 4, 0.2, Math.PI - 0.2); ctx.stroke(); } });
      // focinho do dragão (mandíbula de cima, por cima da testa)
      const sg = ctx.createLinearGradient(0, -18, 0, -4);
      sg.addColorStop(0, '#e8483a'); sg.addColorStop(1, '#8a1a10');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.moveTo(-3, -15); ctx.lineTo(22, -16); ctx.quadraticCurveTo(34, -14, 36, -8); ctx.lineTo(31, -4); ctx.lineTo(-3, -5); ctx.closePath(); fillOL();
      noOL(() => {
        ctx.fillStyle = '#2a0604'; ellipse(32, -10, 1.6, 1.1);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); for (const x of [6, 13, 20, 27]) { ctx.moveTo(x, -5); ctx.lineTo(x + 2, 0); ctx.lineTo(x + 4, -5); } ctx.fill();
      });
      // olho de dragão no elmo
      ctx.save(); ctx.shadowColor = '#ffb030'; ctx.shadowBlur = 8;
      noOL(() => { ctx.fillStyle = '#ffd23a'; ellipse(8, -20, 4.2, 2.6, -0.15); ctx.fillStyle = '#1a0604'; ellipse(8.5, -20, 1, 2.3); });
      ctx.restore();
      return true;
    }
    if (HSKIN === 'floresta') {
      const wood = '#7a4e26';
      curveOL(wood, 4.2, () => { ctx.moveTo(-6, -22); ctx.lineTo(-13, -38); ctx.lineTo(-24, -50); });
      curveOL(wood, 3, () => { ctx.moveTo(-13, -38); ctx.lineTo(-4, -50); });
      curveOL(wood, 2.6, () => { ctx.moveTo(-19, -45); ctx.lineTo(-30, -44); });
      curveOL(wood, 4.2, () => { ctx.moveTo(8, -23); ctx.lineTo(12, -40); ctx.lineTo(6, -55); });
      curveOL(wood, 3, () => { ctx.moveTo(12, -40); ctx.lineTo(22, -50); });
      leaf(-25, -51, -0.4, 6); leaf(23, -51, 0.6, 5.5); leaf(-4, -51, 1.2, 5, '#4f9a36');
      return true;
    }
    if (HSKIN === 'gelo') {
      iceSpike(-14, -14, -2.3, 15, 4); iceSpike(-6, -22, -1.95, 20, 4.5); iceSpike(4, -24, -1.6, 22, 4.6); iceSpike(14, -20, -1.25, 16, 4);
      return true;
    }
    return false;
  }
  // enfeite na ombreira da frente
  function skinShoulder(t) {
    if (HSKIN === 'floresta') { leaf(8, -105, -0.9, 7); leaf(19, -106, 0.2, 7, '#4f9a36'); }
    else if (HSKIN === 'gelo') { iceSpike(8, -104, -2.0, 15, 4); iceSpike(16, -106, -1.45, 13, 3.6); iceSpike(23, -100, -0.7, 10, 3); }
    else if (HSKIN === 'sombra') { shadowSpike(8, -104, -2.0, 14, 4); shadowSpike(17, -106, -1.4, 12, 3.5); }
    else if (HSKIN === 'vulcao') { spike(8, -104, -2.0, 15, 4, '#5a0a06', '#ff6a3a'); spike(17, -106, -1.4, 13, 3.6, '#5a0a06', '#ff6a3a'); spike(24, -99, -0.75, 10, 3, '#5a0a06', '#ff6a3a'); }
  }

  function drawHero(t) {
    if (window.__painted && window.__painted.hero && ctx === window.__gameCtx) {
      // lab: the painted hero, posed from the same state the drawn hero uses
      const hx = heroX();
      const bL = hero.bashL > 0 ? Math.sin((1 - hero.bashL) * Math.PI) : 0;
      const bR = hero.bashR > 0 ? Math.sin((1 - hero.bashR) * Math.PI) : 0;
      ctx.fillStyle = 'rgba(10,8,30,.35)'; ellipse(hx, GROUND + 2, 50 + Math.max(bL, bR) * 6, 9);
      window.__painted.hero.draw(ctx, hx, GROUND, { t, step: hero.step, vel: hero.vel, pos: hero.pos, bL, bR, scale: 0.115 });
      return;
    }
    const hx = heroX();
    const bL = hero.bashL > 0 ? Math.sin((1 - hero.bashL) * Math.PI) : 0;
    const bR = hero.bashR > 0 ? Math.sin((1 - hero.bashR) * Math.PI) : 0;
    const bash = Math.max(bL, bR);
    const run = Math.min(1, Math.abs(hero.vel));
    const stride = Math.sin(hero.step) * run;
    const idle = 1 - run;
    const br = Math.sin(t * 2.6) * idle;
    const hop = -Math.abs(Math.sin(hero.step)) * 6 * run;
    const lean = Math.max(-0.12, Math.min(0.22, hero.vel * 0.16)) + bash * 0.16;
    ctx.save();
    ctx.translate(hx, GROUND);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ellipse(0, 2, 46 + bash * 6, 10);
    ctx.translate(0, hop);
    ctx.rotate(lean);
    outline(true);
    const wave = Math.sin(t * 4) * 5 + run * 16 + bash * 10;
    skinAura(t, true);

    // Flistaile olha para a direita: o braço de trás é o ESQUERDO e o da frente é o DIREITO.
    // braço e escudo de trás (mão esquerda): sempre atrás do corpo; na escudada avança por trás do tronco
    {
      const lx = -36 + bL * 112, ly = -82 - bR * 8 - bL * 14 + br;
      limb(-4, -92 + br, -22 + bL * 86, -84 - bR * 6 - bL * 12, HP.sleeve, 11);
      ctx.save(); ctx.translate(lx, ly); ctx.rotate(-0.16 - bR * 0.2 - run * 0.15 * (1 - bL) + bL * 0.38);
      const ls = 1 + bL * 0.1; ctx.scale(ls, ls);
      skinShield(S.shields.left, 48, 60, t, bL < 0.35);
      ctx.restore();
    }

    // pernas (a de trás primeiro)
    drawLeg(-8, -0.55 * stride - bash * 0.35, Math.max(0, stride) * 0.7 + bash * 0.2);
    drawLeg(8, 0.55 * stride + bash * 0.45, Math.max(0, -stride) * 0.7);

    ctx.save(); ctx.translate(0, br * 0.8);
    // saiote de placas
    ctx.fillStyle = HP.tunic;
    ctx.beginPath(); ctx.moveTo(-20, -60); ctx.lineTo(22, -60); ctx.quadraticCurveTo(28, -48, 24, -38); ctx.quadraticCurveTo(2, -32, -22, -38); ctx.quadraticCurveTo(-25, -48, -20, -60); ctx.closePath(); fillOL();
    noOL(() => {
      ctx.strokeStyle = HP.tunicDark; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-6, -58); ctx.lineTo(-8, -36); ctx.moveTo(9, -58); ctx.lineTo(10, -35); ctx.stroke();
      ctx.fillStyle = HP.trim; ctx.fillRect(-21, -41, 45, 2.5);
    });
    // peitoral arredondado
    const pg2 = ctx.createRadialGradient(10, -92, 4, 2, -82, 34);
    pg2.addColorStop(0, HP.chest[0]); pg2.addColorStop(0.35, HP.chest[1]); pg2.addColorStop(1, HP.chest[2]);
    ctx.fillStyle = pg2;
    ctx.beginPath(); ctx.moveTo(-17, -104); ctx.quadraticCurveTo(2, -110, 21, -104); ctx.quadraticCurveTo(28, -84, 21, -60); ctx.lineTo(-18, -60); ctx.quadraticCurveTo(-24, -84, -17, -104); ctx.closePath(); fillOL();
    noOL(() => {
      ctx.strokeStyle = 'rgba(70,80,100,.55)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(4, -106); ctx.quadraticCurveTo(7, -84, 3, -62); ctx.stroke();
      // emblema: duas divisas douradas
      ctx.strokeStyle = HP.emblem; ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-3, -92); ctx.lineTo(5, -85); ctx.lineTo(13, -92); ctx.moveTo(-3, -84); ctx.lineTo(5, -77); ctx.lineTo(13, -84); ctx.stroke();
    });
    // cinto
    ctx.fillStyle = HP.belt; rrect(-20, -64, 44, 9, 3);
    ctx.fillStyle = HP.trim; rrect(1, -65.5, 11, 12, 2.5);
    noOL(() => { ctx.fillStyle = HP.belt; ctx.fillRect(4, -62, 5, 6); });
    skinChest(t);

    // cabeça (mais redonda e um pouco maior)
    ctx.save(); ctx.translate(4, -128); ctx.rotate(-lean * 0.4);
    if (HSKIN === 'sombra') voidHead(t); else {
    ctx.fillStyle = '#f2c79b'; ellipse(5, 3, 18, 18.5);
    // rosto
    noOL(() => {
      ctx.fillStyle = 'rgba(255,140,120,.4)'; ellipse(15.5, 11, 4, 2.6);
      const blink = (t % 4.2) > 4.05 ? 0.15 : 1;
      ctx.fillStyle = '#ffffff'; ellipse(11.5, 3, 4.8, 5.8 * blink);
      if (blink > 0.5) {
        ctx.fillStyle = '#2b4a8a'; ellipse(13, 3.8, 3.2, 4);
        ctx.fillStyle = '#0f1426'; ellipse(13.5, 4.2, 1.7, 2.2);
        ctx.fillStyle = '#ffffff'; ellipse(11.8, 2, 1.3, 1.3);
      }
      ctx.strokeStyle = '#4a2a16'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      const frown = bash * 2 + run;
      ctx.beginPath(); ctx.moveTo(6.5, -4 + frown * 0.6); ctx.lineTo(17, -3.5 - frown * 0.8); ctx.stroke();
      // nariz
      ctx.fillStyle = '#e4a77e'; ellipse(21, 8, 2.6, 2.2);
      // boca: sorriso confiante, grito na escudada
      ctx.strokeStyle = '#7a3a22'; ctx.lineWidth = 1.9;
      if (bash > 0.3) { ctx.fillStyle = '#7a2a22'; ellipse(15, 15, 3.2, 2.8 * bash); }
      else { ctx.beginPath(); ctx.moveTo(11, 14.5); ctx.quadraticCurveTo(15, 17, 18.5, 13.5); ctx.stroke(); }
    });
    // elmo de viseira aberta: cobre o topo e a nuca, deixa o rosto à mostra
    ctx.fillStyle = hsteel(-16, -22, 20, 10);
    ctx.beginPath();
    ctx.moveTo(22, -8); ctx.quadraticCurveTo(20, -25, 2, -25); ctx.quadraticCurveTo(-21, -25, -20, -2);
    ctx.lineTo(-19, 15); ctx.quadraticCurveTo(-11, 20, -3, 16); ctx.lineTo(-2, -2); ctx.quadraticCurveTo(7, -9, 22, -8);
    ctx.closePath(); fillOL();
    noOL(() => {
      ctx.fillStyle = 'rgba(255,255,255,.75)'; ellipse(-7, -16, 8, 3.2, -0.35);
      ctx.fillStyle = HP.band; ctx.fillRect(-18, -3, 16, 3);
      ctx.fillStyle = HP.trim; ellipse(-13, 6, 1.8, 1.8); ellipse(-8, 10, 1.8, 1.8);
    });
    // aba do elmo (testeira)
    ctx.fillStyle = hsteel(-4, -14, 24, -8); rrect(-3, -14, 27, 6, 3);
    // penacho (ou o enfeite da skin)
    if (!skinCrest(t, wave, run)) {
      const plg = ctx.createLinearGradient(2, -40, -34, -8);
      plg.addColorStop(0, HP.plume1); plg.addColorStop(1, HP.plume2);
      ctx.fillStyle = plg;
      ctx.beginPath(); ctx.moveTo(4, -21); ctx.quadraticCurveTo(-8, -46, -36 - wave * 0.7, -26 + run * 6); ctx.quadraticCurveTo(-24, -26, -16, -18); ctx.quadraticCurveTo(-6, -28, 0, -20); ctx.closePath(); fillOL();
    }
    }
    ctx.restore();

    // ombreira da frente
    ctx.fillStyle = hsteel(4, -106, 26, -88); ellipse(14, -97, 13, 9.5, -0.25);
    noOL(() => { ctx.fillStyle = HP.trim; ellipse(14, -97, 2, 2); });
    skinShoulder(t);
    ctx.restore();

    // capa: desenhada na frente do corpo (só o braço e o escudo da frente ficam por cima)
    // presa atrás do ombro e caindo rente às costas (só balança um pouco)
    const cg = ctx.createLinearGradient(-4, -106, -34, -30);
    cg.addColorStop(0, HP.cape1); cg.addColorStop(1, HP.cape2);
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.moveTo(4, -111 + br);
    ctx.quadraticCurveTo(-36 - wave * 0.3, -104, -34 - wave * 0.55, -34 + run * 4);
    ctx.quadraticCurveTo(-22 - wave * 0.35, -27 + run * 3, -6, -34);
    ctx.quadraticCurveTo(-2, -70, 12, -101 + br);
    ctx.quadraticCurveTo(10, -108, 4, -111 + br); ctx.closePath(); fillOL();
    ctx.fillStyle = HP.cape3; noOL(() => { ctx.beginPath(); ctx.moveTo(2, -103 + br); ctx.quadraticCurveTo(-29 - wave * 0.25, -94, -28 - wave * 0.45, -38); ctx.lineTo(-23 - wave * 0.35, -38); ctx.quadraticCurveTo(-12, -76, 5, -101 + br); ctx.fill(); });

    // braço da frente + escudo da mão direita: avança reto contra o monstro na escudada
    // arremesso do escudo espectral: o braço sobe e lança para a frente (só fora da escudada)
    const th = hero.throwT > 0 && bash < 0.15 ? Math.sin((1 - hero.throwT) * Math.PI) : 0;
    const push = bR * 32 - bL * 22 + th * 12;
    const fy = -66 - bR * 4 + bL * 6 - th * 26;
    limb(14, -92 + br, 34 + push * 0.6, fy - 6, HP.tunic, 12);
    ctx.fillStyle = hsteel(28 + push * 0.6, fy - 14, 40 + push * 0.6, fy); ellipse(34 + push * 0.6, fy - 7, 7, 6);
    ctx.save();
    ctx.translate(44 + push, fy);
    ctx.rotate(0.08 + run * 0.12 - bR * 0.1 - th * 0.55);
    const sc = 1 + bR * 0.08;
    ctx.scale(sc, sc);
    skinShield(S.shields.right, 60, 74, t, false);
    ctx.restore();
    skinAura(t, false);
    outline(false);
    ctx.restore();

    // rastro de velocidade durante a investida
    if (hero.vel > 0.4) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.5, (hero.vel - 0.4) * 0.6);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const y = GROUND - 30 - i * 26, len = 30 + i * 10;
        ctx.beginPath(); ctx.moveTo(hx - 50 - len, y); ctx.lineTo(hx - 50, y); ctx.stroke();
      }
      ctx.restore();
    }
  }

  // ---- monstros ----
  let flashT = 0;
  const fc = (c) => (flashT > 0 ? mix(c, '#ffe0c8', flashT * 0.22) : c);
  function bodyGrad(c, x, y, r) {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.08, x, y, r * 1.1);
    g.addColorStop(0, fc(shade(c, 0.5))); g.addColorStop(0.2, fc(shade(c, 0.28))); g.addColorStop(0.215, fc(c));
    g.addColorStop(0.66, fc(c)); g.addColorStop(0.675, fc(shade(c, -0.28))); g.addColorStop(1, fc(shade(c, -0.45)));
    return g;
  }
  function eyes(x1, x2, y, r, angry, pupil) {
    for (const x of [x1, x2]) {
      ctx.fillStyle = fc('#ffffff'); ellipse(x, y, r, r * 1.1);
      const was = OL; OL = false;
      ctx.fillStyle = pupil || '#1a1020'; ellipse(x - r * 0.48, y + r * 0.1, r * 0.5, r * 0.6);
      ctx.fillStyle = '#ffffff'; ellipse(x - r * 0.62, y - r * 0.15, r * 0.17, r * 0.17);
      OL = was;
    }
    if (angry) {
      ctx.strokeStyle = OLC; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x1 - r, y - r * 1.4); ctx.lineTo(x1 + r, y - r * 0.8); ctx.moveTo(x2 - r, y - r * 0.8); ctx.lineTo(x2 + r, y - r * 1.4); ctx.stroke();
    }
  }
  function noOL(fn) { const was = OL; OL = false; fn(); OL = was; }
  const TOPS = { slime: 100, mushroom: 108, beast: 104, bat: 160, golem: 160, ghost: 160, eye: 165, chest: 96, goblin: 130, spider: 92, serpent: 150, skeleton: 146, plant: 152 };
  // traço com contorno (pernas, caules, pescoços)
  function curveOL(col, w, fn) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = OLC; ctx.lineWidth = w + 6.5; ctx.beginPath(); fn(); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); fn(); ctx.stroke();
  }
  const NEW_SHAPES = {
    goblin(c, t) {
      const b = Math.sin(t * 5) * 2, sw = Math.sin(t * 4) * 0.35;
      ctx.fillStyle = fc(shade(c, -0.25)); rrect(-22, -38, 13, 38, 5); rrect(6, -38, 13, 38, 5);
      ctx.fillStyle = fc('#5a3a22'); ellipse(-20, -3, 12, 5); ellipse(9, -3, 12, 5);
      // clava atrás
      ctx.save(); ctx.translate(26, -68 + b); ctx.rotate(-0.5 + sw);
      ctx.fillStyle = fc('#8a5a32'); rrect(-5, -56, 10, 58, 4);
      ctx.fillStyle = fc('#6e4424'); ellipse(0, -58, 12, 15);
      noOL(() => { ctx.fillStyle = fc('#d8d0c0'); for (const [px, py] of [[-11, -62], [10, -54], [-4, -72]]) ellipse(px, py, 3, 3); });
      ctx.restore();
      ctx.fillStyle = fc('#8a5a32'); rrect(-28, -82 + b, 56, 50, 16);
      noOL(() => { ctx.fillStyle = fc('#5a3a22'); ctx.fillRect(-27, -48 + b, 54, 6); ctx.fillStyle = '#ffd24a'; ctx.fillRect(-4, -49 + b, 8, 8); });
      limb(-18, -70 + b, -36, -48 + b, fc(c), 10);
      ctx.fillStyle = bodyGrad(c, -6, -108 + b, 32);
      ctx.beginPath(); ctx.moveTo(-26, -112 + b); ctx.lineTo(-62, -128 + b); ctx.lineTo(-30, -96 + b); ctx.closePath(); fillOL();
      ctx.beginPath(); ctx.moveTo(20, -114 + b); ctx.lineTo(54, -130 + b); ctx.lineTo(24, -96 + b); ctx.closePath(); fillOL();
      ellipse(-4, -106 + b, 30, 26);
      ctx.fillStyle = fc(shade(c, -0.15)); ellipse(-28, -100 + b, 9, 7);
      eyes(-20, 0, -112 + b, 6.5, true, '#c0201a');
      ctx.fillStyle = '#3a0a1a'; ctx.beginPath(); ctx.ellipse(-10, -90 + b, 12, 6, 0, 0, Math.PI); ctx.closePath(); fillOL();
      noOL(() => { ctx.fillStyle = '#fff6e0'; ctx.beginPath(); ctx.moveTo(-18, -90 + b); ctx.lineTo(-15, -84 + b); ctx.lineTo(-12, -90 + b); ctx.moveTo(-4, -90 + b); ctx.lineTo(-1, -84 + b); ctx.lineTo(2, -90 + b); ctx.fill(); });
    },
    spider(c, t) {
      const w = t * 9, leg = fc(shade(c, -0.3));
      for (let i = 0; i < 4; i++) {
        for (const s of [-1, 1]) {
          const ax = i * 8 - 10, ay = -46;
          const kx = s * (38 + i * 6) + i * 4 - 6, ky = -86 + i * 5 + Math.sin(w + i + s) * 5;
          const fx = s * (64 + i * 7), fy = -Math.max(0, Math.sin(w + i * 1.3 + s)) * 7;
          curveOL(leg, 6, () => { ctx.moveTo(ax, ay); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); });
        }
      }
      ctx.fillStyle = bodyGrad(c, 26, -62, 42); ellipse(28, -58, 40, 34);
      noOL(() => { ctx.fillStyle = fc(shade(c, 0.4)); ellipse(36, -66, 7, 12); ellipse(36, -46, 5, 6); ctx.fillStyle = 'rgba(255,255,255,.3)'; ellipse(14, -80, 12, 6, -0.4); });
      ctx.fillStyle = bodyGrad(c, -24, -52, 28); ellipse(-22, -46, 27, 22);
      noOL(() => {
        ctx.fillStyle = '#ff3a2a';
        for (const [ex, ey, r] of [[-36, -52, 4.5], [-25, -57, 5.5], [-14, -54, 4], [-33, -42, 3], [-20, -45, 3]]) ellipse(ex, ey, r, r);
        ctx.fillStyle = '#ffffff'; ellipse(-27, -59, 1.6, 1.6); ellipse(-37, -54, 1.3, 1.3);
        ctx.fillStyle = '#fff6e0';
        ctx.beginPath(); ctx.moveTo(-42, -32); ctx.lineTo(-38, -20); ctx.lineTo(-34, -32); ctx.moveTo(-30, -30); ctx.lineTo(-26, -19); ctx.lineTo(-22, -30); ctx.fill();
      });
    },
    serpent(c, t) {
      const sway = Math.sin(t * 2.4) * 8;
      ctx.fillStyle = bodyGrad(c, 0, -20, 60); ellipse(10, -16, 62, 18);
      ctx.fillStyle = bodyGrad(c, 0, -44, 50); ellipse(6, -40, 48, 16);
      noOL(() => { ctx.fillStyle = fc(shade(c, -0.3)); for (const [px, py] of [[-34, -16], [-8, -20], [20, -18], [44, -14], [-20, -42], [8, -44], [32, -40]]) ellipse(px, py, 5, 3); });
      curveOL(fc(c), 24, () => { ctx.moveTo(22, -48); ctx.bezierCurveTo(44, -92, -6, -100, -30 + sway, -122); });
      noOL(() => { curveOL(fc(shade(c, 0.45)), 8, () => { ctx.moveTo(10, -52); ctx.bezierCurveTo(30, -88, -14, -98, -34 + sway, -114); }); });
      // língua
      if (Math.sin(t * 6) > 0.2) {
        ctx.strokeStyle = '#e02a3a'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
        const tx = -66 + sway;
        ctx.beginPath(); ctx.moveTo(tx + 6, -122); ctx.lineTo(tx - 10, -121); ctx.lineTo(tx - 16, -126); ctx.moveTo(tx - 10, -121); ctx.lineTo(tx - 16, -116); ctx.stroke();
      }
      ctx.fillStyle = bodyGrad(c, -40 + sway, -132, 30); ellipse(-40 + sway, -128, 28, 18, -0.15);
      noOL(() => {
        ctx.fillStyle = '#ffe14a'; ellipse(-46 + sway, -136, 5.5, 5.5);
        ctx.fillStyle = '#1a1020'; ellipse(-46 + sway, -136, 1.7, 4.6);
        ctx.fillStyle = fc(shade(c, -0.35)); ellipse(-62 + sway, -130, 2, 1.5);
      });
      ctx.strokeStyle = OLC; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-54 + sway, -143); ctx.lineTo(-38 + sway, -140); ctx.stroke();
    },
    skeleton(c, t) {
      const b = Math.sin(t * 4) * 1.5, jaw = Math.max(0, Math.sin(t * 6)) * 3, bone = fc(c);
      limb(-12, -42, -16, -4, bone, 7); limb(10, -42, 13, -4, bone, 7);
      ctx.fillStyle = bone; ellipse(-20, -3, 10, 4.5); ellipse(9, -3, 10, 4.5);
      ctx.fillStyle = bone; ellipse(-2, -44, 17, 8);
      // espada
      ctx.save(); ctx.translate(34, -64 + b); ctx.rotate(-1 + Math.sin(t * 3) * 0.25);
      ctx.fillStyle = steel(-3, -64, 3, 0); rrect(-3.5, -64, 7, 64, 2);
      ctx.fillStyle = '#6e4424'; rrect(-11, -3, 22, 6, 2); rrect(-3, 2, 6, 14, 2);
      ctx.restore();
      limb(14, -92 + b, 34, -64 + b, bone, 6);
      ctx.fillStyle = bone; rrect(-5, -100 + b, 9, 58, 4);
      for (let i = 0; i < 4; i++) curveOL(bone, 4, () => { ctx.moveTo(-22 + i * 2, -88 + i * 10 + b); ctx.quadraticCurveTo(-2, -98 + i * 10 + b, 20 - i * 2, -88 + i * 10 + b); });
      limb(-18, -92 + b, -36, -66 + b, bone, 6);
      const hg = ctx.createRadialGradient(-14, -132 + b, 3, -6, -122 + b, 28);
      hg.addColorStop(0, fc(shade(c, 0.4))); hg.addColorStop(1, fc(shade(c, -0.3)));
      ctx.fillStyle = hg; rrect(-22, -110 + b + jaw, 24, 12, 4);
      ellipse(-6, -124 + b, 24, 21);
      noOL(() => {
        ctx.fillStyle = '#1a1020'; ellipse(-21, -126 + b, 6.5, 7.5); ellipse(-4, -126 + b, 6, 7.5); ellipse(-16, -114 + b, 3, 3.5);
        ctx.fillStyle = '#ff6a3a'; ellipse(-23, -125 + b, 2.2, 2.2); ellipse(-6, -125 + b, 2.2, 2.2);
        ctx.strokeStyle = '#1a1020'; ctx.lineWidth = 1.5;
        ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.moveTo(-18 + i * 5, -104 + b); ctx.lineTo(-18 + i * 5, -99 + b + jaw); } ctx.stroke();
      });
    },
    plant(c, t) {
      const sway = Math.sin(t * 2) * 8, o = 0.25 + 0.22 * Math.max(0, Math.sin(t * 4));
      ctx.fillStyle = fc(shade(c, -0.2)); ellipse(-34, -12, 32, 10, -0.3); ellipse(34, -12, 32, 10, 0.3);
      noOL(() => { ctx.strokeStyle = fc(shade(c, -0.45)); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-60, -4); ctx.lineTo(-10, -16); ctx.moveTo(60, -4); ctx.lineTo(10, -16); ctx.stroke(); });
      curveOL(fc(shade(c, -0.1)), 14, () => { ctx.moveTo(0, -6); ctx.bezierCurveTo(4, -60, 34, -84, 10 + sway, -118); });
      ctx.fillStyle = fc(shade(c, 0.1)); ellipse(18, -66, 16, 7, -0.8);
      const hx = 12 + sway, hy = -122;
      ctx.save(); ctx.translate(hx, hy);
      ctx.fillStyle = '#7a1a2a'; ellipse(-34, 0, 32, 34 * o + 4);
      // mandíbula de baixo
      ctx.save(); ctx.rotate(-o * 0.7);
      ctx.fillStyle = bodyGrad(c, -30, 6, 34); ctx.beginPath(); ctx.ellipse(-32, 0, 36, 18, 0, 0, Math.PI); ctx.closePath(); fillOL();
      noOL(() => { ctx.fillStyle = '#fff6e0'; ctx.beginPath(); for (let i = 0; i < 5; i++) { const x = -62 + i * 12; ctx.moveTo(x, 1); ctx.lineTo(x + 4, -9); ctx.lineTo(x + 8, 1); } ctx.fill(); });
      ctx.restore();
      // mandíbula de cima
      ctx.save(); ctx.rotate(o * 0.7);
      ctx.fillStyle = bodyGrad(c, -30, -12, 40); ctx.beginPath(); ctx.ellipse(-32, 0, 40, 26, 0, Math.PI, 0); ctx.closePath(); fillOL();
      noOL(() => {
        ctx.fillStyle = '#fff6e0'; ctx.beginPath(); for (let i = 0; i < 6; i++) { const x = -66 + i * 12; ctx.moveTo(x, -1); ctx.lineTo(x + 4, 10); ctx.lineTo(x + 8, -1); } ctx.fill();
        ctx.fillStyle = fc(shade(c, 0.5)); ellipse(-20, -14, 5, 4); ellipse(-46, -10, 4, 3); ellipse(-8, -6, 3, 3);
      });
      eyes(-44, -26, -16, 5.5, true);
      ctx.restore(); // mandíbula de cima
      ctx.restore(); // cabeça
    },
  };
  const SHAPES = {
    slime(c, t) {
      const sq = Math.sin(t * 4) * 0.06, w = 66 * (1 + sq), h = 62 * (1 - sq);
      ctx.fillStyle = bodyGrad(c, -10, -h * 0.9, w * 1.1);
      ctx.beginPath(); ctx.moveTo(-w, 0);
      ctx.bezierCurveTo(-w, -h * 1.2, -w * 0.4, -h * 1.62, 0, -h * 1.58);
      ctx.bezierCurveTo(w * 0.4, -h * 1.62, w, -h * 1.2, w, 0); ctx.closePath(); fillOL();
      noOL(() => {
        ctx.fillStyle = fc(shade(c, -0.3)); ellipse(0, -6, w * 0.9, 7);
        ctx.fillStyle = 'rgba(255,255,255,.45)'; ellipse(-w * 0.4, -h * 1.12, 9, 17, 0.5); ellipse(-w * 0.62, -h * 0.75, 4, 6, 0.3);
        ctx.fillStyle = fc(shade(c, 0.4)); ctx.globalAlpha *= 0.6;
        ellipse(w * 0.32, -h * 0.5 - Math.sin(t * 2) * 4, 6, 6); ellipse(w * 0.5, -h * 0.95, 4, 4); ellipse(w * 0.15, -h * 1.25, 3, 3);
        ctx.globalAlpha /= 0.6;
      });
      eyes(-32, -6, -h * 0.85, 10, true);
      ctx.fillStyle = '#3a0a1a'; ctx.beginPath(); ctx.ellipse(-20, -h * 0.5, 11, 7 + Math.sin(t * 4) * 1.5, 0, 0, Math.PI); ctx.closePath(); fillOL();
      noOL(() => { ctx.fillStyle = '#ff7a9a'; ellipse(-20, -h * 0.5 + 4, 5, 2.5); });
    },
    mushroom(c, t) {
      const b = Math.sin(t * 3) * 2;
      const sg = ctx.createLinearGradient(-24, 0, 24, 0);
      sg.addColorStop(0, fc('#fff4dc')); sg.addColorStop(1, fc('#c9b48e'));
      ctx.fillStyle = sg; rrect(-24, -68, 48, 68, 14);
      ctx.fillStyle = fc(shade(c, -0.45)); ctx.beginPath(); ctx.ellipse(0, -60 + b, 56, 10, 0, 0, Math.PI * 2); fillOL();
      ctx.fillStyle = bodyGrad(c, -10, -100 + b, 70);
      ctx.beginPath(); ctx.moveTo(-66, -60 + b); ctx.bezierCurveTo(-66, -132 + b, 66, -132 + b, 66, -60 + b); ctx.quadraticCurveTo(0, -50 + b, -66, -60 + b); ctx.closePath(); fillOL();
      noOL(() => {
        ctx.fillStyle = fc('#fff8ee');
        ellipse(-30, -88 + b, 10, 8); ellipse(10, -102 + b, 12, 9); ellipse(38, -80 + b, 8, 6); ellipse(-6, -76 + b, 6, 5); ellipse(-48, -70 + b, 5, 4);
        ctx.fillStyle = 'rgba(255,255,255,.3)'; ellipse(-24, -108 + b, 18, 6, -0.3);
      });
      eyes(-26, -6, -40, 8, true);
      ctx.fillStyle = '#3a0a1a'; ctx.beginPath(); ctx.ellipse(-18, -20, 8, 5, 0, 0, Math.PI); ctx.closePath(); fillOL();
    },
    beast(c, t) {
      const step = Math.sin(t * 6) * 4;
      ctx.fillStyle = fc(shade(c, -0.2));
      ctx.beginPath(); ctx.moveTo(52, -62); ctx.quadraticCurveTo(92, -82 + step, 86, -108); ctx.quadraticCurveTo(76, -80, 50, -50); ctx.closePath(); fillOL();
      ctx.fillStyle = fc(shade(c, -0.25));
      rrect(-36, -44, 14, 44, 5); rrect(26, -44, 14, 44, 5);
      ctx.fillStyle = bodyGrad(c, 0, -60, 60);
      ctx.beginPath(); ctx.ellipse(10, -58, 58, 30, 0, 0, Math.PI * 2); fillOL();
      ctx.fillStyle = fc(shade(c, -0.1));
      rrect(-22 + step * 0.5, -44, 14, 44, 5); rrect(38 - step * 0.5, -44, 14, 44, 5);
      ctx.fillStyle = fc(shade(c, -0.3));
      ctx.beginPath(); ctx.moveTo(-30, -82); for (let i = 0; i < 5; i++) { ctx.lineTo(-20 + i * 14, -98 + (i % 2) * 4); ctx.lineTo(-14 + i * 14, -84); } ctx.lineTo(44, -80); ctx.closePath(); fillOL();
      ctx.fillStyle = bodyGrad(c, -50, -80, 30);
      ctx.beginPath(); ctx.moveTo(-64, -96); ctx.lineTo(-58, -126); ctx.lineTo(-44, -100); ctx.closePath(); fillOL();
      ctx.beginPath(); ctx.moveTo(-42, -100); ctx.lineTo(-30, -126); ctx.lineTo(-26, -94); ctx.closePath(); fillOL();
      ctx.beginPath(); ctx.ellipse(-50, -78, 28, 26, 0, 0, Math.PI * 2); fillOL();
      ctx.fillStyle = fc(shade(c, 0.2)); ctx.beginPath(); ctx.ellipse(-76, -68, 21, 13, 0, 0, Math.PI * 2); fillOL();
      noOL(() => {
        ctx.fillStyle = '#1a1020'; ellipse(-95, -72, 5, 4);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.moveTo(-88, -58); ctx.lineTo(-84, -47); ctx.lineTo(-80, -58); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-73, -58); ctx.lineTo(-69, -48); ctx.lineTo(-65, -58); ctx.fill();
        ctx.fillStyle = '#ffd23a'; ellipse(-57, -85, 6, 5);
        ctx.fillStyle = '#1a1020'; ellipse(-59, -85, 2, 4);
      });
      ctx.strokeStyle = OLC; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-66, -93); ctx.lineTo(-50, -89); ctx.stroke();
    },
    bat(c, t) {
      const fy = -120 + Math.sin(t * 3) * 10, flap = Math.sin(t * 12) * 0.6;
      ctx.save(); ctx.translate(0, fy);
      for (const s of [-1, 1]) {
        ctx.save(); ctx.scale(s, 1); ctx.rotate(flap * 0.5);
        ctx.fillStyle = fc(shade(c, -0.25));
        ctx.beginPath(); ctx.moveTo(10, -6); ctx.quadraticCurveTo(50, -52, 92, -30); ctx.quadraticCurveTo(80, -10, 86, 6); ctx.quadraticCurveTo(66, -2, 58, 12); ctx.quadraticCurveTo(40, 0, 30, 16); ctx.quadraticCurveTo(20, 6, 10, 10); ctx.closePath(); fillOL();
        ctx.strokeStyle = fc(shade(c, -0.5)); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(14, -2); ctx.lineTo(86, 2); ctx.moveTo(14, 0); ctx.lineTo(58, 10); ctx.moveTo(14, 2); ctx.lineTo(30, 14); ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = bodyGrad(c, 0, 0, 30);
      ctx.beginPath(); ctx.moveTo(-18, -18); ctx.lineTo(-14, -48); ctx.lineTo(-3, -26); ctx.closePath(); fillOL();
      ctx.beginPath(); ctx.moveTo(18, -18); ctx.lineTo(14, -48); ctx.lineTo(3, -26); ctx.closePath(); fillOL();
      ctx.beginPath(); ctx.ellipse(0, 0, 26, 30, 0, 0, Math.PI * 2); fillOL();
      noOL(() => {
        ctx.fillStyle = fc(shade(c, 0.25)); ellipse(0, 8, 14, 16);
        ctx.fillStyle = '#ff3a2a'; ellipse(-15, -7, 5.5, 5.5); ellipse(2, -7, 5, 5.5);
        ctx.fillStyle = '#fff'; ellipse(-17.5, -8.5, 1.5, 1.5); ellipse(0, -8.5, 1.5, 1.5);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.moveTo(-13, 10); ctx.lineTo(-10, 21); ctx.lineTo(-7, 10); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-3, 10); ctx.lineTo(0, 21); ctx.lineTo(3, 10); ctx.fill();
      });
      ctx.restore();
    },
    golem(c, t) {
      const sw = Math.sin(t * 2.5) * 0.12;
      const lg = (x0, x1) => { const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, fc(shade(c, 0.25))); g.addColorStop(1, fc(shade(c, -0.3))); return g; };
      ctx.fillStyle = lg(-38, 40);
      rrect(-38, -42, 28, 42, 6); rrect(12, -42, 28, 42, 6);
      ctx.save(); ctx.translate(46, -114); ctx.rotate(-sw); ctx.fillStyle = lg(-12, 14); rrect(-12, 0, 26, 72, 10); ctx.restore();
      ctx.fillStyle = lg(-50, 50); rrect(-50, -126, 100, 90, 16);
      ctx.fillStyle = lg(-28, 28); rrect(-28, -164, 56, 42, 10);
      ctx.save(); ctx.translate(-50, -114); ctx.rotate(sw); ctx.fillStyle = lg(-16, 12); rrect(-16, 0, 28, 76, 10); ctx.restore();
      ctx.strokeStyle = fc(shade(c, -0.45)); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-20, -112); ctx.lineTo(-6, -92); ctx.lineTo(-16, -66); ctx.moveTo(18, -102); ctx.lineTo(30, -82); ctx.moveTo(-14, -158); ctx.lineTo(-6, -146); ctx.stroke();
      noOL(() => {
        ctx.save(); ctx.shadowColor = shade(c, 0.7); ctx.shadowBlur = 16;
        ctx.fillStyle = shade(c, 0.8); rrect(-27, -148, 14, 7, 3); rrect(-7, -148, 12, 7, 3);
        const pulse = 0.6 + 0.4 * Math.sin(t * 3);
        ctx.globalAlpha *= pulse; ellipse(0, -88, 10, 10);
        ctx.restore();
      });
    },
    ghost(c, t) {
      const fy = -26 + Math.sin(t * 2) * 8;
      ctx.save(); ctx.translate(0, fy); ctx.globalAlpha *= 0.9;
      ctx.fillStyle = bodyGrad(c, -10, -100, 60);
      ctx.beginPath(); ctx.moveTo(-48, -40); ctx.lineTo(-48, -96);
      ctx.arc(0, -96, 48, Math.PI, 0); ctx.lineTo(48, -40);
      for (let i = 0; i < 4; i++) {
        const x0 = 48 - i * 24, wv = Math.sin(t * 5 + i) * 6;
        ctx.quadraticCurveTo(x0 - 6, -16 + wv, x0 - 12, -30); ctx.quadraticCurveTo(x0 - 18, -44 - wv, x0 - 24, -30);
      }
      ctx.closePath(); fillOL();
      ctx.globalAlpha /= 0.9;
      noOL(() => {
        ctx.fillStyle = 'rgba(255,255,255,.35)'; ellipse(-22, -122, 12, 7, -0.5);
        ctx.fillStyle = '#1a1020'; ellipse(-26, -100, 9, 13); ellipse(0, -100, 8, 12); ellipse(-14, -70, 10, 7 + Math.sin(t * 3) * 3);
        ctx.fillStyle = 'rgba(160,255,230,.8)'; ellipse(-30, -103, 3, 4); ellipse(-3, -103, 3, 4);
      });
      ctx.restore();
    },
    eye(c, t) {
      const fy = -112 + Math.sin(t * 2.2) * 9;
      ctx.save(); ctx.translate(0, fy);
      for (let i = 0; i < 5; i++) {
        const x = -30 + i * 15;
        const ex = x + Math.sin(t * 3 + i + 1) * 10, cx = x + Math.sin(t * 3 + i) * 16;
        ctx.lineCap = 'round';
        ctx.strokeStyle = OLC; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(x, 30); ctx.quadraticCurveTo(cx, 60, ex, 86); ctx.stroke();
        ctx.strokeStyle = fc(shade(c, -0.2)); ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x, 30); ctx.quadraticCurveTo(cx, 60, ex, 86); ctx.stroke();
      }
      ctx.fillStyle = bodyGrad(c, 0, 0, 52);
      ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); fillOL();
      ctx.fillStyle = fc('#fff7f0'); ellipse(-6, 0, 34, 34);
      noOL(() => {
        ctx.strokeStyle = 'rgba(200,30,30,.5)'; ctx.lineWidth = 1.5;
        for (let i = 0; i < 7; i++) { const a = i * 0.9; ctx.beginPath(); ctx.moveTo(-6 + Math.cos(a) * 33, Math.sin(a) * 33); ctx.quadraticCurveTo(-6 + Math.cos(a + 0.2) * 26, Math.sin(a + 0.2) * 26, -6 + Math.cos(a) * 20, Math.sin(a) * 20); ctx.stroke(); }
        const ig = ctx.createRadialGradient(-16, 2, 2, -16, 2, 17);
        ig.addColorStop(0, fc(shade(c, 0.4))); ig.addColorStop(1, fc(shade(c, -0.3)));
        ctx.fillStyle = ig; ellipse(-16, 2, 17, 17);
        ctx.fillStyle = '#100810'; ellipse(-18, 2, 7, 9);
        ctx.fillStyle = '#fff'; ellipse(-22, -4, 3.5, 3.5);
        const blink = Math.max(0, Math.sin(t * 0.8) * 30 - 29);
        ctx.fillStyle = fc(shade(c, -0.15)); ctx.fillRect(-42, -36, 74, 36 * blink);
      });
      ctx.restore();
    },
    chest(c, t) {
      const open = Math.max(0, Math.sin(t * 5)) * 0.35;
      const wg = ctx.createLinearGradient(0, -60, 0, 0); wg.addColorStop(0, fc(shade(c, 0.15))); wg.addColorStop(1, fc(shade(c, -0.3)));
      ctx.fillStyle = wg; rrect(-54, -60, 108, 60, 6);
      noOL(() => {
        ctx.strokeStyle = fc(shade(c, -0.4)); ctx.lineWidth = 1.5;
        for (const y of [-44, -24]) { ctx.beginPath(); ctx.moveTo(-50, y); ctx.lineTo(50, y); ctx.stroke(); }
      });
      ctx.fillStyle = fc('#ffd24a'); ctx.fillRect(-30, -60, 7, 60); ctx.fillRect(23, -60, 7, 60);
      ctx.fillStyle = '#1a0a08'; ctx.fillRect(-50, -66, 100, 8);
      noOL(() => {
        ctx.fillStyle = '#ffffff';
        for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(-48 + i * 14, -60); ctx.lineTo(-41 + i * 14, -52); ctx.lineTo(-34 + i * 14, -60); ctx.fill(); }
        ctx.fillStyle = '#ffe14a'; ellipse(-20, -64, 5, 4); ellipse(14, -64, 5, 4);
      });
      ctx.save(); ctx.translate(54, -62); ctx.rotate(open);
      const lg2 = ctx.createLinearGradient(0, -32, 0, 0); lg2.addColorStop(0, fc(shade(c, 0.3))); lg2.addColorStop(1, fc(shade(c, -0.1)));
      ctx.fillStyle = lg2; rrect(-108, -32, 108, 32, 14);
      ctx.fillStyle = fc('#ffd24a'); ctx.fillRect(-84, -32, 7, 32); ctx.fillRect(-31, -32, 7, 32);
      ctx.fillStyle = fc('#ffe680'); rrect(-60, -8, 12, 15, 3);
      ctx.restore();
      noOL(() => {
        ctx.save(); ctx.globalAlpha *= 0.5 + 0.5 * Math.sin(t * 6);
        ctx.fillStyle = '#fff6b0';
        for (const [sx3, sy3] of [[-40, -80], [30, -96], [50, -40]]) { ctx.beginPath(); ctx.moveTo(sx3, sy3 - 7); ctx.lineTo(sx3 + 2, sy3); ctx.lineTo(sx3, sy3 + 7); ctx.lineTo(sx3 - 2, sy3); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(sx3 - 7, sy3); ctx.lineTo(sx3, sy3 + 2); ctx.lineTo(sx3 + 7, sy3); ctx.lineTo(sx3, sy3 - 2); ctx.closePath(); ctx.fill(); }
        ctx.restore();
      });
    },
  };
  Object.assign(SHAPES, NEW_SHAPES);

  function drawMonster(t, mon) {
    const M = mon;
    if (!M) return;
    const k = M.dying > 0 ? Math.min(1, M.dying / DEATH_T) : 0;
    const appear = M.spawn;
    const pop = appear < 1 ? 1 + Math.sin(appear * Math.PI) * 0.12 : 1;
    const s = M.size * (0.3 + 0.7 * appear) * pop;
    const shake = M.hit * 6;
    const squash = 1 - M.hit * 0.08;
    ctx.save();
    ctx.translate(MX + (Math.random() - 0.5) * shake + M.hit * 8, GROUND);
    let alpha = Math.min(1, appear * 1.5);
    const fadeAfter = (a) => Math.max(0, 1 - Math.max(0, k - a) / (1 - a));
    // animações de morte
    if (k > 0) {
      const d = M.death || 'pop';
      const mid = -70 * s;
      if (d === 'launch') { // arremessada para longe, girando
        alpha *= fadeAfter(0.55);
        ctx.translate(k * 340, -Math.sin(Math.min(1, k * 1.2) * Math.PI * 0.85) * 210);
        ctx.translate(0, mid); ctx.rotate(k * 8); ctx.translate(0, -mid);
      } else if (d === 'squash') { // achatada contra o chão
        const q = Math.min(1, k * 4);
        alpha *= fadeAfter(0.45);
        ctx.scale(1 + q * 0.55, 1 - q * 0.86);
      } else if (d === 'sink') { // afunda no chão
        alpha *= fadeAfter(0.8);
        ctx.beginPath(); ctx.rect(-400, -700, 800, 702); ctx.clip();
        ctx.translate(Math.sin(k * 40) * 4 * (1 - k), k * k * 190 * s);
      } else if (d === 'spin') { // rodopia e some
        alpha *= fadeAfter(0.5);
        ctx.translate(0, mid); ctx.rotate(k * k * 16); ctx.scale(1 - k, 1 - k); ctx.translate(0, -mid);
      } else if (d === 'pop') { // incha e estoura
        const g = k < 0.18 ? k / 0.18 : 1;
        alpha *= k < 0.18 ? 1 : 0;
        ctx.translate(0, mid); ctx.scale(1 + g * 0.35, 1 + g * 0.35); ctx.translate(0, -mid);
      } else { // 'soul': a alma sobe e desaparece
        alpha *= 1 - k;
        ctx.translate(Math.sin(k * 14) * 10, -k * 170);
        ctx.scale(1 - k * 0.3, 1 + k * 0.25);
      }
    }
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = 'rgba(20,6,10,.4)'; if (!k) ellipse(0, 2, 64 * s, 11 * s);
    if (M.variant === 'ouro') {
      const ag = ctx.createRadialGradient(0, -70 * s, 10, 0, -70 * s, 120 * s);
      ag.addColorStop(0, `rgba(255,214,90,${0.3 + 0.12 * Math.sin(t * 5)})`); ag.addColorStop(1, 'rgba(255,214,90,0)');
      ctx.fillStyle = ag; ctx.fillRect(-130 * s, -200 * s, 260 * s, 220 * s);
    }
    if (M.boss) {
      const ag = ctx.createRadialGradient(0, -80 * s, 10, 0, -80 * s, 150 * s);
      ag.addColorStop(0, 'rgba(255,60,80,.28)'); ag.addColorStop(1, 'rgba(255,60,80,0)');
      ctx.fillStyle = ag; ctx.fillRect(-160 * s, -240 * s, 320 * s, 260 * s);
    }
    if (M.chest) {
      const ag = ctx.createRadialGradient(0, -50 * s, 10, 0, -50 * s, 120 * s);
      ag.addColorStop(0, 'rgba(255,220,90,.35)'); ag.addColorStop(1, 'rgba(255,220,90,0)');
      ctx.fillStyle = ag; ctx.fillRect(-130 * s, -170 * s, 260 * s, 190 * s);
    }
    ctx.scale(s * (2 - squash), s * squash);
    flashT = M.hit;
    const tt = t + M.seed;
    outline(true);
    const pg = M.shape === 'goblin' && ctx === window.__gameCtx && window.__painted && window.__painted.goblin;
    if (pg) pg.draw(ctx, M, tt, M.color);   // lab: the painted goblin, from the same monster state
    else SHAPES[M.shape](M.color, tt);
    if (M.boss) {
      const top = -TOPS[M.shape] - 18 + (M.shape === 'bat' ? Math.sin(tt * 3) * 10 : M.shape === 'eye' ? Math.sin(tt * 2.2) * 9 : M.shape === 'ghost' ? Math.sin(tt * 2) * 8 : 0);
      // caveira flutuando acima do chefe
      const sy = top - 22 + Math.sin(tt * 2.4) * 3;
      const sg = ctx.createRadialGradient(-5, sy - 6, 2, 0, sy, 20);
      sg.addColorStop(0, '#ffffff'); sg.addColorStop(1, '#c8c0b0');
      ctx.fillStyle = sg; rrect(-9, sy + 6, 18, 10, 4); ellipse(0, sy, 17, 15);
      noOL(() => {
        ctx.fillStyle = '#1a1020'; ellipse(-6.5, sy + 1, 5, 5.5); ellipse(6.5, sy + 1, 5, 5.5);
        ctx.beginPath(); ctx.moveTo(0, sy + 5); ctx.lineTo(-2.5, sy + 9); ctx.lineTo(2.5, sy + 9); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ff3a3a'; ellipse(-6.5, sy + 1.5, 1.8, 1.8); ellipse(6.5, sy + 1.5, 1.8, 1.8);
        ctx.strokeStyle = '#1a1020'; ctx.lineWidth = 1.5;
        ctx.beginPath(); for (const x of [-5, -1.7, 1.7, 5]) { ctx.moveTo(x, sy + 11); ctx.lineTo(x, sy + 16); } ctx.stroke();
      });
    }
    outline(false);
    flashT = 0;
    ctx.restore();
  }

  function drawProjectiles(t) {
    for (const p of projs) {
      for (let j = 3; j >= 0; j--) {
        const k = Math.max(0, p.t / 0.45 - j * 0.06);
        const x0 = hero.x + 40, x = x0 + (MX - 40 - x0) * k;
        const y = GROUND - 90 - Math.sin(k * Math.PI) * 70 + k * 20;
        ctx.save(); ctx.translate(x, y); ctx.rotate(k * Math.PI * 4);
        drawShield(S.shields.right, 28, 34, t, false, (j ? 0.18 / j : 0.8) * (1 - k * 0.3));
        ctx.restore();
      }
    }
  }

  function impact(x, y, crit) {
    parts.push({ x, y, vx: 0, vy: 0, g: 0, life: 0, max: 0.28, type: 'ring', color: crit ? '#ffb14a' : '#ffffff', r0: 6, r1: crit ? 64 : 36 });
    if (crit) {
      parts.push({ x, y, vx: 0, vy: 0, g: 0, life: 0, max: 0.22, type: 'star', color: '#ffcf6a', size: 30 });
    }
  }
  function puff(x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 30 + Math.random() * 70;
      parts.push({ x: x + Math.cos(a) * 20, y: y + Math.sin(a) * 10, vx: Math.cos(a) * sp, vy: -20 - Math.random() * 40, g: -20, life: 0, max: 0.5 + Math.random() * 0.3, type: 'smoke', color: '#ffffff', size: 12 + Math.random() * 10 });
    }
  }
  function starPath(x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, rr = i % 2 ? r * 0.22 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath();
  }

  function drawParticles() {
    for (const p of parts) {
      const a = 1 - p.life / p.max;
      ctx.globalAlpha = Math.max(0, a);
      if (p.type === 'coin') {
        const spin = Math.abs(Math.cos(p.life * 14));
        ctx.fillStyle = '#8a5a0a'; ellipse(p.x, p.y, p.size * spin + 1, p.size);
        ctx.fillStyle = '#ffd24a'; ellipse(p.x - 0.5, p.y - 0.5, Math.max(0.5, p.size * spin - 1), p.size - 1.5);
        ctx.fillStyle = '#fff6c0'; ellipse(p.x - 1.5 * spin, p.y - 2, 1.2 * spin + 0.3, 1.6);
      } else if (p.type === 'ring') {
        ctx.strokeStyle = p.color; ctx.lineWidth = 5 * a + 1;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r0 + (p.r1 - p.r0) * (1 - a * a), 0, Math.PI * 2); ctx.stroke();
      } else if (p.type === 'quake') {
        if (p.life < 0) continue;
        const k = 1 - a, rx = p.r0 + (p.r1 - p.r0) * k;
        ctx.strokeStyle = p.color; ctx.lineWidth = 4 * a + 1;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, rx * 0.16, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (p.type === 'star') {
        ctx.fillStyle = p.color; starPath(p.x, p.y, p.size * (1.4 - a * 0.6)); ctx.fill();
      } else if (p.type === 'smoke') {
        ctx.globalAlpha = Math.max(0, a) * a * 0.3; ctx.fillStyle = p.color; ellipse(p.x, p.y, p.size * (1.6 - a * 0.6), p.size * (1.6 - a * 0.6));
      } else {
        ctx.fillStyle = p.color; ellipse(p.x, p.y, p.size * (p.type === 'puff' ? a : 1), p.size * (p.type === 'puff' ? a : 1));
      }
    }
    ctx.globalAlpha = 1;
    drawFloats();
  }

  // números estampados: aterrissam grandes e assentam; golpes comuns se espalham em faixas
  // e os mais antigos encolhem e somem antes, para o mais novo ficar sempre legível
  const FLOAT_INK = {
    '#ffffff': ['#ffffff', '#e4eaf2', '#9aa8bc'],
    '#ff9a3c': ['#fff2b8', '#ffb030', '#d8401a'],
    '#ffd24a': ['#fff8cc', '#ffd24a', '#c0800e'],
    '#9fd8ff': ['#f0faff', '#8fd0ff', '#2f78c8'],
    '#ffb14a': ['#fff2b8', '#ffb14a', '#c8501a'],
  };
  const LANES = [[0, 0], [-68, 14], [68, 6], [-36, -12], [36, -4]];
  let floatLane = 0;
  function drawFloats() {
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    // em telas pequenas o cenário encolhe; os números crescem para continuar legíveis
    const boost = Math.min(1.7, Math.max(1, 0.8 / ((cv.clientWidth || cam.vw) / cam.vw)));
    let plain = 0;
    for (const f of floats) if (f.color === '#ffffff') plain++;
    let seen = 0;
    for (const f of floats) {
      if (f.lane === undefined) { f.lane = floatLane++; f.tilt = (Math.random() - 0.5) * 0.12; }
      const k = f.life / f.max;
      const crit = f.color === '#ff9a3c' || f.color === '#ffb14a';
      let a = Math.max(0, 1 - k * k * k), sc = k < 0.09 ? 1.4 - (k / 0.09) * 0.4 : 1, dx = 0, dy = 0;
      if (f.color === '#ffffff') {
        const age = plain - 1 - seen++; // 0 = o mais novo
        const L = LANES[f.lane % LANES.length]; dx = L[0]; dy = L[1];
        a *= Math.max(0.15, 1 - age * 0.2); sc *= Math.max(0.72, 1 - age * 0.06);
      }
      if (a <= 0.01) continue;
      const size = Math.round(f.size * sc * boost * (crit ? 1.25 : 1.15));
      const ink = FLOAT_INK[f.color] || [shade(f.color, 0.6), f.color, shade(f.color, -0.35)];
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(f.x + dx, f.y + dy); ctx.rotate(f.tilt * (crit ? 1.8 : 1));
      ctx.font = `800 ${size}px "Barlow Condensed", Barlow, Nunito, sans-serif`;
      const lw = Math.max(4, size * 0.24), depth = Math.max(2, size * 0.1);
      // relevo: base escura deslocada, contorno de tinta, face com faixas e brilho no topo
      ctx.fillStyle = OLC; ctx.strokeStyle = OLC; ctx.lineWidth = lw;
      ctx.strokeText(f.text, 0, depth); ctx.fillText(f.text, 0, depth);
      ctx.strokeText(f.text, 0, 0);
      const gr = ctx.createLinearGradient(0, -size * 0.72, 0, 0);
      gr.addColorStop(0, ink[0]); gr.addColorStop(0.42, ink[1]); gr.addColorStop(0.58, ink[1]); gr.addColorStop(0.6, ink[2]); gr.addColorStop(1, shade(ink[2], -0.1));
      ctx.fillStyle = gr; ctx.fillText(f.text, 0, 0);
      ctx.globalAlpha = a * 0.55; ctx.lineWidth = 1; ctx.strokeStyle = '#ffffff';
      ctx.save(); ctx.beginPath(); ctx.rect(-400, -size, 800, size * 0.45); ctx.clip(); ctx.strokeText(f.text, 0, 0); ctx.restore();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // ---- efeitos visuais das habilidades (sutis) ----
  function drawSkillFx(t, back) {
    const hx = hero.x, msz = M ? M.size : 1, my = GROUND - 70 * msz;
    ctx.save();
    if (back) {
      if (skillActive('ascensao')) { // aura dourada e raios de luz sobre o herói
        const p = 0.8 + 0.2 * Math.sin(t * 4);
        const g = ctx.createRadialGradient(hx, GROUND - 80, 10, hx, GROUND - 80, 120 * p);
        g.addColorStop(0, 'rgba(255,230,140,.45)'); g.addColorStop(1, 'rgba(255,230,140,0)');
        ctx.fillStyle = g; ctx.fillRect(hx - 140, GROUND - 220, 280, 240);
        ctx.globalAlpha = 0.18;
        for (let i = 0; i < 5; i++) {
          const x = hx - 60 + i * 30 + Math.sin(t + i) * 6;
          const rg = ctx.createLinearGradient(0, GROUND - 320, 0, GROUND);
          rg.addColorStop(0, 'rgba(255,240,180,0)'); rg.addColorStop(1, 'rgba(255,240,180,1)');
          ctx.fillStyle = rg; ctx.beginPath(); ctx.moveTo(x - 4, GROUND - 320); ctx.lineTo(x + 4, GROUND - 320); ctx.lineTo(x + 14, GROUND); ctx.lineTo(x - 14, GROUND); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      if (skillActive('furia')) { // chamas subindo em volta do herói
        for (let i = 0; i < 9; i++) {
          const ph = (t * 1.3 + i / 9) % 1;
          const x = hx - 40 + i * 10 + Math.sin(t * 3 + i) * 5, y = GROUND - 8 - ph * 130;
          ctx.fillStyle = `rgba(255,${120 + Math.round(ph * 80)},40,${(1 - ph) * 0.55})`;
          ellipse(x, y, 6 * (1 - ph) + 1, 9 * (1 - ph) + 1);
        }
      }
    } else {
      if (skillActive('rajada') && M) { // escudos caindo do céu em cima do monstro
        const topY = cam.oy - 40, hitY = my - 40 * msz;
        for (let i = 0; i < 6; i++) {
          const ph = (t * 2.2 + i / 6) % 1;
          const x = MX - 55 + ((i * 37) % 110) + Math.sin(i * 2.1) * 8;
          const y = topY + (hitY - topY) * ph * ph;
          ctx.save();
          ctx.translate(x, y); ctx.rotate(ph * 6 + i);
          drawShield(S.shields.right, 24, 29, t, false, ph > 0.9 ? (1 - ph) * 10 : 0.95);
          ctx.restore();
          if (ph > 0.93) { ctx.save(); ctx.globalAlpha = (1 - ph) * 8; ctx.strokeStyle = '#fff3c0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, hitY, 18 * (ph - 0.9) * 10, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
        }
      }
      if (skillActive('falcao') && M) { // mira dourada girando no monstro
        const r = 62 * msz + 18;
        ctx.save();
        ctx.translate(MX, my); ctx.rotate(t * 0.8);
        ctx.strokeStyle = 'rgba(255,214,90,.6)'; ctx.lineWidth = 2.5; ctx.setLineDash([10, 8]);
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(r - 8, 0); ctx.lineTo(r + 10, 0); ctx.stroke(); }
        ctx.restore();
      }
      if (skillActive('grito')) { // ondas de som saindo do herói
        ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const ph = (t * 1.4 + i / 3) % 1;
          ctx.strokeStyle = `rgba(255,230,150,${(1 - ph) * 0.6})`;
          ctx.beginPath(); ctx.arc(hx + 24, GROUND - 124, 20 + ph * 170, -0.45, 0.45); ctx.stroke();
        }
      }
      if (skillActive('ima') && M) { // brilhos dourados puxados para o monstro
        for (let i = 0; i < 10; i++) {
          const ph = (t * 0.6 + i / 10) % 1, a = i * 0.63 + t * 0.3, r = 240 * (1 - ph) + 16;
          ctx.fillStyle = `rgba(255,214,90,${ph * 0.8})`;
          ellipse(MX + Math.cos(a) * r, my + Math.sin(a) * r * 0.55, 3 + ph * 2, 3 + ph * 2);
        }
      }
      if (skillActive('muralha')) { // gelo nas bordas e cristais em volta do monstro
        const { ox, oy, vw, vh } = cam;
        const g = ctx.createRadialGradient(ox + vw / 2, oy + vh / 2, Math.min(vw, vh) * 0.35, ox + vw / 2, oy + vh / 2, Math.max(vw, vh) * 0.75);
        g.addColorStop(0, 'rgba(160,220,255,0)'); g.addColorStop(1, 'rgba(160,220,255,.28)');
        ctx.fillStyle = g; ctx.fillRect(ox, oy, vw, vh);
        for (let i = 0; i < 6; i++) {
          const a = i * 1.05 + t * 0.5, x = MX + Math.cos(a) * (80 * msz + 20), y = my + Math.sin(a) * 50;
          ctx.fillStyle = 'rgba(220,245,255,.75)'; starPath(x, y, 6 + Math.sin(t * 3 + i) * 2); ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  // ---- escudo que cai do céu: clicável, dá 1 a 3 gemas extras (fora do limite das conquistas) ----
  let skyFallT = 1;
  const SKY_Y = GROUND + 24;
  function dropSkyShield() {
    const ranges = [[330, 540], [770, 850]];
    const total = ranges.reduce((a, r) => a + r[1] - r[0], 0);
    let pick = Math.random() * total, x = ranges[0][0];
    for (const [a, b] of ranges) { if (pick <= b - a) { x = a + pick; break; } pick -= b - a; }
    S.sky.x = Math.round(x); S.sky.tilt = (Math.random() - 0.5) * 0.5;
    skyFallT = 0;
    toast(T('🛡️ Um escudo caiu do céu! Clique nele para pegar gemas.'), 'gem');
  }
  function skyHit(wx, wy) {
    return S.sky.x !== null && skyFallT >= 1 && Math.abs(wx - S.sky.x) < 36 && wy > SKY_Y - 70 && wy < SKY_Y + 16;
  }
  function collectSky() {
    const n = 1 + Math.floor(Math.random() * 3);
    S.gems += n; S.stats.gemsTotal += n; S.stats.skyGems = (S.stats.skyGems || 0) + n;
    sparks(S.sky.x, SKY_Y - 30, '#bff4ff', 12); coins(S.sky.x, SKY_Y - 30, 4);
    parts.push({ x: S.sky.x, y: SKY_Y - 30, vx: 0, vy: 0, g: 0, life: 0, max: 0.4, type: 'ring', color: '#8ff0ff', r0: 10, r1: 70 });
    toast(n === 1 ? T('🛡️ Escudo do céu! +1 gema') : T('🛡️ Escudo do céu! +{n} gemas', { n }), 'gem');
    Sfx.init(); Sfx.coin();
    S.sky.x = null; S.sky.nextAt = clock() + skyDelay();
    acDirty = true;
  }
  function drawSkyShield(t) {
    if (S.sky.x === null) return;
    const x = S.sky.x, k = Math.min(1, skyFallT), e = k * k;
    const restY = SKY_Y - 24; // centro do escudo quando está fincado (só a ponta entra no chão)
    const y = (cam.oy - 80) + (restY - (cam.oy - 80)) * e;
    ctx.save();
    // sombra no chão, atrás do escudo (cresce enquanto ele cai)
    ctx.fillStyle = `rgba(0,0,0,${0.12 + 0.25 * e})`;
    ellipse(x + 4, SKY_Y + 2, 10 + 24 * e, 3 + 5 * e);
    if (k >= 1) { // brilho pulsando para chamar atenção
      const p = 0.6 + 0.4 * Math.sin(t * 3);
      const g = ctx.createRadialGradient(x, restY, 4, x, restY, 64);
      g.addColorStop(0, `rgba(190,120,255,${0.5 * p})`); g.addColorStop(1, 'rgba(190,120,255,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 70, restY - 66, 140, 120);
    } else { // cauda de cometa enquanto cai
      const tail = ctx.createLinearGradient(x, y - 170, x, y);
      tail.addColorStop(0, 'rgba(150,80,255,0)'); tail.addColorStop(0.7, 'rgba(190,120,255,.45)'); tail.addColorStop(1, 'rgba(240,210,255,.85)');
      ctx.fillStyle = tail; ctx.beginPath(); ctx.moveTo(x - 3, y - 170); ctx.lineTo(x + 3, y - 170); ctx.lineTo(x + 20, y); ctx.lineTo(x - 20, y); ctx.closePath(); ctx.fill();
    }
    ctx.translate(x, y);
    ctx.rotate(k < 1 ? (1 - k) * 9 : S.sky.tilt);
    outline(true);
    cometShield(46, 56, t);
    outline(false);
    ctx.restore();
    if (k >= 1) { // um brilho de vez em quando
      const tw = (t * 0.7) % 1;
      if (tw < 0.25) { ctx.save(); ctx.globalAlpha = Math.sin((tw / 0.25) * Math.PI); ctx.fillStyle = '#ffffff'; starPath(x + 12, SKY_Y - 50, 9); ctx.fill(); ctx.restore(); }
    }
  }
  // escudo roxo de cometa (o que cai do céu)
  function cometShield(w, h, t) {
    if (OL) { shieldPath(w, h); ctx.lineWidth = 11; ctx.strokeStyle = OLC; ctx.lineJoin = 'round'; ctx.stroke(); }
    const was = OL; OL = false;
    ctx.save();
    ctx.shadowColor = '#c08aff'; ctx.shadowBlur = 16 + Math.sin(t * 3) * 6;
    shieldPath(w, h);
    const g = ctx.createRadialGradient(-w * 0.15, -h * 0.25, 2, 0, 0, h * 0.7);
    g.addColorStop(0, '#f4e0ff'); g.addColorStop(0.35, '#a65cff'); g.addColorStop(1, '#3a0e7a');
    ctx.fillStyle = g; ctx.fill();
    ctx.shadowBlur = 0;
    ctx.save(); shieldPath(w, h); ctx.clip();
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = (i % 3 + 1) * w * 0.12; ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r * 1.2, 1 + (i % 2), 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    ctx.strokeStyle = '#e6c8ff'; ctx.lineWidth = 4; shieldPath(w, h); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.shadowColor = '#e0b0ff'; ctx.shadowBlur = 10; starPath(0, -h * 0.08, w * 0.2); ctx.fill();
    ctx.restore();
    OL = was;
  }
  function skyDelay() { return (10 + Math.random() * 20) * 60000; }

  // ---- Escudeiros na arena: ajudantes visíveis golpeando o monstro ----
  const SQUIRE_SPOTS = [[112, 40], [166, 30], [218, 44], [138, 12], [192, 8], [234, 18], [92, 60], [150, 62], [206, 66], [240, 56]];
  function drawSquire(x, y, s, t, ph, i) {
    const hit = ph < 0.35 ? Math.sin((ph / 0.35) * Math.PI) : 0;
    const bob = Math.abs(Math.sin(t * 3 + i * 1.7)) * 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ellipse(0, 2, 22 * s, 5 * s);
    ctx.scale(-s, s); // virado para a esquerda, olhando o monstro
    ctx.translate(hit * 12, -bob);
    ctx.rotate(hit * 0.18);
    outline(true);
    ctx.fillStyle = '#4e3018'; rrect(-10, -17, 8, 17, 3); rrect(3, -17, 8, 17, 3);
    ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.moveTo(-4, -44); ctx.quadraticCurveTo(-24, -30, -22, -14); ctx.lineTo(-10, -18); ctx.closePath(); fillOL();
    ctx.fillStyle = '#2f6fb3'; rrect(-13, -44, 27, 30, 9);
    noOL(() => { ctx.fillStyle = '#ffd24a'; ctx.fillRect(-13, -22, 27, 3); });
    ctx.fillStyle = '#f2c79b'; ellipse(3, -54, 11, 11);
    noOL(() => { ctx.fillStyle = '#1a1020'; ellipse(9, -54, 1.7, 2.4); });
    ctx.fillStyle = steel(-12, -68, 14, -52);
    ctx.beginPath(); ctx.arc(2, -56, 12.5, Math.PI, 0); ctx.lineTo(14.5, -53); ctx.lineTo(-10.5, -53); ctx.closePath(); fillOL();
    ctx.fillStyle = '#e04a3a';
    ctx.beginPath(); ctx.moveTo(0, -67); ctx.quadraticCurveTo(-12, -82, -24, -68); ctx.quadraticCurveTo(-12, -70, -5, -63); ctx.closePath(); fillOL();
    const px = 16 + hit * 12;
    limb(6, -40, px - 4, -32, '#2f6fb3', 7);
    ctx.fillStyle = steel(px - 10, -46, px + 10, -18); ellipse(px, -32, 10, 13);
    noOL(() => { ctx.fillStyle = '#ffd24a'; ellipse(px, -32, 3, 3); });
    outline(false);
    ctx.restore();
  }
  function drawSquires(t) {
    const n = Math.min(SQUIRE_SPOTS.length, acOn('arena'));
    if (!n) return;
    const rate = Math.min(3, acRate());
    // os de trás (menor y) primeiro
    const order = SQUIRE_SPOTS.slice(0, n).map((p, i) => [p, i]).sort((a, b) => a[0][1] - b[0][1]);
    for (const [[dx, dy], i] of order) {
      const ph = (t * rate + i * 0.37) % 1;
      drawSquire(MX + dx, GROUND + dy, 1, t, ph, i);
    }
  }

  function render(t) {
    // zera o estado do canvas (recortes/save pendentes) a cada quadro
    if (ctx.reset) ctx.reset(); else { ctx.globalAlpha = 1; }
    const { s: cs, ox, oy, vw, vh } = cam;
    ctx.setTransform(cs, 0, 0, cs, -ox * cs, -oy * cs);
    if (shakeT > 0) ctx.translate((Math.random() - 0.5) * 14 * shakeT, (Math.random() - 0.5) * 10 * shakeT);
    const bi = biomeIndex(S.zone);
    // cenário pré-desenhado no tamanho exato da tela (sem esticar); refeito ao mudar de região ou de tamanho
    const bgKey = `${bi}|${Math.round(ox)}|${Math.round(oy)}|${Math.round(vw)}|${Math.round(vh)}|${cs.toFixed(3)}`;
    if (window.__painted && window.__painted.bg) {
      window.__painted.bg.draw(ctx, t);   // lab: the painted arena (its own layer behind this canvas)
    } else {
      if (bgCache.key !== bgKey) buildBg(bi, bgKey);
      ctx.drawImage(bgCache.canvas, bgCache.x, bgCache.y, bgCache.w, bgCache.h);
      drawAmbient(t, BIOMES[bi]);
    }
    if (skillActive('furia')) { ctx.fillStyle = 'rgba(255,80,40,.08)'; ctx.fillRect(ox, oy, vw, vh); }
    if (skillActive('ouro')) { ctx.fillStyle = 'rgba(255,210,74,.08)'; ctx.fillRect(ox, oy, vw, vh); }
    for (const c of corpses) drawMonster(t, c);
    drawMonster(t, M);
    drawSquires(t);
    drawSkillFx(t, true);
    { const sk = currentSkin(); HP = sk.pal; HSKIN = sk.id; }
    drawHero(t);
    drawProjectiles(t);
    drawParticles();
    drawSkillFx(t, false);
    if (!vignette) buildVignette();
    ctx.drawImage(vignette, ox, oy, vw, vh);
    drawSkyShield(t); // na frente de tudo, para ser fácil de ver e clicar
  }

  // ======================================================================
  // Laço principal
  // ======================================================================
  let lastTick = Date.now();
  function tick() {
    const now = Date.now();
    let dt = (now - lastTick) / 1000;
    lastTick = now;
    if (dt <= 0) return;
    if (dt > 5) {
      const r = bulkGains(Math.min(dt, offlineCap()));
      if (r.gold > 0) toast(T('Em segundo plano: +{g} de ouro ({k} criaturas)', { g: fmt(r.gold), k: fmt(r.kills) }), 'gold');
      dt = 0.05;
    }
    update(dt);
  }

  let achTimer = 0, acClickAcc = 0;
  const acAcc = [];
  function workAutoclickers(dt) {
    const r = acRate();
    for (let i = 0; i < S.ac.owned; i++) {
      const t = S.ac.assign[i];
      if (!t || t === 'arena') continue;
      acAcc[i] = (acAcc[i] || 0) + r * dt;
      if (acAcc[i] < 1) continue;
      acAcc[i] = 0;
      S.stats.clicks++;
      if (t.startsWith('skill:')) useSkill(t.slice(6), true);
      else if (t.startsWith('buy:')) { const it = ITEMS.find((x) => x.key === t.slice(4)); if (it) buyItem(it, true); }
    }
  }

  function update(dt) {
    S.stats.playTime += dt;
    updateHero(dt);
    shakeT = Math.max(0, shakeT - dt * 1.5);
    critFlash = Math.max(0, critFlash - dt);
    if (!M) spawnMonster();
    M.spawn = Math.min(1, M.spawn + dt * 4);
    M.hit = Math.max(0, M.hit - dt * 5);
    if (M.dying > 0) {
      M.dying += dt;
      // o corpo continua a animação de morte enquanto a próxima criatura surge
      if (M.dying > 0.35) { M.hit = 0; corpses.push(M); if (corpses.length > 4) corpses.shift(); spawnMonster(); }
    } else {
      const d = dps();
      if (d > 0 && M.spawn >= 0.5) { dpsAcc += Math.min(d * dt, M.hp); damage(d * dt, true); }
      autoAcc += (autoClicks() + acOn('arena') * acRate()) * dt;
      // golpes dos Escudeiros contam nas conquistas de golpes
      acClickAcc += acOn('arena') * acRate() * dt;
      if (acClickAcc >= 1) { const n = Math.floor(acClickAcc); S.stats.clicks += n; acClickAcc -= n; }
      while (autoAcc >= 1) { autoAcc -= 1; attack(true); }
      if (M.boss && M.dying === 0 && M.spawn >= 1) {
        if (!skillActive('muralha')) M.time -= dt;
        if (M.time <= 0) bossFail();
      }
    }
    // escudo do céu: cai quando chega a hora e ainda não há um no chão
    if (S.sky.x === null && clock() >= S.sky.nextAt) dropSkyShield();
    if (skyFallT < 1) { skyFallT = Math.min(1, skyFallT + dt / 0.9); if (skyFallT >= 1) { puff(S.sky.x, SKY_Y, 8); shakeT = Math.max(shakeT, 0.15); } }
    for (const c of corpses) c.dying += dt;
    corpses = corpses.filter((c) => c.dying < DEATH_T);
    workAutoclickers(dt);
    achTimer += dt;
    if (achTimer > 1) { achTimer = 0; checkAchievements(); }
    dpsTimer += dt;
    if (dpsTimer >= 1) {
      if (dpsAcc > 0 && S.settings.numbers) addFloat(MX + 60 + Math.random() * 40, GROUND - 40 - Math.random() * 30, '-' + fmt(dpsAcc), '#9fd8ff', 16);
      dpsAcc = 0; dpsTimer = 0;
    }
    projTimer += dt;
    if (rawDps() > 0 && projTimer > 0.8 / throwMult()) { projTimer = 0; projs.push({ t: 0 }); hero.throwT = 1; }
    // Chuva de Ouro: moedas caindo do céu
    if (skillActive('ouro')) {
      coinRainT += dt;
      if (coinRainT > 0.18) { coinRainT = 0; parts.push({ x: MX - 220 + Math.random() * 360, y: cam.oy + 20, vx: (Math.random() - 0.5) * 40, vy: 40, life: 0, max: 2.4, color: '#ffd24a', size: 5, g: 500, type: 'coin', floor: GROUND - 4 }); }
    }
    for (const p of projs) {
      p.t += dt;
      if (p.t >= 0.45 && !p.done) { p.done = true; if (M && !M.dying) { M.hit = Math.max(M.hit, 0.5); sparks(MX - 30, GROUND - 80, '#bfe8ff', 4); parts.push({ x: MX - 30, y: GROUND - 80, vx: 0, vy: 0, g: 0, life: 0, max: 0.22, type: 'ring', color: '#bfe8ff', r0: 4, r1: 26 }); } }
    }
    projs = projs.filter((p) => !p.done);
    for (const p of parts) {
      p.life += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.floor && p.y > p.floor) { p.y = p.floor; p.vy *= -0.4; p.vx *= 0.6; }
    }
    parts = parts.filter((p) => p.life < p.max);
    for (const f of floats) { f.life += dt; f.y -= 55 * dt; }
    floats = floats.filter((f) => f.life < f.max);
  }

  let tAnim = 0, lastFrame = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;
    tAnim += dt;
    tick();
    render(tAnim);
    updateHud();
    requestAnimationFrame(frame);
  }

  // ======================================================================
  // Interface
  // ======================================================================
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
  const setText = (e, v) => { if (e.textContent !== v) e.textContent = v; };
  let shopDirty = true, zonesDirty = true, hudDirty = true, acDirty = true, ghostP = 1, ghostMon = null;

  function toast(msg, kind) {
    const t = el('div', 'toast' + (kind ? ' ' + kind : ''));
    t.textContent = msg;
    const box = $('toasts');
    box.appendChild(t);
    while (box.children.length > 4) box.firstChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, 3200);
  }

  let modalId = null;
  function modal(title, bodyHTML, buttons, opts) {
    modalId = (opts && opts.id) || null;
    $('modal').querySelector('.modal-box').classList.toggle('wide', !!(opts && opts.wide));
    $('modalTitle').textContent = title;
    $('modalBody').innerHTML = bodyHTML;
    const act = $('modalActions');
    act.innerHTML = '';
    for (const b of buttons) {
      const btn = el('button', 'btn ' + (b.cls || ''), b.label);
      btn.addEventListener('click', () => { if (b.onClick && b.onClick() === false) return; closeModal(); });
      act.appendChild(btn);
    }
    $('modal').hidden = false;
    const first = act.querySelector('button:last-child');
    if (first) first.focus();
  }
  function closeModal() { $('modal').hidden = true; modalId = null; }

  // ---- HUD da arena e topo ----
  function updateHud() {
    setText($('gold'), fmt(S.gold));
    setText($('dps'), fmt(dps()));
    setText($('clickdmg'), fmt(clickDmg()));
    setText($('souls'), fmt(S.souls));
    setText($('gems'), fmt(S.gems));
    if (M) {
      setText($('mName'), M.name);
      $('mName').className = 'mname' + (M.boss ? ' boss' : '') + (M.chest ? ' chest' : '');
      const p = Math.max(0, M.hp / M.maxHp);
      if (M !== ghostMon) { ghostMon = M; ghostP = 1; }
      ghostP = p >= ghostP ? p : Math.max(p, ghostP - 0.006 - (ghostP - p) * 0.06);
      $('mHpFill').style.width = (p * 100).toFixed(1) + '%';
      $('mHpGhost').style.width = (ghostP * 100).toFixed(1) + '%';
      setText($('mHpText'), `${fmt(Math.max(0, Math.ceil(M.hp)))} / ${fmt(Math.ceil(M.maxHp))}`);
      const bt = $('bossTimer');
      if (M.boss) {
        bt.hidden = false;
        $('btFill').style.width = (Math.max(0, M.time / bossTime()) * 100).toFixed(1) + '%';
        const frozen = skillActive('muralha');
        bt.classList.toggle('frozen', frozen);
        setText($('btText'), `${frozen ? '❄' : '⏱'} ${Math.max(0, M.time).toFixed(1).replace('.', DEC)}s`);
      } else bt.hidden = true;
    }
    const z = S.zone;
    setText($('zoneTitle'), `${T('Zona')} ${z}`);
    setText($('biomeName'), '· ' + biomeOf(z).name);
    let prog;
    if (z < S.maxZone) prog = T('Zona concluída ✓ (farmando)');
    else if (isBoss(z)) prog = T('☠ Chefe da zona!');
    else prog = `${T('Criaturas')}: ${S.zoneKills}/${killsPerZone()}`;
    setText($('zoneProgress'), prog);
    $('hint').classList.toggle('hide', introClicks >= 6 || S.stats.clicks > 20);
    if (zonesDirty) renderZones();
    updateSkills();
  }

  function renderZones() {
    zonesDirty = false;
    const list = $('zoneList');
    list.innerHTML = '';
    let count = Math.max(3, Math.min(9, Math.floor((list.clientWidth || 300) / 50)));
    if (count % 2 === 0) count--;
    let start = Math.max(1, S.zone - Math.floor(count / 2));
    for (let z = start; z < start + count; z++) {
      const b = el('button', 'zone');
      b.textContent = z;
      if (isBoss(z)) b.classList.add('boss');
      if (z === S.zone) b.classList.add('current');
      if (z > S.maxZone) { b.classList.add('locked'); b.disabled = true; }
      b.title = `Zona ${z} — ${biomeOf(z).name}`;
      b.addEventListener('click', () => setZone(z));
      list.appendChild(b);
    }
    $('zprev').disabled = S.zone <= 1;
    $('znext').disabled = S.zone >= S.maxZone;
    $('autoAdv').checked = S.autoAdvance;
  }

  // ---- habilidades ----
  const skillEls = {};
  function buildSkills() {
    const box = $('skills');
    SKILLS.forEach((sk, i) => {
      const b = el('button', 'skill', `<span class="skey">${SKILL_KEYS[i]}</span><span class="sbadge"><span class="sicon">${sk.icon}</span><span class="scd"></span><span class="stime"></span></span><span class="sname">${sk.name}</span>`);
      b.addEventListener('click', () => useSkill(sk.id));
      b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'touch') return; tipSkill = sk.id; showSkillTip(); });
      b.addEventListener('pointerleave', hideSkillTip);
      b.dataset.ac = 'skill:' + sk.id;
      box.appendChild(b);
      skillEls[sk.id] = { b, cd: b.querySelector('.scd'), time: b.querySelector('.stime') };
    });
  }
  function updateSkills() {
    const now = clock();
    for (const sk of SKILLS) {
      const r = skillEls[sk.id];
      const locked = S.maxZone < sk.unlock;
      const s = S.skills[sk.id];
      const active = !locked && skillActive(sk.id);
      const ready = !locked && skillReady(sk.id);
      const cls = 'skill' + (locked ? ' locked' : active ? ' active' : ready ? ' ready' : '');
      if (r.b.className !== cls) r.b.className = cls;
      r.b.setAttribute('aria-disabled', String(locked || !ready));
      r.b.setAttribute('aria-label', locked ? `${sk.name} — ${T('desbloqueia na zona {n}', { n: sk.unlock })}` : `${sk.name}: ${sk.desc}`);
      if (locked) { r.cd.style.setProperty('--p', '0%'); setText(r.time, `${T('Zona')} ${sk.unlock}`); continue; }
      if (active) { r.cd.style.setProperty('--p', '0%'); setText(r.time, Math.ceil((s.until - now) / 1000) + 's'); }
      else if (!ready) {
        const left = (s.ready - now) / 1000;
        r.cd.style.setProperty('--p', ((left / (sk.cd * cdMult())) * 100).toFixed(1) + '%');
        setText(r.time, left >= 60 ? Math.ceil(left / 60) + "m" : Math.ceil(left) + "s");
      } else { r.cd.style.setProperty('--p', '0%'); setText(r.time, ''); }
    }
    if (tipSkill) showSkillTip();
  }

  // dica ao passar o mouse sobre uma habilidade
  let tipSkill = null, tipEl = null;
  function skillTipHTML(sk) {
    const now = clock(), s = S.skills[sk.id], key = SKILL_KEYS[SKILLS.indexOf(sk)];
    let state;
    if (S.maxZone < sk.unlock) state = `<div class="tip-state lock">🔒 ${T('Desbloqueia na zona {n}', { n: sk.unlock })}</div>`;
    else if (skillActive(sk.id)) state = `<div class="tip-state">${T('Ativa: {s}s restantes', { s: Math.ceil((s.until - now) / 1000) })}</div>`;
    else if (!skillReady(sk.id)) state = `<div class="tip-state wait">${T('Recarregando')}: ${fmtTime((s.ready - now) / 1000)}</div>`;
    else state = `<div class="tip-state">${T('Pronta para usar')}</div>`;
    return `<b>${sk.icon} ${sk.name}</b>${sk.desc}<div class="tip-meta">${T('Recarga')}: ${fmtTime(sk.cd * cdMult())}${sk.dur ? ` · ${T('Duração')}: ${sk.dur}s` : ''} · ${T('Tecla')} ${key}</div>${state}`;
  }
  function showSkillTip() {
    const sk = SKILLS.find((x) => x.id === tipSkill);
    if (!sk) return;
    if (!tipEl) { tipEl = el('div', 'skill-tip'); document.body.appendChild(tipEl); }
    const html = skillTipHTML(sk);
    if (tipEl.dataset.v !== html) { tipEl.innerHTML = html; tipEl.dataset.v = html; }
    const r = skillEls[sk.id].b.getBoundingClientRect();
    const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    // ao lado da coluna (à esquerda, para não cobrir os menus); se não couber, embaixo
    let x = r.left - w - 10, y = r.top + r.height / 2 - h / 2;
    if (x < 8) { x = Math.min(window.innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2)); y = r.bottom + 8; }
    y = Math.max(8, Math.min(window.innerHeight - h - 8, y));
    tipEl.style.left = x + 'px'; tipEl.style.top = y + 'px';
    tipEl.classList.add('show');
  }
  function hideSkillTip() { tipSkill = null; if (tipEl) tipEl.classList.remove('show'); }

  // ---- loja ----
  function shieldSVG(level) {
    const t = tierOf(level);
    return `<svg viewBox="0 0 60 72"><defs><linearGradient id="sg${level}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shade(t.c, 0.35)}"/><stop offset=".5" stop-color="${t.c}"/><stop offset="1" stop-color="${shade(t.c, -0.3)}"/></linearGradient></defs>` +
      `<path d="M4 10 Q4 4 10 4 H50 Q56 4 56 10 V34 Q56 56 30 68 Q4 56 4 34 Z" fill="url(#sg${level})" stroke="${t.r}" stroke-width="4" ${t.glow ? `style="filter:drop-shadow(0 0 4px ${t.glow})"` : ''}/>` +
      (level >= 2 ? `<circle cx="30" cy="30" r="9" fill="${t.r}"/><circle cx="30" cy="30" r="4" fill="${shade(t.c, 0.45)}"/>` : `<path d="M20 30 L30 40 L40 30" fill="none" stroke="${t.r}" stroke-width="3"/>`) + '</svg>';
  }

  const ITEMS = [];
  function bulkItem(def, panel, effect) {
    return {
      panel, def, bulk: true, currency: 'gold', key: def.id,
      unlocked: () => itemUnlocked(def),
      level: () => lvl(def.id),
      max: def.max || Infinity,
      icon: () => def.icon,
      title: () => def.name,
      desc: () => def.desc,
      effect,
      info() {
        const l = lvl(def.id), room = (def.max || Infinity) - l;
        if (room <= 0) return { n: 0, cost: Infinity, maxed: true };
        let n = S.buyMode === 'max' ? Math.min(room, maxAffordable(def.base, def.growth, l, S.gold)) : Math.min(room, S.buyMode);
        if (n < 1) n = 1;
        return { n, cost: costBulk(def.base, def.growth, l, n) };
      },
      buy(n) { S.trainings[def.id] = lvl(def.id) + n; },
    };
  }
  function msText(l) { const nm = nextMilestone(l); return ` · <span class="ms">${T('Nv')} ${nm}: ×${nm === 10 ? BAL.ms10 : BAL.ms25}</span>`; }

  // mostra o valor final antes → depois de comprar: aplica a compra de mentira, mede e desfaz
  function preview(apply, undo, measure) { const a = measure(); apply(); const b = measure(); undo(); return [a, b]; }
  const arrow = (a, b, f = fmt) => (a === b ? f(a) : `${f(a)} → <span class="ms">${f(b)}</span>`);
  function lvlPreview(id, n, measure) {
    const l = lvl(id);
    return preview(() => { S.trainings[id] = l + n; }, () => { S.trainings[id] = l; }, measure);
  }
  // dano médio por golpe (com críticos) e dano total por segundo, para comparar compras
  const avgHit = () => baseClick() * (1 - Math.min(1, critChance()) + Math.min(1, critChance()) * critMult());
  function buildItems() {
    for (const t of TRAININGS) {
      ITEMS.push(bulkItem(t, 'treinos', (inf) => {
        const n = inf && inf.n > 0 ? inf.n : 1;
        if (t.type === 'click') {
          const [a, b] = lvlPreview(t.id, n, baseClick);
          return `${T('Golpe total')}: ${arrow(a, b)} <small>(+${fmt(b - a)})</small>` + msText(lvl(t.id));
        }
        const [a, b] = lvlPreview(t.id, n, baseDps);
        return `${T('DPS total')}: ${arrow(a, b)} <small>(+${fmt(b - a)})</small>` + msText(lvl(t.id));
      }));
    }
    const attrEffects = {
      precisao: (inf) => { const [a, b] = lvlPreview('precisao', inf.n || 1, critChance); return `${T('Chance de crítico')}: ${arrow(a, b, pct)} · ${T('golpe médio')} ${arrow(...lvlPreview('precisao', inf.n || 1, avgHit))}`; },
      impacto: (inf) => { const [a, b] = lvlPreview('impacto', inf.n || 1, critMult); return `${T('Dano crítico')}: ×${arrow(a, b)} · ${T('golpe médio')} ${arrow(...lvlPreview('impacto', inf.n || 1, avgHit))}`; },
      ganancia: (inf) => { const [a, b] = lvlPreview('ganancia', inf.n || 1, () => goldMult(false)); return `${T('Ouro')}: ×${arrow(a, b)}`; },
      sinergia: (inf) => { const [a, b] = lvlPreview('sinergia', inf.n || 1, baseClick); return `${T('Golpe total')}: ${arrow(a, b)} <small>(+${lvl('sinergia')}% → +${lvl('sinergia') + (inf.n || 1)}% ${T('do DPS')})</small>`; },
    };
    for (const a of ATTRS) ITEMS.push(bulkItem(a, 'atributos', attrEffects[a.id]));

    for (const side of ['left', 'right']) {
      ITEMS.push({
        panel: 'escudos', currency: 'gold', key: 'shield-' + side, unlocked: () => true, level: () => S.shields[side], max: Infinity,
        icon: () => shieldSVG(S.shields[side]), iconKey: () => S.shields[side],
        title: () => (side === 'left' ? T('Escudo Esquerdo') : T('Escudo Direito')) + ' · ' + tierName(S.shields[side]),
        desc: () => side === 'left' ? T('O escudo de golpear. Multiplica o dano por clique.') : T('O escudo espectral. Multiplica todo o DPS.'),
        effect: () => {
          const l = S.shields[side], m = side === 'left' ? baseClick : baseDps;
          const [a, b] = preview(() => { S.shields[side] = l + 1; }, () => { S.shields[side] = l; }, m);
          return `${side === 'left' ? T('Golpe total') : T('DPS total')}: ${arrow(a, b)} <small>(×${fmt(shieldMult(l))} → ${tierName(l + 1)} ×${fmt(shieldMult(l + 1))})</small>`;
        },
        info: () => ({ n: 1, cost: shieldCost(side) }),
        label: () => T('Forjar'),
        buy() { S.shields[side]++; toast(`🔨 ${side === 'left' ? T('Escudo Esquerdo') : T('Escudo Direito')} ${T('forjado em')} ${tierName(S.shields[side])}!`, 'gold'); },
      });
    }
    ITEMS.push({
      panel: 'escudos', currency: 'gold', key: 'ritmo', unlocked: () => true, level: () => lvl('ritmo'), max: THROW.max,
      icon: () => '💨', title: () => T('Ritmo do Arremesso'),
      desc: () => T('Flistaile arremessa o escudo espectral com mais frequência: +10% de arremessos (e de DPS) por nível.'),
      effect: () => {
        const l = lvl('ritmo'), now = 1.25 * throwMult();
        if (l >= THROW.max) return `${T('Arremessos por segundo')}: ${fmt(now)}`;
        const [a, b] = preview(() => { S.trainings.ritmo = l + 1; }, () => { S.trainings.ritmo = l; }, baseDps);
        return `${T('DPS total')}: ${arrow(a, b)} <small>(${fmt(now)} → ${fmt(1.25 * (1 + THROW.per * (l + 1)))} ${T('arremessos/s')})</small>`;
      },
      info: () => (lvl('ritmo') >= THROW.max ? { n: 0, cost: Infinity, maxed: true } : { n: 1, cost: throwCost() }),
      label: () => T('Melhorar'),
      buy() { S.trainings.ritmo = lvl('ritmo') + 1; },
    });
    ITEMS.push({
      panel: 'escudos', currency: 'gold', key: 'vigilia', unlocked: () => true, level: () => lvl('vigilia'), max: VIGIL.max,
      icon: () => '🌙', title: () => T('Vigília dos Escudos'),
      desc: () => T('Os escudos espectrais trabalham por mais tempo com o jogo fechado: +1h de ganhos offline por nível.'),
      effect: () => {
        const h = offlineCap() / 3600;
        return lvl('vigilia') >= VIGIL.max ? `${T('Tempo offline')}: ${h}h` : `${T('Tempo offline')}: ${h}h → <span class="ms">${h + 1}h</span>`;
      },
      info: () => (lvl('vigilia') >= VIGIL.max ? { n: 0, cost: Infinity, maxed: true } : { n: 1, cost: vigilCost() }),
      label: () => T('Melhorar'),
      buy() { S.trainings.vigilia = lvl('vigilia') + 1; },
    });
    for (const r of RELICS) {
      ITEMS.push({
        panel: 'reliquias', currency: 'souls', key: 'relic-' + r.id, unlocked: () => S.stats.prestiges > 0 || S.souls > 0, level: () => rl(r.id), max: r.max || Infinity,
        icon: () => r.icon, title: () => r.name, desc: () => r.desc,
        // antes → depois da compra (com a quantidade escolhida em ×1/×10/×25/Máx)
        effect: (inf) => {
          const l = rl(r.id), n = inf && inf.n > 0 && !inf.maxed ? inf.n : 0, cost = n ? inf.cost : 0;
          const pv = (measure) => preview(() => { S.relics[r.id] = l + n; S.souls -= cost; }, () => { S.relics[r.id] = l; S.souls += cost; }, measure);
          const pctLess = (x) => `${Math.round(x)}%`;
          switch (r.id) {
            case 'egide': { // inclui a perda do bônus das Égides gastas (+3% cada)
              const [a, b] = pv(() => globalMult());
              return `${T('Dano total')} ×${arrow(a, b)}${b < a ? ` <small class="warn">(${T('gastar as Égides reduz o dano')})</small>` : ''}`;
            }
            case 'bolsa': return `${T('Ouro')} ×${arrow(...pv(() => goldMult(false)))}`;
            case 'mao': return `${T('Cada Escudeiro')}: ${arrow(...pv(acRate))} ${T('toques/s')}`;
            case 'pressa': return `${T('Recarga')}: ${arrow(...pv(() => (1 - cdMult()) * 100), pctLess)} ${T('mais rápida')}`;
            case 'ampulheta': return `${T('Tempo contra chefes')}: ${arrow(...pv(bossTime))}s`;
            case 'ferreiro': return `${T('Forja')}: ${arrow(...pv(() => rl('ferreiro') * 3), pctLess)} ${T('mais barata')}`;
            case 'tesouro': return `${T('Chance de baú')}: ${arrow(...pv(chestChance), pct)}`;
            case 'marcha': return `${T('Criaturas por zona')}: ${arrow(...pv(killsPerZone))}`;
            case 'atalho': return `${T('Renasce na zona')} ${arrow(...pv(() => 1 + 5 * rl('atalho')))}`;
            case 'calice': return `${T('Égides ao renascer')}: ${arrow(...pv(() => 5 * rl('calice')), (x) => '+' + Math.round(x) + '%')}`;
          }
          return '';
        },
        // compra múltipla: ×1, ×10, ×25 ou o máximo que as Égides pagam
        info: () => {
          const l = rl(r.id), room = (r.max || Infinity) - l;
          if (room <= 0) return { n: 0, cost: Infinity, maxed: true };
          let n = 0, cost = 0;
          if (S.buyMode === 'max') {
            while (n < room && n < 1e5) { const c = r.cost(l + n); if (cost + c > S.souls) break; cost += c; n++; }
            if (n === 0) { n = 1; cost = r.cost(l); }
          } else {
            n = Math.min(room, S.buyMode);
            for (let i = 0; i < n; i++) cost += r.cost(l + i);
          }
          return { n, cost };
        },
        label: (inf) => (S.buyMode === 'max' ? `${T('Máx')} ×${inf.n}` : `${T('Comprar')} ×${inf.n}`),
        buy(n) { S.relics[r.id] = rl(r.id) + n; },
      });
    }
  }

  function buildShopUI() {
    for (const it of ITEMS) {
      const root = el('div', 'item p-' + it.panel);
      root.innerHTML = `<div class="item-icon"></div><div class="item-body"><div class="item-title"><span class="tname"></span><span class="lvl"></span></div><div class="item-desc"></div><div class="item-effect"></div>${it.bulk ? '<div class="item-prog"><i></i></div>' : ''}</div><button class="buy${it.currency === 'souls' ? ' souls' : ''}"><span class="bl"></span><span class="bc"></span></button>`;
      it.els = {
        root, icon: root.querySelector('.item-icon'), name: root.querySelector('.tname'), lvl: root.querySelector('.lvl'),
        desc: root.querySelector('.item-desc'), effect: root.querySelector('.item-effect'), btn: root.querySelector('.buy'),
        bl: root.querySelector('.bl'), bc: root.querySelector('.bc'), prog: root.querySelector('.item-prog i'),
      };
      it.els.btn.addEventListener('click', () => buyItem(it));
      root.dataset.ac = 'buy:' + it.key;
      $('panel-' + it.panel).appendChild(root);
    }
    // cartões extras
    const harmonyCard = el('div', 'card', '');
    harmonyCard.id = 'harmonyCard';
    $('panel-escudos').prepend(harmonyCard);
    const prest = el('div', 'card prestige', '');
    prest.id = 'prestigeCard';
    $('panel-reliquias').prepend(prest);
    const relInfo = el('div', 'card', T('<p>Relíquias são compradas com <span class="hl-soul">Égides</span>. Lembre-se: cada Égide guardada também dá <b>+3% de dano</b>, então gastar reduz esse bônus.</p>'));
    relInfo.id = 'relicInfo';
    prest.after(relInfo);
  }

  function buyItem(it, auto) {
    if (!it.unlocked()) return;
    const inf = it.info();
    if (inf.maxed || inf.n < 1) return;
    const wallet = it.currency === 'souls' ? S.souls : S.gold;
    if (wallet < inf.cost) return;
    if (it.currency === 'souls') S.souls -= inf.cost; else S.gold -= inf.cost;
    it.buy(inf.n);
    if (it.els) {
      const r = it.els.root;
      r.classList.remove('bought'); void r.offsetWidth; r.classList.add('bought');
    }
    if (!auto) { Sfx.init(); Sfx.buy(); }
    shopDirty = true;
    if (!auto && it.els) refreshShop();
  }

  function refreshShop() {
    shopDirty = false;
    const affordable = {};
    const shownLocked = {};
    for (const it of ITEMS) {
      const e = it.els;
      const unlocked = it.unlocked();
      if (!unlocked) {
        // mostra só o próximo item bloqueado de cada painel
        if (it.panel === 'reliquias' || shownLocked[it.panel]) { e.root.hidden = true; continue; }
        shownLocked[it.panel] = true;
        e.root.hidden = false;
        e.root.classList.add('locked'); e.root.classList.remove('ac-ready');
        if (e.icon.dataset.k !== 'lock') { e.icon.textContent = '🔒'; e.icon.dataset.k = 'lock'; }
        setText(e.name, '???');
        setText(e.lvl, '');
        setText(e.desc, T('Desbloqueia ao juntar {g} de ouro.', { g: fmt(unlockGold(it.def)) }));
        e.effect.innerHTML = '';
        continue;
      }
      e.root.hidden = false;
      e.root.classList.remove('locked');
      const key = it.iconKey ? 'k' + it.iconKey() : 'static';
      if (e.icon.dataset.k !== key) { e.icon.innerHTML = it.icon(); e.icon.dataset.k = key; }
      setText(e.name, it.title());
      const l = it.level();
      setText(e.lvl, it.key.startsWith('shield-') ? `${T('Forja')} ${l}` : `${T('Nv')} ${l}${it.max !== Infinity ? '/' + it.max : ''}`);
      setText(e.desc, it.desc());
      if (e.prog) {
        const capped = it.max !== Infinity && l >= it.max;
        const w = (capped ? 100 : ((l % 25) / 25) * 100).toFixed(0) + '%';
        if (e.prog.style.width !== w) e.prog.style.width = w;
      }
      const inf = it.info();
      const eff = it.effect(inf);
      if (e.effect.dataset.v !== eff) { e.effect.innerHTML = eff; e.effect.dataset.v = eff; }
      const wallet = it.currency === 'souls' ? S.souls : S.gold;
      if (inf.maxed) {
        e.btn.disabled = true; e.btn.classList.add('maxed'); e.root.classList.remove('ac-ready');
        setText(e.bl, ''); setText(e.bc, T('Máximo'));
      } else {
        e.btn.classList.remove('maxed');
        const can = wallet >= inf.cost;
        e.btn.disabled = !can;
        // borda amarela: há um Escudeiro neste item e já dá para comprar
        e.root.classList.toggle('ac-ready', can && acOn('buy:' + it.key) > 0);
        if (can) affordable[it.panel] = true;
        const label = it.label ? it.label(inf) :(S.buyMode === 'max' ? `${T('Máx')} ×${inf.n}` : `${T('Treinar')} ×${inf.n}`);
        setText(e.bl, label);
        setText(e.bc, fmt(inf.cost) + (it.currency === 'souls' ? ' ' + (inf.cost > 1 ? T('Égides') : T('Égide')) : ''));
      }
    }
    // cartão de harmonia
    const L = S.shields.left, R = S.shields.right;
    $('harmonyCard').innerHTML = `${T('<p><b>Harmonia dos Escudos</b> — Flistaile luta melhor quando os dois escudos estão equilibrados: +15% de todo o dano para cada forja que os dois têm em comum.</p>')}<p>${T('Bônus atual')}: <b class="hl-gold">×${fmt(harmony())}</b> (${Math.min(L, R)} ${T('em comum')})</p>`;
    // renascimento
    const gain = soulsFor(S.maxZone);
    const pc = $('prestigeCard');
    const html = S.maxZone >= PRESTIGE_ZONE
      ? T('<p><b>Renascer</b> — Flistaile recomeça na zona {start}, perdendo ouro, treinos e escudos, mas ganha Égides permanentes.</p><p>Você ganharia <span class="big">+{g}</span> <span class="hl-soul">Égides</span> (bônus total passaria a ×{m} de dano).</p><button class="btn soul" id="btnPrestige">Renascer agora</button>', { start: 1 + 5 * rl('atalho'), g: fmt(gain), m: fmt(1 + SOUL_PER * (S.souls + gain)) })
      : T('<p><b>Renascer</b> — Flistaile recomeça na zona {start}, perdendo ouro, treinos e escudos, mas ganha Égides permanentes.</p><button class="btn soul" disabled>🔒 Desbloqueado na zona {p}</button>', { p: PRESTIGE_ZONE, start: 1 + 5 * rl('atalho') });
    if (pc.dataset.v !== html) {
      pc.innerHTML = html; pc.dataset.v = html;
      const b = $('btnPrestige');
      if (b) b.addEventListener('click', confirmPrestige);
    }
    $('relicInfo').hidden = !(S.stats.prestiges > 0 || S.souls > 0);
    if (S.maxZone >= PRESTIGE_ZONE && gain > 0) affordable.reliquias = true;
    document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('has-buy', !!affordable[b.dataset.tab]));
  }

  function confirmPrestige() {
    const gain = soulsFor(S.maxZone);
    modal(T('Renascer?'), T('<p>Flistaile voltará à zona {start}. Ouro, treinos, atributos e escudos serão perdidos.</p><p>Você mantém relíquias e estatísticas e recebe <span class="hl-soul">+{g} Égides</span>.</p>', { start: 1 + 5 * rl('atalho'), g: fmt(gain) }), [
      { label: T('Cancelar') },
      { label: T('Renascer'), cls: 'soul', onClick: prestige },
    ]);
  }

  // ---- estatísticas ----
  function renderStats() {
    const rows = [
      ['Tempo de jogo', fmtTime(S.stats.playTime)],
      ['Zona atual', S.zone],
      ['Zona máxima (jornada)', S.maxZone],
      ['Zona máxima (de todas)', S.stats.maxZoneEver],
      ['Criaturas derrotadas', fmt(S.stats.kills)],
      ['Chefes derrotados', fmt(S.stats.bosses)],
      ['Baús Vivos abertos', fmt(S.stats.chests)],
      ['Golpes dados (cliques)', fmt(S.stats.clicks)],
      ['Ouro total coletado', fmt(S.stats.goldTotal)],
      ['Renascimentos', S.stats.prestiges],
      ['Égides ganhas no total', fmt(S.stats.soulsTotal)],
      ['Multiplicador global de dano', '×' + fmt(globalMult())],
      ['Chance de crítico', pct(critChance())],
      ['Dano crítico', '×' + fmt(critMult())],
      ['Multiplicador de ouro', '×' + fmt(goldMult())],
      ['Escudeiros', `${S.ac.owned} (${fmt(acRate())} ${T('toques/s cada')})`],
      ['Gemas ganhas no total', fmt(S.stats.gemsTotal)],
      ['Gemas de escudos do céu', fmt(S.stats.skyGems || 0)],
      ['Conquistas', `${achCount()}/${ACH.length}`],
    ];
    const html = '<div class="card"><dl class="stat-list">' + rows.map(([k, v]) => `<dt>${T(k)}</dt><dd>${v}</dd>`).join('') + '</dl></div>';
    const p = $('panel-stats');
    if (p.dataset.v !== html) { p.innerHTML = html; p.dataset.v = html; }
  }

  // ---- skins: prévia, compra e seleção ----
  // desenha o herói parado com a skin num canvas pequeno (reaproveita o desenho do jogo)
  function drawSkinPreview(canvasEl, sk) {
    const pc = canvasEl.getContext('2d');
    const w = canvasEl.width, h = canvasEl.height, sc = h / 205;
    const saved = { ctx, HP, HSKIN, pos: hero.pos, vel: hero.vel, bashL: hero.bashL, bashR: hero.bashR, throwT: hero.throwT, step: hero.step, x: hero.x };
    pc.setTransform(1, 0, 0, 1, 0, 0); pc.clearRect(0, 0, w, h);
    pc.setTransform(sc, 0, 0, sc, w / 2 - (HX + 6) * sc, h - 12 * sc - GROUND * sc);
    ctx = pc; HP = sk.pal; HSKIN = sk.id;
    Object.assign(hero, { pos: 0, vel: 0, bashL: 0, bashR: 0, throwT: 0, step: 0 });
    try { drawHero(1.3); } finally {
      ctx = saved.ctx; HP = saved.HP; HSKIN = saved.HSKIN;
      Object.assign(hero, { pos: saved.pos, vel: saved.vel, bashL: saved.bashL, bashR: saved.bashR, throwT: saved.throwT, step: saved.step, x: saved.x });
    }
  }
  // card de uma skin; mode 'shop' (comprar) ou 'pick' (escolher)
  function skinCard(sk, mode, onChange) {
    const owned = skinOwned(sk), using = currentSkin().id === sk.id;
    const card = el('div', 'skin-card' + (using ? ' using' : '') + (owned ? '' : ' locked'));
    const cvs = document.createElement('canvas'); cvs.width = 360; cvs.height = 360; cvs.className = 'skin-prev';
    card.appendChild(cvs);
    card.appendChild(el('b', 'skin-name', sk.name));
    let btn;
    if (using) btn = el('button', 'btn skin-btn', '✓ ' + T('Em uso'));
    else if (owned) btn = el('button', 'btn primary skin-btn', T('Usar'));
    else if (sk.ach) btn = el('button', 'btn skin-btn', `🏆 ${Math.min(achCount(), skinNeed(sk))}/${skinNeed(sk)}`);
    else if (mode === 'shop') btn = el('button', 'buy gem skin-btn', `<span class="bc">💎 ${fmt(sk.cost)}</span>`);
    else btn = el('button', 'btn skin-btn', `💎 ${fmt(sk.cost)} · ${T('na Loja')}`);
    if (using || (!owned && (sk.ach || mode !== 'shop'))) btn.disabled = true;
    if (!owned && mode === 'shop' && S.gems < sk.cost) btn.disabled = true;
    btn.title = sk.ach && !owned ? (sk.ach === 'all' ? T('Complete todas as conquistas para liberar.') : T('Complete {n} conquistas para liberar.', { n: skinNeed(sk) })) : '';
    btn.addEventListener('click', () => {
      if (!owned) {
        if (S.gems < sk.cost) return;
        S.gems -= sk.cost; S.skins.owned[sk.id] = true;
        toast(T('🎨 Nova skin: {s}!', { s: sk.name }), 'gold');
        Sfx.init(); Sfx.buy();
      }
      S.skins.current = sk.id; save();
      onChange();
    });
    card.appendChild(btn);
    requestAnimationFrame(() => drawSkinPreview(cvs, sk));
    return card;
  }
  function openSkinPicker() {
    modal(T('🎨 Skins'), '<div class="skin-grid" id="skinGrid"></div>', [{ label: T('Fechar'), cls: 'primary' }], { wide: true, id: 'skins' });
    const fill = () => {
      const grid = $('skinGrid'); if (!grid) return;
      grid.innerHTML = '';
      for (const sk of SKINS) grid.appendChild(skinCard(sk, 'pick', fill));
    };
    fill();
  }

  // ---- guia do jogo (janela) ----
  function guideHTML() {
    const k = KILLS_PER_ZONE, p = PRESTIGE_ZONE;
    if (LANG === 'en') return `
      <h3>⚔️ Combat</h3>
      <p>Click the arena to strike. The <b>left mouse button</b> uses the left shield and the <b>right button</b> uses the right shield; on a <b>critical hit</b> Flistaile strikes with both. Meanwhile, spectral shields are thrown on their own and deal your <b>DPS</b> (damage per second).</p>
      <h3>🗺️ Zones and bosses</h3>
      <p>Defeat ${k} creatures to unlock the next zone. Every 5 zones a <b>boss</b> appears with a time limit; if time runs out you go back one zone to grow stronger. Turn on <b>Advance</b> to move forward automatically. Every 10 zones the region changes, and the regions repeat stronger and stronger — the journey never ends. Rare <b>Golden</b> creatures give ×3 gold and <b>Living Chests</b> give a lot of gold.</p>
      <h3>💰 Gold and upgrades</h3>
      <p><b>Training</b> raises your strike and DPS and doubles in power every 25 levels; each one unlocks when you gather half of its base price in gold. <b>Attributes</b> improve critical hits, gold and synergy. In <b>Shields</b> you forge the left shield (strike) and the right shield (DPS) — keeping both at the same level gives the <b>Harmony</b> bonus — and improve the <b>Throw Rhythm</b>. Every purchase shows the final value before → after.</p>
      <h3>✨ Skills</h3>
      <p>10 skills unlocked by zone, used with keys 1–9 and 0. Hover over one to see what it does, its cooldown and duration.</p>
      <h3>🏺 Rebirth and relics</h3>
      <p>From zone ${p} you can be <b>reborn</b>: you start over, losing gold, training and shields, but you earn <b>Aegises</b>. Each Aegis you keep gives +3% damage, and they buy permanent <b>Relics</b> — such as the Marching Boots (fewer creatures per zone) and the Shortcut Compass (be reborn further ahead).</p>
      <h3>💎 Gems and Squires</h3>
      <p><b>Achievements</b> give gems and +1% damage each. Every 10 to 30 minutes a <b>shield falls from the sky</b> and gets stuck in the ground: click it to get 1 to 3 extra gems — a new one only falls after you pick it up. If you close the game, it disappears and the timer restarts. With gems you hire <b>Squires</b> (auto clickers): drag each one onto the monster, a skill or a buy button. Gems can also be spent in the <b>Shop</b>.</p>
      <h3>💤 Offline</h3>
      <p>The game keeps earning gold while closed (12h, up to 24h with the Shield Vigil upgrade in Shields) and saves automatically. Use Export/Import in Options to move your save.</p>`;
    return `
      <h3>⚔️ Combate</h3>
      <p>Clique na arena para golpear. O <b>botão esquerdo</b> do mouse usa o escudo esquerdo e o <b>direito</b> usa o escudo direito; no <b>crítico</b>, Flistaile golpeia com os dois. Enquanto isso, escudos espectrais são arremessados sozinhos e causam o seu <b>DPS</b> (dano por segundo).</p>
      <h3>🗺️ Zonas e chefes</h3>
      <p>Derrote ${k} criaturas para liberar a próxima zona. A cada 5 zonas aparece um <b>chefe</b> com tempo limite; se o tempo acabar, você volta uma zona para ficar mais forte. Ligue <b>Avançar</b> para seguir sozinho. A cada 10 zonas a região muda, e as regiões se repetem cada vez mais fortes — a jornada não tem fim. Criaturas <b>Douradas</b> (raras) dão ouro ×3 e os <b>Baús Vivos</b> dão muito ouro.</p>
      <h3>💰 Ouro e melhorias</h3>
      <p>Os <b>Treinos</b> aumentam o golpe e o DPS e dobram de força a cada 25 níveis; cada um é liberado quando você junta metade do preço base dele em ouro. Os <b>Atributos</b> melhoram crítico, ouro e sinergia. Em <b>Escudos</b> você forja o escudo esquerdo (golpe) e o direito (DPS) — manter os dois no mesmo nível dá o bônus de <b>Harmonia</b> — e melhora o <b>Ritmo do Arremesso</b>. Toda compra mostra o valor final antes → depois.</p>
      <h3>✨ Habilidades</h3>
      <p>10 habilidades liberadas por zona, usadas com as teclas 1 a 9 e 0. Passe o mouse sobre uma para ver o que ela faz, a recarga e a duração.</p>
      <h3>🏺 Renascer e relíquias</h3>
      <p>A partir da zona ${p} você pode <b>renascer</b>: recomeça perdendo ouro, treinos e escudos, mas ganha <b>Égides</b>. Cada Égide guardada dá +3% de dano, e elas compram <b>Relíquias</b> permanentes — como as Botas da Marcha (menos criaturas por zona) e a Bússola do Atalho (renascer mais à frente).</p>
      <h3>💎 Gemas e Escudeiros</h3>
      <p>As <b>conquistas</b> dão gemas e +1% de dano cada. A cada 10 a 30 minutos <b>um escudo cai do céu</b> e fica preso no chão: clique nele para ganhar de 1 a 3 gemas extras — um novo só cai depois que você pegar o anterior. Se você fechar o jogo, ele some e o tempo recomeça. Com gemas você contrata <b>Escudeiros</b> (auto clickers): arraste cada um até o monstro, uma habilidade ou um botão de compra. As gemas também podem ser gastas na <b>Loja</b>.</p>
      <h3>💤 Fora do jogo</h3>
      <p>O jogo continua rendendo ouro fechado (12h, até 24h com a Vigília dos Escudos, na aba Escudos) e salva sozinho. Use Exportar/Importar nas Opções para levar seu save.</p>`;
  }
  function openGuide() {
    modal(T('📖 Guia do jogo'), `<div class="guide">${guideHTML()}</div>`, [{ label: T('Fechar'), cls: 'primary' }], { wide: true, id: 'guide' });
  }

  // ---- opções ----
  function buildOptions() {
    const p = $('panel-opcoes');
    p.innerHTML = `
      <div class="card"><div class="opt"><span>🎨 ${T('Skin do herói')}</span><button class="btn primary" id="optSkin">${T('Escolher')}</button></div></div>
      <div class="card"><div class="opt"><span>📖 ${T('Guia do jogo')}</span><button class="btn primary" id="optGuide">${T('Abrir')}</button></div></div>
      <div class="card"><div class="opt"><span>🌐 ${T('Idioma')}</span><select id="optLang" class="opt-select"><option value="pt">Português</option><option value="en">English</option></select></div></div>
      <div class="card"><div class="opt"><span>${T('Sons')}</span><label class="toggle"><input type="checkbox" id="optSound"><span class="track"><span class="thumb"></span></span></label></div></div>
      <div class="card"><div class="opt"><span>${T('Números de dano')}</span><label class="toggle"><input type="checkbox" id="optNumbers"><span class="track"><span class="thumb"></span></span></label></div></div>
      <div class="card"><p>${T('O progresso é salvo automaticamente neste navegador a cada 10 segundos. Use exportar/importar para levar seu save para outro aparelho.')}</p>
        <div class="btn-row"><button class="btn primary" id="optSave">${T('Salvar agora')}</button><button class="btn" id="optExport">${T('Exportar')}</button><button class="btn" id="optImport">${T('Importar')}</button></div></div>
      <div class="card"><p>${T('Apaga todo o progresso, incluindo Égides e relíquias.')}</p><button class="btn danger" id="optReset">${T('Apagar progresso')}</button></div>`;
    p.querySelectorAll('input').forEach((i) => i.setAttribute('autocomplete', 'off'));
    $('optGuide').addEventListener('click', openGuide);
    $('optSkin').addEventListener('click', openSkinPicker);
    $('optLang').value = LANG;
    $('optLang').addEventListener('change', (e) => { S.settings.lang = e.target.value; save(); location.reload(); });
    $('optSound').checked = S.settings.sound;
    $('optNumbers').checked = S.settings.numbers;
    $('optSound').addEventListener('change', (e) => { S.settings.sound = e.target.checked; save(); });
    $('optNumbers').addEventListener('change', (e) => { S.settings.numbers = e.target.checked; save(); });
    $('optSave').addEventListener('click', () => { save(); toast(T('Jogo salvo!')); });
    $('optExport').addEventListener('click', () => {
      modal(T('Exportar save'), T('<p>Copie o texto abaixo e guarde em um lugar seguro.</p>') + '<textarea class="save" id="exportBox" readonly></textarea>', [
        { label: T('Copiar'), cls: 'primary', onClick: () => { const b = $('exportBox'); b.select(); try { navigator.clipboard.writeText(b.value); toast(T('Copiado!')); } catch (e) { document.execCommand('copy'); } return false; } },
        { label: T('Fechar') },
      ]);
      $('exportBox').value = exportSave();
    });
    $('optImport').addEventListener('click', () => {
      modal(T('Importar save'), T('<p>Cole o texto exportado. O progresso atual será substituído.</p>') + '<textarea class="save" id="importBox"></textarea>', [
        { label: T('Cancelar') },
        { label: T('Importar'), cls: 'primary', onClick: () => {
          try { importSave($('importBox').value); afterStateChange(); toast(T('Save importado!')); }
          catch (e) { toast(T('Texto de save inválido.'), 'bad'); return false; }
        } },
      ]);
    });
    $('optReset').addEventListener('click', () => {
      modal(T('Apagar tudo?'), T('<p>Todo o progresso será perdido para sempre, inclusive Égides e relíquias. Isso não pode ser desfeito.</p>'), [
        { label: T('Cancelar') },
        { label: T('Apagar tudo'), cls: 'danger', onClick: () => { S = defaultState(); S.seenIntro = true; save(); afterStateChange(); toast(T('Progresso apagado.')); } },
      ]);
    });
  }

  function afterStateChange() {
    spawnMonster();
    shopDirty = true; zonesDirty = true; acDirty = true;
    $('optSound').checked = S.settings.sound;
    $('optNumbers').checked = S.settings.numbers;
    syncBuyMode();
    refreshShop();
  }

  // ---- escudeiros (auto clickers arrastáveis) ----
  let drag = null, suppressClick = false;
  const AC_SVG = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 5c3-4 9-2 10 2-3-1-7 0-10 2z" fill="#e04a3a" stroke="#1b1426" stroke-width="1.5" stroke-linejoin="round"/><path d="M5 16a11 11 0 0 1 22 0v3H5z" fill="#dfe6ee" stroke="#1b1426" stroke-width="2"/><path d="M5 19h22v3a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z" fill="#97a3b3" stroke="#1b1426" stroke-width="2"/><rect x="10" y="19.5" width="12" height="3" rx="1.2" fill="#1b1426"/><circle cx="16" cy="13" r="2" fill="#ffd24a" stroke="#1b1426" stroke-width="1"/></svg>';
  function acTargetName(t) {
    if (t === 'arena') return T('golpeando o monstro');
    if (t.startsWith('skill:')) { const sk = SKILLS.find((s) => s.id === t.slice(6)); return sk ? `${T('usando')} ${sk.name}` : ''; }
    if (t.startsWith('buy:')) { const it = ITEMS.find((x) => x.key === t.slice(4)); return it ? `${T('comprando')} ${it.title().split(' · ')[0]}` : ''; }
    return '';
  }
  function renderAC() {
    acDirty = false;
    document.querySelectorAll('.ac-pin').forEach((p) => p.remove());
    const tray = $('acTokens');
    tray.innerHTML = '';
    const rate = acRate();
    for (let i = 0; i < S.ac.owned; i++) {
      const t = S.ac.assign[i];
      const tok = el('div', t ? 'ac-pin' : 'ac-token', AC_SVG);
      tok.dataset.i = i;
      tok.style.setProperty('--tap', (1 / rate).toFixed(3) + 's');
      tok.title = t ? `${T('Escudeiro')} ${acTargetName(t)}. ${T('Arraste para mover ou clique para recolher.')}` : T('Escudeiro livre: arraste até o monstro, uma habilidade ou um botão de compra.');
      tok.addEventListener('pointerdown', startDrag);
      if (!t) { tray.appendChild(tok); continue; }
      const host = t === 'arena' ? $('arenaPins') : document.querySelector(`[data-ac="${t}"]`);
      if (host) host.appendChild(tok); else { S.ac.assign[i] = null; tray.appendChild(tok); }
    }
    const c = acNextCost();
    const btn = $('acBuy');
    btn.hidden = c === Infinity;
    btn.disabled = S.gems < c;
    btn.innerHTML = `+ ${T('Escudeiro')} <b>💎 ${c}</b>`;
    setText($('acCount'), `${S.ac.owned}`);
    $('acHint').hidden = S.ac.owned > 0 && S.ac.assign.some((x) => x);
    setText($('acHint'), S.ac.owned === 0 ? T('Complete conquistas para ganhar 💎 gemas e contratar Escudeiros (auto clickers).') : T('Arraste um Escudeiro até o monstro, uma habilidade ou um botão de compra.'));
  }
  function startDrag(e) {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const src = e.currentTarget;
    const ghost = el('div', 'ac-ghost', AC_SVG);
    document.body.appendChild(ghost);
    drag = { i: Number(src.dataset.i), ghost, x0: e.clientX, y0: e.clientY, moved: false, fromPin: src.classList.contains('ac-pin') };
    ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px';
    window.addEventListener('pointermove', onDragMove);
    window.addEventListener('pointerup', onDragEnd);
    window.addEventListener('pointercancel', onDragEnd);
  }
  function dropTarget(e) {
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    return hit ? hit.closest('[data-ac]') : null;
  }
  function clearHover() { document.querySelectorAll('.ac-hover').forEach((x) => x.classList.remove('ac-hover')); }
  function onDragMove(e) {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 6) { drag.moved = true; document.body.classList.add('ac-dragging'); }
    drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
    clearHover();
    if (drag.moved) { const t = dropTarget(e); if (t) t.classList.add('ac-hover'); }
  }
  function onDragEnd(e) {
    window.removeEventListener('pointermove', onDragMove);
    window.removeEventListener('pointerup', onDragEnd);
    window.removeEventListener('pointercancel', onDragEnd);
    clearHover();
    document.body.classList.remove('ac-dragging');
    const d = drag; drag = null;
    if (!d) return;
    d.ghost.remove();
    suppressClick = true; setTimeout(() => { suppressClick = false; }, 60);
    if (!d.moved) {
      if (d.fromPin) { S.ac.assign[d.i] = null; toast(T('🧤 Escudeiro de volta à reserva.')); }
      else toast(T('Arraste o Escudeiro até o monstro, uma habilidade ou um botão de compra.'));
      acDirty = true;
      return;
    }
    const t = e.type === 'pointerup' ? dropTarget(e) : null;
    S.ac.assign[d.i] = t ? t.dataset.ac : null;
    if (t) toast(`🧤 ${T('Escudeiro')} ${acTargetName(t.dataset.ac)}.`);
    acDirty = true;
    Sfx.init(); Sfx.buy();
  }

  // ---- conquistas ----
  const PLURAL = { zona: 'zonas', criatura: 'criaturas', chefe: 'chefes', golpe: 'golpes', renascimento: 'renascimentos', 'baú': 'baús', forja: 'forjas', escudeiro: 'escudeiros', habilidade: 'habilidades', 'nível': 'níveis' };
  function achLeft(n, unit) {
    if (LANG === 'en') return `${fmt(n)} to go`;
    if (unit === 'ouro') return `faltam ${fmt(n)} de ouro`;
    const one = n > 0 && n < 2;
    return `falta${one ? '' : 'm'} ${fmt(n)} ${one ? unit : PLURAL[unit] || unit}`;
  }
  // conquistas em quadrados; a dica mostra o que fazer e o progresso
  let achTipId = null;
  function achTipHTML(a) {
    const ok = !!S.achievements[a.id];
    let prog;
    if (ok) prog = `<div class="tip-state">✓ ${T('Concluída')}</div>`;
    else {
      const cur = Math.max(0, Math.min(a.cur(), a.goal)), p = Math.min(100, (cur / a.goal) * 100);
      prog = `<div class="ach-bar"><i style="width:${p.toFixed(1)}%"></i></div><div class="tip-meta">${fmt(cur)} / ${fmt(a.goal)} · ${achLeft(a.goal - cur, a.unit)}</div>`;
    }
    return `<b>${a.icon} ${a.name}</b>${a.desc}<div class="tip-meta">+1% ${T('de dano')}${a.gems ? ` · 💎 ${a.gems}` : ''}</div>${prog}`;
  }
  function showAchTip() {
    const a = ACH.find((x) => x.id === achTipId);
    const tile = a && $('panel-conquistas').querySelector(`[data-ach="${a.id}"]`);
    if (!tile) { hideAchTip(); return; }
    if (!tipEl) { tipEl = el('div', 'skill-tip'); document.body.appendChild(tipEl); }
    const html = achTipHTML(a);
    if (tipEl.dataset.v !== html) { tipEl.innerHTML = html; tipEl.dataset.v = html; }
    const r = tile.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    let x = r.left - w - 10, y = r.top + r.height / 2 - h / 2;
    if (x < 8) { x = Math.min(window.innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2)); y = r.top - h - 8; if (y < 8) y = r.bottom + 8; }
    y = Math.max(8, Math.min(window.innerHeight - h - 8, y));
    tipEl.style.left = x + 'px'; tipEl.style.top = y + 'px';
    tipEl.classList.add('show');
  }
  function hideAchTip() { achTipId = null; if (tipEl && !tipSkill) tipEl.classList.remove('show'); }
  function renderAch() {
    const n = achCount();
    const html = `<div class="card"><p>${T('<b>{n}/{t}</b> conquistas. Cada uma dá +1% de todo o dano — bônus atual <b class="hl-gold">+{b}%</b>.', { n, t: ACH.length, b: n })}</p></div><div class="ach-tiles">` +
      ACH.map((a) => {
        const ok = !!S.achievements[a.id];
        const p = ok ? 100 : Math.min(100, (Math.max(0, a.cur()) / a.goal) * 100);
        return `<div class="ach-tile${ok ? ' ok' : ''}" data-ach="${a.id}" aria-label="${a.name}"><span>${a.icon}</span>${a.gems ? '<b class="ach-gem">💎</b>' : ''}${ok ? '' : `<i style="width:${p.toFixed(0)}%"></i>`}</div>`;
      }).join('') + '</div>';
    const p = $('panel-conquistas');
    if (p.dataset.v !== html) { p.innerHTML = html; p.dataset.v = html; }
    if (achTipId) showAchTip();
  }

  // ---- loja de gemas ----
  const HOUR = 3600;
  const GEM_SHOP = [
    { id: 'warp1', group: 'warp', short: '1h', icon: '⏩', name: T('Avanço no Tempo · 1h'), cost: 15,
      desc: T('Recebe na hora o ouro de 1 hora de caçada automática na zona atual.'),
      effect: () => T('≈ {g} de ouro por hora', { g: fmt(bulkGains(HOUR, true).gold) }),
      buy: () => { const r = bulkGains(HOUR); toast('⏩ ' + T('+{g} de ouro ({k} criaturas)', { g: fmt(r.gold), k: fmt(r.kills) }), 'gold'); } },
    { id: 'warp8', group: 'warp', short: '8h', icon: '⏭️', name: T('Avanço no Tempo · 8h'), cost: 90,
      desc: T('Recebe na hora o ouro de 8 horas de caçada automática na zona atual.'),
      effect: () => T('≈ {g} de ouro agora', { g: fmt(bulkGains(8 * HOUR, true).gold) }),
      buy: () => { const r = bulkGains(8 * HOUR); toast('⏭️ ' + T('+{g} de ouro ({k} criaturas)', { g: fmt(r.gold), k: fmt(r.kills) }), 'gold'); } },
    { id: 'warp24', group: 'warp', short: '24h', icon: '🕰️', name: T('Avanço no Tempo · 24h'), cost: 220,
      desc: T('Recebe na hora o ouro de 24 horas de caçada automática na zona atual.'),
      effect: () => T('≈ {g} de ouro agora', { g: fmt(bulkGains(24 * HOUR, true).gold) }),
      buy: () => { const r = bulkGains(24 * HOUR); toast('🕰️ ' + T('+{g} de ouro ({k} criaturas)', { g: fmt(r.gold), k: fmt(r.kills) }), 'gold'); } },
    { id: 'escudeiro', icon: '🧤', name: T('Escudeiro'), cost: () => acNextCost(),
      desc: T('Mais um auto clicker para arrastar até o monstro, uma habilidade ou um item.'),
      effect: () => (S.ac.owned === 1 ? T('Você possui 1 Escudeiro') : T('Você possui {n} Escudeiros', { n: S.ac.owned })),
      buy: () => { S.gems += acNextCost(); buyAutoclicker(); } },
    { id: 'recarga', icon: '🔄', name: T('Recarga Instantânea'), cost: 10,
      desc: T('Todas as habilidades ficam prontas para usar de novo.'),
      effect: () => { const n = SKILLS.filter((s) => S.maxZone >= s.unlock && !skillReady(s.id)).length; return n ? T('{n} em recarga', { n }) : T('Nenhuma em recarga'); },
      can: () => SKILLS.some((s) => S.maxZone >= s.unlock && !skillReady(s.id)),
      buy: () => { const now = clock(); for (const s of SKILLS) if (S.skills[s.id]) S.skills[s.id].ready = now; toast(T('🔄 Habilidades recarregadas!')); } },
    { id: 'ouro2', icon: '💰', name: T('Bênção do Ouro'), cost: 500,
      desc: T('Todo o ouro ×2 para sempre (continua depois de renascer).'),
      effect: () => (perk('gold2') ? '✓ ' + T('Adquirida') : T('Compra única e permanente')),
      can: () => !perk('gold2'),
      buy: () => { S.perks.gold2 = true; shopDirty = true; toast(T('💰 Ouro ×2 para sempre!'), 'gold'); } },
    { id: 'dano2', icon: '⚔️', name: T('Fúria dos Escudos'), cost: 500,
      desc: T('Todo o dano ×2 para sempre (continua depois de renascer).'),
      effect: () => (perk('dmg2') ? '✓ ' + T('Adquirida') : T('Compra única e permanente')),
      can: () => !perk('dmg2'),
      buy: () => { S.perks.dmg2 = true; shopDirty = true; toast(T('⚔️ Dano ×2 para sempre!'), 'gold'); } },
    { id: 'colheita', icon: '🏺', name: T('Colheita de Égides'), cost: 100,
      desc: T('Recebe agora as Égides que você ganharia ao renascer, sem recomeçar a jornada.'),
      effect: () => { const g = soulsFor(S.maxZone); return g > 0 ? T('+{n} Égides agora', { n: fmt(g) }) : T('Disponível a partir da zona {p}', { p: PRESTIGE_ZONE }); },
      can: () => soulsFor(S.maxZone) > 0,
      buy: () => { const g = soulsFor(S.maxZone); S.souls += g; S.stats.soulsTotal += g; shopDirty = true; toast(T('🏺 +{n} Égides colhidas!', { n: fmt(g) }), 'gold'); } },
  ];
  // pacotes de gemas por dinheiro real: o pagamento será ligado à loja da plataforma (Steam / Google Play / App Store)
  const GEM_PACKS = [
    { id: 'pack1', gems: 500, icon: '💎' },
    { id: 'pack2', gems: 1000, icon: '💎', tag: '-5%' },
    { id: 'pack3', gems: 2000, icon: '💰', tag: '-10%' },
    { id: 'pack4', gems: 4000, icon: '👑', tag: '-20%' },
  ];
  function purchaseGemPack(pack) {
    // ponto de integração: quando houver loja da plataforma, confirmar o pagamento e chamar grantPaidGems(pack.gems)
    modal(T('Em breve'), T('<p>A compra de gemas com dinheiro real ainda não está disponível nesta versão.</p><p>Ela será ativada quando o Flistaile chegar à loja do app (Steam / celular).</p>'), [{ label: T('Ok'), cls: 'primary' }]);
  }
  const gemShopEls = {};
  const gemCost = (it) => (typeof it.cost === 'function' ? it.cost() : it.cost);
  // a loja abre numa janela própria
  function openGemShop() {
    modal(T('💎 Loja de gemas'), '<div class="gem-shop" id="gemShopBody"></div>', [{ label: T('Fechar') }], { wide: true, id: 'shop' });
    buildGemShop();
    refreshGemShop();
  }
  function buildGemShop() {
    const p = $('gemShopBody');
    if (!p) return;
    p.innerHTML = '';
    let warpCard = null;
    for (const it of GEM_SHOP) {
      let root, btn, effect;
      if (it.group === 'warp') {
        // os três Avanços no Tempo ficam num card só, com um botão para cada duração
        if (!warpCard) {
          warpCard = el('div', 'gem-card2', `<div class="gc-head"><span class="gc-icon">⏩</span><b class="tname">${T('Avanço no Tempo')}</b></div><div class="item-desc">${T('Recebe na hora o ouro da caçada automática na zona atual.')}</div><div class="item-effect"></div><div class="gc-btns"></div>`);
          p.appendChild(warpCard);
        }
        root = warpCard;
        btn = el('button', 'buy gem', `<span class="bl">${it.short}</span><span class="bc"></span>`);
        warpCard.querySelector('.gc-btns').appendChild(btn);
        effect = it.short === '1h' ? warpCard.querySelector('.item-effect') : null;
      } else {
        root = el('div', 'gem-card2', `<div class="gc-head"><span class="gc-icon">${it.icon}</span><b class="tname">${it.name}</b></div><div class="item-desc">${it.desc}</div><div class="item-effect"></div><button class="buy gem"><span class="bl">${T('Comprar')}</span><span class="bc"></span></button>`);
        btn = root.querySelector('.buy');
        effect = root.querySelector('.item-effect');
        p.appendChild(root);
      }
      btn.addEventListener('click', () => {
        const c = gemCost(it);
        if (S.gems < c || (it.can && !it.can())) return;
        S.gems -= c;
        it.buy();
        Sfx.init(); Sfx.buy();
        acDirty = true; shopDirty = true;
        refreshGemShop();
      });
      gemShopEls[it.id] = { root, btn, effect, bc: btn.querySelector('.bc') };
    }
    // skins compráveis com gemas
    p.appendChild(el('div', 'section-title gs-wide', T('Skins')));
    const sg = el('div', 'skin-grid gs-wide');
    p.appendChild(sg);
    const fillSkins = () => { sg.innerHTML = ''; for (const sk of SKINS.filter((x) => x.cost > 0)) sg.appendChild(skinCard(sk, 'shop', fillSkins)); };
    fillSkins();
    p.appendChild(el('div', 'section-title gs-wide', T('Comprar gemas')));
    const packs = el('div', 'gem-packs gs-wide');
    for (const pk of GEM_PACKS) {
      const b = el('button', 'gem-pack', `${pk.tag ? `<i class="gem-tag">${pk.tag}</i>` : ''}<span class="gp-icon">${pk.icon}</span><b>${pk.gems}</b><small>${T('gemas')}</small><span class="gp-price">${T('Em breve')}</span>`);
      b.addEventListener('click', () => purchaseGemPack(pk));
      packs.appendChild(b);
    }
    p.appendChild(packs);
  }
  function refreshGemShop() {
    if (modalId !== 'shop') return;
    for (const it of GEM_SHOP) {
      const e = gemShopEls[it.id];
      if (!e) continue;
      const c = gemCost(it);
      e.btn.disabled = S.gems < c || (it.can ? !it.can() : false);
      setText(e.bc, `💎 ${fmt(c)}`);
      if (!e.effect) continue;
      const eff = it.effect();
      if (e.effect.dataset.v !== eff) { e.effect.textContent = eff; e.effect.dataset.v = eff; }
    }  }


  // ---- abas e modo de compra ----
  let activeTab = 'treinos';
  function setTab(tab) {
    hideAchTip();
    if (tab === 'loja') { openGemShop(); return; }
    activeTab = tab;
    document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.id === 'panel-' + tab));
    $('buyMode').classList.toggle('hidden', !(tab === 'treinos' || tab === 'atributos' || tab === 'reliquias'));
    if (tab === 'stats') renderStats();
    if (tab === 'conquistas') renderAch();
  }
  function syncBuyMode() {
    document.querySelectorAll('#buyMode button').forEach((b) => b.classList.toggle('active', String(S.buyMode) === b.dataset.mode));
  }

  function bindUI() {
    // botão esquerdo = escudo esquerdo, botão direito = escudo direito (no toque, alterna)
    cv.addEventListener('pointerdown', (e) => {
      e.preventDefault(); Sfx.init();
      const side = e.pointerType === 'touch' ? undefined : e.button === 2 ? 'R' : e.button === 0 ? 'L' : null;
      if (side === null) return;
      // clique no escudo do céu: pega as gemas em vez de golpear
      if (S.sky.x !== null) {
        const r = cv.getBoundingClientRect();
        const wx = cam.ox + ((e.clientX - r.left) * (cv.width / r.width)) / cam.s;
        const wy = cam.oy + ((e.clientY - r.top) * (cv.height / r.height)) / cam.s;
        if (skyHit(wx, wy)) { collectSky(); return; }
      }
      attack(false, side);
    });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    $('zprev').addEventListener('click', () => setZone(S.zone - 1));
    $('znext').addEventListener('click', () => setZone(S.zone + 1));
    $('autoAdv').addEventListener('change', (e) => {
      S.autoAdvance = e.target.checked;
      if (S.autoAdvance && S.zone < S.maxZone) { S.zone = S.maxZone; spawnMonster(); }
      zonesDirty = true;
    });
    document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
    document.querySelectorAll('#buyMode button').forEach((b) => b.addEventListener('click', () => {
      S.buyMode = b.dataset.mode === 'max' ? 'max' : Number(b.dataset.mode);
      syncBuyMode(); refreshShop();
    }));
    document.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
      if (!$('modal').hidden) { if (e.key === 'Escape') closeModal(); return; }
      const si = SKILL_KEYS.indexOf(e.key);
      if (si >= 0) useSkill(SKILLS[si].id);
      else if (e.key === 'ArrowLeft') setZone(S.zone - 1);
      else if (e.key === 'ArrowRight') setZone(S.zone + 1);
    });
    $('modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });
    $('acBuy').addEventListener('click', buyAutoclicker);
    document.addEventListener('click', (e) => { if (suppressClick) { e.stopPropagation(); e.preventDefault(); suppressClick = false; } }, true);
    window.addEventListener('resize', () => { resize(); zonesDirty = true; });
    if (window.ResizeObserver) new ResizeObserver(() => { resize(); zonesDirty = true; }).observe(cv);
    window.addEventListener('beforeunload', save);
    document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  }

  // ======================================================================
  // Início
  // ======================================================================
  // traduz os textos fixos do index.html (abas, rótulos, dicas e títulos)
  function applyStaticLang() {
    document.documentElement.lang = LANG === 'en' ? 'en' : 'pt-BR';
    const tok = $('acTokens');
    tok.dataset.empty = T('Nenhum Escudeiro na reserva');
    tok.dataset.emptyShort = T('Nenhum na reserva');
    if (LANG === 'pt') return;
    document.querySelectorAll('#tabs button, .tlabel, #hint, .ac-title, .buy-mode span').forEach((el2) => {
      for (const n of el2.childNodes) if (n.nodeType === 3 && n.textContent.trim()) n.textContent = n.textContent.replace(n.textContent.trim(), T(n.textContent.trim()));
    });
    document.querySelectorAll('[title]').forEach((el2) => { el2.title = T(el2.title); });
    document.querySelectorAll('[aria-label]').forEach((el2) => { el2.setAttribute('aria-label', T(el2.getAttribute('aria-label'))); });
    document.title = T(document.title);
  }

  function start() {
    load();
    // escudo do céu: o que estava no chão some ao fechar o jogo (sem recompensa) e o tempo recomeça
    S.sky.x = null; S.sky.nextAt = Date.now() + skyDelay();
    applyStaticLang();
    // dica das conquistas: passar o mouse (ou tocar, no celular)
    const achPanel = $('panel-conquistas');
    achPanel.addEventListener('pointerover', (e) => { const t = e.target.closest('[data-ach]'); if (!t || e.pointerType === 'touch') return; achTipId = t.dataset.ach; showAchTip(); });
    achPanel.addEventListener('pointerout', (e) => { const t = e.target.closest('[data-ach]'); if (t && !t.contains(e.relatedTarget) && e.pointerType !== 'touch') hideAchTip(); });
    achPanel.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') return; const t = e.target.closest('[data-ach]'); if (!t) { hideAchTip(); return; } if (achTipId === t.dataset.ach) hideAchTip(); else { achTipId = t.dataset.ach; showAchTip(); } });
    buildItems();
    buildShopUI();
    buildSkills();
    buildOptions();
    bindUI();
    syncBuyMode();
    setTab('treinos');
    resize();
    spawnMonster();
    refreshShop();
    renderAC();
    checkAchievements();

    // progresso offline
    const away = (Date.now() - (S.lastSave || Date.now())) / 1000;
    if (S.seenIntro && away > 60) {
      const secs = Math.min(away, offlineCap());
      const r = bulkGains(secs);
      if (r.gold > 0) {
        modal(T('Bem-vindo de volta!'), T('<p>Você ficou fora por <b>{t}</b>{cap}.</p><p>Enquanto isso, os escudos espectrais de Flistaile derrotaram <b>{k}</b> criaturas e coletaram <span class="hl-gold">{g} de ouro</span>.</p>', { t: fmtTime(away), cap: away > offlineCap() ? T(' (máximo de {h}h contado)', { h: offlineCap() / 3600 }) : '', k: fmt(r.kills), g: fmt(r.gold) }), [{ label: T('Continuar'), cls: 'primary' }]);
      }
    }
    if (!S.seenIntro) {
      modal('Flistaile', T('<p>Nas terras de Égide vive <b>Flistaile</b>, o guardião que não empunha espada: ele carrega <b>dois escudos</b>, um em cada braço, e com eles esmaga qualquer criatura.</p><p>Clique na arena para golpear, colete ouro, treine, forje seus escudos e avance pelas zonas até o Abismo Eterno.</p>'), [
        { label: T('Começar a aventura'), cls: 'primary', onClick: () => { S.seenIntro = true; save(); Sfx.init(); } },
      ]);
    }

    setInterval(tick, 100);
    setInterval(() => {
      refreshShop();
      if (acDirty && !drag) renderAC();
      else if (!drag) { const b = $('acBuy'); b.disabled = S.gems < acNextCost(); }
      if (activeTab === 'stats') renderStats();
      if (activeTab === 'conquistas') renderAch();
      refreshGemShop();
    }, 250);
    setInterval(save, 10000);
    requestAnimationFrame(frame);
  }

  if (window.FL_SIM) {
    // Ganchos para o simulador de balanceamento (tools/sim.html)
    window.FL = {
      BAL, TRAININGS, ATTRS, RELICS, SKILLS, ACH, AC_COSTS, FREE_GEM_CAP, AC_BASE_RATE, PRESTIGE_ZONE, KILLS_PER_ZONE,
      defaultState, get S() { return S; }, set S(v) { S = v; }, setClock(f) { clock = f; },
      monsterHP, baseGold, isBoss, baseDps, baseClick, critChance, critMult, goldMult, shieldCost, soulsFor, costBulk,
      maxAffordable, throwCost, THROW, SOUL_PER, bossTime, killsPerZone, itemUnlocked, applyHeadStart, acCost, acRate, achMult, cdMult, lvl, rl, trainPower, milestone, shieldMult, globalMult, harmony, chestChance,
    };
  } else start();
})();
