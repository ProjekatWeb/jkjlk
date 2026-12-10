<?php
require __DIR__ . '/baza.php';

$baza = otvoriBazu();
$poruka = '';
$uspjeh = false;

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $lozinka = isset($_POST['lozinka']) && is_string($_POST['lozinka']) ? $_POST['lozinka'] : '';

    if (!hash_equals(LOZINKA_VLASNIKA, $lozinka)) {
        $poruka = 'Pogrešna lozinka. Ništa nije sačuvano.';
    } else {
        $unos = isset($_POST['zauzeto']) && is_array($_POST['zauzeto']) ? $_POST['zauzeto'] : [];

        $upit = $baza->prepare('UPDATE parkinzi SET zauzeto = :zauzeto WHERE id = :id');
        foreach (ucitajParkinge($baza) as $p) {
            if (isset($unos[$p['id']]) && is_numeric($unos[$p['id']])) {
                $zauzeto = max(0, min((int) $unos[$p['id']], $p['ukupno']));
                $upit->execute([':zauzeto' => $zauzeto, ':id' => $p['id']]);
            }
        }
        $poruka = 'Sačuvano. Brojevi na mapi su ažurirani.';
        $uspjeh = true;
    }
}

$parkinzi = ucitajParkinge($baza);
?>
<!DOCTYPE html>
<html lang="sr-ME">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Za vlasnike parkinga | ParkirajMe</title>
    <meta name="theme-color" content="#0b3d91">
    <link rel="icon" href="icons/favicon.svg" type="image/svg+xml">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;600&family=Barlow+Condensed:ital,wght@0,600;0,700;1,600&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <header class="vrh">
        <div class="sadrzaj vrh-red">
            <a class="logo" href="index.html"><span class="znak">P</span><span class="ime">ParkirajMe</span></a>
            <a class="veza" href="index.html">Nazad na mapu</a>
        </div>
    </header>

    <main class="sadrzaj uska">
        <h1 class="naslov-stranice">Za vlasnike parkinga</h1>
        <p class="uvodni-tekst">Upišite koliko je automobila trenutno na vašem parkingu, ne računajući one koji su rezervisali preko aplikacije. Slobodna mjesta se računaju sama.</p>

        <?php if ($poruka): ?>
            <div class="poruka <?= $uspjeh ? '' : 'neuspjeh' ?>" role="status"><?= e($poruka) ?></div>
        <?php endif; ?>

        <form method="post">
            <div class="tabela-okvir">
                <table class="tabela">
                    <thead>
                        <tr>
                            <th>Parking</th>
                            <th>Ukupno mjesta</th>
                            <th>Zauzeto sada</th>
                            <th>Rezervisano preko aplikacije</th>
                            <th>Slobodno</th>
                        </tr>
                    </thead>
                    <tbody>
                        <?php foreach ($parkinzi as $p): ?>
                            <tr>
                                <td><?= e($p['naziv']) ?></td>
                                <td><?= (int) $p['ukupno'] ?></td>
                                <td>
                                    <input type="number" name="zauzeto[<?= (int) $p['id'] ?>]"
                                           min="0" max="<?= (int) $p['ukupno'] ?>"
                                           value="<?= (int) $p['zauzeto'] ?>"
                                           aria-label="Zauzeto sada, <?= e($p['naziv']) ?>">
                                </td>
                                <td><?= (int) $p['rezervisano'] ?></td>
                                <td><strong><?= (int) $p['slobodno'] ?></strong></td>
                            </tr>
                        <?php endforeach; ?>
                    </tbody>
                </table>
            </div>

            <div class="polje lozinka-polje">
                <label for="lozinka">Lozinka</label>
                <input type="password" id="lozinka" name="lozinka" required autocomplete="current-password">
            </div>
            <button type="submit" class="dugme">Sačuvaj</button>
        </form>
    </main>
</body>
</html>
