import type { NaslovObmocja } from '../api/obmocja';

/** Isto mejo uporablja storitev izvozi: stavba z vsaj tremi stanovanji je blok. */
export const MEJA_BLOKA = 3;

type DelNaslova = Pick<NaslovObmocja, 'ulica' | 'naselje' | 'stevilka' | 'dodatek'>;

/** V naselju brez ulic je del naslova ime naselja. */
export const imeUlice = (n: Pick<DelNaslova, 'ulica' | 'naselje'>) => n.ulica ?? n.naselje;
export const hisnaStevilka = (n: Pick<DelNaslova, 'stevilka' | 'dodatek'>) =>
  `${n.stevilka}${n.dodatek ?? ''}`;
export const polnNaslov = (n: DelNaslova) => `${imeUlice(n)} ${hisnaStevilka(n)}`;
export const jeBlok = (n: Pick<NaslovObmocja, 'stanovanja'>) => n.stanovanja.length >= MEJA_BLOKA;

const abeceda = new Intl.Collator('sl');

export function poUliciInStevilki(a: DelNaslova, b: DelNaslova): number {
  return (
    abeceda.compare(imeUlice(a), imeUlice(b)) ||
    a.stevilka - b.stevilka ||
    abeceda.compare(a.dodatek ?? '', b.dodatek ?? '')
  );
}

export type VrstaTehnologije = 'optika' | 'koaks' | 'fwa' | 'neznano';

/** Barva tablice pove najboljšo Telemachovo tehnologijo. */
export function vrstaTehnologije(tehnologija: string | null | undefined): VrstaTehnologije {
  const t = (tehnologija ?? '').toUpperCase();
  if (t.includes('OPTIKA')) return 'optika';
  if (t.includes('COAX')) return 'koaks';
  if (t.includes('FWA')) return 'fwa';
  return 'neznano';
}

/** Slovenska množina: 1 naslov, 2 naslova, 3 naslovi, 5 naslovov. */
export function mnozina(n: number, ena: string, dva: string, tri: string, vec: string): string {
  const ostanek = Math.abs(n) % 100;
  const oblika =
    ostanek === 1 ? ena : ostanek === 2 ? dva : ostanek === 3 || ostanek === 4 ? tri : vec;
  return `${new Intl.NumberFormat('sl-SI').format(n)} ${oblika}`;
}
export const steviloNaslovov = (n: number) =>
  mnozina(n, 'naslov', 'naslova', 'naslovi', 'naslovov');
export const steviloBlokov = (n: number) => mnozina(n, 'blok', 'bloka', 'bloki', 'blokov');
export const steviloStanovanj = (n: number) =>
  mnozina(n, 'stanovanje', 'stanovanji', 'stanovanja', 'stanovanj');
export const steviloVrstic = (n: number) => mnozina(n, 'vrstica', 'vrstici', 'vrstice', 'vrstic');
