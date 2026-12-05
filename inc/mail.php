<?php
declare(strict_types=1);

/** Shared mail sending (SMTP via the site mailbox, or PHP mail() fallback). Used by api/contact.php and /sub_login. */

function enc_header(string $s): string
{
    if (!preg_match('/[^\x20-\x7E]/', $s)) {
        return $s;
    }
    return '=?UTF-8?B?' . base64_encode($s) . '?=';
}

/**
 * Sends one plain-text email. Uses SMTP (e.g. a Hostinger mailbox) when configured,
 * otherwise falls back to PHP's mail(). Returns true on success.
 */
function send_mail(array $cfg, string $fromAddr, string $fromName, string $to, string $subject, string $body, array $extraHeaders = [], ?string $html = null): bool
{
    $fromName = str_replace(['"', '\\', "\r", "\n", '<', '>'], '', $fromName);
    $domain = substr(strrchr($fromAddr, '@') ?: '@localhost', 1);
    $headers = array_merge([
        'Date: ' . date('r'),
        'Message-ID: <' . bin2hex(random_bytes(10)) . '@' . $domain . '>',
        'From: ' . enc_header($fromName) . ' <' . $fromAddr . '>',
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: 8bit',
    ], $extraHeaders);

    // With an HTML version: multipart/alternative, plain text first (clients show the last part they support).
    if ($html !== null) {
        $b = 'jp_' . bin2hex(random_bytes(12));
        $headers = array_values(array_filter($headers, static fn($h) => !preg_match('/^(Content-Type|Content-Transfer-Encoding):/i', $h)));
        $headers[] = 'Content-Type: multipart/alternative; boundary="' . $b . '"';
        $part = static fn(string $type, string $content): string => "--$b\r\nContent-Type: $type; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode(str_replace("\r\n", "\n", $content)), 76, "\r\n");
        $body = $part('text/plain', $body) . $part('text/html', $html) . "--$b--\r\n";
    }

    $smtp = $cfg['smtp'] ?? [];
    if (!empty($smtp['host']) && !empty($smtp['username']) && !empty($smtp['password'])) {
        $headers[] = 'To: <' . $to . '>';
        $headers[] = 'Subject: ' . enc_header($subject);
        if (smtp_send($smtp, $fromAddr, $to, implode("\r\n", $headers), $body)) {
            return true;
        }
        // SMTP failed: fall through to mail() so the message is not lost.
        array_pop($headers);
        array_pop($headers);
    }
    return @mail($to, enc_header($subject), $body, implode("\r\n", $headers), '-f' . $fromAddr);
}

function smtp_send(array $c, string $from, string $to, string $rawHeaders, string $body): bool
{
    $secure = $c['secure'] ?? 'ssl';           // 'ssl' (port 465) or 'tls' (port 587, STARTTLS)
    $port = (int) ($c['port'] ?? ($secure === 'ssl' ? 465 : 587));
    if ($secure === 'none' && !in_array($c['host'], ['127.0.0.1', 'localhost'], true)) {
        return false; // unencrypted SMTP is only allowed for local testing
    }
    $fp = @stream_socket_client(($secure === 'ssl' ? 'ssl://' : 'tcp://') . $c['host'] . ':' . $port, $errno, $errstr, 10);
    if (!$fp) {
        return false;
    }
    stream_set_timeout($fp, 12);
    $read = static function () use ($fp): string {
        $out = '';
        while (($line = fgets($fp, 515)) !== false) {
            $out .= $line;
            if (strlen($line) < 4 || $line[3] === ' ') {
                break;
            }
        }
        return $out;
    };
    $send = static function (string $cmd, array $ok) use ($fp, $read): bool {
        fwrite($fp, $cmd . "\r\n");
        return in_array((int) substr($read(), 0, 3), $ok, true);
    };
    $ehlo = 'EHLO ' . (preg_replace('/[^a-z0-9.-]/i', '', (string) ($_SERVER['SERVER_NAME'] ?? 'localhost')) ?: 'localhost');

    try {
        if ((int) substr($read(), 0, 3) !== 220 || !$send($ehlo, [250])) {
            return false;
        }
        if ($secure === 'tls') {
            if (!$send('STARTTLS', [220]) || !@stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT) || !$send($ehlo, [250])) {
                return false;
            }
        }
        if (!$send('AUTH LOGIN', [334]) || !$send(base64_encode((string) $c['username']), [334]) || !$send(base64_encode((string) $c['password']), [235])) {
            return false;
        }
        if (!$send('MAIL FROM:<' . $from . '>', [250]) || !$send('RCPT TO:<' . $to . '>', [250, 251]) || !$send('DATA', [354])) {
            return false;
        }
        $msg = $rawHeaders . "\r\n\r\n" . str_replace("\n", "\r\n", str_replace("\r\n", "\n", $body));
        $msg = preg_replace('/^\./m', '..', $msg) ?? $msg;       // dot-stuffing
        fwrite($fp, $msg . "\r\n.\r\n");
        $ok = (int) substr($read(), 0, 3) === 250;
        @fwrite($fp, "QUIT\r\n");
        return $ok;
    } finally {
        @fclose($fp);
    }
}
