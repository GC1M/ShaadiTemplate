-- Premium websites (₹49, paid on Razorpay; the owner switches it on: worker/README.md "Premium").
-- premium: 1 lifts the limits, hides the ShaadiTemplate footer and keeps the site after the wedding (expire() skips it).
-- pass: a password guests type before the site opens ('' = none). Kept as typed: the couple shares it with every guest
-- and sees it in the editor, so it is not a secret like the edit key.
-- guests: the couple's guest list, [{name, skip}] (skip: function link ids the guest is not invited to), for per-guest
-- links and "not replied yet". Only the edit key reads it.
ALTER TABLE sites ADD COLUMN premium INTEGER NOT NULL DEFAULT 0;
ALTER TABLE sites ADD COLUMN pass TEXT NOT NULL DEFAULT '';
ALTER TABLE sites ADD COLUMN guests TEXT NOT NULL DEFAULT '[]';
