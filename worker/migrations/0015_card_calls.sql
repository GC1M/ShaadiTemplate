-- Razorpay calls made for card downloads (payCard, checkCard in src/index.ts), kept an hour per network, so no one can
-- spend Razorpay's rate limit and break real payments.
CREATE TABLE card_calls (ip TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX card_calls_ip ON card_calls (ip, at);
-- The network that redeemed a code (hashed like everywhere else), so only it may redeem again (a lost answer).
ALTER TABLE card_coupons ADD COLUMN ip TEXT;
