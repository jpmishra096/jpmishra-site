<?php
declare(strict_types=1);
ini_set('display_errors', '0');

/**
 * Insights front controller. URLs (see .htaccess):
 *   /insights/              list            /insights/tag/seo   list filtered by tag
 *   /insights/my-post       one post        /insights/feed.xml  RSS
 *   /insights/latest.json   feed used by the homepage strip
 */

require __DIR__ . '/../inc/posts.php';
require __DIR__ . '/../inc/layout.php';

header('X-Content-Type-Options: nosniff');
$c = cfg();
$route = (string) ($_GET['r'] ?? 'list');
$posts = all_posts();
$mtime = latest_mtime();

// ------------------------------------------------------------ JSON for homepage
if ($route === 'latest.json') {
    cache_headers($mtime, 'json');
    header('Content-Type: application/json; charset=utf-8');
    $out = [];
    foreach (array_slice($posts, 0, 6) as $p) {
        $out[] = [
            'title' => $p['title'], 'url' => post_url($p), 'date' => $p['date_iso'],
            'date_label' => $p['date_label'], 'reading_time' => $p['reading_time'], 'excerpt' => $p['excerpt'],
        ];
    }
    echo json_encode(['posts' => $out], JSON_UNESCAPED_UNICODE);
    exit;
}

// -------------------------------------------------------------------- RSS feed
if ($route === 'feed.xml') {
    cache_headers($mtime, 'rss', 900);
    header('Content-Type: application/rss+xml; charset=utf-8');
    $x = static fn(string $s): string => htmlspecialchars($s, ENT_XML1 | ENT_QUOTES, 'UTF-8');
    echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
    echo '<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:atom="http://www.w3.org/2005/Atom"><channel>';
    echo '<title>' . $x('Thoughts | ' . $c['site_name']) . '</title>';
    echo '<link>' . $x(abs_url('/insights/')) . '</link>';
    echo '<atom:link href="' . $x(abs_url('/insights/feed.xml')) . '" rel="self" type="application/rss+xml"/>';
    echo '<description>' . $x('Opinions and notes from the work.') . '</description>';
    echo '<language>en</language>';
    foreach (array_slice($posts, 0, 20) as $p) {
        $html = str_replace(']]>', ']]&gt;', render_markdown($p['body']));
        echo '<item><title>' . $x($p['title']) . '</title><link>' . $x(abs_url(post_url($p))) . '</link>';
        echo '<guid isPermaLink="true">' . $x(abs_url(post_url($p))) . '</guid>';
        echo '<pubDate>' . gmdate('r', $p['ts']) . '</pubDate>';
        echo '<description>' . $x($p['excerpt']) . '</description>';
        echo '<content:encoded><![CDATA[' . $html . ']]></content:encoded></item>';
    }
    echo '</channel></rss>';
    exit;
}

// ------------------------------------------------------------------ single post
if ($route === 'post') {
    $slug = (string) ($_GET['slug'] ?? '');
    $p = preg_match('/^[a-z0-9-]{1,100}$/', $slug) ? find_post($slug) : null;
    if (!$p) {
        not_found_page();
    }
    cache_headers($p['mtime'], 'post-' . $slug . '-' . ASSET_V);
    [$newer, $older] = neighbours($slug);
    $desc = $p['excerpt'] !== '' ? $p['excerpt'] : mb_substr(trim(strip_tags(render_markdown($p['body']))), 0, 155);
    render_head([
        'title' => $p['title'] . ' | ' . $c['site_name'],
        'description' => $desc,
        'path' => post_url($p),
        'og_type' => 'article',
        'published' => $p['date_iso'],
        'image' => $p['image'] ?: null,
        'modified' => date('c', $p['mtime']),
        'tags' => array_values($p['tags']),
        'jsonld' => [
            '@context' => 'https://schema.org',
            '@graph' => [
                [
                    '@type' => 'BlogPosting', '@id' => abs_url(post_url($p)) . '#post',
                    'headline' => $p['title'], 'description' => $desc, 'inLanguage' => 'en-IN',
                    'datePublished' => $p['date_iso'], 'dateModified' => date('Y-m-d', $p['mtime']),
                    'author' => ['@id' => abs_url('/') . '#person'],
                    'publisher' => ['@id' => abs_url('/') . '#person'],
                    'mainEntityOfPage' => abs_url(post_url($p)),
                    'isPartOf' => ['@type' => 'Blog', '@id' => abs_url('/insights/') . '#blog', 'name' => 'Thoughts | ' . $c['site_name'], 'url' => abs_url('/insights/')],
                    'image' => abs_url($p['image'] ?: $c['default_og']),
                    'keywords' => implode(', ', array_values($p['tags'])),
                    'wordCount' => str_word_count(strip_tags($p['body'])),
                ],
                [
                    '@type' => 'BreadcrumbList',
                    'itemListElement' => [
                        ['@type' => 'ListItem', 'position' => 1, 'name' => 'Home', 'item' => abs_url('/')],
                        ['@type' => 'ListItem', 'position' => 2, 'name' => 'Thoughts', 'item' => abs_url('/insights/')],
                        ['@type' => 'ListItem', 'position' => 3, 'name' => $p['title'], 'item' => abs_url(post_url($p))],
                    ],
                ],
            ],
        ],
    ]);
    render_header('insights');
    ?>
<article class="wrap article">
  <p class="label"><a class="plain" href="/insights/">Thoughts</a></p>
  <h1><?= e($p['title']) ?></h1>
  <div class="byline">
    <time datetime="<?= e($p['date_iso']) ?>"><?= e($p['date_label']) ?></time>
    <span><?= e($p['reading_time']) ?></span>
  </div>
  <?php if ($p['excerpt'] !== ''): ?><p class="dek"><?= e($p['excerpt']) ?></p><?php endif; ?>
  <div class="md"><?= render_markdown($p['body']) ?></div>
  <?php if ($p['tags']): ?>
  <div class="tags"><?php foreach ($p['tags'] as $slug2 => $label): ?><a href="/insights/tag/<?= e($slug2) ?>">#<?= e($label) ?></a><?php endforeach; ?></div>
  <?php endif; ?>
  <nav class="pager" aria-label="More notes">
    <?php if ($newer): ?><a href="<?= e(post_url($newer)) ?>"><small>Newer</small><span><?= e($newer['title']) ?></span></a><?php else: ?><span></span><?php endif; ?>
    <?php if ($older): ?><a href="<?= e(post_url($older)) ?>"><small>Older</small><span><?= e($older['title']) ?></span></a><?php endif; ?>
  </nav>
  <p class="cta-end"><a class="btn btn-ghost" href="/#contact">Want to talk it through? Get in touch &rarr;</a></p>
</article>
<?php
    render_footer();
    exit;
}

// --------------------------------------------------------------------- listing
$tag = '';
$list = $posts;
if ($route === 'tag') {
    $tag = (string) ($_GET['tag'] ?? '');
    $list = array_filter($posts, static fn($p) => isset($p['tags'][$tag]));
    if (!$list) {
        not_found_page();
    }
}
$allTags = [];
foreach ($posts as $p) {
    foreach ($p['tags'] as $s => $l) {
        $allTags[$s] = $l;
    }
}
ksort($allTags);

cache_headers($mtime, 'list-' . $tag . '-' . ASSET_V, 120);
$heading = $tag !== '' ? '#' . ($allTags[$tag] ?? $tag) : 'Thoughts';
render_head([
    'title' => ($tag !== '' ? $heading . ' | ' : '') . 'Thoughts | ' . $c['site_name'],
    'description' => 'Notes on growth, SEO, AI and marketing automation, from Jyoti Prakash Mishra.',
    'path' => $tag !== '' ? '/insights/tag/' . $tag : '/insights/',
    'noindex' => !$posts || ($tag !== '' && count($list) < 3),
    'jsonld' => ['@context' => 'https://schema.org', '@type' => 'Blog', '@id' => abs_url('/insights/') . '#blog', 'name' => 'Thoughts | ' . $c['site_name'], 'url' => abs_url('/insights/'), 'inLanguage' => 'en-IN', 'author' => ['@id' => abs_url('/') . '#person'], 'blogPost' => array_map(static fn($q) => ['@type' => 'BlogPosting', 'headline' => $q['title'], 'url' => abs_url(post_url($q)), 'datePublished' => $q['date_iso']], array_slice(array_values($list), 0, 10))],
]);
render_header('insights');
?>
<section class="wrap list-head">
  <p class="label"><?= $tag !== '' ? '<a class="plain" href="/insights/">All insights</a>' : 'Notes' ?></p>
  <h1><?= e($heading) ?></h1>
  <?php if ($tag === ''): ?><p class="sub">Opinions and notes from the work.</p><?php endif; ?>
  <?php if ($allTags): ?>
  <div class="tags"><?php foreach ($allTags as $s => $l): ?><a href="/insights/tag/<?= e($s) ?>">#<?= e($l) ?></a><?php endforeach; ?></div>
  <?php endif; ?>
</section>
<section class="wrap insights-list">
  <?php if ($list): ?>
    <div class="posts" data-stagger><?php foreach ($list as $p) { render_card($p); } ?></div>
  <?php else: ?>
    <div class="glass empty"><p>The first notes are on their way.</p></div>
  <?php endif; ?>
</section>
<?php
render_footer();
