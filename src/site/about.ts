// What each wedding website design's page says about it, and the gallery's own paragraphs. The same words are shown
// to visitors (under a sample's footer, WeddingSite.tsx, and on the gallery, Websites.tsx; both load this file on its
// own, so a couple's site and the app's main bundle never download it) and written into the static copy of each page
// for search engines (sitePages() in vite.config.ts). Each design's paragraphs are its own: what the site holds, how
// replies work, how its music works and who it suits. Keep every claim true to the design (designs.ts, bespoke/,
// public/microsites/).
import { DESIGNS, designIntro, designTour, type Design } from './designs'

export type Sections = [heading: string, paragraph: string][]

export const GALLERY_ABOUT: Sections = [
  [
    'What every wedding website has',
    'Every design carries the same core: the couple’s names, an invitation from the families, the story of how they met, each function with its date, time, a short note, directions and an add-to-calendar button, the venue on a map, an RSVP form and a wall of guest blessings. Other parts appear only when the couple fills them in: a letter about each of the pair, a “with best compliments from” list of relatives, a personal note, a line on where to stay, or a link to watch a function live for relatives who cannot travel. Anything left empty simply disappears rather than showing a blank, and the RSVP, the blessings and the save-the-date countdown can each be switched off.',
  ],
  [
    'How guests reply, and where you see it',
    'Guests reply on the site itself, with no sign-in. They type their name, choose the bride’s family, the groom’s or both, say whether they can come, tick the functions they will attend and set how many people are in their party, with a line for anything the hosts should know. A guest can come back later from the same phone and change the answer, and only the latest one counts. The couple opens their secret edit link to see the total coming, read every reply, type in the ones that arrived by phone or WhatsApp, and download the list as a spreadsheet. If they leave an email address, a daily note tells them when new replies or blessings arrive. For guests invited to only some functions, the editor makes a separate link for each function, which opens the same site showing only that function and only that choice in the form.',
  ],
  [
    'Music that starts on its own',
    'A couple can add background music: a sitar or Carnatic flute instrumental, a ready-picked part of a popular Hindi or Punjabi song, or any YouTube link with the seconds to loop. It starts by itself as the site opens. Phones and browsers often keep a page silent until the visitor does something, so where that happens it starts on the guest’s first tap or key press anywhere on the page, or on a scroll where the browser already allows sound. Nobody has to hunt for a play button, though there is always one to pause, and the music pauses when the guest switches to WhatsApp or another tab. Night Call, Comic Line and Forge Heart come with theme tracks of their own.',
  ],
  [
    'Choosing a design',
    'Two designs are painted scenes drawn just for this site: Mahal at Dusk, a palace with elephants and a curtain, and Diya Aangan, a haveli courtyard the guest lights by pulling a rope. The photo designs each start from a region and a ceremony, from a Rajasthani palace wedding and a Gujarati hast melap to an Anand Karaj in Amritsar, a Tamil muhurtham, a Goan church wedding and a nikah in Lucknow, with one plain modern design for couples who want none of that. The four themed designs, comic noir, a comic book, an engineered heart and a neon beach party, are for couples who want something playful. A sample only shows what a design was first made for: any couple’s words and photos can wear any design, and switching design in the editor keeps everything already typed.',
  ],
  [
    'What it costs, and how long it stays up',
    'There is no login, and most designs cost nothing. Diya Aangan, Mahal at Dusk, Rajwada Rose, Shehar Sketch and Peeli Gaadi cost ₹49 one time; guests can open them once paid. A finished site gets its own address to share, and it stays online until 5 days after the last function. Then it is deleted with its photos, replies and blessings, unless the couple keep it for 90 days (₹49) or forever with Premium (₹149). Couples who left an email get a reminder the day after the last function, so they can download their guest list or keep the site in time. Anyone with the link can open the site, but it is not listed by search engines.',
  ],
]

export const DESIGN_ABOUT: Record<string, Sections> = {
  rajwada: [
    [
      'What the royal site holds',
      'Once the carved doors swing open, the page runs in a fixed order. The names sit over the photograph with their Devanagari spelling beneath, then comes the invitation and a maroon scroll for each family, naming parents and grandparents the way an elder would want them named. A pair of decorated elephants flanks the save-the-date. The story hangs in frames that slide sideways, and the functions follow on cards topped with an arch, each with its date, time, a line of advice, directions and an add-to-calendar button. Further down are the venue with a button that opens maps, a “with best compliments from” scroll for chacha, bua and mama’s families, and a short list of things to note.',
    ],
    [
      'Replies from a long guest list',
      'The reply form sits over the Amer Fort courtyard under the question “Will you join us?”. A guest types a name, says whether they come from the bride’s side, the groom’s or both, and chooses between coming and sorry. Saying yes opens the list of functions, all ticked to begin with, so an aunt who will miss the Mehendi just unticks it, sets how many are in her party and adds a note such as an arrival time. When some guests are asked only to the reception, the couple sends them the reception’s own link, and the site opens with that function alone. Every reply lands in the couple’s editor, behind their secret edit link, with a running count of everyone coming.',
    ],
    [
      'The song behind the doors',
      'The sample plays the first part of In Lamhon Ke Daaman Mein from Jodhaa Akbar, which suits a palace setting. It begins as the site opens. Most phones hold sound back until the guest touches the screen, and on this design that first touch is usually the tap on the doors, so the song and the opening arrive together. A small pill in the corner pauses it, and it stops by itself when the guest switches to another app. Couples can keep the song, choose a different stretch of it, paste any YouTube song, or pick a sitar instrumental.',
    ],
    [
      'Who Rajwada Rose suits',
      'It was made with Rajput and Marwari families in mind, and anyone marrying in a fort, palace hotel or haveli in Jaipur, Jodhpur or Bikaner. The maroon and gold read as formal, so it carries a big guest list of elders well, and the family scrolls leave room for full honorifics such as Smt., Shri and Late Shri. A winter wedding with a baraat, pheras and a reception over three days fits its cards neatly. Rajwada Rose costs nothing to make your own, and the palace site stays up for guests until 5 days after the last function, when it is taken down with its photos and replies.',
    ],
  ],
  mandir: [
    [
      'A temple courtyard, section by section',
      'Behind the doors, Mandir Utsav puts the names over the Sun Temple photograph with the Gujarati spelling below. Each family gets a scroll naming the parents, and after the save-the-date comes something most designs here leave out: a short letter about each of the pair under “Meet the couple”, with a photo beside it. The story is laid out as polaroids scattered across the page, from a Navratri night to a proposal at a stepwell. Four functions follow on cards with a scalloped, temple-style arch, and the page ends with a live countdown to the hast melap.',
    ],
    [
      'Garba guests and pheras guests',
      'Over the peacock photograph, guests answer in under a minute: name, side, yes or no, which of the four functions, and how many people. Gujarati weddings often have a much longer list for garba night than for the pheras, and that is where per-function links help. Once the site is published, the editor gives each function its own link, so neighbours and colleagues asked only to the garba get a link that opens on that night alone, and their form offers only that night. Replies that come by phone can be typed in by the couple, so the count includes everyone, and the full list downloads as a spreadsheet for the caterer.',
    ],
    [
      'Adding music to a quiet sample',
      'This sample is silent, which some families prefer for a temple setting. Adding music is one choice in the editor: a sitar raga, or a YouTube link to a garba song or a bhajan, trimmed to the part worth looping. Once set, it starts as soon as a guest opens the site; where the browser keeps sound off until the guest acts, it starts with their first tap or key press. The pause button stays at the bottom of the screen, and the music pauses when the guest leaves the tab.',
    ],
    [
      'Who Mandir Utsav suits',
      'It is made for Gujarati families who want a site that feels like a mandir courtyard rather than a hotel ballroom. The sandstone and terracotta suit a daytime ceremony in the open, and the sample’s notes show how to warn guests about the afternoon sun and the buses from Ahmedabad. Couples who would like guests to know them, not only their parents, will use the letters, and the countdown suits a wedding that relatives have been waiting months for. Making Mandir Utsav your own is free, and the temple-courtyard site stays online until 5 days after the final function, so relatives can look back at the hast melap details for a few weeks.',
    ],
  ],
  'gulabi-bagh': [
    [
      'A folded card that opens into a garden',
      'Gulabi Bagh opens like a folded card. Its centre panel shows Ganesha, the invocation and the names in Devanagari above a “Tap to open” button, and that tap folds the side flaps away. Inside, the first photograph sits in a tall arch above the names. The save-the-date stays hidden until the guest taps it, with elephants either side. The story comes as chapter cards to swipe through, and all five functions sit on one timeline, from the ring ceremony to the pheras, so nobody mixes up which evening is which. There is a “with best compliments from” scroll, a personal note from the couple near the end, and a garden photograph beside the sign-off.',
    ],
    [
      'Five functions, five links',
      'The reply form is set over pink bougainvillea. A guest picks a side, says yes or no and, if yes, unticks any of the five functions they will miss before choosing a party size of up to eight. With this many events, per-function links matter: the haldi on the terrace might be for close family only, the sangeet for everyone. The editor lists a link for each function with a button to send it on WhatsApp, and the site opened from that link shows only that function. A guest whose plans change can reopen the site and press “Change your reply”; the couple’s list keeps only the newest answer.',
    ],
    [
      'Kalank, from the first tap',
      'The sample plays the Kalank title track, starting from a chosen point and looping just that stretch. It is set to begin as the site opens. On phones that block sound until a touch, the tap that unfolds the card starts it instead. The pause button sits at the bottom left, and the song goes quiet whenever the guest switches to another tab or app, staying paused until they press play again. A couple can swap it for any song on YouTube or one of the instrumentals in the editor.',
    ],
    [
      'Who Gulabi Bagh suits',
      'This is the design for a Punjabi or Delhi Hindu family with a long programme of ring ceremony, mehendi, haldi, sangeet and wedding over a few days at a hotel or farmhouse. The blush and sage feel softer than the royal designs, closer to a daytime garden party, and the sample’s notes on valet, flat shoes for the lawn and a play corner show the practical detail it was made to carry. Families who put Ganesha at the head of every card will like the emblem; if a couple’s own invocation does not name him, it drops off their site. Gulabi Bagh is free to use, and the garden site stays live until 5 days after your last function before it is deleted.',
    ],
  ],
  'kailash-vivah': [
    [
      'From the doors to the pheras',
      'A pair of carved temple doors with a gold trident seal fills the screen, and a tap swings them open onto a painted dawn behind Shiva and Parvati. Below, a Hindi invitation card names both sets of parents, a countdown banner ticks toward the wedding, and a save-the-date waits under a scratch-off layer for the guest to rub away. The bride and groom stand in carved frames, the five ceremonies sit on arched cards along a gold line, and the love story, a gallery of arches and venue cards with maps follow.',
    ],
    [
      'Replies for a five-day programme',
      'The RSVP sits on a framed maroon card above a wishes wall. A guest gives a name, says whether they will come and how many are in the party, and leaves a blessing. Haldi, Mehndi, Sangeet, the Vivah and the Reception each carry their own date, time and place, and the venue cards show a map for every address, so an aunt arriving from Delhi knows which lawn to look for on which evening.',
    ],
    [
      'Who Kailash Vivah suits',
      'It is made for a Hindu family that wants the invitation to feel like walking into a temple courtyard: maroon, gold and cream, Hindi lettering beside English, and Mahadev and Mata Parvati blessing the page. The long, slow scroll suits a wedding with several functions across a few days, and the families’ names and compliments close it. Kailash Vivah is free to use, and the site stays live until 5 days after your last function.',
    ],
  ],
  'lagna-marathi': [
    [
      'From the antarpat to the Lagna',
      'The site opens in the courtyard of an old Pune wada, with a turmeric-yellow antarpat held between the guest and the couple; one tap lowers it. Scrolling walks through the Lagna mandap and up to four rituals of the day, a tap showers akshata, and another ties the mundavalya. The date sits under a paithani silk that a tap lifts to show the muhurat, the Shaka date and a countdown.',
    ],
    [
      'Replies for every function, in Marathi too',
      'The reply form and the blessings book open from the page. Each function can carry its name in Marathi beside the English, the blessing painted on the antarpat is the couple’s own line, and the closing blessing is a box of its own. The sample is a three-day Pune wedding: Sakharpuda and Kelvan, Haldi, Lagna and Reception.',
    ],
    [
      'Who Wada Lagna suits',
      'It is made for a Maharashtrian family that wants a traditional Lagna invitation with the Ganesh invocation, paithani colours and Marathi beside English. It plays a sitar raag unless you pick your own song. The site stays live until 5 days after your last function.',
    ],
  ],
  'padharo-rajwada': [
    [
      'From the haveli doors to the lake',
      'The site opens on a carved haveli doorway hung with marigold torans; one tap swings the doors open onto Lake Pichola at dusk, where a tap floats a diya. The date sits under a mirror-work cloth that a tap lifts to show the Shaka date and a countdown. A 3D chaupar board follows: each tap throws the cowries and a brass token hops to the next celebration.',
    ],
    [
      'Replies, safas and a kathputli',
      'The reply form and the blessings book open from the page. Each function can carry its name in Hindi beside the English, a turban re-ties itself in each dress-code colour, and a kathputli puppet says the lines you write, one per tap. The sample is a four-day Udaipur wedding: Ganesh Puja, Mehendi, Sangeet, Baraat and Pheras.',
    ],
    [
      'Who Padharo Rajwada suits',
      'It is made for a Rajasthani family, or anyone marrying in a palace or haveli, that wants a royal invitation with a welcome in Marwari or Hindi. It plays a song from Jodhaa Akbar unless you pick your own. The site stays live until 5 days after your last function.',
    ],
  ],
  'sagai-ring': [
    [
      'From the ring box to the rooftop',
      'The site opens on a velvet ring box on a rosewood table at night; one tap lifts the lid on the ring. Scrolling moves onto a rooftop terrace under string lights through the chapters of your story, where a tap on the glasses makes a toast. A phone then shows your news as a chat, one bubble per tap, and the date sits under gold foil with a countdown.',
    ],
    [
      'An honest version, and replies',
      'An Honest version button flips the page between the polite wording and a teasing one you write, line for line; leave the honest lines empty and the button goes away. The reply form and the blessings book open from the page. The sample is a Mumbai terrace engagement: a ring ceremony, then dinner and dancing.',
    ],
    [
      'Who Sagai Ring suits',
      'It is made for an engagement or ring ceremony with a modern, playful feel, for a couple who would rather send a text than a formal card. It plays a romantic film song unless you pick your own. The site stays live until 5 days after your last function.',
    ],
  ],
  'jodi-quiz': [
    [
      'From the camera to the quiz',
      'The site opens on a cafe table at golden hour; one tap on the camera fires a flash and a polaroid develops into your names, date and city. Your invitation and the two families follow, then a quiz about the two of you: up to six questions you write, each answered with one tap that shows what really happened, and a score card guests can share.',
    ],
    [
      'A chapter only family can open',
      'A sealed envelope holds a family-only chapter with the family schedule, seating and a note from the parents, which opens with a code you share in the family group or a link that carries it. The code only hides the chapter; it does not make it secret. The reply form and the blessings book open from the page. The sample is a four-day Bengaluru wedding.',
    ],
    [
      'Who Jodi Quiz suits',
      'It is made for a city couple who want guests to play along, with a relaxed cafe feel. It plays a Carnatic flute melody unless you pick your own song. The site stays live until 5 days after your last function.',
    ],
  ],
  'udaan-goa': [
    [
      'From the boarding pass to the beach',
      'The site opens on a table with a boarding pass printed with the guest’s name; one tap tears off the stub, and the view flies through a plane window down onto a Goan beach at sunset with a countdown to boarding. A split-flap departures board lists every function by day, and each tap flips it on.',
    ],
    [
      'A passport stamp for every function',
      'Each function is a passport page that gets stamped on a tap, with its time, place, gate, directions and a calendar entry, and what to wear on the back. A suitcase opens to clothes in each function’s colours, beside packing tips. The flight number, gates, stamps and the words on the pass are all yours to change. The sample is a three-day beach wedding in North Goa.',
    ],
    [
      'Who Udaan Goa suits',
      'It is made for a destination wedding, in Goa or anywhere guests travel to, with a light, playful feel. The reply form and the blessings book open from the check-in ticket. It plays a film song unless you pick your own. The site stays live until 5 days after your last function.',
    ],
  ],
  'baraat-drive': [
    [
      'From the street to the wedding gate',
      'The site opens on a lit Delhi street with the baraat’s flower-decked vintage car; one tap starts it, and it drives itself to the wedding gate in about ten seconds, with an optional tap to either side to steer past a rickshaw, a cow and a dhol cart and collect flowers. A Skip button is always there. The gate board carries your names and date, and the doors open onto the invitation.',
    ],
    [
      'Your names on the street signs',
      'The gate board, the number plate and every shop sign along the street are yours to rewrite, in English and Hindi. A gold-foil card hides the muhurat and a countdown, each function has its directions and a calendar entry, and the reply form and the blessings book open from the page. The sample is a three-day New Delhi wedding.',
    ],
    [
      'Who Baraat Drive suits',
      'It is made for a North Indian family that wants a fun, playful invitation guests will play and share. It plays a Punjabi film song unless you pick your own. The site stays live until 5 days after your last function.',
    ],
  ],
  'nikah-noor': [
    [
      'From the lanterns to the Nikah',
      'A 3D courtyard of lanterns opens the site, and a tap on the gate leads in. Scrolling carries the guest past a thread that draws itself through up to four moments of the couple’s story. The save-the-date is a card to scratch or tap, and a countdown runs to the Nikah. Each function is a card that turns over for what to wear, directions and a calendar entry.',
    ],
    [
      'Replies for Mehndi, Nikah and Walima',
      'The reply form and the blessings book open from the page. The functions can carry their names in Urdu or Arabic script beside the English, and the closing dua is a box of its own. The sample is a three-day Hyderabad wedding: Mehndi, Nikah after Asr and a Walima dinner.',
    ],
    [
      'Who Noor Nikah suits',
      'It is made for a Muslim family that wants a calm, lantern-lit invitation with the Nikah at its centre, white and ivory for the day, and Urdu or Arabic script beside English. It also shows the Hijri date for the Nikah. The site stays live until 5 days after your last function.',
    ],
  ],
  'mandap-vivah': [
    [
      'From the havan to the seven pheras',
      'A lamp-lit gate opens onto a mandap on a river ghat, with a havan whose flames flare at a tap. Scrolling walks through the seven pheras, each with its Sanskrit line and its meaning in English. The date is a card to scratch or tap, with a countdown to the muhurat.',
    ],
    [
      'A page that changes colour for each function',
      'Haldi, Mehndi and Sangeet, Baraat and Pheras, and the Reception each sit on their own tab and take their own colours, with what to wear and a swatch strip, directions and a calendar entry. The reply form and blessings book open from the page.',
    ],
    [
      'Who Ghat Mandap suits',
      'It is made for a North Indian Hindu family planning a destination wedding by a river, such as Rishikesh or Haridwar, that wants the pheras to be the heart of the site. The Ganesh shloka at the foot is a box you can change. The site stays live until 5 days after your last function.',
    ],
  ],
  'goan-chapel': [
    [
      'From the bell rope to the first dance',
      'The site opens on a hillside chapel in Goa. A tap on the bell rope rings the bell and reveals the date, and a countdown runs to the Nuptial Mass. Below, a seaside reception section, a venue card and a reply form follow.',
    ],
    [
      'Roce, Mass and Reception',
      'Each function is a card that turns over for what to wear, swatches, directions and a calendar entry. A line under each name, such as the coconut-milk blessing of the Roce, is a box you can rewrite. The monogram initials follow your names.',
    ],
    [
      'Who Chapel by the Sea suits',
      'It is made for a Goan or Mangalorean Catholic family marrying in a village chapel, with a Roce the day before and a seaside reception. Soft pastels and a bell make it quieter than the other designs. The site stays live until 5 days after your last function.',
    ],
  ],
  'anand-karaj': [
    [
      'From the palla to the rings',
      'The site opens on a courtyard at morning. A tap joins the two rings, which carry the couple’s names and date, and a countdown runs to the Anand Karaj. The four Laavan are given as short plain-English paraphrases, with no Gurmukhi script and no images of the Gurus.',
    ],
    [
      'Chunni, Maiyan and Anand Karaj',
      'Each function is a card that turns over for what to wear, with a note on covering the head, directions and a calendar entry. The reply form and blessings book open from the page, and the sample is a four-day Amritsar wedding.',
    ],
    [
      'Who Anand Karaj suits',
      'It is made for a Sikh family that wants a quiet, soft-coloured invitation without sacred imagery on the screen. The wording of the Laavan lines is best checked with your family or granthi before you publish. The site stays live until 5 days after your last function.',
    ],
  ],
  'shubho-biye': [
    [
      'From the banana leaves to the sindoor',
      'The site opens on a courtyard of potted plants and brass at a North Kolkata rajbari. A tap leads in, and scrolling passes the shubho drishti, mala badal, saat paak and sindoor daan on the wedding card. The date is a card to scratch or tap, with a countdown to the lagna.',
    ],
    [
      'Aiburobhat to Bou Bhaat',
      'Each function can carry its name in Bengali beside the English, and turns over to show what to wear, swatches, directions and a calendar entry. The reply form and blessings book open from the page.',
    ],
    [
      'Who Rajbari Biye suits',
      'It is made for a Bengali family with a programme that runs from the aiburobhat lunch to the bou bhaat dinner, and a wedding at a family house or heritage venue. The Bengali lines are best proofread by a family member before you publish. The site stays live until 5 days after your last function.',
    ],
  ],
  'telugu-muhurtham': [
    [
      'From the jasmine curtain to the mangalsutra',
      'The site opens on a gate of banana stems, mango leaves and palms on a beach, hung with a curtain of jasmine strings. One tap parts it onto a pavilion at sunset, where a tap on a brass lamp makes it flare and scrolling walks into the hall. Further down, a 3D dais lets a guest lower the silk cloth, shower turmeric rice and watch the mangalsutra tied. A gold thread draws itself through up to four moments of the couple’s story.',
    ],
    [
      'Replies for a four-day programme',
      'Each function is a card that turns over to show what to wear, with colour swatches, a directions button and an add-to-calendar button. The save-the-date is covered in turmeric powder that a guest rubs away, or taps once, to reveal the muhurtham date and a live countdown. The reply form and blessings book open from the page, and answers reach the couple like on every design.',
    ],
    [
      'Who Muhurtham by the Sea suits',
      'It is made for a Telugu family that wants the invitation to carry Telugu script beside English: the names, each function’s name and the closing shloka can all be written in Telugu. The seaside, lamp-lit mood suits a night muhurtham on a beach or garden, and the site stays live until 5 days after your last function.',
    ],
  ],
  'neel-kamal': [
    [
      'From the aarti to the pheras',
      'Past the doors, the couple’s names glow over the river at dusk, followed by an invitation that begins with the grace of Mahadev. Each family’s scroll names parents and grandparents. The save-the-date stays covered until tapped, a small surprise that suits the dark page. The story moves as swipeable chapter cards, and the four functions, Tilak, Haldi, a Ganga Aarti watched from a boat and the Vivaah, lie on a timeline with directions and calendar buttons. Relatives sending their compliments get a scroll, the couple’s own note sits near the end, and boats moored at the ghat close the page.',
    ],
    [
      'Replies for the ghats and the boat',
      'Guests reply over a photograph of boats gathered at Dashashwamedh Ghat. The form asks for a name, whose family they belong with, and whether they can come; a yes shows the four functions to tick and a counter for the size of the party. A free line takes anything else, which is where a guest mentions a late train or an elderly parent who cannot manage the ghat steps. For the boat aarti, where places are limited, the couple can send that function’s link only to the people on the boat. Replies collect in the couple’s editor with each guest’s functions and numbers, and a couple who gave an email gets a daily note when new ones come in.',
    ],
    [
      'Sound by the river',
      'The sample uses a stretch of the Kalank title track, though a couple marrying in Kashi might choose a shehnai piece or a bhajan from YouTube instead. Whatever is chosen tries to play the moment the site loads, and phones that wait for a touch start it on the guest’s first tap, usually the doors. It pauses on its own when the guest flips to WhatsApp to answer the family group, and the button at the bottom of the screen pauses or resumes it at any time.',
    ],
    [
      'Who Neel Kamal suits',
      'Neel Kamal is for families from Banaras, Purvanchal and Bihar, Shiva devotees, and couples marrying at a ghat-side hotel. The indigo page looks best opened after dark and carries an evening wedding by the river well. The sample’s notes cover boats from the hotel jetty, e-rickshaws in the narrow lanes and modest dress for the aarti, the questions out-of-town guests ask about Varanasi. A tilak, central to weddings in the region, sits naturally at the top of its timeline. There is no fee for Neel Kamal, and the Ganga-night site remains online until 5 days after the last ceremony, then goes away with every reply and blessing.',
    ],
  ],
  pichola: [
    [
      'A short site for a lake at night',
      'Pichola Nights keeps things brief. Past the doors, the names float over the water with the Devanagari spelling below, then a one-line invitation and the two family scrolls. After the save-the-date, the couple’s story hangs in frames, and three functions, a mehendi on the lawns, a haldi in the courtyard and pheras by the water, sit on arch-topped cards. The venue returns with the lake photograph and a button for maps, followed by the reply form, guest blessings and a few things to note before the closing thank-you.',
    ],
    [
      'RSVP for a destination wedding',
      'A couple walking a tree-lined road forms the backdrop for “Will you join us?”. Guests fill in their name, their side, the functions they will attend and how many are coming, plus an optional note. For a destination wedding the note line earns its keep, since guests use it for flight times, and the sample’s notes promise cars at the airport for every flight. After sending, the guest sees a line such as “See you in Udaipur” with their party size, and can change the reply later from the same phone. In their editor the couple sees each party’s size and notes, and can download the whole list.',
    ],
    [
      'A slower song',
      'The second part of In Lamhon Ke Daaman Mein plays on the sample, a gentler stretch of the song that suits the lake. It is set to begin once the page loads, and if the phone holds sound back, the guest’s first tap, normally on the doors, sets it going. It stays out of the way: one small button to pause, and silence as soon as the guest switches tabs. Couples can pick a different YouTube song, set where it starts and ends, or have no music at all.',
    ],
    [
      'Who Pichola Nights suits',
      'It suits a destination wedding in Udaipur or any lakeside palace hotel, where most guests travel and the programme is small. The kohl and gold page reads like evening, so it pairs well with sunset pheras and dinner on the lawns. Because everything is set in one serif face without flourishes, long names and formal lines stay easy to read, and families who want a calm, elegant site rather than a busy one will find it restrained. Pichola Nights is free, and the lake-palace site stays up until 5 days after the final function, long enough for guests who stayed on in Udaipur to find the photos.',
    ],
  ],
  phulkari: [
    [
      'Bright panels from Jaago to doli',
      'When the doors open, the first photograph sits beside a cream panel carrying the names in bold Rozha One, with the Gurmukhi spelling underneath. The invitation begins with Waheguru’s grace, and the family scrolls name the parents as Sardar and Sardarni. The story hangs in frames to slide through. The functions, a Jaago, the Anand Karaj and the reception, sit on arch cards with times, notes, directions and calendar buttons. After the venue, reply form and blessings, a list of things to note covers head coverings, langar and the February cold.',
    ],
    [
      'Replies from Punjab and abroad',
      'Real phulkari embroidery sits behind the reply form. A guest gives a name, picks the bride’s family, the groom’s or both, says whether they will come and ticks the functions. Many Punjabi families invite the whole mohalla to the Jaago and a smaller circle to the gurdwara, so the editor’s separate link per function is useful: a guest who opens the Jaago link sees only the Jaago and replies only for it. Relatives in Canada or the UK see each function’s time on their own clock next to the India time. The couple checks replies in the editor and can add the ones that came over the phone.',
    ],
    [
      'Uchiyaan Dewaraan on the sample',
      'The sample plays Uchiyaan Dewaraan from Baari 2, trimmed to a short loop. It starts on its own when the site opens; on phones that keep sound off until a touch, it starts on the guest’s first tap, which here is usually the doors. The small button at the bottom pauses it, and switching to another tab pauses it too. Couples can paste any song from YouTube, a folk boli or a favourite from a Punjabi film, and choose the seconds to loop.',
    ],
    [
      'Who Phulkari Mela suits',
      'Phulkari Mela is made for Sikh and Punjabi families planning an Anand Karaj, in Amritsar, Ludhiana, Jalandhar or anywhere with a gurdwara and a lawn for the reception. The rani pink and saffron suit a lively family that wants the site to feel like a mela, and the notes show the gurdwara etiquette some guests need to be told. NRI couples coming home to marry will find the time-zone line and WhatsApp sharing handy for relatives on both continents. Phulkari Mela is free to make yours, and the site keeps running until 5 days after the last function, after which it is removed.',
    ],
  ],
  kovil: [
    [
      'Under the gopuram',
      'Beneath the temple tower, the couple’s names are set in Marcellus and again in Tamil script. The invitation and the two family scrolls come next, then the save-the-date and the story in hanging frames. The functions, the Nichayathartham, the early Muhurtham and the reception, sit on arch-topped cards on a maroon panel, and the Muhurtham card makes the 7:15 am start plain. The venue, reply form, blessings and a short list of notes follow, and the page closes with a thank-you over the gopuram.',
    ],
    [
      'Morning muhurtham, evening reception',
      'Jasmine strings sit behind the reply form. A guest gives a name, chooses the bride’s or groom’s family or both, and says yes or no. On a yes they tick the functions they will attend and set the number of people, from one to eight, with room for a note such as “arriving the night before”. Since some guests come only for the evening, the couple can see at a glance in the editor who replied for the muhurtham as well as the reception, and can send reception-only guests the reception’s own link. Relatives in Singapore or the US also see each time on their own clock, so they know when the muhurtham falls for them.',
    ],
    [
      'Silent until you choose',
      'There is no music on this sample, so the page opens quietly. A couple who wants some can add the Carnatic flute piece in Raag Mayamalavagowla from the editor, or paste a nadaswaram recording or a film song from YouTube. Once added, it starts as the site loads, or on the guest’s first tap or key press if the browser keeps sound off until then, with a button to pause and an automatic pause whenever the guest leaves the tab.',
    ],
    [
      'Who Kovil Gold suits',
      'Kovil Gold suits Tamil families and other South Indian weddings held in a temple town or a heritage hotel. The maroon and turmeric gold recall Kanjivaram silk and temple lamps, and the layout handles a dawn muhurtham followed by an evening reception without fuss. Families sending the link to many elders will like that the notes can explain dress, footwear at the mandapam and timings plainly. Kovil Gold costs nothing, and the temple site stays online until 5 days after the last function, covering the muhurtham, the reception and a few weeks of thank-yous.',
    ],
  ],
  'sage-lace': [
    [
      'From the Roce to the first dance',
      'Below the church photograph, the names are written in a flowing script hand on ivory. The invitation is one plain line from the couple and their families, followed by a scroll for each side naming Mr. and Mrs. as parents. Three chapters of the story hang in frames, from choir practice to a proposal on the Chapora rocks. The functions are a Roce at the bride’s home, the Nuptial Mass and a reception on the beach, each on an arch card with the time, a note, directions and a calendar button. The venue, reply form, blessings and things to note follow before a thank-you over the basilica.',
    ],
    [
      'Replies, shuttles and seating',
      'The reply form sits over Chapora bay just after sunset. Guests enter a name, say which family they are with or both, and choose whether they can come. A yes shows the three functions and a party counter, and the note line suits Goan practicalities, like a seat on the shuttle from Panjim. The Roce is often for family and close friends, so the couple can give it its own link and keep it off the main invitation. In the editor they see each reply, add the ones received by phone, and download the list as a spreadsheet before the site comes down 5 days after the last function.',
    ],
    [
      'A hymn or the first-dance song',
      'The sample has no music, leaving the choice to the couple. They might paste a YouTube link to a hymn or to the song for their first dance and mark the part to loop. Once a song is set, it starts as the site opens, or on the guest’s first tap or key press where the phone blocks sound. A button pauses it, and leaving the tab pauses it as well.',
    ],
    [
      'Who Sage and Lace suits',
      'Sage and Lace is for Goan Catholic, Mangalorean, Malayali Christian and other church weddings. Because the sample has no invocation and no second script, it also works for a registered marriage followed by a party, or a beach wedding with no religious ceremony. The ivory and sage are calm and suit a morning mass and an evening by the sea, and a couple whose guests are mostly friends will find its plain English tone fits. Sage and Lace is free for any couple to use.',
    ],
  ],
  noor: [
    [
      'Arches, scrolls and three functions',
      'Once the doors part, the names appear in Amiri with the Urdu spelling below them. The invitation speaks of Allah’s grace and the families’ duas, and each family scroll uses Begum and Janab for the parents. Three chapters of the story hang in frames, from a shared library book to the rishta. The functions are a Mehendi in the garden, the Nikah after Asr and the Walima, on arch cards with time, note, directions and an add-to-calendar button. The venue, reply form, blessings and notes follow, and a thank-you over the Imambara photograph ends it.',
    ],
    [
      'Replies for the nikah and walima',
      'The Imambara arches return behind the reply form. Guests type a name, choose a side and say yes or no; on a yes, they tick the Mehendi, Nikah or Walima and set how many will come. The walima is often the largest gathering, and a family that asks some guests only to it can send them the Walima’s own link, which shows just that function and its reply. The downloaded list, with each party’s functions and size, helps the families plan seating, including separate seating for men and women where they keep it. Replies taken by phone can be added in the editor too, and guests from both families can leave duas on the blessings wall, which every visitor sees.',
    ],
    [
      'Music, or none',
      'The sample plays the first part of In Lamhon Ke Daaman Mein. Some families prefer no music at a nikah, and the editor lets a couple remove it or choose a qawwali from YouTube instead. When music is set it begins as the site opens, falls back to the guest’s first tap where the phone blocks sound, can be paused from the button at the bottom, and pauses whenever the guest switches tabs.',
    ],
    [
      'Who Noor Mahal suits',
      'Noor Mahal is meant for Muslim families planning a nikah and walima, especially in Lucknow and Awadh, Hyderabad or Bhopal, where the arches and emerald feel at home. Amiri was drawn for Arabic and Urdu, so Urdu names sit properly beside the English ones. The dark page suits an evening walima in a hotel ballroom, and the sample’s notes show how to mention separate seating and the hour dinner is served. Noor Mahal is free, and the site stays up until 5 days after the walima or whichever function comes last.',
    ],
  ],
  'shehar-sketch': [
    [
      'A sketchbook instead of photographs',
      'Shehar Sketch is drawn, not photographed. It comes from the same sketchbook as the Shehar Sketch save the date and wedding invitation: black ink on cream paper, with only the couple, the marigolds and the flowers in colour. Guests first see a pair of tall wooden doors on a quiet street, drawn in ink, with a deep blue seal and the couple’s initials between them. A tap opens the doors onto the couple in a red lehenga and an ivory sherwani at a marigold mandap, beside a paper panel with the names in Marcellus and a flowing hand. Couples who have pre-wedding photos can put them in any frame, and every frame they leave empty keeps its drawing.',
    ],
    [
      'Every function with its own drawing',
      'Each function on the sample has a small sketch of its own: a brass bowl of marigolds for the haldi, a mehendi cone beside a hennaed hand, a dholak and dandiya sticks for the sangeet, and a garlanded vintage car for the wedding. An old haveli gate under an arch of flowers holds the venue and its map, a city street with lanterns sits behind the reply form, and birds cross an open sky behind the blessings. Dates are set in the ink blue of the cards, so the site, the save the date and the invitation read as one set.',
    ],
    [
      'Music and replies',
      'The sample plays a part of In Lamhon Ke Daaman Mein, which starts on its own as the site opens, or on the guest’s first tap where the phone keeps pages silent. A couple can pick a sitar or flute instrumental instead, or any YouTube song with the seconds to loop. Guests reply on the site with their name, side, the functions they will attend and how many are coming, and the couple reads every reply from their edit link.',
    ],
    [
      'Who Shehar Sketch suits',
      'It suits a couple who sent the Shehar Sketch save the date or invitation and want the website to match, and anyone who would rather have a drawn, light page than a wall of photographs. The sample is a Hindu wedding at a haveli near Jaipur with four functions, but nothing in the drawings ties it to one region or ceremony, and the names can be written again in any script on the opening screen.',
    ],
  ],
  'peeli-gaadi': [
    [
      'A painted road instead of photographs',
      'Peeli Gaadi is painted, not photographed. It comes from the same miniature as the Peeli Gaadi save the date and wedding invitation: a cream sandstone road between palm trees and teal flower beds, with a yellow painted taxi and the couple in colour. Guests first see the opening doors, then the couple in a red lehenga and an ivory sherwani with a pink turban beside the taxi, next to a paper panel with the names in Gilda Display and a flowing Allison hand. Couples who have pre-wedding photos can put them in any frame, and every frame they leave empty keeps its painting.',
    ],
    [
      'Every function with its own painting',
      'Each function on the sample has a small painting of its own: a brass bowl of marigolds for the haldi, a mehendi cone beside a hennaed hand, a dholak and dandiya sticks for the sangeet, and a garlanded yellow taxi for the wedding. A carved sandstone haveli gateway holds the venue and its map, a quiet palm road sits behind the reply form, and the gateway seen from above sits behind the blessings. Pages are the deep palm green of the flower beds with marigold gold dates, so the site, the save the date and the invitation read as one set.',
    ],
    [
      'Music and replies',
      'The sample plays a part of In Lamhon Ke Daaman Mein, which starts on its own as the site opens, or on the guest’s first tap where the phone keeps pages silent. A couple can pick a sitar or flute instrumental instead, or any YouTube song with the seconds to loop. Guests reply on the site with their name, side, the functions they will attend and how many are coming, and the couple reads every reply from their edit link.',
    ],
    [
      'Who Peeli Gaadi suits',
      'It suits a couple who sent the Peeli Gaadi save the date or invitation and want the website to match, and anyone who likes a painted, warm page more than a wall of photographs. The sample is a Hindu wedding at a seaside estate near Alibaug with four functions, but nothing in the paintings ties it to one region or ceremony, so it works for a Gujarati, Marathi, Punjabi or Tamil family alike.',
    ],
  ],
  'ink-linen': [
    [
      'Nothing between guests and the photos',
      'Ink and Linen strips the page back to black type on white. After the doors, a photograph sits beside a white panel with the names in Gloock. The sample has no second script and no invocation, just the invitation line, two family scrolls with the parents’ first names, the save-the-date and the story in frames. The functions, a sangeet, the garden wedding and a dinner, sit on simple arch cards. The venue, reply form, blessings, a few notes and a thank-you over the opening photograph complete it.',
    ],
    [
      'Replies from friends near and far',
      'The reply form appears over two people under a tree at sunset. A guest’s answer takes a name and four choices: side, yes or no, functions and party size. The note field is where friends mention a vegetarian meal or a late arrival, and with a smaller guest list the couple can read every one in the editor. For a sangeet meant only for close friends, the couple sends that function’s link to just those people. Guests abroad see each time on their own clock beside the Delhi time, and the calendar button puts it in their phone.',
    ],
    [
      'Your own song',
      'Uchiyaan Dewaraan plays on the sample, cut to a short stretch, but couples here often want something of their own. Any YouTube link works: paste it, choose the seconds to loop, and the site plays it from the moment it opens, or from the first tap where the phone blocks sound until then. A plain “Pause our song” button sits at the bottom left, and the song stops when the guest leaves the page for another tab.',
    ],
    [
      'Who Ink and Linen suits',
      'It suits a modern couple who want their own photographs to carry the site, and a small garden, courtyard or registered wedding with a short guest list. With no religious motif and no regional colour, it works for interfaith and inter-community couples and for families who would rather keep the site neutral. Good photographs matter more here than on the ornate designs, so it is best for couples who have had a pre-wedding shoot. It also reads well for older guests, since black on white is the clearest contrast on a phone held in daylight. Ink and Linen is free to make your own, and the site stays online until 5 days after your last function, then it is deleted along with the photos.',
    ],
  ],
  mahal: [
    [
      'From the palace to the blessings',
      'Under the painted palace sit the names, joined by “weds”, the date and city, and a countdown ticking toward the wedding. Further down comes the invitation card, with a painted Ganesha above the invocation when the invocation names him, a toran across the top, and each family’s line with “Daughter of” and “Son of” set apart as on a printed card. The haldi, mehendi, sangeet, wedding and reception each get their own painted icon, and any other function gets a diya; they bob in a zigzag with dates, times, notes, a calendar button and directions. Then come the story, a photo gallery, a “Things to Know” block with the venue and the reply-by date, the compliments, the RSVP and the blessings.',
    ],
    [
      'Six functions, one reply form',
      'The reply form sits beneath a painted toran, and “Things to Know” links straight down to it. It asks what every design on the site asks: a name, the bride’s side, the groom’s or both, coming or not, which of the six functions, and how many people. Six functions is a lot to send to everyone, so the couple can share separate links, the Sagan link to the elders and the reception link to colleagues, each opening the site with only that function and only that tick box. Replies, including any noted by phone, gather in the couple’s editor with a total head count and a download button.',
    ],
    [
      'Music over the painted dusk',
      'The sample plays the second part of In Lamhon Ke Daaman Mein. It starts as the site opens; where a phone waits for a touch, the first tap or key press starts it, and a scroll does too on browsers that already allow sound for the site. A button pauses it at any time, and if the guest switches to WhatsApp or another tab it pauses so they are not left with music playing in the background.',
    ],
    [
      'Who Mahal at Dusk suits',
      'It is for the grandest weddings: a Rajput or Mewari family, or anyone marrying at a palace hotel in Udaipur, Jodhpur or Jaipur, with a full programme from haldi to reception. The painted scenes make the site an event in itself, which suits families who want guests to remember the invitation. It asks for a little more scrolling than the photo designs, so it rewards a guest with a minute to enjoy it, and the gallery takes a couple’s own photos alongside the art. Mahal at Dusk is free to make your own, and the painted palace stays online until 5 days after the last function.',
    ],
  ],
  aangan: [
    [
      'Inside the lit courtyard',
      'Once the courtyard is lit, the names, the date and the venue appear one after another, and a lotus waits to be tapped to go in. A guest who cannot manage the rope is not left in the dark: a tap, a short tug or the Enter key lights it too. Inside, the invitation sits in a painted arch with each family’s line. Every function scroll carries a painted icon for the mehendi, haldi, sangeet, wedding, reception or vidaai, with buttons for the calendar and directions. After the couple and the gallery wall, a section on the venue gives where to stay and the notes, before the RSVP, blessings, compliments and a closing with the couple’s names.',
    ],
    [
      'Replies under the night sky',
      'The reply form is set under a royal night sky. Guests give a name, choose a side, say yes or no, tick the functions they will come to and set the size of their party, with a line for notes. The sample’s stay line asks out-of-town guests to give their arrival time in the reply, and that note field is where it goes. A haveli wedding with a vidaai at the gate and a reception on the terrace often has different guests for each, so the editor gives each function a link of its own that opens the site with just that function. The couple sees replies in the editor and gets a daily email of new ones if they left an address.',
    ],
    [
      'Music with the diyas',
      'The first part of In Lamhon Ke Daaman Mein plays on the sample, looping. The site tries to start it as soon as it opens; on most phones sound has to wait for a touch, and here the pull on the rope usually provides it, so the music arrives with the diyas. There is a pause button at the bottom, and the music stops when the guest leaves for another tab or app. A couple can pick another song, set the seconds to loop, or choose an instrumental.',
    ],
    [
      'Who Diya Aangan suits',
      'Diya Aangan suits a wedding in a haveli or heritage home, in Jaipur’s walled city, Shekhawati or Jodhpur, and families who love lamplight, folk singers and courtyard gatherings. The dark page and jewel-toned art feel warm at night, matching an evening sangeet and pheras by a courtyard fire. Families with grandparents, cousins and children at every function will like how it moves: one gesture to begin, then plain scrolling. A couple without many photos can switch its gallery off. Diya Aangan is free, and the courtyard site keeps its lamps lit until 5 days after the final function, when it is taken down.',
    ],
  ],
  nightcall: [
    [
      'Scene by scene',
      'Night Call is built as a run of full-screen scenes, with rain falling across a fixed sky above them. After the title and the searchlight, which throws two linked wedding rings onto the clouds, the save-the-night scene names the couple and lists every function with its day, time, a line about it and a directions link, then counts down to the wedding. Below the scenes, “Awaiting your presence” names both families, a letter from the families follows, then things to note, the venue with buttons to reply and to leave a blessing, the families sending their compliments and, in the sample, a short “Before you ask” on parking, children and gifts. Long names shrink to fit the title card, so a couple with long names keeps the look.',
    ],
    [
      'Answering the call',
      'The reply button on the venue screen opens the site’s RSVP form over the comic page, the same form every design uses: name, which family, coming or not, the functions, party size and a note. Closing it brings the guest back to the scene they were on. Replies reach the couple exactly as on the other designs, in their editor with a running total, and separate links per function still work, so a guest invited only to the reception sees only the reception on the save-the-night card and in the form.',
    ],
    [
      'Theme music',
      'Night Call comes with theme music, a short part of a theme that plays from YouTube, starting as the page loads. Browsers that block sound until a guest acts get it on their first tap, click, key press or scroll anywhere on the page. A small button pauses it, and it also pauses when the tab is hidden. On this sample the YouTube player shows in a small card in the corner. A couple can keep the theme, switch to a song of their own from YouTube, or turn music off in the editor.',
    ],
    [
      'Who Night Call suits',
      'It is for couples who love old detective films and rainy-night city photographs, and for a city wedding, a sea-facing hotel in Mumbai or a rooftop anywhere, that runs late into the night. Underneath the comic look it keeps a traditional base: an invocation, a formal invitation from both sets of parents and haldi, mehendi and sangeet in the programme, so elders get what they expect while friends get the show. Night Call is free to make yours, and the noir site stays online until 5 days after the last function, then fades out for good.',
    ],
  ],
  webline: [
    [
      'Page by page through the issue',
      'Each part of the wedding is a page of the issue. “The leads” introduces the couple, the next pages tell how they met and how the question was asked, a splash page announces two families becoming one big team, and the functions page lists every event with its time, place and a directions link. “Countdown to the vows” ticks toward the wedding, “A note from home” carries the families’ letter under the couple’s monogram, and the notes and compliments get panels of their own. The sample adds a “Letters page” answering guests’ questions, and the issue ends on a “Final scene” at the venue, with buttons to reply and to send blessings.',
    ],
    [
      'Replying from the final scene',
      'Tapping the reply button on the final scene opens the RSVP form on top of the comic, and closing it returns the guest to the page. The questions are the usual ones: name, the bride’s family, the groom’s or both, yes or no, which functions, how many people, and anything the hosts should know. The couple sees every answer in their editor, can type in replies that arrived by phone, and downloads the list when it is time to give numbers to the hotel. Guests invited to only some functions get those functions’ own links.',
    ],
    [
      'Theme music',
      'The issue comes with theme music, a short part of a theme that plays from YouTube. It starts as soon as the page has loaded where the browser allows it, and otherwise on the guest’s first tap, click or key press, the same taps that pop a comic sound-effect burst on the page. A small button pauses it, and switching to another tab pauses it too. On this sample the YouTube player shows in a small card in the corner. Couples who would rather use their own song can pick it from YouTube in the editor.',
    ],
    [
      'Who Comic Line suits',
      'Comic Line is for a couple who grew up on comics, collect them or met over one, and for a playful city wedding at a hotel or on a rooftop. Friends and cousins will enjoy flipping through it, and the traditional parts, an invocation on the inside cover, the parents’ names and the full run of haldi, mehendi and sangeet, mean it still works for the family WhatsApp group. Comic Line costs nothing to use, and the comic-book site stays live until 5 days after your final function.',
    ],
  ],
  forgeheart: [
    [
      'Assembly bay to sign-off',
      'Every section wears a label like a workshop display: “Assembly bay”, “Mission briefings”, “Rendezvous”, “Deploy control”. After the heart is built comes a blessing from the grandparents, with a gold line drawing of Ganesha when the invocation names him, then “Two units, one system”, which introduces the couple. “Mission briefings” lists each function with its time, a note and directions. “The rendezvous” shows a night view of the tower with its sky ballroom and gives the venue, and “Ready to deploy?” holds the buttons to reply and to send a blessing. The families, a note from both families under a monogram, a “Time to ignition” countdown, a “Field manual” of notes and a sign-off finish it.',
    ],
    [
      'Ready to deploy?',
      'That section is the RSVP. Its button opens the site’s reply form over the page, where a guest gives a name, picks a family, answers yes or no, ticks functions and sets a party size, then returns to the workshop with one tap. The sample also shows a “Prefer to call?” panel for guests who would rather phone, and the couple can log those calls in their editor so the total includes them. Guests invited to only some functions can be sent each function’s own link, and the mission briefings then list only those. A couple collecting replies some other way can hide the RSVP section altogether.',
    ],
    [
      'Theme music',
      'Its theme music, a short part of a theme that plays from YouTube, begins as soon as the page has loaded, unless the browser holds sound back, in which case the guest’s first tap, click, key press or scroll starts it. A small button pauses it, and leaving the tab pauses it too. On this sample the YouTube player shows in a small card in the corner. Couples may keep the theme or replace it with a song of their own.',
    ],
    [
      'Who Forge Heart suits',
      'Forge Heart suits engineers, makers and gamers, a couple who met at a robotics fest or a hackathon, and a big hotel wedding in a metro, where the tower and sky ballroom feel right. The steel and copper heart is dramatic without looking childish, and the formal invitation from both sets of parents keeps elders comfortable. The countdown and the field manual make it practical as well: guests find the time left to the wedding and the notes on valet, the April heat and children in one place. Forge Heart is free, and the site stays online until 5 days after the last function before it is switched off and deleted.',
    ],
  ],
  vicenights: [
    [
      'Functions, crews and a waypoint',
      'The site is laid out like a night out on the coast, opening on a beach that shifts from golden hour to neon as the guest scrolls. The couple appear as “Two leads, one story”, each function is a stop on the night with its time, place, note and directions, and the two families are “The crews”. A letter from home arrives as a text message, the countdown reads “The party starts in”, and “Set your waypoint” draws a route on a map from the beach to the venue. Then come “You in?” for replies and blessings, and “Tips” answering guests’ questions.',
    ],
    [
      'Guest passes',
      'Neon Beach has a feature of its own: guest passes. In the editor the couple types guest names, one per line, unticks any functions a guest is not invited to, and copies a link for each person. That link greets the guest by name, shows only their functions, and fills in their name and functions in the RSVP form, so replying takes a couple of taps. Guests without a pass can still open the main link, or a function’s own link, and fill in the form themselves. After sending, the guest gets a full-screen “see you there”. The replies land in the couple’s editor like on every other design, with the total coming and a download.',
    ],
    [
      'A song from YouTube',
      'Unlike the other themed sites, Neon Beach has no theme music; the sample plays a song from YouTube, looping a stretch of about thirty-five seconds. It starts as the page opens where the browser allows, and otherwise on the first tap or key press, with taps inside the beach page counting too. On this sample the YouTube player shows in a small card in the corner with a button to pause it, and the song pauses whenever the guest switches tabs.',
    ],
    [
      'Who Neon Beach suits',
      'It suits a beach wedding in Goa, Kerala or Gokarna, a couple who love a late night by the sea, and a crowd of friends who will dance until the end. The neon night colours match a late reception with a dance floor, and guest passes help when many guests are asked to only some functions, a wedding of small family events and one big party, for example. Under the neon the base stays traditional, with an invocation, both sets of parents named in the invitation, and a haldi, mehendi and sangeet before the wedding. Neon Beach is free to make your own, and the site stays up until 5 days after the last function, then it is removed with its replies.',
    ],
  ],
  engagement: [
    [
      'Four cards, one gesture each',
      'Instant Love opens on an instant camera that prints the couple’s photo under their names. A swipe, a scroll or a tap on the camera moves to the next card, where a photo strip and a pink calendar slide up from behind an open ring box. The calendar is drawn from the engagement date, with that day circled in a hand-drawn heart, so it changes with the couple’s date. The third card holds a pink watercolour envelope tied with a red ribbon, and the fourth shows the day.',
    ],
    [
      'The ribbon and the timeline',
      'A tap on the envelope, or a swipe past it, unties the ribbon: the bow loosens and falls, the bands slide away, the flap folds back and a letter slides out and grows into the last card. There a torn-edge timeline lays out each function with its start time, drawn in by hand as the card opens, with the date, the venue, a dress code line and a closing line below. Add as many functions as the day has; the markers spread along the line and take turns above and below it.',
    ],
    [
      'Photos, replies and blessings',
      'The couple’s own photo goes in the polaroid and fills the photo strip, and up to two more photos from the gallery take the other frames; with no photo, the polaroid shows their initials and the strip shows hearts. Two buttons at the bottom of the last card open the same reply form and blessings book as on every design, with the reply-by date under the reply button, so replies reach the couple in their editor.',
    ],
    [
      'Who Instant Love suits',
      'It suits an engagement, ring ceremony or roka held in a hall or a ground, a couple who like instant photos and keepsakes, and families who want one short story with the date, the venue and the timeline in it. Its crimson ground and pale pink paper look warm on a phone, and every card is made to fit any screen, from a small phone to a wide laptop, without scrolling.',
    ],
  ],
  seal: [
    [
      'An envelope sealed in wax',
      'The site opens on a closed maroon envelope with an embossed look and a cream wax seal carrying the couple’s initials. A tap on the seal lifts the flap in a ring of sparks and the invitation fades in behind it. The first screen is cream paper with an invocation, “The wedding of”, the two names joined by “weds”, and a painted floral mandap, with a prompt to scroll down.',
    ],
    [
      'Torn paper, dates and a countdown',
      'Below the names a maroon page carries the monogram, the families’ welcome, the dates and the venue, and ends in a torn edge. A card of torn paper marks the calendar: the guest taps a button to peel it back and the dates appear, with a button that adds them to a phone calendar. A row of countdown tiles counts days, hours, minutes and seconds to the first function.',
    ],
    [
      'The bride, the groom and their families',
      'The bride and the groom each stand in an arch of their own, with their initial, their name and the line about their parents and grandparents. The celebrations follow as a list, one entry per function, each with its date, its time, a small drawn icon and links to add it to a calendar or open directions. The reply form comes later and asks for the same things every design on the site asks for.',
    ],
    [
      'What to wear, and who to ask',
      'A swipeable carousel on a maroon page tells guests what to wear for each function, with the look in words and a dot for each colour. Under the reply form the hosts can list the people to call, with their names and phone numbers as tap-to-call links. It suits a wedding of several days with a different dress code for each, and a family who want a formal, warm and slightly theatrical invitation.',
    ],
  ],
}

// A design's page in words: its heading, the generated intro and tour, then its own paragraphs. Intro and tour
// sentences that come out the same on two or more designs are left out, since the paragraphs say those things in
// each design's own words.
const sentences = (s: string) => s.match(/[^.!?]+[.!?]+/g)?.map((x) => x.trim()) ?? [s]
const seen = new Map<string, number>()
for (const d of DESIGNS) for (const s of new Set(sentences(`${designIntro(d).body} ${designTour(d)}`))) seen.set(s, (seen.get(s) ?? 0) + 1)
const own = (s: string) => sentences(s).filter((x) => seen.get(x) === 1).join(' ')
export function designAbout(d: Design) {
  const sections = DESIGN_ABOUT[d.id]
  if (!sections) throw new Error(`No paragraphs for ${d.id} in src/site/about.ts`)
  return { heading: designIntro(d).heading, intro: own(designIntro(d).body), tour: own(designTour(d)), sections }
}
