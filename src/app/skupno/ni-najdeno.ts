import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-ni-najdeno',
  imports: [RouterLink],
  template: `
    <h1>Te strani ni</h1>
    <p>Povezava je napačna ali zastarela. <a routerLink="/">Odpri zemljevid.</a></p>
  `,
  styles: `
    :host {
      display: block;
      max-width: 640px;
      padding: 32px var(--rob);
    }
  `,
})
export class NiNajdeno {}
