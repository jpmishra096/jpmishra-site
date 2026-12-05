<?php
declare(strict_types=1);
ini_set('display_errors', '0');
require __DIR__ . '/../inc/admin.php';
require __DIR__ . '/../inc/captcha.php';

$v = (string) ($_GET['v'] ?? 'home');
$notice = ''; $error = '';

/* ---------- login / logout ---------- */
if ($v === 'logout' && $_SERVER['REQUEST_METHOD'] === 'POST' && adm_csrf_ok()) {
    adm_session(); $_SESSION = []; session_destroy();
    header('Location: /app_admin/'); exit;
}

if (!adm_logged_in()) {
    $hash = (string) (adm_cfg()['password_hash'] ?? '');
    $lock = adm_locked();
    if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['password'])) {
        if ($hash === '') { $error = 'Login is not set up yet. See inc/admin-config.php.'; }
        elseif ($lock > 0) { $error = 'Too many attempts. Try again in ' . (int) ceil($lock / 60) . ' minutes.'; }
        elseif (adm_csrf_ok() && !cap_check_post(adm_data_dir())) { adm_fail_note(); $error = 'The digits did not match, or the code expired. Please try the new code.'; }
        elseif (adm_csrf_ok() && password_verify((string) $_POST['password'], $hash)) {
            adm_session(); session_regenerate_id(true);
            $_SESSION['ok'] = true; $_SESSION['seen'] = time();
            header('Location: /app_admin/' . (isset($_GET['v']) ? '?v=' . rawurlencode($v) : '')); exit;
        } else { adm_fail_note(); usleep(400000); $error = 'That did not work.'; }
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
            @unlink(adm_posts_dir() . "/$slug.md"); $notice = 'Deleted.';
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
        if ($title === '' || $slug === '' || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) || trim($body) === '') {
            $error = 'Title, date and body are required.'; $_GET['edit'] = $slug ?: 'new';
        } else {
            $dir = adm_posts_dir(); if (!is_dir($dir)) { @mkdir($dir, 0755, true); }
            $txt = "---\ntitle: $title\ndate: $date\nexcerpt: $excerpt\ntags: $tags\ndraft: $draft\n---\n\n" . rtrim($body) . "\n";
            if (@file_put_contents("$dir/$slug.md", $txt, LOCK_EX) === false) { $error = 'Could not write the file. Check folder permissions.'; }
            else { $notice = $draft === 'true' ? 'Saved as a draft.' : 'Saved. It is live on the Thoughts page if the date is today or earlier.'; unset($_GET['edit']); }
        }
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
        </details>
      <?php endforeach;
    } elseif ($v === 'thoughts') {
        $edit = $_GET['edit'] ?? null;
        if ($edit !== null) {
            $m = ['title' => '', 'date' => date('Y-m-d'), 'excerpt' => '', 'tags' => '', 'draft' => 'true']; $body = ''; $slug = '';
            if ($edit !== 'new' && preg_match('/^[a-z0-9][a-z0-9-]{0,99}$/', (string) $edit) && is_file(adm_posts_dir() . "/$edit.md")) {
                [$m, $body] = adm_parse((string) file_get_contents(adm_posts_dir() . "/$edit.md")); $slug = (string) $edit;
            }
            if ($_SERVER['REQUEST_METHOD'] === 'POST') { $m = ['title' => $_POST['title'] ?? '', 'date' => $_POST['date'] ?? '', 'excerpt' => $_POST['excerpt'] ?? '', 'tags' => $_POST['tags'] ?? '', 'draft' => !empty($_POST['draft']) ? 'true' : 'false']; $body = (string) ($_POST['body'] ?? ''); $slug = (string) ($_POST['slug'] ?? ''); }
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
    } elseif ($v === 'tools') { ?>
      <h1>Tools</h1>
      <p class="sub">Reserved space for the private tools. Nothing here is linked from the public site.</p>
      <div class="cards">
        <?php foreach (['QR code generator', 'Name card (vCard) QR generator', 'Social post scheduler', 'Customer billing', 'Client logins'] as $t): ?>
          <div class="card tool"><span><?= adm_h($t) ?></span><span class="tag">Planned</span></div>
        <?php endforeach; ?>
      </div>
    <?php } else {
        $week = 0; $chat = 0;
        foreach ($msgs as $r) { if (strtotime((string) ($r['received_at'] ?? '')) > time() - 604800) { $week++; } if (($r['source'] ?? '') === 'Chat assistant') { $chat++; } }
        $posts = adm_post_list(); $pub = count(array_filter($posts, static fn($p) => $p['state'] === 'Published')); ?>
      <h1>Overview</h1><p class="sub">Welcome back.</p>
      <div class="cards">
        <div class="card"><b><?= count($msgs) ?></b><span>Enquiries in total</span></div>
        <div class="card"><b><?= $week ?></b><span>In the last 7 days</span></div>
        <div class="card"><b><?= $chat ?></b><span>From the chat assistant</span></div>
        <div class="card"><b><?= $pub ?></b><span>Published thoughts</span></div>
      </div>
      <h2>Latest enquiries</h2>
      <table><tr><th>When</th><th>Name</th><th>Source</th><th>Email</th></tr>
      <?php foreach (array_slice($msgs, 0, 5) as $r): ?>
        <tr><td><?= adm_h((string) ($r['received_at'] ?? '')) ?></td><td><?= adm_h((string) ($r['name'] ?? '')) ?></td><td><?= adm_h((string) ($r['source'] ?? 'Contact form')) ?></td><td><?= adm_h((string) ($r['email'] ?? '')) ?></td></tr>
      <?php endforeach; if (!$msgs) echo '<tr><td colspan="4">Nothing yet.</td></tr>'; ?></table>
      <p class="actions"><a class="btn" href="/app_admin/?v=enquiries">All enquiries</a><a class="btn ghost" href="/app_admin/?v=thoughts&amp;edit=new">Write a thought</a></p>
    <?php }
});
