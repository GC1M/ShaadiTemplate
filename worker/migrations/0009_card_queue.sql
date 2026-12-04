-- A card link that couldn't go out at once (the day's MAX_CARD_MAILS was used up, or the send failed) waits here for the
-- nightly run (cardQueue in worker/src/index.ts), which tries it once and then clears it either way. draft is the card's
-- draft code (its words), kept only until that try and never longer than 3 days; country picks the email's wording.
ALTER TABLE card_contacts ADD COLUMN draft TEXT NOT NULL DEFAULT '';
ALTER TABLE card_contacts ADD COLUMN country TEXT NOT NULL DEFAULT '';
