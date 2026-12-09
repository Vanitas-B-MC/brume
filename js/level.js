/*
 * Le niveau : une école abandonnée et sa cour, dans la brume.
 * Carte en tuiles de 2 × 2 m, murs de 3 m.
 *
 *  W mur d'enceinte   # mur extérieur de l'école   C cloison   F tableau électrique
 *  . sol intérieur    , sol extérieur   S départ   X sortie
 *  d porte en bois    L porte du bureau (électrique)   G portail
 */
window.B = window.B || {};
(function (B, PS) {
  'use strict';

  B.TILE = 2;
  B.H = 3;
  B.MAP = [
    'WWWWWWWWWWWXWWWWWWWWWWWWWW',
    'WWWWWWWWWWWGWWWWWWWWWWWWWW',
    'W,,,,,,,,,,,,,,,,,,,,,,,,W',
    'W,,,,,,,,,,,,,,,,,,,,,,,,W',
    'W,,,,,,,,,,,,,,,,,,,,,,,,W',
    'W,,#################,,,,,W',
    'W,,#.....C....C....#,,,,,W',
    'W,,#.....d....d....#,,,,,W',
    'W,,#.....C....C....#,,,,,W',
    'W,,#CCCCCC....FCCCC#,,,,,W',
    'W,,#.....C....C....#,,,,,W',
    'W,,#.....d....L....#,,,,,W',
    'W,,#.....C....C....#,,,,,W',
    'W,,#CCCCCC....CCCCC#,,,,,W',
    'W,,#.....C....C....#,,,,,W',
    'W,,#.....d....d....#,,,,,W',
    'W,,#.....C....C....#,,,,,W',
    'W,,#.....C....C....#,,,,,W',
    'W,,#CCCCCC....CCCCC#,,,,,W',
    'W,,########d########,,,,,W',
    'W,,,,,,,,,,,,,,,,,,,,,,,,W',
    'W,,,,,,,,,,,,,,,,,,,,,,,,W',
    'W,,,,,,,,,,,,S,,,,,,,,,,,W',
    'W,,,,,,,,,,,,,,,,,,,,,,,,W',
    'WWWWWWWWWWWWWWWWWWWWWWWWWW',
  ];
  B.ROWS = B.MAP.length;
  B.COLS = B.MAP[0].length;
  B.MAP.forEach((row, i) => { if (row.length !== B.COLS) throw new Error(`Ligne ${i} de la carte : ${row.length} caractères au lieu de ${B.COLS}`); });

  const SOLID = new Set(['W', '#', 'C', 'F']);
  const INDOOR = new Set(['.', 'd', 'L']);
  B.ch = (r, c) => (r < 0 || c < 0 || r >= B.ROWS || c >= B.COLS ? 'W' : B.MAP[r][c]);
  B.isSolid = (r, c) => SOLID.has(B.ch(r, c));
  B.isIndoor = (r, c) => INDOOR.has(B.ch(r, c));
  B.center = (r, c) => ({ x: c * B.TILE + B.TILE / 2, z: r * B.TILE + B.TILE / 2 });
  B.tileOf = (x, z) => ({ r: Math.floor(z / B.TILE), c: Math.floor(x / B.TILE) });

  // ---------- portes ----------
  B.doors = [];
  B.doorAt = new Map();
  B.MAP.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch !== 'd' && ch !== 'L' && ch !== 'G') return;
    const alongX = B.isSolid(r, c - 1) && B.isSolid(r, c + 1);
    const d = { r, c, kind: ch, open: false, t: 0, alongX };
    B.doors.push(d);
    B.doorAt.set(`${r},${c}`, d);
  }));

  // Une case bloque le passage si c'est un mur ou une porte pas assez ouverte
  B.blocked = (r, c) => {
    if (B.isSolid(r, c)) return true;
    const d = B.doorAt.get(`${r},${c}`);
    return !!d && d.t < 0.85;
  };

  // ---------- décor extérieur ----------
  const P = (r, c, type, extra) => ({ ...B.center(r, c), type, ...extra });
  B.props = [
    P(3, 4, 'tree', { s: 1.1, rad: 0.45 }), P(2, 8, 'tree', { s: 0.9, rad: 0.4 }), P(22, 4, 'tree', { s: 1.2, rad: 0.45 }),
    P(21, 20, 'tree', { s: 1, rad: 0.45 }), P(10, 22, 'tree', { s: 1.15, rad: 0.45 }), P(15, 23, 'tree', { s: 0.95, rad: 0.4 }),
    P(3, 21, 'tree', { s: 1.05, rad: 0.45 }), P(17, 1, 'tree', { s: 1, rad: 0.4 }),
    P(21, 7, 'car', { ry: 0.4, rad: 1.5 }), P(22, 17, 'bench', { ry: 0, rad: 0.9 }), P(7, 23, 'bench', { ry: Math.PI / 2, rad: 0.9 }),
    P(2, 13, 'lamp', { rad: 0.2 }), P(21, 14, 'lamp', { rad: 0.2 }),
  ];
  // décalage pour ne pas être au centre exact des cases
  B.props.forEach((p, i) => { p.x += Math.sin(i * 7.3) * 0.4; p.z += Math.cos(i * 3.1) * 0.4; });

  // ---------- géométrie statique (un maillage par texture) ----------
  B.buildMeshes = (R) => {
    const groups = {};
    const g = (name) => (groups[name] = groups[name] || []);
    const T = B.TILE, H = B.H;
    for (let r = 0; r < B.ROWS; r++) {
      for (let c = 0; c < B.COLS; c++) {
        const ch = B.ch(r, c);
        const x0 = c * T, x1 = x0 + T, z0 = r * T, z1 = z0 + T;
        if (!SOLID.has(ch)) {
          const indoor = INDOOR.has(ch);
          PS.quad(g(indoor ? 'tiles' : 'dirt'), [x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], [0, 1, 0], [0, 0, 1, 1]);
          if (indoor) PS.quad(g('ceiling'), [x0, H, z0], [x1, H, z0], [x1, H, z1], [x0, H, z1], [0, -1, 0], [0, 0, 1, 1]);
          continue;
        }
        const tex = (nr, nc) => {
          if (ch === 'W') return 'stone';
          if (ch === 'F') return 'fusebox';
          if (ch === 'C') return 'plaster';
          return INDOOR.has(B.ch(nr, nc)) ? 'plaster' : 'brick';
        };
        const uv = [0, 0, 1, 1.5];
        if (!B.isSolid(r + 1, c) && r + 1 < B.ROWS) PS.quad(g(tex(r + 1, c)), [x0, 0, z1], [x1, 0, z1], [x1, H, z1], [x0, H, z1], [0, 0, 1], uv);
        if (!B.isSolid(r - 1, c) && r > 0) PS.quad(g(tex(r - 1, c)), [x1, 0, z0], [x0, 0, z0], [x0, H, z0], [x1, H, z0], [0, 0, -1], uv);
        if (!B.isSolid(r, c + 1) && c + 1 < B.COLS) PS.quad(g(tex(r, c + 1)), [x1, 0, z1], [x1, 0, z0], [x1, H, z0], [x1, H, z1], [1, 0, 0], uv);
        if (!B.isSolid(r, c - 1) && c > 0) PS.quad(g(tex(r, c - 1)), [x0, 0, z0], [x0, 0, z1], [x0, H, z1], [x0, H, z0], [-1, 0, 0], uv);
      }
    }
    return Object.entries(groups).map(([tex, data]) => ({ tex, mesh: R.mesh(new Float32Array(data)) }));
  };

  // ---------- collisions : cercle contre cases bloquées et décor ----------
  B.collide = (o, rad) => {
    const { r, c } = B.tileOf(o.x, o.z);
    for (let rr = r - 1; rr <= r + 1; rr++) {
      for (let cc = c - 1; cc <= c + 1; cc++) {
        if (!B.blocked(rr, cc)) continue;
        const x0 = cc * B.TILE, z0 = rr * B.TILE;
        const px = Math.max(x0, Math.min(o.x, x0 + B.TILE)), pz = Math.max(z0, Math.min(o.z, z0 + B.TILE));
        const dx = o.x - px, dz = o.z - pz, d = Math.hypot(dx, dz);
        if (d < rad) {
          if (d > 1e-6) { o.x = px + (dx / d) * rad; o.z = pz + (dz / d) * rad; } else { o.z = z0 - rad; }
        }
      }
    }
    for (const p of B.props) {
      const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz), m = p.rad + rad;
      if (d < m && d > 0) { o.x = p.x + (dx / d) * m; o.z = p.z + (dz / d) * m; }
    }
  };

  // ---------- ligne de vue (les murs et portes fermées bloquent) ----------
  B.lineOfSight = (ax, az, bx, bz) => {
    const d = Math.hypot(bx - ax, bz - az);
    const steps = Math.ceil(d / 0.3);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const { r, c } = B.tileOf(ax + (bx - ax) * t, az + (bz - az) * t);
      if (B.blocked(r, c)) return false;
    }
    return true;
  };

  // ---------- chemin le plus court (parcours en largeur sur la grille) ----------
  B.path = (from, to) => {
    if (from.r === to.r && from.c === to.c) return [];
    const key = (r, c) => r * B.COLS + c;
    const prev = new Map([[key(from.r, from.c), -1]]);
    const q = [from];
    while (q.length) {
      const cur = q.shift();
      if (cur.r === to.r && cur.c === to.c) {
        const out = [];
        let k = key(cur.r, cur.c);
        while (prev.get(k) !== -1) { out.unshift({ r: Math.floor(k / B.COLS), c: k % B.COLS }); k = prev.get(k); }
        return out;
      }
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const r = cur.r + dr, c = cur.c + dc, k = key(r, c);
        if (prev.has(k) || B.blocked(r, c)) continue;
        prev.set(k, key(cur.r, cur.c));
        q.push({ r, c });
      }
    }
    return null;
  };

  B.randomOpenTileNear = (r0, c0, radius) => {
    for (let i = 0; i < 30; i++) {
      const r = r0 + Math.round((Math.random() - 0.5) * 2 * radius), c = c0 + Math.round((Math.random() - 0.5) * 2 * radius);
      const ch = B.ch(r, c);
      if (!B.blocked(r, c) && ch !== 'X' && ch !== 'G') return { r, c };
    }
    return { r: r0, c: c0 };
  };
})(window.B, window.PS);
