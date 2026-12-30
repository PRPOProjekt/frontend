import { Component, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { polnNaslov, steviloStanovanj } from '../jedro/naslov';
import { StanjeKarte } from '../jedro/stanje-karte';
import { Tablica } from '../skupno/tablica';
import { Zemljevid } from '../zemljevid/zemljevid';

/** Plošča levo, zemljevid desno. Zemljevid ostane isti, ko se plošča zamenja. */
@Component({
  selector: 'app-karta',
  imports: [RouterOutlet, Tablica, Zemljevid],
  templateUrl: './karta.html',
  styleUrl: './karta.css',
})
export class Karta {
  protected readonly stanje = inject(StanjeKarte);
  protected readonly oznacen = this.stanje.oznacen;
  protected readonly naslov = computed(() => {
    const n = this.oznacen();
    return n ? polnNaslov(n) : '';
  });
  protected readonly kraj = computed(() => {
    const n = this.oznacen();
    if (!n) return '';
    const kraj = `${n.postnaStevilka} ${n.posta}`;
    return n.stanovanja.length ? `${kraj}, ${steviloStanovanj(n.stanovanja.length)}` : kraj;
  });
  protected readonly tehnologija = computed(() => {
    const n = this.oznacen();
    return [n?.tehnologija ?? 'Tehnologija ni znana', n?.akos].filter(Boolean).join(', ');
  });
  protected readonly navigacija = computed(() => {
    const n = this.oznacen();
    return n ? `https://www.google.com/maps/dir/?api=1&destination=${n.lat},${n.lon}` : '';
  });
}
