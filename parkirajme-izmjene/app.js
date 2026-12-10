const KLJUC_KARTE = 'parkiraj_karta';
const KLJUC_TABLICE = 'parkiraj_tablica';
const MAX_SATI = 8;
const KLJUC_NACINA = 'parkiraj_nacin';

let parkinzi = [];
let satRazlika = 0;
let filterTip = 'svi';
let samoSlobodni = false;
let izabraniId = null;
let sati = 1;
let karta = null;
let porukaTajmer = null;
let ucitano = false;
let demo = false;

const NAZIV_STATUSA = { ok: 'slobodno', malo: 'skoro puno', puno: 'puno' };

const $ = (id) => document.getElementById(id);

function sadServera() {
    return Date.now() + satRazlika;
}

function eur(iznos) {
    return iznos.toFixed(2).replace('.', ',') + ' €';
}

function esc(tekst) {
    const zamjene = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(tekst).replace(/[&<>"']/g, (znak) => zamjene[znak]);
}

function statusParkinga(p) {
    if (p.slobodno <= 0) return 'puno';
    if (p.slobodno / p.ukupno < 0.2) return 'malo';
    return 'ok';
}

function slobodnoTekst(n) {
    if (n === 0) return 'nema slobodnih mjesta';
    const zadnja = n % 10;
    const zadnje2 = n % 100;
    if (zadnja === 1 && zadnje2 !== 11) return n + ' slobodno mjesto';
    if (zadnja >= 2 && zadnja <= 4 && (zadnje2 < 12 || zadnje2 > 14)) return n + ' slobodna mjesta';
    return n + ' slobodnih mjesta';
}

function nadjiParking(id) {
    return parkinzi.find((p) => p.id === id);
}

function vidljivi() {
    return parkinzi.filter((p) =>
        (filterTip === 'svi' || p.tip === filterTip) && (!samoSlobodni || p.slobodno > 0));
}

function procitaj(kljuc) {
    try { return localStorage.getItem(kljuc); } catch (greska) { return null; }
}
function spremi(kljuc, vrijednost) {
    try {
        if (vrijednost === null) localStorage.removeItem(kljuc);
        else localStorage.setItem(kljuc, vrijednost);
    } catch (greska) {}
}

function ucitajKartu() {
    try {
        const k = JSON.parse(procitaj(KLJUC_KARTE));
        if (k && k.do_vremena * 1000 > sadServera()) return k;
    } catch (greska) {}
    return null;
}

function sacuvajKartu() {
    spremi(KLJUC_KARTE, karta ? JSON.stringify(karta) : null);
}

function javi(tekst) {
    const okvir = $('poruka');
    okvir.textContent = tekst;
    okvir.hidden = false;
    clearTimeout(porukaTajmer);
    porukaTajmer = setTimeout(() => { okvir.hidden = true; }, 7000);
}

function nacrtajMapu() {
    $('oznake').innerHTML = vidljivi().map((p) => `
        <button type="button" class="oznaka ${statusParkinga(p)} ${p.tip}${p.id === izabraniId ? ' izabrana' : ''}"
                style="left:${p.x}%; top:${p.y}%" data-id="${p.id}" data-fokus="oznaka-${p.id}"
                aria-label="${esc(p.naziv)}, ${slobodnoTekst(p.slobodno)}">
            <span class="p">P</span><span class="br">${p.slobodno}</span>
        </button>`).join('');
}

function nacrtajListu() {
    const lista = vidljivi();

    $('lista').innerHTML = lista.length ? lista.map((p) => {
        const s = statusParkinga(p);
        return `
        <button type="button" class="stavka${p.id === izabraniId ? ' izabrana' : ''}" data-id="${p.id}" data-fokus="stavka-${p.id}">
            <span class="tabla ${s}"><b>${p.slobodno}</b><small>${NAZIV_STATUSA[s]}</small></span>
            <span class="info">
                <span class="naziv">${esc(p.naziv)}</span>
                <span class="meta">${p.tip === 'privatni' ? '<span class="tag">Privatno</span>' : 'Gradski parking'}</span>
                <span class="meta">${p.udaljenost_m} m od plaže, ${eur(p.cijena_sat)} po satu</span>
            </span>
        </button>`;
    }).join('') : '<p class="prazno">Nema parkinga za izabrane filtere.</p>';

    const ukupnoSlobodno = lista.reduce((zbir, p) => zbir + p.slobodno, 0);
    $('zbir').textContent = slobodnoTekst(ukupnoSlobodno);
}

function nacrtajParkinge() {
    const aktivno = document.activeElement;
    const fokus = aktivno && aktivno.dataset ? aktivno.dataset.fokus : null;

    nacrtajMapu();
    nacrtajListu();

    if (fokus) {
        const dugme = document.querySelector(`[data-fokus="${fokus}"]`);
        if (dugme) dugme.focus();
    }
}

function oznaciIzabrani() {
    document.querySelectorAll('[data-id]').forEach((e) => {
        e.classList.toggle('izabrana', Number(e.dataset.id) === izabraniId);
    });
}

function nacrtajKartu() {
    $('karta').hidden = !karta;
    if (!karta) return;

    $('k-naziv').textContent = karta.naziv;
    $('k-tablica').textContent = karta.tablica;
    $('k-kod').textContent = karta.kod;
    $('k-ukupno').textContent = eur(karta.cijena_ukupno);
    tik();
}

function tik() {
    if (!karta) return;

    const ostalo = Math.floor((karta.do_vremena * 1000 - sadServera()) / 1000);
    if (ostalo <= 0) {
        karta = null;
        sacuvajKartu();
        nacrtajKartu();
        javi('Vaša rezervacija je istekla.');
        osvjezi();
        return;
    }

    const h = Math.floor(ostalo / 3600);
    const m = Math.floor((ostalo % 3600) / 60);
    const s = ostalo % 60;
    $('odbrojavanje').textContent = [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

function prikaziDijalog() {
    const p = nadjiParking(izabraniId);
    if (!p) return;

    const s = statusParkinga(p);
    $('d-naziv').textContent = p.naziv;
    $('d-opis').textContent = (p.tip === 'privatni' ? 'Privatno mjesto' : 'Gradski parking')
        + ', ' + p.udaljenost_m + ' m od plaže, ' + eur(p.cijena_sat) + ' po satu';
    $('d-tabla').className = 'tabla ' + s;
    $('d-slobodno').textContent = p.slobodno;
    $('d-status').textContent = NAZIV_STATUSA[s];
    $('d-sati').textContent = sati + ' h';
    $('d-dugme').textContent = 'Rezerviši za ' + eur(p.cijena_sat * sati);

    let blokada = '';
    if (karta) blokada = 'Već imate aktivnu rezervaciju. Otkažite je ako želite drugo mjesto.';
    else if (p.slobodno <= 0) blokada = 'Na ovom parkingu trenutno nema slobodnih mjesta. Izaberite drugi.';

    $('d-blokada').textContent = blokada;
    $('d-blokada').hidden = !blokada;
    $('d-polja').hidden = !!blokada;
    $('d-dugme').hidden = !!blokada;
}

function ukljuciDemo() {
    demo = true;
    spremi(KLJUC_NACINA, 'demo');
    $('demo-traka').hidden = false;
    $('vlasnik-veza').querySelector('a').href = 'vlasnik.html';
}

async function procitajStanje() {
    if (demo) return LokalniServer.stanje();

    let odgovor;
    try {
        odgovor = await fetch('parkinzi.php', { cache: 'no-store' });
    } catch (greska) {
        if (ucitano || procitaj(KLJUC_NACINA) !== 'demo') throw greska;
        ukljuciDemo();
        return LokalniServer.stanje();
    }

    let podaci;
    try {
        podaci = await odgovor.json();
    } catch (greska) {
        if (ucitano) throw greska;
        ukljuciDemo();
        return LokalniServer.stanje();
    }

    if (!podaci || !podaci.parkinzi) throw new Error('Server nije vratio parkinge.');
    return podaci;
}

async function osvjezi() {
    try {
        const podaci = await procitajStanje();

        satRazlika = podaci.sada * 1000 - Date.now();
        if (!ucitano || JSON.stringify(podaci.parkinzi) !== JSON.stringify(parkinzi)) {
            parkinzi = podaci.parkinzi;
            ucitano = true;
            nacrtajParkinge();
            if ($('dijalog').open) prikaziDijalog();
        }
        $('osvjezeno').textContent = 'Podaci osvježeni u ' + new Date().toLocaleTimeString('sr-Latn-ME');
    } catch (greska) {
        if (!ucitano) {
            $('lista').innerHTML = '<p class="prazno">Parkinzi se trenutno ne mogu učitati. Provjerite internet vezu ili da li server radi.</p>';
            $('osvjezeno').textContent = 'Nema veze sa serverom.';
        } else {
            $('osvjezeno').textContent = 'Nema veze sa serverom, prikazani su zadnji poznati podaci.';
        }
    }
}

async function posalji(podaci) {
    if (demo) return LokalniServer.posalji(podaci);

    try {
        const odgovor = await fetch('rezervacija.php', { method: 'POST', body: new URLSearchParams(podaci) });
        const rezultat = await odgovor.json();
        rezultat.status = odgovor.status;
        return rezultat;
    } catch (greska) {
        return { ok: false, status: 0, poruka: 'Server trenutno ne odgovara. Pokušajte ponovo.' };
    }
}

async function rezervisi(dogadjaj) {
    dogadjaj.preventDefault();

    const tablica = $('tablica').value.trim().toUpperCase();
    if (tablica.length < 4) {
        $('d-greska').textContent = 'Unesite registarsku tablicu, npr. PG 123-AB.';
        $('tablica').focus();
        return;
    }

    $('d-greska').textContent = '';
    $('d-dugme').disabled = true;
    const odgovor = await posalji({ radnja: 'rezervisi', parking: izabraniId, sati: sati, tablica: tablica });
    $('d-dugme').disabled = false;

    if (!odgovor.ok) {
        $('d-greska').textContent = odgovor.poruka;
        await osvjezi();
        return;
    }

    karta = odgovor.rezervacija;
    sacuvajKartu();
    spremi(KLJUC_TABLICE, tablica);
    $('dijalog').close();
    nacrtajKartu();
    await osvjezi();
    javi('Mjesto je rezervisano. Vaš kod je ' + karta.kod + '.');
    $('karta').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

async function produzi() {
    const odgovor = await posalji({ radnja: 'produzi', kod: karta.kod });
    if (!odgovor.ok) {
        javi(odgovor.poruka);
        return;
    }
    karta = odgovor.rezervacija;
    sacuvajKartu();
    nacrtajKartu();
    javi('Rezervacija je produžena za 1 sat.');
}

async function otkazi() {
    if (!confirm('Otkazati rezervaciju?')) return;

    const odgovor = await posalji({ radnja: 'otkazi', kod: karta.kod });
    if (!odgovor.ok && odgovor.status !== 404) {
        javi(odgovor.poruka);
        return;
    }
    karta = null;
    sacuvajKartu();
    nacrtajKartu();
    await osvjezi();
    javi('Rezervacija je otkazana.');
}

function otvoriParking(id) {
    izabraniId = id;
    sati = 1;
    $('d-greska').textContent = '';
    oznaciIzabrani();
    prikaziDijalog();
    if (!$('dijalog').open) $('dijalog').showModal();
}

function klikNaParking(dogadjaj) {
    const dugme = dogadjaj.target.closest('[data-id]');
    if (dugme) otvoriParking(Number(dugme.dataset.id));
}
$('oznake').addEventListener('click', klikNaParking);
$('lista').addEventListener('click', klikNaParking);

document.querySelectorAll('.izbor button').forEach((dugme) => {
    dugme.addEventListener('click', () => {
        filterTip = dugme.dataset.tip;
        document.querySelectorAll('.izbor button').forEach((d) => {
            d.setAttribute('aria-pressed', d === dugme);
        });
        nacrtajParkinge();
    });
});
$('samoSlobodni').addEventListener('change', (dogadjaj) => {
    samoSlobodni = dogadjaj.target.checked;
    nacrtajParkinge();
});

function promijeniSate(korak) {
    sati = Math.min(MAX_SATI, Math.max(1, sati + korak));
    prikaziDijalog();
}
$('manje').addEventListener('click', () => promijeniSate(-1));
$('vise').addEventListener('click', () => promijeniSate(1));

$('d-forma').addEventListener('submit', rezervisi);
$('tablica').addEventListener('input', () => { $('d-greska').textContent = ''; });
$('d-zatvori').addEventListener('click', () => $('dijalog').close());
$('dijalog').addEventListener('click', (dogadjaj) => {
    if (dogadjaj.target === $('dijalog')) $('dijalog').close();
});

$('produzi').addEventListener('click', produzi);
$('otkazi').addEventListener('click', otkazi);

$('tablica').value = procitaj(KLJUC_TABLICE) || '';

osvjezi().then(() => {
    karta = ucitajKartu();
    nacrtajKartu();
});

setInterval(tik, 1000);
setInterval(() => { if (!document.hidden) osvjezi(); }, 10000);

let ponudaInstalacije = null;

window.addEventListener('beforeinstallprompt', (dogadjaj) => {
    dogadjaj.preventDefault();
    ponudaInstalacije = dogadjaj;
    $('instaliraj').hidden = false;
});

$('instaliraj').addEventListener('click', async () => {
    if (!ponudaInstalacije) return;
    ponudaInstalacije.prompt();
    await ponudaInstalacije.userChoice;
    ponudaInstalacije = null;
    $('instaliraj').hidden = true;
});

window.addEventListener('appinstalled', () => { $('instaliraj').hidden = true; });

if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
}
