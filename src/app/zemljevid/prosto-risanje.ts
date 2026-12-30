import * as L from 'leaflet';
import '@geoman-io/leaflet-geoman-free';
import type { Tocka } from '../api/obmocja';
import { SLOG_LIKA, zaokrozi } from './liki';

/** Točka na zaslonu v slikovnih pikah. */
export interface Pika {
  x: number;
  y: number;
}

/** Pogodba dovoli 200 oglišč. Manj jih je lažje popravljati. */
const NAJVEC_OGLISC = 100;
/** Manjša poteza je pomota, na primer klik brez vlečenja. */
const NAJMANJSA_POVRSINA = 150;

/**
 * Omogoči risanje oblike v eni potezi. Nad zemljevid položi prozorno ploščo, zato vlečenje riše in
 * zemljevida ne premika, kolesce pa ga še vedno približa. Vrne funkcijo, ki risanje izklopi.
 */
export function vklopiProstoRisanje(karta: L.Map, koncano: (tocke: Tocka[]) => void): () => void {
  const plosca = L.DomUtil.create('div', 'prosto-risanje', karta.getContainer());
  L.DomEvent.disableClickPropagation(plosca);
  const sled = L.polygon([], { ...SLOG_LIKA, interactive: false, pmIgnore: true }).addTo(karta);
  let poteza: L.LatLng[] = [];
  let kazalec: number | null = null;

  const dodaj = (e: PointerEvent) => poteza.push(karta.mouseEventToLatLng(e));
  const zacni = (e: PointerEvent) => {
    if (kazalec !== null || e.button !== 0) return;
    kazalec = e.pointerId;
    plosca.setPointerCapture(e.pointerId);
    poteza = [];
    dodaj(e);
  };
  const premakni = (e: PointerEvent) => {
    if (e.pointerId !== kazalec) return;
    dodaj(e);
    sled.setLatLngs(poteza);
  };
  const prekini = () => {
    kazalec = null;
    poteza = [];
    sled.setLatLngs([]);
  };
  const koncaj = (e: PointerEvent) => {
    if (e.pointerId !== kazalec) return;
    const oblika = ocisti(poteza.map((t) => karta.latLngToContainerPoint(t)));
    prekini();
    if (oblika.length < 3) return;
    koncano(
      oblika.map((p) => {
        const t = karta.containerPointToLatLng([p.x, p.y]);
        return { lat: zaokrozi(t.lat), lon: zaokrozi(t.lng) };
      }),
    );
  };
  plosca.addEventListener('pointerdown', zacni);
  plosca.addEventListener('pointermove', premakni);
  plosca.addEventListener('pointerup', koncaj);
  plosca.addEventListener('pointercancel', prekini);

  return () => {
    plosca.remove();
    sled.remove();
  };
}

/** Iz tresoče poteze naredi preprost poligon: malo oglišč in brez križanja. Za pomoto vrne prazno. */
export function ocisti(poteza: Pika[]): Pika[] {
  let odmik = 2;
  let oblika = poenostavi(poteza, odmik);
  while (oblika.length > NAJVEC_OGLISC) oblika = poenostavi(poteza, (odmik *= 1.5));
  oblika = brezKrizanja(oblika);
  return Math.abs(povrsinaZanke(oblika)) < NAJMANJSA_POVRSINA ? [] : oblika;
}

function poenostavi(poteza: Pika[], odmik: number): Pika[] {
  const tocke = L.LineUtil.simplify(
    poteza.map((p) => L.point(p.x, p.y)),
    odmik,
  );
  // Konec poteze je pogosto tik ob začetku. Dve oglišči na istem mestu nista potrebni.
  if (tocke.length > 3 && tocke[0].distanceTo(tocke[tocke.length - 1]) < 8) tocke.pop();
  return tocke.map(({ x, y }) => ({ x, y }));
}

/**
 * Kjer se črta križa sama s seboj, obliko razdeli na dve zanki in obdrži večjo. Tako odpadeta
 * repka, ki nastaneta, ko z miško potegneš malo čez začetek.
 */
export function brezKrizanja(oblika: Pika[]): Pika[] {
  const n = oblika.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue; // sosednja robova
      const s = presecisce(oblika[i], oblika[i + 1], oblika[j], oblika[(j + 1) % n]);
      if (!s) continue;
      const notranja = [s, ...oblika.slice(i + 1, j + 1)];
      const zunanja = [...oblika.slice(0, i + 1), s, ...oblika.slice(j + 1)];
      const vecja =
        Math.abs(povrsinaZanke(notranja)) > Math.abs(povrsinaZanke(zunanja)) ? notranja : zunanja;
      return brezKrizanja(vecja);
    }
  }
  return oblika;
}

/** Presečišče daljic AB in CD ali null. Dotik v krajišču ne šteje. */
function presecisce(a: Pika, b: Pika, c: Pika, d: Pika): Pika | null {
  const [abx, aby, cdx, cdy] = [b.x - a.x, b.y - a.y, d.x - c.x, d.y - c.y];
  const imenovalec = abx * cdy - aby * cdx;
  if (imenovalec === 0) return null;
  const t = ((c.x - a.x) * cdy - (c.y - a.y) * cdx) / imenovalec;
  const u = ((c.x - a.x) * aby - (c.y - a.y) * abx) / imenovalec;
  const rob = 1e-9;
  if (t <= rob || t >= 1 - rob || u <= rob || u >= 1 - rob) return null;
  return { x: a.x + t * abx, y: a.y + t * aby };
}

function povrsinaZanke(oblika: Pika[]): number {
  let dvojna = 0;
  oblika.forEach((a, i) => {
    const b = oblika[(i + 1) % oblika.length];
    dvojna += a.x * b.y - b.x * a.y;
  });
  return dvojna / 2;
}
