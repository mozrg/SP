import L from 'leaflet';
import type {} from 'leaflet.markercluster';

declare global {
  interface Window {
    L?: typeof L;
  }
}

// Плагин leaflet.markercluster поставляется как UMD-скрипт и обращается
// к глобальному L, поэтому до его загрузки выставляем Leaflet в window.
if (typeof window !== 'undefined') {
  window.L = L;
}

/** Промис завершается, когда плагин кластеризации подключён к Leaflet. */
export const markerClusterReady: Promise<typeof L> = import('leaflet.markercluster').then(() => L);

export default L;
