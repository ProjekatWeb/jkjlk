function napraviRed(p) {
    const red = document.createElement('tr');

    const naziv = document.createElement('td');
    naziv.textContent = p.naziv;

    const ukupno = document.createElement('td');
    ukupno.textContent = p.ukupno;

    const polje = document.createElement('td');
    const unos = document.createElement('input');
    unos.type = 'number';
    unos.min = '0';
    unos.max = String(p.ukupno);
    unos.value = String(p.zauzeto);
    unos.dataset.id = String(p.id);
    unos.setAttribute('aria-label', 'Zauzeto sada, ' + p.naziv);
    polje.appendChild(unos);

    const rezervisano = document.createElement('td');
    rezervisano.textContent = p.rezervisano;

    const slobodno = document.createElement('td');
    const broj = document.createElement('strong');
    broj.textContent = p.slobodno;
    slobodno.appendChild(broj);

    red.append(naziv, ukupno, polje, rezervisano, slobodno);
    return red;
}

function prikazi() {
    const redovi = document.getElementById('redovi');
    redovi.replaceChildren(...LokalniServer.stanje().parkinzi.map(napraviRed));
}

function javi(tekst, uspjeh) {
    const poruka = document.getElementById('poruka');
    poruka.textContent = tekst;
    poruka.classList.toggle('neuspjeh', !uspjeh);
    poruka.hidden = false;
}

document.getElementById('forma').addEventListener('submit', (dogadjaj) => {
    dogadjaj.preventDefault();
    const unos = {};
    document.querySelectorAll('#redovi input').forEach((polje) => {
        unos[polje.dataset.id] = polje.value;
    });
    const odgovor = LokalniServer.sacuvajZauzeto(unos, document.getElementById('lozinka').value);
    if (odgovor.ok) {
        javi('Sačuvano. Brojevi na mapi su ažurirani.', true);
        document.getElementById('lozinka').value = '';
        prikazi();
    } else {
        javi(odgovor.poruka, false);
    }
});

prikazi();
