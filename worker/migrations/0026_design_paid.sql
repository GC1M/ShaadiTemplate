-- A paid website design (PAID_SITES) can be opened for guests with the design alone (DESIGN_PAISE, no Premium): 1 once paid.
ALTER TABLE sites ADD COLUMN design_paid INTEGER NOT NULL DEFAULT 0;
