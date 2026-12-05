<?php
declare(strict_types=1);
/**
 * Saves what visitors type to the on-site assistant so you can read it in the private area.
 * - Only the free-chat questions and a short excerpt of the answer. Emails and long numbers are masked.
 * - The "leave a message" steps are NOT sent here; they arrive as enquiries.
 * - One small file per conversation in <data_dir>/chat/, deleted automatically after 'chat_log_days' (default 90).
 * Switch off completely with 'chat_log' => false in api/config.php or private/contact-config.php.
 */
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');

function cl_out(int $code, array $d): void { http_response_code($code); echo json_encode($d); exit; }
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { cl_out(405, ['ok' => false]); }

$cfg = require __DIR__ . '/config.php';
$priv = dirname(__DIR__, 2) . '/private/contact-config.php';
if (is_file($priv) && is_array($o = require $priv)) { $cfg = array_replace_recursive($cfg, $o); }
if (($cfg['chat_log'] ?? true) === false) { cl_out(200, ['ok' => true, 'logged' => false]); }

// Same-site requests only.
$origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
if ($origin !== '') {
    $oh = strtolower((string) parse_url($origin, PHP_URL_HOST));
    $hh = strtolower(preg_replace('/:\d+$/', '', (string) ($_SERVER['HTTP_HOST'] ?? '')) ?? '');
    if ($oh === '' || preg_replace('/^www\./', '', $oh) !== preg_replace('/^www\./', '', $hh)) { cl_out(403, ['ok' => false]); }
}

$raw = (string) file_get_contents('php://input', false, null, 0, 4096);
$in = json_decode($raw, true);
if (!is_array($in)) { cl_out(400, ['ok' => false]); }

$sid = (string) ($in['sid'] ?? '');
if (!preg_match('/^[a-f0-9]{16,32}$/', $sid)) { cl_out(400, ['ok' => false]); }

function cl_clean(string $s, int $max): string
{
    $s = preg_replace('/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/', '', $s) ?? '';
    $s = preg_replace('/[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}/i', '[email]', $s) ?? '';
    $s = preg_replace('/\+?\d[\d\s().\-]{7,}\d/', '[number]', $s) ?? '';
    $s = trim(preg_replace('/\s+/u', ' ', $s) ?? '');
    return function_exists('mb_substr') ? mb_substr($s, 0, $max) : substr($s, 0, $max);
}
$q = cl_clean((string) ($in['q'] ?? ''), 300);
$a = preg_match('/^[a-z_]{1,24}$/', (string) ($in['a'] ?? '')) ? (string) $in['a'] : 'fallback';
$r = cl_clean((string) ($in['r'] ?? ''), 300);
if ($q === '') { cl_out(400, ['ok' => false]); }

// data dir
$dataDir = rtrim((string) ($cfg['data_dir'] ?? (__DIR__ . '/_data')), '/\\');
$dir = $dataDir . '/chat';
if (!is_dir($dir) && !@mkdir($dir, 0750, true)) { cl_out(500, ['ok' => false]); }

// light rate limit: 60 messages per 10 minutes per address
$rl = $dataDir . '/rl'; if (!is_dir($rl)) { @mkdir($rl, 0750, true); }
$ip = preg_replace('/[^0-9a-f:.]/i', '', (string) ($_SERVER['REMOTE_ADDR'] ?? '0')) ?: '0';
$rf = $rl . '/chat_' . hash('sha256', $ip) . '.json';
$ts = is_file($rf) ? (array) json_decode((string) @file_get_contents($rf), true) : [];
$ts = array_values(array_filter((array) ($ts['t'] ?? []), static fn($x) => $x > time() - 600));
if (count($ts) >= 60) { cl_out(429, ['ok' => false]); }
$ts[] = time(); @file_put_contents($rf, json_encode(['t' => $ts]), LOCK_EX);

// retention (checked at most hourly)
$days = max(1, (int) ($cfg['chat_log_days'] ?? 90));
$mark = $dir . '/.pruned';
if (!is_file($mark) || (int) @filemtime($mark) < time() - 3600) {
    @touch($mark);
    foreach (glob($dir . '/*.json') ?: [] as $old) { if ((int) @filemtime($old) < time() - $days * 86400) { @unlink($old); } }
}

$file = $dir . '/' . $sid . '.json';
if (!is_file($file) && count(glob($dir . '/*.json') ?: []) >= 5000) { cl_out(200, ['ok' => true, 'logged' => false]); }

$fh = @fopen($file, 'c+');
if (!$fh) { cl_out(500, ['ok' => false]); }
flock($fh, LOCK_EX);
$cur = json_decode((string) stream_get_contents($fh), true);
if (!is_array($cur) || ($cur['sid'] ?? '') !== $sid) { $cur = ['sid' => $sid, 'started' => time(), 'msgs' => []]; }
if (count($cur['msgs']) < 80) { $cur['msgs'][] = ['t' => time(), 'q' => $q, 'a' => $a, 'r' => $r]; }
$cur['updated'] = time();
ftruncate($fh, 0); rewind($fh);
fwrite($fh, json_encode($cur, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
fflush($fh); flock($fh, LOCK_UN); fclose($fh);
cl_out(200, ['ok' => true]);
