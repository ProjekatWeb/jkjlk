const LokalniServer = (() => {
    const KLJUC = 'parkiraj_demo';
    const KLJUC_ZAUZETO = 'parkiraj_demo_zauzeto';
    const LOZINKA_VLASNIKA = 'promijeni-me';
    const MAX_SATI = 8;

    const PARKINZI = [
        { id: 1, naziv: 'Parking Slovenska plaža',   tip: 'gradski',  ukupno: 120, zauzeto: 86, cijena_sat: 1.5, udaljenost_m: 50,  x: 24, y: 80 },
        { id: 2, naziv: 'Garaža Centar',             tip: 'gradski',  ukupno: 80,  zauzeto: 74, cijena_sat: 2,   udaljenost_m: 300, x: 56, y: 46 },
        { id: 3, naziv: 'Parking Stari grad',        tip: 'gradski',  ukupno: 40,  zauzeto: 40, cijena_sat: 2,   udaljenost_m: 100, x: 36, y: 28 },
        { id: 4, naziv: 'Dvorište kod plaže',        tip: 'privatni', ukupno: 3,   zauzeto: 1,  cijena_sat: 1.5, udaljenost_m: 450, x: 42, y: 64 },
        { id: 5, naziv: 'Garaža vile Jadran',        tip: 'privatni', ukupno: 5,   zauzeto: 4,  cijena_sat: 2.5, udaljenost_m: 500, x: 76, y: 30 },
        { id: 6, naziv: 'Parking autobuska stanica', tip: 'gradski',  ukupno: 150, zauzeto: 89, cijena_sat: 1,   udaljenost_m: 900, x: 82, y: 84 },
        { id: 7, naziv: 'Privatno mjesto, Mogren',   tip: 'privatni', ukupno: 4,   zauzeto: 1,  cijena_sat: 2,   udaljenost_m: 150, x: 27, y: 52 },
    ];

    let uMemoriji = [];

    function ucitaj() {
        try {
            const sacuvano = JSON.parse(localStorage.getItem(KLJUC));
            return Array.isArray(sacuvano) ? sacuvano : [];
        } catch (greska) {
            return uMemoriji;
        }
    }

    function sacuvaj(lista) {
        uMemoriji = lista;
        try {
            localStorage.setItem(KLJUC, JSON.stringify(lista));
        } catch (greska) {
            return;
        }
    }

    function ucitajZauzeto() {
        try {
            const sacuvano = JSON.parse(localStorage.getItem(KLJUC_ZAUZETO));
            return sacuvano && typeof sacuvano === 'object' ? sacuvano : {};
        } catch (greska) {
            return {};
        }
    }

    function parkinziSada() {
        const zauzeto = ucitajZauzeto();
        return PARKINZI.map((p) => {
            const broj = Number(zauzeto[p.id]);
            return Number.isInteger(broj) ? Object.assign({}, p, { zauzeto: Math.max(0, Math.min(broj, p.ukupno)) }) : p;
        });
    }

    function sad() {
        return Math.floor(Date.now() / 1000);
    }

    function sPodacima(parking, lista, vrijeme) {
        const rezervisano = lista.filter((r) => r.parking_id === parking.id && r.do_vremena > vrijeme).length;
        const slobodno = Math.max(0, parking.ukupno - parking.zauzeto - rezervisano);
        return Object.assign({}, parking, { rezervisano: rezervisano, slobodno: slobodno });
    }

    function sviParkinzi(lista, vrijeme) {
        return parkinziSada()
            .map((p) => sPodacima(p, lista, vrijeme))
            .sort((a, b) => a.udaljenost_m - b.udaljenost_m);
    }

    function opisRezervacije(r, parking) {
        return {
            kod: r.kod,
            tablica: r.tablica,
            do_vremena: r.do_vremena,
            cijena_ukupno: r.cijena_ukupno,
            parking_id: parking.id,
            naziv: parking.naziv,
            cijena_sat: parking.cijena_sat,
        };
    }

    function odgovorGreska(poruka, status) {
        return { ok: false, status: status, poruka: poruka };
    }

    function noviKod() {
        const bajtovi = crypto.getRandomValues(new Uint8Array(4));
        return Array.from(bajtovi, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    }

    function rezervisi(podaci) {
        const id = parseInt(podaci.parking, 10) || 0;
        const brojSati = parseInt(podaci.sati, 10) || 0;
        const tablica = String(podaci.tablica || '').trim().replace(/\s+/g, ' ').toUpperCase();

        if (brojSati < 1 || brojSati > MAX_SATI) {
            return odgovorGreska('Rezervacija može trajati od 1 do ' + MAX_SATI + ' sati.', 422);
        }
        if (!/^[A-Z0-9 -]{4,10}$/.test(tablica)) {
            return odgovorGreska('Unesite ispravnu registarsku tablicu, npr. PG 123-AB.', 422);
        }

        const vrijeme = sad();
        const lista = ucitaj();
        const osnovni = parkinziSada().find((p) => p.id === id);
        if (!osnovni) {
            return odgovorGreska('Taj parking ne postoji.', 404);
        }

        const parking = sPodacima(osnovni, lista, vrijeme);
        if (parking.slobodno < 1) {
            return odgovorGreska('Na ovom parkingu više nema slobodnih mjesta.', 409);
        }
        if (lista.some((r) => r.tablica === tablica && r.do_vremena > vrijeme)) {
            return odgovorGreska('Za ovu tablicu već postoji aktivna rezervacija.', 409);
        }

        const nova = {
            kod: noviKod(),
            tablica: tablica,
            parking_id: id,
            kreirano: vrijeme,
            do_vremena: vrijeme + brojSati * 3600,
            cijena_ukupno: parking.cijena_sat * brojSati,
        };
        lista.push(nova);
        sacuvaj(lista);

        return { ok: true, status: 200, rezervacija: opisRezervacije(nova, parking) };
    }

    function produzi(podaci) {
        const vrijeme = sad();
        const lista = ucitaj();
        const r = lista.find((x) => x.kod === String(podaci.kod || '').trim() && x.do_vremena > vrijeme);

        if (!r) {
            return odgovorGreska('Rezervacija ne postoji ili je istekla.', 404);
        }
        if (r.do_vremena + 3600 - r.kreirano > MAX_SATI * 3600) {
            return odgovorGreska('Rezervacija može trajati najviše ' + MAX_SATI + ' sati.', 409);
        }

        const parking = parkinziSada().find((p) => p.id === r.parking_id);
        r.do_vremena += 3600;
        r.cijena_ukupno += parking.cijena_sat;
        sacuvaj(lista);

        return { ok: true, status: 200, rezervacija: opisRezervacije(r, parking) };
    }

    function otkazi(podaci) {
        const vrijeme = sad();
        const lista = ucitaj();
        const r = lista.find((x) => x.kod === String(podaci.kod || '').trim() && x.do_vremena > vrijeme);

        if (!r) {
            return odgovorGreska('Rezervacija ne postoji ili je već istekla.', 404);
        }

        r.do_vremena = vrijeme;
        sacuvaj(lista);
        return { ok: true, status: 200 };
    }

    function stanje() {
        const vrijeme = sad();
        return { sada: vrijeme, parkinzi: sviParkinzi(ucitaj(), vrijeme) };
    }

    function sacuvajZauzeto(unos, lozinka) {
        if (lozinka !== LOZINKA_VLASNIKA) {
            return odgovorGreska('Pogrešna lozinka. Ništa nije sačuvano.', 403);
        }
        const zauzeto = ucitajZauzeto();
        PARKINZI.forEach((p) => {
            const tekst = String(unos[p.id] ?? '').trim();
            if (tekst !== '' && /^[0-9]+$/.test(tekst)) {
                zauzeto[p.id] = Math.max(0, Math.min(parseInt(tekst, 10), p.ukupno));
            }
        });
        try {
            localStorage.setItem(KLJUC_ZAUZETO, JSON.stringify(zauzeto));
        } catch (greska) {
            return odgovorGreska('Podaci se ne mogu sačuvati u ovom browseru.', 500);
        }
        return { ok: true, status: 200 };
    }

    function posalji(podaci) {
        if (podaci.radnja === 'rezervisi') return rezervisi(podaci);
        if (podaci.radnja === 'produzi') return produzi(podaci);
        if (podaci.radnja === 'otkazi') return otkazi(podaci);
        return odgovorGreska('Nepoznata radnja.', 400);
    }

    return { stanje: stanje, posalji: posalji, sacuvajZauzeto: sacuvajZauzeto };
})();
