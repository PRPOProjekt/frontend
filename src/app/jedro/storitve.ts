export type Storitev = 'naslovi' | 'obmocja' | 'prikljucki' | 'izvozi';

/** Osnovni naslovi. En izvor za brskalnik: v razvoju jih posreduje ng serve, v vsebniku nginx. */
export const API: Record<Storitev, string> = {
  naslovi: '/api/naslovi/v1',
  obmocja: '/api/obmocja/v1',
  prikljucki: '/api/prikljucki/v1',
  izvozi: '/api/izvozi/v1',
};

export function storitevIzNaslova(url: string): Storitev | null {
  const ujemanje = /\/api\/(naslovi|obmocja|prikljucki|izvozi)\//.exec(url);
  return ujemanje ? (ujemanje[1] as Storitev) : null;
}
