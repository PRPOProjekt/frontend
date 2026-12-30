import type { Lik, Tocka } from '../api/obmocja';

/** Srednji polmer Zemlje v metrih. */
const POLMER_ZEMLJE = 6_371_008.8;
const rad = (stopinje: number) => (stopinje * Math.PI) / 180;

/** Razdalja po površini Zemlje v metrih (formula haversine). */
export function razdalja(a: Tocka, b: Tocka): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * POLMER_ZEMLJE * Math.asin(Math.sqrt(h));
}

/** Ray casting: vodoraven žarek iz točke seka rob lihokrat, če je točka znotraj. */
export function vPoligonu(t: Tocka, oglisca: Tocka[]): boolean {
  let znotraj = false;
  for (let i = 0, j = oglisca.length - 1; i < oglisca.length; j = i++) {
    const a = oglisca[i];
    const b = oglisca[j];
    const seka =
      a.lat > t.lat !== b.lat > t.lat &&
      t.lon < ((b.lon - a.lon) * (t.lat - a.lat)) / (b.lat - a.lat) + a.lon;
    if (seka) znotraj = !znotraj;
  }
  return znotraj;
}

export function vLiku(t: Tocka, lik: Lik): boolean {
  if (lik.tip === 'KROG') {
    return !!lik.sredisce && razdalja(t, lik.sredisce) <= (lik.polmer ?? 0);
  }
  return vPoligonu(t, lik.tocke ?? []);
}

/** Površina v kvadratnih metrih. Za poligon točke preslika v lokalno ravnino in uporabi Gaussovo formulo. */
export function povrsina(lik: Lik): number {
  if (lik.tip === 'KROG') return Math.PI * (lik.polmer ?? 0) ** 2;
  const t = lik.tocke ?? [];
  if (t.length < 3) return 0;
  const lat0 = t.reduce((vsota, p) => vsota + p.lat, 0) / t.length;
  const x = (p: Tocka) => rad(p.lon - t[0].lon) * Math.cos(rad(lat0)) * POLMER_ZEMLJE;
  const y = (p: Tocka) => rad(p.lat - t[0].lat) * POLMER_ZEMLJE;
  let dvojna = 0;
  for (let i = 0; i < t.length; i++) {
    const a = t[i];
    const b = t[(i + 1) % t.length];
    dvojna += x(a) * y(b) - x(b) * y(a);
  }
  return Math.abs(dvojna) / 2;
}

/** Primerja lika po vsebini. Storitev lahko polja vrne v drugem vrstnem redu ali doda null. */
export function istiLik(a: Lik | null, b: Lik | null): boolean {
  if (!a || !b || a.tip !== b.tip) return false;
  const blizu = (x?: Tocka, y?: Tocka) =>
    !!x && !!y && Math.abs(x.lat - y.lat) < 1e-6 && Math.abs(x.lon - y.lon) < 1e-6;
  if (a.tip === 'KROG')
    return blizu(a.sredisce, b.sredisce) && Math.abs((a.polmer ?? 0) - (b.polmer ?? 0)) < 0.5;
  const [t, u] = [a.tocke ?? [], b.tocke ?? []];
  return t.length === u.length && t.every((tocka, i) => blizu(tocka, u[i]));
}

const stevilo = new Intl.NumberFormat('sl-SI', { maximumFractionDigits: 0 });
const decimalno = new Intl.NumberFormat('sl-SI', {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

export function opisPovrsine(m2: number): string {
  return m2 < 100_000 ? `${stevilo.format(m2)} m²` : `${decimalno.format(m2 / 1_000_000)} km²`;
}

export function jePravokotnik(lik: Lik): boolean {
  const t = lik.tocke ?? [];
  if (lik.tip !== 'POLIGON' || t.length !== 4) return false;
  const sirine = new Set(t.map((p) => p.lat.toFixed(7)));
  const dolzine = new Set(t.map((p) => p.lon.toFixed(7)));
  return sirine.size === 2 && dolzine.size === 2;
}

export function opisLika(lik: Lik): string {
  if (lik.tip === 'KROG') return `Krog s polmerom ${stevilo.format(lik.polmer ?? 0)} m`;
  if (jePravokotnik(lik)) {
    const t = lik.tocke!;
    const stranici = [razdalja(t[0], t[1]), razdalja(t[1], t[2])].map((d) => stevilo.format(d));
    return `Pravokotnik ${stranici[0]} × ${stranici[1]} m`;
  }
  return `Poligon s ${lik.tocke?.length ?? 0} oglišči`;
}
