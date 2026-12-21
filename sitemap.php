<?php
declare(strict_types=1);
ini_set('display_errors', '0');

/** Served as /sitemap.xml (see .htaccess). Always current: includes every published post. */
require __DIR__ . '/inc/posts.php';

header('Content-Type: application/xml; charset=utf-8');
header('Cache-Control: public, max-age=900');
$x = static fn(string $s): string => htmlspecialchars($s, ENT_XML1 | ENT_QUOTES, 'UTF-8');
$posts = all_posts();

$urls = [[abs_url('/'), date('Y-m-d', max(filemtime(__DIR__ . '/index.html') ?: time(), 1)), '1.0']];
foreach (['privacy.html', 'terms.html'] as $legal) {
    $urls[] = [abs_url('/' . $legal), date('Y-m-d', max(@filemtime(__DIR__ . '/' . $legal) ?: time(), 1)), '0.3'];
}
foreach (['tools/' => '0.8', 'tools/qr-code-generator/' => '0.9', 'tools/utm-link-builder/' => '0.8', 'tools/meta-tag-previewer/' => '0.8', 'tools/word-counter/' => '0.8', 'tools/percentage-calculator/' => '0.9', 'tools/cagr-calculator/' => '0.9', 'tools/schema-markup-generator/' => '0.9', 'tools/robots-txt-generator/' => '0.9', 'tools/llms-txt-generator/' => '0.8', 'tools/case-converter/' => '0.9', 'tools/slug-generator/' => '0.9', 'tools/marketing-metrics-calculator/' => '0.9', 'tools/aeo-geo-page-checker/' => '0.9', 'tools/linkedin-post-formatter/' => '0.9'] as $tp => $prio) {
    $f = __DIR__ . '/' . $tp . 'index.html';
    $urls[] = [abs_url('/' . $tp), date('Y-m-d', max(@filemtime($f) ?: time(), 1)), $prio];
}
if ($posts) {
    $urls[] = [abs_url('/insights/'), date('Y-m-d', latest_mtime()), '0.8'];
    foreach ($posts as $p) {
        $urls[] = [abs_url(post_url($p)), date('Y-m-d', $p['mtime']), '0.7'];
    }
}
echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n" . '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';
foreach ($urls as [$loc, $mod, $prio]) {
    echo '<url><loc>' . $x($loc) . '</loc><lastmod>' . $x($mod) . '</lastmod><priority>' . $prio . '</priority></url>';
}
echo '</urlset>';
