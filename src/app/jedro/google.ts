import { Service, computed, inject } from '@angular/core';
import { Nastavitve } from './nastavitve';

/** Dovoljenje samo za datoteke, ki jih ustvari ta aplikacija. Drugih tabel uporabnika ne vidi. */
const OBSEG = 'https://www.googleapis.com/auth/drive.file';
const SKRIPTA = 'https://accounts.google.com/gsi/client';

interface OdgovorZeton {
  access_token?: string;
  expires_in?: number | string;
  error?: string;
  scope?: string;
}
interface GoogleOauth {
  initTokenClient(nastavitve: {
    client_id: string;
    scope: string;
    callback: (odgovor: OdgovorZeton) => void;
    error_callback: (napaka: { type: string }) => void;
  }): { requestAccessToken(): void };
}
type OknoZGoogle = Window & { google?: { accounts: { oauth2: GoogleOauth } } };

/**
 * Prijava v Google za izvoz. Kratkoživ žeton ostane samo v pomnilniku te strani:
 * ne gre v localStorage in se po osvežitvi izgubi.
 */
@Service()
export class Google {
  private readonly nastavitve = inject(Nastavitve);
  private skripta: Promise<void> | null = null;
  private shranjen: { zeton: string; potece: number } | null = null;

  readonly nastavljen = computed(() => this.nastavitve.vrednosti().googleClientId.trim() !== '');

  /** Skripto naloži vnaprej, da se okno za prijavo odpre takoj ob kliku in ga brskalnik ne blokira. */
  pripravi(): Promise<void> {
    this.skripta ??= new Promise<void>((uspeh, neuspeh) => {
      const s = document.createElement('script');
      s.src = SKRIPTA;
      s.async = true;
      s.onload = () => uspeh();
      s.onerror = () => {
        this.skripta = null;
        s.remove();
        neuspeh(new Error('Googlove prijave ni mogoče naložiti. Preveri internetno povezavo.'));
      };
      document.head.append(s);
    });
    return this.skripta;
  }

  async zeton(): Promise<string> {
    if (this.shranjen && this.shranjen.potece > Date.now() + 60_000) return this.shranjen.zeton;
    await this.pripravi();
    const oauth = (window as OknoZGoogle).google!.accounts.oauth2;
    return new Promise<string>((uspeh, neuspeh) => {
      oauth
        .initTokenClient({
          client_id: this.nastavitve.vrednosti().googleClientId,
          scope: OBSEG,
          callback: (o) => {
            if (o.error || !o.access_token)
              return neuspeh(new Error('Google prijave ni potrdil. Poskusi znova.'));
            if (o.scope !== undefined && !o.scope.split(' ').includes(OBSEG)) {
              return neuspeh(
                new Error('Brez dovoljenja za Google Drive tabele ni mogoče ustvariti.'),
              );
            }
            this.shranjen = {
              zeton: o.access_token,
              potece: Date.now() + Number(o.expires_in ?? 0) * 1000,
            };
            uspeh(o.access_token);
          },
          error_callback: (n) => neuspeh(new Error(sporociloOkna(n.type))),
        })
        .requestAccessToken();
    });
  }

  pozabi(): void {
    this.shranjen = null;
  }
}

function sporociloOkna(vrsta: string): string {
  if (vrsta === 'popup_closed') return 'Okno za prijavo je bilo zaprto, tabela ni ustvarjena.';
  if (vrsta === 'popup_failed_to_open')
    return 'Brskalnik je blokiral okno za prijavo. Dovoli pojavna okna za to stran.';
  return 'Prijava v Google ni uspela. Poskusi znova.';
}
