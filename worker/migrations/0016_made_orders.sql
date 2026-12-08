-- Made-for-you orders closed on WhatsApp, logged by the team (mfyOrders in src/index.ts, scripts/order.mjs).
CREATE TABLE mfy_orders (at INTEGER NOT NULL, design TEXT NOT NULL, plan TEXT NOT NULL, amount REAL NOT NULL, currency TEXT NOT NULL, note TEXT NOT NULL DEFAULT '');
-- Whether the card's download was paid for when its link was asked for: the email then offers the full set.
ALTER TABLE card_contacts ADD COLUMN paid INTEGER NOT NULL DEFAULT 0;
