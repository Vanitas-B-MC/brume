/*
 * Dessin de la scène : niveau, portes, décor, objets, créatures, lumières.
 */
window.B = window.B || {};
(function (B, PS) {
  'use strict';
  let R, T, level, box, cyl, cone;

  B.initRender = (canvas) => {
    R = new PS.Renderer(canvas);
    T = PS.makeTextures(R);
    level = B.buildMeshes(R);
    box = R.mesh(PS.boxData());
    cyl = R.mesh(PS.cylData(7));
    cone = R.mesh(PS.cylData(5, 0, 0.5));
  };

  const flick = (t, seed, amount = 0.25) => 1 - amount * (Math.sin(t * 13 + seed) * Math.sin(t * 7.3 + seed * 2) > 0.6 ? 1 : 0) - (Math.random() < 0.01 ? 0.6 : 0);

  // Dessine une pièce d'un objet tourné de ry autour de (x, z) ; ox, oz = décalage local
  function part(mesh, tex, x, z, ry, ox, oy, oz, o) {
    const c = Math.cos(ry), s = Math.sin(ry);
    R.draw(mesh, tex, { ...o, x: x + c * ox + s * oz, y: oy, z: z - s * ox + c * oz, ry: ry + (o.ry || 0) });
  }

  function drawProp(p, g) {
    switch (p.type) {
      case 'tree':
        R.draw(cyl, T.bark, { x: p.x, z: p.z, sx: 0.55 * p.s, sy: 4.2 * p.s, sz: 0.55 * p.s });
        for (let i = 0; i < 4; i++) {
          const a = i * 1.7 + p.x;
          R.draw(box, T.bark, { x: p.x + Math.cos(a) * 0.5, y: (2.2 + i * 0.5) * p.s, z: p.z + Math.sin(a) * 0.5, ry: -a, rz: 0.7, sx: 1.6 * p.s, sy: 0.12, sz: 0.12 });
        }
        break;
      case 'car':
        part(box, T.rust, p.x, p.z, p.ry, 0, 0.25, 0, { sx: 1.8, sy: 0.85, sz: 3.8 });
        part(box, T.rust, p.x, p.z, p.ry, 0, 1.1, 0.3, { sx: 1.6, sy: 0.7, sz: 2 });
        for (const [ox, oz] of [[-0.85, -1.2], [0.85, -1.2], [-0.85, 1.2], [0.85, 1.2]]) part(cyl, T.gate, p.x, p.z, p.ry, ox, 0, oz, { sx: 0.6, sy: 0.3, sz: 0.6 });
        break;
      case 'bench':
        part(box, T.wood, p.x, p.z, p.ry, 0, 0.45, 0, { sx: 1.8, sy: 0.1, sz: 0.5 });
        part(box, T.wood, p.x, p.z, p.ry, 0, 0.6, 0.25, { sx: 1.8, sy: 0.5, sz: 0.08 });
        part(box, T.metal, p.x, p.z, p.ry, -0.8, 0, 0, { sx: 0.08, sy: 0.45, sz: 0.5 });
        part(box, T.metal, p.x, p.z, p.ry, 0.8, 0, 0, { sx: 0.08, sy: 0.45, sz: 0.5 });
        break;
      case 'lamp':
        R.draw(cyl, T.metal, { x: p.x, z: p.z, sx: 0.15, sy: 3.3, sz: 0.15 });
        R.draw(box, T.lamp, { x: p.x, y: 3.2, z: p.z, sx: 0.45, sy: 0.25, sz: 0.45, emissive: 0.9 * flick(g.t, p.x), tint: [0.3, 0.3, 0.3] });
        break;
      default:
    }
  }

  function drawItem(it, g) {
    const y = 0.75 + Math.sin(g.t * 2 + it.x) * 0.06;
    const o = { x: it.x, y, z: it.z, ry: g.t * 1.2 + it.z, emissive: 0.35 };
    switch (it.type) {
      case 'note': R.draw(box, T.paper, { ...o, y: 0.72, ry: it.x, sx: 0.32, sy: 0.02, sz: 0.42, emissive: 0.45 }); break;
      case 'fuse': R.draw(cyl, T.fuse, { ...o, sx: 0.14, sy: 0.32, sz: 0.14 }); break;
      case 'gatekey': R.draw(box, T.key, { ...o, sx: 0.36, sy: 0.08, sz: 0.1 }); R.draw(cyl, T.key, { ...o, x: it.x + 0.2, sx: 0.16, sy: 0.08, sz: 0.16 }); break;
      case 'battery': R.draw(cyl, T.battery, { ...o, sx: 0.12, sy: 0.3, sz: 0.12 }); break;
      case 'drink': R.draw(box, T.drink, { ...o, sx: 0.14, sy: 0.32, sz: 0.14 }); break;
      default:
    }
    // petit socle lumineux pour repérer les objets dans le noir
    R.draw(box, T.lamp, { x: it.x, y: 0.01, z: it.z, sx: 0.5, sy: 0.01, sz: 0.5, emissive: 0.08 + Math.sin(g.t * 3) * 0.04, tint: [0.05, 0.05, 0.05] });
  }

  // Le Guetteur : silhouette noire au large chapeau, membres reliés au corps
  function drawMonster(m, g) {
    const f = m.face;
    // penché vers l'ouverture quand il guette depuis un coin
    let L = 0;
    if (m.lean && m.peek && m.peek.side) {
      const sideLocalX = m.peek.side.x * Math.cos(f) - m.peek.side.z * Math.sin(f);
      L = m.lean * (sideLocalX >= 0 ? 1 : -1);
    }
    const twitch = Math.sin(m.t * 19) * Math.sin(m.t * 2.3) > 0.8 ? 0.35 : 0;
    const walk = Math.sin(m.t * 6) * Math.min(1, m.speed / 1.5) * 0.45;
    const cl = Math.cos(L), sl = Math.sin(L);
    // P place une pièce dans le repère du monstre (rotation de penchée autour des pieds)
    const P = (mesh, tex, ox, oy, oz, o, flip) => {
      part(mesh, tex, m.x, m.z, f, ox * cl - oy * sl, ox * sl + oy * cl, oz, { ...o, rz: (o.rz || 0) + (flip ? -L : L) });
    };
    const S = T.shadow;
    // jambes (accrochées à la hanche, y = 1,0) et bras (accrochés aux épaules, y = 1,82) : pivot en haut
    P(box, S, -0.11, 1.0, 0, { sx: 0.16, sy: 1.02, sz: 0.16, rx: Math.PI + walk }, true);
    P(box, S, 0.11, 1.0, 0, { sx: 0.16, sy: 1.02, sz: 0.16, rx: Math.PI - walk }, true);
    P(box, S, 0, 0.95, 0, { sx: 0.52, sy: 0.92, sz: 0.26 });
    P(box, S, -0.33, 1.84, 0, { sx: 0.14, sy: 1.08, sz: 0.14, rx: Math.PI - walk * 0.6, rz: -0.04 }, true);
    P(box, S, 0.33, 1.84, 0, { sx: 0.14, sy: 1.08, sz: 0.14, rx: Math.PI + walk * 0.6, rz: 0.04 }, true);
    P(box, S, 0, 1.84, 0, { sx: 0.3, sy: 0.32, sz: 0.28, rz: twitch * 0.5 });
    // chapeau : calotte + très large bord qui remonte aux extrémités
    P(box, S, 0, 2.14, 0, { sx: 0.38, sy: 0.2, sz: 0.34 });
    P(box, S, 0, 2.1, 0, { sx: 1.25, sy: 0.07, sz: 0.5 });
    P(box, S, -0.72, 2.08, 0, { sx: 0.3, sy: 0.07, sz: 0.5, rz: -0.45 });
    P(box, S, 0.72, 2.08, 0, { sx: 0.3, sy: 0.07, sz: 0.5, rz: 0.45 });
    // yeux blancs, plus lumineux quand il observe
    const glow = m.state === 'peek' || m.state === 'creep' ? 1.4 : 0.9;
    P(box, T.eye, -0.082, 1.92, -0.15, { sx: 0.16, sy: 0.12, sz: 0.01, emissive: glow, tint: [0.2, 0.2, 0.2], rz: 0.14 });
    P(box, T.eye, 0.082, 1.92, -0.15, { sx: 0.16, sy: 0.12, sz: 0.01, emissive: glow, tint: [0.2, 0.2, 0.2], rz: -0.14 });
  }

  B.lights = (g) => {
    const L = [];
    const gl = B.props.find((p) => p.type === 'lamp');
    const sl = B.props.filter((p) => p.type === 'lamp')[1];
    L.push({ x: gl.x, y: 3, z: gl.z, r: 8, col: [0.75, 0.3, 0.22].map((v) => v * flick(g.t, 1)) });
    L.push({ x: sl.x, y: 3, z: sl.z, r: 6, col: [0.45, 0.45, 0.4].map((v) => v * flick(g.t, 2, 0.6)) });
    if (g.flags.power) {
      B.HALL_LAMPS.forEach((l, i) => L.push({ x: l.x, y: 2.7, z: l.z, r: 7.5, col: [0.85, 0.8, 0.55].map((v) => v * flick(g.t, 3 + i, 0.4)) }));
      const o = B.center(11, 16.5);
      L.push({ x: o.x, y: 2.7, z: o.z, r: 6, col: [0.6, 0.65, 0.5] });
    }
    return L;
  };

  B.render = (g) => {
    const p = g.player;
    const k = g.indoor;
    const mix = (a, b) => a.map((v, i) => v * k + b[i] * (1 - k));
    const battery = p.battery < 0.15 ? (Math.random() < 0.15 ? 0.2 : 1) : 1;
    R.begin({
      eye: [p.x, 1.6 + Math.sin(p.bob * 2) * (p.moving ? 0.045 : 0), p.z],
      yaw: p.yaw + (p.hurtFlash > 0 ? (Math.random() - 0.5) * 0.05 : 0),
      pitch: p.pitch,
      fov: 1.15,
      flash: p.flash ? battery * Math.min(1, 0.4 + p.battery * 1.2) : 0,
      ambient: mix([0.045, 0.045, 0.055], [0.11, 0.115, 0.13]),
      fog: mix([0.015, 0.015, 0.02], [0.17, 0.18, 0.2]),
      fogNear: k > 0.5 ? 4 : 1.5,
      fogFar: k > 0.5 ? 19 : 15,
      lights: B.lights(g),
    });
    for (const l of level) R.draw(l.mesh, T[l.tex], {});
    for (const d of B.doors) {
      const c = B.center(d.r, d.c);
      const tex = d.kind === 'G' ? T.gate : d.kind === 'L' ? T.metal : T.wood;
      const thick = d.kind === 'G' ? 0.2 : 0.12;
      R.draw(box, tex, { x: c.x, y: d.t * 2.85, z: c.z, sx: d.alongX ? 2 : thick, sy: 3, sz: d.alongX ? thick : 2 });
    }
    for (const pr of B.props) drawProp(pr, g);
    for (const l of B.HALL_LAMPS) R.draw(box, T.lamp, { x: l.x, y: 2.9, z: l.z, sx: 1.2, sy: 0.1, sz: 0.3, emissive: g.flags.power ? 1 : 0, tint: [0.25, 0.25, 0.25] });
    for (const it of g.items) drawItem(it, g);
    for (const m of g.monsters) drawMonster(m, g);
  };
})(window.B, window.PS);
