// Coordinates from Prydwen + SilverPalace.gg (direct UE game data extract),
// projected onto the local 6144 × 4096 city crop. Preserves legacy IDs & aliases.
import fs from 'node:fs';

const read = name => JSON.parse(fs.readFileSync(new URL('./source/' + name, import.meta.url), 'utf8'));
const legacy = read('hideout-city.json').floors[0];
const ggOver = read('gg-overworld.json');
const locations = JSON.parse(fs.readFileSync(new URL('../src/data/locations.json', import.meta.url), 'utf8'));
const sewerPoints = locations
  .filter(loc => loc.kind === 'sewer')
  .flatMap(loc => loc.points.map(pt => [pt.fx * 6144, pt.fy * 4096, pt.cat]));

const categories = [
  'chest', 'goldMistletoe', 'canConch', 'quickElectrifiedCore', 'recyclableWhitesand',
  'cognitoSand', 'lostPackage', 'ounce', 'documents', 'cognitoPin', 'dungeon',
  'corruptingTide', 'shop', 'landmark', 'observation', 'balloon', 'mailbox', 'puzzle',
  'records', 'story', 'adversary', 'commission', 'crisis',
];

const used = new Set();
const aliases = {};
const cleanName = s =>
  typeof s === 'string'
    ? s.replace(/<\/?[a-zA-Z][^>]*>|<\/?>/g, '').replace(/\s+/g, ' ').trim() || undefined
    : undefined;

const places = read('prydwen-points.json').map(([key, worldX, worldY, name]) => {
  const [type, number] = key.split('-');
  const category = categories.indexOf(type);
  // One map pixel per 39.0625 world units. Translation fitted to shared landmarks.
  const x = worldX / 39.0625 + 618;
  const y = worldY / 39.0625 + 117;
  if (category < 0 || !(x > 0 && x < 6144 && y > 0 && y < 4096)) throw new Error(key);
  let nearest = 2;
  let id = (category + 1) * 1e12 + Number(number);
  for (const [old, group, fx, fy] of legacy) {
    if (group !== (category === 18 ? 7 : category) || used.has(old)) continue;
    const distance = Math.hypot(fx * 6144 - x, fy * 4096 - y);
    if (distance < nearest) {
      nearest = distance;
      id = old;
    }
  }
  if (!Number.isSafeInteger(id) || used.has(id)) throw new Error(key);
  used.add(id);
  const row = [id, category, +((x / 6144).toFixed(7)), +((y / 4096).toFixed(7))];
  const cleaned = cleanName(name);
  if (cleaned) row.push(cleaned);
  return row;
});

// SilverPalace.gg uses the same base image with 2048px padding on both axes.
// Keep a single marker where a chest is the reward of an existing puzzle.
const puzzleTypes = {
  'lighting-recalibration': 'Лампы',
  'wallborne-maze': 'Настенный лабиринт',
  'streetscape-recreation': 'Уличная сцена',
  'grid-shutdown': 'Отключение сети',
  'challenger-s-lockbox': 'Испытание с замком',
  'spinotrode-reactivation': 'Запуск спинотрода',
  'ruins-restoration': 'Восстановление руин',
};
const supplemental = read('gg-rewards.json').sort(([a], [b]) => Number(b in puzzleTypes) - Number(a in puzzleTypes));
for (const [kind, x, y, code] of supplemental) {
  const puzzle = kind in puzzleTypes;
  const near = places.find(([, cat, fx, fy]) => (cat === 0 || cat === 17)
    && Math.hypot(fx * 6144 - x, fy * 4096 - y) < 2);
  if (near) {
    if (puzzle) {
      near[1] = 17;
      near[4] = puzzleTypes[kind];
    }
    continue;
  }
  const id = (puzzle ? 51 : 50) * 1e12 + Number(code.replace(/^t/, ''));
  if (!Number.isSafeInteger(id) || used.has(id)) throw new Error(code);
  used.add(id);
  const row = [id, puzzle ? 17 : 0, +((x / 6144).toFixed(7)), +((y / 4096).toFixed(7))];
  if (puzzle) row.push(puzzleTypes[kind]);
  places.push(row);
}

// Collapse cross-source duplicates (including same-entity suffix pairs up to 20px
// and 9–22px unnamed/named Grid Shutdown & Spinotrode pairs).
for (const row of places.slice()) {
  const [id, cat, x, y, name] = row;
  if (id < 50e12) continue;
  const matches = places.filter(([old, type, fx, fy, oldName]) => {
    if (old >= 50e12) return false;
    const distance = Math.hypot((fx - x) * 6144, (fy - y) * 4096);
    if (cat === 0 && type === 15) return id - 50e12 === old % 1e12 && distance < 0.5;
    if (cat === type && distance <= 8) return true;
    if (cat === type && cat !== 14 && id % 1e7 === old % 1e7 && distance <= 20) return true;
    if (cat === 17 && type === 17 && Boolean(name) && !oldName && distance <= 22) return true;
    return false;
  });
  if (matches.length !== 1) continue;
  const original = matches[0];
  if (name) original[4] = name;
  aliases[id] = original[0];
  places.splice(places.indexOf(row), 1);
}

// Remove underground sewer-only markers leaked onto the street map from Prydwen
// (they live cleanly inside src/data/locations.json under each sewer floorplan).
for (const row of places.slice()) {
  const [, cat, fx, fy] = row;
  if (cat !== 0 && cat !== 6 && cat !== 8 && cat !== 17) continue;
  const x = fx * 6144, y = fy * 4096;
  const inSewer = sewerPoints.some(([sx, sy]) => Math.hypot(sx - x, sy - y) <= 4);
  if (!inSewer) continue;
  const inOverworld = ggOver.some(([, gx, gy]) => Math.hypot(gx - x, gy - y) <= 6);
  if (!inOverworld) {
    places.splice(places.indexOf(row), 1);
  }
}

// Replace inaccurate Prydwen dungeons (cat=10) with SilverPalace.gg's exact 5 Collective Nightmares.
for (const row of places.slice()) {
  if (row[1] === 10) places.splice(places.indexOf(row), 1);
}

// Replace Prydwen observations (cat=14) with SilverPalace.gg's exact 129 Streetside Gossips,
// preserving existing IDs where coordinates match within 8px.
const oldObs = [];
for (const row of places.slice()) {
  if (row[1] === 14) {
    oldObs.push(row);
    places.splice(places.indexOf(row), 1);
  }
}

// Enrich existing overworld chests, documents, and records with exact game subtypes/names.
const chestTypes = {
  chest1: 'Обычный сундук',
  chest2: 'Изысканный сундук',
  chest3: 'Великолепный сундук',
  'festive-chest': 'Праздничный сундук',
};
for (const [kind, gx, gy, gid, rawGname] of ggOver) {
  const gname = cleanName(rawGname);
  if (kind in chestTypes) {
    const gidNum = Number(String(gid ?? '').replace(/\D+/g, ''));
    const candidates = places
      .filter(([pid, cat, fx, fy]) => cat === 0 && (
        Math.hypot(fx * 6144 - gx, fy * 4096 - gy) <= 8 ||
        (gidNum > 0 && pid % 1e7 === gidNum && Math.hypot(fx * 6144 - gx, fy * 4096 - gy) <= 20)
      ))
      .map((row) => ({
        row,
        exactId: gidNum > 0 && row[0] % 1e7 === gidNum,
        dist: Math.hypot(row[2] * 6144 - gx, row[3] * 4096 - gy),
      }))
      .sort((a, b) =>
        a.exactId !== b.exactId ? (a.exactId ? -1 : 1) :
        Boolean(a.row[4]) !== Boolean(b.row[4]) ? (a.row[4] ? 1 : -1) :
        a.dist - b.dist,
      );
    const near = candidates[0]?.row;
    if (near && !near[4]) near[4] = chestTypes[kind];
  } else if (kind === 'document' && gname) {
    const near = places
      .filter(([, cat, fx, fy]) => cat === 8 && Math.hypot(fx * 6144 - gx, fy * 4096 - gy) <= 6)
      .sort((a, b) => Math.hypot(a[2] * 6144 - gx, a[3] * 4096 - gy) - Math.hypot(b[2] * 6144 - gx, b[3] * 4096 - gy))[0];
    if (near && !near[4]) near[4] = gname;
  } else if (kind === 'record' && gname) {
    const near = places
      .filter(([, cat, fx, fy]) => cat === 18 && Math.hypot(fx * 6144 - gx, fy * 4096 - gy) <= 6)
      .sort((a, b) => Math.hypot(a[2] * 6144 - gx, a[3] * 4096 - gy) - Math.hypot(b[2] * 6144 - gx, b[3] * 4096 - gy))[0];
    if (near && !near[4]) near[4] = gname;
  }
}

function numericId(prefix, rawId) {
  const digits = String(rawId).replace(/\D+/g, '');
  let id = prefix * 1e12 + Number(digits || '0');
  while (used.has(id)) id += 1;
  used.add(id);
  return id;
}

// Merge exact game-table categories from gg-overworld.json:
// - boss (cat=11): add Contamination Clearance (36) + Rescue Hostages (6) alongside Corrupting Tide (4)
// - dungeon (cat=10): 5 exact Collective Nightmares
// - shop (cat=12): all 43 real shops (preserving Gelato & Chill ID)
// - observation (cat=14): all 129 Streetside Gossips (preserving matched IDs)
// - adversary (cat=20): 12 Perilous Personage world bosses
// - commission (cat=21): 16 Casual Commissions (Voltacell, Feline, Equestrian)
// - crisis (cat=22): 4 Crisis Resolved (Joint Patrol, Special Response)
const extraLabels = {
  'contamination-clearance': [11, 53, 'Зачистка заражённой области'],
  'rescue-hostages': [11, 53, 'Спасение заложников'],
  'collective-nightmares': [10, 54, 'Всеобщий кошмар'],
  'powerful-adversary': [20, 55, null],
  'voltacell-containment': [21, 56, 'Поимка энергоклетки'],
  'feline-breakout': [21, 56, 'Побег кошек'],
  'royal-equestrian-tournament': [21, 56, 'Королевский конный турнир'],
  'joint-patrol': [22, 57, 'Совместный патруль'],
  'special-response': [22, 57, 'Особое реагирование'],
};

const usedOldObs = new Set();
for (const [kind, gx, gy, gid, rawGname] of ggOver) {
  const gname = cleanName(rawGname);
  if (kind === 'corrupting-tide') {
    const near = places.find(([, cat, fx, fy]) => cat === 11 && Math.hypot(fx * 6144 - gx, fy * 4096 - gy) <= 8);
    if (near && !near[4]) near[4] = 'Волна скверны';
    continue;
  }
  if (kind in extraLabels) {
    const [catIdx, prefix, ruName] = extraLabels[kind];
    const id = numericId(prefix, gid);
    const row = [id, catIdx, +((gx / 6144).toFixed(7)), +((gy / 4096).toFixed(7))];
    const label = kind === 'collective-nightmares' ? (gname || ruName) : ruName;
    if (label) row.push(label);
    places.push(row);
    continue;
  }
  if (kind === 'shop') {
    const near = places.find(([, cat, fx, fy]) => cat === 12 && Math.hypot(fx * 6144 - gx, fy * 4096 - gy) <= 8);
    if (near) {
      if (gname && !near[4]) near[4] = gname;
      continue;
    }
    const id = numericId(58, gid);
    const row = [id, 12, +((gx / 6144).toFixed(7)), +((gy / 4096).toFixed(7))];
    if (gname) row.push(gname);
    places.push(row);
    continue;
  }
  if (kind === 'streetside-gossip') {
    let reuseId = null;
    let bestD = 8;
    for (const old of oldObs) {
      if (usedOldObs.has(old[0])) continue;
      const d = Math.hypot(old[2] * 6144 - gx, old[3] * 4096 - gy);
      if (d < bestD) { bestD = d; reuseId = old[0]; }
    }
    if (reuseId !== null) usedOldObs.add(reuseId);
    const id = reuseId !== null ? reuseId : numericId(59, gid);
    const row = [id, 14, +((gx / 6144).toFixed(7)), +((gy / 4096).toFixed(7))];
    if (gname) row.push(gname);
    places.push(row);
  }
}

// Roof cache observed with the search prompt and a separate currency receipt.
places.push([52000000000001, 0, +((2275 / 6144).toFixed(7)), +((2630 / 4096).toFixed(7)), 'Тайник на крыше']);

fs.writeFileSync(new URL('../src/data/aliases.json', import.meta.url), JSON.stringify(aliases));
fs.writeFileSync(new URL('../src/data/places.json', import.meta.url), JSON.stringify(places));

const summary = {};
for (const r of places) summary[categories[r[1]]] = (summary[categories[r[1]]] || 0) + 1;
console.log(places.length, 'меток, сохранено ID', places.filter(([id]) => id < 1e12).length, 'алиасов', Object.keys(aliases).length);
console.log(summary);
