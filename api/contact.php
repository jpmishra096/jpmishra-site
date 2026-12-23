<?php
/**
 * Contact form handler for shared hosting (PHP 7.4+, no database, no Composer).
 *
 * Spam / abuse protection, in the order it is applied:
 *   1. POST only, small request size, same-origin check
 *   2. Honeypot field ("website") - bots fill it, people never see it
 *   3. Signed, single-use, time-limited token (issued by GET ?token=1)
 *      - proves the visitor loaded the page, enforces a minimum fill time
 *   4. Per-IP and per-email rate limiting
 *   5. Strict validation (lengths, allowed values, header-injection guard,
 *      link-count and BBCode checks, optional MX lookup of the email domain)
 *   6. Optional Cloudflare Turnstile verification
 *
 * Every accepted message is also appended to _data/messages.jsonl so nothing
 * is lost if the host's mail() is unreliable.
 *
 * Settings live in config.php. No secrets are stored in this file.
 */

declare(strict_types=1);
ini_set('display_errors', '0');

$cfg = require __DIR__ . '/config.php';

// Optional private override OUTSIDE public_html (safest place for the SMTP password):
//   /home/uXXXX/domains/jpmishra.com/private/contact-config.php   (returns an array, same keys as config.php)
$privateCfg = dirname(__DIR__, 2) . '/private/contact-config.php';
if (is_file($privateCfg)) {
    $over = require $privateCfg;
    if (is_array($over)) {
        $cfg = array_replace_recursive($cfg, $over);
    }
}

// ---------------------------------------------------------------- helpers --
function respond(int $status, array $payload): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function fail(int $status, string $msg): void
{
    respond($status, ['ok' => false, 'error' => $msg]);
}

function b64u(string $s): string
{
    return rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
}

function b64u_dec(string $s): string
{
    return (string) base64_decode(strtr($s, '-_', '+/'), true);
}

function clean_line(string $s): string
{
    // Single-line fields: collapse whitespace, strip control chars.
    $s = preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $s) ?? '';
    return trim(preg_replace('/\s{2,}/u', ' ', $s) ?? '');
}

function clean_text(string $s): string
{
    // Multi-line field: normalise newlines, strip control chars except \n and \t.
    $s = str_replace(["\r\n", "\r"], "\n", $s);
    $s = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $s) ?? '';
    $s = preg_replace("/\n{3,}/", "\n\n", $s) ?? '';
    return trim($s);
}

function str_len(string $s): int
{
    return function_exists('mb_strlen') ? mb_strlen($s, 'UTF-8') : strlen($s);
}

require dirname(__DIR__) . '/inc/mail.php';
require dirname(__DIR__) . '/inc/email.php';
require dirname(__DIR__) . '/inc/captcha.php';

// ---------------------------------------------------------- data directory --
$dataDir = rtrim($cfg['data_dir'] ?? (__DIR__ . '/_data'), '/\\');
if (!is_dir($dataDir) && !@mkdir($dataDir, 0750, true) && !is_dir($dataDir)) {
    fail(500, 'The contact form is not set up correctly yet.');
}
foreach (['rl', 'nonce'] as $sub) {
    if (!is_dir("$dataDir/$sub")) {
        @mkdir("$dataDir/$sub", 0750, true);
    }
}

// Secret used to sign tokens. Generated once, stored in the protected data dir.
$secretFile = "$dataDir/secret.key";
if (!is_file($secretFile)) {
    @file_put_contents($secretFile, bin2hex(random_bytes(32)), LOCK_EX);
    @chmod($secretFile, 0640);
}
$secret = trim((string) @file_get_contents($secretFile));
if ($secret === '') {
    fail(500, 'The contact form is not set up correctly yet.');
}

// Client IP. Only trust proxy headers if you have enabled it in config.php.
$ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
if (!empty($cfg['trust_cloudflare']) && !empty($_SERVER['HTTP_CF_CONNECTING_IP'])) {
    $ip = $_SERVER['HTTP_CF_CONNECTING_IP'];
}
$ipKey = hash_hmac('sha256', $ip, $secret);

// Tiny file-based counter: returns true if the action is allowed.
function rate_ok(string $dir, string $key, int $limit, int $window): bool
{
    $file = "$dir/" . substr($key, 0, 40) . '.json';
    $now = time();
    $fh = @fopen($file, 'c+');
    if (!$fh) {
        return true; // never block real visitors because of a disk problem
    }
    flock($fh, LOCK_EX);
    $raw = stream_get_contents($fh);
    $hits = $raw ? (json_decode($raw, true) ?: []) : [];
    $hits = array_values(array_filter($hits, static fn($t) => is_int($t) && $t > $now - $window));
    $allowed = count($hits) < $limit;
    if ($allowed) {
        $hits[] = $now;
    }
    ftruncate($fh, 0);
    rewind($fh);
    fwrite($fh, json_encode($hits));
    fflush($fh);
    flock($fh, LOCK_UN);
    fclose($fh);
    return $allowed;
}

// Occasionally prune old rate-limit and nonce files.
if (random_int(1, 40) === 1) {
    foreach (['rl', 'nonce'] as $sub) {
        foreach (glob("$dataDir/$sub/*") ?: [] as $f) {
            if (is_file($f) && filemtime($f) < time() - 172800) {
                @unlink($f);
            }
        }
    }
}

header('X-Robots-Tag: noindex');
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

// ----------------------------------------------------------- token issuing --
if ($method === 'GET') {
    if (!isset($_GET['token'])) {
        fail(405, 'Method not allowed.');
    }
    if (!rate_ok("$dataDir/rl", 'tok_' . $ipKey, 60, 3600)) {
        fail(429, 'Too many requests.');
    }
    $payload = time() . '.' . bin2hex(random_bytes(8));
    $sig = hash_hmac('sha256', $payload, $secret);
    respond(200, ['ok' => true, 'token' => b64u($payload . '.' . $sig)]);
}

if ($method !== 'POST') {
    fail(405, 'Method not allowed.');
}

// ------------------------------------------------------------ 1. basics ----
if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 30000) {
    fail(413, 'That message is too large.');
}

// Same-origin check: the Origin (or Referer) host must match this site.
$host = strtolower(preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? ''));
$allowedHosts = array_map('strtolower', $cfg['allowed_hosts'] ?? []);
if ($host !== '') {
    $allowedHosts[] = $host;
    $allowedHosts[] = preg_replace('/^www\./', '', $host);
    $allowedHosts[] = 'www.' . preg_replace('/^www\./', '', $host);
}
$origin = $_SERVER['HTTP_ORIGIN'] ?? ($_SERVER['HTTP_REFERER'] ?? '');
if ($origin !== '') {
    $oh = strtolower((string) parse_url($origin, PHP_URL_HOST));
    if ($oh === '' || !in_array($oh, $allowedHosts, true)) {
        fail(403, 'This request was not allowed.');
    }
} elseif (!empty($cfg['require_origin'])) {
    fail(403, 'This request was not allowed.');
}

// ----------------------------------------------------------- 2. honeypot ---
if (trim((string) ($_POST['contact_fax'] ?? '')) !== '') {
    // Pretend success so bots learn nothing.
    respond(200, ['ok' => true, 'message' => 'Thank you. Your message has been received.']);
}

// ------------------------------------------------------------- 3. token ----
$tokenRaw = (string) ($_POST['token'] ?? '');
$parts = explode('.', b64u_dec($tokenRaw));
if (count($parts) !== 3) {
    fail(400, 'Your session expired. Please reload the page and try again.');
}
[$issued, $nonce, $sig] = $parts;
$expected = hash_hmac('sha256', $issued . '.' . $nonce, $secret);
if (!hash_equals($expected, $sig) || !ctype_digit($issued) || !ctype_xdigit($nonce)) {
    fail(400, 'Your session expired. Please reload the page and try again.');
}
$age = time() - (int) $issued;
if ($age < (int) ($cfg['min_fill_seconds'] ?? 3)) {
    fail(400, 'That was a little too quick. Please try again.');
}
if ($age > (int) ($cfg['token_ttl_seconds'] ?? 7200)) {
    fail(400, 'Your session expired. Please try again.');
}
$nonceFile = "$dataDir/nonce/" . hash('sha256', $nonce);
if (is_file($nonceFile)) {
    fail(400, 'This form was already submitted. Please reload the page.');
}
// Captcha before the one-time token is spent, so a mistyped code does not force a page reload.
// Self-hosted and single use (inc/captcha.php). Set 'captcha' => false in config.php to switch off.
if (($cfg['captcha'] ?? true) && !cap_verify($dataDir, (string) ($_POST['captcha_id'] ?? ''), (string) ($_POST['captcha_answer'] ?? ''))) {
    respond(422, ['ok' => false, 'captcha' => true, 'error' => 'The digits did not match, or the code expired. Please try the new code.']);
}
@touch($nonceFile);

// ------------------------------------------------- 4a. attempt throttle -----
// Generous cap on raw attempts (including ones that fail validation).
if (!rate_ok("$dataDir/rl", 'a_' . $ipKey, 25, 3600)) {
    fail(429, 'Too many attempts.');
}

// ---------------------------------------------------------- 5. validation --
$name    = clean_line((string) ($_POST['name'] ?? ''));
$email   = clean_line((string) ($_POST['email'] ?? ''));
$org     = clean_line((string) ($_POST['organization'] ?? ''));
$siteUrl = clean_line((string) ($_POST['site_url'] ?? ''));
$topic   = (string) ($_POST['topic'] ?? '');
$phone   = clean_line((string) ($_POST['phone'] ?? ''));
$source  = (($_POST['source'] ?? '') === 'chat') ? 'Chat assistant' : 'Contact form';
$message = clean_text((string) ($_POST['message'] ?? ''));
$consent = ($_POST['consent'] ?? '') === 'yes';

$topics = [
    'marketing'   => 'Marketing or growth challenge',
    'ai'          => 'AI, automation or small app',
    'partnership' => 'Partnership or collaboration',
    'career'      => 'Career or consulting opportunity',
    'other'       => 'Something else',
];

if (str_len($name) < 2 || str_len($name) > 80) {
    fail(422, 'Please enter your name.');
}
if (str_len($email) > 120 || !filter_var($email, FILTER_VALIDATE_EMAIL) || preg_match('/[\r\n,;<>]/', $email)) {
    fail(422, 'Please enter a valid email address.');
}
if (str_len($org) > 100) {
    fail(422, 'The organisation name is too long.');
}
if ($phone !== '' && (!preg_match('/^\+?[0-9][0-9 ()\-]{5,20}$/', $phone) || strlen(preg_replace('/\D/', '', $phone)) < 7)) {
    fail(422, 'Please enter a valid phone number, or leave it blank.');
}
if ($siteUrl !== '') {
    if (!preg_match('~^https?://~i', $siteUrl)) {
        $siteUrl = 'https://' . $siteUrl;
    }
    if (str_len($siteUrl) > 150 || !filter_var($siteUrl, FILTER_VALIDATE_URL)) {
        fail(422, 'Please enter a valid website address, or leave it blank.');
    }
}
if (!isset($topics[$topic])) {
    fail(422, 'Please choose what this is about.');
}
if (!$consent) {
    fail(422, 'Please confirm the consent box.');
}
$mlen = str_len($message);
if ($mlen < 20) {
    fail(422, 'Please add a little more detail to your message.');
}
if ($mlen > 3000) {
    fail(422, 'Your message is too long. Please shorten it.');
}

// Spam heuristics.
$maxLinks = (int) ($cfg['max_links'] ?? 2);
$links = preg_match_all('~(?:https?://|www\.)\S+~i', $message . ' ' . $name . ' ' . $org);
if ($links > $maxLinks || preg_match('/\[(?:url|link)[=\]]|<\s*a\s|<\s*script/i', $message . $name . $org)) {
    fail(422, 'Please remove links from your message. You can share them in a follow-up.');
}
$blocked = $cfg['blocked_phrases'] ?? [];
foreach ($blocked as $phrase) {
    if ($phrase !== '' && stripos($message . ' ' . $name . ' ' . $org, $phrase) !== false) {
        // Silent drop.
        respond(200, ['ok' => true, 'message' => 'Thank you. Your message has been received.']);
    }
}
if (!empty($cfg['check_mx'])) {
    $domain = substr(strrchr($email, '@') ?: '', 1);
    if ($domain !== '' && function_exists('checkdnsrr')
        && !checkdnsrr($domain, 'MX') && !checkdnsrr($domain, 'A')) {
        fail(422, 'That email address does not look reachable. Please check it.');
    }
}

// ------------------------------------------- 4b. send rate limits (valid only)
// Per-IP limits on real sends, and a per-email limit so one address
// cannot be used to flood someone else with auto-replies.
if (!rate_ok("$dataDir/rl", 'h_' . $ipKey, (int) ($cfg['max_per_hour'] ?? 3), 3600)
    || !rate_ok("$dataDir/rl", 'd_' . $ipKey, (int) ($cfg['max_per_day'] ?? 8), 86400)
    || !rate_ok("$dataDir/rl", 'e_' . hash('sha256', strtolower($email)), 2, 86400)) {
    fail(429, 'Too many messages.');
}

// -------------------------------------------------------- 6. Turnstile -----
$tsSecret = (string) ($cfg['turnstile_secret'] ?? '');
if ($tsSecret !== '') {
    $resp = (string) ($_POST['cf-turnstile-response'] ?? '');
    if ($resp === '') {
        fail(422, 'Please complete the verification challenge.');
    }
    $post = http_build_query(['secret' => $tsSecret, 'response' => $resp, 'remoteip' => $ip]);
    $url = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
    $result = false;
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $post,
            CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8]);
        $result = curl_exec($ch);
        curl_close($ch);
    } else {
        $ctx = stream_context_create(['http' => ['method' => 'POST', 'timeout' => 8,
            'header' => "Content-Type: application/x-www-form-urlencoded\r\n", 'content' => $post]]);
        $result = @file_get_contents($url, false, $ctx);
    }
    $verdict = is_string($result) ? json_decode($result, true) : null;
    if (empty($verdict['success'])) {
        fail(422, 'Verification failed. Please try again.');
    }
}

// ------------------------------------------------------------- store + mail -
$when = gmdate('Y-m-d H:i:s') . ' UTC';
$ua = clean_line(substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 200));
$record = [
    'received_at' => $when, 'source' => $source, 'name' => $name, 'email' => $email, 'phone' => $phone, 'organization' => $org,
    'website' => $siteUrl, 'topic' => $topics[$topic], 'message' => $message,
    'ip' => $ip, 'user_agent' => $ua,
];
$stored = (bool) @file_put_contents("$dataDir/messages.jsonl", json_encode($record, JSON_UNESCAPED_UNICODE) . "\n", FILE_APPEND | LOCK_EX);

$to       = (string) ($cfg['to_email'] ?? '');
$fromAddr = (string) ($cfg['from_email'] ?? '');
$siteName = (string) ($cfg['site_name'] ?? 'Website');
$mailed = false;

if ($to !== '' && $fromAddr !== '') {
    $subject = "[$siteName] " . ($source === 'Chat assistant' ? 'Chat enquiry' : $topics[$topic]) . ": $name";
    $base = rtrim((string) ($cfg['site_url'] ?? 'https://www.jpmishra.com'), '/');
    [$bodyText, $bodyHtml] = em_enquiry_owner([
        'name' => $name, 'email' => $email, 'phone' => $phone, 'source' => $source, 'org' => $org, 'site' => $siteUrl,
        'topic' => $topics[$topic], 'when' => $when, 'message' => $message, 'ip' => $ip, 'ua' => $ua,
    ], $base);

    $cleanName = str_replace(['"', '\\', '<', '>'], '', $name);
    $mailed = send_mail($cfg, $fromAddr, $siteName, $to, $subject, $bodyText, [
        'Reply-To: ' . $cleanName . ' <' . $email . '>',
    ], $bodyHtml);

    // Optional auto-acknowledgement to the visitor.
    if ($mailed && !empty($cfg['auto_reply'])) {
        $ownerName = (string) ($cfg['owner_name'] ?? $siteName);
        $sla = (string) ($cfg['reply_promise'] ?? 'within 2 working days (IST)');
        [$ackText, $ackHtml] = em_enquiry_ack($name, $message, $sla, $base);
        send_mail($cfg, $fromAddr, $ownerName, $email, 'Thanks for your message', $ackText, [
            'Reply-To: ' . $ownerName . ' <' . $to . '>',
            'Auto-Submitted: auto-replied',
            'Precedence: bulk',
        ], $ackHtml);
    }
}

if (!$mailed && !$stored) {
    @unlink($nonceFile);
    fail(500, 'I could not send your message just now. Please try again shortly.');
}

respond(200, [
    'ok' => true,
    'message' => 'Thank you, ' . explode(' ', $name)[0] . '. Your message has been received. I\'ll read it carefully and reply by email '
        . (string) ($cfg['reply_promise'] ?? 'within 2 working days (IST)') . '.',
]);
