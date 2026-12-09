-- Guests' own photos on a Premium site (guestPhotos in src/index.ts). The file lives in R2 as <slug>/g-<16 hex>.<ext>; a row
-- is hidden from the site until the couple approves it (approved = 1), or until upload when the couple turned on
-- sites.guest_auto ("show guest photos right away"). ip is the uploader's salted network hash, for the hourly limit.
CREATE TABLE guest_photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  file TEXT NOT NULL,
  name TEXT NOT NULL,
  ip TEXT NOT NULL,
  at INTEGER NOT NULL,
  approved INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX guest_photos_slug ON guest_photos (slug, at);
ALTER TABLE sites ADD COLUMN guest_auto INTEGER NOT NULL DEFAULT 0;
