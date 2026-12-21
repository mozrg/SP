import L from './leaflet';
import { MOBILE_BREAKPOINT } from './map';

/** Панель для точек реального положения меток, раскрытых из скопления. */
export const SPIDER_ORIGIN_PANE = 'spiderOriginPane';

interface SpiderMarker extends L.Marker {
  place: { category: { color: string } };
  _preSpiderfyLatlng?: L.LatLng;
  _spiderLeg?: L.Polyline;
}

interface ClusterProto extends L.MarkerCluster {
  _group: L.MarkerClusterGroup;
  __atlasSpiderfyPatched?: boolean;
  _animationSpiderfy?: (childMarkers: SpiderMarker[], positions: L.Point[]) => void;
}

interface GroupState {
  _map?: L.Map;
  _spiderfied?: unknown;
  _inZoomAnimation?: number;
  _unspiderfy?: () => void;
}

/** Кружки реальных мест, добавленные для текущего раскрытого скопления. */
const spiderOrigins = new WeakMap<object, L.Layer[]>();

export function cleanupSpiderOrigins(group: L.MarkerClusterGroup): void {
  const layers = spiderOrigins.get(group);
  if (!layers) return;
  spiderOrigins.delete(group);
  for (const layer of layers) {
    try {
      layer.remove();
    } catch {
      // Карта уже удалена вместе с компонентом.
    }
  }
}

interface RingPlan {
  radius: number;
  count: number;
}

/**
 * Раскладка «веером» вокруг скопления:
 * — метки остаются в том же угловом порядке, что и их реальные точки;
 * — расстояние между соседними медальонами фиксированное, без спирали и наложений;
 * — при большом количестве меток используются концентрические кольца;
 * — весь веер сдвигается в видимую область карты, не залезая под панели.
 */
function computeSpiderPositions(
  map: L.Map,
  center: L.LatLng,
  markers: SpiderMarker[],
): L.Point[] {
  const size = map.getSize();
  const mobile = size.x < MOBILE_BREAKPOINT;
  const count = markers.length;
  const spacing = mobile ? 42 : 46;
  const maxSingleRadius = mobile ? 122 : 168;

  const centerContainer = map.latLngToContainerPoint(center);
  const trueContainers = markers.map((marker) => map.latLngToContainerPoint(marker.getLatLng()));
  const offsets = trueContainers.map((point) => ({
    dx: point.x - centerContainer.x,
    dy: point.y - centerContainer.y,
  }));
  const angles = offsets.map((offset) => Math.atan2(offset.dy, offset.dx));
  const maxDist = offsets.reduce((max, offset) => Math.max(max, Math.hypot(offset.dx, offset.dy)), 0);
  const minClear = maxDist + 30;

  const capacityAt = (radius: number) => Math.max(4, Math.floor((2 * Math.PI * radius) / spacing));
  const singleRadius = Math.max(
    minClear,
    (count * spacing) / (2 * Math.PI),
    mobile ? 46 : 52,
  );

  let plan: RingPlan[];

  if (count <= 4 || singleRadius <= maxSingleRadius) {
    plan = [{ radius: singleRadius, count }];
  } else {
    const baseRadius = Math.max(minClear, mobile ? 62 : 70);
    let ringsCount = 2;
    let capacities: number[] = [];
    while (ringsCount <= 5) {
      capacities = Array.from({ length: ringsCount }, (_, index) =>
        capacityAt(baseRadius + index * spacing),
      );
      if (capacities.reduce((sum, capacity) => sum + capacity, 0) >= count) break;
      ringsCount += 1;
    }
    const totalCapacity = capacities.reduce((sum, capacity) => sum + capacity, 0);
    const raw = capacities.map((capacity) => (count * capacity) / totalCapacity);
    const counts = raw.map((value) => Math.max(1, Math.floor(value)));
    let remaining = count - counts.reduce((sum, value) => sum + value, 0);
    const order = raw
      .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
      .sort((a, b) => b.fraction - a.fraction);
    let cursor = 0;
    while (remaining > 0) {
      counts[order[cursor % order.length].index] += 1;
      remaining -= 1;
      cursor += 1;
    }
    while (remaining < 0) {
      let candidate = -1;
      for (let index = 0; index < counts.length; index += 1) {
        if (counts[index] > 1 && (candidate === -1 || counts[index] > counts[candidate])) {
          candidate = index;
        }
      }
      if (candidate === -1) break;
      counts[candidate] -= 1;
      remaining += 1;
    }
    plan = counts.map((ringCount, index) => ({
      count: ringCount,
      radius: Math.max(baseRadius + index * spacing, (ringCount * spacing) / (2 * Math.PI)),
    }));
  }

  // Распределяем метки по кольцам «сглаженным круглым робином», чтобы каждое
  // кольцо покрывало весь круг, а угловой порядок сохранялся.
  const sorted = markers
    .map((_, index) => index)
    .sort((a, b) => angles[a] - angles[b] || offsets[a].dy - offsets[b].dy);
  const ringByMarker = new Array<number>(count).fill(0);
  if (plan.length === 1) {
    // одно кольцо — все индексы остаются 0
  } else {
    const weights = plan.map((ring) => ring.count);
    const current = plan.map(() => 0);
    for (const markerIndex of sorted) {
      let best = 0;
      for (let ring = 0; ring < plan.length; ring += 1) {
        current[ring] += weights[ring];
        if (current[ring] > current[best]) best = ring;
      }
      current[best] -= count;
      ringByMarker[markerIndex] = best;
    }
  }

  const inRing = plan.map(() => [] as number[]);
  sorted.forEach((markerIndex) => inRing[ringByMarker[markerIndex]].push(markerIndex));

  const finalPositions = new Array<L.Point>(count);
  plan.forEach((ring, ringIndex) => {
    const indices = inRing[ringIndex];
    if (indices.length === 0) return;
    const step = (2 * Math.PI) / indices.length;
    let sinSum = 0;
    let cosSum = 0;
    indices.forEach((markerIndex, slot) => {
      const diff = angles[markerIndex] - slot * step;
      sinSum += Math.sin(diff);
      cosSum += Math.cos(diff);
    });
    const rotation = Math.atan2(sinSum, cosSum);
    indices.forEach((markerIndex, slot) => {
      const angle = slot * step + rotation;
      finalPositions[markerIndex] = new L.Point(
        centerContainer.x + ring.radius * Math.cos(angle),
        centerContainer.y + ring.radius * Math.sin(angle),
      );
    });
  });

  // Сдвигаем весь веер в свободную область контейнера, чтобы он не прятался
  // под реестром, карточкой, нижней панелью или за краем экрана.
  const container = map.getContainer();
  const mapRect = container.getBoundingClientRect();
  let left = 24;
  let right = size.x - 24;
  let top = 24;
  let bottom = size.y - 24;

  const sidebar = document.querySelector<HTMLElement>('.sidebar-dock');
  if (sidebar) {
    left = Math.max(left, sidebar.getBoundingClientRect().right - mapRect.left + 22);
  }
  if (!mobile) {
    const card = document.querySelector<HTMLElement>('.detail-card');
    if (card) {
      right = Math.min(right, card.getBoundingClientRect().left - mapRect.left - 22);
    }
  } else {
    const dock = document.querySelector<HTMLElement>('.mobile-dock');
    if (dock) {
      bottom = Math.min(bottom, dock.getBoundingClientRect().top - mapRect.top - 20);
    }
  }
  if (right - left < 150) {
    left = 24;
    right = size.x - 24;
  }
  if (bottom - top < 150) {
    top = 24;
    bottom = size.y - 24;
  }

  const iconPad = 22;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const point of finalPositions) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }

  let shiftX = 0;
  if (minX - iconPad < left) shiftX = left - (minX - iconPad);
  if (maxX + iconPad + shiftX > right) shiftX = right - (maxX + iconPad);
  if (minX - iconPad + shiftX < left && maxX + iconPad + shiftX > right) {
    shiftX = (left + right) / 2 - (minX + maxX) / 2;
  }
  let shiftY = 0;
  if (minY - iconPad < top) shiftY = top - (minY - iconPad);
  if (maxY + iconPad + shiftY > bottom) shiftY = bottom - (maxY + iconPad);
  if (minY - iconPad + shiftY < top && maxY + iconPad + shiftY > bottom) {
    shiftY = (top + bottom) / 2 - (minY + maxY) / 2;
  }

  return finalPositions.map((point) =>
    map.containerPointToLayerPoint(
      new L.Point(point.x + shiftX, point.y + shiftY),
    ),
  );
}

/**
 * Заменяет стандартный «спиральный» spiderfy leaflet.markercluster:
 * метки раскладываются ровным веером по направлению их реальных координат,
 * а из каждой метки идёт пунктир к цветной точке её настоящего места на карте.
 * Совместимо с unspiderfy, zoomToShowLayer и событиями плагина.
 */
export function installTrueSpiderfy(): void {
  const proto = L.MarkerCluster.prototype as unknown as ClusterProto;
  if (proto.__atlasSpiderfyPatched) return;
  proto.__atlasSpiderfyPatched = true;

  proto.spiderfy = function patchedSpiderfy(this: ClusterProto): void {
    const group = this._group;
    const state = group as unknown as GroupState;
    if (state._spiderfied === this || state._inZoomAnimation) return;
    const map = state._map;
    if (!map) return;

    // Сначала закрываем предыдущий «веер», чтобы его метки вернулись на места.
    state._unspiderfy?.();

    const cluster = this as unknown as {
      getAllChildMarkers: (storage?: SpiderMarker[], ignoreDragged?: boolean) => SpiderMarker[];
    };
    const children = cluster.getAllChildMarkers([], true);
    if (children.length === 0) return;

    const originals = children.map((marker) => marker.getLatLng());
    state._spiderfied = this;

    const positions = computeSpiderPositions(map, this.getLatLng(), children);
    this._animationSpiderfy?.(children, positions);

    const origins: L.Layer[] = [];
    children.forEach((marker, index) => {
      const original = originals[index];
      // Переставляем ножку: от реального места метки к её медальону в веере.
      if (marker._spiderLeg) {
        marker._spiderLeg.setLatLngs([original, marker.getLatLng()]);
      }
      const dot = L.circleMarker(original, {
        pane: SPIDER_ORIGIN_PANE,
        radius: 5,
        weight: 1.8,
        color: '#fff7e6',
        opacity: 1,
        fillColor: marker.place.category.color,
        fillOpacity: 1,
        interactive: false,
        className: 'spider-origin',
      } as L.CircleMarkerOptions);
      dot.addTo(map);
      origins.push(dot);
    });
    spiderOrigins.set(group, origins);

    const clusterOpacity = this as unknown as { setOpacity?: (value: number) => void };
    clusterOpacity.setOpacity?.(0.18);
  };
}
