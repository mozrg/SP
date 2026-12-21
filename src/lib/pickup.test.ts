import { discovery, mergeDiscoveries } from './discoveries';
import { buildCatalog, type RawPlaceRow } from './atlas';
import rawPlaces from '../data/places.json';
import { expect, test } from 'vitest';
import type { Place } from './atlas';
import { matchPickup } from './pickup';

const make = (x: number, cat = 'chest') => ({ fx: x / 6144, fy: .5, cat } as Place);
const one = make(200);
const two = make(212);
test('matches by category and distance', () => {
  expect(matchPickup([make(201, 'crate'), one, two], 'chest', 201, 2048)).toBe(one);
  expect(matchPickup([one, two], 'chest', 211, 2048)).toBe(two);
});
test('rejects uncertain locations', () => {
  expect(matchPickup([one, two], 'chest', 205, 2048)).toBeNull();
  expect(matchPickup([one], 'chest', 200, 2070)).toBeNull();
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
  expect(matchPickup([resource], 'interact', 212, 2048)).toBeNull();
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
