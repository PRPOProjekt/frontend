import { Pika, brezKrizanja, ocisti } from './prosto-risanje';

const krog = (kotDo: number, korakov = 400): Pika[] =>
  Array.from({ length: korakov }, (_, i) => {
    const kot = (kotDo * i) / (korakov - 1);
    return { x: 300 + 150 * Math.cos(kot), y: 300 + 150 * Math.sin(kot) };
  });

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

  it('klik in ravna črta nista območje', () => {
    expect(ocisti([{ x: 5, y: 5 }])).toEqual([]);
    expect(ocisti(Array.from({ length: 50 }, (_, i) => ({ x: i * 4, y: 10 })))).toEqual([]);
  });
});
