<?php
declare(strict_types=1);

/** Shared page chrome for PHP-rendered pages. Mirrors the markup of index.html. */

const ASSET_V = '10';

function render_head(array $m): void
{
    $c = cfg();
    $title = $m['title'];
    $desc = $m['description'] ?? '';
    $canonical = abs_url($m['path']);
    $image = abs_url($m['image'] ?? $c['default_og']);
    $type = $m['og_type'] ?? 'website';
    ?>
<!doctype html>
<html lang="en" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= e($title) ?></title>
<meta name="description" content="<?= e($desc) ?>">
<link rel="canonical" href="<?= e($canonical) ?>">
<?php if (!empty($m['noindex'])): ?><meta name="robots" content="noindex, follow">
<?php else: ?><meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<?php endif; ?>
<meta name="author" content="<?= e($c['author']) ?>">
<meta name="theme-color" content="#071b15">
<meta name="color-scheme" content="dark light">
<meta property="og:type" content="<?= e($type) ?>">
<meta property="og:site_name" content="<?= e($c['site_name']) ?>">
<meta property="og:title" content="<?= e($title) ?>">
<meta property="og:description" content="<?= e($desc) ?>">
<meta property="og:url" content="<?= e($canonical) ?>">
<meta property="og:image" content="<?= e($image) ?>">
<meta property="og:locale" content="en_IN">
<?php if (!empty($m['published'])): ?><meta property="article:published_time" content="<?= e($m['published']) ?>">
<meta property="article:author" content="<?= e(abs_url('/')) ?>">
<?php endif; ?>
<?php if (!empty($m['modified'])): ?><meta property="article:modified_time" content="<?= e($m['modified']) ?>">
<?php endif; ?>
<?php foreach (($m['tags'] ?? []) as $tg): ?><meta property="article:tag" content="<?= e($tg) ?>">
<?php endforeach; ?>
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="<?= e($title) ?>">
<meta name="twitter:description" content="<?= e($desc) ?>">
<meta name="twitter:image" content="<?= e($image) ?>">
<link rel="me" href="https://linkedin.com/in/jpmishra096">
<link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
<link rel="alternate" type="application/rss+xml" title="Thoughts | <?= e($c['site_name']) ?>" href="/insights/feed.xml">
<link rel="stylesheet" href="/assets/css/styles.css?v=<?= ASSET_V ?>">
<script src="/assets/js/boot.js?v=<?= ASSET_V ?>"></script>
<?php if (!empty($m['jsonld'])): ?><script type="application/ld+json"><?= json_encode($m['jsonld'], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG) ?></script>
<?php endif; ?>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<div class="progress" aria-hidden="true"></div>
<?php
}

function render_header(string $active = ''): void
{
    ?>
<span id="top"></span>
<div class="dock" role="toolbar" aria-label="Site controls">
  <button class="dock-btn" id="theme-toggle" type="button" aria-label="Switch colour theme" title="Theme"><svg class="i-sun" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg><svg class="i-moon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg></button>
  <div class="dock-menu">
    <button class="dock-btn" id="menu-toggle" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="nav" title="Menu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path class="hb-a" d="M4 7h16"/><path class="hb-b" d="M4 12h16"/><path class="hb-c" d="M4 17h16"/></svg></button>
    <nav class="menu-pop" id="nav" aria-label="Primary">
      <a href="/#proof">Results</a>
      <a href="/#expertise">Expertise</a>
      <a href="/#journey">Journey</a>
      <a href="/insights/">Thoughts</a>
      <a href="/tools/">Free tools</a>
      <a href="/#about">About</a>
      <a class="menu-cta" href="/#contact">Get in touch</a>
    </nav>
  </div>
  <a class="dock-btn" id="home-btn" href="/" aria-label="Back to the top" title="Home"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/></svg></a>
  <a class="dock-btn dock-tools" href="/tools/" aria-label="Free tools" title="Free tools"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></a>
</div>
<main id="main">
<?php
}

function render_footer(): void
{
    ?>
</main>
<footer class="site-footer">
  <div class="wrap foot">
    <p>&copy; <span data-year><?= date('Y') ?></span> Jyoti Prakash Mishra</p>
    <nav aria-label="Footer">
      <a href="https://linkedin.com/in/jpmishra096" target="_blank" rel="noopener me">LinkedIn</a>
      <a href="/insights/">Thoughts</a>
      <a href="/tools/">Free tools</a>
      <a href="/privacy.html">Privacy</a>
      <a href="/terms.html">Terms</a>
      <a href="#top">Back to top &uarr;</a>
    </nav>
  </div>
</footer>
<script src="/assets/js/config.js?v=<?= ASSET_V ?>"></script>
<script src="/assets/js/main.js?v=<?= ASSET_V ?>" defer></script>
</body>
</html>
<?php
}

function render_card(array $p): void
{
    ?>
<a class="glass hover post-card reveal" href="<?= e(post_url($p)) ?>">
  <span class="meta"><?= e($p['date_label']) ?> &middot; <?= e($p['reading_time']) ?></span>
  <h3><?= e($p['title']) ?></h3>
  <?php if ($p['excerpt'] !== ''): ?><p><?= e($p['excerpt']) ?></p><?php endif; ?>
  <span class="more">Read the note &rarr;</span>
</a>
<?php
}

function not_found_page(): void
{
    http_response_code(404);
    header('Cache-Control: no-store');
    render_head(['title' => 'Not found | Jyoti Prakash Mishra', 'path' => '/insights/', 'noindex' => true]);
    render_header('insights');
    ?>
<section class="notfound">
  <p class="big" aria-hidden="true">404</p>
  <h1>That note doesn't exist.</h1>
  <p><a class="btn" href="/insights/">Back to Thoughts</a></p>
</section>
<?php
    render_footer();
    exit;
}
