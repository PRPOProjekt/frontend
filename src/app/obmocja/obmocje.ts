import { httpResource } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { NaslovObmocja, Obmocje as ObmocjeDto } from '../api/obmocja';
import { Api } from '../jedro/api';
import {
  imeUlice,
  jeBlok,
  polnNaslov,
  steviloBlokov,
  steviloNaslovov,
  steviloStanovanj,
} from '../jedro/naslov';
import { Nastavitve } from '../jedro/nastavitve';
import { StanjeKarte } from '../jedro/stanje-karte';
import { API } from '../jedro/storitve';
import { SporociloNapake } from '../skupno/sporocilo-napake';
import { Tablica } from '../skupno/tablica';

@Component({
  selector: 'app-obmocje',
  imports: [RouterLink, SporociloNapake, Tablica],
  templateUrl: './obmocje.html',
  styleUrl: './obmocje.css',
})
export class Obmocje {
  /** Iz poti /obmocja/:id. */
  readonly id = input.required<string>();

  private readonly api = inject(Api);
  protected readonly stanje = inject(StanjeKarte);
  private readonly nastavitve = inject(Nastavitve);
  protected readonly poskusno = computed(() => this.nastavitve.vrednosti().poskusno.obmocja);

  protected readonly obmocje = httpResource<ObmocjeDto>(
    () => `${API.obmocja}/obmocja/${this.id()}`,
  );
  protected readonly naslovi = httpResource<NaslovObmocja[]>(
    () => `${API.obmocja}/obmocja/${this.id()}/naslovi`,
  );
  protected readonly napakaIzbora = signal<unknown>(null);

  private readonly vsi = computed(() => (this.naslovi.hasValue() ? this.naslovi.value() : []));
  protected readonly izbrani = computed(() => this.vsi().filter((n) => n.izbran));
  protected readonly povzetek = computed(() => {
    const izbrani = this.izbrani();
    const odstranjenih = this.vsi().length - izbrani.length;
    const osnova = `${steviloNaslovov(izbrani.length)}, od tega ${steviloBlokov(izbrani.filter(jeBlok).length)}`;
    return odstranjenih ? `${osnova}. Odstranjenih: ${odstranjenih}.` : osnova;
  });
  protected readonly ulice = computed(() => {
    const skupine = new Map<string, NaslovObmocja[]>();
    for (const n of this.vsi()) {
      const ulica = imeUlice(n);
      skupine.set(ulica, [...(skupine.get(ulica) ?? []), n]);
    }
    return [...skupine].map(([ime, naslovi]) => ({ ime, naslovi }));
  });

  protected readonly stanovanja = steviloStanovanj;
  protected readonly polnNaslov = polnNaslov;

  constructor() {
    effect(() => {
      if (this.obmocje.hasValue()) this.stanje.odpri(this.obmocje.value().lik);
    });
    effect(() => this.stanje.naslovi.set(this.vsi()));
    effect(() => {
      const id = this.stanje.oznacenId();
      // Na telefonu je seznam pod zemljevidom, premik bi zemljevid skril.
      if (id && window.matchMedia?.('(min-width: 861px)').matches) {
        document
          .getElementById(`naslov-${id}`)
          ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    });
    inject(DestroyRef).onDestroy(() => this.stanje.naslovi.set([]));
  }

  protected tehnologija(n: NaslovObmocja): string {
    return [n.tehnologija ?? 'tehnologija ni znana', n.akos].filter(Boolean).join(', ');
  }

  /** Zaslon se spremeni takoj, ob napaki storitve pa se vrne na prejšnje stanje. */
  protected async preklopi(n: NaslovObmocja): Promise<void> {
    this.napakaIzbora.set(null);
    this.zamenjaj({ ...n, izbran: !n.izbran });
    try {
      this.zamenjaj(await firstValueFrom(this.api.spremeniIzbor(this.id(), n.id, !n.izbran)));
    } catch (napaka) {
      this.zamenjaj(n);
      this.napakaIzbora.set(napaka);
    }
  }

  private zamenjaj(novi: NaslovObmocja): void {
    this.naslovi.set(this.vsi().map((n) => (n.id === novi.id ? novi : n)));
  }
}
