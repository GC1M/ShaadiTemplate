-- The Razorpay Payment Link a couple last opened to pay for Premium (payPremium in src/index.ts), so their editor can
-- ask Razorpay whether it was paid, even after the tab that paid was closed. '' = none.
ALTER TABLE sites ADD COLUMN paylink TEXT NOT NULL DEFAULT '';
