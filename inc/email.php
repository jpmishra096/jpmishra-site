<?php
declare(strict_types=1);

/**
 * HTML email templates (table layout, inline styles, 600px, dark header with the rectangular logo, footer).
 * Every email is sent as multipart: a plain-text part plus this HTML part, so it still reads well in
 * clients that block images or HTML. The logo is a hosted PNG (assets/img/email-logo.png) because Gmail and
 * Outlook do not show SVG.
 *
 *   $html = em_html([...]);   $text = em_text([...]);   send_mail(..., $text, ..., $html)
 */

const EM_DARK = '#071b15';
const EM_MINT = '#5fd9aa';
const EM_INK  = '#0c1b15';
const EM_FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";

function em_e(string $s): string { return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }

function em_p(string $html, string $style = ''): string
{
    return '<p style="margin:0 0 16px;font:400 16px/1.6 ' . EM_FONT . ';color:#33443b;' . $style . '">' . $html . '</p>';
}

/** Label / value rows. $rows = [['Name', 'Asha'], ['Email', '<a ...>', true]] where a third item of true means the value is already HTML. */
function em_kv(array $rows): string
{
    $o = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 22px;border-top:1px solid #e3ebe6">';
    foreach ($rows as $r) {
        $val = !empty($r[2]) ? (string) $r[1] : em_e((string) $r[1]);
        if ($val === '' || $val === '-') { $val = '<span style="color:#8a9a92">Not given</span>'; }
        $o .= '<tr>'
            . '<td width="128" valign="top" style="padding:11px 12px 11px 0;border-bottom:1px solid #e3ebe6;font:500 13px/1.5 ' . EM_FONT . ';color:#6b7d74;text-transform:none">' . em_e((string) $r[0]) . '</td>'
            . '<td valign="top" style="padding:11px 0;border-bottom:1px solid #e3ebe6;font:400 15px/1.5 ' . EM_FONT . ';color:' . EM_INK . ';word-break:break-word">' . $val . '</td>'
            . '</tr>';
    }
    return $o . '</table>';
}

function em_quote(string $text): string
{
    return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 22px"><tr>'
        . '<td width="4" style="background:' . EM_MINT . ';font-size:0;line-height:0">&nbsp;</td>'
        . '<td style="background:#f3f8f5;padding:16px 18px;font:400 15px/1.65 ' . EM_FONT . ';color:' . EM_INK . ';word-break:break-word">'
        . nl2br(em_e($text), false) . '</td></tr></table>';
}

/** Bulletproof button (a padded table cell works in Outlook too). */
function em_button(string $label, string $url): string
{
    return '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px"><tr>'
        . '<td align="center" bgcolor="' . EM_MINT . '" style="border-radius:999px;background:' . EM_MINT . '">'
        . '<a href="' . em_e($url) . '" target="_blank" style="display:inline-block;padding:14px 30px;font:600 16px/1 ' . EM_FONT . ';color:#04231a;text-decoration:none;border-radius:999px">' . em_e($label) . '</a>'
        . '</td></tr></table>';
}

function em_small(string $html): string
{
    return '<p style="margin:0 0 12px;font:400 13px/1.6 ' . EM_FONT . ';color:#6b7d74;word-break:break-word">' . $html . '</p>';
}

/**
 * Whole email. $o keys:
 *   base       site base URL, no trailing slash
 *   subject    used as <title>
 *   preheader  the grey preview line shown next to the subject in the inbox
 *   title      the heading inside the card
 *   body       html (use em_p / em_kv / em_quote / em_button)
 *   reason     footer line: why this person got this email
 */
function em_html(array $o): string
{
    $base = rtrim((string) ($o['base'] ?? 'https://www.jpmishra.com'), '/');
    $logo = $base . '/assets/img/email-logo.png';
    $pre = em_e((string) ($o['preheader'] ?? ''));
    $link = static fn(string $href, string $label): string => '<a href="' . em_e($href) . '" target="_blank" style="color:#9fe9c9;text-decoration:none;padding-right:18px;display:inline-block">' . em_e($label) . '</a>';

    return '<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<title>' . em_e((string) ($o['subject'] ?? '')) . '</title>
<style>
  body{margin:0;padding:0;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}
  table{border-collapse:collapse}
  img{border:0;outline:none;text-decoration:none;-ms-interpolation-mode:bicubic}
  a{color:#157a5a}
  @media only screen and (max-width:620px){
    .em-wrap{width:100% !important}
    .em-pad{padding-left:22px !important;padding-right:22px !important}
    .em-h1{font-size:22px !important}
  }
  @media (prefers-color-scheme:dark){
    .em-bg{background:#04100c !important}
    .em-card{background:#0c2a21 !important}
    .em-h1,.em-card p,.em-card td{color:#edf3ef !important}
    .em-card a{color:#5fd9aa}
  }
</style>
</head>
<body class="em-bg" style="margin:0;padding:0;background:#eaf0ec">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all;font-size:1px;line-height:1px">' . $pre . str_repeat('&#8199;&zwnj;', 40) . '</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="em-bg" bgcolor="#eaf0ec" style="background:#eaf0ec">
<tr><td align="center" style="padding:28px 12px 36px">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" class="em-wrap" style="width:600px;max-width:600px">
    <tr><td class="em-pad" bgcolor="' . EM_DARK . '" style="background:' . EM_DARK . ';padding:26px 36px 22px;border-radius:16px 16px 0 0">
      <a href="' . em_e($base) . '/" target="_blank" style="text-decoration:none"><img src="' . em_e($logo) . '" width="188" height="89" alt="JP Mishra" style="display:block;width:188px;height:auto;border:0"></a>
    </td></tr>
    <tr><td height="4" style="height:4px;line-height:4px;font-size:0;background:' . EM_MINT . '" bgcolor="' . EM_MINT . '">&nbsp;</td></tr>
    <tr><td class="em-pad em-card" bgcolor="#ffffff" style="background:#ffffff;padding:38px 36px 18px">
      <h1 class="em-h1" style="margin:0 0 18px;font:600 26px/1.25 ' . EM_FONT . ';color:' . EM_INK . ';letter-spacing:-0.01em">' . em_e((string) ($o['title'] ?? '')) . '</h1>
      ' . ($o['body'] ?? '') . '
    </td></tr>
    <tr><td class="em-pad" bgcolor="' . EM_DARK . '" style="background:' . EM_DARK . ';padding:28px 36px 30px;border-radius:0 0 16px 16px">
      <p style="margin:0 0 4px;font:600 15px/1.4 ' . EM_FONT . ';color:#edf3ef">Jyoti Prakash Mishra</p>
      <p style="margin:0 0 16px;font:400 13px/1.55 ' . EM_FONT . ';color:#9db0a7">Digital marketing and AI systems consultant<br>Bhubaneswar, Odisha, India</p>
      <p style="margin:0 0 18px;font:500 13px/1.8 ' . EM_FONT . '">'
        . $link($base . '/', 'Website') . $link('https://linkedin.com/in/jpmishra096', 'LinkedIn') . $link($base . '/privacy.html', 'Privacy') . $link($base . '/terms.html', 'Terms')
      . '</p>
      <p style="margin:0;padding-top:16px;border-top:1px solid #1e4538;font:400 12px/1.6 ' . EM_FONT . ';color:#7f948a">' . em_e((string) ($o['reason'] ?? '')) . '</p>
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>';
}

/** Plain-text twin. $lines are joined with blank lines. */
function em_text(string $title, array $lines, string $reason, string $base = 'https://www.jpmishra.com'): string
{
    return $title . "\n" . str_repeat('=', min(60, strlen($title))) . "\n\n"
        . implode("\n\n", $lines)
        . "\n\n--\nJyoti Prakash Mishra\nDigital marketing and AI systems consultant, Bhubaneswar, Odisha, India\n"
        . rtrim($base, '/') . "/\n\n" . $reason . "\n";
}

/* ---------------- the actual emails ---------------- */

/** To the site owner when a message arrives. Returns [text, html]. */
function em_enquiry_owner(array $d, string $base): array
{
    $first = explode(' ', $d['name'])[0];
    $mailto = 'mailto:' . rawurlencode($d['email']) . '?subject=' . rawurlencode('Re: your message on jpmishra.com');
    $rows = [
        ['Name', $d['name']],
        ['Email', '<a href="mailto:' . em_e($d['email']) . '" style="color:#157a5a">' . em_e($d['email']) . '</a>', true],
        ['Phone', $d['phone']],
        ['Source', $d['source']],
        ['Organisation', $d['org']],
        ['Website', $d['site'] === '' ? '' : '<a href="' . em_e($d['site']) . '" style="color:#157a5a">' . em_e($d['site']) . '</a>', true],
        ['Topic', $d['topic']],
        ['Received', $d['when']],
    ];
    $body = em_p('Someone has written to you through jpmishra.com.')
        . em_kv($rows)
        . '<p style="margin:0 0 6px;font:600 14px/1.4 ' . EM_FONT . ';color:' . EM_INK . '">Their message</p>'
        . em_quote($d['message'])
        . em_button('Reply to ' . $first, $mailto)
        . em_small('You can also just reply to this email. It goes straight to ' . em_e($d['name']) . '.')
        . em_small('Technical details: IP ' . em_e($d['ip']) . '. Browser: ' . em_e($d['ua']));
    $html = em_html([
        'base' => $base, 'subject' => 'New enquiry: ' . $d['name'],
        'preheader' => $d['name'] . ': ' . mb_substr(preg_replace('/\s+/', ' ', $d['message']) ?? '', 0, 90),
        'title' => 'New enquiry from ' . $d['name'], 'body' => $body,
        'reason' => 'This notification was generated by the contact form and chat assistant on jpmishra.com.',
    ]);
    $text = em_text('New enquiry from ' . $d['name'], [
        "Name: {$d['name']}\nEmail: {$d['email']}\nPhone: " . ($d['phone'] ?: '-') . "\nSource: {$d['source']}\nOrganisation: " . ($d['org'] ?: '-') . "\nWebsite: " . ($d['site'] ?: '-') . "\nTopic: {$d['topic']}\nReceived: {$d['when']}",
        "Message:\n" . $d['message'],
        'Reply to this email to respond to ' . $d['name'] . ".\n\nIP: {$d['ip']}\nBrowser: {$d['ua']}",
    ], 'Generated by the contact form on jpmishra.com.', $base);
    return [$text, $html];
}

/** To the visitor, confirming receipt. */
function em_enquiry_ack(string $name, string $message, string $sla, string $base): array
{
    $first = explode(' ', $name)[0];
    $body = em_p('Hi ' . em_e($first) . ',')
        . em_p('Thank you for getting in touch. Your message has reached me and I will read it carefully.')
        . em_p('I will reply to you personally at this email address <strong>' . em_e($sla) . '</strong>.')
        . '<p style="margin:10px 0 6px;font:600 14px/1.4 ' . EM_FONT . ';color:' . EM_INK . '">What you sent</p>'
        . em_quote($message)
        . em_p('Warm regards,<br><strong>Jyoti Prakash Mishra</strong>', 'margin-top:8px');
    $html = em_html([
        'base' => $base, 'subject' => 'Thanks for your message', 'preheader' => 'Your message has reached me. I will reply ' . $sla . '.',
        'title' => 'Thanks, ' . $first . '. I have your message.', 'body' => $body,
        'reason' => 'You are receiving this automatic confirmation because you sent a message through jpmishra.com. If that was not you, you can ignore it; nothing further will be sent.',
    ]);
    $text = em_text('Thanks, ' . $first . '. I have your message.', [
        'Thank you for getting in touch. Your message has reached me and I will read it carefully.',
        "I will reply to you personally at this email address $sla.",
        "What you sent:\n\n" . $message,
        "Warm regards,\nJyoti Prakash Mishra",
    ], 'This is an automatic confirmation. If you did not send a message through jpmishra.com, you can ignore it.', $base);
    return [$text, $html];
}

function em_verify(string $name, string $url, string $base): array
{
    $first = explode(' ', $name)[0];
    $body = em_p('Hi ' . em_e($first) . ',')
        . em_p('One quick step to finish creating your account: confirm that this is your email address.')
        . em_button('Confirm my email', $url)
        . em_small('The button works for 24 hours. If it does not open, copy this link into your browser:<br><a href="' . em_e($url) . '" style="color:#157a5a">' . em_e($url) . '</a>')
        . em_small('If you did not ask for this, ignore this email and nothing will happen.');
    $html = em_html(['base' => $base, 'subject' => 'Confirm your email', 'preheader' => 'Confirm your email address to finish creating your account.',
        'title' => 'Confirm your email', 'body' => $body,
        'reason' => 'You are receiving this because this address was used to create an account on jpmishra.com.']);
    $text = em_text('Confirm your email', ['Hi ' . $first . ',', 'Please confirm your email address to finish creating your account:', $url, 'The link works for 24 hours. If you did not ask for this, ignore this message and nothing will happen.'],
        'You are receiving this because this address was used to create an account on jpmishra.com.', $base);
    return [$text, $html];
}

function em_verify_again(string $url, string $base): array
{
    $body = em_p('Hi,')
        . em_p('Here is a fresh link to confirm your email address.')
        . em_button('Confirm my email', $url)
        . em_small('The button works for 24 hours. If it does not open, copy this link into your browser:<br><a href="' . em_e($url) . '" style="color:#157a5a">' . em_e($url) . '</a>')
        . em_small('If you did not ask for this, you can ignore it.');
    $html = em_html(['base' => $base, 'subject' => 'Confirm your email', 'preheader' => 'A fresh link to confirm your email address.',
        'title' => 'Confirm your email', 'body' => $body,
        'reason' => 'You are receiving this because this address was used to create an account on jpmishra.com.']);
    $text = em_text('Confirm your email', ['Here is a fresh link to confirm your email address:', $url, 'The link works for 24 hours. If you did not ask for this, ignore it.'],
        'You are receiving this because this address was used to create an account on jpmishra.com.', $base);
    return [$text, $html];
}

function em_reset(string $name, string $url, string $base): array
{
    $first = explode(' ', $name)[0];
    $body = em_p('Hi ' . em_e($first) . ',')
        . em_p('Someone asked to reset the password for your account. If that was you, choose a new password with the button below.')
        . em_button('Choose a new password', $url)
        . em_small('The link works once and expires in 1 hour. If it does not open, copy this link into your browser:<br><a href="' . em_e($url) . '" style="color:#157a5a">' . em_e($url) . '</a>')
        . em_small('If you did not ask for this, ignore this email. Your password stays exactly as it is.');
    $html = em_html(['base' => $base, 'subject' => 'Reset your password', 'preheader' => 'Use this link within 1 hour to choose a new password.',
        'title' => 'Reset your password', 'body' => $body,
        'reason' => 'You are receiving this because a password reset was requested for your account on jpmishra.com.']);
    $text = em_text('Reset your password', ['Hi ' . $first . ',', 'Use this link to choose a new password:', $url, 'The link works once and expires in 1 hour. If you did not ask for it, ignore this message; your password stays as it is.'],
        'You are receiving this because a password reset was requested for your account on jpmishra.com.', $base);
    return [$text, $html];
}

function em_already(string $loginUrl, string $forgotUrl, string $base): array
{
    $body = em_p('Hi,')
        . em_p('Someone, hopefully you, tried to create an account with this email address, but an account already exists.')
        . em_button('Sign in', $loginUrl)
        . em_small('Forgot the password? <a href="' . em_e($forgotUrl) . '" style="color:#157a5a">Choose a new one</a>.')
        . em_small('If this was not you, nothing has changed and you can ignore this email.');
    $html = em_html(['base' => $base, 'subject' => 'You already have an account', 'preheader' => 'An account already exists for this email address.',
        'title' => 'You already have an account', 'body' => $body,
        'reason' => 'You are receiving this because this address was used to register on jpmishra.com.']);
    $text = em_text('You already have an account', ['Someone, hopefully you, tried to register this email address, but an account already exists.', 'Sign in: ' . $loginUrl, 'Forgot the password: ' . $forgotUrl, 'If this was not you, nothing has changed.'],
        'You are receiving this because this address was used to register on jpmishra.com.', $base);
    return [$text, $html];
}
