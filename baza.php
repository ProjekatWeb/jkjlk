<?php

const LOZINKA_VLASNIKA = 'promijeni-me';

const MAX_SATI = 8;

function otvoriBazu() {
    $mapa = __DIR__ . '/podaci';
    if (!is_dir($mapa)) {
        @mkdir($mapa, 0750, true);
    }

    $baza = new PDO('sqlite:' . $mapa . '/parking.sqlite');
    $baza->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $baza->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $baza->setAttribute(PDO::ATTR_TIMEOUT, 5);

    $baza->exec('CREATE TABLE IF NOT EXISTS parkinzi (
        id           INTEGER PRIMARY KEY,
        naziv        TEXT    NOT NULL,
        tip          TEXT    NOT NULL,
        ukupno       INTEGER NOT NULL,
        zauzeto      INTEGER NOT NULL DEFAULT 0,
        cijena_sat   REAL    NOT NULL,
        udaljenost_m INTEGER NOT NULL,
        x            REAL    NOT NULL,
        y            REAL    NOT NULL
    )');

    $baza->exec('CREATE TABLE IF NOT EXISTS rezervacije (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        parking_id    INTEGER NOT NULL REFERENCES parkinzi(id),
        tablica       TEXT    NOT NULL,
        kod           TEXT    NOT NULL UNIQUE,
        kreirano      INTEGER NOT NULL,
        do_vremena    INTEGER NOT NULL,
        cijena_ukupno REAL    NOT NULL
    )');

    if (brojParkinga($baza) === 0) {
        $baza->exec('BEGIN IMMEDIATE');
        if (brojParkinga($baza) === 0) {
            unesiPocetnePodatke($baza);
        }
        $baza->exec('COMMIT');
    }

    return $baza;
}

function brojParkinga($baza) {
    return (int) $baza->query('SELECT COUNT(*) FROM parkinzi')->fetchColumn();
}

function unesiPocetnePodatke($baza) {
    $primjeri = [
        ['Parking Slovenska plaža',    'gradski',  120,  86, 1.5,  50, 24, 80],
        ['Garaža Centar',              'gradski',   80,  74, 2.0, 300, 56, 46],
        ['Parking Stari grad',         'gradski',   40,  40, 2.0, 100, 36, 28],
        ['Dvorište kod plaže',         'privatni',   3,   1, 1.5, 450, 42, 64],
        ['Garaža vile Jadran',         'privatni',   5,   4, 2.5, 500, 76, 30],
        ['Parking autobuska stanica',  'gradski',  150,  89, 1.0, 900, 82, 84],
        ['Privatno mjesto, Mogren',    'privatni',   4,   1, 2.0, 150, 27, 52],
    ];
    $upit = $baza->prepare('INSERT INTO parkinzi
        (naziv, tip, ukupno, zauzeto, cijena_sat, udaljenost_m, x, y)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    foreach ($primjeri as $red) {
        $upit->execute($red);
    }
}

function ucitajParkinge($baza, $id = null) {
    $sql = 'SELECT p.*,
                   (SELECT COUNT(*) FROM rezervacije r
                     WHERE r.parking_id = p.id AND r.do_vremena > :sad) AS rezervisano
            FROM parkinzi p';
    $parametri = [':sad' => time()];
    if ($id !== null) {
        $sql .= ' WHERE p.id = :id';
        $parametri[':id'] = $id;
    }
    $sql .= ' ORDER BY p.udaljenost_m';

    $upit = $baza->prepare($sql);
    $upit->execute($parametri);

    $lista = [];
    foreach ($upit->fetchAll() as $r) {
        $slobodno = max(0, $r['ukupno'] - $r['zauzeto'] - $r['rezervisano']);
        $lista[] = [
            'id'           => (int) $r['id'],
            'naziv'        => $r['naziv'],
            'tip'          => $r['tip'],
            'ukupno'       => (int) $r['ukupno'],
            'zauzeto'      => (int) $r['zauzeto'],
            'rezervisano'  => (int) $r['rezervisano'],
            'slobodno'     => (int) $slobodno,
            'cijena_sat'   => (float) $r['cijena_sat'],
            'udaljenost_m' => (int) $r['udaljenost_m'],
            'x'            => (float) $r['x'],
            'y'            => (float) $r['y'],
        ];
    }
    return $lista;
}

function nadjiParking($baza, $id) {
    $lista = ucitajParkinge($baza, $id);
    return $lista ? $lista[0] : null;
}

function stanje($baza) {
    return ['sada' => time(), 'parkinzi' => ucitajParkinge($baza)];
}

function posaljiJson($podaci, $httpKod = 200) {
    http_response_code($httpKod);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($podaci, JSON_UNESCAPED_UNICODE);
    exit;
}

function e($tekst) {
    return htmlspecialchars((string) $tekst, ENT_QUOTES, 'UTF-8');
}
