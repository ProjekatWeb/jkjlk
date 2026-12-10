# ParkirajMe

Aplikacija za pronalaženje i rezervaciju slobodnih parking mjesta u Budvi. Korisnik na mapi vidi koliko je mjesta slobodno na svakom parkingu, izabere jedan, upiše registarsku tablicu i rezerviše mjesto na 1 do 8 sati.

Parkinzi, cijene i zauzetost su izmišljeni, a plaćanje je simulirano.

## Kako se računa broj slobodnih mjesta

```
slobodno = ukupno mjesta - zauzeto - aktivne rezervacije
```

- **zauzeto** je broj automobila koji su na parkingu, a nisu rezervisali preko aplikacije. Taj broj upisuje vlasnik parkinga na stranici `vlasnik.php`. U pravoj verziji bi ga slali senzor, kamera ili rampa na ulazu.
- **aktivne rezervacije** su rezervacije koje još nisu istekle.

Server sam računa cijenu i broj slobodnih mjesta. Baza se zaključava dok se rezervacija upisuje, pa dvije osobe ne mogu rezervisati posljednje mjesto u isto vrijeme.

## Pokretanje na računaru (pravi server)

Potreban je PHP 7.4 ili noviji sa SQLite podrškom (dolazi uz XAMPP).

1. Kopirajte projekat u `htdocs` (XAMPP) ili u bilo koji folder.
2. U tom folderu pokrenite: `php -S localhost:8000`
3. Otvorite http://localhost:8000

Baza (`podaci/parking.sqlite`) se napravi sama pri prvom otvaranju.

Prije stvarne upotrebe promijenite lozinku `LOZINKA_VLASNIKA` u fajlu `baza.php`.

## Demo na GitHub Pages (bez servera)

GitHub Pages ne pokreće PHP. Kad aplikacija ne nađe PHP server, sama pređe u demo režim: fajl `lokalni-server.js` radi isto što i PHP dio, ali rezervacije čuva u browseru (localStorage). Zato su podaci u demo režimu vezani za jedan uređaj, a gore se prikaže žuta napomena.

## Instalacija na telefon

Stranica se može instalirati kao aplikacija (potreban je https, što GitHub Pages daje).

- **Android (Chrome):** dugme "Instaliraj" u zaglavlju, ili meni ⋮ pa "Install app".
- **iPhone (Safari):** dugme Share pa "Add to Home Screen".

## Fajlovi

| Fajl | Čemu služi |
| --- | --- |
| `index.html` | Glavna stranica: mapa, lista, prozor za rezervaciju |
| `style.css` | Izgled |
| `app.js` | Ponašanje u browseru |
| `lokalni-server.js` | Demo režim bez PHP-a |
| `parkinzi.php` | Vraća listu parkinga (JSON) |
| `rezervacija.php` | Rezerviši, produži, otkaži |
| `vlasnik.php` | Stranica za vlasnike parkinga |
| `baza.php` | Veza sa bazom i zajedničke funkcije |
| `manifest.json`, `sw.js`, `icons/` | Instalacija kao aplikacija i rad bez interneta |
