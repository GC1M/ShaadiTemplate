-- Instagram comment giveaways (igGift): the one-time ST- codes set aside for one post (media = its shortcode, the part
-- after /reel/ or /p/ in its link). The Worker hands them out one per commenter, first come first served, and keeps who
-- got which. Rows are added by hand (doc/INSTAGRAM.md), never in a migration: the codes are as good as money.
CREATE TABLE ig_gifts (code TEXT PRIMARY KEY, media TEXT NOT NULL, user TEXT, comment TEXT, at INTEGER);
CREATE UNIQUE INDEX ig_gifts_user ON ig_gifts (media, user);
