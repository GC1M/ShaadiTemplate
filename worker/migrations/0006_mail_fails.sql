-- Nightly emails (the note of new replies, the deletion reminder) that failed in a row for this contact: most often an
-- address Resend refuses. At 3 the nightly jobs skip the contact, so a bad address stops taking a place in every run
-- and a share of the day's 100 emails; a sent email puts it back to 0. remind() and digest() in worker/src/index.ts.
-- ponytail: any failed send counts, so three nights of a Resend outage would skip everyone. After one, run
-- UPDATE contacts SET mail_fails = 0.
ALTER TABLE contacts ADD COLUMN mail_fails INTEGER NOT NULL DEFAULT 0;
