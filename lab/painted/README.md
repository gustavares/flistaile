# Lab: arena pintada (painted arena v2)

Teste visual, só aparência: nenhuma regra muda. Uma cópia do jogo com dois ganchos em `assets/game.js`:
o cenário vira a pintura (só as árvores balançam e as nuvens passam) e o herói vira o recorte pintado,
posado a cada quadro pelo mesmo estado que o herói desenhado usa (corrida, volta, escudadas, respiração).
Os monstros, o HUD e as outras zonas ainda são os originais.

Abrir: sirva a pasta (por exemplo `python3 -m http.server` aqui dentro) e abra `index.html`.
A arte vem de gravemind-forge (`assets/flistaile/warrior_m`, `scripts/flistaile/painted_*.js`,
`scripts/flistaile/paintlayers.py`). Remover esta pasta antes de qualquer PR.
