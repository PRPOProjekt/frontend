import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Google } from '../jedro/google';
import { napakePrestreznik } from '../jedro/napake';
import { Nastavitve } from '../jedro/nastavitve';
import { Izvoz } from './izvoz';

const NASLOV = {
  id: 'a',
  naselje: 'Šentjur',
  ulica: 'Mestni trg',
  stevilka: 1,
  dodatek: null,
  postnaStevilka: '3230',
  posta: 'Šentjur',
  lat: 46.2,
  lon: 15.4,
  stanovanja: [],
  tehnologija: 'TM: COAX',
  akos: null,
  izbran: true,
};

describe('Izvoz', () => {
  let fixture: ComponentFixture<Izvoz>;
  let http: HttpTestingController;
  const element = () => fixture.nativeElement as HTMLElement;
  const gumb = (napis: string) =>
    [...element().querySelectorAll('button')].find((b) => b.textContent!.includes(napis))!;

  const odpri = async (poskusno: boolean) => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([napakePrestreznik])),
        provideHttpClientTesting(),
      ],
    });
    TestBed.inject(Nastavitve).uporabi({
      googleClientId: poskusno ? '' : 'id',
      poskusno: { naslovi: false, obmocja: false, prikljucki: false, izvozi: poskusno },
    });
    vi.spyOn(TestBed.inject(Google), 'pripravi').mockResolvedValue();
    fixture = TestBed.createComponent(Izvoz);
    fixture.componentRef.setInput('id', 'o-1');
    http = TestBed.inject(HttpTestingController);
    TestBed.tick();
    http.expectOne('/api/obmocja/v1/obmocja/o-1').flush({ id: 'o-1', ime: 'Center' });
    http
      .expectOne('/api/obmocja/v1/obmocja/o-1/naslovi')
      .flush([NASLOV, { ...NASLOV, id: 'b', stevilka: 2, izbran: false }]);
    await vi.waitFor(() => {
      TestBed.tick();
      const zahteva = http.expectOne('/api/izvozi/v1/predogledi');
      expect(zahteva.request.body.naslovi.length).toBe(1);
      zahteva.flush({
        ime: 'Predogled',
        steviloVrstic: 1,
        vrstice: [{ naslov: 'MESTNI TRG 1', tehnologija: 'TM: COAX', akos: '' }],
      });
    });
    await fixture.whenStable();
  };

  it('v predogled pošlje samo izbrane naslove, v poskusnem načinu pa Google izklopi', async () => {
    await odpri(true);
    expect(element().querySelector('td.naslov')!.textContent).toBe('MESTNI TRG 1');
    expect(gumb('Ustvari v Google Sheets').disabled).toBe(true);
    expect(gumb('Prenesi CSV').disabled).toBe(false);
  });

  it('žeton pošlje v glavi in pokaže povezavo do tabele', async () => {
    await odpri(false);
    vi.spyOn(TestBed.inject(Google), 'zeton').mockResolvedValue('zeton-123');
    gumb('Ustvari v Google Sheets').click();
    await vi.waitFor(() => {
      const zahteva = http.expectOne('/api/izvozi/v1/google-tabele');
      expect(zahteva.request.headers.get('Google-Access-Token')).toBe('zeton-123');
      expect(zahteva.request.body.ime).toBe('Center');
      zahteva.flush(
        { url: 'https://docs.google.com/spreadsheets/d/abc', steviloVrstic: 1 },
        { status: 201, statusText: 'Created' },
      );
    });
    await vi.waitFor(() => {
      TestBed.tick();
      expect(element().querySelector<HTMLAnchorElement>('.uspeh a')!.href).toBe(
        'https://docs.google.com/spreadsheets/d/abc',
      );
    });
  });

  it('po 401 žeton zavrže', async () => {
    await odpri(false);
    const google = TestBed.inject(Google);
    vi.spyOn(google, 'zeton').mockResolvedValue('potekel');
    const pozabi = vi.spyOn(google, 'pozabi');
    gumb('Ustvari v Google Sheets').click();
    await vi.waitFor(() =>
      http
        .expectOne('/api/izvozi/v1/google-tabele')
        .flush(
          { type: 'about:blank', title: 'Prijava je potekla', status: 401 },
          { status: 401, statusText: 'Unauthorized' },
        ),
    );
    await vi.waitFor(() => {
      TestBed.tick();
      expect(element().textContent).toContain('Prijava je potekla');
    });
    expect(pozabi).toHaveBeenCalled();
  });
});
