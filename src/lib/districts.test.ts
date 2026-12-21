import { describe, expect, it } from 'vitest';
import rawPlaces from '../data/places.json';
import {
  ALL_DISTRICT_IDS,
  DISTRICT_BY_ID,
  DISTRICT_GROUPS,
  DISTRICTS,
  DISTRICTS_BY_GROUP,
  getDistrictRoman,
  isPointInPolygon,
  resolveDistrict,
} from '../data/districts';
import { buildCatalog, type RawPlaceRow } from './atlas';

const catalog = buildCatalog(rawPlaces as RawPlaceRow[]);

describe('районы Сильвернии', () => {
  it('содержит 12 районов в трёх группах улиц', () => {
    expect(DISTRICTS).toHaveLength(12);
    expect(DISTRICT_GROUPS).toHaveLength(3);
    expect(ALL_DISTRICT_IDS).toHaveLength(12);
    expect(Object.keys(DISTRICT_BY_ID)).toHaveLength(12);
    const grouped = DISTRICT_GROUPS.flatMap((group) => DISTRICTS_BY_GROUP[group.id]);
    expect(grouped).toHaveLength(12);
    expect(new Set(grouped.map((district) => district.id)).size).toBe(12);
  });

  it('у каждого района есть описание, цвет, контур и подпись внутри контура', () => {
    for (const district of DISTRICTS) {
      expect(district.name.length).toBeGreaterThan(3);
      expect(district.shortName.length).toBeGreaterThan(3);
      expect(district.description.length).toBeGreaterThan(60);
      expect(district.color).toMatch(/^#[0-9a-f]{6}$/i);
      expect(district.polygon.length).toBeGreaterThanOrEqual(10);
      expect(isPointInPolygon(district.label[0], district.label[1], district.polygon)).toBe(true);
      for (const [fx, fy] of district.polygon) {
        expect(fx).toBeGreaterThan(0.2);
        expect(fx).toBeLessThan(1);
        expect(fy).toBeGreaterThan(0);
        expect(fy).toBeLessThan(0.92);
      }
    }
  });

  it('контуры районов не перекрывают друг друга в густонаселённой части города', () => {
    // Проверяем контрольные точки, которые должны принадлежать ровно одному району.
    const probes: Array<[number, number]> = [
      [0.31, 0.3],
      [0.49, 0.32],
      [0.65, 0.2],
      [0.65, 0.35],
      [0.84, 0.3],
      [0.4, 0.47],
      [0.27, 0.6],
      [0.6, 0.5],
      [0.74, 0.55],
      [0.45, 0.64],
      [0.65, 0.73],
      [0.34, 0.8],
    ];
    for (const [fx, fy] of probes) {
      const hits = DISTRICTS.filter((district) => isPointInPolygon(fx, fy, district.polygon));
      expect(hits, `точка ${fx},${fy}`).toHaveLength(1);
    }
  });

  it('правильно определяет районы по координатам известных мест', () => {
    expect(resolveDistrict(0.2925, 0.7752)).toBe('finance'); // Королевский банк
    expect(resolveDistrict(0.6545, 0.2396)).toBe('riverside'); // S.T.A.T.S.
    expect(resolveDistrict(0.3111, 0.5264)).toBe('first-crown'); // Квадрик Эмпориум
    expect(resolveDistrict(0.3784, 0.4465)).toBe('umi'); // Башня ЕДК
    expect(resolveDistrict(0.4515, 0.6315)).toBe('central-toroid'); // Ось Тороида
    expect(resolveDistrict(0.5975, 0.5559)).toBe('boutique'); // Бальный зал
    expect(resolveDistrict(0.6785, 0.5566)).toBe('south-church'); // Угловая клиника
    expect(resolveDistrict(0.7932, 0.2776)).toBe('north-church'); // Фрименс-сквер
    expect(resolveDistrict(0.3703, 0.3309)).toBe('bridgehead'); // Улица Бушес
    expect(resolveDistrict(0.514, 0.2144)).toBe('meadow'); // Прибрежный парк
  });

  it('для точки вне контуров возвращает ближайший район', () => {
    const id = resolveDistrict(0.01, 0.01);
    expect(ALL_DISTRICT_IDS).toContain(id);
  });

  it('каждая из 4857 меток получает существующий район, и все районы обитаемы', () => {
    const counts = Object.fromEntries(ALL_DISTRICT_IDS.map((id) => [id, 0])) as Record<string, number>;
    for (const place of catalog) {
      expect(ALL_DISTRICT_IDS).toContain(place.district);
      counts[place.district] += 1;
    }
    expect(Object.values(counts).reduce((sum, value) => sum + value, 0)).toBe(4857);
    for (const id of ALL_DISTRICT_IDS) {
      expect(counts[id], `район ${id}`).toBeGreaterThan(250);
    }
  });

  it('выдаёт римские номера районов', () => {
    expect(getDistrictRoman('bridgehead')).toBe('I');
    expect(getDistrictRoman('felix')).toBe('IV');
    expect(getDistrictRoman('finance')).toBe('VII');
    expect(getDistrictRoman('south-church')).toBe('XII');
  });
});
