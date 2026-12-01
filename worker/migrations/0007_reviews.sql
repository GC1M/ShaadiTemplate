-- Star reviews of ShaadiTemplate itself, shown on the home page (src/Reviews.tsx). They moved here from Firestore, so
-- every write goes through the Worker's checks and rate limits instead of open Firestore rules. A new review shows at
-- once (approved = 1); to hide spam, UPDATE reviews SET approved = 0 WHERE id = ... (or DELETE it).
-- ip is the salted hash of the network (ipOf), the same as blessings and reports.
CREATE TABLE reviews (id INTEGER PRIMARY KEY, stars INTEGER NOT NULL, name TEXT NOT NULL, text TEXT NOT NULL, ip TEXT NOT NULL, at INTEGER NOT NULL, approved INTEGER NOT NULL DEFAULT 1);
CREATE INDEX reviews_ip_at ON reviews (ip, at);
