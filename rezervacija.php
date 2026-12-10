<?php
require __DIR__ . '/baza.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    posaljiJson(['ok' => false, 'poruka' => 'Dozvoljen je samo POST.'], 405);
}

function tekstIzForme($ime) {
    return isset($_POST[$ime]) && is_string($_POST[$ime]) ? trim($_POST[$ime]) : '';
}

function greska($baza, $poruka, $httpKod) {
    if ($baza->inTransaction()) {
        $baza->exec('ROLLBACK');
    }
    posaljiJson(['ok' => false, 'poruka' => $poruka], $httpKod);
}

function opisRezervacije($baza, $kod) {
    $upit = $baza->prepare('SELECT r.kod, r.tablica, r.do_vremena, r.cijena_ukupno,
                                   p.id AS parking_id, p.naziv, p.cijena_sat
                            FROM rezervacije r JOIN parkinzi p ON p.id = r.parking_id
                            WHERE r.kod = :kod');
    $upit->execute([':kod' => $kod]);
    $r = $upit->fetch();
    return [
        'kod'           => $r['kod'],
        'tablica'       => $r['tablica'],
        'do_vremena'    => (int) $r['do_vremena'],
        'cijena_ukupno' => (float) $r['cijena_ukupno'],
        'parking_id'    => (int) $r['parking_id'],
        'naziv'         => $r['naziv'],
        'cijena_sat'    => (float) $r['cijena_sat'],
    ];
}

function rezervisi($baza) {
    $id      = (int) tekstIzForme('parking');
    $sati    = (int) tekstIzForme('sati');
    $tablica = strtoupper(preg_replace('/\s+/', ' ', tekstIzForme('tablica')));

    if ($sati < 1 || $sati > MAX_SATI) {
        greska($baza, 'Rezervacija može trajati od 1 do ' . MAX_SATI . ' sati.', 422);
    }
    if (!preg_match('/^[A-Z0-9 -]{4,10}$/', $tablica)) {
        greska($baza, 'Unesite ispravnu registarsku tablicu, npr. PG 123-AB.', 422);
    }

    $baza->exec('BEGIN IMMEDIATE');

    $parking = nadjiParking($baza, $id);
    if (!$parking) {
        greska($baza, 'Taj parking ne postoji.', 404);
    }
    if ($parking['slobodno'] < 1) {
        greska($baza, 'Na ovom parkingu više nema slobodnih mjesta.', 409);
    }

    $upit = $baza->prepare('SELECT COUNT(*) FROM rezervacije WHERE tablica = :tablica AND do_vremena > :sad');
    $upit->execute([':tablica' => $tablica, ':sad' => time()]);
    if ((int) $upit->fetchColumn() > 0) {
        greska($baza, 'Za ovu tablicu već postoji aktivna rezervacija.', 409);
    }

    $sad = time();
    $kod = strtoupper(bin2hex(random_bytes(4)));
    $upit = $baza->prepare('INSERT INTO rezervacije (parking_id, tablica, kod, kreirano, do_vremena, cijena_ukupno)
                            VALUES (:parking, :tablica, :kod, :kreirano, :do_vremena, :cijena)');
    $upit->execute([
        ':parking'    => $id,
        ':tablica'    => $tablica,
        ':kod'        => $kod,
        ':kreirano'   => $sad,
        ':do_vremena' => $sad + $sati * 3600,
        ':cijena'     => $parking['cijena_sat'] * $sati,
    ]);
    $baza->exec('COMMIT');

    posaljiJson(['ok' => true, 'rezervacija' => opisRezervacije($baza, $kod)]);
}

function produzi($baza) {
    $kod = tekstIzForme('kod');

    $baza->exec('BEGIN IMMEDIATE');

    $upit = $baza->prepare('SELECT r.id, r.kreirano, r.do_vremena, p.cijena_sat
                            FROM rezervacije r JOIN parkinzi p ON p.id = r.parking_id
                            WHERE r.kod = :kod AND r.do_vremena > :sad');
    $upit->execute([':kod' => $kod, ':sad' => time()]);
    $r = $upit->fetch();

    if (!$r) {
        greska($baza, 'Rezervacija ne postoji ili je istekla.', 404);
    }
    if ($r['do_vremena'] + 3600 - $r['kreirano'] > MAX_SATI * 3600) {
        greska($baza, 'Rezervacija može trajati najviše ' . MAX_SATI . ' sati.', 409);
    }

    $upit = $baza->prepare('UPDATE rezervacije
                            SET do_vremena = do_vremena + 3600, cijena_ukupno = cijena_ukupno + :cijena
                            WHERE id = :id');
    $upit->execute([':cijena' => $r['cijena_sat'], ':id' => $r['id']]);
    $baza->exec('COMMIT');

    posaljiJson(['ok' => true, 'rezervacija' => opisRezervacije($baza, $kod)]);
}

function otkazi($baza) {
    $kod = tekstIzForme('kod');
    $sad = time();

    $upit = $baza->prepare('UPDATE rezervacije SET do_vremena = :sad WHERE kod = :kod AND do_vremena > :sad');
    $upit->execute([':sad' => $sad, ':kod' => $kod]);

    if ($upit->rowCount() === 0) {
        greska($baza, 'Rezervacija ne postoji ili je već istekla.', 404);
    }
    posaljiJson(['ok' => true]);
}

try {
    $baza = otvoriBazu();
    $radnja = tekstIzForme('radnja');

    if ($radnja === 'rezervisi') {
        rezervisi($baza);
    } elseif ($radnja === 'produzi') {
        produzi($baza);
    } elseif ($radnja === 'otkazi') {
        otkazi($baza);
    } else {
        posaljiJson(['ok' => false, 'poruka' => 'Nepoznata radnja.'], 400);
    }
} catch (Exception $izuzetak) {
    error_log('rezervacija.php: ' . $izuzetak->getMessage());
    if (isset($baza) && $baza->inTransaction()) {
        $baza->exec('ROLLBACK');
    }
    posaljiJson(['ok' => false, 'poruka' => 'Greška na serveru. Pokušajte ponovo.'], 500);
}
