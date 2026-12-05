-- One-time codes for a free paid card download (cardCoupon in src/index.ts), made by the team (scripts/coupon.mjs).
-- used: when a family redeemed it, with the design and kind it unlocked; null while unused.
CREATE TABLE card_coupons (code TEXT PRIMARY KEY, made INTEGER NOT NULL, used INTEGER, template TEXT, kind TEXT);
