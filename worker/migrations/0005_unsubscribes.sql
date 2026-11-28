-- Who asked for no more news emails, and when (unsubscribe() in worker/src/index.ts). Kept so the stop sticks and so
-- the private analytics dashboard can count unsubscribes; contacts and card_contacts only keep marketing = 0.
CREATE TABLE unsubscribes (email TEXT PRIMARY KEY, at INTEGER NOT NULL);
