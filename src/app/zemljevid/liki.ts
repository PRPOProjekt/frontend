import * as L from 'leaflet';
import type { Lik } from '../api/obmocja';

export const SLOG_LIKA: L.PathOptions = {
  color: '#1f2a30',
  weight: 2.5,
  fillColor: '#1f2a30',
  fillOpacity: 0.07,
};

export const POMOZNA_CRTA: L.PathOptions = { color: '#1f2a30', weight: 2, dashArray: '5 5' };

export const zaokrozi = (v: number) => Math.round(v * 1e7) / 1e7;

export function vPlast(lik: Lik): L.Circle | L.Polygon {
  return lik.tip === 'KROG'
    ? L.circle([lik.sredisce!.lat, lik.sredisce!.lon], { ...SLOG_LIKA, radius: lik.polmer! })
    : L.polygon(
        (lik.tocke ?? []).map((t) => [t.lat, t.lon] as L.LatLngTuple),
        SLOG_LIKA,
      );
}

/** Pravokotnik je v pogodbi poligon s štirimi oglišči. */
export function izPlasti(plast: L.Layer): Lik {
  if (plast instanceof L.Circle) {
    const s = plast.getLatLng();
    return {
      tip: 'KROG',
      sredisce: { lat: zaokrozi(s.lat), lon: zaokrozi(s.lng) },
      polmer: Math.max(1, Math.round(plast.getRadius())),
    };
  }
  const oglisca = (plast as L.Polygon).getLatLngs()[0] as L.LatLng[];
  return {
    tip: 'POLIGON',
    tocke: oglisca.map((t) => ({ lat: zaokrozi(t.lat), lon: zaokrozi(t.lng) })),
  };
}
