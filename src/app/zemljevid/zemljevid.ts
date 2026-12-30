import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import * as L from 'leaflet';
import '@geoman-io/leaflet-geoman-free';
import type { Lik, NaslovObmocja } from '../api/obmocja';
import { hisnaStevilka, polnNaslov, vrstaTehnologije } from '../jedro/naslov';
import { Nastavitve } from '../jedro/nastavitve';
import { NacinRisanja, StanjeKarte } from '../jedro/stanje-karte';
import { POMOZNA_CRTA, SLOG_LIKA, izPlasti, vPlast } from './liki';
import { vklopiProstoRisanje } from './prosto-risanje';

const OBLIKE: Record<Exclude<NacinRisanja, 'prosto'>, 'Circle' | 'Rectangle' | 'Polygon'> = {
  krog: 'Circle',
  pravokotnik: 'Rectangle',
  poligon: 'Polygon',
};
const NAMIGI: Record<NacinRisanja, string> = {
  prosto: 'Drži levi gumb ali prst in obriši območje v eni potezi.',
  krog: 'Klikni v središče, nato tja, kjer naj bo rob.',
  pravokotnik: 'Klikni prvi vogal, nato nasprotnega.',
  poligon: 'Klikni oglišča po vrsti in končaj na prvem.',
};
/** Od te povečave naprej so na zemljevidu tablice, prej samo pike. */
const POVECAVA_TABLIC = 17;
/** Pri več ogliščih vmesne točke za dodajanje novih samo prekrivajo rob. */
const VMESNE_TOCKE_DO = 12;

@Component({
  selector: 'app-zemljevid',
  templateUrl: './zemljevid.html',
  styleUrl: './zemljevid.css',
  host: { '(document:keydown.escape)': 'stanje.nacin.set(null)' },
})
export class Zemljevid {
  protected readonly stanje = inject(StanjeKarte);
  private readonly nastavitve = inject(Nastavitve);
  private readonly router = inject(Router);
  private readonly platno = viewChild.required<ElementRef<HTMLElement>>('platno');

  protected readonly orodja: { nacin: NacinRisanja; ime: string }[] = [
    { nacin: 'prosto', ime: 'Prosto' },
    { nacin: 'krog', ime: 'Krog' },
    { nacin: 'pravokotnik', ime: 'Pravokotnik' },
    { nacin: 'poligon', ime: 'Poligon' },
  ];
  protected readonly namigi = NAMIGI;
  protected readonly napakaLokacije = signal('');

  private readonly karta = signal<L.Map | null>(null);
  private plastLika: L.Circle | L.Polygon | null = null;
  private narisan = '';
  private readonly oznake = new Map<string, { oznaka: L.Marker; tablica: HTMLElement }>();
  private mojaLokacija: L.CircleMarker | null = null;

  constructor() {
    afterNextRender(() => this.karta.set(this.ustvari()));

    effect(() => {
      const karta = this.karta();
      const lik = this.stanje.lik();
      const osnutek = this.stanje.osnutek();
      if (karta) this.narisiLik(karta, lik, osnutek);
    });
    effect(() => {
      const karta = this.karta();
      const naslovi = this.stanje.naslovi();
      if (karta) this.narisiNaslove(karta, naslovi);
    });
    effect(() => {
      const karta = this.karta();
      const id = this.stanje.oznacenId();
      if (karta) this.oznaci(karta, id);
    });
    effect(() => {
      const karta = this.karta();
      if (this.stanje.priblizaj() === 0 || !karta) return;
      const lik = untracked(this.stanje.lik);
      if (lik) karta.fitBounds(this.meje(lik), { padding: [40, 40], maxZoom: 18 });
    });
    effect((pospravi) => {
      const karta = this.karta();
      const nacin = this.stanje.nacin();
      if (!karta) return;
      karta.pm.disableDraw();
      if (nacin === 'prosto')
        pospravi(
          vklopiProstoRisanje(karta, (tocke) => this.konecRisanja({ tip: 'POLIGON', tocke })),
        );
      else if (nacin)
        karta.pm.enableDraw(OBLIKE[nacin], { snappable: false, allowSelfIntersection: false });
    });

    inject(DestroyRef).onDestroy(() => {
      this.stanje.nacin.set(null);
      this.karta()?.remove();
    });
  }

  protected preklopi(nacin: NacinRisanja): void {
    this.stanje.nacin.update((trenutni) => (trenutni === nacin ? null : nacin));
  }

  protected poisciMe(): void {
    this.napakaLokacije.set('');
    this.karta()?.locate({ setView: true, maxZoom: 18, enableHighAccuracy: true, timeout: 10_000 });
  }

  private konecRisanja(lik: Lik): void {
    this.stanje.nacin.set(null);
    this.stanje.narisi(lik);
    void this.router.navigateByUrl('/');
  }

  private ustvari(): L.Map {
    const shranjen = this.stanje.pogled;
    const zacetek = shranjen ?? this.nastavitve.vrednosti().zacetek;
    const karta = L.map(this.platno().nativeElement, { zoomControl: false, maxZoom: 19 }).setView(
      [zacetek.lat, zacetek.lon],
      zacetek.povecava,
    );
    L.control
      .zoom({ position: 'bottomright', zoomInTitle: 'Približaj', zoomOutTitle: 'Oddalji' })
      .addTo(karta);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, podatki: Geodetska uprava RS',
    }).addTo(karta);
    karta.attributionControl.setPrefix(false);

    karta.pm.setLang('en', {
      tooltips: {
        firstVertex: 'Klikni za prvo oglišče',
        continueLine: 'Klikni za naslednje oglišče',
        finishPoly: 'Klikni prvo oglišče, da skleneš poligon',
        finishRect: 'Klikni nasprotni vogal',
        startCircle: 'Klikni v središče kroga',
        finishCircle: 'Klikni tja, kjer naj bo rob',
      },
    });
    karta.pm.setPathOptions(SLOG_LIKA);
    karta.pm.setGlobalOptions({ templineStyle: { color: '#1f2a30' }, hintlineStyle: POMOZNA_CRTA });

    karta.on('pm:create', (e) => {
      const lik = izPlasti(e.layer);
      e.layer.remove();
      this.konecRisanja(lik);
    });
    const povecava = () =>
      this.platno().nativeElement.classList.toggle('dalec', karta.getZoom() < POVECAVA_TABLIC);
    karta.on('zoomend', povecava);
    povecava();
    const zapomniPogled = () => {
      const s = karta.getCenter();
      this.stanje.pogled = { lat: s.lat, lon: s.lng, povecava: karta.getZoom() };
    };
    karta.on('moveend', zapomniPogled);
    // Območje, odprto neposredno s povezavo, mora zemljevid še poiskati, zato takrat pogleda ne shranimo.
    if (shranjen || !this.stanje.lik()) zapomniPogled();
    karta.on('click', () => {
      if (!this.stanje.nacin()) this.stanje.oznacenId.set(null);
    });
    karta.on('locationfound', (e) => {
      this.mojaLokacija?.remove();
      this.mojaLokacija = L.circleMarker(e.latlng, {
        radius: 7,
        color: '#fff',
        weight: 3,
        fillColor: '#1d4e9e',
        fillOpacity: 1,
        interactive: false,
        pmIgnore: true,
      }).addTo(karta);
    });
    karta.on('locationerror', () =>
      this.napakaLokacije.set('Lokacije ni mogoče dobiti. Dovoli jo v brskalniku.'),
    );

    const opazovalec = new ResizeObserver(() => karta.invalidateSize({ pan: false }));
    opazovalec.observe(this.platno().nativeElement);
    karta.on('unload', () => opazovalec.disconnect());
    return karta;
  }

  private narisiLik(karta: L.Map, lik: Lik | null, osnutek: boolean): void {
    const podpis = lik ? `${osnutek}${JSON.stringify(lik)}` : '';
    if (podpis === this.narisan) return;
    this.narisan = podpis;
    this.plastLika?.remove();
    this.plastLika = null;
    if (!lik) return;
    const plast = vPlast(lik).addTo(karta);
    this.plastLika = plast;
    if (!osnutek) {
      plast.options.pmIgnore = true;
      return;
    }
    plast.pm.enable({
      allowSelfIntersection: false,
      snappable: false,
      hintlineStyle: POMOZNA_CRTA,
      hideMiddleMarkers: (lik.tocke?.length ?? 0) > VMESNE_TOCKE_DO,
    } as L.PM.EditModeOptions);
    plast.on('pm:change pm:edit', () => {
      const novi = izPlasti(plast);
      // Podpis nastavimo prej, da lika med vlečenjem ne rišemo znova.
      this.narisan = `true${JSON.stringify(novi)}`;
      this.stanje.lik.set(novi);
    });
  }

  private narisiNaslove(karta: L.Map, naslovi: NaslovObmocja[]): void {
    const potrebni = new Set(naslovi.map((n) => n.id));
    for (const [id, { oznaka }] of this.oznake) {
      if (!potrebni.has(id)) {
        oznaka.remove();
        this.oznake.delete(id);
      }
    }
    for (const n of naslovi) {
      let zapis = this.oznake.get(n.id);
      if (!zapis) {
        const tablica = document.createElement('span');
        tablica.textContent = hisnaStevilka(n);
        const oznaka = L.marker([n.lat, n.lon], {
          icon: L.divIcon({ className: 'oznaka', html: tablica, iconSize: [0, 0] }),
          title: polnNaslov(n),
          keyboard: false,
          riseOnHover: true,
          pmIgnore: true,
        }).addTo(karta);
        oznaka.on('click', () => this.stanje.oznacenId.set(n.id));
        zapis = { oznaka, tablica };
        this.oznake.set(n.id, zapis);
      }
      zapis.tablica.className = `tablica ${vrstaTehnologije(n.tehnologija)}${n.izbran ? '' : ' odstranjena'}`;
    }
    this.oznaci(karta, untracked(this.stanje.oznacenId));
  }

  private oznaci(karta: L.Map, id: string | null): void {
    for (const [kljuc, { oznaka, tablica }] of this.oznake) {
      const oznacena = kljuc === id;
      tablica.classList.toggle('oznacena', oznacena);
      oznaka.setZIndexOffset(oznacena ? 1000 : 0);
      // Spodaj levo se odpre kartica s podrobnostmi, tablica mora ostati nad njo.
      if (oznacena)
        karta.panInside(oznaka.getLatLng(), {
          paddingTopLeft: [40, 80],
          paddingBottomRight: [40, 200],
        });
    }
  }

  private meje(lik: Lik): L.LatLngBounds {
    if (lik.tip === 'KROG')
      return L.latLng(lik.sredisce!.lat, lik.sredisce!.lon).toBounds(lik.polmer! * 2);
    return L.latLngBounds((lik.tocke ?? []).map((t) => [t.lat, t.lon] as L.LatLngTuple));
  }
}
