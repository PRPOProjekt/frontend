import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import {
  FormField,
  FormRoot,
  TreeValidationResult,
  form,
  maxLength,
  required,
} from '@angular/forms/signals';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { Lik } from '../api/obmocja';
import { Api } from '../jedro/api';
import { opisLika, opisPovrsine, povrsina } from '../jedro/geometrija';
import { NapakaApi } from '../jedro/napake';
import { Nastavitve } from '../jedro/nastavitve';
import { StanjeKarte } from '../jedro/stanje-karte';
import { SporociloNapake } from '../skupno/sporocilo-napake';

/** Isto omejitev preveri storitev obmocja. Tu je zato, da uporabnik zve zanjo že med risanjem. */
const NAJVECJA_POVRSINA = 4_000_000;
/** Krog, za katerega je rezultat znan: 30 naslovov, med njimi 10 blokov. */
const PRIMER: Lik = { tip: 'KROG', sredisce: { lat: 46.218024, lon: 15.395395 }, polmer: 100 };

@Component({
  selector: 'app-novo-obmocje',
  imports: [FormField, FormRoot, SporociloNapake],
  templateUrl: './novo-obmocje.html',
})
export class NovoObmocje {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  protected readonly stanje = inject(StanjeKarte);
  private readonly nastavitve = inject(Nastavitve);
  protected readonly poskusno = computed(() => this.nastavitve.vrednosti().poskusno.obmocja);

  protected readonly model = signal({ ime: privzetoIme(new Date()) });
  protected readonly napaka = signal<unknown>(null);
  protected readonly obrazec = form(
    this.model,
    (polja) => {
      required(polja.ime, { message: 'Vpiši ime območja.' });
      maxLength(polja.ime, 80, { message: 'Ime ima lahko največ 80 znakov.' });
    },
    { submission: { action: () => this.poisci() } },
  );

  protected readonly opis = computed(() => {
    const lik = this.stanje.lik();
    return lik ? `${opisLika(lik)}, ${opisPovrsine(povrsina(lik))}` : '';
  });
  protected readonly preveliko = computed(() => {
    const lik = this.stanje.lik();
    return !!lik && povrsina(lik) > NAJVECJA_POVRSINA;
  });
  protected readonly polmer = computed(() => this.stanje.lik()?.polmer ?? null);

  constructor() {
    // S shranjenega območja pridemo na prazno ploščo, na novo narisan lik pa mora ostati.
    if (!this.stanje.osnutek()) this.stanje.pocisti();
    inject(DestroyRef).onDestroy(() => this.stanje.nacin.set(null));
  }

  protected nastaviPolmer(dogodek: Event): void {
    const polje = dogodek.target as HTMLInputElement;
    const lik = this.stanje.lik();
    const vrednost = Math.round(Number(polje.value));
    if (!lik?.sredisce || !Number.isFinite(vrednost)) return;
    const polmer = Math.min(2000, Math.max(1, vrednost));
    polje.value = String(polmer);
    this.stanje.lik.set({ ...lik, polmer });
  }

  protected pokaziPrimer(): void {
    this.stanje.narisi(PRIMER);
    this.stanje.priblizaj.update((n) => n + 1);
  }

  /** Napako storitve pri imenu pokaže ob polju, vse druge nad gumboma. */
  private async poisci(): Promise<TreeValidationResult> {
    const lik = this.stanje.lik();
    if (!lik) return undefined;
    this.napaka.set(null);
    try {
      const obmocje = await firstValueFrom(
        this.api.ustvariObmocje({ ime: this.model().ime.trim(), lik }),
      );
      this.stanje.osnutek.set(false);
      await this.router.navigate(['/obmocja', obmocje.id]);
      return undefined;
    } catch (e) {
      const priImenu = e instanceof NapakaApi ? e.zaPolje('#/ime') : null;
      if (priImenu) return { kind: 'storitev', message: priImenu, fieldTree: this.obrazec.ime };
      this.napaka.set(e);
      return undefined;
    }
  }
}

export function privzetoIme(datum: Date): string {
  const dan = new Intl.DateTimeFormat('sl-SI', { day: 'numeric', month: 'numeric' }).format(datum);
  const ura = new Intl.DateTimeFormat('sl-SI', { hour: 'numeric', minute: '2-digit' }).format(
    datum,
  );
  return `Območje ${dan} ob ${ura}`;
}
