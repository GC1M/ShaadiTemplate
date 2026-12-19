-- A matching set bought together: its link token (shaaditemplate.com/?set=<token> opens all three pieces on any device)
-- and the couple's names, fixed the first time a piece is downloaded or the website code is used ("a|b", lower case,
-- sorted). The pieces' unlocks are card_coupons and premium_codes rows with the same pay.
CREATE TABLE set_orders (token TEXT PRIMARY KEY, pay TEXT NOT NULL UNIQUE, set_id TEXT NOT NULL, names TEXT, made INTEGER NOT NULL);
