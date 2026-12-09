/*
 * Textures pixel art générées par le code (aucune image à charger).
 * Chaque texture est dessinée pixel par pixel sur un petit canvas (32×32 ou 64×64).
 */
window.PS = window.PS || {};
(function (PS) {
  'use strict';

  function rng(seed) {
    let s = seed;
    return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  }

  function canvas(size, draw, seed) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const c = cv.getContext('2d');
    const r = rng(seed);
    const px = (x, y, col) => { c.fillStyle = col; c.fillRect(x, y, 1, 1); };
    const rgb = (rr, gg, bb) => `rgb(${rr | 0},${gg | 0},${bb | 0})`;
    // couleur de base légèrement bruitée
    // bruit surtout en luminosité (même décalage sur R, V, B) pour éviter les pixels arc-en-ciel
    const noise = (base, amt) => { const k = (r() - 0.5) * amt; return base.map((v) => Math.max(0, Math.min(255, v + k + (r() - 0.5) * amt * 0.15))); };
    draw({ c, r, px, rgb, noise, size });
    return cv;
  }

  const fill = (t, base, amt) => { for (let y = 0; y < t.size; y++) for (let x = 0; x < t.size; x++) t.px(x, y, t.rgb(...t.noise(base, amt))); };
  const stains = (t, n, col, max = 5) => {
    for (let i = 0; i < n; i++) {
      const cx = t.r() * t.size, cy = t.r() * t.size, rad = 1 + t.r() * max;
      for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) {
        if (x * x + y * y < rad * rad && t.r() < 0.7) t.px((((cx + x) | 0) + t.size) % t.size, (((cy + y) | 0) + t.size) % t.size, col);
      }
    }
  };

  PS.makeTextures = (R) => {
    const T = {};
    const add = (name, size, seed, draw) => { T[name] = R.texture(canvas(size, draw, seed)); };

    add('brick', 32, 3, (t) => {
      fill(t, [70, 68, 64], 10); // mortier
      for (let row = 0; row < 8; row++) {
        const off = row % 2 ? 4 : 0;
        for (let b = -1; b < 4; b++) {
          const base = t.noise([118, 52, 40], 30);
          for (let y = row * 4; y < row * 4 + 3; y++) for (let x = b * 8 + off; x < b * 8 + off + 7; x++) {
            if (x >= 0 && x < 32) t.px(x, y, t.rgb(...t.noise(base, 18)));
          }
        }
      }
      stains(t, 4, 'rgba(20,25,15,0.55)', 4);
    });

    add('plaster', 32, 5, (t) => {
      fill(t, [150, 142, 120], 14);
      for (let y = 20; y < 32; y++) for (let x = 0; x < 32; x++) t.px(x, y, t.rgb(...t.noise([64, 92, 76], 12))); // soubassement vert
      for (let x = 0; x < 32; x++) t.px(x, 20, 'rgb(40,52,44)');
      stains(t, 6, 'rgba(70,55,35,0.5)', 4);
      stains(t, 2, 'rgba(90,15,12,0.6)', 2);
    });

    add('tiles', 32, 7, (t) => {
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        const dark = ((x >> 3) + (y >> 3)) % 2;
        t.px(x, y, t.rgb(...t.noise(dark ? [62, 66, 66] : [160, 158, 146], 14)));
        if (x % 8 === 0 || y % 8 === 0) t.px(x, y, 'rgb(40,40,38)');
      }
      stains(t, 5, 'rgba(50,40,25,0.5)', 4);
    });

    add('ceiling', 32, 9, (t) => {
      fill(t, [128, 124, 112], 12);
      for (let i = 0; i < 32; i++) { t.px(i, 0, 'rgb(70,68,62)'); t.px(0, i, 'rgb(70,68,62)'); t.px(i, 16, 'rgb(90,88,80)'); }
      stains(t, 4, 'rgba(80,60,30,0.6)', 5);
    });

    add('dirt', 32, 11, (t) => {
      fill(t, [62, 58, 44], 26);
      for (let i = 0; i < 60; i++) t.px((t.r() * 32) | 0, (t.r() * 32) | 0, t.rgb(...t.noise([58, 72, 40], 30)));
      for (let i = 0; i < 18; i++) t.px((t.r() * 32) | 0, (t.r() * 32) | 0, 'rgb(96,92,80)');
    });

    add('stone', 32, 13, (t) => {
      fill(t, [84, 86, 84], 20);
      for (let row = 0; row < 4; row++) for (let x = 0; x < 32; x++) t.px(x, row * 8, 'rgb(40,42,40)');
      for (let row = 0; row < 4; row++) for (let k = 0; k < 3; k++) { const x = ((k * 11 + row * 5) % 32); for (let y = row * 8; y < row * 8 + 8; y++) t.px(x, y, 'rgb(44,46,44)'); }
      stains(t, 5, 'rgba(40,60,30,0.5)', 4);
    });

    add('wood', 32, 17, (t) => {
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        const plank = (x >> 3);
        const base = [[96, 64, 40], [88, 58, 36], [102, 70, 44], [84, 56, 34]][plank];
        t.px(x, y, t.rgb(...t.noise(base, 16)));
        if (x % 8 === 0) t.px(x, y, 'rgb(40,26,16)');
      }
      for (let i = 0; i < 30; i++) t.px((t.r() * 32) | 0, (t.r() * 32) | 0, 'rgb(60,40,24)');
      for (let y = 14; y < 18; y++) for (let x = 25; x < 29; x++) t.px(x, y, 'rgb(170,150,90)'); // poignée
    });

    add('metal', 32, 19, (t) => {
      fill(t, [86, 92, 96], 12);
      for (let i = 0; i < 32; i++) { t.px(i, 4, 'rgb(50,54,58)'); t.px(i, 27, 'rgb(50,54,58)'); }
      stains(t, 7, 'rgba(120,60,20,0.6)', 3);
      for (let y = 12; y < 20; y++) for (let x = 22; x < 28; x++) t.px(x, y, (x + y) % 2 ? 'rgb(150,30,20)' : 'rgb(110,20,15)');
    });

    add('gate', 32, 23, (t) => {
      fill(t, [18, 20, 22], 6);
      for (let x = 0; x < 32; x += 4) for (let y = 0; y < 32; y++) t.px(x, y, t.rgb(...t.noise([70, 60, 52], 20)));
      for (let x = 0; x < 32; x++) { t.px(x, 2, 'rgb(80,64,52)'); t.px(x, 29, 'rgb(80,64,52)'); }
      for (let y = 14; y < 18; y++) for (let x = 14; x < 18; x++) t.px(x, y, 'rgb(96,86,60)'); // cadenas
    });

    add('fusebox', 32, 29, (t) => {
      fill(t, [150, 142, 120], 14);
      for (let y = 6; y < 26; y++) for (let x = 8; x < 24; x++) t.px(x, y, t.rgb(...t.noise([96, 100, 92], 10)));
      for (let y = 6; y < 26; y++) { t.px(8, y, 'rgb(40,40,40)'); t.px(23, y, 'rgb(40,40,40)'); }
      for (let x = 8; x < 24; x++) { t.px(x, 6, 'rgb(40,40,40)'); t.px(x, 25, 'rgb(40,40,40)'); }
      for (let y = 10; y < 14; y++) for (let x = 12; x < 20; x++) t.px(x, y, 'rgb(230,190,20)');
      t.px(15, 11, 'rgb(20,20,20)'); t.px(16, 11, 'rgb(20,20,20)'); t.px(15, 12, 'rgb(20,20,20)');
      for (let i = 0; i < 3; i++) for (let y = 17; y < 22; y++) t.px(12 + i * 3, y, 'rgb(30,30,30)');
    });

    add('bark', 32, 31, (t) => {
      fill(t, [52, 44, 36], 18);
      for (let x = 0; x < 32; x += 3) for (let y = 0; y < 32; y++) if (t.r() < 0.7) t.px(x, y, 'rgb(30,26,22)');
    });

    add('skin', 32, 37, (t) => {
      fill(t, [96, 86, 80], 26);
      stains(t, 8, 'rgba(70,12,10,0.7)', 3);
      stains(t, 6, 'rgba(40,40,38,0.6)', 4);
    });

    // silhouette du Guetteur : presque noire, très légèrement granuleuse
    add('shadow', 16, 83, (t) => { fill(t, [7, 7, 9], 6); });
    // Œil du Guetteur (32×32, fond transparent) : amande cerclée de blanc, centre noir, léger halo
    add('eye', 32, 89, (t) => {
      // forme en amande pointue sur les côtés : |v| < (1 - |u|^1,7)^0,75
      const inside = (u, v, k) => { const au = Math.abs(u / k); return au < 1 && Math.abs(v / k) < Math.pow(1 - Math.pow(au, 1.7), 0.75); };
      for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
          const u = (x - 15.5) / 13, v = (y - 15.5) / 10;
          if (inside(u, v, 0.66)) {
            const pupil = Math.abs(x - 15.5) < 1.6 && Math.abs(y - 15.5) < 1.6;
            t.px(x, y, pupil ? 'rgb(70,70,72)' : t.rgb(...t.noise([10, 10, 12], 10)));
          } else if (inside(u, v, 1)) {
            t.px(x, y, t.rgb(...t.noise([246, 246, 240], 14))); // anneau blanc
          } else if (inside(u, v, 1.17)) {
            if (t.r() < 0.75) t.px(x, y, t.rgb(...t.noise([92, 92, 96], 30))); // halo granuleux
          }
        }
      }
    });

    add('cloth', 32, 41, (t) => {
      fill(t, [44, 42, 46], 14);
      stains(t, 5, 'rgba(80,14,12,0.6)', 4);
    });

    add('paper', 32, 43, (t) => {
      fill(t, [214, 206, 180], 10);
      for (let y = 6; y < 28; y += 3) for (let x = 5; x < 27; x++) if (t.r() < 0.75) t.px(x, y, 'rgb(60,58,70)');
    });

    add('key', 16, 47, (t) => { fill(t, [212, 170, 60], 40); });
    add('fuse', 16, 53, (t) => { fill(t, [200, 60, 40], 30); for (let y = 0; y < 16; y++) { t.px(0, y, 'rgb(220,220,220)'); t.px(15, y, 'rgb(220,220,220)'); } });
    add('battery', 16, 59, (t) => { fill(t, [40, 140, 70], 20); for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) t.px(x, y, 'rgb(200,200,190)'); });
    add('drink', 16, 61, (t) => { fill(t, [180, 30, 40], 20); for (let x = 0; x < 16; x++) for (let y = 6; y < 10; y++) t.px(x, y, 'rgb(240,230,220)'); });
    add('rust', 32, 67, (t) => { fill(t, [92, 58, 40], 30); stains(t, 8, 'rgba(50,30,20,0.7)', 4); });
    add('lamp', 16, 71, (t) => { fill(t, [255, 236, 190], 10); });

    return T;
  };
})(window.PS);
