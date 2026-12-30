import { TestBed } from '@angular/core/testing';
import { Google } from './google';
import { Nastavitve } from './nastavitve';

const OBSEG = 'https://www.googleapis.com/auth/drive.file';
type Klic = {
  callback: (o: object) => void;
  error_callback: (n: { type: string }) => void;
  client_id: string;
  scope: string;
};

describe('prijava v Google', () => {
  let klici: Klic[];
  let google: Google;

  beforeEach(() => {
    klici = [];
    TestBed.inject(Nastavitve).uporabi({ googleClientId: 'poskus.apps.googleusercontent.com' });
    google = TestBed.inject(Google);
    vi.spyOn(google, 'pripravi').mockResolvedValue();
    (window as unknown as { google: unknown }).google = {
      accounts: {
        oauth2: { initTokenClient: (k: Klic) => ({ requestAccessToken: () => klici.push(k) }) },
      },
    };
  });
  afterEach(() => delete (window as unknown as { google?: unknown }).google);
  const pocakaj = () => new Promise((r) => setTimeout(r));

  it('zahteva samo obseg drive.file in žeton uporabi ponovno', async () => {
    const prvi = google.zeton();
    await pocakaj();
    expect(klici[0]).toMatchObject({
      scope: OBSEG,
      client_id: 'poskus.apps.googleusercontent.com',
    });
    klici[0].callback({ access_token: 'zeton-1', expires_in: 3599, scope: OBSEG });
    expect(await prvi).toBe('zeton-1');
    expect(await google.zeton()).toBe('zeton-1');
    expect(klici.length).toBe(1);
    google.pozabi();
    void google.zeton();
    await pocakaj();
    expect(klici.length).toBe(2);
  });

  it('razloži zaprto okno in zavrnjeno dovoljenje', async () => {
    const zaprto = google.zeton();
    await pocakaj();
    klici[0].error_callback({ type: 'popup_closed' });
    await expect(zaprto).rejects.toThrow('Okno za prijavo je bilo zaprto');
    const brezObsega = google.zeton();
    await pocakaj();
    klici[1].callback({ access_token: 'x', expires_in: 3599, scope: 'openid' });
    await expect(brezObsega).rejects.toThrow('Brez dovoljenja za Google Drive');
  });
});
