-- Sites still on a design's sample words (the editor's `leftovers`, src/site/SiteEditor.tsx). The editor sends the labels
-- of the boxes still holding sample words on every publish and save; the Worker can't tell, as it lacks the designs' demo text.
--   sample:         those labels joined by ", ", '' when none (an old tab sends nothing, which counts as none).
--   sample_warned:  when the warning email went out (0 = not yet); cleared by a save with none left.
-- A site that stays on sample words is warned at 5 days and hidden from guests at 7 with sites.hidden = 3 ("being
-- finished"; 1 is taken down, 2 is junk and deleted). The owner's edit link still works and a clean save unhides it (finishing() in src/index.ts).
ALTER TABLE sites ADD COLUMN sample TEXT NOT NULL DEFAULT '';
ALTER TABLE sites ADD COLUMN sample_warned INTEGER NOT NULL DEFAULT 0;
