-- How long a site stays after its last function: 5 days for every free site (existing ones too, the DEFAULT fills the
-- old rows), 90 once the ₹49 "Keep" plan is paid (setPlan in src/index.ts). Premium sites are never deleted, whatever
-- this says. expire(), remind() and the publish check read it per site.
ALTER TABLE sites ADD COLUMN keep_days INTEGER NOT NULL DEFAULT 5;
-- The Premium nudge in the nightly note (digest) goes out once at each step: 1 first replies, 2 twenty replies,
-- 3 fifty. nudged is the last step sent, so none repeats.
ALTER TABLE contacts ADD COLUMN nudged INTEGER NOT NULL DEFAULT 0;
