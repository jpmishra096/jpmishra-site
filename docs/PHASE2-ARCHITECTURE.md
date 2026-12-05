# Phase 2: tools, client logins and billing on Hostinger shared hosting

Planning notes only. Nothing here is referenced anywhere on the public website.
Hostinger facts below come from Hostinger's own documentation at the time of writing; confirm them against your exact plan in hPanel before building.

## What your hosting can and can't do

| Need | Shared hosting reality |
|---|---|
| PHP + MySQL (PDO / mysqli, InnoDB) | Supported on all plans. This is your foundation. |
| Node.js | Not on the entry (Premium) plan; available only on higher Web/Cloud tiers. Don't depend on it. |
| Laravel (PHP framework) | Supported; installable via hPanel's auto-installer (set PHP to 8.2+ first). Scheduler runs via a cron job. |
| Cron jobs | Available in hPanel. MySQL's event_scheduler is **not** available on shared plans, so use cron instead. |
| PostgreSQL, Redis, MongoDB, Python/Django, always-on background workers | Need VPS. Avoid designing around them. |
| SSH / Git deploy | Offered in hPanel on current plans (check yours). Needed for Composer-based workflows. |

**Design rule:** PHP + MySQL + cron. No queue workers, no websockets, no Node.

## Recommended shape

```
jpmishra.com            static site + Insights blog   (this project, stays as is)
app.jpmishra.com        the platform (one PHP app, one MySQL database)
```

Keeping the platform on a subdomain isolates it: separate cookies, separate deploys, and the marketing site can never be broken by a platform bug.

**Framework:** Laravel (supported on Hostinger) gives you login, roles/policies, migrations, validation, CSRF, a scheduler and a queue-over-cron out of the box, which is most of what this platform needs. Plain PHP is possible but you would be rebuilding those. Confirm Composer/SSH on your plan first; if unavailable, build locally and upload the `vendor/` folder.

## One login, per-tool access ("grants")

```
users(id, name, email, password_hash, role[owner|team|client], client_id, 2fa_secret, ...)
clients(id, name, company, email, address, tax_id, ...)
tools(id, slug, name)                      -- qr, vcard, scheduler, billing
tool_grants(user_id | client_id, tool_id, expires_at, limits_json)
```

- You (role `owner`) see everything. Team and client users see only tools they hold a grant for.
- One middleware, `can_use('qr')`, gates every route and menu item. Adding a tool later = one row in `tools` plus its routes.
- Passwords: argon2id; add TOTP 2FA for the owner account; rate-limit logins; log sign-ins.

## The four tools

1. **QR code generator** and 2. **vCard QR generator**: generate **in the browser** (JavaScript library), so there is no server load. The server only stores saved codes, branding presets and usage counts per client.
3. **Social post scheduler**: posts are stored in MySQL with a publish time; a cron job every 1 to 5 minutes sends due posts through each network's official API (Meta, LinkedIn and others). Plan for API app-review/approval and token refresh; keep tokens encrypted in the database. Cron granularity (not real-time) is the main shared-hosting limit.
4. **Billing** (private to you): clients, invoices, line items, taxes (include GST fields), payments received, statuses (draft, sent, part-paid, paid, overdue), PDF generation (a PHP library such as Dompdf), and an overdue-reminder cron.

## Blog migration path

All post reading goes through `inc/posts.php`. Today posts are Markdown files; later the platform can add an editor that writes to the same files (zero changes to the public site) or to a `posts` table (re-implement the functions in that one file).

## Operations checklist

- Daily MySQL dump by cron to a folder outside `public_html`, plus hPanel backups.
- Secrets (DB password, SMTP, API tokens) in files above `public_html`, never in the repo.
- Mail: send through your own mailbox's SMTP (already supported by the contact handler); watch hourly sending limits before adding reminder or notification emails.
- Add a status/health page and error logging that emails you on repeated failures.

## Suggested build order

1. Platform skeleton: Laravel on `app.`, login, roles, grants table, owner dashboard.
2. QR + vCard tools (quick wins; useful to clients; proves the grant system).
3. Billing (your own daily-use value).
4. Scheduler (largest: API approvals and cron reliability).
