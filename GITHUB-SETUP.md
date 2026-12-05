# GitHub + Hostinger Git deploy (jpmishra.com)

Repo root = `D:\Claude-Workspace\JPMishra` (index.html at the top). Hostinger copies the repo to `public_html`.

## One-time setup
1. Install Git for Windows: https://git-scm.com/download/win (defaults are fine). Then in PowerShell:
   `git config --global user.name "Jyoti Prakash Mishra"`
   `git config --global user.email "your-github-email"`
2. Run `Organise-JPMishra.ps1` (it only moves things; review `_to_delete` later).
3. github.com > New repository > name `jpmishra-site` > **Private** > do NOT add README/.gitignore/license > Create.
4. In PowerShell:
   ```
   cd D:\Claude-Workspace\JPMishra
   git init -b main
   git status          # check: no api/config.php, inc/admin-config.php, private/, logo-final/ listed
   git add .
   git commit -m "Initial site"
   git remote add origin https://github.com/<your-username>/jpmishra-site.git
   git push -u origin main
   ```
   A browser window asks you to sign in to GitHub the first time.
5. hPanel > Websites > Manage (jpmishra.com) > Advanced > **Git** > connect GitHub, pick `jpmishra-site`, branch `main`, directory `public_html` (leave blank/default) > Create/Deploy.
   Keep **auto-deployment** on.

## Before the first deploy, protect the live secrets
Git deploy only adds/updates files from the repo; it does not know about `api/config.php`, `inc/admin-config.php` or `private/`. Your live copies stay, but download a backup of `public_html` from File Manager first.

## Daily workflow
```
cd D:\Claude-Workspace\JPMishra
git add .
git commit -m "What changed"
git push
```
Push = live in about a minute.

## Rules
- Never commit secrets (`.gitignore` already blocks `private/`, `api/_data/*`, `app_admin/hash.php`). Check `git status` before `git add .`.
- Do not edit site files on the server and in Git at once; Git is the source of truth.
- Thoughts posts written in the admin live only on the server (`content/`). Pull them down before overwriting `content/`, or keep authoring in admin only.
- If a deploy overwrites something wrongly, restore from the File Manager backup.
- After the first deploy check: home, /tools/, contact form, /app_admin login.
