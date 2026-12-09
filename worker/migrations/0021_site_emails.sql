-- One-time emails to a couple about their own site, each sent at most once (finishSite and rsvpNudge in worker/src/index.ts).
-- finish_sent: the "finish your site" email, 2 days after publishing a site still without photos.
-- nudge_sent: the "remind guests who haven't replied" email, 14 days before the first function.
ALTER TABLE contacts ADD COLUMN finish_sent INTEGER NOT NULL DEFAULT 0;
ALTER TABLE contacts ADD COLUMN nudge_sent INTEGER NOT NULL DEFAULT 0;
