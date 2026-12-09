-- One-time website Premium codes (PR-XXXX-XXXX) earned by a card payment that added the Premium bundle (verifyCard in
-- src/index.ts). pay = the Razorpay payment or link id, unique, so a recheck or a second browser gets the same code
-- back. used/slug are set when the couple redeems it in a site's editor (redeemPremium); null while unused.
CREATE TABLE premium_codes (code TEXT PRIMARY KEY, pay TEXT NOT NULL UNIQUE, made INTEGER NOT NULL, used INTEGER, slug TEXT);
