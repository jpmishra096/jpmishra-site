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
<link rel="stylesheet" href="/assets/css/admin.css?v=3">
<link rel="stylesheet" href="/assets/css/captcha.css?v=1">
</head><body>
<?php if ($nav && adm_logged_in()): ?>
<header class="top"><div class="inner">
  <strong>Private area</strong>
  <nav>
    <a href="/app_admin/">Overview</a>
    <a href="/app_admin/?v=enquiries">Enquiries</a>
    <a href="/app_admin/?v=members">Members</a>
    <a href="/app_admin/?v=chats">Chats</a>
    <a href="/app_admin/?v=thoughts">Thoughts</a>
    <a href="/app_admin/?v=tools">Tools</a>
    <a href="/app_admin/?v=audit">Audit log</a>
  </nav>
  <form method="post" action="/app_admin/?v=logout"><input type="hidden" name="csrf" value="<?= adm_h(adm_csrf()) ?>"><button class="link">Log out</button></form>
</div></header>
<?php endif; ?>
<main class="wrap"><?php $body(); ?></main>
<script src="/assets/js/captcha.js?v=1" defer></script>
<script src="/assets/js/admin.js?v=1" defer></script>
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
        if (is_array($r)) { $r['_id'] = substr(sha1($line), 0, 16); $rows[] = $r; }
    }
    return array_reverse($rows);
}

/** Delete one enquiry by its _id. Rewrites the file under a lock. */
function adm_message_delete(string $id): bool
{
    $f = adm_data_dir() . '/messages.jsonl';
    if (!preg_match('/^[a-f0-9]{16}$/', $id) || !is_file($f)) { return false; }
    $fh = @fopen($f, 'c+');
    if (!$fh) { return false; }
    flock($fh, LOCK_EX);
    $keep = []; $found = false;
    while (($l = fgets($fh)) !== false) {
        $t = rtrim($l, "\r\n");
        if ($t === '') { continue; }
        if (!$found && substr(sha1($t), 0, 16) === $id) { $found = true; continue; }
        $keep[] = $t;
    }
    if ($found) { ftruncate($fh, 0); rewind($fh); fwrite($fh, $keep ? implode("\n", $keep) . "\n" : ''); fflush($fh); }
    flock($fh, LOCK_UN); fclose($fh);
    return $found;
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


/* ---------------- time ---------------- */
function adm_when(int $t): string
{
    try { return (new DateTimeImmutable('@' . $t))->setTimezone(new DateTimeZone('Asia/Kolkata'))->format('d M Y, H:i') . ' IST'; }
    catch (Throwable $e) { return date('Y-m-d H:i', $t); }
}

/* ---------------- client address ---------------- */
/** The address PHP sees, plus any address a proxy or CDN forwarded (shown so you can tell them apart). */
function adm_client(): array
{
    $ip = adm_ip(); $fwd = '';
    foreach (['HTTP_CF_CONNECTING_IP', 'HTTP_X_REAL_IP', 'HTTP_X_FORWARDED_FOR'] as $k) {
        if (!empty($_SERVER[$k])) { $fwd = substr(preg_replace('/[^0-9a-f:.,\s]/i', '', (string) $_SERVER[$k]) ?? '', 0, 80); break; }
    }
    return ['ip' => $ip, 'fwd' => trim($fwd) === $ip ? '' : trim($fwd)];
}

/* ---------------- audit log (sign-ins and admin actions, kept 30 days) ---------------- */
const ADM_AUDIT_DAYS = 30;

function adm_audit_file(): string { return adm_data_dir() . '/audit/audit.jsonl'; }

function adm_audit(string $event, string $status, string $detail = ''): void
{
    $dir = adm_data_dir() . '/audit';
    if (!is_dir($dir)) { @mkdir($dir, 0750, true); }
    $c = adm_client();
    $page = substr(preg_replace('/[\x00-\x1f]+/', '', (string) ($_SERVER['REQUEST_URI'] ?? '')) ?? '', 0, 200);
    $row = ['t' => time(), 'event' => $event, 'status' => $status, 'ip' => $c['ip'], 'fwd' => $c['fwd'], 'page' => $page,
            'ua' => substr(preg_replace('/[\x00-\x1f]+/', ' ', (string) ($_SERVER['HTTP_USER_AGENT'] ?? '')) ?? '', 0, 200),
            'detail' => substr($detail, 0, 200)];
    @file_put_contents(adm_audit_file(), json_encode($row, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n", FILE_APPEND | LOCK_EX);
    adm_audit_prune();
}

/** Drops entries older than 30 days. Checked at most once an hour. */
function adm_audit_prune(bool $force = false): void
{
    $f = adm_audit_file(); $mark = $f . '.pruned';
    if (!$force && is_file($mark) && (int) @filemtime($mark) > time() - 3600) { return; }
    @touch($mark);
    if (!is_file($f)) { return; }
    $fh = @fopen($f, 'c+'); if (!$fh) { return; }
    flock($fh, LOCK_EX);
    $cut = time() - ADM_AUDIT_DAYS * 86400; $keep = []; $drop = 0;
    while (($l = fgets($fh)) !== false) {
        $t = rtrim($l, "\r\n"); if ($t === '') { continue; }
        $r = json_decode($t, true);
        if (is_array($r) && (int) ($r['t'] ?? 0) >= $cut) { $keep[] = $t; } else { $drop++; }
    }
    if ($drop > 0) { ftruncate($fh, 0); rewind($fh); fwrite($fh, $keep ? implode("\n", $keep) . "\n" : ''); fflush($fh); }
    flock($fh, LOCK_UN); fclose($fh);
}

function adm_audit_rows(): array
{
    $f = adm_audit_file(); if (!is_file($f)) { return []; }
    $cut = time() - ADM_AUDIT_DAYS * 86400; $rows = [];
    foreach (file($f, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $l) {
        $r = json_decode($l, true);
        if (is_array($r) && (int) ($r['t'] ?? 0) >= $cut) { $rows[] = $r; }
    }
    return array_reverse($rows);
}

/* ---------------- chat history (written by api/chatlog.php) ---------------- */
function adm_chat_dir(): string { return adm_data_dir() . '/chat'; }

function adm_chat_list(int $limit = 300): array
{
    $files = glob(adm_chat_dir() . '/*.json') ?: [];
    usort($files, static fn($a, $b) => (int) @filemtime($b) <=> (int) @filemtime($a));
    $out = [];
    foreach (array_slice($files, 0, $limit) as $f) {
        $d = json_decode((string) @file_get_contents($f), true);
        if (is_array($d) && !empty($d['sid'])) { $out[] = $d; }
    }
    return $out;
}

function adm_chat_delete(string $sid): bool
{
    if (!preg_match('/^[a-f0-9]{16,32}$/', $sid)) { return false; }
    $f = adm_chat_dir() . '/' . $sid . '.json';
    return is_file($f) && @unlink($f);
}

function adm_chat_purge(): int
{
    $n = 0;
    foreach (glob(adm_chat_dir() . '/*.json') ?: [] as $f) { if (@unlink($f)) { $n++; } }
    return $n;
}


/* ---------------- members (accounts made at /sub_login; files are written by inc/members.php) ---------------- */
const ADM_MEMBER_STATES = ['pending', 'active', 'paused', 'blocked'];

function adm_members_dir(): string { return adm_data_dir() . '/members'; }

function adm_member_list(): array
{
    $out = [];
    foreach (glob(adm_members_dir() . '/*.json') ?: [] as $f) {
        $d = json_decode((string) @file_get_contents($f), true);
        if (!is_array($d) || !preg_match('/^[a-f0-9]{32}$/', (string) ($d['uid'] ?? ''))) { continue; }
        $out[] = ['uid' => $d['uid'], 'name' => (string) ($d['name'] ?? ''), 'email' => (string) ($d['email'] ?? ''),
                  'status' => in_array($d['status'] ?? '', ADM_MEMBER_STATES, true) ? $d['status'] : 'pending',
                  'created' => (string) ($d['created'] ?? ''), 'verified' => (string) ($d['verified'] ?? ''),
                  'last_login' => (string) ($d['last_login'] ?? ''), 'changed' => (string) ($d['status_changed'] ?? '')];
    }
    usort($out, static fn($a, $b) => strcmp($b['created'], $a['created']));
    return $out;
}

/** Sets a member's status. Returns the member's email on success, '' otherwise. */
function adm_member_set(string $uid, string $status): string
{
    if (!preg_match('/^[a-f0-9]{32}$/', $uid) || !in_array($status, ADM_MEMBER_STATES, true)) { return ''; }
    $f = adm_members_dir() . '/' . $uid . '.json';
    if (!is_file($f)) { return ''; }
    $fh = @fopen($f, 'c+'); if (!$fh) { return ''; }
    flock($fh, LOCK_EX);
    $d = json_decode((string) stream_get_contents($fh), true); $email = '';
    if (is_array($d)) {
        $d['status'] = $status; $d['status_changed'] = date('c'); $email = (string) ($d['email'] ?? '');
        ftruncate($fh, 0); rewind($fh); fwrite($fh, json_encode($d, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT)); fflush($fh);
    }
    flock($fh, LOCK_UN); fclose($fh);
    return $email;
}

/** Removes a member's account file. Returns the email on success, '' otherwise. */
function adm_member_remove(string $uid): string
{
    if (!preg_match('/^[a-f0-9]{32}$/', $uid)) { return ''; }
    $f = adm_members_dir() . '/' . $uid . '.json';
    $d = is_file($f) ? json_decode((string) @file_get_contents($f), true) : null;
    return (is_array($d) && @unlink($f)) ? (string) ($d['email'] ?? '') : '';
}
