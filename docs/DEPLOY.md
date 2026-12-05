# Hosting jpmishra.com on Hostinger shared hosting

Two ways to get the files onto the server. Do **Part 1 and Part 3 either way**. Choose **Part 2A (upload)** for the very first launch, or **Part 2B (Git)** if you want every future change to go live with one push. You can start with 2A and move to 2B later.

---

## Part 1. Prepare the account (once)

1. **Domain points to the hosting.** hPanel > Domains: jpmishra.com should show as connected to this hosting plan.
2. **SSL on.** hPanel > Security > SSL: install the free SSL for jpmishra.com and switch on "Force HTTPS". The site's own `.htaccess` also redirects to `https://jpmishra.com` (no www), so SSL must work first.
3. **PHP 8.1 or newer.** hPanel > Advanced > PHP Configuration > pick 8.1+ (8.2 or 8.3 is fine). Make sure these extensions are ticked: `mbstring`, `openssl`, `curl`, `json`.
4. **Mailbox.** hPanel > Emails: create `hello@jpmishra.com` and note its password. The contact form, confirmation emails and password-reset emails are sent from it.
5. **Remove Hostinger's placeholder.** In `public_html`, delete `default.php` (or any starter `index.php` / `index.html`) so it cannot hide your homepage.

---

## Part 2A. First launch by uploading the zip

1. hPanel > Files > **File Manager** > open `public_html`.
2. Upload `jpmishra-site.zip`, right-click it > Extract. Open the extracted `public_html` folder inside it and **move its contents up** so that `index.html`, `.htaccess`, `api/`, `assets/` and the rest sit directly in `public_html` (not in a sub-folder).
3. Turn on "Show hidden files" in File Manager settings and confirm `.htaccess` is there. It carries the HTTPS redirect, security headers and the blocks that protect `inc/`, `content/` and `api/_data/`.
4. Delete the zip and the leftover empty folder.

## Part 2B. Launch with Git (every change deploys on push)

Hostinger supports this from hPanel (Websites > Manage > **Advanced > Git**). It connects through GitHub (or GitLab) login, so no SSH key is needed, and the deploy folder defaults to `public_html`. It is not offered on every plan type, so if you don't see **Advanced > Git**, use Part 2A.

1. Create a **private** repository on GitHub, e.g. `jpmishra-site`.
2. On your computer, in the `public_html` folder from the zip (the one that has `index.html`):
   ```
   git init -b main
   git add .
   git commit -m "Initial site"
   git remote add origin https://github.com/YOUR-USER/jpmishra-site.git
   git push -u origin main
   ```
   The included `.gitignore` already keeps out live data, logs and the one-time `app_admin/hash.php`.
3. hPanel > **Advanced > Git** > connect GitHub, pick the repository, branch `main`, deploy directory `public_html` > **Deploy**.
4. Leave **auto-deployment** on. From now on: edit, `git commit`, `git push`, and the live site updates.

Rules that make Git safe here:
- The repository root **is** the site root (`index.html` at the top level).
- Secrets and live data never go in the repository. They live in the `private/` folder (Part 3), outside `public_html`.
- Posts written in the admin Thoughts editor are saved on the server in `content/insights/`. Git won't know about them. Either write posts in the repo (add a `.md` file, push) or download new ones from File Manager and commit them now and then.
- Don't edit files on the server and in Git at the same time, or the next deploy can overwrite the server edit.

---

## Part 3. Secrets and private settings (once, whichever way you deployed)

In File Manager, go **one level above** `public_html` (the folder `domains/jpmishra.com/`), and create a folder named `private` there. Inside it create a folder `data`. Then:

1. Copy `private-templates/contact-config.php` into `private/`. Edit it: put the mailbox password in. Leave the `data_dir` line as it is (`__DIR__ . '/data'`); it automatically points to the `data` folder beside the file, so you don't need your account folder name.
2. Copy `private-templates/admin-config.php` into `private/` (leave the hash for the next step).
3. Open `https://jpmishra.com/app_admin/hash.php`, type the admin password you want, copy the hash it shows into `private/admin-config.php`, save.
4. **Delete `app_admin/hash.php` from the server.**

Why: the code reads these two files first, so the mailbox password, admin hash, enquiries, member accounts and rate-limit files stay out of the web folder and out of Git, and updates never overwrite them.

---

## Part 4. First-run checks (10 minutes)

| Check | Expected |
| --- | --- |
| `http://www.jpmishra.com` and `http://jpmishra.com` | both end up at `https://jpmishra.com/` |
| `https://jpmishra.com/index.html` | redirects to `/` |
| `https://jpmishra.com/robots.txt` and `/sitemap.xml` | both load; sitemap lists the home, privacy, terms and Thoughts pages |
| `https://jpmishra.com/inc/config.php`, `/content/insights/_template.md`, `/api/_data/messages.jsonl` | blocked (403 or 404) |
| Contact form: fill it, type the captcha digits, send | success message, an email in hello@jpmishra.com, an auto-reply to the sender |
| Chat assistant: "message Jyoti", finish the steps and the captcha | enquiry arrives the same way |
| `https://jpmishra.com/tools/` and `/tools/qr-code-generator/` | both load; the gear icon at the top right of the homepage opens the tools page |
| QR generator | type a link, download PNG, JPG and SVG, scan each with your phone |
| Emails | the enquiry notification and the auto-reply both show the logo header and footer (check Gmail on phone and desktop) |
| `https://jpmishra.com/app_admin/` | sign in (password + captcha), the enquiry appears under Enquiries |
| `https://jpmishra.com/sub_login/` | register a test account, receive the confirmation email, confirm, sign in, test Forgot password |
| View source of the home page | `noindex` is NOT on the home page; it IS on `/app_admin/` and `/sub_login/` |

If emails don't arrive: check the mailbox password in `private/contact-config.php`, look in spam, and confirm the mailbox exists in hPanel > Emails.

---

## Part 5. After it is live

1. **Search Console:** add jpmishra.com as a property (Domain via DNS or URL-prefix via an HTML file), submit `https://jpmishra.com/sitemap.xml` (it already lists the Tools pages), then use "Request indexing" on the homepage. Do the same in **Bing Webmaster Tools** (it also feeds several AI search tools).
2. **Analytics:** put the GA4 id and Clarity id in `assets/js/config.js` when you have them (they only load after a visitor accepts the consent banner).
3. **Photo:** set `photo` in `assets/js/config.js` when ready.
4. **LinkedIn:** use the same name and roles in the headline and About, and link to jpmishra.com.
5. **Legal:** have the privacy notice and terms reviewed, and add member accounts to the privacy notice once `/sub_login` is in use.

## Updating later

- Upload route: replace the changed files in File Manager (never overwrite anything in `private/`).
- Git route: commit and push. If files look stale after a deploy, hard-refresh; the pages use `?v=` numbers on CSS and JS, so bump the number in the HTML when you change an asset.
