import type { NovIzvoz, Predogled } from '../api/izvozi';
import type { Lik, NaslovObmocja, Obmocje, Problem } from '../api/obmocja';
import type { Uvoz } from '../api/naslovi';
import { PoskusniStreznik } from './streznik';

const KROG: Lik = { tip: 'KROG', sredisce: { lat: 46.218024, lon: 15.395395 }, polmer: 100 };

describe('poskusni strežnik', () => {
  let ura = 0;
  let streznik: PoskusniStreznik;
  const ustvari = (lik: Lik = KROG, ime = 'Center') =>
    streznik.obdelaj('obmocja', 'POST', '/obmocja', { ime, lik });
  const naslovi = (id: string) =>
    streznik.obdelaj('obmocja', 'GET', `/obmocja/${id}/naslovi`, null).telo as NaslovObmocja[];

  beforeEach(() => {
    ura = Date.parse('2026-12-24T18:00:00Z');
    streznik = new PoskusniStreznik(() => ura, null);
  });

  it('krog 100 m okrog Ulice Dušana Kvedra 24 vrne 30 naslovov, 10 blokov in 124 vrstic', () => {
    const odgovor = ustvari();
    const obmocje = odgovor.telo as Obmocje;
    expect(odgovor.status).toBe(201);
    expect(odgovor.glave?.['Location']).toBe(`/v1/obmocja/${obmocje.id}`);
    const seznam = naslovi(obmocje.id);
    expect(seznam.length).toBe(30);
    expect(seznam.filter((n) => n.stanovanja.length >= 3).length).toBe(10);
    const izvoz: NovIzvoz = { ime: 'Center', stevilcenje: 'OD_N_DO_1', naslovi: seznam };
    expect(
      (streznik.obdelaj('izvozi', 'POST', '/predogledi', izvoz).telo as Predogled).steviloVrstic,
    ).toBe(124);
  });

  it('zapomni si odstranjen naslov', () => {
    const { id } = ustvari().telo as Obmocje;
    const prvi = naslovi(id)[0];
    const odgovor = streznik.obdelaj('obmocja', 'PATCH', `/obmocja/${id}/naslovi/${prvi.id}`, {
      izbran: false,
    });
    expect(odgovor.status).toBe(200);
    expect(naslovi(id).filter((n) => n.izbran).length).toBe(29);
    expect(
      (streznik.obdelaj('obmocja', 'GET', `/obmocja/${id}`, null).telo as Obmocje).steviloIzbranih,
    ).toBe(29);
  });

  it('preveliko območje in prazno ime zavrne z 422 in vsemi napakami naenkrat', () => {
    const odgovor = ustvari({ ...KROG, polmer: 1500 }, ' ');
    expect(odgovor.status).toBe(422);
    expect((odgovor.telo as Problem).errors?.map((e) => e.pointer)).toEqual(['#/ime', '#/lik']);
  });

  it('po izbrisu vrne 404', () => {
    const { id } = ustvari().telo as Obmocje;
    expect(streznik.obdelaj('obmocja', 'DELETE', `/obmocja/${id}`, null).status).toBe(204);
    expect(streznik.obdelaj('obmocja', 'GET', `/obmocja/${id}`, null).status).toBe(404);
  });

  it('uvoz najprej teče, drugi isti dobi 409, nato se konča', () => {
    const prvi = streznik.obdelaj('naslovi', 'POST', '/uvozi', { obcina: 'Šentjur' });
    expect(prvi.status).toBe(202);
    expect(prvi.glave?.['Retry-After']).toBe('2');
    expect(streznik.obdelaj('naslovi', 'POST', '/uvozi', { obcina: 'šentjur' }).status).toBe(409);
    ura += 5_000;
    const uvoz = streznik.obdelaj('naslovi', 'GET', `/uvozi/${(prvi.telo as Uvoz).id}`, null)
      .telo as Uvoz;
    expect(uvoz).toMatchObject({
      status: 'KONCANO',
      steviloHisnihStevilk: 137,
      steviloStanovanj: 460,
    });
  });

  it('tabele v Google Sheets ne hlini', () => {
    expect(
      streznik.obdelaj('izvozi', 'POST', '/google-tabele', {
        ime: 'x',
        stevilcenje: 'URADNO',
        naslovi: [],
      }).status,
    ).toBe(503);
  });
});
