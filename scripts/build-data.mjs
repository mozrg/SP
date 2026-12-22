// Coordinates from https://www.prydwen.gg/silver-palace/map, projected onto
// the local 6144 × 4096 city crop. Preserve old IDs only for close matches.
import fs from 'node:fs';

const read = name => JSON.parse(fs.readFileSync(new URL('./source/' + name, import.meta.url), 'utf8'));
const legacy = read('hideout-city.json').floors[0];
const categories = [
  'chest', 'goldMistletoe', 'canConch', 'quickElectrifiedCore', 'recyclableWhitesand',
  'cognitoSand', 'lostPackage', 'ounce', 'documents', 'cognitoPin', 'dungeon',
  'corruptingTide', 'shop', 'landmark', 'observation', 'balloon', 'mailbox', 'puzzle',
  'records', 'story',
];
const used = new Set();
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
  if (name) row.push(name);
  return row;
});
// SilverPalace.gg uses the same base image with 2048px padding on both axes.
// Keep a single marker where a chest is the reward of an existing puzzle.
const types = {
  'lighting-recalibration': 'Лампы',
  'wallborne-maze': 'Настенный лабиринт',
  'streetscape-recreation': 'Уличная сцена',
  'grid-shutdown': 'Отключение сети',
  'challenger-s-lockbox': 'Испытание с замком',
  'spinotrode-reactivation': 'Запуск спинотрода',
  'ruins-restoration': 'Восстановление руин',
};
const supplemental = read('gg-rewards.json').sort(([a],[b]) => Number(b in types)-Number(a in types));
for (const [kind, x, y, code] of supplemental) {
  const puzzle = kind in types;
  const near = places.find(([, cat, fx, fy]) => (cat === 0 || cat === 17)
    && Math.hypot(fx*6144-x, fy*4096-y) < 2);
  if (near) {
    if (puzzle) {
      near[1] = 17;
      near[4] = types[kind];
    }
    continue;
  }
  const id = (puzzle ? 51 : 50)*1e12 + Number(code.replace(/^t/, ''));
  if (!Number.isSafeInteger(id) || used.has(id)) throw new Error(code);
  used.add(id);
  const row = [id, puzzle ? 17 : 0, x/6144, y/4096];
  if (puzzle) row.push(types[kind]);
  places.push(row);
}
// Collapse cross-source duplicates only after assigning the original stable IDs.
const aliases = {};
for (const row of places.slice()) {
  const [id, cat, x, y, name] = row;
  if (id < 50e12) continue;
  const matches = places.filter(([old, type, fx, fy]) => {
    if (old >= 50e12) return false;
    const distance = Math.hypot((fx-x)*6144, (fy-y)*4096);
    // The rewards export includes the loot for each balloon as a chest.
    // Require both the source number and the exact position to agree.
    if (cat === 0 && type === 15) return id - 50e12 === old % 1e12 && distance < .5;
    return cat === type && distance <= 8;
  });
  if (matches.length !== 1) continue;
  const original = matches[0];
  if (name) original[4] = name;
  aliases[id] = original[0];
  places.splice(places.indexOf(row), 1);
}
// Roof cache observed with the search prompt and a separate currency receipt.
places.push([52000000000001, 0, 2275/6144, 2630/4096, 'Тайник на крыше']);
fs.writeFileSync(new URL('../src/data/aliases.json', import.meta.url), JSON.stringify(aliases));
fs.writeFileSync(new URL('../src/data/places.json', import.meta.url), JSON.stringify(places));
console.log(places.length, 'меток, сохранено ID', places.filter(([id]) => id < 1e12).length);
