// Lab only: load the painted arena, hero and goblin, then hand them to game.js through window.__painted.
(function () {
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const base = 'assets/painted/';
  Promise.all([load(base + 'plate.jpg'), load(base + 'skybg.jpg'), load(base + 'layers.png'),
    load(base + 'hero_parts.webp'), fetch(base + 'hero_parts.json').then((r) => r.json()),
    load(base + 'goblin_parts.webp'), load(base + 'goblin_skin.webp'), fetch(base + 'goblin_parts.json').then((r) => r.json())])
    .then(([plate, skybg, layers, parts, meta, gob, gskin, gmeta]) => {
      window.__painted = { bg: PaintedBg({ plate, skybg, layers }, document.getElementById('cv')), hero: PaintedHero(parts, meta),
        goblin: PaintedGoblin(gob, gskin, gmeta) };
    })
    .catch((e) => console.error('painted lab failed to load', e));
})();
