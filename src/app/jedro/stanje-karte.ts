import { Service, computed, signal } from '@angular/core';
import type { Lik, NaslovObmocja } from '../api/obmocja';
import { istiLik } from './geometrija';

export type NacinRisanja = 'prosto' | 'krog' | 'pravokotnik' | 'poligon';

/** Skupno stanje zemljevida in plošče ob njem. Podatke piše plošča, riše jih zemljevid. */
@Service()
export class StanjeKarte {
  readonly lik = signal<Lik | null>(null);
  /** Lik je še osnutek: na zemljevidu ga lahko spreminjaš. */
  readonly osnutek = signal(false);
  readonly nacin = signal<NacinRisanja | null>(null);
  readonly naslovi = signal<NaslovObmocja[]>([]);
  readonly oznacenId = signal<string | null>(null);
  readonly oznacen = computed(() => this.naslovi().find((n) => n.id === this.oznacenId()) ?? null);
  /** Vsaka sprememba števca zemljevid približa trenutnemu liku. */
  readonly priblizaj = signal(0);
  /** Zadnji pogled, da se zemljevid po vrnitvi z izvoza odpre na istem mestu. */
  pogled: { lat: number; lon: number; povecava: number } | null = null;

  narisi(lik: Lik): void {
    this.lik.set(lik);
    this.osnutek.set(true);
    this.naslovi.set([]);
    this.oznacenId.set(null);
  }

  pocisti(): void {
    this.lik.set(null);
    this.osnutek.set(false);
    this.nacin.set(null);
    this.naslovi.set([]);
    this.oznacenId.set(null);
  }

  /** Odpre shranjen lik. Zemljevid premakne samo, če ta lik še ni na njem. */
  odpri(lik: Lik): void {
    const isti = istiLik(this.lik(), lik);
    this.lik.set(lik);
    this.osnutek.set(false);
    if (!isti || !this.pogled) this.priblizaj.update((n) => n + 1);
  }
}
