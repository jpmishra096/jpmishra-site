<?php
declare(strict_types=1);

/**
 * Member accounts for /sub_login (customers and friends who will use tools in later phases).
 * Flat files, no database: one small JSON file per member in <data_dir>/members/.
 * Passwords are stored only as bcrypt/argon hashes. Verification and reset links carry a random
 * secret; only its SHA-256 is stored, and each link works once.
 */

require_once __DIR__ . '/admin.php';      // adm_cfg, adm_data_dir, adm_h, adm_ip
require_once __DIR__ . '/captcha.php';
require_once __DIR__ . '/mail.php';
require_once __DIR__ . '/email.php';

const MEM_MIN_PW = 10;

/* ---------- config ---------- */
function mem_opt(string $k, $default)
{
    $c = adm_cfg();
    return $c[$k] ?? $default;
}

function mem_contact_cfg(): array
{
    $cfg = require dirname(__DIR__) . '/api/config.php';
    $priv = dirname(__DIR__, 2) . '/private/contact-config.php';
    if (is_file($priv) && is_array($o = require $priv)) { $cfg = array_replace_recursive($cfg, $o); }
    return $cfg;
}

function mem_base_url(): string
{
    $u = (string) (mem_contact_cfg()['site_url'] ?? 'https://www.jpmishra.com');
    return rtrim($u, '/');
}

/* ---------- storage ---------- */
function mem_dir(): string
{
    $d = adm_data_dir() . '/members';
    if (!is_dir($d)) { @mkdir($d, 0750, true); }
    return $d;
}

function mem_uid(string $email): string { return substr(hash('sha256', 'jp-member|' . strtolower(trim($email))), 0, 32); }

function mem_load(string $uid): ?array
{
    if (!preg_match('/^[a-f0-9]{32}$/', $uid)) { return null; }
    $f = mem_dir() . '/' . $uid . '.json';
    $d = is_file($f) ? json_decode((string) @file_get_contents($f), true) : null;
    return is_array($d) ? $d : null;
}

function mem_save(array $u): bool
{
    return @file_put_contents(mem_dir() . '/' . $u['uid'] . '.json', json_encode($u, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), LOCK_EX) !== false;
}

function mem_by_email(string $email): ?array { return mem_load(mem_uid($email)); }

/** Creates a one-time link secret, stores its hash on the member, returns the token for the URL. */
function mem_make_token(array &$u, string $kind, int $ttl): string
{
    $secret = bin2hex(random_bytes(24));
    $u['tokens'][$kind] = ['h' => hash('sha256', $secret), 'exp' => time() + $ttl];
    mem_save($u);
    return $u['uid'] . '-' . $secret;
}

/** Looks a token up. Returns the member when it is valid (does not consume it). */
function mem_token_user(string $token, string $kind): ?array
{
    if (!preg_match('/^([a-f0-9]{32})-([a-f0-9]{48})$/', $token, $m)) { return null; }
    $u = mem_load($m[1]);
    $t = $u['tokens'][$kind] ?? null;
    if (!$u || !is_array($t) || ($t['exp'] ?? 0) < time() || !hash_equals((string) $t['h'], hash('sha256', $m[2]))) { return null; }
    return $u;
}

/* ---------- rate limits (failures / hits in a sliding window) ---------- */
function mem_rl_file(string $key): string
{
    $d = adm_data_dir() . '/rl'; if (!is_dir($d)) { @mkdir($d, 0750, true); }
    return $d . '/mem_' . hash('sha256', $key) . '.json';
}

function mem_rl_count(string $key, int $window): int
{
    $f = mem_rl_file($key);
    $t = is_file($f) ? (json_decode((string) @file_get_contents($f), true) ?: []) : [];
    return count(array_filter((array) $t, static fn($x) => is_int($x) && $x > time() - $window));
}

function mem_rl_hit(string $key, int $window): void
{
    $f = mem_rl_file($key);
    $t = is_file($f) ? (json_decode((string) @file_get_contents($f), true) ?: []) : [];
    $t = array_values(array_filter((array) $t, static fn($x) => is_int($x) && $x > time() - $window));
    $t[] = time();
    @file_put_contents($f, json_encode($t), LOCK_EX);
}

/* ---------- session ---------- */
function mem_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) { return; }
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    session_name('jp_sub');
    session_set_cookie_params(['lifetime' => 0, 'path' => '/sub_login', 'secure' => $https, 'httponly' => true, 'samesite' => 'Lax']);
    session_start();
}

function mem_user(): ?array
{
    mem_session();
    $ttl = (int) mem_opt('member_session_minutes', 720) * 60;
    if (empty($_SESSION['uid']) || time() - (int) ($_SESSION['seen'] ?? 0) > $ttl) { return null; }
    $u = mem_load((string) $_SESSION['uid']);
    if (!$u || ($u['status'] ?? '') !== 'active') { return null; }
    $_SESSION['seen'] = time();
    return $u;
}

function mem_csrf(): string { mem_session(); return $_SESSION['csrf'] ??= bin2hex(random_bytes(16)); }
function mem_csrf_ok(): bool
{
    mem_session();
    return isset($_POST['csrf'], $_SESSION['csrf']) && hash_equals($_SESSION['csrf'], (string) $_POST['csrf']);
}

/* ---------- validation ---------- */
function mem_clean_line(string $s): string { return trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $s) ?? ''); }

function mem_pw_problem(string $pw, string $email = ''): string
{
    if (strlen($pw) < MEM_MIN_PW) { return 'Use at least ' . MEM_MIN_PW . ' characters for the password.'; }
    if (strlen($pw) > 128) { return 'That password is too long (128 characters at most).'; }
    if ($email !== '' && strtolower($pw) === strtolower($email)) { return 'The password cannot be your email address.'; }
    if (preg_match('/^(.)\1+$/', $pw) || in_array(strtolower($pw), ['password123', 'passw0rd123', '1234567890', 'qwertyuiop', 'password1234'], true)) { return 'That password is too easy to guess. Try a short phrase instead.'; }
    return '';
}

/* ---------- mail ---------- */
function mem_mail(string $to, string $subject, array $built): bool
{
    [$body, $html] = $built;
    $cfg = mem_contact_cfg();
    $from = (string) ($cfg['from_email'] ?? 'hello@jpmishra.com');
    $name = (string) ($cfg['owner_name'] ?? 'Jyoti Prakash Mishra');
    return send_mail($cfg, $from, $name, $to, $subject, $body, ['Auto-Submitted: auto-generated'], $html);
}

/* ---------- page shell ---------- */
function mem_page(string $title, callable $body): void
{
    adm_headers();
    header('Content-Security-Policy: default-src \'self\'; img-src \'self\' data:; style-src \'self\'; script-src \'self\'; form-action \'self\'; base-uri \'self\'; frame-ancestors \'none\'');
    ?><!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive">
<meta name="color-scheme" content="dark">
<title><?= adm_h($title) ?> | Jyoti Prakash Mishra</title>
<link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/css/admin.css?v=2">
<link rel="stylesheet" href="/assets/css/captcha.css?v=1">
<link rel="stylesheet" href="/assets/css/members.css?v=2">
</head><body class="auth-body">
<main class="auth">
  <div class="auth-card">
    <a class="auth-logo" href="/" aria-label="jpmishra.com home"><img src="/assets/img/logo-square.svg" alt="JP Mishra" width="64" height="64"></a>
    <?php $body(); ?>
  </div>
  <p class="auth-foot"><a href="/">jpmishra.com</a></p>
</main>
<script src="/assets/js/captcha.js?v=1" defer></script>
</body></html>
<?php
}
