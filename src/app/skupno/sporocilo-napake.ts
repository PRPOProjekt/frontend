import { Component, computed, input, output } from '@angular/core';
import { NapakaApi } from '../jedro/napake';

@Component({
  selector: 'app-sporocilo-napake',
  template: `
    <div class="sporocilo napaka" role="alert">
      <p>
        <strong>{{ naslov() }}</strong>
        @if (opis()) {
          <span>{{ opis() }}</span>
        }
      </p>
      @if (smiselno()) {
        <button type="button" class="gumb" (click)="znova.emit()">Poskusi znova</button>
      }
    </div>
  `,
})
export class SporociloNapake {
  readonly napaka = input.required<unknown>();
  readonly ponovi = input(false);
  readonly znova = output<void>();

  protected readonly naslov = computed(() => {
    const n = this.napaka();
    return n instanceof NapakaApi
      ? n.naslov
      : n instanceof Error
        ? n.message
        : 'Nekaj je šlo narobe';
  });
  /** Česar ni, tudi drugič ne bo. */
  protected readonly smiselno = computed(() => {
    const n = this.napaka();
    return this.ponovi() && !(n instanceof NapakaApi && n.status === 404);
  });
  protected readonly opis = computed(() => {
    const n = this.napaka();
    if (!(n instanceof NapakaApi)) return '';
    return n.opis || n.polja.map((p) => p.detail).join(' ');
  });
}
