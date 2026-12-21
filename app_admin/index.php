<?php
declare(strict_types=1);
ini_set('display_errors', '0');
require __DIR__ . '/../inc/admin.php';
require __DIR__ . '/../inc/captcha.php';

$v = (string) ($_GET['v'] ?? 'home');
$notice = ''; $error = '';

/* ---------- login / logout ---------- */
if ($v === 'logout' && $_SERVER['REQUEST_METHOD'] === 'POST' && adm_csrf_ok()) {
    adm_audit('logout', 'success');
    adm_session(); $_SESSION = []; session_destroy();
    header('Location: /app_admin/'); exit;
}

if (!adm_logged_in()) {
    $hash = (string) (adm_cfg()['password_hash'] ?? '');
    $lock = adm_locked();
    if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['password'])) {
        if ($hash === '') { $error = 'Login is not set up yet. See inc/admin-config.php.'; }
        elseif ($lock > 0) { adm_audit('login', 'blocked', 'locked out after too many attempts'); $error = 'Too many attempts. Try again in ' . (int) ceil($lock / 60) . ' minutes.'; }
        elseif (adm_csrf_ok() && !cap_check_post(adm_data_dir())) { adm_fail_note(); adm_audit('login', 'failed', 'picture code wrong or expired'); $error = 'The digits did not match, or the code expired. Please try the new code.'; }
        elseif (adm_csrf_ok() && password_verify((string) $_POST['password'], $hash)) {
            adm_session(); session_regenerate_id(true);
            $_SESSION['ok'] = true; $_SESSION['seen'] = time();
            adm_audit('login', 'success');
            header('Location: /app_admin/' . (isset($_GET['v']) ? '?v=' . rawurlencode($v) : '')); exit;
        } else { adm_fail_note(); adm_audit('login', 'failed', adm_csrf_ok() ? 'wrong password' : 'session or form token invalid'); usleep(400000); $error = 'That did not work.'; }
    }
    adm_page('Sign in', function () use ($error, $lock) { ?>
      <div class="login">
        <h1>Sign in</h1>
        <p class="sub">Private area.</p>
        <?php if ($error): ?><p class="msg err"><?= adm_h($error) ?></p><?php endif; ?>
        <form method="post" autocomplete="off">
          <input type="hidden" name="csrf" value="<?= adm_h(adm_csrf()) ?>">
          <label for="pw">Password</label>
          <input id="pw" name="password" type="password" required autofocus autocomplete="current-password">
          <?= cap_widget_html(adm_data_dir()) ?>
          <div class="actions"><button type="submit">Sign in</button></div>
        </form>
      </div>
    <?php }, false);
    exit;
}

/* ---------- thoughts: save / delete ---------- */
if ($v === 'thoughts' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!adm_csrf_ok()) { $error = 'Session expired. Reload and try again.'; }
    elseif (($_POST['do'] ?? '') === 'delete') {
        $slug = (string) ($_POST['slug'] ?? '');
        if (preg_match('/^[a-z0-9][a-z0-9-]{0,99}$/', $slug) && is_file(adm_posts_dir() . "/$slug.md")) {
            @unlink(adm_posts_dir() . "/$slug.md"); adm_audit('thought_delete', 'success', $slug); $notice = 'Deleted.';
        }
    } elseif (($_POST['do'] ?? '') === 'save') {
        $title = adm_one_line((string) ($_POST['title'] ?? ''));
        $slug = strtolower(trim((string) ($_POST['slug'] ?? '')));
        $slug = trim(preg_replace('/[^a-z0-9]+/', '-', $slug !== '' ? $slug : strtolower($title)) ?? '', '-');
        $date = (string) ($_POST['date'] ?? date('Y-m-d'));
        $tags = adm_one_line((string) ($_POST['tags'] ?? ''));
        $excerpt = adm_one_line((string) ($_POST['excerpt'] ?? ''));
        $body = str_replace("\r\n", "\n", (string) ($_POST['body'] ?? ''));
        $draft = !empty($_POST['draft']) ? 'true' : 'false';
        $image = trim((string) ($_POST['image'] ?? ''));
        if ($image !== '' && (!preg_match('#^/assets/[A-Za-z0-9/_.-]{1,150}$#', $image) || strpos($image, '..') !== false)) { $image = ''; }
        if ($title === '' || $slug === '' || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) || trim($body) === '') {
            $error = 'Title, date and body are required.'; $_GET['edit'] = $slug ?: 'new';
        } else {
            $dir = adm_posts_dir(); if (!is_dir($dir)) { @mkdir($dir, 0755, true); }
            $txt = "---\ntitle: $title\ndate: $date\nexcerpt: $excerpt\ntags: $tags\n" . ($image !== '' ? "image: $image\n" : '') . "draft: $draft\n---\n\n" . rtrim($body) . "\n";
            if (@file_put_contents("$dir/$slug.md", $txt, LOCK_EX) === false) { $error = 'Could not write the file. Check folder permissions.'; }
            else { adm_audit('thought_save', 'success', $slug . ($draft === 'true' ? ' (draft)' : '')); $notice = $draft === 'true' ? 'Saved as a draft.' : 'Saved. It is live on the Thoughts page if the date is today or earlier.'; unset($_GET['edit']); }
        }
    }
}

/* ---------- enquiries: delete ---------- */
if ($v === 'enquiries' && $_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['do'] ?? '') === 'delete') {
    if (!adm_csrf_ok()) { $error = 'Session expired. Reload and try again.'; }
    elseif (adm_message_delete((string) ($_POST['id'] ?? ''))) { adm_audit('enquiry_delete', 'success', (string) ($_POST['id'] ?? '')); $notice = 'Enquiry deleted.'; }
    else { $error = 'That enquiry was not found. It may already be deleted.'; }
}

/* ---------- chats: delete ---------- */
if ($v === 'chats' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!adm_csrf_ok()) { $error = 'Session expired. Reload and try again.'; }
    elseif (($_POST['do'] ?? '') === 'delete') {
        if (adm_chat_delete((string) ($_POST['sid'] ?? ''))) { adm_audit('chat_delete', 'success', (string) ($_POST['sid'] ?? '')); $notice = 'Conversation deleted.'; }
        else { $error = 'That conversation was not found.'; }
    } elseif (($_POST['do'] ?? '') === 'delete_all') {
        $n = adm_chat_purge(); adm_audit('chat_delete_all', 'success', $n . ' conversations'); $notice = $n . ' conversation(s) deleted.';
    }
}

/* ---------- members: block, pause, resume, remove ---------- */
if ($v === 'members' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $uid = (string) ($_POST['uid'] ?? ''); $do = (string) ($_POST['do'] ?? '');
    $map = ['pause' => 'paused', 'block' => 'blocked', 'resume' => 'active'];
    if (!adm_csrf_ok()) { $error = 'Session expired. Reload and try again.'; }
    elseif ($do === 'remove') {
        $em = adm_member_remove($uid);
        if ($em !== '') { adm_audit('member_remove', 'success', $em); $notice = 'Removed ' . $em . '. They can register again if they wish.'; } else { $error = 'That member was not found.'; }
    } elseif (isset($map[$do])) {
        $em = adm_member_set($uid, $map[$do]);
        if ($em !== '') { adm_audit('member_' . $do, 'success', $em); $notice = ['pause' => 'Paused', 'block' => 'Blocked', 'resume' => 'Resumed'][$do] . ': ' . $em . '.'; } else { $error = 'That member was not found.'; }
    }
}

/* ---------- enquiries CSV ---------- */
if ($v === 'enquiries' && isset($_GET['csv'])) {
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="enquiries.csv"');
    $o = fopen('php://output', 'w');
    fputcsv($o, ['received_at', 'source', 'name', 'email', 'phone', 'website', 'organization', 'topic', 'message']);
    foreach (adm_messages() as $r) {
        $cell = static fn($k) => preg_replace('/^([=+\-@])/', "'$1", (string) ($r[$k] ?? ''));
        fputcsv($o, [$cell('received_at'), $cell('source'), $cell('name'), $cell('email'), $cell('phone'), $cell('website'), $cell('organization'), $cell('topic'), $cell('message')]);
    }
    exit;
}

$msgs = adm_messages();

adm_page('Private area', function () use ($v, $msgs, $notice, $error) {
    if ($notice) { echo '<p class="msg ok">' . adm_h($notice) . '</p>'; }
    if ($error)  { echo '<p class="msg err">' . adm_h($error) . '</p>'; }

    if ($v === 'enquiries') { ?>
      <h1>Enquiries</h1>
      <p class="sub"><?= count($msgs) ?> received. Newest first. <a href="/app_admin/?v=enquiries&amp;csv=1">Download CSV</a></p>
      <?php if (!$msgs) echo '<p>Nothing yet.</p>'; foreach ($msgs as $r): ?>
        <details>
          <summary><strong><?= adm_h((string) ($r['name'] ?? '')) ?></strong>
            <span class="tag<?= ($r['source'] ?? '') === 'Chat assistant' ? ' chat' : '' ?>"><?= adm_h((string) ($r['source'] ?? 'Contact form')) ?></span>
            <small><?= adm_h((string) ($r['received_at'] ?? '')) ?></small></summary>
          <dl>
            <dt>Email</dt><dd><a href="mailto:<?= adm_h((string) ($r['email'] ?? '')) ?>"><?= adm_h((string) ($r['email'] ?? '')) ?></a></dd>
            <dt>Phone</dt><dd><?= adm_h((string) (($r['phone'] ?? '') ?: '-')) ?></dd>
            <dt>Website</dt><dd><?= adm_h((string) (($r['website'] ?? '') ?: '-')) ?></dd>
            <dt>Organisation</dt><dd><?= adm_h((string) (($r['organization'] ?? '') ?: '-')) ?></dd>
            <dt>Topic</dt><dd><?= adm_h((string) ($r['topic'] ?? '')) ?></dd>
            <dt>Requirement</dt><dd><?= adm_h((string) ($r['message'] ?? '')) ?></dd>
          </dl>
          <form class="inline" method="post" action="/app_admin/?v=enquiries" data-confirm="Delete this enquiry for good? This cannot be undone.">
            <input type="hidden" name="csrf" value="<?= adm_h(adm_csrf()) ?>"><input type="hidden" name="do" value="delete"><input type="hidden" name="id" value="<?= adm_h((string) ($r['_id'] ?? '')) ?>">
            <p class="actions"><button class="btn danger small" type="submit">Delete this enquiry</button></p>
          </form>
        </details>
      <?php endforeach;
    } elseif ($v === 'thoughts') {
        $edit = $_GET['edit'] ?? null;
        if ($edit !== null) {
            $m = ['title' => '', 'date' => date('Y-m-d'), 'excerpt' => '', 'tags' => '', 'image' => '', 'draft' => 'true']; $body = ''; $slug = '';
            if ($edit !== 'new' && preg_match('/^[a-z0-9][a-z0-9-]{0,99}$/', (string) $edit) && is_file(adm_posts_dir() . "/$edit.md")) {
                [$m, $body] = adm_parse((string) file_get_contents(adm_posts_dir() . "/$edit.md")); $slug = (string) $edit;
            }
            if ($_SERVER['REQUEST_METHOD'] === 'POST') { $m = ['title' => $_POST['title'] ?? '', 'date' => $_POST['date'] ?? '', 'excerpt' => $_POST['excerpt'] ?? '', 'tags' => $_POST['tags'] ?? '', 'image' => $_POST['image'] ?? '', 'draft' => !empty($_POST['draft']) ? 'true' : 'false']; $body = (string) ($_POST['body'] ?? ''); $slug = (string) ($_POST['slug'] ?? ''); }
            ?>
            <h1><?= $slug ? 'Edit thought' : 'New thought' ?></h1>
            <p class="sub">Write in Markdown. Headings with ##, lists with - , bold with **.</p>
            <form method="post" action="/app_admin/?v=thoughts">
              <input type="hidden" name="csrf" value="<?= adm_h(adm_csrf()) ?>"><input type="hidden" name="do" value="save">
              <label for="t">Title</label><input id="t" name="title" value="<?= adm_h((string) ($m['title'] ?? '')) ?>" required maxlength="140">
              <div class="row">
                <div><label for="d">Date (future dates publish themselves)</label><input id="d" type="date" name="date" value="<?= adm_h((string) ($m['date'] ?? '')) ?>" required></div>
                <div><label for="s">Web address ending (optional)</label><input id="s" name="slug" value="<?= adm_h($slug) ?>" maxlength="100" placeholder="auto from title"></div>
              </div>
              <label for="e">Summary (one or two sentences, shown on cards)</label><input id="e" name="excerpt" value="<?= adm_h((string) ($m['excerpt'] ?? '')) ?>" maxlength="240">
              <label for="g">Tags (comma separated)</label><input id="g" name="tags" value="<?= adm_h((string) ($m['tags'] ?? '')) ?>">
              <label for="im">Featured image (optional, a path such as /assets/img/insights/name.png)</label><input id="im" name="image" value="<?= adm_h((string) ($m['image'] ?? '')) ?>" maxlength="160" placeholder="/assets/img/insights/featured.png">
              <label for="b">Body</label><textarea id="b" name="body" required><?= adm_h($body) ?></textarea>
              <label class="chk"><input type="checkbox" name="draft" value="1"<?= strtolower((string) ($m['draft'] ?? 'true')) === 'true' ? ' checked' : '' ?>> Keep as a draft (not public)</label>
              <div class="actions"><button type="submit">Save</button><a class="btn ghost" href="/app_admin/?v=thoughts">Cancel</a></div>
            </form>
        <?php } else { $list = adm_post_list(); ?>
            <h1>Thoughts</h1>
            <p class="sub">Your opinions and notes. Published ones appear on the site at /insights/ and in the Thoughts section on the homepage.</p>
            <p><a class="btn" href="/app_admin/?v=thoughts&amp;edit=new">Write a new thought</a></p>
            <table><tr><th>Title</th><th>Date</th><th>Status</th><th></th></tr>
            <?php foreach ($list as $p): ?>
              <tr><td><?= adm_h($p['title']) ?></td><td><?= adm_h($p['date']) ?></td><td><span class="tag"><?= adm_h($p['state']) ?></span></td>
                <td><a href="/app_admin/?v=thoughts&amp;edit=<?= adm_h($p['slug']) ?>">Edit</a></td></tr>
            <?php endforeach; if (!$list) echo '<tr><td colspan="4">No thoughts yet.</td></tr>'; ?></table>
        <?php }
    } elseif ($v === 'members') {
        $all = adm_member_list(); $f = (string) ($_GET['s'] ?? 'all'); $q = strtolower(trim((string) ($_GET['q'] ?? '')));
        $n = ['active' => 0, 'pending' => 0, 'paused' => 0, 'blocked' => 0]; $new7 = 0;
        foreach ($all as $m) { $n[$m['status']]++; if ((int) strtotime($m['created']) > time() - 604800) { $new7++; } }
        $rows = array_values(array_filter($all, static fn($m) => ($f === 'all' || $m['status'] === $f) && ($q === '' || str_contains(strtolower($m['email'] . ' ' . $m['name']), $q))));
        $fmt = static fn($t) => $t !== '' && ($ts = strtotime($t)) ? adm_when($ts) : '-'; ?>
      <h1>Members</h1>
      <p class="sub">People who created an account at the member sign-in. Paused and blocked members cannot sign in, and anyone signed in at the time loses access on their next click.</p>
      <div class="cards">
        <div class="card"><b><?= count($all) ?></b><span>Members in total</span></div>
        <div class="card"><b><?= $n['active'] ?></b><span>Active</span></div>
        <div class="card"><b><?= $n['pending'] ?></b><span>Waiting to confirm email</span></div>
        <div class="card"><b><?= $n['paused'] ?></b><span>Paused</span></div>
        <div class="card"><b><?= $n['blocked'] ?></b><span>Blocked</span></div>
        <div class="card"><b><?= $new7 ?></b><span>Joined in the last 7 days</span></div>
      </div>
      <h2>All members</h2>
      <p class="pills"><?php foreach (['all' => 'All', 'active' => 'Active', 'pending' => 'Waiting', 'paused' => 'Paused', 'blocked' => 'Blocked'] as $k => $l): ?><a class="<?= $f === $k ? 'on' : '' ?>" href="/app_admin/?v=members&amp;s=<?= $k ?>"><?= $l ?></a><?php endforeach; ?></p>
      <form method="get" action="/app_admin/" class="inline"><input type="hidden" name="v" value="members"><input type="hidden" name="s" value="<?= adm_h($f) ?>">
        <input name="q" value="<?= adm_h($q) ?>" placeholder="Search by name or email" maxlength="80" style="max-width:320px"> <button class="btn ghost small" type="submit">Search</button></form>
      <div class="scroll"><table><tr><th>Member</th><th>Status</th><th>Joined</th><th>Last sign-in</th><th>Actions</th></tr>
      <?php foreach ($rows as $m): $st = $m['status']; ?>
        <tr><td><strong><?= adm_h($m['name'] ?: '(no name)') ?></strong><br><span class="muted"><?= adm_h($m['email']) ?></span></td>
          <td><span class="tag <?= $st === 'active' ? 'ok' : ($st === 'blocked' ? 'bad' : 'warn') ?>"><?= adm_h($st === 'pending' ? 'waiting' : $st) ?></span></td>
          <td><?= adm_h($fmt($m['created'])) ?></td><td><?= adm_h($fmt($m['last_login'])) ?></td>
          <td><div class="acts">
            <?php foreach ([['resume', $st === 'active' ? '' : ($st === 'pending' ? 'Activate' : 'Resume'), ''], ['pause', in_array($st, ['active', 'pending'], true) ? 'Pause' : '', ''], ['block', $st === 'blocked' ? '' : 'Block', ''], ['remove', 'Remove', 'danger']] as [$act, $label, $cls]): if ($label === '') { continue; } ?>
              <form class="inline" method="post" action="/app_admin/?v=members&amp;s=<?= adm_h($f) ?>"<?= $act === 'remove' ? ' data-confirm="Remove this member for good? Their account is deleted and they would have to register again."' : ($act === 'block' ? ' data-confirm="Block this member? They will not be able to sign in."' : '') ?>>
                <input type="hidden" name="csrf" value="<?= adm_h(adm_csrf()) ?>"><input type="hidden" name="uid" value="<?= adm_h($m['uid']) ?>"><input type="hidden" name="do" value="<?= $act ?>">
                <button class="btn small <?= $cls ?: 'ghost' ?>" type="submit"><?= adm_h($label) ?></button></form>
            <?php endforeach; ?></div></td></tr>
      <?php endforeach; if (!$rows) echo '<tr><td colspan="5">No members match.</td></tr>'; ?></table></div>
    <?php } elseif ($v === 'chats') {
        $chats = adm_chat_list(); ?>
      <h1>Chat history</h1>
      <p class="sub">Questions people typed to the site assistant, newest first. Email addresses and long numbers are masked automatically. Details left through the chat's message flow are not stored here: they arrive as enquiries. Kept 90 days, then removed automatically.</p>
      <?php if (!$chats) { echo '<p>No conversations yet.</p>'; } else { ?>
      <form class="inline" method="post" action="/app_admin/?v=chats" data-confirm="Delete ALL chat conversations? This cannot be undone.">
        <input type="hidden" name="csrf" value="<?= adm_h(adm_csrf()) ?>"><input type="hidden" name="do" value="delete_all">
        <p><button class="btn danger small" type="submit">Delete all conversations</button> <span class="muted"><?= count($chats) ?> shown</span></p>
      </form>
      <?php } foreach ($chats as $c): $m = (array) ($c['msgs'] ?? []); $first = (string) (($m[0]['q'] ?? '') ?: '(no text)'); $blocked = false; foreach ($m as $x) { if (($x['a'] ?? '') === 'blocked') { $blocked = true; } } ?>
        <details>
          <summary><strong><?= adm_h(mb_strimwidth($first, 0, 70, '...')) ?></strong>
            <?php if ($blocked): ?><span class="tag warn">asked about private areas</span><?php endif; ?>
            <span class="tag"><?= count($m) ?> message<?= count($m) === 1 ? '' : 's' ?></span>
            <small><?= adm_h(adm_when((int) ($c['started'] ?? 0))) ?></small></summary>
          <?php foreach ($m as $x): ?>
            <dl class="turn">
              <dt>Visitor</dt><dd><?= adm_h((string) ($x['q'] ?? '')) ?></dd>
              <dt>Assistant</dt><dd><span class="tag"><?= adm_h((string) ($x['a'] ?? '')) ?></span> <?= adm_h((string) ($x['r'] ?? '')) ?></dd>
            </dl>
          <?php endforeach; ?>
          <p class="muted">Session <span class="mono"><?= adm_h(substr((string) $c['sid'], 0, 8)) ?></span> | last message <?= adm_h(adm_when((int) ($c['updated'] ?? 0))) ?></p>
          <form class="inline" method="post" action="/app_admin/?v=chats" data-confirm="Delete this conversation for good?">
            <input type="hidden" name="csrf" value="<?= adm_h(adm_csrf()) ?>"><input type="hidden" name="do" value="delete"><input type="hidden" name="sid" value="<?= adm_h((string) $c['sid']) ?>">
            <button class="btn danger small" type="submit">Delete this conversation</button>
          </form>
        </details>
      <?php endforeach;
    } elseif ($v === 'audit') {
        $all = adm_audit_rows(); $f = (string) ($_GET['s'] ?? 'all');
        $rows = array_values(array_filter($all, static function ($r) use ($f) {
            if ($f === 'signins') { return in_array($r['event'] ?? '', ['login', 'logout'], true); }
            if ($f === 'failed') { return in_array($r['status'] ?? '', ['failed', 'blocked'], true); }
            if ($f === 'actions') { return !in_array($r['event'] ?? '', ['login', 'logout'], true); }
            return true;
        }));
        $ok = 0; $bad = 0; $ips = [];
        foreach ($all as $r) { if (($r['event'] ?? '') === 'login') { if (($r['status'] ?? '') === 'success') { $ok++; $ips[$r['ip'] ?? ''] = 1; } else { $bad++; } } } ?>
      <h1>Audit log</h1>
      <p class="sub">Every sign-in attempt and every change made here, with the address it came from. Kept for 30 days, then removed automatically. Times are in IST.</p>
      <div class="cards">
        <div class="card"><b><?= $ok ?></b><span>Successful sign-ins (30 days)</span></div>
        <div class="card"><b><?= $bad ?></b><span>Failed or blocked attempts</span></div>
        <div class="card"><b><?= count($ips) ?></b><span>Addresses that signed in</span></div>
      </div>
      <h2>Entries</h2>
      <p class="pills"><?php foreach (['all' => 'All', 'signins' => 'Sign-ins', 'failed' => 'Failed or blocked', 'actions' => 'Changes'] as $k => $l): ?><a class="<?= $f === $k ? 'on' : '' ?>" href="/app_admin/?v=audit&amp;s=<?= $k ?>"><?= $l ?></a><?php endforeach; ?></p>
      <div class="scroll"><table><tr><th>When</th><th>What</th><th>Page</th><th>Result</th><th>Address</th><th>Forwarded</th><th>Browser</th></tr>
      <?php foreach (array_slice($rows, 0, 500) as $r): $st = (string) ($r['status'] ?? ''); ?>
        <tr><td><?= adm_h(adm_when((int) ($r['t'] ?? 0))) ?></td>
          <td><?= adm_h(str_replace('_', ' ', (string) ($r['event'] ?? ''))) ?><?php if (!empty($r['detail'])): ?><br><small class="muted"><?= adm_h((string) $r['detail']) ?></small><?php endif; ?></td>
          <td class="mono"><?= adm_h((string) (($r['page'] ?? '') ?: '-')) ?></td>
          <td><span class="tag <?= $st === 'success' ? 'ok' : ($st === 'failed' ? 'bad' : 'warn') ?>"><?= adm_h($st) ?></span></td>
          <td class="mono"><?= adm_h((string) ($r['ip'] ?? '')) ?></td><td class="mono"><?= adm_h((string) (($r['fwd'] ?? '') ?: '-')) ?></td>
          <td class="ua"><?= adm_h((string) ($r['ua'] ?? '')) ?></td></tr>
      <?php endforeach; if (!$rows) echo '<tr><td colspan="7">Nothing recorded yet.</td></tr>'; ?></table></div>
      <p class="muted">If "Address" shows the same number for everyone, your host's network sits in front of the site; the "Forwarded" column then holds the visitor's real address when the host passes it on.</p>
    <?php } elseif ($v === 'tools') { ?>
      <h1>Tools</h1>
      <p class="sub">Everything you have built, in one place. The first group is live and public; the rest is on the way.</p>
      <h2>Live and public</h2>
      <div class="cards tools">
        <?php foreach ([
            ['QR Code Generator', '/tools/qr-code-generator/', 'URL, PDF, contact, text, SMS, email and phone codes. PNG, JPG, SVG.'],
            ['UTM Link Builder', '/tools/utm-link-builder/', 'Campaign tags, tidy values, copy link and QR code.'],
            ['Meta Tag Previewer', '/tools/meta-tag-previewer/', 'Google and social previews, pixel-width check, HTML tags.'],
            ['Word Counter', '/tools/word-counter/', 'Words, characters, reading time, keywords, platform limits.'],
            ['Percentage Calculator', '/tools/percentage-calculator/', 'Percent of, change, difference, original number, with steps.'],
            ['CAGR Calculator', '/tools/cagr-calculator/', 'CAGR, future value and period growth.'],
            ['Schema Markup Generator', '/tools/schema-markup-generator/', 'JSON-LD for 7 types with field checks.'],
            ['Robots.txt Generator and Checker', '/tools/robots-txt-generator/', 'robots.txt builder, AI crawler rules and page checker.'],
            ['llms.txt Generator and Checker', '/tools/llms-txt-generator/', 'llms.txt builder and format checker.'],
            ['Case Converter', '/tools/case-converter/', 'Sentence, title, upper, lower and code cases with undo.'],
            ['Slug Generator', '/tools/slug-generator/', 'Clean URL slugs, bulk, filler-word removal.'],
            ['Marketing Metrics Calculator', '/tools/marketing-metrics-calculator/', 'CTR, CPC, CPM, CPL, CPA, CVR, ROAS, ROI, CAC, break-even ROAS.'],
            ['AEO and GEO Page Checker', '/tools/aeo-geo-page-checker/', 'Paste-HTML check for indexing, snippets, structure and trust signals.'],
            ['LinkedIn Post Formatter', '/tools/linkedin-post-formatter/', 'Unicode bold and italic, lists, see-more preview, limits.'],
            ['Free tools page', '/tools/', 'The public page that lists all of them.'],
            ['Member sign-in', '/sub_login/', 'Register, sign in and password reset for customers and friends.'],
        ] as [$n, $u, $d]): ?>
          <div class="card tl"><b><?= adm_h($n) ?></b><p><?= adm_h($d) ?></p><p><a class="btn small" href="<?= adm_h($u) ?>" target="_blank" rel="noopener">Open</a> <span class="tag ok">Live</span></p></div>
        <?php endforeach; ?>
      </div>
      <h2>Planned</h2>
      <div class="cards tools">
        <?php foreach (['Social post scheduler', 'Customer billing', 'Client area'] as $t): ?>
          <div class="card tool"><span><?= adm_h($t) ?></span><span class="tag">Planned</span></div>
        <?php endforeach; ?>
      </div>
    <?php } else {
        $week = 0; $chat = 0;
        foreach ($msgs as $r) { if (strtotime((string) ($r['received_at'] ?? '')) > time() - 604800) { $week++; } if (($r['source'] ?? '') === 'Chat assistant') { $chat++; } }
        $posts = adm_post_list(); $pub = count(array_filter($posts, static fn($p) => $p['state'] === 'Published'));
        $nChats = count(glob(adm_chat_dir() . '/*.json') ?: []); $nMem = count(glob(adm_members_dir() . '/*.json') ?: []); $aud = adm_audit_rows(); $failed = 0; $last = [];
        foreach ($aud as $r) { if (($r['event'] ?? '') === 'login') { if (($r['status'] ?? '') === 'success') { if (count($last) < 3) { $last[] = $r; } } else { $failed++; } } } ?>
      <h1>Overview</h1><p class="sub">Welcome back.</p>
      <div class="cards">
        <div class="card"><b><?= count($msgs) ?></b><span>Enquiries in total</span></div>
        <div class="card"><b><?= $week ?></b><span>In the last 7 days</span></div>
        <div class="card"><b><?= $chat ?></b><span>From the chat assistant</span></div>
        <div class="card"><b><?= $pub ?></b><span>Published thoughts</span></div>
        <div class="card"><b><?= $nMem ?></b><span><a href="/app_admin/?v=members">Members</a> with an account</span></div>
        <div class="card"><b><?= $nChats ?></b><span>Chat conversations</span></div>
        <div class="card"><b><?= $failed ?></b><span>Failed sign-ins, last 30 days</span></div>
      </div>
      <h2>Recent sign-ins</h2>
      <table><tr><th>When</th><th>Address</th><th>Browser</th></tr>
      <?php foreach ($last as $r): ?><tr><td><?= adm_h(adm_when((int) $r['t'])) ?></td><td class="mono"><?= adm_h((string) $r['ip']) ?></td><td class="ua"><?= adm_h((string) $r['ua']) ?></td></tr><?php endforeach; if (!$last) echo '<tr><td colspan="3">Nothing recorded yet.</td></tr>'; ?></table>
      <p><a href="/app_admin/?v=audit">Open the full audit log</a></p>
      <h2>Latest enquiries</h2>
      <table><tr><th>When</th><th>Name</th><th>Source</th><th>Email</th></tr>
      <?php foreach (array_slice($msgs, 0, 5) as $r): ?>
        <tr><td><?= adm_h((string) ($r['received_at'] ?? '')) ?></td><td><?= adm_h((string) ($r['name'] ?? '')) ?></td><td><?= adm_h((string) ($r['source'] ?? 'Contact form')) ?></td><td><?= adm_h((string) ($r['email'] ?? '')) ?></td></tr>
      <?php endforeach; if (!$msgs) echo '<tr><td colspan="4">Nothing yet.</td></tr>'; ?></table>
      <p class="actions"><a class="btn" href="/app_admin/?v=enquiries">All enquiries</a><a class="btn ghost" href="/app_admin/?v=thoughts&amp;edit=new">Write a thought</a></p>
    <?php }
});
