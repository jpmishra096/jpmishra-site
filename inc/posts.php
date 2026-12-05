<?php
declare(strict_types=1);

/**
 * Post storage: Markdown files with a small front-matter block.
 *
 *   content/insights/my-post-slug.md
 *   ---
 *   title: My post title
 *   date: 2026-12-10
 *   excerpt: One or two sentences shown on cards and in search results.
 *   tags: seo, ai
 *   image: /assets/img/posts/optional-cover.jpg   (optional)
 *   draft: false
 *   ---
 *   Markdown body...
 *
 * Posts are published when draft is not "true" AND the date is today or earlier
 * (future dates publish themselves automatically).
 *
 * This file is the ONLY place that knows how posts are stored. A later database
 * version only needs to re-implement these functions.
 */

require_once __DIR__ . '/Parsedown.php';

function cfg(): array
{
    static $c = null;
    return $c ??= require __DIR__ . '/config.php';
}

function e(string $s): string
{
    return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function slugify(string $s): string
{
    $s = strtolower(trim($s));
    $s = preg_replace('/[^a-z0-9]+/', '-', $s) ?? '';
    return trim($s, '-');
}

function parse_front_matter(string $raw): array
{
    $raw = str_replace(["\r\n", "\r"], "\n", $raw);
    $meta = [];
    $body = $raw;
    if (strncmp($raw, "---\n", 4) === 0) {
        $end = strpos($raw, "\n---\n", 3);
        if ($end !== false) {
            foreach (explode("\n", substr($raw, 4, $end - 4)) as $line) {
                if (preg_match('/^([a-z_]+)\s*:\s*(.*)$/i', $line, $m)) {
                    $meta[strtolower($m[1])] = trim($m[2], " \t\"'");
                }
            }
            $body = substr($raw, $end + 5);
        }
    }
    return [$meta, ltrim($body, "\n")];
}

/** All published posts, newest first. Cached per request. */
function all_posts(): array
{
    static $posts = null;
    if ($posts !== null) {
        return $posts;
    }
    $posts = [];
    $dir = cfg()['posts_dir'];
    foreach (glob($dir . '/*.md') ?: [] as $file) {
        $base = basename($file, '.md');
        if ($base[0] === '_' || !preg_match('/^[a-z0-9][a-z0-9-]{0,99}$/', $base)) {
            continue;
        }
        [$meta, $body] = parse_front_matter((string) file_get_contents($file));
        if (strtolower($meta['draft'] ?? 'false') === 'true') {
            continue;
        }
        $ts = strtotime($meta['date'] ?? '') ?: filemtime($file);
        if ($ts > time()) {
            continue; // scheduled
        }
        $tags = [];
        foreach (explode(',', $meta['tags'] ?? '') as $t) {
            $t = trim($t);
            if ($t !== '' && slugify($t) !== '') {
                $tags[slugify($t)] = $t;
            }
        }
        $words = max(1, str_word_count(strip_tags($body)));
        $posts[$base] = [
            'slug'         => $base,
            'title'        => $meta['title'] ?? ucwords(str_replace('-', ' ', $base)),
            'excerpt'      => $meta['excerpt'] ?? '',
            'image'        => $meta['image'] ?? '',
            'tags'         => $tags,
            'ts'           => $ts,
            'date_iso'     => date('Y-m-d', $ts),
            'date_label'   => date('j M Y', $ts),
            'reading_time' => max(1, (int) ceil($words / 220)) . ' min read',
            'body'         => $body,
            'mtime'        => filemtime($file),
        ];
    }
    uasort($posts, static fn($a, $b) => $b['ts'] <=> $a['ts']);
    return $posts;
}

function find_post(string $slug): ?array
{
    return all_posts()[$slug] ?? null;
}

function render_markdown(string $md): string
{
    $pd = new Parsedown();
    $pd->setSafeMode(true);          // raw HTML in posts is escaped, unsafe URLs are neutralised
    $html = $pd->text($md);
    // External links open safely; images load lazily.
    $html = preg_replace('~<a href="(https?://[^"]+)"~i', '<a href="$1" rel="noopener" target="_blank"', $html) ?? $html;
    $html = preg_replace('~<img ~i', '<img loading="lazy" decoding="async" ', $html) ?? $html;
    return $html;
}

function post_url(array $p): string
{
    return '/insights/' . $p['slug'];
}

function abs_url(string $path): string
{
    return cfg()['site_url'] . $path;
}

/** Newest/oldest neighbours for the "previous / next" links. */
function neighbours(string $slug): array
{
    $slugs = array_keys(all_posts());
    $i = array_search($slug, $slugs, true);
    if ($i === false) {
        return [null, null];
    }
    $newer = $i > 0 ? all_posts()[$slugs[$i - 1]] : null;
    $older = $i < count($slugs) - 1 ? all_posts()[$slugs[$i + 1]] : null;
    return [$newer, $older];
}

/** Send ETag/Last-Modified headers and exit with 304 when the browser copy is current. */
function cache_headers(int $lastModified, string $variant, int $maxAge = 300): void
{
    $etag = '"' . md5($variant . '|' . $lastModified) . '"';
    header('ETag: ' . $etag);
    header('Last-Modified: ' . gmdate('D, d M Y H:i:s', $lastModified) . ' GMT');
    header('Cache-Control: public, max-age=' . $maxAge);
    if (($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $etag) {
        http_response_code(304);
        exit;
    }
}

function latest_mtime(): int
{
    $m = 0;
    foreach (all_posts() as $p) {
        $m = max($m, $p['mtime']);
    }
    return $m ?: 1;
}
