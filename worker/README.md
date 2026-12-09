# Wedding websites API

A Cloudflare Worker that stores couples' wedding websites (D1), their photos (R2), guests' RSVPs and blessings, and "report this site" reports. The main site stays on GitHub Pages; the app calls this Worker on its `workers.dev` address, so no DNS change is needed. Everything here fits Cloudflare's free tier (Workers 100k requests a day, D1 500 MB per database and 100k writes a day, R2 10 GB).

Why D1 and not KV: KV's free tier allows 1,000 writes a day across the whole account, which one busy wedding's RSVPs would use up. D1 allows 100k.

## Run it locally

```bash
npm --prefix worker install
echo "UNSUB_SECRET=$(openssl rand -hex 24)" > worker/.dev.vars   # once; unsubscribe links (the smoke test reads it too)
npm --prefix worker run dev      # applies migrations to a local D1, serves http://localhost:8787
npm run dev                      # in another terminal; the app talks to :8787 in dev
node worker/smoke.mjs            # end-to-end check of every endpoint
```

Local data lives in `worker/.wrangler/state`. Delete that folder to start clean (the smoke test publishes one site per run, and one connection may publish 5 sites a day).

## Put it live (one time)

Done on 22 November 2026: the Worker is at `https://shaaditemplate-sites.shaaditemplate-sites.workers.dev`, with its database in the Asia-Pacific region. The steps are kept for a fresh account.

Run these from the `worker/` folder.

1. Create a free Cloudflare account and log in: `npx wrangler login`.
2. Create the database: `npx wrangler d1 create shaaditemplate-sites --location apac` (close to guests in India), and paste the `database_id` it prints into `worker/wrangler.toml`.
3. Turn on R2 in the dashboard (R2 Object Storage, then Enable; Cloudflare asks for a card even on the free plan), then create the bucket: `npx wrangler r2 bucket create shaaditemplate-photos`.
4. Set a secret salt for the IP hashes used in rate limits: `npx wrangler secret put IP_SALT` (any long random string).
5. Deploy: `npm run deploy` (applies migrations to the live D1, then deploys). It prints the address, like `https://shaaditemplate-sites.<your-subdomain>.workers.dev`.
6. Put that address in `.env.production` as `VITE_SITES_API=...` and push, so the next GitHub Pages build points the app at it. Until then the "Make yours free" buttons stay hidden.

Run step 5 again after changing anything in `worker/`.

## Couples' contact details and emails

The card editor also asks before each download (filled in with the last answer), for an email and, optionally, a WhatsApp number (`POST /api/cards/contact`, table `card_contacts`). The email gets a link to keep editing the card (at most 5 a day per address, 20 tries an hour per connection, 40 a day in all); the card's words are mailed, not stored. A link that can't go out at once (the day's 40 used up, or the send failed) waits in `card_contacts.draft` for one try in the 3 am run, then is cleared (never kept past 3 days).

After publishing, the editor asks (optionally) for an email and a WhatsApp number, with a separate unticked box for news of new designs. They land in the `contacts` table. An email gets:

- the edit link, as soon as it is saved (at most 5 such emails per site, so an edit key can't be used to mail strangers);
- a daily note of new RSVPs and blessings (the 3 am cron);
- one reminder 7 days before the site is deleted.

WhatsApp numbers are only stored; nothing sends to them yet. When a site is deleted its contact goes too, unless they ticked the news box.

Email goes out through [Brevo](https://www.brevo.com) (free: 300 a day). If Brevo refuses a send, the Worker tries [Resend](https://resend.com) (free: 100 a day, `RESEND_API_KEY`), then [Mailjet](https://www.mailjet.com) (free: 200 a day, `MAILJET_API_KEY` as `apikey:secretkey`); a provider whose key is not set is skipped, and any one alone works. One-time setup (Brevo; Resend works the same, with its own domain records and `npx wrangler secret put RESEND_API_KEY`):

1. Create a Brevo account, then Senders, Domains & Dedicated IPs: add the domain `shaaditemplate.com` and add the DNS records it shows (Brevo code, DKIM, DMARC) at the domain's DNS host. Wait until Brevo says the domain is authenticated.
2. Add the sender `hello@shaaditemplate.com` under Senders and verify it.
3. Create an API key (SMTP & API, API Keys) and store it: `npx wrangler secret put BREVO_API_KEY`.
4. The sender is `MAIL_FROM` in `wrangler.toml` (`hello@shaaditemplate.com`); change it if you like.

Until the key is set nothing is sent: contacts are still saved and the editor says the email could not be sent. People who asked for news:

```sql
SELECT email, phone, datetime(at / 1000, 'unixepoch') FROM contacts WHERE marketing = 1;
```

### Unsubscribing from news

Every news email must let people stop them (`public/privacy.html` promises it). Before sending any:

1. Set the secret that seals unsubscribe links: `npx wrangler secret put UNSUB_SECRET` (any long random string). Changing it later breaks every link already sent.
2. Send news only to `marketing = 1` rows, with `mail(env, to, subject, text, html, true)`: that adds the one-click `List-Unsubscribe` headers (Gmail and Yahoo require them from bulk senders), pointing at `API_URL` in `wrangler.toml`.
3. Put `await unsubscribeUrl(env, to)` in the email's text. It opens `public/unsubscribe.html`, whose button posts to `POST /api/unsubscribe`.

Either way the address gets `marketing = 0` in `contacts` and `card_contacts`, and a contact kept only for news (its site is gone) is deleted. The link carries the email sealed with AES-GCM, so it can't be read or made for someone else.

## Sites are deleted 5 days after their last event (Keep: 90)

A daily Cron Trigger (`wrangler.toml`, 3 am India time) deletes every site whose latest event date is more than the site's `keep_days` ago (5; 90 once the ₹49 Keep plan is paid; `migrations/0019_keep_days.sql`), with its photos, RSVPs and blessings (`expire()` in `src/index.ts`, up to 50 sites a run). The editor shows couples the date and lets them download their guest replies as a spreadsheet. This keeps photo storage inside the free 10 GB. To change the days, change `FREE_DAYS` / `KEEP_PAID_DAYS` and the column default in `src/index.ts`, `keepUntil` in `src/site/SiteEditor.tsx`, and the wording in `public/privacy.html`, `public/terms.html` and the guides. The reminder (`remind()`) goes the day after the last event for a free site and 7 days before the end for a Keep site.

Run it locally: with `npm run dev` going, run `curl http://localhost:8787/cdn-cgi/local/scheduled`.

## Premium

Premium (₹149 or $9, ₹100 / $5 on a Keep site; Keep is ₹49 or $4 and only holds the site 90 days; by the visitor's time zone, `src/price.ts`; one time, `PERKS` in `src/site/SiteEditor.tsx`) is `sites.premium = 1` (`migrations/0010_premium.sql`). It hides the "Planning a wedding too?" box and the "Made with ❤️" line, allows a guest password and a saved guest list with a link per guest (`PUT /api/sites/:slug/extras`), 40 photos and 24 in the gallery, the couple's own song file (`POST /api/sites/:slug/song`) and a YouTube video, the editor's headcount per function and "not replied yet", children and food choice on guests' replies with counts per function and a caterer sheet (CSV), a wedding-day update line at the top of the site (`content.update`), and keeps the site after the wedding (the nightly deletion and its reminder skip it). "Report this site" and photo credits stay.

Payment in rupees is automatic. "Get Premium" asks the Worker for a Razorpay Payment Link for that site (`POST /api/sites/:slug/premium {plan: 'premium' | 'keep'}`, the amount set by the Worker, the site's address and plan in its notes). The couple pays on Razorpay's page by UPI, card or netbanking, Razorpay sends them back to their editor, and the editor asks `POST /api/sites/:slug/premium/check`, which asks Razorpay and switches Premium on if the link is paid in full for that site. It also asks quietly on every later visit, so a couple who closed the tab after paying still gets it. One-time setup:

1. Regenerate the API key in the Razorpay dashboard (the old secret was exposed, `doc/RAZORPAY.md`).
2. `npx wrangler secret put RAZORPAY_KEY_ID` and `npx wrangler secret put RAZORPAY_KEY_SECRET`.
3. Deploy. Until both are set, the button opens WhatsApp instead, as it always does for dollar prices (no international payments yet).

No webhook is needed. `RAZORPAY_API` exists only to point a local Worker at a stand-in server.

Bundle: at the rupee pay step of a paid card download a family can add Premium for ₹99 more (`BUNDLE_PAISE` in `src/index.ts`, `BUNDLE_PRICE` in `src/price.ts`, note `bundle` on the order, one offer per payment like the other discounts). When `verifyCard` confirms the payment it makes one `PR-XXXX-XXXX` code (`migrations/0020_premium_codes.sql`, one per payment) and `/api/cards/paid` returns it; the site editor's Premium section redeems it with `POST /api/sites/:slug/premium/redeem` (Bearer key), which switches that site to Premium once.

Free paid downloads for the team: `npx wrangler secret put TEAM_UNLOCK` (a long random string, e.g. `openssl rand -hex 16`), deploy, then open `https://shaaditemplate.com/?unlock=<that string>` once in each browser. `POST /api/cards/unlock` checks the key and the editor then keeps every paid design unlocked in that browser (it takes the key off the address first). Keep the link private; set a new secret to cancel it.

Every site published before Premium launched got it free, with the ShaadiTemplate footer kept on until the couple hides it (`migrations/0012_premium_for_early_sites.sql`, applied by the launch deploy).

To switch Premium on by hand (a WhatsApp or PayPal payment), or off for a refund:

```bash
npx wrangler d1 execute shaaditemplate-sites --remote --command "UPDATE sites SET premium = 1 WHERE slug = 'the-slug'"
```

For a refund, switch it off and forget the paid link too, or the editor's quiet payment check finds it still paid and switches Premium back on:

```bash
npx wrangler d1 execute shaaditemplate-sites --remote --command "UPDATE sites SET premium = 0, paylink = '' WHERE slug = 'the-slug'"
```

The editor shows it the next time the couple opens their edit link. Locally, use `--local` instead of `--remote`.

Their own domain (₹999 or $49 the first year) is done by hand: buy it in the couple's names and forward it to `https://shaaditemplate.com/w/<slug>`.

## Moderation

Reports land in the `reports` table. In the dashboard, open D1, then `shaaditemplate-sites`, then Console:

```sql
SELECT * FROM reports ORDER BY at DESC;
UPDATE sites SET hidden = 1 WHERE slug = 'the-slug';   -- takes a site down (shows "taken down")
DELETE FROM blessings WHERE id = 123;
```

Sites made by someone trying the editor (sample couple's names, nobody to reach, no replies) are listed by `junk.sql`. It only lists; marking a site `hidden = 2` takes it down at once and the next daily run deletes it with its photos. The steps are in the file.

## Later: shaaditemplate.com/w/... and subdomains served by the Worker

Today `/w/<slug>` is answered by `public/404.html`, which hands it to the app. That works on GitHub Pages but returns a 404 status, and link previews show the generic page. Moving the domain's DNS to Cloudflare would let a Worker route serve `/w/*` (and a wildcard `*.shaaditemplate.com` for subdomains) with a real 200 page and per-couple preview tags.
