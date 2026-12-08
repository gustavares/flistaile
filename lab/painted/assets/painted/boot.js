// Lab only: load the painted arena and hero, then hand them to game.js through window.__painted.
(function () {
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const base = 'assets/painted/';
  Promise.all([load(base + 'plate.jpg'), load(base + 'skybg.jpg'), load(base + 'layers.png'),
    load(base + 'hero_parts.webp'), fetch(base + 'hero_parts.json').then((r) => r.json())])
    .then(([plate, skybg, layers, parts, meta]) => {
      window.__painted = { bg: PaintedBg({ plate, skybg, layers }, document.getElementById('cv')), hero: PaintedHero(parts, meta) };
    })
    .catch((e) => console.error('painted lab failed to load', e));
})();
