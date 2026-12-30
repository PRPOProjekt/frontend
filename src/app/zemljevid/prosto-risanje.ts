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
  // Brskalnik lahko prekliče tudi drug dotik, na primer dlan. Ta poteze ne sme izbrisati.
  plosca.addEventListener('pointercancel', (e) => {
    if (e.pointerId === kazalec) prekini();
  });

  return () => {
    plosca.remove();
    sled.remove();
  };
}

/** Iz tresoče poteze naredi preprost poligon: malo oglišč in brez križanja. Za pomoto vrne prazno. */
export function ocisti(poteza: Pika[]): Pika[] {
  for (let odmik = 2; ; odmik *= 1.5) {
    const groba = poenostavi(poteza, odmik);
    if (groba.length > NAJVEC_OGLISC) continue;
    const oblika = brezKrizanja(groba);
    if (oblika.length > NAJVEC_OGLISC) continue;
    return povrsinaZanke(oblika) < NAJMANJSA_POVRSINA ? [] : oblika;
  }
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
 * Vrne največjo zanko, ki se nikjer ne križa in ne dotika sama sebe. Tako odpadeta repka, ki
 * nastaneta, ko z miško potegneš malo čez začetek, pri osmici pa manjša polovica.
 */
export function brezKrizanja(oblika: Pika[]): Pika[] {
  const pot = razdeliVStikih(oblika.map(zaokrozena));
  // Ista točka dobi isto številko, da je iskanje že obiskanih hitro.
  const stevilke = new Map<string, number>();
  const oznake = pot.map((p) => {
    const k = kljuc(p);
    if (!stevilke.has(k)) stevilke.set(k, stevilke.size);
    return stevilke.get(k)!;
  });
  let najvecja: Pika[] = [];
  let najvec = 0;
  // Pri prepletenih križanjih je razdelitev odvisna od začetka, zato poskusimo vse.
  for (let zacetek = 0; zacetek < pot.length; zacetek++) {
    for (const zanka of zanke(oznake, zacetek)) {
      const tocke = zanka.map((i) => pot[i]);
      const povrsina = povrsinaZanke(tocke);
      if (povrsina > najvec) [najvecja, najvec] = [tocke, povrsina];
    }
  }
  return brezOdvecnih(najvecja);
}

/** Vsak rob razdeli povsod, kjer se ga dotakne drug rob. Nato se robovi stikajo samo še v ogliščih. */
function razdeliVStikih(oblika: Pika[]): Pika[] {
  const n = oblika.length;
  const pot: Pika[] = [];
  for (let i = 0; i < n; i++) {
    const [a, b] = [oblika[i], oblika[(i + 1) % n]];
    const naRobu = [a];
    for (let j = 0; j < n; j++) {
      if (j !== i) naRobu.push(...stiki(a, b, oblika[j], oblika[(j + 1) % n]));
    }
    naRobu.sort((p, q) => razdalja(a, p) - razdalja(a, q));
    for (const p of naRobu) if (!pot.length || !ista(p, pot[pot.length - 1])) pot.push(p);
  }
  while (pot.length > 1 && ista(pot[0], pot[pot.length - 1])) pot.pop();
  return pot;
}

/**
 * Sklenjeno pot razcepi na zanke: ko se vrne v že obiskano točko, je zanka od tam naprej sklenjena.
 * Vrne zaporedne številke točk na poti.
 */
function zanke(oznake: number[], zacetek: number): number[][] {
  const najdene: number[][] = [];
  const odprta: number[] = [];
  const mesto = new Int32Array(oznake.length).fill(-1);
  for (let k = 0; k < oznake.length; k++) {
    const i = (zacetek + k) % oznake.length;
    const prej = mesto[oznake[i]];
    if (prej >= 0) {
      const zanka = odprta.splice(prej);
      for (const q of zanka) mesto[oznake[q]] = -1;
      if (zanka.length > 2) najdene.push(zanka);
    }
    mesto[oznake[i]] = odprta.length;
    odprta.push(i);
  }
  return [...najdene, odprta];
}

/** Točke roba AB, v katerih se ga rob CD dotakne ali ga seka. Pri prekrivanju sta to krajišči. */
function stiki(a: Pika, b: Pika, c: Pika, d: Pika): Pika[] {
  const krajisca = [
    ...[c, d].filter((p) => naDaljici(p, a, b)),
    ...[a, b].filter((p) => naDaljici(p, c, d)),
  ];
  if (krajisca.length) return krajisca;
  const [abx, aby, cdx, cdy] = [b.x - a.x, b.y - a.y, d.x - c.x, d.y - c.y];
  const imenovalec = abx * cdy - aby * cdx;
  if (imenovalec === 0) return [];
  const t = ((c.x - a.x) * cdy - (c.y - a.y) * cdx) / imenovalec;
  const u = ((c.x - a.x) * aby - (c.y - a.y) * abx) / imenovalec;
  if (t < 0 || t > 1 || u < 0 || u > 1) return [];
  return [zaokrozena({ x: a.x + t * abx, y: a.y + t * aby })];
}

/** Izpusti oglišča, ki ležijo na ravnem robu in obliki ne dodajo ničesar. */
function brezOdvecnih(oblika: Pika[]): Pika[] {
  const n = oblika.length;
  return oblika.filter((p, i) => !naDaljici(p, oblika[(i + n - 1) % n], oblika[(i + 1) % n]));
}

/** Stotinka slikovne pike: na zemljevidu manj kot centimeter. */
const NATANCNOST = 0.01;
const razdalja = (p: Pika, q: Pika) => Math.hypot(p.x - q.x, p.y - q.y);
const zaokrozena = ({ x, y }: Pika): Pika => ({
  x: Math.round(x / NATANCNOST) * NATANCNOST,
  y: Math.round(y / NATANCNOST) * NATANCNOST,
});
const kljuc = (p: Pika) => `${Math.round(p.x / NATANCNOST)},${Math.round(p.y / NATANCNOST)}`;
const ista = (p: Pika, q: Pika) => kljuc(p) === kljuc(q);

function naDaljici(p: Pika, a: Pika, b: Pika): boolean {
  const dolzina = razdalja(a, b);
  if (dolzina === 0) return razdalja(p, a) <= NATANCNOST;
  const t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / dolzina ** 2;
  if (t < 0 || t > 1) return ista(p, a) || ista(p, b);
  return razdalja(p, { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) }) <= NATANCNOST;
}

function povrsinaZanke(oblika: Pika[]): number {
  let dvojna = 0;
  oblika.forEach((a, i) => {
    const b = oblika[(i + 1) % oblika.length];
    dvojna += a.x * b.y - b.x * a.y;
  });
  return Math.abs(dvojna) / 2;
}
