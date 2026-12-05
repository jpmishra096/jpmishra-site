<?php
declare(strict_types=1);

/** Shared helpers for the private area (/app_admin and friends). No database, no Composer. */

function adm_cfg(): array
{
    static $c = null;
    if ($c !== null) { return $c; }
    $c = require __DIR__ . '/admin-config.php';
    $priv = dirname(__DIR__, 2) . '/private/admin-config.php';
    if (is_file($priv) && is_array($o = require $priv)) { $c = array_replace($c, $o); }
    return $c;
}

function adm_data_dir(): string
{
    $cfg = require dirname(__DIR__) . '/api/config.php';
    $priv = dirname(__DIR__, 2) . '/private/contact-config.php';
    if (is_file($priv) && is_array($o = require $priv)) { $cfg = array_replace_recursive($cfg, $o); }
    return rtrim($cfg['data_dir'] ?? (dirname(__DIR__) . '/api/_data'), '/\\');
}

function adm_h(string $s): string { return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }

function adm_headers(): void
{
    header('X-Robots-Tag: noindex, nofollow, noarchive, nosnippet');
    header('Cache-Control: no-store, max-age=0');
    header('Referrer-Policy: no-referrer');
    header('X-Frame-Options: DENY');
}

function adm_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) { return; }
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    session_name('jp_adm');
    session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Strict']);
    session_start();
}

function adm_logged_in(): bool
{
    adm_session();
    $ttl = (int) (adm_cfg()['session_minutes'] ?? 120) * 60;
    if (empty($_SESSION['ok']) || time() - (int) ($_SESSION['seen'] ?? 0) > $ttl) { return false; }
    $_SESSION['seen'] = time();
    return true;
}

function adm_csrf(): string
{
    adm_session();
    return $_SESSION['csrf'] ??= bin2hex(random_bytes(16));
}

function adm_csrf_ok(): bool
{
    adm_session();
    return isset($_POST['csrf'], $_SESSION['csrf']) && hash_equals($_SESSION['csrf'], (string) $_POST['csrf']);
}

function adm_ip(): string { return preg_replace('/[^0-9a-f:.]/i', '', (string) ($_SERVER['REMOTE_ADDR'] ?? '0')) ?: '0'; }

/** Returns seconds of lockout remaining (0 = allowed). */
function adm_locked(): int
{
    $f = adm_data_dir() . '/rl/adm_' . hash('sha256', adm_ip()) . '.json';
    $d = is_file($f) ? json_decode((string) @file_get_contents($f), true) : null;
    $max = (int) (adm_cfg()['max_attempts'] ?? 5);
    if (!is_array($d) || count($d['t'] ?? []) < $max) { return 0; }
    $win = (int) (adm_cfg()['lockout_minutes'] ?? 15) * 60;
    $oldest = min($d['t']);
    return max(0, $oldest + $win - time());
}

function adm_fail_note(): void
{
    $dir = adm_data_dir() . '/rl'; @mkdir($dir, 0750, true);
    $f = $dir . '/adm_' . hash('sha256', adm_ip()) . '.json';
    $win = (int) (adm_cfg()['lockout_minutes'] ?? 15) * 60;
    $d = is_file($f) ? json_decode((string) @file_get_contents($f), true) : [];
    $t = array_values(array_filter((array) ($d['t'] ?? []), static fn($x) => $x > time() - $win));
    $t[] = time();
    @file_put_contents($f, json_encode(['t' => $t]), LOCK_EX);
}

function adm_page(string $title, callable $body, bool $nav = true): void
{
    adm_headers();
    ?><!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive">
<title><?= adm_h($title) ?></title>
<link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/css/admin.css?v=2">
<link rel="stylesheet" href="/assets/css/captcha.css?v=1">
</head><body>
<?php if ($nav && adm_logged_in()): ?>
<header class="top"><div class="inner">
  <strong>Private area</strong>
  <nav>
    <a href="/app_admin/">Overview</a>
    <a href="/app_admin/?v=enquiries">Enquiries</a>
    <a href="/app_admin/?v=thoughts">Thoughts</a>
    <a href="/app_admin/?v=tools">Tools</a>
  </nav>
  <form method="post" action="/app_admin/?v=logout"><input type="hidden" name="csrf" value="<?= adm_h(adm_csrf()) ?>"><button class="link">Log out</button></form>
</div></header>
<?php endif; ?>
<main class="wrap"><?php $body(); ?></main>
<script src="/assets/js/captcha.js?v=1" defer></script>
</body></html>
<?php
}

/* ---------------- enquiries ---------------- */
function adm_messages(): array
{
    $f = adm_data_dir() . '/messages.jsonl';
    if (!is_file($f)) { return []; }
    $rows = [];
    foreach (file($f, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
        $r = json_decode($line, true);
        if (is_array($r)) { $rows[] = $r; }
    }
    return array_reverse($rows);
}

/* ---------------- thoughts (posts) ---------------- */
function adm_posts_dir(): string { return dirname(__DIR__) . '/content/insights'; }

function adm_parse(string $raw): array
{
    $meta = []; $body = $raw;
    if (preg_match('/\A---\R(.*?)\R---\R?(.*)\z/s', $raw, $m)) {
        foreach (preg_split('/\R/', $m[1]) as $l) {
            if (preg_match('/^([a-z_]+)\s*:\s*(.*)$/i', $l, $x)) { $meta[strtolower($x[1])] = trim($x[2]); }
        }
        $body = $m[2];
    }
    return [$meta, ltrim($body, "\r\n")];
}

function adm_post_list(): array
{
    $out = [];
    foreach (glob(adm_posts_dir() . '/*.md') ?: [] as $file) {
        $slug = basename($file, '.md');
        if ($slug[0] === '_') { continue; }
        [$m] = adm_parse((string) file_get_contents($file));
        $draft = strtolower($m['draft'] ?? 'false') === 'true';
        $ts = strtotime($m['date'] ?? '') ?: 0;
        $out[] = ['slug' => $slug, 'title' => $m['title'] ?? $slug, 'date' => $m['date'] ?? '', 'draft' => $draft,
                  'state' => $draft ? 'Draft' : ($ts > time() ? 'Scheduled' : 'Published')];
    }
    usort($out, static fn($a, $b) => strcmp($b['date'], $a['date']));
    return $out;
}

function adm_one_line(string $s): string { return trim(preg_replace('/\s+/', ' ', $s) ?? ''); }
