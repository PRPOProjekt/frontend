# prpo-frontend

Spletna stran za projekt PRPO: na zemljevidu narišeš krog, pravokotnik ali poligon, dobiš naslove v njem in jih izvoziš v Google Sheets.

Lastnik repozitorija: Gašper. Zaledje so štiri storitve: `naslovi`, `izvozi` (Gašper), `obmocja`, `prikljucki` (kolega).

## Zagon s poskusnimi podatki

Potrebuješ Node 24 (deluje tudi 22.22.3 ali novejši 22).

```bash
npm install
npm start
```

Odpri <http://localhost:4200> in klikni **Pokaži primer v Šentjurju**. Zaledja ne potrebuješ: na zahteve odgovarja poskusni strežnik v brskalniku s 137 hišnimi številkami iz dela Šentjurja. V Google Sheets v tem načinu ne piše, CSV pa deluje.

Za preverjanje: krog s polmerom 100 m okrog točke 46.218024, 15.395395 vrne 30 naslovov, med njimi 10 blokov, in 124 vrstic. Isto mora vrniti pravo zaledje po uvozu občine Šentjur (register z dne 24. 12. 2026).

## Preklop na prave storitve

V `public/config.json` storitev, ki že teče, nastavi na `false`. Preklopiš lahko vsako posebej.

| Storitev | `ng serve` jo pričakuje na | v vsebniku na |
| --- | --- | --- |
| `naslovi` | localhost:8081 | http://naslovi:8080 |
| `obmocja` | localhost:8082 | http://obmocja:8080 |
| `prikljucki` | localhost:8083 | http://prikljucki:8080 |
| `izvozi` | localhost:8084 | http://izvozi:8080 |

Brskalnik kliče samo `/api/<storitev>/v1/...` na istem izvoru. V razvoju zahteve posreduje `proxy.conf.json`, v vsebniku `nginx.conf`, zato CORS ni potreben.

## Nastavitve

`public/config.json` se prebere ob zagonu strani, zato je ista slika Docker uporabna povsod.

| Ključ | Pomen |
| --- | --- |
| `googleClientId` | ID odjemalca OAuth iz Google Cloud (vrsta Web application). Ni skrivnost. |
| `poskusno` | za vsako storitev: `true` poskusni strežnik, `false` prava storitev |
| `zacetek` | začetni pogled zemljevida |

Žeton Google ostane v pomnilniku strani in gre samo v glavi `Google-Access-Token` do storitve `izvozi`. Obseg je `drive.file`, zato aplikacija vidi le tabele, ki jih sama ustvari.

## Pogodbe in tipi

V mapi `pogodbe/` so kopije pogodb OpenAPI vseh štirih storitev. Ko se pogodba spremeni, zamenjaj datoteko in poženi:

```bash
npm run pogodbe   # preveri pogodbe z Redocly
npm run tipi      # znova ustvari tipe v src/app/api/
npm run build     # prevajalnik pokaže, kje se koda ne ujema več
```

Datotek v `src/app/api/` ne urejaj ročno.

## Testi

```bash
npm test
```

## Docker

```bash
docker build -t prpo-frontend .
docker run -p 8080:8080 -v ./public/config.json:/usr/share/nginx/html/config.json:ro prpo-frontend
```

## Struktura

| Mapa | Kaj je v njej |
| --- | --- |
| `src/app/zemljevid` | Leaflet, risanje z Geoman, tablice |
| `src/app/karta` | postavitev: plošča in zemljevid |
| `src/app/obmocja` | novo, shranjena in odprto območje |
| `src/app/izvoz` | predogled tabele, Google Sheets, CSV |
| `src/app/uvozi` | uvoz občine in njegovo stanje |
| `src/app/jedro` | nastavitve, klici storitev, napake, geometrija, prijava v Google |
| `src/app/poskusno` | poskusni strežnik; v produkciji se ne naloži |

## Podatki

Naslovi in priključki: Geodetska uprava Republike Slovenije, Register naslovov in Zbirka gospodarske javne infrastrukture, 24. 12. 2026, CC BY 4.0. Zemljevid: © OpenStreetMap.

## Uporaba AI

Frontend je pripravil Claude po najinih zahtevah, kar predmet za frontend dovoljuje.
