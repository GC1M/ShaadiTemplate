-- How to reach a family making a card, asked before each download (optional). The email (required) gets a link to
-- keep editing the card; a WhatsApp number (optional) is only stored. The card's words are never stored: the link is mailed and forgotten. marketing is 1 only if they ticked
-- "send me new designs and offers". ip is a salted hash, for rate limits. sent is 1 when a link was emailed.
-- Rows go after a year unless marketing is 1 (expireCards in worker/src/index.ts).
CREATE TABLE card_contacts (id INTEGER PRIMARY KEY, email TEXT NOT NULL, phone TEXT NOT NULL, marketing INTEGER NOT NULL, template TEXT NOT NULL, ip TEXT NOT NULL, at INTEGER NOT NULL, sent INTEGER NOT NULL DEFAULT 0);
CREATE INDEX card_contacts_ip ON card_contacts (ip, at);
CREATE INDEX card_contacts_email ON card_contacts (email, at);
CREATE INDEX card_contacts_at ON card_contacts (at);
