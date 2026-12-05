# jpmishra.com

Static HTML/CSS/JS plus a little PHP (contact handler, flat-file Thoughts blog, private admin, member login).
No database, no Node, no build step. Runs on Hostinger shared hosting.

Start with **DEPLOY.md** (upload or Git, secrets, first-run checks).

| Path | What it is |
| --- | --- |
| `index.html`, `privacy.html`, `terms.html`, `404.html` | public pages |
| `tools/` | public free tools: hub page and the QR code generator (browser-only, no server code) |
| `assets/` | CSS, JS, images. Site switches live in `assets/js/config.js` |
| `api/` | contact form handler, captcha |
| `insights/`, `content/insights/` | Thoughts (blog) engine and its Markdown posts |
| `app_admin/` | private admin (not linked anywhere, noindex) |
| `sub_login/` | member sign in / register / forgot password (not linked, noindex) |
| `inc/` | shared PHP: layout, mail, HTML email templates, captcha, members (blocked from the web) |
| `docs/private-templates/` | config files that belong OUTSIDE public_html |
