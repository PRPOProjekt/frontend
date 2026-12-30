import type { NaslovIzvoza, NovIzvoz, Vrstica } from '../api/izvozi';
import { MEJA_BLOKA, imeUlice, poUliciInStevilki } from '../jedro/naslov';

type Celoten = NaslovIzvoza & { ulica: string | null; dodatek: string | null };
const izpolni = (n: NaslovIzvoza): Celoten => ({
  ...n,
  ulica: n.ulica ?? null,
  dodatek: n.dodatek ?? null,
});

/** Enaka pravila mora imeti storitev izvozi. Njeni testi naj pokrijejo iste primere. */
export function sestaviVrstice(izvoz: Pick<NovIzvoz, 'stevilcenje' | 'naslovi'>): Vrstica[] {
  return izvoz.naslovi
    .map(izpolni)
    .sort(poUliciInStevilki)
    .flatMap((n) => {
      const dodatek = n.dodatek ? `/${n.dodatek.toLocaleUpperCase('sl')}` : '';
      const osnova = `${imeUlice(n).toLocaleUpperCase('sl')} ${n.stevilka}${dodatek}`;
      const vrstica = (naslov: string): Vrstica => ({
        naslov,
        tehnologija: n.tehnologija ?? '',
        akos: n.akos ?? '',
      });
      const koliko = n.stanovanja.length;
      if (koliko < MEJA_BLOKA) return [vrstica(osnova)];
      const stevilke =
        izvoz.stevilcenje === 'URADNO'
          ? [...n.stanovanja].sort((a, b) => b - a)
          : Array.from({ length: koliko }, (_, i) => koliko - i);
      return stevilke.map((s) => vrstica(`${osnova} - ${s}`));
    });
}

const celica = (v: string) => (/[",\n;]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v);

/** Na začetku je BOM, da Excel pravilno prikaže č, š in ž. */
export function vCsv(vrstice: Vrstica[]): string {
  const glava = ['NASLOVI', 'OPOMBE', 'DATUM', 'TEHNOLOGIJA', 'AKOS'];
  const telo = vrstice.map((v) => [v.naslov, '', '', v.tehnologija, v.akos]);
  return (
    '\uFEFF' + [glava, ...telo].map((vrsta) => vrsta.map(celica).join(',')).join('\r\n') + '\r\n'
  );
}
