import { httpResource } from '@angular/common/http';
import { Component, computed, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { GoogleTabela, NovIzvoz, Predogled } from '../api/izvozi';
import type { NaslovObmocja, Obmocje } from '../api/obmocja';
import { Api } from '../jedro/api';
import { Google } from '../jedro/google';
import { NapakaApi } from '../jedro/napake';
import { steviloNaslovov, steviloVrstic } from '../jedro/naslov';
import { Nastavitve } from '../jedro/nastavitve';
import { API } from '../jedro/storitve';
import { SporociloNapake } from '../skupno/sporocilo-napake';

/** Več vrstic v predogledu samo upočasni stran, v tabelo gredo vedno vse. */
const NAJVEC_V_PREDOGLEDU = 300;

@Component({
  selector: 'app-izvoz',
  imports: [RouterLink, SporociloNapake],
  templateUrl: './izvoz.html',
  styleUrl: './izvoz.css',
})
export class Izvoz {
  readonly id = input.required<string>();

  private readonly api = inject(Api);
  private readonly google = inject(Google);
  private readonly nastavitve = inject(Nastavitve);

  protected readonly obmocje = httpResource<Obmocje>(() => `${API.obmocja}/obmocja/${this.id()}`);
  protected readonly naslovi = httpResource<NaslovObmocja[]>(
    () => `${API.obmocja}/obmocja/${this.id()}/naslovi`,
  );
  protected readonly stevilcenje = signal<NovIzvoz['stevilcenje']>('OD_N_DO_1');
  protected readonly ime = linkedSignal(() =>
    this.obmocje.hasValue() ? this.obmocje.value().ime : '',
  );

  private readonly izbrani = computed<NovIzvoz['naslovi']>(() =>
    (this.naslovi.hasValue() ? this.naslovi.value() : [])
      .filter((n) => n.izbran)
      .map(({ ulica, naselje, stevilka, dodatek, stanovanja, tehnologija, akos }) => ({
        ulica,
        naselje,
        stevilka,
        dodatek,
        stanovanja,
        tehnologija,
        akos,
      })),
  );
  protected readonly brezNaslovov = computed(
    () => this.naslovi.hasValue() && this.izbrani().length === 0,
  );

  /** Predogled je odvisen od naslovov in številčenja, ne od imena tabele. */
  protected readonly predogled = httpResource<Predogled>(() =>
    this.izbrani().length
      ? {
          url: `${API.izvozi}/predogledi`,
          method: 'POST',
          body: {
            ime: 'Predogled',
            stevilcenje: this.stevilcenje(),
            naslovi: this.izbrani(),
          } satisfies NovIzvoz,
        }
      : undefined,
  );
  protected readonly vrstice = computed(() =>
    this.predogled.hasValue() ? this.predogled.value().vrstice.slice(0, NAJVEC_V_PREDOGLEDU) : [],
  );
  protected readonly skritih = computed(() =>
    this.predogled.hasValue() ? this.predogled.value().steviloVrstic - this.vrstice().length : 0,
  );
  protected readonly povzetek = computed(() =>
    this.predogled.hasValue()
      ? `${steviloNaslovov(this.izbrani().length)}, ${steviloVrstic(this.predogled.value().steviloVrstic)}`
      : '',
  );
  protected readonly steviloVrstic = steviloVrstic;

  protected readonly googleNaVoljo = computed(
    () => this.google.nastavljen() && !this.nastavitve.vrednosti().poskusno.izvozi,
  );
  protected readonly delam = signal<'google' | 'csv' | null>(null);
  protected readonly napaka = signal<unknown>(null);
  protected readonly tabela = signal<GoogleTabela | null>(null);

  constructor() {
    effect(() => {
      if (this.googleNaVoljo()) this.google.pripravi().catch(() => undefined);
    });
  }

  protected async izvoziVGoogle(): Promise<void> {
    await this.izvedi('google', async (izvoz) => {
      const zeton = await this.google.zeton();
      this.tabela.set(await firstValueFrom(this.api.ustvariGoogleTabelo(zeton, izvoz)));
    });
  }

  protected async prenesiCsv(): Promise<void> {
    await this.izvedi('csv', async (izvoz) => {
      const csv = await firstValueFrom(this.api.pripraviCsv(izvoz));
      shraniDatoteko(`${izvoz.ime.replace(/[\\/:*?"<>|]+/g, '-')}.csv`, csv);
    });
  }

  private async izvedi(
    kaj: 'google' | 'csv',
    delo: (izvoz: NovIzvoz) => Promise<void>,
  ): Promise<void> {
    this.napaka.set(null);
    this.tabela.set(null);
    this.delam.set(kaj);
    try {
      const ime = this.ime().trim() || (this.obmocje.value()?.ime ?? 'Naslovi');
      await delo({ ime, stevilcenje: this.stevilcenje(), naslovi: this.izbrani() });
    } catch (napaka) {
      if (napaka instanceof NapakaApi && napaka.status === 401) this.google.pozabi();
      this.napaka.set(napaka);
    } finally {
      this.delam.set(null);
    }
  }
}

function shraniDatoteko(ime: string, vsebina: string): void {
  const url = URL.createObjectURL(new Blob([vsebina], { type: 'text/csv;charset=utf-8' }));
  const povezava = document.createElement('a');
  povezava.href = url;
  povezava.download = ime;
  povezava.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
