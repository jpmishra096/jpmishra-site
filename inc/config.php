<?php
/** Blog / site settings used by the PHP pages (insights, sitemap). */
return [
    'site_url'   => 'https://www.jpmishra.com',          // no trailing slash
    'site_name'  => 'Jyoti Prakash Mishra',
    'author'     => 'Jyoti Prakash Mishra',
    'posts_dir'  => dirname(__DIR__) . '/content/insights',
    'default_og' => '/assets/img/og-image.png',
    'per_page'   => 12,
];
