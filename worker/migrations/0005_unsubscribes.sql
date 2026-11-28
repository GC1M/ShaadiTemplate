-- Who asked for no more news emails, and when (unsubscribe() in worker/src/index.ts), so the private analytics
-- dashboard can count unsubscribes; contacts and card_contacts only keep marketing = 0. Rows go after a year
-- (expireCards in worker/src/index.ts).
CREATE TABLE unsubscribes (email TEXT PRIMARY KEY, at INTEGER NOT NULL);
