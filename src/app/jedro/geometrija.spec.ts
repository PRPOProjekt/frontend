import type { Lik, Tocka } from '../api/obmocja';
import { istiLik, opisLika, opisPovrsine, povrsina, razdalja, vLiku } from './geometrija';

const KVEDRA_24: Tocka = { lat: 46.218024, lon: 15.395395 };

describe('geometrija', () => {
  it('izračuna razdaljo po površini Zemlje', () => {
    const ljubljana = { lat: 46.0511, lon: 14.5051 };
    const maribor = { lat: 46.5547, lon: 15.6459 };
    expect(razdalja(ljubljana, maribor) / 1000).toBeCloseTo(104.0, 0);
    expect(razdalja(KVEDRA_24, KVEDRA_24)).toBe(0);
  });

  it('krog vsebuje točko na robu, točke za robom pa ne', () => {
    const naRobu = { lat: KVEDRA_24.lat + 0.0008993, lon: KVEDRA_24.lon };
    const polmer = razdalja(KVEDRA_24, naRobu);
    const krog = (p: number): Lik => ({ tip: 'KROG', sredisce: KVEDRA_24, polmer: p });
    expect(polmer).toBeCloseTo(100, 0);
    expect(vLiku(naRobu, krog(polmer))).toBe(true);
    expect(vLiku(naRobu, krog(polmer - 0.5))).toBe(false);
  });

  it('pri vdrtem poligonu izloči točko v zajedi', () => {
    const crkaU: Lik = {
      tip: 'POLIGON',
      tocke: [
        [0, 0],
        [0, 3],
        [3, 3],
        [3, 2],
        [1, 2],
        [1, 1],
        [3, 1],
        [3, 0],
      ].map(([lat, lon]) => ({
        lat: 46 + lat / 1000,
        lon: 15 + lon / 1000,
      })),
    };
    expect(vLiku({ lat: 46.0005, lon: 15.0015 }, crkaU)).toBe(true);
    expect(vLiku({ lat: 46.002, lon: 15.0015 }, crkaU)).toBe(false);
  });

  it('izračuna površino kroga in pravokotnika', () => {
    expect(povrsina({ tip: 'KROG', sredisce: KVEDRA_24, polmer: 100 })).toBeCloseTo(31416, 0);
    const visina = 0.001;
    const sirina = 0.002;
    const pravokotnik: Lik = {
      tip: 'POLIGON',
      tocke: [
        { lat: 46, lon: 15 },
        { lat: 46, lon: 15 + sirina },
        { lat: 46 + visina, lon: 15 + sirina },
        { lat: 46 + visina, lon: 15 },
      ],
    };
    const pricakovana =
      razdalja({ lat: 46, lon: 15 }, { lat: 46, lon: 15 + sirina }) *
      razdalja({ lat: 46, lon: 15 }, { lat: 46 + visina, lon: 15 });
    expect(povrsina(pravokotnik) / pricakovana).toBeCloseTo(1, 3);
    expect(opisLika(pravokotnik)).toMatch(/^Pravokotnik 15[45] × 111 m$/);
  });

  it('opiše površino v primerni enoti', () => {
    expect(opisPovrsine(31_416)).toBe('31.416 m²');
    expect(opisPovrsine(4_200_000)).toBe('4,20 km²');
  });

  it('prepozna isti lik, tudi če storitev doda prazna polja', () => {
    const nas: Lik = { tip: 'KROG', sredisce: KVEDRA_24, polmer: 100 };
    const izStoritve = {
      tocke: [],
      polmer: 100.0,
      sredisce: { lon: 15.395395, lat: 46.218024 },
      tip: 'KROG',
    } as Lik;
    expect(istiLik(nas, izStoritve)).toBe(true);
    expect(istiLik(nas, { ...nas, polmer: 120 })).toBe(false);
    expect(istiLik(null, nas)).toBe(false);
  });
});
