import { Component, computed, input } from '@angular/core';
import { hisnaStevilka, vrstaTehnologije } from '../jedro/naslov';

/** Hišna tablica. Barva pove najboljšo Telemachovo tehnologijo, zapis ob njej isto pove z besedo. */
@Component({
  selector: 'app-tablica',
  template: `<span class="tablica" [class]="vrsta()" [class.odstranjena]="odstranjena()">{{
    oznaka()
  }}</span>`,
})
export class Tablica {
  readonly stevilka = input.required<number>();
  readonly dodatek = input<string | null>(null);
  readonly tehnologija = input<string | null>(null);
  readonly odstranjena = input(false);

  protected readonly oznaka = computed(() =>
    hisnaStevilka({ stevilka: this.stevilka(), dodatek: this.dodatek() }),
  );
  protected readonly vrsta = computed(() => vrstaTehnologije(this.tehnologija()));
}
