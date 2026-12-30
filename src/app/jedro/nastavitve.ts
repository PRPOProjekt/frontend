import { Service, computed, signal } from '@angular/core';
import { Storitev } from './storitve';

export interface VrednostiNastavitev {
  /** ID odjemalca OAuth iz Google Cloud. Ni skrivnost, zato je lahko v config.json. */
  googleClientId: string;
  /** true: odgovarja poskusni strežnik v brskalniku, false: prava storitev. */
  poskusno: Record<Storitev, boolean>;
  zacetek: { lat: number; lon: number; povecava: number };
}

const PRIVZETE: VrednostiNastavitev = {
  googleClientId: '',
  poskusno: { naslovi: false, obmocja: false, prikljucki: false, izvozi: false },
  zacetek: { lat: 46.2179, lon: 15.3948, povecava: 17 },
};

/** Nastavitve se preberejo ob zagonu, zato je ista slika Docker uporabna v vseh okoljih. */
@Service()
export class Nastavitve {
  readonly vrednosti = signal<VrednostiNastavitev>(PRIVZETE);
  readonly vsePoskusno = computed(() => Object.values(this.vrednosti().poskusno).every(Boolean));
  readonly poskusneStoritve = computed(() =>
    (Object.entries(this.vrednosti().poskusno) as [Storitev, boolean][])
      .filter(([, poskusna]) => poskusna)
      .map(([ime]) => ime),
  );

  async nalozi(): Promise<void> {
    try {
      const odgovor = await fetch('config.json', { cache: 'no-store' });
      if (!odgovor.ok) throw new Error(`config.json: ${odgovor.status}`);
      this.uporabi(await odgovor.json());
    } catch (napaka) {
      console.error('Nastavitev ni mogoče prebrati, veljajo privzete.', napaka);
    }
  }

  uporabi(delne: Partial<VrednostiNastavitev>): void {
    this.vrednosti.set({
      ...PRIVZETE,
      ...delne,
      poskusno: { ...PRIVZETE.poskusno, ...delne.poskusno },
      zacetek: { ...PRIVZETE.zacetek, ...delne.zacetek },
    });
  }
}
