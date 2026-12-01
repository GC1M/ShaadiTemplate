-- The reviews that were in Firestore on 1 December 2026 (the approved ones; the public API can't read others), so the
-- home page shows the same reviews after the move. ip 'firestore' marks them: they count toward no network's limit.
INSERT INTO reviews (stars, name, text, ip, at) VALUES
(5, 'Anonymous', 'Made our engagement card in Gujarati in about 20 minutes. Switched it to English for our non-Gujarati friends and the design stayed exactly the same. Loved that.', 'firestore', 1795378928682),
(4, 'Rohan', 'Beautiful designs and easy to edit. I wish there were a few more Marathi wedding options, but the one I picked was perfect.”', 'firestore', 1795378973276),
(5, 'Riya', 'Finally a site with proper Ganesh cards that don’t look like clip art. The painted designs look like a real printed kankotri.', 'firestore', 1795379026122),
(5, 'Neha', 'Clean, fast and no clutter. Picked a card, filled in the details, and sent it to the family group the same evening.', 'firestore', 1795379092409),
(4, 'Anonymous', 'The cards look great on a phone. I’d love more color choices for each design. Still way better than the apps I tried before.', 'firestore', 1795379145687),
(5, 'Vikram Joshi', 'I don''t have a Hindi or Gujarati keyboard installed, so the built-in phonetic typing feature was huge for me. You just pick a ceremony template, replace the sample names and venue details, and download. Easily the cleanest and most respectful Indian invite tool I''ve come across online.', 'firestore', 1795379324912);
