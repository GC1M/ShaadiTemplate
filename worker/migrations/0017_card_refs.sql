-- "Send a friend ₹20 off" codes (FR-XXXX-XXXX, referral in src/index.ts): one per verified card payment (pay = the Razorpay
-- payment or link id, unique, so a refresh never makes another). hold = the order or link a family is paying with, kept 30
-- minutes so one code can't start several payments at once; used/used_by are set when that payment is verified.
CREATE TABLE card_refs (code TEXT PRIMARY KEY, pay TEXT NOT NULL UNIQUE, made INTEGER NOT NULL, hold TEXT, hold_at INTEGER, used INTEGER, used_by TEXT);
