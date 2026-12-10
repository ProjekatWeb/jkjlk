<?php
require __DIR__ . '/baza.php';

try {
    posaljiJson(stanje(otvoriBazu()));
} catch (Exception $izuzetak) {
    error_log('parkinzi.php: ' . $izuzetak->getMessage());
    posaljiJson(['ok' => false, 'poruka' => 'Greška na serveru.'], 500);
}
