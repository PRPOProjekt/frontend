import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { Obmocje } from '../api/obmocja';
import { Api } from '../jedro/api';
import { opisPovrsine } from '../jedro/geometrija';
import { steviloNaslovov } from '../jedro/naslov';
import { StanjeKarte } from '../jedro/stanje-karte';
import { API } from '../jedro/storitve';
import { SporociloNapake } from '../skupno/sporocilo-napake';

@Component({
  selector: 'app-shranjena-obmocja',
  imports: [DatePipe, RouterLink, SporociloNapake],
  templateUrl: './shranjena-obmocja.html',
  styleUrl: './shranjena-obmocja.css',
})
export class ShranjenaObmocja {
  private readonly api = inject(Api);
  protected readonly obmocja = httpResource<Obmocje[]>(() => `${API.obmocja}/obmocja`);
  protected readonly zaIzbris = signal<string | null>(null);
  protected readonly napaka = signal<unknown>(null);
  protected readonly naslovov = steviloNaslovov;
  protected readonly povrsina = opisPovrsine;

  constructor() {
    inject(StanjeKarte).pocisti();
  }

  protected async izbrisi(id: string): Promise<void> {
    this.napaka.set(null);
    try {
      await firstValueFrom(this.api.izbrisiObmocje(id));
      this.obmocja.set((this.obmocja.value() ?? []).filter((o) => o.id !== id));
    } catch (napaka) {
      this.napaka.set(napaka);
    } finally {
      this.zaIzbris.set(null);
    }
  }
}
