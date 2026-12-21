<?php
declare(strict_types=1);
ini_set('display_errors', '0');
require __DIR__ . '/../inc/members.php';

$v = (string) ($_GET['v'] ?? 'login');
$post = $_SERVER['REQUEST_METHOD'] === 'POST';
$dir = adm_data_dir();
$ip = adm_ip();
$err = ''; $ok = '';
$old = ['name' => '', 'email' => ''];
$dummy = '$2y$10$usesomesillystringfore7hnbRJHxXVLeakoG8K30oukPsA.ztMa'; // equalises timing for unknown emails

/* ---------------- logout ---------------- */
if ($v === 'logout' && $post) {
    if (mem_csrf_ok()) { $_SESSION = []; session_destroy(); }
    header('Location: /sub_login/'); exit;
}

$user = mem_user();

/* ---------------- signed in: account page ---------------- */
if ($user) {
    mem_page('Your account', function () use ($user) { ?>
      <h1>Hello, <?= adm_h(explode(' ', $user['name'])[0]) ?></h1>
      <p class="sub"><?= adm_h($user['email']) ?></p>
      <div class="auth-box">
        <strong>Your tools</strong>
        <ul class="tool-links">
          <li><a href="/tools/qr-code-generator/">QR Code Generator</a><span>Links, PDFs, contacts, text, SMS, email and phone codes</span></li>
          <li><a href="/tools/utm-link-builder/">UTM Link Builder</a><span>Campaign tags for your links, with a QR code</span></li>
          <li><a href="/tools/meta-tag-previewer/">Meta Tag Previewer</a><span>See your page in Google and social shares</span></li>
          <li><a href="/tools/word-counter/">Word Counter</a><span>Words, characters, reading time and limits</span></li>
          <li><a href="/tools/percentage-calculator/">Percentage Calculator</a><span>Calculations, steps shown</span></li>
          <li><a href="/tools/cagr-calculator/">CAGR Calculator</a><span>Growth over the years</span></li>
          <li><a href="/tools/schema-markup-generator/">Schema Markup Generator</a><span>JSON-LD for your pages</span></li>
          <li><a href="/tools/robots-txt-generator/">Robots.txt Generator and Checker</a><span>Control crawlers</span></li>
          <li><a href="/tools/llms-txt-generator/">llms.txt Generator and Checker</a><span>A summary for AI tools</span></li>
          <li><a href="/tools/case-converter/">Case Converter</a><span>Change text case</span></li>
          <li><a href="/tools/slug-generator/">Slug Generator</a><span>Clean URLs</span></li>
          <li><a href="/tools/marketing-metrics-calculator/">Marketing Metrics Calculator</a><span>CTR, CPC, ROAS and more</span></li>
          <li><a href="/tools/aeo-geo-page-checker/">AEO and GEO Page Checker</a><span>Is a page ready for AI answers</span></li>
          <li><a href="/tools/linkedin-post-formatter/">LinkedIn Post Formatter</a><span>Format posts</span></li>
          <li><a href="/tools/">All free tools</a><span>Every public tool, including new ones</span></li>
        </ul>
        <p>Every public tool is available to your account, now and as more are added. Tools shared with you personally will appear here too.</p>
      </div>
      <form method="post" action="/sub_login/?v=logout">
        <input type="hidden" name="csrf" value="<?= adm_h(mem_csrf()) ?>">
        <div class="actions"><button type="submit" class="btn ghost">Log out</button></div>
      </form>
    <?php });
    exit;
}

/* ---------------- email confirmation link ---------------- */
if ($v === 'verify') {
    $u = mem_token_user((string) ($_GET['t'] ?? ''), 'verify');
    if ($u) { if (($u['status'] ?? 'pending') === 'pending') { $u['status'] = 'active'; } $u['verified'] = date('c'); unset($u['tokens']['verify']); mem_save($u); }
    mem_page('Confirm email', function () use ($u) { ?>
      <h1><?= $u ? 'Email confirmed' : 'Link not valid' ?></h1>
      <p class="sub"><?= $u ? 'Your account is ready.' : 'This link has expired or was already used. You can ask for a new one by registering again with the same email.' ?></p>
      <div class="actions"><a class="btn" href="/sub_login/"><?= $u ? 'Sign in' : 'Back to sign in' ?></a></div>
    <?php });
    exit;
}

/* ---------------- shared helpers for the POST handlers ---------------- */
$captchaOk = static function () use ($dir): bool { return cap_check_post($dir); };
$csrfMsg = 'This page was open too long. Please try again.';
$capMsg = 'The digits did not match, or the code expired. Please try the new code.';

/* ---------------- register ---------------- */
if ($v === 'register') {
    $closed = !mem_opt('members_open', true);
    $done = false;
    if ($post && !$closed) {
        $old['name'] = mem_clean_line((string) ($_POST['name'] ?? ''));
        $old['email'] = mem_clean_line((string) ($_POST['email'] ?? ''));
        $pw = (string) ($_POST['password'] ?? '');
        $emailKey = strtolower($old['email']);
        if (!mem_csrf_ok()) { $err = $csrfMsg; }
        elseif (mem_rl_count('reg-ip|' . $ip, 3600) >= 8) { $err = 'Too many attempts from your network. Please try again later.'; }
        else {
            mem_rl_hit('reg-ip|' . $ip, 3600);
            if (!$captchaOk()) { $err = $capMsg; }
        }
        if ($err === '') {
            $nameLen = function_exists('mb_strlen') ? mb_strlen($old['name'], 'UTF-8') : strlen($old['name']);
            if ($nameLen < 2 || $nameLen > 80) { $err = 'Please enter your name.'; }
            elseif (strlen($old['email']) > 120 || !filter_var($old['email'], FILTER_VALIDATE_EMAIL) || preg_match('/[\r\n,;<>]/', $old['email'])) { $err = 'Please enter a valid email address.'; }
            elseif (($p = mem_pw_problem($pw, $old['email'])) !== '') { $err = $p; }
            elseif (!hash_equals($pw, (string) ($_POST['password2'] ?? "\0"))) { $err = 'The two passwords do not match.'; }
            elseif (($_POST['consent'] ?? '') !== 'yes') { $err = 'Please accept the terms and privacy notice.'; }
        }
        if ($err === '') {
            $existing = mem_by_email($old['email']);
            $verify = (bool) mem_opt('members_verify_email', true);
            $base = mem_base_url();
            $mailOk = true;
            if (!$existing) {
                $u = ['uid' => mem_uid($old['email']), 'name' => $old['name'], 'email' => $emailKey, 'hash' => password_hash($pw, PASSWORD_DEFAULT),
                      'status' => $verify ? 'pending' : 'active', 'created' => date('c'), 'tokens' => []];
                mem_save($u);
                if ($verify) {
                    $tok = mem_make_token($u, 'verify', 86400);
                    $mailOk = mem_mail($u['email'], 'Confirm your email', em_verify($u['name'], "$base/sub_login/?v=verify&t=$tok", $base));
                }
            } elseif (mem_rl_count('reg-em|' . $emailKey, 86400) < 3) {
                mem_rl_hit('reg-em|' . $emailKey, 86400);
                if (($existing['status'] ?? '') === 'pending') {
                    $tok = mem_make_token($existing, 'verify', 86400);
                    $mailOk = mem_mail($existing['email'], 'Confirm your email', em_verify_again("$base/sub_login/?v=verify&t=$tok", $base));
                } else {
                    $mailOk = mem_mail($existing['email'], 'You already have an account', em_already("$base/sub_login/", "$base/sub_login/?v=forgot", $base));
                }
            }
            if (!$mailOk) { $err = 'Your account was created, but the confirmation email could not be sent right now. Please try registering again in a little while.'; }
            else { $done = true; }
        }
    }
    mem_page('Create account', function () use ($err, $old, $done, $dir, $closed) { ?>
      <?php if ($closed): ?>
        <h1>Registration is closed</h1><p class="sub">New accounts are not being accepted right now.</p>
        <div class="actions"><a class="btn" href="/sub_login/">Sign in</a></div>
      <?php elseif ($done): ?>
        <h1>Check your email</h1>
        <p class="sub">If that address can receive mail, a confirmation link is on its way. It works for 24 hours. Check the spam folder if you do not see it.</p>
        <div class="actions"><a class="btn" href="/sub_login/">Back to sign in</a></div>
      <?php else: ?>
        <h1>Create account</h1>
        <p class="sub">For people who use the tools Jyoti shares.</p>
        <?php if ($err): ?><p class="msg err" role="alert"><?= adm_h($err) ?></p><?php endif; ?>
        <form method="post" action="/sub_login/?v=register" autocomplete="on">
          <input type="hidden" name="csrf" value="<?= adm_h(mem_csrf()) ?>">
          <label for="name">Name</label>
          <input id="name" name="name" required maxlength="80" autocomplete="name" value="<?= adm_h($old['name']) ?>">
          <label for="email">Email</label>
          <input id="email" name="email" type="email" required maxlength="120" autocomplete="email" value="<?= adm_h($old['email']) ?>">
          <label for="pw">Password</label>
          <input id="pw" name="password" type="password" required minlength="<?= MEM_MIN_PW ?>" maxlength="128" autocomplete="new-password">
          <p class="hint">At least <?= MEM_MIN_PW ?> characters. A short phrase works well.</p>
          <label for="pw2">Repeat password</label>
          <input id="pw2" name="password2" type="password" required minlength="<?= MEM_MIN_PW ?>" maxlength="128" autocomplete="new-password">
          <?= cap_widget_html($dir) ?>
          <label class="chk"><input type="checkbox" name="consent" value="yes" required> <span>I agree to the <a href="/terms.html" target="_blank" rel="noopener">terms</a> and the <a href="/privacy.html" target="_blank" rel="noopener">privacy notice</a>.</span></label>
          <div class="actions"><button type="submit">Create account</button></div>
        </form>
        <p class="auth-links">Already registered? <a href="/sub_login/">Sign in</a></p>
      <?php endif; ?>
    <?php });
    exit;
}

/* ---------------- forgot password ---------------- */
if ($v === 'forgot') {
    $done = false;
    if ($post) {
        $emailIn = mem_clean_line((string) ($_POST['email'] ?? ''));
        $emailKey = strtolower($emailIn);
        if (!mem_csrf_ok()) { $err = $csrfMsg; }
        elseif (mem_rl_count('fg-ip|' . $ip, 3600) >= 8) { $err = 'Too many attempts from your network. Please try again later.'; }
        else {
            mem_rl_hit('fg-ip|' . $ip, 3600);
            if (!$captchaOk()) { $err = $capMsg; }
            elseif (!filter_var($emailIn, FILTER_VALIDATE_EMAIL) || strlen($emailIn) > 120 || preg_match('/[\r\n,;<>]/', $emailIn)) { $err = 'Please enter a valid email address.'; }
            else {
                // Same answer whether or not the account exists, so this form cannot be used to find who is registered.
                $u = mem_by_email($emailIn);
                if ($u && mem_rl_count('fg-em|' . $emailKey, 3600) < 3) {
                    mem_rl_hit('fg-em|' . $emailKey, 3600);
                    $tok = mem_make_token($u, 'reset', 3600);
                    mem_mail($u['email'], 'Reset your password', em_reset((string) $u['name'], mem_base_url() . "/sub_login/?v=reset&t=$tok", mem_base_url()));
                }
                $done = true;
            }
        }
    }
    mem_page('Forgot password', function () use ($err, $done, $dir) { ?>
      <?php if ($done): ?>
        <h1>Check your email</h1>
        <p class="sub">If an account exists for that address, a link to choose a new password is on its way. It works once and expires in 1 hour.</p>
        <div class="actions"><a class="btn" href="/sub_login/">Back to sign in</a></div>
      <?php else: ?>
        <h1>Forgot password</h1>
        <p class="sub">Enter your email and I'll send a link to choose a new one.</p>
        <?php if ($err): ?><p class="msg err" role="alert"><?= adm_h($err) ?></p><?php endif; ?>
        <form method="post" action="/sub_login/?v=forgot">
          <input type="hidden" name="csrf" value="<?= adm_h(mem_csrf()) ?>">
          <label for="email">Email</label>
          <input id="email" name="email" type="email" required maxlength="120" autocomplete="email" autofocus>
          <?= cap_widget_html($dir) ?>
          <div class="actions"><button type="submit">Send reset link</button></div>
        </form>
        <p class="auth-links"><a href="/sub_login/">Back to sign in</a></p>
      <?php endif; ?>
    <?php });
    exit;
}

/* ---------------- choose a new password (from the emailed link) ---------------- */
if ($v === 'reset') {
    $tok = (string) ($post ? ($_POST['t'] ?? '') : ($_GET['t'] ?? ''));
    $u = mem_token_user($tok, 'reset');
    $done = false;
    if ($u && $post) {
        $pw = (string) ($_POST['password'] ?? '');
        if (!mem_csrf_ok()) { $err = $csrfMsg; }
        elseif (mem_rl_count('rs-ip|' . $ip, 3600) >= 10) { $err = 'Too many attempts. Please try again later.'; }
        elseif (($p = mem_pw_problem($pw, (string) $u['email'])) !== '') { mem_rl_hit('rs-ip|' . $ip, 3600); $err = $p; }
        elseif (!hash_equals($pw, (string) ($_POST['password2'] ?? "\0"))) { mem_rl_hit('rs-ip|' . $ip, 3600); $err = 'The two passwords do not match.'; }
        else {
            $u['hash'] = password_hash($pw, PASSWORD_DEFAULT);
            if (($u['status'] ?? 'pending') === 'pending') { $u['status'] = 'active'; }   // the emailed link proves the address; paused or blocked stays as set
            $u['tokens'] = []; $u['pw_changed'] = date('c');
            mem_save($u);
            $done = true;
        }
    }
    mem_page('New password', function () use ($u, $err, $done, $tok) { ?>
      <?php if ($done): ?>
        <h1>Password updated</h1><p class="sub">You can sign in with your new password now.</p>
        <div class="actions"><a class="btn" href="/sub_login/">Sign in</a></div>
      <?php elseif (!$u): ?>
        <h1>Link not valid</h1><p class="sub">This link has expired or was already used. Ask for a new one.</p>
        <div class="actions"><a class="btn" href="/sub_login/?v=forgot">Forgot password</a></div>
      <?php else: ?>
        <h1>Choose a new password</h1>
        <p class="sub"><?= adm_h((string) $u['email']) ?></p>
        <?php if ($err): ?><p class="msg err" role="alert"><?= adm_h($err) ?></p><?php endif; ?>
        <form method="post" action="/sub_login/?v=reset">
          <input type="hidden" name="csrf" value="<?= adm_h(mem_csrf()) ?>">
          <input type="hidden" name="t" value="<?= adm_h($tok) ?>">
          <label for="pw">New password</label>
          <input id="pw" name="password" type="password" required minlength="<?= MEM_MIN_PW ?>" maxlength="128" autocomplete="new-password" autofocus>
          <p class="hint">At least <?= MEM_MIN_PW ?> characters.</p>
          <label for="pw2">Repeat password</label>
          <input id="pw2" name="password2" type="password" required minlength="<?= MEM_MIN_PW ?>" maxlength="128" autocomplete="new-password">
          <div class="actions"><button type="submit">Save password</button></div>
        </form>
      <?php endif; ?>
    <?php });
    exit;
}

/* ---------------- sign in (default) ---------------- */
$pending = false;
if ($post && isset($_POST['password'])) {
    $emailIn = mem_clean_line((string) ($_POST['email'] ?? ''));
    $emailKey = strtolower($emailIn);
    $old['email'] = $emailIn;
    $lockedIp = mem_rl_count('lg-ip|' . $ip, 900) >= 10;
    $lockedEm = $emailKey !== '' && mem_rl_count('lg-em|' . $emailKey, 900) >= 6;
    if (!mem_csrf_ok()) { $err = $csrfMsg; }
    elseif ($lockedIp || $lockedEm) { $err = 'Too many attempts. Please try again in about 15 minutes.'; }
    elseif (!$captchaOk()) { mem_rl_hit('lg-ip|' . $ip, 900); $err = $capMsg; }
    else {
        $u = $emailIn !== '' ? mem_by_email($emailIn) : null;
        $good = password_verify((string) $_POST['password'], $u['hash'] ?? $dummy) && $u;
        if ($good && ($u['status'] ?? '') === 'active') {
            session_regenerate_id(true);
            $_SESSION['uid'] = $u['uid']; $_SESSION['seen'] = time(); $_SESSION['csrf'] = bin2hex(random_bytes(16));
            $u['last_login'] = date('c'); mem_save($u);
            header('Location: /sub_login/'); exit;
        }
        if ($good && ($u['status'] ?? '') === 'paused') { $err = 'Your account is paused for now. Please contact Jyoti to have it resumed.'; }
        elseif ($good && ($u['status'] ?? '') === 'blocked') { $err = 'This account has been blocked. If you think this is a mistake, please contact Jyoti.'; }
        elseif ($good) { $pending = true; $err = 'Please confirm your email first. Use the link we sent, or register again with the same email for a new one.'; }
        else { mem_rl_hit('lg-ip|' . $ip, 900); if ($emailKey !== '') { mem_rl_hit('lg-em|' . $emailKey, 900); } usleep(300000); $err = 'Email or password is not right.'; }
    }
}
mem_page('Sign in', function () use ($err, $old, $dir) { ?>
  <h1>Sign in</h1>
  <p class="sub">For people who use the tools Jyoti shares.</p>
  <?php if ($err): ?><p class="msg err" role="alert"><?= adm_h($err) ?></p><?php endif; ?>
  <form method="post" action="/sub_login/">
    <input type="hidden" name="csrf" value="<?= adm_h(mem_csrf()) ?>">
    <label for="email">Email</label>
    <input id="email" name="email" type="email" required maxlength="120" autocomplete="username" value="<?= adm_h($old['email']) ?>" autofocus>
    <label for="pw">Password</label>
    <input id="pw" name="password" type="password" required maxlength="128" autocomplete="current-password">
    <?= cap_widget_html($dir) ?>
    <div class="actions"><button type="submit">Sign in</button></div>
  </form>
  <p class="auth-links"><a href="/sub_login/?v=forgot">Forgot password?</a> <span aria-hidden="true">&middot;</span> <a href="/sub_login/?v=register">Create account</a></p>
<?php });
