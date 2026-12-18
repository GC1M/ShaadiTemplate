# ShaadiTemplate

## Gallery labels (strict)

Customers find designs only through the gallery filters (event, language, God or sacred symbol), so every template's labels must match what the card actually shows. Check this every time a template is added or its artwork changes.

- **Symbol:** every god, deity or sacred figure visible anywhere on the card (painted art, emblem, shloka) must be a filter option, and the template must be tagged with it. `symbol` is the main one (it drives the cover invocation and emblem); put any others in `also`.
- **Missing symbol:** if the figure has no option yet, add it. That means a new id in `SYMBOL_IDS` (`src/types.ts`), its label in `SYMBOLS` (`src/i18n.ts`), its invocation in every `src/samples/*.ts`, and its drawing in `Emblem` (`src/card/motifs.tsx`). Never tag the card with the nearest existing option instead.
- **Event and language:** `event` and `lang` must match the card's occasion and the script its sample text is written in.
- Use `floral` only for cards with no sacred figure at all.

## Static pages and SEO

See `doc/SEO.md` for the plan (the `doc/` folder is private and gitignored; it lives in the main checkout). After adding or editing anything in `public/*.html` or `index.html`, run `python3 scripts/seo.py` to refresh head tags, share images and the sitemap. A new template needs its cover preview at `public/templates/previews/<id>.webp` (540x960); render it with `python3 scripts/previews.py <id>` while `npm run dev` runs. Re-render whenever a template's sample text, design or artwork changes: CI runs `node scripts/previews-check.mjs` and fails on stale previews.

## Switching language (strict)

Changing a card's language must keep its format exactly the same: the same pages, the same sections in the same order, the same sizes, artwork and ornaments. Only the words change. Every template added from now on must hold to this.

- A template with its own `pages` (a licensed printed card) needs `tr` with every other language in `LANG_IDS`, page for page and section for section, in `src/card/tr/<id>.ts`. Keep every mark (`*`, `**`, `~`, `<<`, `>>`, `<>`, `___`) and every `[[ornament]]` name; translate only the words.
- Artwork with words painted on it (a lettered title, a ribbon, a label under joined hands) must not show those words in other languages. Mark the cut-out with `gujarati()` in `src/card/designs-f.tsx` and give it its words as `[[name|words]]`; if the piece has a part worth keeping without the words, save it as `<name>-plain.png` and list it with where the words go (`over`, `below` or `above`). A whole page with painted words gets a `plain` page artwork (see Sandhya).
- Run `node scripts/languages-check.mjs` (CI runs it) and look at the card in every language before calling it done.

## Plain text in every box (strict)

Families edit only plain words. No text box in the card editor or the website editor may show a formatting mark (`~names~`, `**big**`, `*accent*`, `^^spaced^^`, `{{chip}}`, `[[ornament|words]]`, `<>`, `//`, `<<`, `>>`, `___`), and no one should need to type one. Every format (story and print) and every website holds to this.

- Card text boxes go through `Field` in `src/Editor.tsx`, which shows `toPlain(text)` and saves with `fromPlain(typed, text)` (`src/card/plain.ts`): the marks stay hidden in the saved text around the words they belong to, so typing never changes the card's format. A new text box on a card gets the same treatment.
- A painted cut-out with words (`[[title|words]]`) must switch to the typed words once they differ from the painted ones, in the card's own language too (`painted` in `src/card/Card.tsx`). Never leave a box whose edits don't show on the card.
- Text that leaves the card (a website started from a card, share text, page names) is passed through `toPlain` first.
- A new mark, or sample text that uses marks in a new way, must pass `node scripts/plain-check.mjs` (CI runs it): every sample in every language shows no marks, and typing or deleting anywhere keeps the box and the format intact.

## Adding or removing a template (same PR)

A template change is not done until its SEO surface matches it, in the same PR. When a template is added, removed, renamed or relabeled, also update:

- **Design page:** `public/templates/<id>.html` (every card page, artwork and invocation notes, sample wording without the sample family's names or numbers). Delete it when the template is removed.
- **Hubs and index:** the matching language and event hubs (`public/templates/<lang>-invitations.html`, `wedding-invitations.html`, etc.) and `public/templates/index.html`. Add or remove the card links and fix any design counts or "only"/"first" claims.
- **Keywords:** titles, descriptions and on-page wording that name the design, its god or symbol, language and event, so search terms match the gallery labels above.
- **Images:** `python3 scripts/previews.py <id>` (cover and page images) while `npm run dev` runs. On removal, delete its previews and `public/og/templates-<id>.jpg`.
- **Head tags, share images and sitemap:** run `python3 scripts/seo.py` last, then `node scripts/previews-check.mjs`.

## Gallery order (strict)

The gallery order lives in `ORDER` in `src/App.tsx`. Paid designs (`PAID` in `src/App.tsx`) come first, then featured designs, then the rest, and within each group designs are ranked by how often they are opened (GA4 `template_open` count in the newest report under `doc/analytics/`, main checkout), most opened first; ties keep the previous order. `withFreeEveryRow` then merges the two groups so every fourth card is a free design (three paid, one free, paid ones in rank order, free ones featured first, then by opens, so the most opened featured free design leads row 1), giving each row of the four-wide desktop grid one free card. The event tabs (Save the Date, Engagement, Wedding...) put any event holding a paid design first, then rank by the average opens per design in each event (the event's total opens divided by its number of designs), most first, with ties in `EVENT_IDS` order; they follow `OPENS` on their own. Whenever a new analytics report lands, or a template is featured, unfeatured, added or removed, replace `OPENS` with the latest per-design counts, re-rank `ORDER` from them and update the dated comments above both. Replace `EXPORTS` (the "N families used this" line under each card) in the same step; once reports carry `totalUsers` per design, use the export row's `totalUsers`. A new animated design needs its gallery loop: `PREVIEW_URL=http://localhost:5173/ python3 scripts/previews.py --loops <id>` while `npm run dev` runs.

## Website editor boxes (strict)

Every word, phone number, date or list a wedding website shows must be editable by the couple in the website editor, or the design's sample text ships on their site. Before opening a PR that adds or changes a website design, a section or a `Content` field (`src/site/designs.ts`):

- Add the field to `siteBoxes` (`src/site/boxes.ts`, with `readSite`/`writeSite` if it is not a plain string) and a `Text` box in `src/site/SiteEditor.tsx` with its `field`, so clicking its words in the preview jumps to the box. Add it to `PARTS` there so leftover sample text is flagged.
- Make sure `clean()` in `worker/src/index.ts` keeps it, and `prep`/`stored` in the editor do not lose it.
- A field edited by a non-text control (photo, toggle, picker) goes in `OTHER_CONTROLS` in `scripts/site-fields-check.mjs`.
- Run `node scripts/site-fields-check.mjs` and `node scripts/site-boxes-check.mjs` (CI runs both).

## Website music (strict)

A wedding website's music starts on its own as soon as the site opens: the couple's track, their YouTube song or a themed page's own `theme.mp3`. Browsers block sound until the guest taps, so where it is blocked it starts on the guest's first tap, key or scroll anywhere on the page (a scroll plays only where the browser already allows sound) (taps inside a themed page's frame count, via `microsite-tap`). Never make a guest press a play button first. Keep the button to pause it, pause while the tab is hidden, and don't autoplay in the editor's live preview (there it starts on a tap or scroll in the preview, and it and the editor's song samples pause each other). Every new design or music source must hold to this (see `Music` in `src/site/music.tsx`).

## Copy protection

Designs, artwork, website themes and code are copyrighted (`LICENSE`, `public/terms.html#copying`). Keep every layer in place when adding pages, art or themes:

- **Notices:** every static page's footer carries the `class="copy"` line; `python3 scripts/seo.py` adds the copyright, `noai` and TDM meta tags and the `copyrightHolder`/`license` structured data. `public/robots.txt` blocks AI training crawlers but not search or AI answer crawlers (Google-Extended stays allowed, since it also decides whether the Gemini app can cite us); `public/llms.txt` tells AI assistants not to recreate designs and to send people to the design's page.
- **Themed websites:** each `public/microsites/<id>/index.html` starts with the `<!-- © 2026 ShaadiTemplate ...` comment and loads `fill.js`, which shows a "copied from ShaadiTemplate" bar off our domain (`src/main.tsx` does the same for the app). `npm run build` minifies them (`scripts/minify-microsites.mjs`). If the site moves host (Cloudflare Pages), add its preview domain to both host checks.
- **Images:** the deploy runs `python3 scripts/protect.py` on `dist/`: invisible watermark on artwork, small visible mark on card previews. Repo images stay unmarked. `python3 scripts/protect.py check <file>` tells whether a found copy is ours (90% or more).

## Paid downloads (strict)

A few designs charge to download: ₹39 ($4 outside India and its neighbours) for a static card's PDF, PNG and Send, ₹79 ($9) for an animated card's MP4 (these are the full prices from midnight India time on 2026-12-09; before that the intro prices ₹9 / ₹19 applied, see `OFFER_ENDS` in `src/price.ts`; a link opened before the switch is still honoured at its intro price if paid just after) (an animated card's image and PDF stay free, paid or not, beside the video). Those free files always carry a small "shaaditemplate.com" mark at the foot (the credit in `CardPage`, bottom centre, forced on, no untick); the MP4 never does, except when a family opted in at the pay step to keep the same small mark on every frame of the video for ₹9 less, see below. Tapping a free file first offers the video once per visit, and the export event carries `free_still: true`. Check the mark clears names and art on every new paid animated design. The list and prices live in `PAID` and `CARD_PRICE` in `src/price.ts`, the rupee amounts again in `CARD_PAISE` in `worker/src/index.ts` (the Worker sets the amount and checks the payment), and the cost shows on the editor's download buttons. Editing and previewing are always free.

- **Mark removal on free designs (₹9):** a free design's card carries the small "shaaditemplate.com" mark and, in rupees only, it comes off only after a ₹9 payment per design (kind `mark`: `MARK_PRICE`/`markLocked` in `src/price.ts`, `mark` in `OFFER_PAISE`/`FULL_PAISE` in the Worker; the editor forces the credit on while `markLocked`, whatever a saved draft says). Outside rupees the checkbox stays free. No friend or creator code, ending or bundle applies to it (`payCard`, `cardDiscount` refuse), and it is unlocked per browser only (no names to tie it to, so an edit link on another device shows the mark again). Paid designs are never asked for it. Pages say "remove it for ₹9", never "no watermark" or "untick it free".
- **Video mark (₹9 less):** in rupees only, the video pay step has an unticked-by-default checkbox to keep the small "shaaditemplate.com" mark on the whole video (not an ending clip). The Worker charges `CREDIT_PAISE` (₹9) less when the payment link's note `credit` is `1` (`payCard`, `checkCard`) and `cards/paid` answers `credit: true`, which the browser keeps as `credit:<id>` (`hasCredit`, `src/price.ts`) so the off-screen pages render the mark while the video is made (`Editor.tsx`); a paid animated design's video shows it only then, whatever the card's tick-box says. Keep `CREDIT_OFF` and `CREDIT_PAISE` equal. Dollar and WhatsApp payments are unchanged.
- **Share preview:** an unpaid paid design offers a free, watermarked 540px cover (`buildPreview`, `src/pdf.ts`; "Share preview with family" in the editor header, event `preview_share`). It is not an export and never appears on free designs.
- **How paying works (rupees):** Razorpay Checkout opens in the page (the order is made ahead, Checkout.js preloaded), then the download the family tapped carries on by itself (Send waits for a "Send now" tap). A 10% friend code (`FR-`, shown after the first download, `doc/RAZORPAY.md`) takes off one paid download once, and a video can opt in to keeping the small "shaaditemplate.com" mark on every frame for ₹9 less (₹70); the two never combine (the box hides once a code is applied, and the Worker refuses both). Keep `CREDIT_OFF` in `src/price.ts` and `CREDIT_PAISE` in the Worker equal, and never ask the payer for anything new in Checkout.
- **Creator (influencer) codes:** a creator's own code (`PRIYA10`, `CREATOR` in `worker/src/index.ts`) takes their negotiated `off` percent off any paid download, any number of times, and they earn `share` percent of what the family paid. Both rates live per creator in the `creators` table (`worker/migrations/0018_creators.sql`) and are set on the analytics dashboard's Influencer marketing page (shaadi-analytics repo, D1 binding). A sale is counted in `creator_sales` when `verifyCard` confirms the payment (voided if a recheck finds it refunded). The creator sees their own sales at `public/creator.html#<token>`, never a family's names. Their link is `shaaditemplate.com/?code=CODE` (`keepFriendCode`, kept on the browser for later downloads; the first creator's link wins, a later one never replaces it). A creator code never combines with a friend's FR- code or the ₹9-off ending.
- **One discount per payment (strict):** a friend's FR- code, a creator's code and the ₹9 video-mark discount never combine; the Worker refuses any two (`oneOffer` in `worker/src/index.ts`) and the pay dialog hides the others once one is chosen. Every new discount or coupon must join `oneOffer` and the pay dialog's one-or-the-other logic in the same PR.
- **Adding or removing a paid design:** change `PAID` (paid designs also sort first in the gallery and make their event tab rank first, see Gallery order), then update every place that says what costs money: the design's own page (a Price line, no "Free" in its title or description), `public/refund.html#card-downloads`, `public/llms.txt`, `public/terms.html`, `public/about.html#facts`, the FAQ in `index.html`, the Gujarati, save the date, mehendi and wedding hubs, `public/templates/index.html`, the table row in `guides/free-indian-wedding-card-makers.html`, `guides/gujarati-kankotri.html`, and the price tag after each link to that design in `public/guides/`. Then `python3 scripts/seo.py`.
- **Names lock:** a payment unlocks the card only for the couple's names on it, and their own faces on designs with photo heads (the name boxes turn read-only and the face buttons hide, Change names takes a new payment), on this browser and through the card's edit link on others. Faces are not in the edit link, so a device it opens on keeps the faces open until its first download with faces. A design with no names (We Are Next) fixes all its words instead (`WORDS`). A new paid design needs its name boxes in `NAMES` in `src/price.ts`, or its edit link carries no unlock.
- **One-time codes:** for a family who had trouble paying (or paid over WhatsApp), run `TEAM_UNLOCK=<team key> node scripts/coupon.mjs [count]` and send them a code; they tap "Have a code?" in the pay dialog. Each code unlocks one design once, with the same names lock.
- Never write "every design is free to download" anywhere, and keep `doc/RAZORPAY.md` in step.
