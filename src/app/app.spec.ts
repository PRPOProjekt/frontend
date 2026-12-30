import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { Nastavitve } from './jedro/nastavitve';

describe('App', () => {
  const oznaka = async (poskusno: Record<string, boolean>) => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    TestBed.inject(Nastavitve).uporabi({
      poskusno: { naslovi: false, obmocja: false, prikljucki: false, izvozi: false, ...poskusno },
    });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    return (
      (fixture.nativeElement as HTMLElement).querySelector('.poskusno')?.textContent?.trim() ?? null
    );
  };

  it('jasno pove, katere storitve so še poskusne', async () => {
    expect(await oznaka({ izvozi: true })).toBe('Poskusno: izvozi');
  });
  it('brez poskusnih storitev oznake ni', async () => {
    expect(await oznaka({})).toBeNull();
  });
});
