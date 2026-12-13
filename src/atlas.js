// PROJECT GENESIS • deterministic raster cartography. No DOM needed to generate a world.
(() => {
  'use strict';
  const W = 448, H = 280, SIZE = W * H;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = t => t * t * (3 - 2 * t);

  function stream(seed) {
    let n = 2166136261;
    for (const c of String(seed)) n = Math.imul(n ^ c.codePointAt(0), 16777619);
    return () => {
      let x = n = (n + 0x6d2b79f5) | 0;
      x = Math.imul(x ^ x >>> 15, x | 1);
      x ^= x + Math.imul(x ^ x >>> 7, x | 61);
      return ((x ^ x >>> 14) >>> 0) / 4294967296;
    };
  }

  function field(seed) {
    const rand = stream(seed), plane = Float32Array.from({ length: 65536 }, () => rand() * 2 - 1);
    return (x, y) => {
      const i = Math.floor(x), j = Math.floor(y);
      const u = smooth(x - i), v = smooth(y - j);
      const a = i & 255, b = (i + 1) & 255, c = (j & 255) << 8, d = ((j + 1) & 255) << 8;
      return mix(mix(plane[c + a], plane[c + b], u), mix(plane[d + a], plane[d + b], u), v);
    };
  }

  function generate(seed = 'Elysium', count = 16, land = .48, temperature = 0) {
    const rand = stream(seed + '/people'), n = field(seed + '/land');
    const height = new Float32Array(SIZE), ridges = new Float32Array(SIZE);
    const climate = new Float32Array(SIZE), moisture = new Float32Array(SIZE);
    const u = new Float32Array(SIZE), v = new Float32Array(SIZE);
    const cells = new Int16Array(SIZE).fill(-1), landIds = [];
    for (let i = 0; i < SIZE; i++) {
      const x = i % W, y = (i / W) | 0;
      // A warped continental shelf, smaller terranes and archipelagos.
      const ax = x + 17 * n(x / 53, y / 56) + 4 * n(x / 12, y / 12);
      const ay = y + 17 * n(y / 56, x / 58 + 28) + 4 * n(y / 13, x / 11);
      const edge = Math.min(x, W - x, y * 1.15, (H - y) * 1.15);
      height[i] = n(ax / 63 + 30, ay / 59) * .72 + n(ax / 41 + 24, ay / 35 + 10) * .48 +
        n(ax / 16, ay / 17) * .28 + n(x / 8, y / 8) * .19 + n(x / 3, y / 3) * .09 +
        n(x / 1.31, y / 1.31) * .068 - 2.8 * (1 - clamp(edge / 59)) ** 3;
      ridges[i] = (1 - Math.abs(n(ax / 47 + 96, ay / 35))) ** 4;
      moisture[i] = clamp(.48 + .39 * n(x / 42 - 47, y / 32) + .21 * n(ax / 14, ay / 16 - 40)
        + .10 * Math.cos(y / H * 8 * Math.PI));
      // Domain distortion bends frontiers at several different scales.
      u[i] = x + 9 * n(ax / 31 + 87, ay / 32) + 3.8 * n(x / 12 - 5, y / 11)
        + 1.8 * n(x / 4.2 + 23, y / 4.7) + .72 * n(x / 1.8, y / 1.9);
      v[i] = y + 9 * n(ay / 30 - 71, ax / 32) + 3.8 * n(y / 12, x / 11 + 29)
        + 1.8 * n(y / 4.5, x / 4.2 + 73) + .72 * n(y / 1.7 + 11, x / 1.9);
    }
    const seaLevel = height.slice().sort()[Math.floor(SIZE * (1 - land))];
    for (let i = 0; i < SIZE; i++) {
      const h = height[i] -= seaLevel;
      if (h < 0) continue;
      const x = i % W, y = (i / W) | 0;
      climate[i] = 32 + temperature - 45 * Math.abs(y / H - .5) * 2 - 4.8 * h -
        3.2 * ridges[i] + 4.5 * n(x / 52, y / 43);
      landIds.push(i);
    }

    // Farthest-point seeding in distorted coordinates. The score for the
    // first city favors habitable terrain. Subsequent cities spread out.
    const distance = new Float32Array(SIZE);
    function partition(pool, size, offset) {
      let chosen = -1, best = -1;
      for (const i of pool) {
        const quality = 1 - .014 * Math.abs(climate[i] - 18) - .18 * ridges[i] -
          .26 * Math.abs(moisture[i] - .58) - .20 * Math.abs(height[i] - .21);
        const score = quality * (.4 + rand() * .6);
        if (score > best) { chosen = i; best = score; }
        distance[i] = Infinity;
      }
      const points = [];
      for (let k = 0; k < size; k++) {
        const origin = chosen;
        points.push(origin);
        best = -1;
        for (const i of pool) {
          const d = (u[i] - u[origin]) ** 2 + (v[i] - v[origin]) ** 2;
          if (d < distance[i]) { cells[i] = k + offset; distance[i] = d; }
          const s = distance[i] * (.80 + rand() * .20) * (.58 + clamp(height[i] * 5, 0, .42));
          if (s > best) { chosen = i; best = s; }
        }
      }
      return points;
    }
    const centers = partition(landIds, count, 0);
    // Relax once, limiting the bias towards the outer fringes.
    const sx = new Float64Array(count), sy = new Float64Array(count), mass = new Int32Array(count);
    for (const i of landIds) {
      const k = cells[i]; sx[k] += u[i]; sy[k] += v[i]; mass[k]++;
    }
    const provinces = Array.from({ length: count }, () => []);
    for (const i of landIds) {
      let owner = 0, score = Infinity;
      for (let k = 0; k < count; k++) {
        const dx = u[i] - mix(u[centers[k]], sx[k] / mass[k], .78);
        const dy = v[i] - mix(v[centers[k]], sy[k] / mass[k], .78);
        const d = dx * dx + dy * dy;
        if (d < score) { score = d; owner = k; }
      }
      provinces[owner].push(i);
    }

    const regions = [];
    for (let owner = 0; owner < count; owner++) {
      const pool = provinces[owner], amount = clamp(Math.round(pool.length / landIds.length * count * 6), 4, 9);
      for (const i of partition(pool, amount, regions.length)) {
        const x = i % W, y = (i / W) | 0, wet = moisture[i], ridge = ridges[i], t = climate[i];
        const biome = t < 0 ? 'tundra' : height[i] * .38 + ridge > .82 ? 'mountain' :
          wet < .32 && t > 11 ? 'desert' : wet > .53 ? 'forest' : 'plain';
        const resource = z => Math.round(clamp(z, .4, 1.7) * 100) / 100;
        regions.push({
          id: regions.length, owner, x: (x + .5) / W, y: (y + .5) / H,
          climate: Math.round(t), biome,
          food: resource(1.37 + .88 * (wet - .50) - Math.abs(t - 19) * .022 - .32 * ridge + .16 * n(x / 61, y / 62)),
          ore: resource(.80 + .59 * ridge + .50 * n(x / 55 - 61, y / 46) + .14 * height[i]),
          energy: resource(1.02 + .61 * n(x / 48, y / 45 - 28) + .23 * n(x / 11, y / 16) - .12 * (wet - .5)),
          neighbors: [], area: 0
        });
      }
    }
    function join(a, b) {
      if (b < 0 || a === b || regions[a].neighbors.includes(b)) return;
      regions[a].neighbors.push(b); regions[b].neighbors.push(a);
    }
    for (const i of landIds) {
      regions[cells[i]].area++;
      join(cells[i], cells[i + 1]); join(cells[i], cells[i + W]);
    }
    // Link disconnected landmasses with the shortest available crossings.
    const connected = new Set();
    function visit(id) {
      if (connected.has(id)) return;
      connected.add(id);
      regions[id].neighbors.forEach(visit);
    }
    visit(0);
    while (connected.size < regions.length) {
      let d = Infinity, a, b;
      for (const r of regions) if (!connected.has(r.id)) {
        for (const k of connected) {
          const z = ((regions[k].x - r.x) * W) ** 2 + ((regions[k].y - r.y) * H) ** 2;
          if (z < d) { d = z; a = k; b = r.id; }
        }
      }
      join(a, b); visit(b);
    }
    return { seed, regions, cells, height, ridges, climate, moisture, width: W, heightPx: H };
  }

  globalThis.Atlas = { generate };
})();

