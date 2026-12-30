import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Uvoz as UvozNaslovov } from '../api/naslovi';
import type { Uvoz as UvozPrikljuckov } from '../api/prikljucki';
import { Api } from '../jedro/api';
import { API } from '../jedro/storitve';
import { mnozina } from '../jedro/naslov';
import { SporociloNapake } from '../skupno/sporocilo-napake';

type Uvoz = UvozNaslovov | UvozPrikljuckov;
/** Tako pogosto vprašamo za stanje, dokler kakšen uvoz teče. */
const OSVEZI_NA = 2_000;

@Component({
  selector: 'app-uvoz-storitve',
  imports: [DatePipe, SporociloNapake],
  templateUrl: './uvoz-storitve.html',
  styleUrl: './uvoz-storitve.css',
})
export class UvozStoritve {
  readonly storitev = input.required<'naslovi' | 'prikljucki'>();
  readonly naslov = input.required<string>();
  readonly obcina = input.required<string>();

  private readonly api = inject(Api);
  protected readonly uvozi = httpResource<Uvoz[]>(() => `${API[this.storitev()]}/uvozi`);
  protected readonly posiljam = signal(false);
  protected readonly napaka = signal<unknown>(null);
  protected readonly teceUvoz = computed(
    () => this.uvozi.hasValue() && this.uvozi.value().some((u) => u.status === 'V_TEKU'),
  );

  constructor() {
    effect((pocisti) => {
      // Ob vsakem novem odgovoru, v katerem uvoz še teče, naročimo naslednje vprašanje.
      if (!this.teceUvoz() || this.uvozi.isLoading()) return;
      const casovnik = setTimeout(() => this.uvozi.reload(), OSVEZI_NA);
      pocisti(() => clearTimeout(casovnik));
    });
  }

  protected async zacni(): Promise<void> {
    this.napaka.set(null);
    this.posiljam.set(true);
    try {
      await firstValueFrom(this.api.zacniUvoz(this.storitev(), this.obcina().trim()));
      this.uvozi.reload();
    } catch (napaka) {
      this.napaka.set(napaka);
    } finally {
      this.posiljam.set(false);
    }
  }

  protected izid(u: Uvoz): string {
    if (u.status === 'V_TEKU') return 'Uvažam …';
    if (u.status === 'NAPAKA') return u.napaka ?? 'Uvoz ni uspel.';
    return 'steviloPrikljuckov' in u
      ? mnozina(u.steviloPrikljuckov, 'priključek', 'priključka', 'priključki', 'priključkov')
      : `${mnozina(u.steviloHisnihStevilk, 'hišna številka', 'hišni številki', 'hišne številke', 'hišnih številk')}, ` +
          mnozina(u.steviloStanovanj, 'stanovanje', 'stanovanji', 'stanovanja', 'stanovanj');
  }
}
