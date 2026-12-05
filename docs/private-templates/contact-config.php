<?php
/**
 * Save as:  private/contact-config.php (the "private" folder next to public_html)
 * (the folder "private" sits NEXT TO public_html, never inside it, so the web cannot reach it).
 * Only the keys you list here override api/config.php. Git deploys never touch this file.
 */
return [
    'smtp' => [
        'password' => 'PUT-THE-hello@jpmishra.com-MAILBOX-PASSWORD-HERE',
    ],
    // Enquiries, member accounts, captcha and rate-limit files live here instead of inside public_html.
    'data_dir' => __DIR__ . '/data',      // the "data" folder next to this file; no account folder name needed
    // Used in the links inside confirmation and reset emails.
    'site_url' => 'https://jpmishra.com',
];
