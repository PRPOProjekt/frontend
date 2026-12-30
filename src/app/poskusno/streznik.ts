import type {
  Lik,
  NapakaPolja,
  NaslovObmocja,
  NovoObmocje,
  Obmocje,
  Problem,
} from '../api/obmocja';
import type { NovIzvoz } from '../api/izvozi';
import type { Uvoz as UvozNaslovov } from '../api/naslovi';
import type { Uvoz as UvozPrikljuckov } from '../api/prikljucki';
import { povrsina, vLiku } from '../jedro/geometrija';
import { poUliciInStevilki } from '../jedro/naslov';
import { Storitev } from '../jedro/storitve';
import { POSKUSNI_NASLOVI } from './podatki';
import { sestaviVrstice, vCsv } from './vrstice';

export interface PoskusniOdgovor {
  status: number;
  telo: unknown;
  glave?: Record<string, string>;
}
interface Shranjeno {
  obmocje: Obmocje;
  naslovi: NaslovObmocja[];
}
type Uvoz = UvozNaslovov | UvozPrikljuckov;

export const NAJVECJA_POVRSINA = 4_000_000;
const TRAJANJE_UVOZA = 4_000;
const KLJUC = 'prpo-poskusna-obmocja';

/**
 * Nadomešča storitve, dokler še ne tečejo. Drži se pogodb iz mape pogodbe/ in vrača iste statusne kode.
 * Podatke hrani v pomnilniku in v sessionStorage, da osvežitev strani območja ne izgubi.
 */
export class PoskusniStreznik {
  private obmocja = new Map<string, Shranjeno>();
  private uvozi: Record<'naslovi' | 'prikljucki', { uvoz: Uvoz; konecOb: number }[]> = {
    naslovi: [],
    prikljucki: [],
  };

  constructor(
    private readonly zdaj: () => number = Date.now,
    private readonly shramba: Pick<Storage, 'getItem' | 'setItem'> | null = shrambaSeje(),
  ) {
    try {
      const shranjeno = this.shramba?.getItem(KLJUC);
      if (shranjeno) this.obmocja = new Map(JSON.parse(shranjeno));
    } catch {
      /* Pokvarjen ali nedostopen zapis: začnemo s praznim seznamom. */
    }
  }

  obdelaj(storitev: Storitev, metoda: string, pot: string, telo: unknown): PoskusniOdgovor {
    const deli = pot.split('/').filter(Boolean);
    const [vir, id, podvir, podId] = deli;
    if (storitev === 'obmocja' && vir === 'obmocja')
      return this.obmocje(metoda, telo, id, podvir, podId);
    if (storitev === 'izvozi' && metoda === 'POST') return this.izvoz(vir, telo as NovIzvoz);
    if ((storitev === 'naslovi' || storitev === 'prikljucki') && vir === 'uvozi') {
      return this.uvoz(storitev, metoda, telo as { obcina?: string }, id);
    }
    return problem(404, 'Poti ni', `Poskusni strežnik poti ${metoda} ${pot} ne pozna.`);
  }

  private obmocje(
    metoda: string,
    telo: unknown,
    id?: string,
    podvir?: string,
    naslovId?: string,
  ): PoskusniOdgovor {
    if (!id) {
      if (metoda === 'POST') return this.ustvariObmocje(telo as NovoObmocje);
      const vsa = [...this.obmocja.values()].map((s) => s.obmocje);
      return { status: 200, telo: vsa.sort((a, b) => b.ustvarjeno.localeCompare(a.ustvarjeno)) };
    }
    const zapis = this.obmocja.get(id);
    if (!zapis) return problem(404, 'Območja ni', 'Območje ne obstaja ali je bilo izbrisano.');
    if (metoda === 'DELETE') {
      this.obmocja.delete(id);
      this.shrani();
      return { status: 204, telo: null };
    }
    if (podvir !== 'naslovi') return { status: 200, telo: zapis.obmocje };
    if (!naslovId) return { status: 200, telo: zapis.naslovi };

    const naslov = zapis.naslovi.find((n) => n.id === naslovId);
    if (!naslov) return problem(404, 'Naslova ni', 'Naslov ni v tem območju.');
    const novo: NaslovObmocja = { ...naslov, izbran: (telo as { izbran: boolean }).izbran };
    const naslovi = zapis.naslovi.map((n) => (n.id === naslovId ? novo : n));
    const obmocje = { ...zapis.obmocje, steviloIzbranih: naslovi.filter((n) => n.izbran).length };
    this.obmocja.set(id, { obmocje, naslovi });
    this.shrani();
    return { status: 200, telo: novo };
  }

  private ustvariObmocje(novo: NovoObmocje): PoskusniOdgovor {
    const napake = [...preveriIme(novo.ime, 80), ...preveriLik(novo.lik)];
    if (napake.length) return neveljavno(napake);
    const naslovi = POSKUSNI_NASLOVI.filter((n) => vLiku(n, novo.lik))
      .sort(poUliciInStevilki)
      .map((n) => ({ ...n, izbran: true }));
    const obmocje: Obmocje = {
      id: novId(),
      ime: novo.ime.trim(),
      lik: novo.lik,
      povrsina: povrsina(novo.lik),
      steviloNaslovov: naslovi.length,
      steviloIzbranih: naslovi.length,
      ustvarjeno: new Date(this.zdaj()).toISOString(),
    };
    this.obmocja.set(obmocje.id, { obmocje, naslovi });
    this.shrani();
    return { status: 201, telo: obmocje, glave: { Location: `/v1/obmocja/${obmocje.id}` } };
  }

  private izvoz(vir: string, izvoz: NovIzvoz): PoskusniOdgovor {
    if (vir === 'google-tabele') {
      return problem(
        503,
        'Google Sheets še ni povezan',
        'Zapis v Google Sheets opravi storitev izvozi, ko teče.',
      );
    }
    const napake = preveriIme(izvoz.ime, 100);
    if (!izvoz.naslovi.length)
      napake.push({ pointer: '#/naslovi', detail: 'Izbran mora biti vsaj en naslov.' });
    if (napake.length) return neveljavno(napake);
    const vrstice = sestaviVrstice(izvoz);
    if (vir === 'datoteke')
      return { status: 200, telo: vCsv(vrstice), glave: { 'Content-Type': 'text/csv' } };
    return { status: 200, telo: { ime: izvoz.ime, steviloVrstic: vrstice.length, vrstice } };
  }

  private uvoz(
    storitev: 'naslovi' | 'prikljucki',
    metoda: string,
    telo: { obcina?: string },
    id?: string,
  ): PoskusniOdgovor {
    const seznam = this.uvozi[storitev];
    for (const u of seznam)
      if (u.uvoz.status === 'V_TEKU' && this.zdaj() >= u.konecOb)
        u.uvoz = this.zakljuci(storitev, u.uvoz);
    if (metoda === 'POST') {
      const obcina = telo.obcina?.trim() ?? '';
      if (obcina.length < 2)
        return neveljavno([{ pointer: '#/obcina', detail: 'Vpiši ime občine.' }]);
      if (
        seznam.some(
          (u) => u.uvoz.status === 'V_TEKU' && u.uvoz.obcina.toLowerCase() === obcina.toLowerCase(),
        )
      ) {
        return problem(409, 'Uvoz že teče', `Uvoz občine ${obcina} že teče. Počakaj, da se konča.`);
      }
      const skupno = {
        id: novId(),
        obcina,
        status: 'V_TEKU' as const,
        zacetek: new Date(this.zdaj()).toISOString(),
        konec: null,
        napaka: null,
      };
      const uvoz: Uvoz =
        storitev === 'naslovi'
          ? { ...skupno, steviloHisnihStevilk: 0, steviloStanovanj: 0 }
          : { ...skupno, steviloPrikljuckov: 0 };
      seznam.unshift({ uvoz, konecOb: this.zdaj() + TRAJANJE_UVOZA });
      return {
        status: 202,
        telo: uvoz,
        glave: { Location: `/v1/uvozi/${uvoz.id}`, 'Retry-After': '2' },
      };
    }
    if (!id) return { status: 200, telo: seznam.map((u) => u.uvoz) };
    const najden = seznam.find((u) => u.uvoz.id === id);
    return najden
      ? { status: 200, telo: najden.uvoz }
      : problem(404, 'Uvoza ni', 'Uvoz ne obstaja.');
  }

  private zakljuci(storitev: 'naslovi' | 'prikljucki', uvoz: Uvoz): Uvoz {
    const konec = new Date(this.zdaj()).toISOString();
    if (uvoz.obcina.toLowerCase() !== 'šentjur') {
      return {
        ...uvoz,
        status: 'NAPAKA',
        konec,
        napaka: 'Poskusni strežnik pozna samo občino Šentjur.',
      };
    }
    const stanovanj = POSKUSNI_NASLOVI.reduce((vsota, n) => vsota + n.stanovanja.length, 0);
    const prikljuckov = POSKUSNI_NASLOVI.filter(
      (n) => n.akos || n.tehnologija !== 'TM: FWA',
    ).length;
    return storitev === 'naslovi'
      ? {
          ...(uvoz as UvozNaslovov),
          status: 'KONCANO',
          konec,
          steviloHisnihStevilk: POSKUSNI_NASLOVI.length,
          steviloStanovanj: stanovanj,
        }
      : { ...(uvoz as UvozPrikljuckov), status: 'KONCANO', konec, steviloPrikljuckov: prikljuckov };
  }

  private shrani(): void {
    try {
      this.shramba?.setItem(KLJUC, JSON.stringify([...this.obmocja]));
    } catch {
      /* Shramba je polna ali onemogočena: podatki ostanejo v pomnilniku. */
    }
  }
}

function preveriIme(ime: string | undefined, najvec: number): NapakaPolja[] {
  const dolzina = ime?.trim().length ?? 0;
  if (!dolzina) return [{ pointer: '#/ime', detail: 'Vpiši ime.' }];
  return dolzina > najvec
    ? [{ pointer: '#/ime', detail: `Ime ima lahko največ ${najvec} znakov.` }]
    : [];
}

function preveriLik(lik: Lik | undefined): NapakaPolja[] {
  if (!lik) return [{ pointer: '#/lik', detail: 'Nariši lik.' }];
  if (lik.tip === 'KROG' && (!lik.sredisce || !lik.polmer))
    return [{ pointer: '#/lik', detail: 'Krog potrebuje središče in polmer.' }];
  if (lik.tip === 'KROG' && lik.polmer! > 2000)
    return [{ pointer: '#/lik/polmer', detail: 'Polmer je lahko največ 2.000 m.' }];
  if (lik.tip === 'POLIGON' && (lik.tocke?.length ?? 0) < 3)
    return [{ pointer: '#/lik/tocke', detail: 'Poligon potrebuje vsaj tri oglišča.' }];
  if (povrsina(lik) > NAJVECJA_POVRSINA)
    return [{ pointer: '#/lik', detail: 'Območje je preveliko. Največ je 4 km².' }];
  return [];
}

function problem(
  status: number,
  title: string,
  detail: string,
  errors?: NapakaPolja[],
): PoskusniOdgovor {
  const telo: Problem = { type: 'about:blank', title, status, detail, ...(errors && { errors }) };
  return { status, telo, glave: { 'Content-Type': 'application/problem+json' } };
}
const neveljavno = (errors: NapakaPolja[]) =>
  problem(422, 'Neveljavni podatki', errors[0].detail, errors);

function novId(): string {
  // crypto.randomUUID deluje samo na https in localhost, telefon v lokalnem omrežju pa je na http.
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function shrambaSeje(): Storage | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}
