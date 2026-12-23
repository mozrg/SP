import { discovery, mergeDiscoveries, migrateLegacyDiscoveries, storeDiscoveries } from './discoveries';
import { buildCatalog, type RawPlaceRow } from './atlas';
import rawPlaces from '../data/places.json';
import { expect, test } from 'vitest';
import type { Place } from './atlas';
import { LOCATION_BY_ID, getDistrictSewers } from '../data/locations';
import {
  findManualIndoorMarkTarget,
  findManualMarkTarget,
  hasNearbyIndoorPoint,
  matchDelayedPickup,
  matchIndoorPickup,
  matchPickup,
  matchPickupWithTrail,
} from './pickup';

const make = (x: number, cat = 'chest') => ({ fx: x / 6144, fy: .5, cat } as Place);
const one = make(200);
const two = make(212);
test('matches by category and distance', () => {
  expect(matchPickup([make(201, 'crate'), one, two], 'chest', 201, 2048)).toBe(one);
  expect(matchPickup([one, two], 'chest', 211, 2048)).toBe(two);
});
test('rejects uncertain locations', () => {
  expect(matchPickup([one, two], 'chest', 205, 2048)).toBeNull();
  expect(matchPickup([one], 'chest', 200, 2085)).toBeNull();
  expect(matchPickup([one], 'chest', NaN, 2048)).toBeNull();
});

test('a puzzle reward is a single find even if the UI says open chest', () => {
  const reward = make(3267, 'puzzle');
  expect(matchPickup([reward, make(3271, 'document')], 'chest', 3271, 2048)).toBe(reward);
  expect(matchPickup([reward, make(3273)], 'chest', 3271, 2048)).toBeNull();
});

test('matches resources and rejects ambiguous generic interactions', () => {
  const resource = { ...make(200, 'whitesand'), category: { group: 'resources' } } as Place;
  const nearby = { ...make(207, 'gold-mistletoe'), category: { group: 'resources' } } as Place;
  expect(matchPickup([resource, nearby], 'interact', 204, 2048)).toBeNull();
  expect(matchPickup([resource, nearby], 'whitesand', 204, 2048)).toBe(resource);
  expect(matchPickup([resource, nearby], 'interact', 200, 2048)).toBe(resource);
  expect(matchPickup([resource], 'interact', 216, 2048)).toBeNull();
});

test('records an unlisted safe once, without inventing a nearby chest or an unnamed item', () => {
  const rows = (rawPlaces as RawPlaceRow[]).filter(row => row[0] < 50e12);
  const places = buildCatalog(rows);
  const safe = discovery(places, 'chest', 3618, 2077);
  expect(safe).not.toBeNull();
  const updated = buildCatalog([...rows, safe!]);
  expect(matchPickup(updated, 'chest', 3619, 2078)?.id).toBe(safe![0]);
  expect(discovery(updated, 'chest', 3620, 2078)).toBeNull();
  expect(discovery(places, 'interact', 3618, 2077)).toBeNull();
  expect(discovery(places, 'chest', 3271, 1943)).toBeNull();
});

test('matches both packages, the lamp puzzle and the safe from the supplied frames', () => {
  const rows = rawPlaces as RawPlaceRow[];
  const places = buildCatalog(rows);
  expect(matchPickup(places, 'lost-package', 3143, 1772)?.id).toBe(310006);
  expect(matchPickup(places, 'lost-package', 3681, 2043)?.id).toBe(405001);
  expect(matchPickup(places, 'puzzle-reward', 3260, 1705)?.rawName).toBe('Лампы');
  expect(matchPickup(places, 'puzzle-reward', 3619, 2077)).toBeNull();
  const safe = matchPickup(places, 'chest', 3619, 2077);
  expect(safe?.cat).toBe('chest');
  const saved: RawPlaceRow = [100000000000001, 0, 3619/6144, 2077/4096];
  const merged = mergeDiscoveries(rows, [saved]);
  expect(merged).toHaveLength(rows.length);
  expect(matchPickup(buildCatalog(merged), 'chest', 3619, 2077)?.id).toBe(saved[0]);
});

test('treats the same object from two sources as one candidate', () => {
  const at = (id: number, x: number) =>
    ({ id, cat: 'chest', fx: x / 6144, fy: 0.5, category: { group: 'collectibles' } }) as never;
  expect(matchPickup([at(1, 1000), at(51e12, 1001)], 'chest', 1000, 2048)).not.toBeNull();
  expect(matchPickup([at(1, 1000), at(2, 1001)], 'chest', 1000, 2048)).toBeNull();
});
test('matches rewards separately from adjacent interactions in the recording', () => {
  const places = buildCatalog(rawPlaces as RawPlaceRow[]);
  expect(matchPickup(places, 'puzzle-reward', 2152, 2481)?.rawName).toBe('Уличная сцена');
  expect(matchPickup(places, 'cache', 2275, 2630)?.id).toBe(52000000000001);
  expect(matchPickup(places, 'cache', 2250, 2620)).toBeNull();
  expect(matchPickup(places, 'puzzle-reward', 2066, 2610)?.id).toBe(800111033);
});

test('separates the balloon and the adjacent grid puzzle in the two recordings', () => {
  const places = buildCatalog(rawPlaces as RawPlaceRow[]);
  expect(matchPickup(places, 'small-reward', 2392, 2333)?.id).toBe(301003);
  expect(matchPickup(places, 'chest', 2397, 2337)?.rawName).toBe('Отключение сети');
  expect(matchPickup(places, 'small-reward', 2157, 2989)?.id).toBe(300103);
  expect(matchPickup(places, 'small-reward', 1957, 2333)?.id).toBe(800111043);
  expect(matchPickup(places, 'small-reward', 1845, 2324)?.id).toBe(800111042);
  expect(matchPickup(places, 'chest', 2157, 2989)).toBeNull();
  expect(discovery(places, 'small-reward', 2157, 3100)).toBeNull();
});

test('completion receipts match the wall mazes and lockboxes locally', () => {
  const places = buildCatalog(rawPlaces as RawPlaceRow[]);
  for (const [x, y] of [[2508, 2962], [2612, 3353], [3666, 2648], [2186, 2595]]) {
    expect(matchPickup(places, 'task-reward', x, y)?.rawName).toBe('Настенный лабиринт');
    expect(matchPickup(places, 'lock-reward', x, y)).toBeNull();
  }
  for (const [x, y] of [[3876, 2426], [2478, 3030]]) {
    expect(matchPickup(places, 'lock-reward', x, y)?.rawName).toBe('Испытание с замком');
  }
});

test('a late parcel notification matches via trail without inventing a duplicate marker', () => {
  const places = buildCatalog(rawPlaces as RawPlaceRow[]);
  expect(matchPickup(places, 'parcel-retry', 1749, 2869)?.id).toBe(411002);
  expect(matchPickup(places, 'parcel-retry', 2422, 2842)?.id).toBe(1500401011);
  // 28 px away still resolves the real parcel directly, and 45 px away resolves via trail fallback.
  expect(matchPickup(places, 'parcel-retry', 1726, 2878)?.id).toBe(411002);
  expect(matchPickup(places, 'parcel-retry', 1705, 2885)).toBeNull();
  expect(matchPickupWithTrail(places, 'parcel-retry', 1705, 2885, 1749, 2869)?.id).toBe(411002);
  expect(discovery(places, 'parcel-retry', 1726, 2878)).toBeNull();
});

test('generic prompts do not collect a package, chest, puzzle or balloon by proximity', () => {
  const places = buildCatalog(rawPlaces as RawPlaceRow[]);
  for (const [x, y] of [[2090, 3021], [2443, 2393], [2508, 2962], [2392, 2333]]) {
    expect(matchPickup(places, 'interact', x, y)).toBeNull();
  }
  expect(matchPickup(places, 'nearby', 2443, 2393)?.cat).toBe('chest');
  expect(matchPickup(places, 'nearby', 2392, 2333)).toBeNull(); // Two plausible targets.
  expect(matchPickup(places, 'lost-package', 2084, 3015)?.id).toBe(100050);
});

test('matches mailboxes on +10 small-reward and combat chests on task-reward', () => {
  const mailbox = make(400, 'mailbox');
  expect(matchPickup([mailbox], 'small-reward', 403, 2048)).toBe(mailbox);
  const chest = make(600, 'chest');
  const puzzle = make(604, 'puzzle');
  expect(matchPickup([chest], 'task-reward', 602, 2048)).toBe(chest);
  expect(matchPickup([chest, puzzle], 'task-reward', 602, 2048)).toBe(puzzle);
});

test('matches underground sewer points and prioritizes active floor in stacked chambers', () => {
  const toroid = LOCATION_BY_ID['sewer-central-toroid'];
  expect(toroid.points.length).toBeGreaterThan(100);
  const chest = toroid.points.find((p) => p.id === 'sewer-central-toroid:111653')!;
  expect(chest.floors).toEqual(['11601', '11602']);
  const cx = chest.fx * 6144;
  const cy = chest.fy * 4096;
  expect(hasNearbyIndoorPoint(toroid.points, cx, cy, 35)).toBe(true);
  expect(hasNearbyIndoorPoint(toroid.points, 2045.8, 2660.4, 35)).toBe(false);
  expect(matchIndoorPickup(toroid.points, 'chest', cx + 2, cy - 1, '11601')?.id).toBe(chest.id);
  expect(matchIndoorPickup(toroid.points, 'nearby', cx + 2, cy - 1, '11601')?.id).toBe(chest.id);
  expect(matchIndoorPickup(toroid.points, 'interact', cx + 2, cy - 1, '11601')).toBeNull();
});

test('collapsed Grid Shutdown puzzle keeps its canonical ID and Russian name', () => {
  const places = buildCatalog(rawPlaces as RawPlaceRow[]);
  const grid = places.find((p) => p.id === 800111004)!;
  expect(grid.rawName).toBe('Отключение сети');
  expect(places.find((p) => p.id === 51000011241002)).toBeUndefined();
  expect(matchPickup(places, 'puzzle-reward', 1988, 2752)?.id).toBe(800111004);
});

test('ignores long-ago found neighbors while absorbing recent duplicate toasts', () => {
  const a = { ...make(300, 'chest'), id: 1 } as Place;
  const b = { ...make(308, 'chest'), id: 2 } as Place;
  // Without found state, standing at 305 is ambiguous between 300 and 308.
  expect(matchPickup([a, b], 'chest', 305, 2048)).toBeNull();
  // Once chest A was found long ago, collecting adjacent chest B resolves immediately!
  expect(matchPickup([a, b], 'chest', 305, 2048, { found: new Set([1]) })?.id).toBe(2);
  // If chest A was JUST found (<6s ago), repeated toast at 302 still returns A (absorbed, never jumps to B).
  expect(
    matchPickup([a, b], 'chest', 302, 2048, { found: new Set([1]), recentFound: new Set([1]) })?.id,
  ).toBe(1);
});

test('matches banner-reward for Contamination Clearance, fast safes, combat chests, and multi-point trail', () => {
  const places = buildCatalog(rawPlaces as RawPlaceRow[]);
  // Exact screenshot coordinates (3152, 1682) right after clearing Зачистка заражённой области № 17!
  const clearance = matchPickup(places, 'banner-reward', 3152, 1682);
  expect(clearance?.id).toBe(53000011130403);
  expect(clearance?.cat).toBe('boss');

  // Fast-opened safe without explicit Safe prompt still matches Испытание с замком via banner-reward!
  expect(matchPickup(places, 'banner-reward', 3876, 2426)?.rawName).toBe('Испытание с замком');

  // Opening a combat-spawned reward chest near a Зачистка marks the combat event!
  expect(matchPickup(places, 'chest', 3152, 1682)?.id).toBe(53000011130403);

  // Unclassified live Coins+Reputation loot-reward marks a fast-opened chest or nearby challenge!
  expect(matchPickup(places, 'loot-reward', 3152, 1682)?.id).toBe(53000011130403);

  // Multi-point horse/sprint trail catches Lost Package #411002 even 85 px down the street!
  expect(
    matchPickupWithTrail(places, 'lost-package', 1665, 2895, [[1710, 2882], [1749, 2869]])?.id,
  ).toBe(411002);
});

test('matches new challenge categories on task-reward and migrates legacy fake discoveries', () => {
  const places = buildCatalog(rawPlaces as RawPlaceRow[]);
  const adversary = places.find((p) => p.cat === 'adversary')!;
  const commission = places.find((p) => p.cat === 'commission')!;
  expect(matchPickup(places, 'task-reward', adversary.fx * 6144 + 8, adversary.fy * 4096)?.id).toBe(adversary.id);
  expect(matchPickup(places, 'task-reward', commission.fx * 6144 + 8, commission.fy * 4096)?.id).toBe(commission.id);

  // Simulate an old v1.2.x fake discovery sitting 18 px next to real lost-package #310006.
  const realPkg = places.find((p) => p.id === 310006)!;
  const fakeId = 100_000_000_000_001;
  const fakeRow: RawPlaceRow = [fakeId, realPkg.category.sourceIndex, (realPkg.fx * 6144 + 18) / 6144, realPkg.fy];
  const map = new Map<string, string>();
  const origLocalStorage = globalThis.localStorage;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => map.set(k, v),
      removeItem: (k: string) => map.delete(k),
    },
  });
  try {
    storeDiscoveries([fakeRow]);
    const res = migrateLegacyDiscoveries(places, new Set([fakeId]), new Set());
    expect(res?.migrated).toBe(1);
    expect(res?.found.has(310006)).toBe(true);
    expect(res?.found.has(fakeId)).toBe(false);
    expect(map.has('silvernia-discoveries:v1')).toBe(false);
  } finally {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: origLocalStorage });
  }
});

test('matches sewer search caches, ounces, boss arenas and Cognito Pins in Meadow sewer', () => {
  const meadow = LOCATION_BY_ID['sewer-meadow'];
  const ounce = meadow.points.find((p) => p.cat === 'ounce')!;
  const boss = meadow.points.find((p) => p.cat === 'boss')!;
  const pin = meadow.points.find((p) => p.cat === 'teleporter')!;
  expect(matchIndoorPickup(meadow.points, 'cache', ounce.fx * 6144 + 2, ounce.fy * 4096 - 1, '11901')?.id).toBe(ounce.id);
  expect(matchIndoorPickup(meadow.points, 'ounce', ounce.fx * 6144 + 2, ounce.fy * 4096 - 1, '11901')?.id).toBe(ounce.id);
  expect(matchIndoorPickup(meadow.points, 'task-reward', boss.fx * 6144 + 32, boss.fy * 4096, '11901')?.id).toBe(boss.id);
  expect(matchIndoorPickup(meadow.points, 'teleporter', pin.fx * 6144 + 10, pin.fy * 4096, '11901')?.id).toBe(pin.id);
  const places = buildCatalog(rawPlaces as RawPlaceRow[]);
  expect(discovery(places, 'ounce', 3433, 968)).toBeNull();
  expect(discovery(places, 'teleporter', 3433, 968)).toBeNull();
});

test('rescues delayed lag rewards via F-press action spots and passive lag trail without false chest hits', () => {
  const places = buildCatalog(rawPlaces as RawPlaceRow[]);
  // Real 24:42 -> 24:52 lag incident: chest #800108024 opened at (1759, 1025),
  // delayed small-reward appeared 10s later when player had walked away to (1752, 981).
  expect(matchPickup(places, 'small-reward', 1752, 981)).toBeNull();
  expect(
    matchPickupWithTrail(places, 'small-reward', 1752, 981, [[1755, 996], [1759, 1025]])?.id,
  ).toBe(800108024);

  // Passive long lag trail rescues a balloon popped in flight (e.g. #308006 at 1994, 717)
  // even 10-15s later, without falsely marking an unopened chest merely walked past!
  expect(matchDelayedPickup(places, 'small-reward', [[1759, 1025]])).toBeNull();
  expect(matchDelayedPickup(places, 'small-reward', [[1990, 715]])?.id).toBe(308006);
  expect(matchDelayedPickup(places, 'lost-package', [[1749, 2869]])?.id).toBe(411002);
});

test('deduplicated cross-source markers, vault-room back-to-back chests, full-screen documents, and records', () => {
  const places = buildCatalog(rawPlaces as RawPlaceRow[]);

  // User screenshot: chest #1500108007 at (1744, 853) merged duplicate #50000000108007 and kept its subtype.
  expect(places.find((p) => p.id === 50000000108007)).toBeUndefined();
  const shotChest = matchPickup(places, 'chest', 1741, 850);
  expect(shotChest?.id).toBe(1500108007);
  expect(shotChest?.rawName).toBe('Изысканный сундук');

  // Spinotrode puzzle #800105043 merged cross-source duplicate #51000011214601.
  expect(places.find((p) => p.id === 51000011214601)).toBeUndefined();
  expect(places.find((p) => p.id === 800105043)?.rawName).toBe('Запуск спинотрода');

  // Vault room at 13:14 -> 13:18 -> 13:22: 3 real chests 8-10 px apart open sequentially without blocking each other.
  const c1 = matchPickup(places, 'chest', 4134, 1500);
  expect(c1?.id).toBe(1000000102000);
  // 4s later, c1 is outside the 2.2s recentFound window so c2 matches cleanly even standing between c1 and c2.
  const c2 = matchPickup(places, 'chest', 4137, 1504, { found: new Set([1000000102000]) });
  expect(c2?.id).toBe(1000000102025);
  // 4s later, c3 matches cleanly with c1 and c2 marked found.
  const c3 = matchPickup(places, 'chest', 4132, 1511, {
    found: new Set([1000000102000, 1000000102025]),
  });
  expect(c3?.id).toBe(1000000104010);

  // Full-screen document reading (09:59 Letter in the Corner) matches only documents within 16 px.
  expect(matchPickup(places, 'document-read', 3961, 1283)?.id).toBe(40001);
  expect(matchPickup(places, 'document-read', 1741, 850)).toBeNull();

  // Audio record (10:12 Magnetic Cymatics: Scent of Death) matches cleanly on scrolled OCR 'record'.
  expect(matchPickup(places, 'record', 3980, 1282)?.id).toBe(104056);
});

test('manual F8 mark hotkey picks closest uncollected marker right under player (outdoors & sewers)', () => {
  const places = buildCatalog(rawPlaces as RawPlaceRow[]);
  const found = new Set<number>();

  // Standing between two adjacent vault chests (8 px apart) — F8 marks the closest one immediately!
  const first = findManualMarkTarget(places, 4135, 1501, found);
  expect(first?.id).toBe(1000000102000);
  found.add(first!.id);

  // Pressing F8 again right next to the second chest marks it immediately!
  const second = findManualMarkTarget(places, 4138, 1506, found);
  expect(second?.id).toBe(1000000102025);
  found.add(second!.id);

  // Pressing F8 near the third chest marks it immediately!
  const third = findManualMarkTarget(places, 4131, 1512, found);
  expect(third?.id).toBe(1000000104010);

  // Standing far away from any marker returns null (no accidental false mark).
  expect(findManualMarkTarget(places, 50, 50, found)).toBeNull();

  // Underground sewer manual mark picks closest uncollected point on the active floor.
  const toroid = LOCATION_BY_ID['sewer-central-toroid'];
  const sewerChest = toroid.points.find((p) => p.id === 'sewer-central-toroid:111653')!;
  const indoorFound = new Set<string>();
  expect(
    findManualIndoorMarkTarget(
      toroid.points,
      sewerChest.fx * 6144 + 3,
      sewerChest.fy * 4096 - 2,
      indoorFound,
      '11601',
    )?.id,
  ).toBe(sewerChest.id);
});

test('strips rich-text tags from documents, disambiguates twin balcony chests, protects commissions, and links district sewers', () => {
  const places = buildCatalog(rawPlaces as RawPlaceRow[]);

  // 1. Zero raw HTML/UE markup tags in any title or rawName across all 1,492 markers.
  for (const p of places) {
    expect(p.title).not.toMatch(/[<>]/);
    if (p.rawName) expect(p.rawName).not.toMatch(/[<>]/);
  }
  const handbook = places.find((p) => p.id === 1500040097)!;
  expect(handbook.title).toBe('Справочник Общества изучения невероятных новостей');
  expect(handbook.rawName).toBe('Unbelievable News Research Society Handbook');

  // 2. Balcony twin chests (28:00 in video): 1000000109016 (Basic, 4158,2436) and 1000000109049 (Fine, 4157,2445).
  // Standing equidistant at (4167, 2441): rich reward (x20 Rep) cleanly picks the Fine Chest first!
  const fineHit = matchPickup(places, 'loot-rich', 4167, 2441);
  expect(fineHit?.id).toBe(1000000109049);
  // Second reward (x10 Rep) cleanly picks the Basic Chest with the Fine Chest already found!
  const basicHit = matchPickup(places, 'small-reward', 4167, 2441, {
    found: new Set([1000000109049]),
  });
  expect(basicHit?.id).toBe(1000000109016);

  // 3. Center Получено banner (15:16 Кошачий побег at 4514, 2367) must NOT falsely steal Basic Chest #800109015 (4530, 2351).
  expect(matchPickup(places, 'banner-reward', 4514, 2367)).toBeNull();
  const catCommission = places.find((p) => p.cat === 'commission' && p.rawName === 'Побег кошек' && p.district === 'south-church');
  if (catCommission) {
    expect(
      matchDelayedPickup(places, 'banner-reward', [[catCommission.fx * 6144 + 4, catCommission.fy * 4096 - 4]])?.id,
    ).toBe(catCommission.id);
  }

  // 4. South Church Quarter exposes sewer-south-church-quarter with its 6 underground chests (4 Basic + 2 Fine)
  //    and exact real street entrances (4281, 2281) & (3939, 2430), plus indoor combination safes match lock-reward!
  const scSewers = getDistrictSewers('south-church');
  expect(scSewers.map((s) => s.id)).toContain('sewer-south-church-quarter');
  const scSewerChests = scSewers[0].points.filter((pt) => pt.cat === 'chest');
  expect(scSewerChests.length).toBe(6);
  expect(scSewers[0].entrances?.length).toBe(2);
  expect(Math.round(scSewers[0].fx * 6144)).toBe(4281);
  expect(Math.round(scSewers[0].fy * 4096)).toBe(2281);
  const safeChest = scSewers[0].points.find((pt) => pt.id === 'sewer-south-church-quarter:109075')!;
  expect(
    matchIndoorPickup(scSewers[0].points, 'lock-reward', safeChest.fx * 6144 + 4, safeChest.fy * 4096 - 3, '11701')?.id,
  ).toBe(safeChest.id);
});

test('auto-marks Streetside Gossips via ounce reward, dark reading screen, interact F, and co-located stacks', () => {
  const places = buildCatalog(rawPlaces as RawPlaceRow[]);

  // Single Streetside Gossip (e.g. "Bank Administration Regulations") marks on ounce (Унции x1000),
  // document-read (dark screen), observation OCR, and widened F-interact (up to 22 px).
  const bankReg = places.find((p) => p.cat === 'observation' && p.rawName === 'Bank Administration Regulations')!;
  const bx = bankReg.fx * 6144;
  const by = bankReg.fy * 4096;
  expect(matchPickup(places, 'ounce', bx + 12, by - 8)?.id).toBe(bankReg.id);
  expect(matchPickup(places, 'document-read', bx + 10, by - 5)?.id).toBe(bankReg.id);
  expect(matchPickup(places, 'interact', bx + 16, by)?.id).toBe(bankReg.id);
  expect(matchPickup(places, 'observation', bx + 15, by + 10)?.id).toBe(bankReg.id);

  // Exact 0.0 px stacked Streetside Gossip pair marks #1, absorbs duplicate during recentFound, then marks #2!
  const obsList = places.filter((p) => p.cat === 'observation');
  let pairA: Place | null = null;
  let pairB: Place | null = null;
  for (let i = 0; i < obsList.length && !pairA; i++) {
    for (let j = i + 1; j < obsList.length; j++) {
      const d = Math.hypot((obsList[i].fx - obsList[j].fx) * 6144, (obsList[i].fy - obsList[j].fy) * 4096);
      if (d < 0.5) {
        pairA = obsList[i];
        pairB = obsList[j];
        break;
      }
    }
  }
  expect(pairA).not.toBeNull();
  expect(pairB).not.toBeNull();
  const px = pairA!.fx * 6144;
  const py = pairA!.fy * 4096;
  const hit1 = matchPickup(places, 'ounce', px + 3, py - 2);
  expect(hit1?.id).toBe(pairA!.id);
  // Duplicate frame within recentFound returns pairA (absorbed, never jumps to pairB).
  expect(
    matchPickup(places, 'ounce', px + 3, py - 2, {
      found: new Set([pairA!.id]),
      recentFound: new Set([pairA!.id]),
    })?.id,
  ).toBe(pairA!.id);
  // Second inspection after recentFound clears marks pairB immediately!
  expect(
    matchPickup(places, 'ounce', px + 3, py - 2, {
      found: new Set([pairA!.id]),
    })?.id,
  ).toBe(pairB!.id);
});

test('auto-marks co-located resource clusters, Collective Nightmares, and stacked sewer ounces', () => {
  const places = buildCatalog(rawPlaces as RawPlaceRow[]);

  // Co-located Electrified Core cluster (<= 6 px): marks first, absorbs duplicate, then marks second.
  const cores = places.filter((p) => p.cat === 'electrified-core');
  let coreA: Place | null = null;
  let coreB: Place | null = null;
  for (let i = 0; i < cores.length && !coreA; i++) {
    for (let j = i + 1; j < cores.length; j++) {
      const d = Math.hypot((cores[i].fx - cores[j].fx) * 6144, (cores[i].fy - cores[j].fy) * 4096);
      if (d <= 4) {
        coreA = cores[i];
        coreB = cores[j];
        break;
      }
    }
  }
  expect(coreA).not.toBeNull();
  expect(coreB).not.toBeNull();
  const cx = coreA!.fx * 6144;
  const cy = coreA!.fy * 4096;
  const cHit1 = matchPickup(places, 'electrified-core', cx, cy);
  expect(cHit1?.id).toBe(coreA!.id);
  expect(
    matchPickup(places, 'electrified-core', cx, cy, {
      found: new Set([coreA!.id]),
      recentFound: new Set([coreA!.id]),
    })?.id,
  ).toBe(coreA!.id);
  expect(
    matchPickup(places, 'electrified-core', cx, cy, {
      found: new Set([coreA!.id]),
    })?.id,
  ).toBe(coreB!.id);

  // Collective Nightmare dungeon matches on 'dungeon' and 'banner-reward'.
  const dungeon = places.find((p) => p.cat === 'dungeon')!;
  expect(matchPickup(places, 'dungeon', dungeon.fx * 6144 + 10, dungeon.fy * 4096)?.id).toBe(dungeon.id);
  expect(matchPickup(places, 'banner-reward', dungeon.fx * 6144 + 10, dungeon.fy * 4096)?.id).toBe(dungeon.id);

  // Sewer co-located ounce pair in sewer-central-toroid (0.14 px apart) marks #1 then #2 cleanly!
  const toroid = LOCATION_BY_ID['sewer-central-toroid'];
  const o1 = toroid.points.find((p) => p.id === 'sewer-central-toroid:20031642')!;
  const o2 = toroid.points.find((p) => p.id === 'sewer-central-toroid:20031651')!;
  const ox = o1.fx * 6144;
  const oy = o1.fy * 4096;
  const firstO = matchIndoorPickup(toroid.points, 'ounce', ox, oy, '11601');
  expect([o1.id, o2.id]).toContain(firstO?.id);
  const secondO = matchIndoorPickup(toroid.points, 'ounce', ox, oy, '11601', {
    found: new Set([firstO!.id]),
  });
  expect(secondO?.id).toBe(firstO!.id === o1.id ? o2.id : o1.id);
});
