// Pixel-art battle backdrops: one little scene per Battlefield, painted on a 240×120 canvas
// and shown scaled up with crisp pixels behind the battle stage. Seeded, so a scene never changes.

const W = 240;
const H = 120;
const HORIZON = 54;
const cache = new Map();

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function mix(a, b, t) {
  const [x, y] = [hex(a), hex(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

function painter(ctx, seed) {
  const r = rng(seed);
  const P = {
    r,
    rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); },
    px(x, y, c) { P.rect(x, y, 1, 1, c); },
    ellipse(cx, cy, rx, ry, c) {
      ctx.fillStyle = c;
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
        const dy = (y + 0.5 - cy) / ry;
        if (Math.abs(dy) > 1) continue;
        const half = rx * Math.sqrt(1 - dy * dy);
        ctx.fillRect(Math.round(cx - half), y, Math.round(half * 2), 1);
      }
    },
    circle(cx, cy, rad, c) { P.ellipse(cx, cy, rad, rad, c); },
    tri(x0, y0, x1, x2, yb, c) { // apex (x0,y0), base from x1 to x2 at yb
      ctx.fillStyle = c;
      for (let y = Math.floor(Math.min(y0, yb)); y <= Math.max(y0, yb); y++) {
        const t = (y - y0) / (yb - y0 || 1);
        const a = x0 + (x1 - x0) * t; const b = x0 + (x2 - x0) * t;
        ctx.fillRect(Math.round(a), y, Math.max(1, Math.round(b - a)), 1);
      }
    },
    // Stepped gradient with a dithered row at each seam: the classic pixel-art sky.
    bands(y0, y1, top, bottom, steps = 7) {
      const h = (y1 - y0) / steps;
      for (let k = 0; k < steps; k++) {
        const c = mix(top, bottom, k / (steps - 1));
        const ya = y0 + Math.round(k * h); const yb = y0 + Math.round((k + 1) * h);
        P.rect(0, ya, W, yb - ya, c);
        if (k > 0) { const prev = mix(top, bottom, (k - 1) / (steps - 1)); for (let x = (k % 2); x < W; x += 2) P.px(x, ya, prev); }
      }
    },
    hills(base, amp, freq, phase, c, bottom = HORIZON + 1) {
      for (let x = 0; x < W; x++) {
        const y = Math.round(base - amp * (0.6 * Math.sin(x * freq + phase) + 0.4 * Math.sin(x * freq * 2.3 + phase * 1.7)));
        P.rect(x, y, 1, bottom - y, c);
      }
    },
    cloud(x, y, s, c = '#ffffff', shade = '#e4eefa') {
      P.ellipse(x, y + s * 0.5, s * 2.2, s * 0.7, shade);
      P.circle(x - s, y, s * 0.8, c); P.circle(x + s * 0.2, y - s * 0.5, s, c); P.circle(x + s * 1.3, y, s * 0.7, c);
      P.ellipse(x, y + s * 0.2, s * 2.1, s * 0.55, c);
    },
    tree(x, gy, s, leaf, dark, trunk = '#8b5e3c') {
      P.rect(x - 1, gy - s * 1.2, 3, s * 1.2, trunk);
      P.circle(x, gy - s * 1.8, s, dark);
      P.circle(x - s * 0.5, gy - s * 1.6, s * 0.7, leaf); P.circle(x + s * 0.3, gy - s * 2.1, s * 0.7, leaf);
      P.circle(x - s * 0.3, gy - s * 2.2, s * 0.35, mix(leaf, '#ffffff', 0.3));
    },
    pine(x, gy, h, c, snow) {
      P.rect(x, gy - 3, 2, 3, '#6b4a3a');
      for (let k = 0; k < 3; k++) {
        const top = gy - h + k * h * 0.25; const w = h * (0.25 + k * 0.12);
        P.tri(x + 1, top, x + 1 - w, x + 1 + w, top + h * 0.4, c);
        if (snow) P.tri(x + 1, top, x + 1 - w * 0.4, x + 1 + w * 0.4, top + h * 0.15, snow);
      }
    },
    // Ground with perspective stripes that widen toward the viewer.
    ground(base, light, dark) {
      P.rect(0, HORIZON, W, H - HORIZON, base);
      let y = HORIZON + 2; let gap = 2; let k = 0;
      while (y < H) { P.rect(0, y, W, 1, k % 2 ? dark : light); y += gap; gap += 1.6; k++; }
    },
    scatter(n, y0, y1, fn) { for (let i = 0; i < n; i++) fn(Math.floor(r() * W), Math.floor(y0 + r() * (y1 - y0))); },
    tuft(x, y, c) { P.px(x, y, c); P.px(x - 1, y - 1, c); P.px(x + 1, y - 1, c); P.px(x, y - 2, c); },
    flower(x, y, c) { P.px(x, y - 1, c); P.px(x - 1, y, c); P.px(x + 1, y, c); P.px(x, y + 1, c); P.px(x, y, '#fff6a8'); },
    sparkle(x, y, c) { P.px(x, y, c); P.px(x - 1, y, c); P.px(x + 1, y, c); P.px(x, y - 1, c); P.px(x, y + 1, c); },
  };
  return P;
}

const GRASS = (P, base = '#9ee07a', light = '#b4ec92', dark = '#8acf68', tuftC = '#6fb455') => {
  P.ground(base, light, dark);
  P.scatter(70, HORIZON + 4, H - 2, (x, y) => P.tuft(x, y, tuftC));
  P.scatter(26, HORIZON + 4, H - 2, (x, y) => P.flower(x, y, ['#ff8fb8', '#ffffff', '#ffd84a', '#c9a6ff'][Math.floor(P.r() * 4)]));
};

const SCENES = {
  sunny(P) {
    P.bands(0, HORIZON, '#6cc4ff', '#e2f6ff');
    P.circle(206, 18, 13, '#fff3b0'); P.circle(206, 18, 9, '#ffd84a');
    P.cloud(40, 16, 6); P.cloud(130, 10, 5); P.cloud(176, 30, 4);
    P.hills(HORIZON - 10, 6, 0.035, 1, '#a9e0a0');
    P.hills(HORIZON - 3, 4, 0.06, 3, '#86cf7e');
    for (const [x, s] of [[12, 7], [30, 5], [214, 6], [232, 8]]) P.tree(x, HORIZON + 2, s, '#6cc46a', '#4f9f56');
    GRASS(P);
  },
  hush(P) {
    P.rect(0, 0, W, HORIZON, '#f3e4cc');
    const shelf = (x0, x1) => {
      P.rect(x0, 6, x1 - x0, HORIZON - 4, '#8b5a3c');
      for (let row = 0; row < 4; row++) {
        const y = 9 + row * 11;
        P.rect(x0 + 2, y, x1 - x0 - 4, 9, '#5e3a26');
        let x = x0 + 3;
        while (x < x1 - 4) {
          const w = 2 + Math.floor(P.r() * 3); const h = 5 + Math.floor(P.r() * 4);
          P.rect(x, y + 9 - h, w, h, ['#e07a8a', '#6cc4ff', '#ffd36e', '#8ed08a', '#b99cff', '#ff9a6a'][Math.floor(P.r() * 6)]);
          x += w + (P.r() < 0.15 ? 2 : 0);
        }
      }
    };
    shelf(0, 82); shelf(158, W);
    // Round window in the middle with a starry night sky
    P.circle(120, 26, 20, '#8b5a3c'); P.circle(120, 26, 17, '#3c3a7a');
    P.scatter(14, 10, 42, (x, y) => { if ((x - 120) ** 2 + (y - 26) ** 2 < 15 ** 2) P.px(x, y, '#fff6c8'); });
    P.circle(128, 18, 4, '#fff6c8');
    P.rect(119, 9, 2, 34, '#8b5a3c'); P.rect(103, 25, 34, 2, '#8b5a3c');
    // Wooden floor and a round rug
    P.ground('#c99a6a', '#d6aa7c', '#b58658');
    for (let x = 0; x < W; x += 16) P.rect(x + ((x / 16) % 2) * 6, HORIZON, 1, H - HORIZON, '#b07e52');
    P.ellipse(120, 92, 70, 18, '#d96a86'); P.ellipse(120, 92, 62, 14, '#f29ab0'); P.ellipse(120, 92, 40, 8, '#d96a86');
  },
  hailstorm(P) {
    P.bands(0, HORIZON, '#9fb6d0', '#e8f0f8');
    for (const [x, h, w] of [[40, 34, 40], [100, 42, 50], [170, 30, 44], [225, 38, 40]]) {
      P.tri(x, HORIZON - h, x - w, x + w, HORIZON, '#a9bcd6');
      P.tri(x, HORIZON - h, x, x + w, HORIZON, '#98adca');
      P.tri(x, HORIZON - h, x - w * 0.35, x + w * 0.35, HORIZON - h * 0.6, '#ffffff');
    }
    for (const x of [10, 26, 44, 196, 214, 230]) P.pine(x, HORIZON + 3, 16 + (x % 7), '#4f7a6a', '#ffffff');
    P.ground('#f4f8fc', '#ffffff', '#e1eaf4');
    P.scatter(90, 0, H, (x, y) => P.px(x, y, P.r() < 0.5 ? '#ffffff' : '#d6e6f8'));
    P.scatter(14, 2, HORIZON, (x, y) => P.sparkle(x, y, '#ffffff'));
  },
  cave(P) {
    P.bands(0, HORIZON, '#3a2d4a', '#6a5682', 6);
    P.scatter(40, 4, HORIZON, (x, y) => P.rect(x, y, 3, 2, '#54436a'));
    for (let x = 0; x < W; x += 9 + Math.floor(P.r() * 8)) P.tri(x + 4, 14 + P.r() * 16, x, x + 8, 0, '#2e2340');
    const crystal = (x, y, c) => {
      P.circle(x, y - 4, 9, `${c}33`);
      P.tri(x, y - 12, x - 3, x + 3, y, c); P.tri(x - 4, y - 7, x - 6, x - 2, y, mix(c, '#ffffff', 0.3)); P.tri(x + 4, y - 8, x + 2, x + 6, y, mix(c, '#000000', 0.15));
      P.px(x - 1, y - 9, '#ffffff');
    };
    crystal(22, HORIZON, '#7ae4ff'); crystal(62, HORIZON - 2, '#ff8fd0'); crystal(176, HORIZON - 1, '#c9a6ff'); crystal(218, HORIZON, '#7ae4ff');
    P.ground('#6b5a7a', '#776688', '#5e4e6e');
    P.scatter(18, HORIZON + 6, H - 4, (x, y) => { P.ellipse(x, y, 4, 2, '#5a4a68'); P.ellipse(x - 1, y - 1, 2, 1, '#8a7a9a'); });
    for (const [x, y, c] of [[40, 104, '#ff8fd0'], [204, 98, '#7ae4ff'], [120, 116, '#ffd84a']]) { // glowing mushrooms
      P.rect(x, y - 3, 2, 3, '#f4e8ff'); P.ellipse(x + 1, y - 4, 4, 2, c); P.px(x, y - 5, '#ffffff');
    }
  },
  treehouse(P) {
    P.bands(0, HORIZON, '#a8e6c8', '#effbe8');
    // Big trunks on both sides and leafy canopy across the top
    for (const x of [0, 216]) { P.rect(x, 0, 24, HORIZON + 6, '#8b5e34'); for (let y = 4; y < HORIZON; y += 7) P.rect(x + 4 + (y % 3) * 4, y, 6, 1, '#6e4626'); }
    for (let x = -6; x < W + 10; x += 14) { P.circle(x, 4, 12, '#4f9f56'); P.circle(x + 6, 2, 8, '#6cc46a'); }
    // String of lanterns
    for (let x = 30; x < 214; x++) P.px(x, 16 + Math.round(6 * Math.sin((x - 30) / 184 * Math.PI)), '#6e4626');
    for (let k = 0; k < 7; k++) { const x = 44 + k * 26; const y = 18 + Math.round(6 * Math.sin((x - 30) / 184 * Math.PI)); P.circle(x, y + 3, 5, '#ffe08a55'); P.rect(x - 2, y + 1, 5, 5, '#ffd84a'); P.rect(x - 1, y + 2, 3, 3, '#fff6c8'); }
    // Railing at the back of the platform
    P.rect(0, HORIZON - 9, W, 2, '#a06e3e');
    for (let x = 30; x < 216; x += 18) P.rect(x, HORIZON - 9, 2, 10, '#8b5e34');
    P.ground('#c08a54', '#cf9a62', '#ae7a46');
    for (let x = 0; x < W; x += 20) P.rect(x, HORIZON, 1, H - HORIZON, '#9a6a3a');
  },
  festival(P) {
    P.bands(0, HORIZON, '#1e1846', '#5a3f8e');
    P.scatter(40, 0, HORIZON - 16, (x, y) => P.px(x, y, P.r() < 0.3 ? '#fff6c8' : '#bfb0ff'));
    P.circle(200, 14, 8, '#fff6c8'); P.circle(203, 12, 7, '#3a2c70');
    // Village rooftops with lit windows
    for (const [x, w, h] of [[0, 40, 18], [36, 34, 24], [76, 30, 16], [150, 36, 22], [190, 50, 18]]) {
      P.rect(x, HORIZON - h, w, h + 1, '#2a2050');
      P.tri(x + w / 2, HORIZON - h - 8, x - 3, x + w + 3, HORIZON - h, '#3b2e68');
      for (let k = 0; k < 2; k++) P.rect(x + 6 + k * (w - 16), HORIZON - h + 5, 4, 4, '#ffcc66');
    }
    // Torii-style gate in the middle, painted red
    P.rect(100, HORIZON - 30, 4, 31, '#e0404e'); P.rect(136, HORIZON - 30, 4, 31, '#e0404e');
    P.rect(94, HORIZON - 34, 52, 4, '#e0404e'); P.rect(98, HORIZON - 25, 44, 2, '#c02c3c');
    // Lantern strings
    for (const [a, b, sag] of [[0, 120, 10], [120, W, 10]]) {
      for (let x = a; x < b; x++) P.px(x, 8 + Math.round(sag * Math.sin((x - a) / (b - a) * Math.PI)), '#6a4a8a');
      for (let x = a + 10; x < b - 4; x += 16) {
        const y = 9 + Math.round(sag * Math.sin((x - a) / (b - a) * Math.PI));
        P.circle(x, y + 4, 6, '#ff8a5a33'); P.ellipse(x, y + 4, 3, 4, x % 32 < 16 ? '#ff5a5a' : '#ffa040'); P.rect(x - 1, y + 3, 2, 2, '#ffe0a0');
      }
    }
    P.ground('#8a6248', '#9a7054', '#7a543c');
    P.scatter(12, HORIZON + 6, H - 2, (x, y) => P.sparkle(x, y, '#ffd84a'));
  },
  picnic(P) {
    P.bands(0, HORIZON, '#8fd3ff', '#f0faff');
    P.cloud(60, 14, 5); P.cloud(170, 20, 6);
    P.hills(HORIZON - 6, 5, 0.04, 2, '#a9e0a0');
    P.tree(22, HORIZON + 3, 11, '#7cd07a', '#58a85c'); P.tree(222, HORIZON + 2, 8, '#7cd07a', '#58a85c');
    GRASS(P, '#a8e684', '#bcf09c', '#94d470', '#78bc5c');
    // A checkered picnic blanket in the middle of the field
    for (let row = 0; row < 6; row++) {
      const y = HORIZON + 10 + row * 4; const half = 34 + row * 5;
      for (let col = 0; col < 8; col++) {
        const x0 = 120 - half + (col * half * 2) / 8;
        P.rect(x0, y, half / 4 + 1, 4, (row + col) % 2 ? '#ffffff' : '#ff7a8a');
      }
    }
    P.rect(150, HORIZON + 4, 12, 8, '#c98a4a'); P.rect(150, HORIZON + 4, 12, 2, '#a86a32'); // basket
    for (let x = 151; x < 162; x += 1) P.px(x, HORIZON + 1 + Math.round(Math.abs(x - 156) / 3), '#a86a32');
  },
  swamp(P) {
    P.bands(0, HORIZON, '#9fb88a', '#dde8c6');
    P.hills(HORIZON - 6, 4, 0.05, 1, '#89a476');
    const snag = (x, h) => { P.rect(x, HORIZON - h, 3, h + 2, '#5b4636'); P.rect(x - 5, HORIZON - h + 5, 6, 2, '#5b4636'); P.rect(x + 2, HORIZON - h + 9, 6, 2, '#5b4636'); P.circle(x - 6, HORIZON - h + 4, 3, '#6f8a52'); };
    snag(18, 30); snag(60, 20); snag(190, 26); snag(226, 34);
    P.ground('#7f9a5a', '#8ca866', '#728c4e');
    for (const [x, y, w] of [[40, 70, 26], [196, 66, 22], [110, 112, 34], [10, 104, 18]]) {
      P.ellipse(x, y, w, w / 5, '#55806a'); P.ellipse(x - 2, y - 1, w * 0.6, w / 10, '#6f9c84');
      P.ellipse(x + w * 0.4, y, 3, 1.5, '#5fbf5a');
    }
    for (const x of [30, 34, 206, 210, 214]) { P.rect(x, HORIZON + 4, 1, 10, '#4f7a3a'); P.rect(x - 1, HORIZON + 2, 3, 4, '#7a5234'); }
    P.scatter(10, 6, HORIZON - 6, (x, y) => P.px(x, y, '#f4ffb0')); // fireflies
  },
  heatwave(P) {
    P.bands(0, HORIZON, '#ff9a4a', '#ffe9b8');
    P.circle(120, 24, 20, '#ffd27a'); P.circle(120, 24, 15, '#fff0a0'); P.circle(120, 24, 11, '#ffffff');
    P.hills(HORIZON - 8, 6, 0.03, 0.5, '#f2b86a');
    P.hills(HORIZON - 2, 4, 0.05, 2.5, '#e8a858');
    const cactus = (x, h) => { P.rect(x, HORIZON - h, 4, h + 3, '#5fae5a'); P.rect(x - 4, HORIZON - h + 6, 4, 2, '#5fae5a'); P.rect(x - 4, HORIZON - h + 2, 2, 6, '#5fae5a'); P.rect(x + 4, HORIZON - h + 9, 4, 2, '#5fae5a'); P.rect(x + 6, HORIZON - h + 5, 2, 6, '#5fae5a'); P.px(x + 1, HORIZON - h - 1, '#ff8fb8'); };
    cactus(24, 18); cactus(210, 22); cactus(66, 10);
    P.ground('#f2c98a', '#f8d8a0', '#e8b878');
    P.scatter(30, HORIZON + 4, H, (x, y) => P.rect(x, y, 3, 1, '#ffe8b8'));
    for (let k = 0; k < 6; k++) { const y = 40 + k * 6; for (let x = 20 + k * 30; x < 60 + k * 30; x += 4) P.px(x, y + (x % 8 < 4 ? 0 : 1), '#fff4d8'); } // heat shimmer
  },
  onsen(P) {
    P.bands(0, HORIZON, '#b9a6e8', '#ffe2ea');
    for (const [x, h, w] of [[30, 30, 50], [120, 40, 60], [210, 32, 54]]) { P.tri(x, HORIZON - h, x - w, x + w, HORIZON, '#9a86c8'); P.tri(x, HORIZON - h, x - w * 0.25, x + w * 0.25, HORIZON - h * 0.75, '#ffffff'); }
    // Bamboo fence
    for (let x = 0; x < W; x += 5) { P.rect(x, HORIZON - 14, 4, 15, '#8ec85a'); P.rect(x, HORIZON - 9, 4, 1, '#6fa844'); P.rect(x + 3, HORIZON - 14, 1, 15, '#6fa844'); }
    P.ground('#b8b0a8', '#c6beb6', '#a8a098');
    // The hot spring pool behind the fighters, with stones and steam
    P.ellipse(120, HORIZON + 10, 70, 8, '#7a7470');
    P.ellipse(120, HORIZON + 10, 64, 6, '#7fd0e4'); P.ellipse(110, HORIZON + 9, 30, 2, '#bff0fa');
    P.scatter(24, HORIZON + 2, HORIZON + 18, (x, y) => { if (Math.abs(x - 120) > 58 && Math.abs(x - 120) < 76) P.ellipse(x, y, 3, 2, '#8e8882'); });
    for (const [x, y] of [[90, 52], [120, 46], [150, 50], [105, 40], [138, 38]]) { P.circle(x, y, 5, '#ffffff99'); P.circle(x + 4, y - 3, 3, '#ffffff77'); }
    P.scatter(18, HORIZON + 22, H - 2, (x, y) => P.ellipse(x, y, 3, 1.5, '#9a928a'));
  },
  rainbow(P) {
    P.bands(0, HORIZON, '#cfe8ff', '#fff4fa');
    const colors = ['#ff8a8a', '#ffb86a', '#ffe36e', '#8ee08a', '#6cc4ff', '#9a8aff', '#d08aff'];
    colors.forEach((c, k) => {
      const rad = 96 - k * 4;
      for (let x = 120 - rad; x <= 120 + rad; x++) {
        const y = HORIZON + 10 - Math.sqrt(Math.max(0, rad * rad - (x - 120) ** 2)) * 0.62;
        P.rect(x, Math.round(y), 1, 4, c);
      }
    });
    P.cloud(28, HORIZON - 8, 7); P.cloud(212, HORIZON - 8, 7); P.cloud(120, 10, 4);
    P.hills(HORIZON - 3, 3, 0.05, 1, '#a9e0a0');
    GRASS(P, '#a8e684', '#bcf09c', '#94d470', '#78bc5c');
    P.scatter(10, 2, HORIZON - 10, (x, y) => P.sparkle(x, y, '#ffffff'));
  },
  misty(P) {
    P.bands(0, HORIZON, '#cfd6e0', '#f2f4f8');
    P.hills(HORIZON - 14, 6, 0.03, 1, '#c4cdd6');
    P.hills(HORIZON - 7, 5, 0.05, 4, '#b4c0c4');
    for (const [x, s] of [[16, 7], [44, 5], [198, 6], [228, 8]]) P.tree(x, HORIZON + 2, s, '#9cb6a6', '#88a494', '#8c8580');
    P.ground('#c4d4c0', '#d0decc', '#b8c8b4');
    for (const [y, a] of [[HORIZON - 10, '#ffffffaa'], [HORIZON + 6, '#ffffff88'], [HORIZON + 30, '#ffffff66']]) {
      for (let x = 0; x < W; x += 2) P.rect(x, y + Math.round(2 * Math.sin(x / 13)), 2, 4, a);
    }
  },
  idol(P) {
    P.bands(0, HORIZON, '#2b1846', '#6a3a9a');
    // Spotlight beams
    for (const [x, c] of [[40, '#ff9ed433'], [120, '#fff3a033'], [200, '#9ad8ff33']]) {
      for (let y = 0; y < H; y++) { const w = 4 + y * 0.35; P.rect(x - w + (120 - x) * y / H * 0.6, y, w * 2, 1, c); }
    }
    for (const [x, y] of [[20, 14], [70, 8], [170, 10], [222, 18], [120, 30]]) { P.sparkle(x, y, '#fff3a0'); P.px(x, y, '#ffffff'); }
    // Lights along the back of the stage
    for (let x = 4; x < W; x += 12) { P.circle(x, HORIZON - 4, 3, ['#ff7eb6', '#ffd84a', '#7ae4ff'][(x / 12) % 3 | 0]); P.px(x - 1, HORIZON - 5, '#ffffff'); }
    P.ground('#3a2458', '#4a2e6c', '#321e4c');
    P.rect(0, HORIZON, W, 2, '#ffd84a');
    P.scatter(30, H - 10, H, (x, y) => P.rect(x, y, 1, 3, ['#ff7eb6', '#7ae4ff', '#ffd84a'][Math.floor(P.r() * 3)])); // glow sticks
  },
};

export const BACKDROP_IDS = Object.keys(SCENES);

export function backdropUrl(id) {
  if (cache.has(id)) return cache.get(id);
  const scene = SCENES[id] || SCENES.sunny;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  let seed = 7;
  for (const ch of id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  scene(painter(ctx, seed));
  const url = c.toDataURL();
  cache.set(id, url);
  return url;
}
