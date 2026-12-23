import rawLocations from './locations.json';
import type { CategoryKey } from './categories';
import { resolveDistrict, type DistrictId } from './districts';

export interface FloorLayer {
  id: string;
  name: string;
  src: string;
  /** [fx, fy, fw, fh] в долях 6144×4096 (верхний левый угол и размеры). */
  box: [number, number, number, number];
}

export interface IndoorPoint {
  id: string;
  cat: CategoryKey;
  title: string;
  fx: number;
  fy: number;
  /** Если задано, метка относится к перечисленным уровням (в многоуровневых залах). */
  floors?: string[];
}

export interface IndoorLocation {
  id: string;
  name: string;
  kind: 'building' | 'sewer';
  quarter: string;
  fx: number;
  fy: number;
  /** Все уличные входы в канализацию (если их несколько). */
  entrances?: Array<[number, number]>;
  floors: FloorLayer[];
  points: IndoorPoint[];
}

export const LOCATIONS: IndoorLocation[] = rawLocations as IndoorLocation[];

export const LOCATION_BY_ID: Record<string, IndoorLocation> = Object.fromEntries(
  LOCATIONS.map((loc) => [loc.id, loc]),
);

export const LOCATION_DISTRICT_ID: Record<string, DistrictId> = Object.fromEntries(
  LOCATIONS.map((loc) => [loc.id, resolveDistrict(loc.fx, loc.fy)]),
) as Record<string, DistrictId>;

export function getDistrictSewers(districtId: DistrictId): IndoorLocation[] {
  return LOCATIONS.filter(
    (loc) => loc.kind === 'sewer' && loc.points.length > 0 && LOCATION_DISTRICT_ID[loc.id] === districtId,
  );
}

export const FLOOR_LOOKUP: Record<string, { location: IndoorLocation; floor: FloorLayer }> =
  Object.fromEntries(
    LOCATIONS.flatMap((location) =>
      location.floors.map((floor) => [floor.id, { location, floor }]),
    ),
  );

const INDOOR_FOUND_KEY = 'silvernia-atlas:indoor-found:v1';

export function loadIndoorFound(): Set<string> {
  try {
    const raw = localStorage.getItem(INDOOR_FOUND_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.filter((x): x is string => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

export function saveIndoorFound(ids: ReadonlySet<string>): void {
  try {
    localStorage.setItem(INDOOR_FOUND_KEY, JSON.stringify([...ids]));
  } catch {
    /* ignore storage quota errors */
  }
}
