-- A matching set bought together (kind "set"): its two card unlocks are one-time ST- codes made already used for their
-- design (card_coupons.pay = the payment), and its website code is a PR- code that also opens a paid design (site = 1).
ALTER TABLE card_coupons ADD COLUMN pay TEXT;
ALTER TABLE premium_codes ADD COLUMN site INTEGER NOT NULL DEFAULT 0;
