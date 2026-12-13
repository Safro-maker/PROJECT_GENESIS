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
    const rand = stream(seed + '/people'), n = field(seed + '17/land');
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
      const offset = regions.length;
      partition(pool, amount, offset);
      // Move settlements towards the interior of their own catchment.
      // Favor an accessible coastline while avoiding tiny offshore rocks.
      const hubs = Array.from({ length: amount }, () => ({ x: 0, y: 0, area: 0, d: Infinity }));
      for (const i of pool) {
        const h = hubs[cells[i] - offset];
        h.x += i % W; h.y += Math.floor(i / W); h.area++;
      }
      for (const i of pool) {
        const h = hubs[cells[i] - offset];
        const d = (i % W - h.x / h.area) ** 2 + (Math.floor(i / W) - h.y / h.area) ** 2;
        let coast = 0;
        for (const dir of [-4, 4, -4 * W, 4 * W]) if (cells[i + dir] !== cells[i]) coast += 43;
        if (d + coast < h.d) { h.d = d + coast; h.i = i; }
      }
      for (const { i } of hubs) {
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


  // Distance transform approximates the continental shelf. Used for sea
  // shading, bathymetric contours and finding open water for labels.
  function depthField(cells) {
    const d = Float32Array.from(cells, c => c < 0 ? 1000 : 0);
    for (let k = 1; k >= -1; k -= 2) {
      let i = k === 1 ? W : SIZE - W - 1;
      for (; i >= 0 && i < SIZE; i += k) {
        const j = i - k * W;
        if (d[i]) d[i] = Math.min(d[i], d[i - k] + 1, d[j] + 1,
          (d[j + 1] || 0) + 1.414, (d[j - 1] || 0) + 1.414);
      }
    }
    return d;
  }

  // Drainage on the base grid. A priority flood from every shoreline resolves
  // local depressions. Reverse accumulation merges tributaries into rivers.
  function waterways({ cells, height, moisture }) {
    const dirs = [1, W, -1, -W, 1 + W, W - 1, -W - 1, 1 - W];
    const down = new Int32Array(SIZE).fill(-1), level = new Float32Array(SIZE);
    const order = [], heap = [], flow = new Float32Array(SIZE);
    function push(i, j) {
      down[i] = j;
      level[i] = Math.max(height[i], level[j] + .003);
      let p = heap.length;
      while (p && level[heap[(p - 1) >> 1]] > level[i]) {
        heap[p] = heap[(p - 1) >> 1]; p = (p - 1) >> 1;
      }
      heap[p] = i;
    }
    for (let i = 0; i < SIZE; i++) {
      if (cells[i] < 0) continue;
      for (const dir of dirs) if (cells[i + dir] < 0) { push(i, i + dir); break; }
    }
    while (heap.length) {
      const i = heap[0], last = heap.pop();
      if (heap.length) {
        let p = 0;
        while (p * 2 + 1 < heap.length) {
          let c = p * 2 + 1;
          if (c + 1 < heap.length && level[heap[c + 1]] < level[heap[c]]) c++;
          if (level[last] <= level[heap[c]]) break;
          heap[p] = heap[c]; p = c;
        }
        heap[p] = last;
      }
      order.push(i);
      for (const dir of dirs) {
        const j = i + dir;
        if (cells[j] >= 0 && down[j] === -1) push(j, i);
      }
    }
    const paths = [new Path2D(), new Path2D(), new Path2D()];
    const rand = stream('rivers');
    while (order.length) {
      const i = order.pop(), j = down[i];
      flow[i] += moisture[i];
      flow[j] += flow[i];
      if (flow[i] < 24) continue;
      const path = paths[flow[i] < 64 ? 0 : flow[i] < 180 ? 1 : 2];
      const x = i % W + .5, y = Math.floor(i / W) + .5;
      const dx = (j % W + .5) - x, dy = Math.floor(j / W) + .5 - y;
      const f = cells[j] < 0 ? .50 : 1;
      path.moveTo(x, y);
      path.quadraticCurveTo(x + dx * .5 * f + rand() * .52 - .26,
        y + dy * .5 * f + rand() * .52 - .26, x + dx * f, y + dy * f);
    }
    return paths;
  }

  // Boundaries are shared by both regions. Reclassify the same paths when
  // territory changes hands instead of polygonising the whole map again.
  function boundaries(cells) {
    const pairs = new Map();
    const noise = field('boundary');
    // Shared displacements keep edges watertight at the junctions.
    const jitter = (x, y) => noise(x * 2, y * 2) * .152;
    function line(a, b, x, y, x1, y1) {
      if (a > b) [a, b] = [b, a];
      const key = (a + 1) * SIZE + b;
      if (!pairs.has(key)) pairs.set(key, { a, b, path: new Path2D() });
      const { path } = pairs.get(key);
      const dx = jitter(x, y), dy = jitter(y, x), dx1 = jitter(x1, y1), dy1 = jitter(y1, x1);
      path.moveTo(x + dx, y + dy);
      path.quadraticCurveTo((x + x1) / 2 + dy * .66, (y + y1) / 2 - dx1 * .66, x1 + dx1, y1 + dy1);
    }
    for (let y = 1; y < H; y++) for (let x = 1; x < W; x++) {
      const i = y * W + x;
      const a = cells[i - W - 1], b = cells[i - W], c = cells[i], d = cells[i - 1];
      if (a === b && b === c && c === d) continue;
      const n = (a !== b) + (b !== c) + (c !== d) + (d !== a);
      if (n > 2) {
        if (a !== b) line(a, b, x, y - .5, x, y);
        if (b !== c) line(b, c, x + .5, y, x, y);
        if (c !== d) line(c, d, x, y + .5, x, y);
        if (d !== a) line(d, a, x - .5, y, x, y);
      } else if (a !== b) {
        if (c !== d) line(a, b, x, y - .5, x, y + .5);
        else line(a, b, x, y - .5, x + (b !== c ? .5 : -.5), y);
      } else if (c !== d) line(c, d, x, y + .5, x + (b !== c ? .5 : -.5), y);
      else line(a, d, x - .5, y, x + .5, y);
    }
    return [...pairs.values()];
  }

  const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const spectrum = (x, a, b, c) => x < .5 ? a.map((v, k) => mix(v, b[k], x * 2)) : b.map((v, k) => mix(v, c[k], x * 2 - 1));

  // Generate shaded relief once. Keep the land as a set of indices, an
  // illumination field and a geography layer for fast thematic recolouring.
  function relief(geo, depth, q) {
    const { seed, cells, height, ridges, moisture, climate } = geo;
    const w = W * q, h = H * q, del = 1 / q;
    const base = new ImageData(w, h), data = base.data;
    const light = new Uint8ClampedArray(w * h), ids = new Int16Array(w * h);
    const n = field(seed + '/relief'), rand = stream(seed + '/grain');
    const prev = new Float32Array(w);
    let last = 0;
    for (let py = 0, index = 0; py < h; py++) {
      const y = (py + .5) * del, iy = clamp(Math.floor(y - .5), 0, H - 2);
      const fy = clamp(y - iy - .5);
      for (let px = 0; px < w; px++, index++) {
        const x = (px + .5) * del, ix = clamp(Math.floor(x - .5), 0, W - 2);
        const fx = clamp(x - ix - .5), i = iy * W + ix;
        const j = i + W, p = index * 4;
        const a = cells[i], b = cells[i + 1], c = cells[j], d = cells[j + 1];
        const e = (fy > .5 ? j : i) + (fx > .5 ? 1 : 0);
        let id = cells[e];
        if (a !== b || a !== c || a !== d) {
          if (a === b && a === c) id = fx + fy > 1.5 ? d : a;
          else if (a === b && a === d) id = fy - fx > .5 ? c : a;
          else if (b === c && b === d) id = fy + fx < .5 ? a : b;
          else if (a === c && a === d) id = fx - fy > .5 ? b : a;
        }
        ids[index] = id;
        const z = mix(mix(height[i], height[i + 1], fx), mix(height[j], height[j + 1], fx), fy);
        const grain = rand() + rand() - 1;
        data[p + 3] = 255;
        if (id < 0) {
          const dist = mix(mix(depth[i], depth[i + 1], fx), mix(depth[j], depth[j + 1], fx), fy);
          const edge = clamp(Math.min(x, W - x, y, H - y) / 10);
          const water = edge * clamp(1.05 + .8 * z) * .8;
          const shelf = edge * (.6 + .4 * (1 - clamp(-z))) / (1 + dist * .26);
          const contour = dist < 8 && (dist % 2 < .23) ? 5 * shelf : 0;
          const grain2 = grain * 4 + contour + n(x / 8, y / 6) * water * 3;
          data[p] = 9 + water * 3 + shelf * 19 + grain2;
          data[p + 1] = 24 + water * 18 + shelf * 58 + grain2;
          data[p + 2] = 41 + water * 18 + shelf * 65 + grain2;
          prev[px] = last = 0;
          continue;
        }
        const wet = mix(mix(moisture[i], moisture[i + 1], fx), mix(moisture[j], moisture[j + 1], fx), fy);
        const r = mix(mix(ridges[i], ridges[i + 1], fx), mix(ridges[j], ridges[j + 1], fx), fy);
        const temp = climate[e];
        const fold = n(x * .38, y * .38), rock = n(x * 1.22, y * 1.22);
        const ridge = clamp(r * .83 + z * .50);
        const mountain = ridge * (.56 + .5 * (1 - Math.abs(n(x * .15 + fold * .26, y * .15))) +
          .24 * (1 - Math.abs(fold)) + .10 * (1 - Math.abs(rock)));
        const alt = z * .2 + mountain + grain * .011;
        const slope = (alt * 2 - prev[px] - last) * q;
        prev[px] = last = alt;
        const forest = clamp((wet + .09 * fold - .43) * 5) * clamp((temp + 4) / 12);
        const desert = clamp((.5 - wet + .08 * fold) * 4) * clamp((temp - 5) / 12);
        const snow = clamp((2 - temp + 16 * (alt - .78) + rock * 5) / 10);
        const stone = clamp((mountain - .52) * 2.4 + rock * .12);
        const shadow = clamp(slope * .56, -.47, .56) + grain * (.093 + forest * .18) +
          rock * .043 + fold * .037 - forest * .084 - z * .08;
        light[index] = 111 + shadow * 130 + snow * 30 + stone * 7;
        const k = .88 + shadow;
        const gray = 140 + alt * 16;
        data[p] = mix(mix(137 - 61 * forest + desert * 58, gray, stone), 224, snow) * k;
        data[p + 1] = mix(mix(153 - 34 * forest + desert * 18, gray, stone), 232, snow) * k;
        data[p + 2] = mix(mix(89 + desert * 15, gray - 6, stone), 239, snow) * k;
      }
    }
    return { base, light, ids };
  }

  function colors(s, mode, selected) {
    const active = s.nations.filter(n => n.alive);
    const totals = s.nations.map(() => 0);
    for (const e of s.links) { totals[e.a] += e.trade; totals[e.b] += e.trade; }
    const area = s.nations.map(() => 0);
    for (const r of s.regions) area[r.owner] += r.area;
    const metric = n => mode === 'economy' ? n.gdp : mode === 'trade' ? totals[n.id] :
      mode === 'population' ? n.pop / area[n.id] : n[mode] || 0;
    const values = active.map(metric), lo = Math.min(...values), hi = Math.max(...values);
    return s.regions.map(r => {
      const n = s.nations[r.owner];
      let color;
      if (mode === 'political') color = rgb(n.color);
      else if (mode === 'climate') color = spectrum(clamp((r.climate + 12) / 42), rgb('#9bc0de'), rgb('#5d945f'), rgb('#db8d51'));
      else if (mode === 'resources') color = rgb(r.food >= Math.max(r.ore, r.energy) ? '#94b854' : r.ore >= r.energy ? '#db9962' : '#76bce5');
      else if (mode === 'diplomacy') {
        const link = s.links.find(e => (e.a === selected && e.b === n.id) || (e.b === selected && e.a === n.id));
        color = n.id === selected ? rgb('#f8cb74') :
          spectrum(clamp(.5 + (link?.relation || 0) / 200), rgb('#d45e58'), rgb('#64788c'), rgb('#35cbb2'));
      } else {
        const x = hi === lo ? .5 : clamp((metric(n) - lo) / (hi - lo));
        color = spectrum(x, rgb('#30466b'), rgb('#32a79b'), rgb('#e8c575'));
      }
      return color.map(c => Math.round(c * (r.owner === selected ? 1.12 : 1)));
    });
  }

  function oceanNames(depth) {
    const names = [['Море Эос', 'Eos Sea'], ['Эфирное море', 'Aether Sea'], ['Море Авроры', 'Aurora Sea']];
    const spots = [];
    for (const label of names) {
      let best = 12, point;
      for (let y = 42; y < H - 35; y += 2) for (let x = 56; x < W - 55; x += 2) {
        const i = y * W + x;
        const d = depth[i] * .6 + .4 * Math.min(depth[i - 16], depth[i + 16]);
        if (d > best && !spots.some(p => (p.x - x) ** 2 + (p.y - y) ** 2 < 10000)) {
          best = d; point = { x, y, label, size: clamp(d / 30, .67, 1.4) };
        }
      }
      if (point) spots.push(point);
    }
    return spots;
  }

  function nationSpots(s, cells) {
    const places = s.nations.map(() => ({ x: 0, y: 0, area: 0, score: -Infinity }));
    const ids = Int16Array.from(cells, c => c === -1 ? -1 : s.regions[c].owner);
    for (let i = 0; i < SIZE; i++) {
      if (ids[i] < 0) continue;
      const p = places[ids[i]];
      p.x += i % W + .5;
      p.y += Math.floor(i / W) + .5;
      p.area++;
    }
    for (const p of places) if (p.area) {
      p.x /= p.area; p.y /= p.area;
      p.span = clamp(Math.sqrt(p.area) * .32, 12, 24) | 0;
    }
    // Place type where a horizontal strip fits the nation. Leave room
    // around its capital for the emblem and the smaller settlement label.
    for (let i = 0; i < SIZE; i++) {
      const id = ids[i];
      if (id < 0) continue;
      const p = places[id], x = i % W + .5, y = Math.floor(i / W) + .5;
      const r = s.regions[s.nations[id].capital];
      const dx = x - W * r.x, dy = Math.abs(y - H * r.y);
      let score = -((x - p.x) ** 2) - (y - p.y) ** 2 * .64;
      if (dy < 14 && Math.abs(dx) < p.span + 10) score -= (14 - dy) ** 2 * 5;
      for (let k = -p.span; k <= p.span; k += 4) {
        const t = i + k;
        score += (ids[t] === id) * 55 + (ids[t + W * 5] === id) * 23 + (ids[t - W * 5] === id) * 23;
      }
      if (score > p.score) { p.score = score; p.tx = x; p.ty = y; }
    }
    return places;
  }
  
  function create(canvas, geo, s, callbacks = {}) {
    const ctx = canvas.getContext('2d', { alpha: false });
    const terrain = document.createElement('canvas'), screen = document.createElement('canvas');
    const g = terrain.getContext('2d', { alpha: false }), c = screen.getContext('2d', { alpha: false });
    const { cells } = geo, depth = depthField(cells), seas = oceanNames(depth);
    const edges = boundaries(cells), rivers = waterways(geo);
    const opts = { lang: 0, selected: 0, mode: 'political', labels: true, routes: true, motion: true, quality: 2 };
    let w, h, dpr, q, base, raster, colorKey, stateKey, spots, lastDraw = 0;
    let sx, sy, tx, ty, x = W / 2, y = H / 2, scale = 1, tween, grab;
    let routeDots = [], cityHits = [], nameHits = [], pending = 0, destroyed = false, dirty = true, over = -1;
    const X = gx => tx + gx * sx, Y = gy => ty + gy * sy;
    const eachNation = () => s.nations.filter(n => n.alive);

    function rebuild() {
      const ratio = opts.quality === 2 ? 4 : 2;
      if (ratio !== q) {
        q = ratio;
        terrain.width = W * q; terrain.height = H * q;
        raster = relief(geo, depth, q);
        base = new ImageData(W * q, H * q);
        colorKey = null;
      }
      const ownership = s.regions.map(r => r.owner + (r.capital ? '*' : '')).join(',');
      if (stateKey !== ownership) {
        spots = nationSpots(s, cells);
        stateKey = ownership;
        colorKey = null;
      }
      const palette = opts.mode === 'geographic' ? null : colors(s, opts.mode, opts.selected);
      const key = palette ? palette.join('|') + '@' + opts.selected : 'geo' + opts.selected;
      if (key === colorKey) return;
      colorKey = key;
      const { ids, light } = raster, raw = raster.base.data, out = base.data;
      out.set(raw);
      if (palette) {
        for (let i = 0; i < ids.length; i++) {
          const id = ids[i];
          if (id < 0) continue;
          const p = i * 4, k = light[i] * .0068;
          const rgb = palette[id];
          out[p] = rgb[0] * k + raw[p] * .091;
          out[p + 1] = rgb[1] * k + raw[p + 1] * .094;
          out[p + 2] = rgb[2] * k + raw[p + 2] * .105 + 5;
        }
      }
      g.putImageData(base, 0, 0);
      g.setTransform(q, 0, 0, q, 0, 0);
      g.lineJoin = g.lineCap = 'round';
      const stroke = (path, width, color) => {
        g.lineWidth = width; g.strokeStyle = color; g.stroke(path);
      };
      const coast = new Path2D(), borders = new Path2D(), selection = new Path2D(), fine = new Path2D();
      for (const { a, b, path } of edges) {
        const u = s.regions[a]?.owner, v = s.regions[b].owner;
        if (u === v) fine.addPath(path);
        else {
          (a === -1 ? coast : borders).addPath(path);
          if (u === opts.selected || v === opts.selected) selection.addPath(path);
        }
      }
      rivers.forEach((river, k) => {
        stroke(river, .55 + k * .16, '#102f4c60');
        stroke(river, .25 + k * .14, opts.mode === 'geographic' ? '#458db4dc' : '#81c5da99');
      });
      stroke(fine, .28, '#1b293541');
      stroke(coast, 1.2, '#0b1c2d9c');
      stroke(coast, .48, '#d6f4f998');
      stroke(borders, 1.15, '#101e2edb');
      stroke(borders, .49, '#fff0ccdf');
      stroke(selection, 1.88, '#ffd26338');
      stroke(selection, 1.28, '#624620bf');
      stroke(selection, .79, '#ffdf91');
    }

    function line(path, stroke, width) {
      c.strokeStyle = stroke; c.lineWidth = width; c.stroke(path);
    }

    function grid() {
      const field = new Path2D();
      for (let i = -10; i <= 10; i++) {
        const a = i * W / 10;
        field.moveTo(X(W / 2 + a * .88), Y(-H / 4));
        field.quadraticCurveTo(X(W / 2 + a * 1.12), Y(H / 2), X(W / 2 + a * .88), Y(5 * H / 4));
        field.moveTo(0, Y(H / 2 + i * H / 7)); field.lineTo(w, Y(H / 2 + i * H / 7));
      }
      line(field, '#b4d7ec19', .65);
    }

    function drawRoutes() {
      routeDots = [];
      const mode = opts.mode, trade = mode === 'trade', migration = mode === 'population';
      if (!opts.routes && !trade && !migration) return;
      const all = new Path2D();
      if (opts.routes && !trade && !migration) {
        for (const r of s.regions) {
          for (const id of r.neighbors) {
            if (id < r.id) continue;
            const b = s.regions[id];
            if (b.owner !== r.owner) continue;
            const x1 = X(W * r.x), x2 = X(W * b.x), y1 = Y(H * r.y), y2 = Y(H * b.y);
            const dx = x2 - x1, dy = y2 - y1;
            all.moveTo(x1, y1);
            all.quadraticCurveTo((x1 + x2) / 2 - dy * .10, (y1 + y2) / 2 + dx * .10, x2, y2);
          }
        }
        c.setLineDash([2, 3]);
        line(all, '#21344592', scale > 1.4 ? 1.1 : .85);
        c.setLineDash([]);
      }
      if (!trade && !migration && mode !== 'political' && mode !== 'diplomacy') return;
      const key = e => migration ? Math.abs(e.migration) : e.trade;
      const touching = e => e.a === opts.selected || e.b === opts.selected;
      const active = s.links.filter(e => key(e) > 0 && s.nations[e.a].alive && s.nations[e.b].alive);
      active.sort((a, b) => key(b) - key(a));
      const list = trade || migration ? active : active.filter(touching).slice(0, 4);
      if (mode === 'political') {
        // Highlight additional seaborne trade, preferring important crossings.
        const maritime = active.filter(e => {
          if (touching(e)) return false;
          const a = s.regions[s.nations[e.a].capital], b = s.regions[s.nations[e.b].capital];
          if (Math.hypot((b.x - a.x) * W, (b.y - a.y) * H) > 210) return false;
          let crossing = 0;
          for (let t = .1; t < 1; t += .1) {
            crossing += cells[Math.floor(mix(a.x, b.x, t) * W) + Math.floor(mix(a.y, b.y, t) * H) * W] < 0;
          }
          return crossing >= 4;
        });
        list.push(...maritime.slice(0, 4));
      }
      const max = key(list[0] || {}) || 1;
      for (const e of list.slice(0, trade || migration ? 23 : 8)) {
        const flip = migration && e.migration < 0;
        const a = s.regions[s.nations[flip ? e.b : e.a].capital], b = s.regions[s.nations[flip ? e.a : e.b].capital];
        const from = X(W * a.x), to = X(W * b.x), start = Y(H * a.y), end = Y(H * b.y);
        const midX = (from + to) / 2 + (end - start) * .10;
        const midY = (start + end) / 2 - Math.hypot(to - from, end - start) * .18;
        const t = clamp(key(e) / max);
        const path = new Path2D();
        path.moveTo(from, start); path.quadraticCurveTo(midX, midY, to, end);
        if (!trade && !migration) {
          c.setLineDash([3.5, 4.5]);
          line(path, '#1424385c', 1.9);
        }
        const color = migration ? '#8be9ff' : trade ? '#ffda85' : '#ffe3a0';
        if (trade || migration) line(path, '#14243898', 1.9 + t * 1.8);
        line(path, color + (trade || migration ? 'bd' : touching(e) ? 'ca' : 'a0'), trade || migration ? .85 + t * 1.65 : 1.12);
        c.setLineDash([]);
        if (migration) {
          c.save();
          c.translate((from + midX * 2 + to) / 4, (start + midY * 2 + end) / 4);
          c.rotate(Math.atan2(end - start, to - from));
          c.fillStyle = color; c.beginPath(); c.moveTo(5, 0); c.lineTo(-4, 4); c.lineTo(-4, -4); c.fill();
          c.restore();
        }
        routeDots.push({ from, start, midX, midY, to, end, color, t });
      }
    }

    function drawLabels() {
      const boxes = [], lang = opts.lang;
      cityHits = []; nameHits = [];
      function reserve(x, y, width, height) {
        if (x + width < 0 || y + height < 0 || x > w || y > h ||
          boxes.some(b => x < b.x2 && x + width > b.x && y < b.y2 && y + height > b.y)) return false;
        boxes.push({ x, y, x2: x + width, y2: y + height });
        return true;
      }
      function text(label, x, y, color, lw = 3) {
        c.lineWidth = lw; c.strokeStyle = '#0a15259c'; c.strokeText(label, x, y);
        c.fillStyle = color; c.fillText(label, x, y);
      }
      c.save();
      c.textBaseline = 'middle'; c.textAlign = 'center'; c.lineJoin = 'round';
      if (opts.labels && scale < 3) for (const p of seas) {
        const size = clamp(p.size * sx * 6.7, 11, 21);
        c.save(); c.translate(X(p.x), Y(p.y)); c.rotate(-.11);
        c.font = 'italic ' + size + 'px Georgia, serif';
        c.letterSpacing = (size * .14) + 'px';
        c.fillStyle = '#abc6d7b6';
        c.fillText(p.label[lang], 0, 0);
        c.restore();
      }
      const nations = eachNation().sort((a, b) => (b.id === opts.selected) - (a.id === opts.selected) || spots[b.id].area - spots[a.id].area);
      const cities = s.regions.slice().sort((a, b) => b.capital - a.capital || b.pop - a.pop);
      for (const r of cities) if (r.capital || r.id === opts.region) reserve(X(r.x * W) - 6, Y(r.y * H) - 6, 12, 12);
      if (opts.labels && scale < 4.7) for (const n of nations) {
        const p = spots[n.id], label = n.name[lang].toUpperCase();
        const cx = X(p.tx), cy = Y(p.ty);
        const size = clamp((sx * .079 + .078) * Math.sqrt(p.area), 11, 19.5);
        c.font = '500 ' + size + 'px Georgia, "Times New Roman", serif';
        c.letterSpacing = clamp(size * .165, 1.1, 3.2) + 'px';
        const length = Math.min(c.measureText(label).width, Math.max(62, p.span * sx * 2.9));
        let dy = 0;
        for (const shift of [0, -size, size, -size * 2, size * 2]) {
          dy = shift;
          if (reserve(cx - length / 2 - 4, cy + shift - size * .72, length + 8, size * 1.44)) break;
          dy = null;
        }
        if (dy === null) continue;
        nameHits.push({ ...boxes[boxes.length - 1], owner: n.id });
        c.save();
        c.translate(cx, cy + dy);
        c.scale(length / c.measureText(label).width, 1);
        c.shadowColor = '#081625'; c.shadowBlur = 6;
        text(label, 0, 0, n.id === opts.selected ? '#ffe4a1' : '#f9f2d8', 1.7);
        c.restore();
      }
      c.letterSpacing = '0px';
      for (const r of cities) {
        const cx = X(r.x * W), cy = Y(r.y * H);
        if (cx < -50 || cy < -15 || cx > w + 50 || cy > h + 15) continue;
        const rad = r.capital ? clamp(5 + (scale - 1), 5, 8) :
          clamp(.8 + Math.log1p(r.pop) * .4 + (scale - 1) * .63, 1.5, 5);
        if (!r.capital && r.id !== opts.region && !reserve(cx - rad - 1, cy - rad - 1, rad * 2 + 2, rad * 2 + 2)) continue;
        cityHits.push({ cx, cy, r, rad });
        if (r.id === opts.region) {
          c.beginPath(); c.arc(cx, cy, rad + 4, 0, Math.PI * 2);
          c.lineWidth = 3.4; c.strokeStyle = '#0c2033c8'; c.stroke();
          c.lineWidth = 1.8; c.strokeStyle = '#49ffdb'; c.stroke();
        }
        c.beginPath(); c.arc(cx, cy, rad, 0, Math.PI * 2);
        c.fillStyle = r.capital ? '#192230' : '#e8ede7'; c.fill();
        c.lineWidth = r.capital ? 1.35 : 1.1; c.strokeStyle = r.capital ? '#ffda82' : '#172536'; c.stroke();
        if (r.capital) {
          c.beginPath();
          for (let i = 0; i < 10; i++) {
            const a = i * Math.PI / 5, d = rad * (i % 2 ? .38 : .79);
            c.lineTo(cx + Math.sin(a) * d, cy - Math.cos(a) * d);
          }
          c.fillStyle = '#ffe19a'; c.fill();
        }
        if (!opts.labels || (r.id !== opts.region && !r.capital && scale < 1.7)) continue;
        const label = r.name[lang], size = r.capital ? clamp(10.5 + (scale - 1), 10.5, 14) : clamp(8 + scale, 10.5, 13);
        c.font = (r.capital ? '600 ' : '500 ') + size + 'px "Segoe UI", Arial, sans-serif';
        const len = c.measureText(label).width;
        const side = len / 2 + rad + 5;
        for (const [dx, dy] of [[side, 0], [-side, 0], [0, rad + 10], [0, -rad - 10]]) {
          if (!reserve(cx + dx - len / 2 - 2, cy + dy - size * .7, len + 4, size * 1.4)) continue;
          nameHits.push({ ...boxes[boxes.length - 1], owner: r.owner, region: r.id });
          text(label, cx + dx, cy + dy, r.capital ? '#fff1c8' : '#e8eef5', 2.4);
          break;
        }
      }
      c.restore();
    }

    function drawScene() {
      const px = w / W, py = h / H;
      const fit = Math.min(px, py);
      sx = Math.min(px * 1.01, fit * 1.35) * scale;
      sy = Math.min(py * 1.01, fit * 1.35) * scale;
      x = clamp(x, Math.min(.5 * W, w / (2 * sx)), Math.max(.5 * W, W - w / (2 * sx)));
      y = clamp(y, Math.min(.5 * H, h / (2 * sy)), Math.max(.5 * H, H - h / (2 * sy)));
      tx = w / 2 - x * sx; ty = h / 2 - y * sy;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.fillStyle = '#091829'; c.fillRect(0, 0, w, h);
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = opts.quality === 2 && !grab && !tween ? 'high' : 'low';
      c.drawImage(terrain, tx, ty, W * sx, H * sy);
      grid();
      if (over >= 0) {
        c.save(); c.translate(tx, ty); c.scale(sx, sy);
        c.lineCap = 'round';
        for (const { a, b, path } of edges) {
          if ((s.regions[a]?.owner === over) !== (s.regions[b].owner === over)) line(path, '#fffff4ca', 1.2 / sx);
        }
        c.restore();
      }
      drawRoutes(); drawLabels();
    }

    function request(redraw = true) {
      dirty ||= redraw;
      if (!pending && !destroyed) pending = requestAnimationFrame(paint);
    }

    function paint(time) {
      pending = 0;
      if (!w || !h || destroyed) return;
      if (tween) {
        const t = opts.motion ? clamp((time - tween.start) / tween.duration) : 1;
        const f = 1 - (1 - t) ** 3;
        scale = mix(tween.scale, tween.z, f);
        x = mix(tween.x, tween.gx, f); y = mix(tween.y, tween.gy, f);
        if (t === 1) tween = null;
        dirty = true;
      }
      if (dirty || time - lastDraw > 33) {
        if (dirty) { drawScene(); dirty = false; }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(screen, 0, 0);
        if (opts.motion) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          for (const [k, d] of routeDots.entries()) {
            const t = (time / (4100 + k * 83) + k * .37) % 1;
            const px = mix(mix(d.from, d.midX, t), mix(d.midX, d.to, t), t);
            const py = mix(mix(d.start, d.midY, t), mix(d.midY, d.end, t), t);
            ctx.beginPath(); ctx.arc(px, py, 1.25 + .65 * d.t, 0, Math.PI * 2);
            ctx.fillStyle = d.color; ctx.fill();
          }
        }
        lastDraw = time;
      }
      if (tween || opts.motion && routeDots.length) request(false);
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      w = rect.width; h = rect.height;
      dpr = Math.min(devicePixelRatio || 1, opts.quality);
      if (!w || !h) return;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = screen.width = Math.round(w * dpr);
        canvas.height = screen.height = Math.round(h * dpr);
      }
      request();
    }

    function animate(z, gx, gy, duration) {
      tween = { x, y, scale, z, gx, gy, start: performance.now(), duration };
      callbacks.zoom?.(z);
      request();
    }

    function zoom(factor, px = w / 2, py = h / 2) {
      const z = clamp((tween?.z || scale) * factor, 1, 8);
      const delta = 1 - scale / z;
      animate(z, x + (px - w / 2) / sx * delta, y + (py - h / 2) / sy * delta, 230);
    }

    const events = new AbortController();
    function on(type, action) {
      canvas.addEventListener(type, action, { signal: events.signal, passive: false });
    }
    function hit(e, select) {
      const rect = canvas.getBoundingClientRect(), px = e.clientX - rect.left, py = e.clientY - rect.top;
      const gx = Math.floor((px - tx) / sx), gy = Math.floor((py - ty) / sy);
      const city = cityHits.find(p => Math.hypot(p.cx - px, p.cy - py) <= p.rad + 3);
      const label = nameHits.find(b => b.x <= px && b.x2 >= px && b.y <= py && b.y2 >= py);
      const region = city?.r || label || (gx >= 0 && gx < W && gy >= 0 && gy < H && s.regions[cells[gy * W + gx]]);
      const id = region ? region.owner : -1;
      const local = ['climate','resources','geographic'].includes(opts.mode);
      const rid = city?.r.id ?? label?.region ?? (local ? region?.id : null) ?? null;
      if (id !== over) { over = id; request(); }
      canvas.style.cursor = region ? 'pointer' : 'grab';
      if (select) {
        if (region) callbacks.select?.(region.owner, rid);
      } else callbacks.hover?.(region ? id : null, rid, e.clientX, e.clientY);
    }
    function leave() {
      if (over >= 0) { over = -1; request(); }
      callbacks.hover?.(null, null, 0, 0);
    }
    on('wheel', e => {
      e.preventDefault(); leave();
      const rect = canvas.getBoundingClientRect();
      zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -160, 160) * .0024), e.clientX - rect.left, e.clientY - rect.top);
    });
    on('pointerdown', e => {
      if (grab || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      grab = { pointer: e.pointerId, px: e.clientX, py: e.clientY, x, y, moved: false };
      if (tween) { tween = null; callbacks.zoom?.(scale); }
    });
    on('pointermove', e => {
      if (!grab) { hit(e, false); return; }
      if (e.pointerId !== grab.pointer) return;
      const dx = e.clientX - grab.px, dy = e.clientY - grab.py;
      if (!grab.moved && dx * dx + dy * dy < 16) return;
      if (!grab.moved) leave();
      grab.moved = true;
      x = grab.x - dx / sx; y = grab.y - dy / sy;
      canvas.style.cursor = 'grabbing'; request();
    });
    on('pointerup', e => {
      if (grab?.pointer !== e.pointerId) return;
      const moved = grab.moved;
      grab = null;
      if (!moved) hit(e, true);
      else { canvas.style.cursor = 'grab'; request(); }
    });
    on('pointercancel', () => { grab = null; leave(); });
    on('pointerleave', leave);
    canvas.style.touchAction = 'none';
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    function update(options) {
      Object.assign(opts, options);
      rebuild(); resize();
    }
    update({});
    return {
      update, zoom,
      home() { animate(1, W / 2, H / 2, 450); },
      focus(id, region = null) {
        const r = s.regions[region], p = spots[id];
        if (r?.owner === id) { animate(4.5, W * r.x, H * r.y, 550); return; }
        if (p?.area) animate(clamp(142 / Math.sqrt(p.area), 2.1, 4), p.x, p.y, 550);
      },
      destroy() {
        destroyed = true; observer.disconnect(); events.abort();
        cancelAnimationFrame(pending);
        terrain.width = screen.width = 0;
        raster = base = null;
      }
    };
  }

  // Sample the same relief shader as the atlas, without allocating a second viewer.
  function preview(canvas, geo) {
    const ctx = canvas.getContext('2d');
    canvas.width = W; canvas.height = H;
    const {base} = relief(geo, depthField(geo.cells), 1);
    ctx.putImageData(base, 0, 0);
    ctx.lineWidth = .75;
    for (const {a,b,path} of boundaries(geo.cells)) {
      if (a >= 0 && geo.regions[a].owner === geo.regions[b].owner) continue;
      ctx.strokeStyle = a < 0 ? '#99cadc98' : '#f8e6a3d8';
      ctx.stroke(path);
    }
  }
  globalThis.Atlas = { generate, create, preview };
})();
