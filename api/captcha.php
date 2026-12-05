<?php
declare(strict_types=1);
ini_set('display_errors', '0');
require dirname(__DIR__) . '/inc/captcha.php';

header('X-Robots-Tag: noindex, nofollow');
header('Cache-Control: no-store, max-age=0');
$dir = cap_data_dir();

// GET ?new=1  -> {"id": "..."}   (a fresh challenge)
if (isset($_GET['new'])) {
    header('Content-Type: application/json; charset=utf-8');
    $id = cap_new($dir);
    if ($id === '') { http_response_code(429); echo json_encode(['ok' => false, 'error' => 'Too many requests. Please wait a few minutes.']); exit; }
    echo json_encode(['ok' => true, 'id' => $id]); exit;
}

// GET ?id=...  -> the picture
$svg = cap_svg($dir, (string) ($_GET['id'] ?? ''));
if ($svg === null) { http_response_code(404); header('Content-Type: text/plain'); echo 'Expired'; exit; }
header('Content-Type: image/svg+xml; charset=utf-8');
echo $svg;
