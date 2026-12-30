import { Component, computed, inject, signal } from '@angular/core';
import { Nastavitve } from '../jedro/nastavitve';
import { StanjeKarte } from '../jedro/stanje-karte';
import { UvozStoritve } from './uvoz-storitve';

@Component({
  selector: 'app-uvozi',
  imports: [UvozStoritve],
  template: `
    <h1>Uvoz podatkov</h1>
    <p>
      Naslovi in priključki se iz registrov GURS prenesejo za celo občino. Ponovni uvoz zamenja
      stare podatke.
    </p>
    <label>
      Občina
      <input
        type="text"
        autocomplete="off"
        placeholder="na primer Šentjur"
        [value]="obcina()"
        (input)="obcina.set($any($event.target).value)"
      />
    </label>
    @if (poskusno()) {
      <p class="pomoc">V poskusnem načinu je uvoz simuliran in pozna samo občino Šentjur.</p>
    }
    <app-uvoz-storitve storitev="naslovi" naslov="Naslovi in stanovanja" [obcina]="obcina()" />
    <app-uvoz-storitve
      storitev="prikljucki"
      naslov="Tehnologija po operaterjih"
      [obcina]="obcina()"
    />
  `,
})
export class Uvozi {
  private readonly nastavitve = inject(Nastavitve);
  protected readonly obcina = signal('');
  protected readonly poskusno = computed(() => {
    const { naslovi, prikljucki } = this.nastavitve.vrednosti().poskusno;
    return naslovi || prikljucki;
  });

  constructor() {
    inject(StanjeKarte).pocisti();
  }
}
