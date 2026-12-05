<?php
declare(strict_types=1);

/**
 * Self-hosted captcha. No third party, no cookies, no database.
 *
 * A challenge is a 5-digit code drawn as vector strokes (never as text in the SVG, so a bot cannot
 * simply read it from the image source), with wobble, tilt and decoy strokes. The answer lives only
 * on the server, in a small file in the protected data dir, and is single use: one check, pass or
 * fail, then it is gone. Creating challenges is rate limited per IP.
 *
 * This stops generic form-spam bots. A determined attacker with an image solver can beat any
 * self-hosted captcha; for that, switch on the optional Cloudflare Turnstile hook in api/config.php.
 */

const CAP_TTL = 600;   // seconds a challenge stays valid
const CAP_LEN = 5;

/** Same data directory the contact form uses (api/config.php, with the optional private override). */
function cap_data_dir(): string
{
    $cfg = require dirname(__DIR__) . '/api/config.php';
    $priv = dirname(__DIR__, 2) . '/private/contact-config.php';
    if (is_file($priv) && is_array($o = require $priv)) { $cfg = array_replace_recursive($cfg, $o); }
    $d = rtrim((string) ($cfg['data_dir'] ?? (dirname(__DIR__) . '/api/_data')), '/\\');
    if (!is_dir($d)) { @mkdir($d, 0750, true); }
    return $d;
}

function cap_dir(string $dataDir): string
{
    $d = rtrim($dataDir, '/\\') . '/cap';
    if (!is_dir($d)) { @mkdir($d, 0750, true); }
    return $d;
}

function cap_id_ok(string $id): bool { return (bool) preg_match('/^[a-f0-9]{32}$/', $id); }

/** Allow at most $limit new challenges per $window seconds per IP. */
function cap_rate_ok(string $dataDir, int $limit = 40, int $window = 600): bool
{
    $dir = rtrim($dataDir, '/\\') . '/rl'; if (!is_dir($dir)) { @mkdir($dir, 0750, true); }
    $ip = preg_replace('/[^0-9a-f:.]/i', '', (string) ($_SERVER['REMOTE_ADDR'] ?? '0')) ?: '0';
    $f = $dir . '/cap_' . hash('sha256', $ip) . '.json';
    $now = time();
    $t = is_file($f) ? (json_decode((string) @file_get_contents($f), true) ?: []) : [];
    $t = array_values(array_filter((array) $t, static fn($x) => is_int($x) && $x > $now - $window));
    if (count($t) >= $limit) { return false; }
    $t[] = $now;
    @file_put_contents($f, json_encode($t), LOCK_EX);
    return true;
}

/** Creates a challenge, returns its id (or '' when rate limited). */
function cap_new(string $dataDir): string
{
    if (!cap_rate_ok($dataDir)) { return ''; }
    $dir = cap_dir($dataDir);
    if (random_int(1, 25) === 1) {                       // tidy up expired files now and then
        foreach (glob($dir . '/*.json') ?: [] as $f) { if (filemtime($f) < time() - CAP_TTL * 2) { @unlink($f); } }
    }
    $code = '';
    for ($i = 0; $i < CAP_LEN; $i++) { $code .= (string) random_int($i === 0 ? 1 : 0, 9); }
    $id = bin2hex(random_bytes(16));
    @file_put_contents($dir . '/' . $id . '.json', json_encode(['code' => $code, 'exp' => time() + CAP_TTL, 'seed' => random_int(1, PHP_INT_MAX >> 1)]), LOCK_EX);
    return $id;
}

/** Checks an answer. Consumes the challenge whatever the result. */
function cap_verify(string $dataDir, string $id, string $answer): bool
{
    if (!cap_id_ok($id)) { return false; }
    $f = cap_dir($dataDir) . '/' . $id . '.json';
    if (!is_file($f)) { return false; }
    $d = json_decode((string) @file_get_contents($f), true);
    @unlink($f);
    if (!is_array($d) || ($d['exp'] ?? 0) < time()) { return false; }
    $answer = preg_replace('/\D/', '', $answer) ?? '';
    return $answer !== '' && hash_equals((string) $d['code'], $answer);
}

/** The challenge image as an SVG string (vector strokes only). Null when unknown or expired. */
function cap_svg(string $dataDir, string $id): ?string
{
    if (!cap_id_ok($id)) { return null; }
    $f = cap_dir($dataDir) . '/' . $id . '.json';
    $d = is_file($f) ? json_decode((string) @file_get_contents($f), true) : null;
    if (!is_array($d) || ($d['exp'] ?? 0) < time()) { return null; }

    mt_srand((int) $d['seed']);                          // same picture every time for this id
    $r = static fn(float $a, float $b): float => $a + (mt_rand() / mt_getrandmax()) * ($b - $a);
    $f1 = static fn(float $n): string => rtrim(rtrim(number_format($n, 1, '.', ''), '0'), '.');

    // Seven-segment geometry on a 28 x 44 cell: a b c d e f g
    $seg = [
        'a' => [[3, 3], [25, 3]], 'b' => [[26, 4], [26, 21]], 'c' => [[26, 23], [26, 40]],
        'd' => [[3, 41], [25, 41]], 'e' => [[2, 23], [2, 40]], 'f' => [[2, 4], [2, 21]], 'g' => [[3, 22], [25, 22]],
    ];
    $digits = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
    $cols = ['#0c3b2c', '#14543e', '#0a4a5a', '#3b2a6b', '#6b3a0c', '#0c3b2c'];

    $w = 190; $h = 70;
    $o = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' . $w . ' ' . $h . '" width="' . $w . '" height="' . $h . '">';
    $o .= '<rect width="' . $w . '" height="' . $h . '" fill="#eef4f0"/>';

    // background decoys: short strokes that look like segments, plus soft waves
    for ($i = 0; $i < 9; $i++) {
        $x = $r(4, $w - 30); $y = $r(6, $h - 8); $len = $r(8, 24); $a = $r(0, 3.14);
        $o .= '<path d="M' . $f1($x) . ' ' . $f1($y) . 'l' . $f1(cos($a) * $len) . ' ' . $f1(sin($a) * $len) . '" stroke="' . $cols[mt_rand(0, 5)] . '" stroke-opacity=".38" stroke-width="3.2" stroke-linecap="round" fill="none"/>';
    }
    for ($i = 0; $i < 3; $i++) {
        $y0 = $r(10, $h - 10);
        $o .= '<path d="M0 ' . $f1($y0) . ' C ' . $f1($r(30, 70)) . ' ' . $f1($r(0, $h)) . ', ' . $f1($r(100, 140)) . ' ' . $f1($r(0, $h)) . ', ' . $w . ' ' . $f1($r(8, $h - 8)) . '" stroke="' . $cols[mt_rand(0, 5)] . '" stroke-opacity=".55" stroke-width="1.6" fill="none"/>';
    }

    // the code
    $code = (string) $d['code'];
    $cellW = 30; $x0 = ($w - CAP_LEN * $cellW) / 2 + 2;
    for ($i = 0; $i < CAP_LEN; $i++) {
        $dg = (int) $code[$i];
        $rot = $r(-13, 13); $skew = $r(-0.18, 0.18); $sc = $r(0.9, 1.08);
        $cx = $x0 + $i * $cellW + 14; $cy = $h / 2 + $r(-3, 3);
        $col = $cols[mt_rand(0, 5)];
        $p = '';
        foreach (str_split($digits[$dg]) as $s) {
            [$A, $B] = $seg[$s];
            $p .= 'M' . $f1($A[0] - 14 + $r(-1.4, 1.4)) . ' ' . $f1($A[1] - 22 + $r(-1.4, 1.4))
                . 'L' . $f1($B[0] - 14 + $r(-1.4, 1.4)) . ' ' . $f1($B[1] - 22 + $r(-1.4, 1.4));
        }
        $o .= '<g transform="translate(' . $f1($cx) . ' ' . $f1($cy) . ') rotate(' . $f1($rot) . ') skewX(' . $f1($skew * 57) . ') scale(' . $f1($sc * 100 / 100) . ')">'
            . '<path d="' . $p . '" stroke="' . $col . '" stroke-width="4.6" stroke-linecap="round" fill="none"/></g>';
    }
    // strike-through wave over the digits
    $o .= '<path d="M6 ' . $f1($r(22, 48)) . ' Q ' . $f1($r(40, 70)) . ' ' . $f1($r(0, $h)) . ', ' . $f1($r(95, 110)) . ' ' . $f1($r(24, 46)) . ' T ' . ($w - 6) . ' ' . $f1($r(20, 50)) . '" stroke="#0c3b2c" stroke-opacity=".7" stroke-width="2" fill="none"/>';
    return $o . '</svg>';
}

/** Server-rendered widget for PHP pages (login forms). captcha.js adds the refresh button behaviour. */
function cap_widget_html(string $dataDir): string
{
    $id = cap_new($dataDir);
    $h = static fn(string $s): string => htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    if ($id === '') {
        return '<p class="cap-msg">Too many requests from your network. Please wait a few minutes and reload.</p>';
    }
    return '<div class="cap" data-captcha-ready>'
        . '<label for="cap-answer">Type the 5 digits you see</label>'
        . '<div class="cap-row"><img class="cap-img" src="/api/captcha.php?id=' . $h($id) . '" width="190" height="70" alt="Security code: a picture of 5 digits">'
        . '<button class="cap-new" type="button" data-cap-refresh aria-label="Show a different code">&#x21bb;</button></div>'
        . '<input type="hidden" name="captcha_id" value="' . $h($id) . '">'
        . '<input id="cap-answer" name="captcha_answer" inputmode="numeric" pattern="[0-9]*" maxlength="5" autocomplete="off" required>'
        . '</div>';
}

/** Verifies the captcha fields of the current POST. */
function cap_check_post(string $dataDir): bool
{
    return cap_verify($dataDir, (string) ($_POST['captcha_id'] ?? ''), (string) ($_POST['captcha_answer'] ?? ''));
}
