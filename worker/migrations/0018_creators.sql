-- Influencer (creator) codes: a creator's own code (PRIYA10) takes `off` percent off a paid card download, and the
-- creator earns `share` percent of what the family paid. Both are negotiated per creator and set on the analytics
-- dashboard (shaadi-analytics worker, behind Cloudflare Access). token opens the creator's own page (public/creator.html).
CREATE TABLE creators (code TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '', upi TEXT NOT NULL DEFAULT '',
  off INTEGER NOT NULL DEFAULT 10, share INTEGER NOT NULL DEFAULT 20, active INTEGER NOT NULL DEFAULT 1, note TEXT NOT NULL DEFAULT '',
  token TEXT NOT NULL UNIQUE, made INTEGER NOT NULL);
-- One row per verified payment made with a creator's code (verifyCard). pay = the Razorpay payment or link id, so a
-- recheck never counts it twice. amount = paise the family paid; share = the creator's percent when it sold; void = refunded.
CREATE TABLE creator_sales (pay TEXT PRIMARY KEY, code TEXT NOT NULL, template TEXT NOT NULL, kind TEXT NOT NULL,
  amount INTEGER NOT NULL, share INTEGER NOT NULL, at INTEGER NOT NULL, void INTEGER NOT NULL DEFAULT 0);
CREATE INDEX creator_sales_code ON creator_sales (code, at);
-- What the team paid each creator (by UPI, by hand), in paise.
CREATE TABLE creator_payouts (code TEXT NOT NULL, at INTEGER NOT NULL, amount INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '');
