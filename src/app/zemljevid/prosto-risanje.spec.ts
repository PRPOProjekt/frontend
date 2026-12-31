import * as L from 'leaflet';
import type { Tocka } from '../api/obmocja';
import { Pika, brezKrizanja, ocisti, vklopiProstoRisanje } from './prosto-risanje';

const krog = (kotDo: number, korakov = 400): Pika[] =>
  Array.from({ length: korakov }, (_, i) => {
    const kot = (kotDo * i) / (korakov - 1);
    return { x: 300 + 150 * Math.cos(kot), y: 300 + 150 * Math.sin(kot) };
  });

const tocke = (...pari: [number, number][]): Pika[] => pari.map(([x, y]) => ({ x, y }));

const povrsina = (oblika: Pika[]): number =>
  Math.abs(
    oblika.reduce((vsota, a, i) => {
      const b = oblika[(i + 1) % oblika.length];
      return vsota + a.x * b.y - b.x * a.y;
    }, 0),
  ) / 2;

/** Najmanjša razdalja med nesosednjima robovoma. Pri preprostem poligonu je večja od 0. */
function najblizjaRobova(oblika: Pika[]): number {
  const n = oblika.length;
  const doDaljice = (p: Pika, a: Pika, b: Pika) => {
    const d2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
    const t = Math.max(
      0,
      Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / d2),
    );
    return Math.hypot(p.x - a.x - t * (b.x - a.x), p.y - a.y - t * (b.y - a.y));
  };
  const stran = (a: Pika, b: Pika, c: Pika) =>
    Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  let najmanj = Infinity;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const [a, b, c, d] = [oblika[i], oblika[i + 1], oblika[j], oblika[(j + 1) % n]];
      if (stran(a, b, c) !== stran(a, b, d) && stran(c, d, a) !== stran(c, d, b)) return 0;
      najmanj = Math.min(
        najmanj,
        doDaljice(a, c, d),
        doDaljice(b, c, d),
        doDaljice(c, a, b),
        doDaljice(d, a, b),
      );
    }
  }
  return najmanj;
}

describe('prosto risanje', () => {
  it('dolgo potezo skrči na malo oglišč in ohrani obliko', () => {
    const oblika = ocisti(krog(2 * Math.PI));
    expect(oblika.length).toBeGreaterThan(8);
    expect(oblika.length).toBeLessThanOrEqual(100);
    for (const p of oblika) expect(Math.hypot(p.x - 300, p.y - 300)).toBeCloseTo(150, 0);
  });

  it('nikoli ne vrne več kot 100 oglišč', () => {
    const cikcak = Array.from({ length: 1000 }, (_, i) => ({ x: i, y: i % 2 ? 0 : 40 }));
    expect(ocisti([...cikcak, { x: 1000, y: 600 }, { x: 0, y: 600 }]).length).toBeLessThanOrEqual(
      100,
    );
  });

  it('odreže repka, kadar se poteza na koncu prekriža', () => {
    const zRepkoma = [
      { x: 0, y: -20 },
      { x: 0, y: 100 },
      { x: 100, y: 100 },
      { x: 100, y: 0 },
      { x: -20, y: 0 },
    ];
    const oblika = brezKrizanja(zRepkoma);
    expect(oblika).toHaveLength(4);
    expect(oblika).toContainEqual({ x: 0, y: 0 });
  });

  it('pri osmici obdrži večjo zanko', () => {
    const osmica = [
      { x: 0, y: 0 },
      { x: 300, y: 300 },
      { x: 300, y: 0 },
      { x: 0, y: 200 },
    ];
    expect(brezKrizanja(osmica)).toHaveLength(3);
  });

  it('obliko, ki se dotakne same sebe, razdeli v stiku', () => {
    const oblika = brezKrizanja(tocke([0, 0], [200, 200], [200, 0], [100, 100], [0, 200]));
    expect(oblika).toHaveLength(3);
    expect(povrsina(oblika)).toBeCloseTo(10_000);
  });

  it('obdrži samo zanko, kadar se poteza vrača po isti črti', () => {
    const oblika = brezKrizanja(
      tocke([0, 0], [100, 0], [100, 100], [100, 0], [300, 0], [300, 200]),
    );
    expect(najblizjaRobova(oblika)).toBeGreaterThan(0);
    expect(oblika).not.toContainEqual({ x: 100, y: 100 });
    expect(povrsina(oblika)).toBeCloseTo(30_000);
  });

  it('pri več križanjih vrne največjo zanko', () => {
    const oblika = brezKrizanja(
      tocke([267, 344], [108, 358], [394, 20], [366, 361], [118, 27], [108, 386]),
    );
    expect(povrsina(oblika)).toBeGreaterThan(22_000);
    expect(najblizjaRobova(oblika)).toBeGreaterThan(0);
  });

  it('iz naključnih čačk vedno naredi preprost poligon', () => {
    let seme = 7;
    const nakljucno = () => (seme = (seme * 16807) % 2147483647) / 2147483647;
    for (let poskus = 0; poskus < 300; poskus++) {
      const n = 4 + Math.floor(nakljucno() * 9);
      // Groba mreža, da so pogosti tudi dotiki in prekrivanja.
      const korak = poskus % 2 ? 1 : 50;
      const caca = Array.from({ length: n }, () => ({
        x: Math.round((nakljucno() * 400) / korak) * korak,
        y: Math.round((nakljucno() * 400) / korak) * korak,
      }));
      const oblika = brezKrizanja(caca);
      if (oblika.length) expect(najblizjaRobova(oblika), JSON.stringify(caca)).toBeGreaterThan(0);
    }
  });

  it('klik in ravna črta nista območje', () => {
    expect(ocisti([{ x: 5, y: 5 }])).toEqual([]);
    expect(ocisti(Array.from({ length: 50 }, (_, i) => ({ x: i * 4, y: 10 })))).toEqual([]);
  });
});

describe('prosto risanje na zemljevidu', () => {
  const dogodek = (vrsta: string, pointerId: number, clientX = 0, clientY = 0) =>
    Object.assign(new MouseEvent(vrsta, { clientX, clientY, button: 0 }), { pointerId });

  function pripravi() {
    const element = document.createElement('div');
    document.body.append(element);
    const karta = L.map(element).setView([46.2179, 15.3948], 17);
    const narisano: Tocka[][] = [];
    const izklopi = vklopiProstoRisanje(karta, (t) => narisano.push(t));
    const plosca = element.querySelector<HTMLElement>('.prosto-risanje')!;
    plosca.setPointerCapture = () => undefined;
    return { element, plosca, narisano, izklopi };
  }

  it('preklic drugega dotika ne izbriše poteze', () => {
    const { plosca, narisano } = pripravi();
    plosca.dispatchEvent(dogodek('pointerdown', 1, 0, 0));
    plosca.dispatchEvent(dogodek('pointermove', 1, 200, 0));
    plosca.dispatchEvent(dogodek('pointerdown', 2, 500, 500));
    plosca.dispatchEvent(dogodek('pointercancel', 2));
    plosca.dispatchEvent(dogodek('pointermove', 1, 200, 200));
    plosca.dispatchEvent(dogodek('pointerup', 1, 200, 200));
    expect(narisano).toHaveLength(1);
    expect(narisano[0]).toHaveLength(3);
  });

  it('preklic aktivnega dotika potezo zavrže', () => {
    const { plosca, narisano } = pripravi();
    plosca.dispatchEvent(dogodek('pointerdown', 1, 0, 0));
    plosca.dispatchEvent(dogodek('pointermove', 1, 200, 0));
    plosca.dispatchEvent(dogodek('pointermove', 1, 200, 200));
    plosca.dispatchEvent(dogodek('pointercancel', 1));
    plosca.dispatchEvent(dogodek('pointerup', 1, 200, 200));
    expect(narisano).toHaveLength(0);
  });

  it('po izklopu odstrani ploščo', () => {
    const { element, izklopi } = pripravi();
    izklopi();
    expect(element.querySelector('.prosto-risanje')).toBeNull();
  });
});
