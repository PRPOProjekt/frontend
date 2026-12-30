import type { NaslovIzvoza } from '../api/izvozi';
import { sestaviVrstice, vCsv } from './vrstice';

const naslov = (n: Partial<NaslovIzvoza>): NaslovIzvoza => ({
  naselje: 'Šentjur',
  ulica: 'Ulica Dušana Kvedra',
  stevilka: 24,
  stanovanja: [],
  ...n,
});
const naslovi = (seznam: NaslovIzvoza[], stevilcenje: 'OD_N_DO_1' | 'URADNO' = 'OD_N_DO_1') =>
  sestaviVrstice({ stevilcenje, naslovi: seznam }).map((v) => v.naslov);

describe('vrstice za teren', () => {
  it('hiša dobi eno vrstico, pripona je za poševnico', () => {
    expect(
      naslovi([naslov({ ulica: null, naselje: 'Ljubično', stevilka: 6, dodatek: 'a' })]),
    ).toEqual(['LJUBIČNO 6/A']);
  });

  it('blok šteje od števila stanovanj do 1', () => {
    expect(naslovi([naslov({ stanovanja: [12, 13, 24, 25] })])).toEqual([
      'ULICA DUŠANA KVEDRA 24 - 4',
      'ULICA DUŠANA KVEDRA 24 - 3',
      'ULICA DUŠANA KVEDRA 24 - 2',
      'ULICA DUŠANA KVEDRA 24 - 1',
    ]);
  });

  it('uradne številke ohranijo luknje', () => {
    expect(
      naslovi([naslov({ stanovanja: [1, 2, 70, 3] })], 'URADNO').map((v) => v.split(' - ')[1]),
    ).toEqual(['70', '3', '2', '1']);
  });

  it('stavba z enim ali dvema stanovanjema ni blok', () => {
    expect(naslovi([naslov({ stanovanja: [1, 2] })])).toEqual(['ULICA DUŠANA KVEDRA 24']);
  });

  it('uredi po ulici, nato po številki, nato po priponi', () => {
    const seznam = [
      naslov({ stevilka: 10 }),
      naslov({ stevilka: 9, dodatek: 'b' }),
      naslov({ stevilka: 9 }),
      naslov({ stevilka: 9, dodatek: 'a' }),
      naslov({ ulica: 'Šolska ulica', stevilka: 1 }),
      naslov({ ulica: 'Savinjska cesta', stevilka: 1 }),
      naslov({ ulica: 'Cesta Valentina Orožna', stevilka: 1 }),
    ];
    expect(naslovi(seznam)).toEqual([
      'CESTA VALENTINA OROŽNA 1',
      'SAVINJSKA CESTA 1',
      'ŠOLSKA ULICA 1',
      'ULICA DUŠANA KVEDRA 9',
      'ULICA DUŠANA KVEDRA 9/A',
      'ULICA DUŠANA KVEDRA 9/B',
      'ULICA DUŠANA KVEDRA 10',
    ]);
  });

  it('CSV ima pet stolpcev, BOM in pravilno ubežane narekovaje', () => {
    const csv = vCsv([{ naslov: 'ULICA "A", 1', tehnologija: 'TM: COAX', akos: '' }]);
    expect(csv).toBe(
      '\uFEFFNASLOVI,OPOMBE,DATUM,TEHNOLOGIJA,AKOS\r\n"ULICA ""A"", 1",,,TM: COAX,\r\n',
    );
  });
});
