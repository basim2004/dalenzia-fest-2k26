/**
 * DALENZIA FEST 2K26 – NUEVA ERA: THE EDITORIAL
 * Structured editorial & knowledge collection grounded directly in the
 * 20-page official DALENZIA 2K26 NUEVA ERA Theme Book.
 */

export function calculateReadingTime(article) {
  const parts = [
    article.title || '',
    article.subtitle || '',
    article.excerpt || '',
    article.introduction || '',
    ...(article.sections || []).flatMap((s) => [s.heading || '', ...(s.paragraphs || [])]),
    article.keyTakeaway || ''
  ];
  const wordCount = parts
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const minutes = Math.max(2, Math.ceil(wordCount / 190));
  return {
    wordCount,
    minutes,
    label: `${minutes} min read`
  };
}

const RAW_EDITORIAL_ARTICLES = [
  {
    id: 'the-power-of-reading',
    slug: 'the-power-of-reading',
    issueTag: 'Editorial Essay 01',
    themeBookRef: 'Theme Book · Page 02',
    category: 'THE POWER OF READING',
    title: 'The Power of Reading – Opening Doors to Knowledge',
    subtitle: 'From the first revealed word to the living light of the Dars in a new era.',
    excerpt:
      'Every meaningful cultural awakening begins with a single act of attentive reading. Exploring how the command to read transformed learning into worship and laid the enduring foundation of the Dars tradition.',
    introduction:
      'In the opening pages of the NUEVA ERA Theme Book, the festival begins not with a slogan of speed or spectacle, but with a quiet, foundational imperative: Vayikkuka — Read. Across centuries, that single word has turned the pursuit of knowledge into a doorway of devotion, illuminating the classical halls of the Dars and now guiding a new generation into the pathways of the present age.',
    quote: {
      arabic: 'اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ',
      reference: 'Surah Al-Alaq: 1 (Theme Book, Page 2)',
      malayalam: 'ആദ്യ വാക്കിൽ നിന്ന് പുതുയുഗത്തിലേക്ക്',
      translation: 'From the first word toward a new era.'
    },
    image: {
      url: '/assets/home-hero/nueva_era_poster.jpg',
      mode: 'cover',
      objectPosition: '50% 62%',
      caption: 'The NUEVA ERA study tableau — open books, glowing lamp, hourglass, and scroll symbolizing the continuity of reading and reflection.',
      credit: 'DALENZIA 2K26 Official Theme Artwork'
    },
    sections: [
      {
        heading: 'When Reading Becomes a Doorway of Worship',
        paragraphs: [
          'The Theme Book reminds us that the first revelation of Islam began with the word "Read" (Iqra). That beginning is deeply instructive: before building institutions or composing treatises, the seeker is invited to open the eyes of the mind with humility and purpose.',
          'Within the traditional Dars, reading was never treated as a mechanical habit for passing examinations. It was approached as an act of reverence — sitting before a text, listening carefully to the teacher, and allowing every line to refine both intellect and conduct.'
        ]
      },
      {
        heading: 'The Unextinguished Lamp of the Dars',
        paragraphs: [
          'From that foundational word grew the enduring story of the Dars. Generations of scholars and students gathered around handwritten and printed texts, sustaining a living culture of literacy, memorization, debate, and reflection.',
          'As the Theme Book notes, that lamp still burns without being extinguished. Its flame is not confined to memory; it is carried forward so its light can reach the unfamiliar roads and creative horizons of a new era.'
        ]
      },
      {
        heading: 'Deep Reading in an Age of Skimming',
        paragraphs: [
          'Modern digital life surrounds students with headlines, short clips, and instant summaries, yet genuine understanding still demands patience. Reading deeply slows the mind enough to distinguish wisdom from noise and depth from passing trends.',
          'At Dalenzia Fest 2K26, cultivating the habit of serious reading is the first step toward creative expression — because those who read thoughtfully are the ones prepared to write, speak, and lead with clarity.'
        ]
      }
    ],
    keyTakeaway:
      'True renewal starts with attentive reading: when knowledge is sought with sincerity, the lamp of learning lights both the heart and the times.',
    relatedIds: ['what-is-nueva-era', 'knowledge-and-adab', 'thought-inquiry-digital-caution']
  },
  {
    id: 'what-is-nueva-era',
    slug: 'what-is-nueva-era',
    issueTag: 'Editorial Essay 02',
    themeBookRef: 'Theme Book · Page 03',
    category: 'THEME PERSPECTIVE',
    title: 'NUEVA ERA – What Does a New Era Really Mean?',
    subtitle: 'Not abandoning the old, but facing the new in the illuminating light of heritage.',
    excerpt:
      'Every generation stands at a crossroads between inheritance and innovation. Unpacking the deeper philosophy behind the festival theme NUEVA ERA.',
    introduction:
      'In Spanish, Nueva Era translates simply to "New Era" — Puthuyugam. Yet within the vision of Dalenzia Fest 2K26, the phrase carries a far more deliberate cultural meaning than mere novelty. It asks a question every rising generation must answer: how do we step confidently into tomorrow without losing the compass that guided yesterday?',
    quote: {
      malayalam: 'പഴയതിനെ കയ്യൊഴിയാനല്ല, പഴയതിന്റെ വെളിച്ചത്തിൽ പുതിയതിനെ നേരിടാനാണ് ഈ ഫെസ്റ്റ്.',
      reference: 'DALENZIA 2K26 Theme Book, Page 3',
      translation: 'This festival is not meant to abandon the old, but to face the new in the light of the old.'
    },
    image: {
      url: '/assets/models/Dalenzia Fest Nueva Era Hero Banner.png',
      mode: 'cover',
      objectPosition: 'center',
      caption: 'NUEVA ERA — Three Days, One Era: bridging classical Dars learning with contemporary creative expression.',
      credit: 'DALENZIA 2K26 Editorial Visual'
    },
    sections: [
      {
        heading: 'Standing at a Generational Crossroads',
        paragraphs: [
          'Every generation arrives at a turning point where the tools of communication, learning, and public life shift rapidly around it. When change accelerates, two temptations often appear: clinging defensively to form without spirit, or discarding timeless principles in the rush to appear modern.',
          'NUEVA ERA proposes a third, balanced path. It recognizes that authentic heritage is never a museum piece locked behind glass; it is a source of clarity that equips students to engage contemporary ideas with confidence.'
        ]
      },
      {
        heading: 'Facing the New in the Light of the Old',
        paragraphs: [
          'The core insight of Page 3 of the Theme Book is concise and memorable: we do not step into a new era by abandoning our foundations. Instead, we carry the light of those foundations forward to illuminate new spaces — literature, art, oratory, media, and civic dialogue.',
          'When students anchor their creativity in ethical grounding and disciplined study, innovation becomes purposeful rather than restless. Each competition, seminar, and literary piece at Dalenzia reflects that dialogue between rootedness and renewal.'
        ]
      },
      {
        heading: 'Three Days, One Shared Horizon',
        paragraphs: [
          'A festival lasts three days, yet the mindset it nurtures is meant to endure far longer. By naming this edition NUEVA ERA, Dalailussunna Dars invites students and visitors alike to imagine a generation that is both deeply rooted in sacred learning and articulately engaged with the world.'
        ]
      }
    ],
    keyTakeaway:
      'A new era is not built by erasing what came before; it begins when timeless values illuminate contemporary creativity and thought.',
    relatedIds: ['the-power-of-reading', 'change-and-youth-perspective', 'patience-and-inner-transformation']
  },
  {
    id: 'every-second-matters',
    slug: 'every-second-matters',
    issueTag: 'Editorial Essay 03',
    themeBookRef: 'Theme Book · Pages 04–05',
    category: 'VALUE OF TIME',
    title: 'Every Second Matters – Understanding the Value of Time',
    subtitle: 'Time as an entrusted amanath, and guarding health and free time in the age of screens.',
    excerpt:
      'As grains of sand slip silently through the hourglass, every passing moment asks how it is being spent. A reflection on Surah Al-Asr and the neglected blessings of health and leisure.',
    introduction:
      'Among the central visual emblems of NUEVA ERA is the hourglass. Its message in Pages 4 and 5 of the Theme Book is unmistakable: every falling grain of sand is an amanath — a trust we will be asked to account for. Time moves forward steadily, whether we invest it in growth or watch it slip away unnoticed.',
    quote: {
      arabic: 'وَالْعَصْرِ إِنَّ الْإِنسَانَ لَفِي خُسْرٍ',
      reference: 'Surah Al-Asr: 1–2 & Sahih al-Bukhari (Theme Book, Pages 4–5)',
      malayalam: 'മണൽത്തരികൾ വീഴുന്ന ഓരോ നിമിഷവും ഒരു അമാനത്താണ്.',
      translation: 'Every moment the grains of sand fall is a sacred trust.'
    },
    image: {
      url: '/assets/golden_hourglass.png',
      mode: 'illustrated',
      backdrop: 'from-[#5A0E1C] via-[#8E182B] to-[#C67B14]',
      caption: 'The NUEVA ERA hourglass emblem — reminding every student that each passing moment is an irreplaceable trust.',
      credit: 'DALENZIA 2K26 Theme Symbol'
    },
    sections: [
      {
        heading: 'The Measure of Moments',
        paragraphs: [
          'Surah Al-Asr offers a concise portrait of what rescues human life from loss: sincere faith, righteous action, and mutual counsel in truth and patience. Without these anchors, even busy calendars can leave a person empty-handed.',
          'Yet the Theme Book pairs this solemn reminder with hope: it is never too late for a new beginning. Recognizing the value of time today immediately opens the door to living tomorrow with greater intention.'
        ]
      },
      {
        heading: 'Two Blessings Easily Overlooked',
        paragraphs: [
          'Page 5 of the Theme Book recalls the prophetic teaching recorded in Sahih al-Bukhari: health and free time are two blessings in which many people suffer loss. They are rarely missed while abundant, and deeply lamented once gone.',
          'In a generation where hours quietly dissolve while fingers glide across illuminated screens, those words speak with striking immediacy. Unstructured leisure can either drain our focus or become the very space where we read, write, memorize, and serve.'
        ]
      },
      {
        heading: 'Reclaiming Intentional Hours',
        paragraphs: [
          'Respecting time does not mean living in anxiety; it means choosing presence over distraction. Setting clear hours for study, prayer, creative craft, and rest turns ordinary days into a disciplined foundation for lifelong excellence.'
        ]
      }
    ],
    keyTakeaway:
      'Health and free time are quiet treasures. Reclaiming even a single focused hour each day from aimless scrolling can reshape a student’s future.',
    relatedIds: ['change-and-youth-perspective', 'the-power-of-reading', 'patience-and-inner-transformation']
  },
  {
    id: 'knowledge-and-adab',
    slug: 'knowledge-and-adab',
    issueTag: 'Editorial Essay 04',
    themeBookRef: 'Theme Book · Pages 06–07',
    category: 'KNOWLEDGE & ADAB',
    title: 'Knowledge as a Lifelong Journey – The Lamp, the Kitab & Adab',
    subtitle: 'Why etiquette, humility, and reverence for teachers turn information into true wisdom.',
    excerpt:
      'Sitting beneath a glowing lamp beside classical kitabs is the living root of Dalenzia. Exploring why classical scholars insisted on learning Adab before Ilm.',
    introduction:
      'Pages 6 and 7 of the Theme Book bring us to the heart of the Dars experience: the quiet gathering where a lamp casts its steady glow across open classical texts. Here, seeking knowledge is understood not as an occasional phase of youth, but as a lifelong obligation and the compass of a meaningful life.',
    quote: {
      arabic: 'تَعَلَّمِ الْأَدَبَ قَبْلَ أَنْ تَتَعَلَّمَ الْعِلْمَ',
      reference: 'Attributed to Imam Malik (R) & Ibn Majah (Theme Book, Pages 6–7)',
      malayalam: 'വേഗം കൂടിയ ഈ കാലത്ത് അദബ് പിന്നോട്ടുനടത്തമല്ല, വഴിയിലെ വെളിച്ചമാണ്.',
      translation: 'In this fast-paced age, Adab is not stepping backward; it is the light along the path.'
    },
    image: {
      url: '/assets/lamp_books.png',
      mode: 'illustrated',
      backdrop: 'from-[#7A1426] via-[#A91F35] to-[#D98E16]',
      caption: 'The classical study lamp and volumes — representing the Dars sitting that forms the root of Dalenzia Fest.',
      credit: 'DALENZIA 2K26 Theme Illustration'
    },
    sections: [
      {
        heading: 'The Lamp and the Kitab',
        paragraphs: [
          'The prophetic teaching cited on Page 6 reminds us that seeking knowledge is a duty upon every Muslim. Within the Dars tradition, that duty takes tangible form in the circle of students seated attentively with their books beneath the light of the lamp.',
          'The prayer "Rabbi zidni ilma" — My Lord, increase me in knowledge — is described in the Theme Book not merely as a phrase recited on special occasions, but as the direction of life itself.'
        ]
      },
      {
        heading: 'Learning Adab Before Ilm',
        paragraphs: [
          'Information alone can be stored on a hard drive, yet true knowledge transforms the person who carries it. That is why early scholars urged students to learn Adab — etiquette, discipline, and character — before advancing in Ilm.',
          'Respect for the teacher, humility when asking a question, and patience when sharing what one has learned are the qualities that breathe life into scholarship. Without Adab, knowledge risks becoming pride; with Adab, it becomes service.'
        ]
      },
      {
        heading: 'Why Adab Matters More in a Fast World',
        paragraphs: [
          'In an era that rewards instant replies and loud arguments, courtesy and restraint are sometimes mistaken for hesitation. Yet as the Theme Book emphasizes, Adab is never a step backward — it is the lantern that keeps a fast-moving generation steady on its path.'
        ]
      }
    ],
    keyTakeaway:
      'Knowledge becomes wisdom only when paired with Adab: reverence for teachers, humility in learning, and patience in sharing.',
    relatedIds: ['the-power-of-reading', 'sanad-and-the-screen', 'thought-inquiry-digital-caution']
  },
  {
    id: 'thought-inquiry-digital-caution',
    slug: 'thought-inquiry-digital-caution',
    issueTag: 'Editorial Essay 05',
    themeBookRef: 'Theme Book · Pages 08–09',
    category: 'THOUGHT & REFLECTION',
    title: 'Think Beyond the Ordinary – Digital Caution & The Power of Inquiry',
    subtitle: 'Four cautions before every click, and why sincere questions remain doorways to truth.',
    excerpt:
      'The first search result is not always the right answer, and a louder voice does not make a claim true. Practical reflections on discernment and fearless inquiry.',
    introduction:
      'Today’s student lives in an ocean of instant answers, algorithmic feeds, and confident opinions. Pages 8 and 9 of the Theme Book offer a calm, practical framework for navigating this environment: pause before every click, never fear sincere questions, and seek guidance from those grounded in authentic knowledge.',
    quote: {
      arabic: 'فَاسْأَلُوا أَهْلَ الذِّكْرِ إِن كُنتُمْ لَا تَعْلَمُونَ',
      reference: 'Surah An-Nahl: 43 (Theme Book, Pages 8–9)',
      malayalam: 'ദർസിലെ ഓരോ ചോദ്യവും ഉത്തരത്തിലേക്കുള്ള വാതിലാണ്. സെർച്ചിലെ ആദ്യ ഫലം എപ്പോഴും ഉത്തരമാകണമെന്നില്ല.',
      translation: 'Every question in the Dars is a doorway to an answer; the first search result is not always the truth.'
    },
    image: {
      url: '/assets/heritage/ponnani_historic_oil_lamp.jpg',
      mode: 'cover',
      objectPosition: 'center',
      caption: 'Historic Dars oil lamp and study space — where disciplined questioning and mentorship have guided seekers for generations.',
      credit: 'Malabar Heritage Archival Photograph'
    },
    sections: [
      {
        heading: 'Four Cautions Before Every Click',
        paragraphs: [
          'Page 8 of the Theme Book outlines four clear habits of digital discernment for learners of this generation. First, always examine the source: who spoke these words, and where did they originate? Second, never bypass the living teacher — a short video clip can inform, but it is no substitute for the personal guidance of an Ustad.',
          'Third, remember that volume is not proof: raising one’s voice or gaining viral attention never turns error into truth. Fourth, resist the urge to deliver instant verdicts; pause, reflect, and respond with thoughtfulness.'
        ]
      },
      {
        heading: 'Why Asking Questions Is Never Wrong',
        paragraphs: [
          'Healthy skepticism toward unreliable feeds should never harden into fear of asking genuine questions. Page 9 reassures students that doubts are not enemies of learning; rather, the Quran itself instructs us to ask the people of knowledge whenever we do not know.',
          'In the classroom and the Dars, every honest question opens a door toward clarity. A student who asks sincerely learns not only the answer, but also the method of thinking carefully.'
        ]
      },
      {
        heading: 'Beyond the First Search Result',
        paragraphs: [
          'Search engines are built to surface what is popular or recent, not necessarily what is nuanced or verified. Thinking beyond the ordinary means consulting reliable texts, listening to experienced mentors, and weighing evidence patiently before forming conclusions.'
        ]
      }
    ],
    keyTakeaway:
      'True critical thinking combines two virtues: pausing to verify before clicking, and asking sincere questions of those qualified to guide.',
    relatedIds: ['sanad-and-the-screen', 'knowledge-and-adab', 'patience-and-inner-transformation']
  },
  {
    id: 'change-and-youth-perspective',
    slug: 'change-and-youth-perspective',
    issueTag: 'Editorial Essay 06',
    themeBookRef: 'Theme Book · Pages 10–11',
    category: 'NEW PERSPECTIVES',
    title: 'Change Begins with a New Perspective – Youth as a Sacred Trust',
    subtitle: 'Living with purpose in a life without Ctrl+Z, guided by mercy, renewal, and energy.',
    excerpt:
      'A generation fluent in undoing digital mistakes discovers a deeper truth: life has no Ctrl+Z button, yet it always holds open the door of return and growth.',
    introduction:
      'On a keyboard, a mistyped sentence or misplaced brushstroke vanishes with a quick press of Ctrl+Z. Pages 10 and 11 of the Theme Book use this familiar gesture to reflect on the responsibility and immense promise of youth — reminding us that while passed years cannot be rewound, sincere renewal is always within reach.',
    quote: {
      arabic: 'وَشَابٌّ نَشَأَ فِي عِبَادَةِ رَبِّهِ',
      reference: 'Sahih al-Bukhari & Sahih Muslim (Theme Book, Pages 10–11)',
      malayalam: 'ഈ തലമുറയുടെ ഊർജം വലിയ ശക്തിയാണ്. അത് വെളിച്ചത്തിനായി ഉപയോഗിക്കാൻ നമുക്ക് വഴിയൊരുക്കാം.',
      translation: 'The energy of this generation is a great strength; let us pave the way to channel it toward light.'
    },
    image: {
      url: '/assets/paper_plane.png',
      mode: 'illustrated',
      backdrop: 'from-[#8E182B] via-[#A91F35] to-[#E6A916]',
      caption: 'The ascending red paper plane from the NUEVA ERA identity — symbolizing youthful imagination, flight, and creative purpose.',
      credit: 'DALENZIA 2K26 Theme Symbol'
    },
    sections: [
      {
        heading: 'No Ctrl+Z, Yet Always a Door of Return',
        paragraphs: [
          'Life does not offer an undo shortcut. Moments spent carelessly cannot be replayed, and youth once passed does not return. Recognizing this reality invites young people to take their choices seriously.',
          'At the same time, the Theme Book balances accountability with deep compassion: though life has no Ctrl+Z button, it has the door of Tawbah — sincere return, correction, and fresh resolve. Never despairing of mercy allows young people to learn from stumbles and keep moving forward.'
        ]
      },
      {
        heading: 'Youth as an Entrusted Strength',
        paragraphs: [
          'Page 11 recalls the teaching that every person will be asked about how they spent their youth. That question is not meant to burden young hearts, but to honor how precious these years truly are.',
          'Curiosity, physical vitality, artistic imagination, and the courage to dream are at their peak in youth. When guided by ethical vision rather than aimless distraction, this energy becomes a constructive force for the entire community.'
        ]
      },
      {
        heading: 'Channeling Energy Toward Light',
        paragraphs: [
          'A festival like Dalenzia exists precisely to create healthy arenas for youthful talent — stages where students debate ideas, compose poetry, design visuals, and collaborate across teams. Embracing youth with mentorship rather than mere criticism is how a new perspective takes root.'
        ]
      }
    ],
    keyTakeaway:
      'Youth cannot be rewound, yet every mistake can become a turning point when we walk forward with reflection, hope, and purposeful energy.',
    relatedIds: ['every-second-matters', 'what-is-nueva-era', 'unity-and-knowledge-into-action']
  },
  {
    id: 'sanad-and-the-screen',
    slug: 'sanad-and-the-screen',
    issueTag: 'Editorial Essay 07',
    themeBookRef: 'Theme Book · Pages 12–13',
    category: 'CONTINUITY & TRUST',
    title: 'Sanad and the Screen – Guarding the Unbroken Chain of Knowledge',
    subtitle: 'Why knowing from whom we learn remains essential when classrooms extend onto mobile screens.',
    excerpt:
      'From the living circle of teacher and student to today’s digital channels, the reliability of knowledge still depends on an unbroken chain of trust.',
    introduction:
      'How do we know whether what we read or hear is trustworthy? Classical Islamic scholarship answered that question through the discipline of Sanad — the unbroken, verifiable chain connecting student to teacher. Pages 12 and 13 of the Theme Book bring this timeless principle directly into the world of screens and smartphones.',
    quote: {
      arabic: 'إِنَّ هَٰذَا الْعِلْمَ دِينٌ فَانْظُرُوا عَمَّنْ تَأْخُذُونَ دِينَكُمْ',
      reference: 'Imam Ibn Sirin (R), Introduction to Sahih Muslim (Theme Book, Pages 12–13)',
      malayalam: 'ക്ലാസ് മുറിയിൽ നിന്ന് മൊബൈലിലേക്ക് വഴി മാറുമ്പോഴും ആ കണ്ണിയുടെ വിശ്വാസ്യത കാക്കണം.',
      translation: 'Even as pathways shift from classroom to mobile screen, the trustworthiness of that link must be guarded.'
    },
    image: {
      url: '/assets/heritage/ponnani_1908_catalogue.jpg',
      mode: 'cover',
      objectPosition: '50% 25%',
      caption: 'Archival Malabar scholarly catalogue — illustrating the meticulous care with which classical texts and chains of learning were preserved.',
      credit: 'Malabar Heritage Archival Repository'
    },
    sections: [
      {
        heading: 'Looking Carefully at the Source',
        paragraphs: [
          'Page 12 quotes the renowned Tabi’i scholar Imam Ibn Sirin: "Indeed, this knowledge is religion, so look carefully at whom you take your religion from." In an age of anonymous accounts and uncredited graphics, that counsel has never been more practical.',
          'Not everything repeated widely is accurate. Knowledge puts down deep, dependable roots in genuine discipleship alongside qualified teachers who carry both mastery of texts and accountability for what they teach.'
        ]
      },
      {
        heading: 'When the Chain Reaches the Screen',
        paragraphs: [
          'The Theme Book does not reject digital tools; it observes that the light carried by the kitab and the teacher’s presence now extends onto screens as well. Digital platforms can carry beneficial knowledge across vast distances in seconds.',
          'Yet speed increases our duty of care. Never pass along a quote, ruling, or story without verifying from whom it was heard and where it came from. Protecting accuracy is how we honor the scholars who safeguarded knowledge before us.'
        ]
      },
      {
        heading: 'Conveying with Adab and Responsibility',
        paragraphs: [
          'The prophetic encouragement to convey beneficial knowledge — even a single verse — remains alive in the digital era. Fulfilling it today requires both generosity in sharing good and strict honesty in verifying every link before pressing send.'
        ]
      }
    ],
    keyTakeaway:
      'Technology changes how knowledge travels, but never changes the standard of trust: know your source, honor your teachers, and share responsibly.',
    relatedIds: ['thought-inquiry-digital-caution', 'knowledge-and-adab', 'patience-and-inner-transformation']
  },
  {
    id: 'patience-and-inner-transformation',
    slug: 'patience-and-inner-transformation',
    issueTag: 'Editorial Essay 08',
    themeBookRef: 'Theme Book · Pages 14–15',
    category: 'PATIENCE & GROWTH',
    title: 'Patience, Verification & Inner Renewal – Roots in Tradition, Branches in the Times',
    subtitle: 'Stopping false news at our fingertips, and nurturing the quiet inner change that transforms an era.',
    excerpt:
      'A new era is never built by slogans alone. It begins with personal discipline, truthfulness in speech, and the courage to pause before forwarding.',
    introduction:
      'Pages 14 and 15 of the Theme Book connect two closely related forms of moral courage: the restraint to verify news before sharing it, and the patience to cultivate inner character before trying to reform the wider world. Together, they sketch the quiet habits that allow a tree to stand firm in strong winds.',
    quote: {
      arabic: 'إِنَّ اللَّهَ لَا يُغَيِّرُ مَا بِقَوْمٍ حَتَّىٰ يُغَيِّرُوا مَا بِأَنفُسِهِمْ',
      reference: 'Surah Ar-Ra’d: 11 & Surah Al-Hujurat: 6 (Theme Book, Pages 14–15)',
      malayalam: 'വേർ ആഴത്തിലുള്ള മരമേ കാറ്റിൽ ഉലയാതെ നിൽക്കൂ. വേരുകൾ പാരമ്പര്യത്തിൽ, ശാഖകൾ കാലത്തിൽ.',
      translation: 'Only a tree with deep roots stands steady in the wind: roots in tradition, branches in the times.'
    },
    image: {
      url: '/assets/heritage/ponnani_juma_masjid_facade.jpg',
      mode: 'cover',
      objectPosition: 'center',
      caption: 'Historic Ponnani Juma Masjid — an enduring emblem of deep-rooted continuity across centuries of cultural change.',
      credit: 'Malabar Heritage Archival Photograph'
    },
    sections: [
      {
        heading: 'A Pause Before the Forward Button',
        paragraphs: [
          'Page 14 recalls the Quranic command in Surah Al-Hujurat (6) to investigate news before acting on it. The Forward button sits just a fingertip away, yet the responsibility attached to it is immense: a single unverified message can wound a person’s dignity or disturb a community’s peace.',
          'Before sharing anything, the Theme Book invites three simple questions: Who said it? Where did it come from? And who truly benefits if I pass it on? Stopping an unverified rumor right where it reaches us is itself a quiet act of goodness.'
        ]
      },
      {
        heading: 'Transformation Begins Within',
        paragraphs: [
          'Real renewal is never merely a headline or a festival banner. Drawing on Surah Ar-Ra’d (11), Page 15 reminds us that outward conditions change only when human beings first transform their own thoughts and conduct.',
          'Where does that inner work start? In ordinary, consistent habits: punctuality in prayer, honesty in everyday speech, and genuine respect for teachers and parents. Patient consistency in small duties builds the character capable of serving larger causes.'
        ]
      },
      {
        heading: 'Deep Roots, Wide Branches',
        paragraphs: [
          'The Theme Book closes Page 15 with an unforgettable image: only a tree with deep roots stands firm when winds blow. Keeping our roots grounded in tradition while stretching our branches into the possibilities of the present is the essence of patient, lasting growth.'
        ]
      }
    ],
    keyTakeaway:
      'Lasting change begins quietly inside us — in truthful speech, patient discipline, and the integrity to verify before we share.',
    relatedIds: ['sanad-and-the-screen', 'what-is-nueva-era', 'unity-and-knowledge-into-action']
  },
  {
    id: 'unity-and-knowledge-into-action',
    slug: 'unity-and-knowledge-into-action',
    issueTag: 'Editorial Essay 09',
    themeBookRef: 'Theme Book · Pages 16–17',
    category: 'UNITY & ACTION',
    title: 'Growing Together – Unity & Turning Knowledge into Practice',
    subtitle: 'How teachers, students, and community build one structure through four shared responsibilities.',
    excerpt:
      'Knowledge without action is like a fruitless tree, and no link in a community is too small to matter. Exploring the four responsibilities of the New Era.',
    introduction:
      'As the NUEVA ERA Theme Book reaches its culminating pages (16 and 17), all earlier reflections — reading, time, Adab, inquiry, and inner integrity — converge into collective life. Learning is never meant to stay locked inside a notebook or isolated in one individual; it blossoms when practiced together in unity.',
    quote: {
      malayalam: 'ഭിന്നതകൾ മറന്ന് കൈകോർക്കുമ്പോഴാണ് നന്മ വളരുന്നത്. ആ ഒത്തുചേരലാണ് നമ്മുടെ കരുത്ത്.',
      reference: 'DALENZIA 2K26 Theme Book, Pages 16–17',
      translation: 'Goodness grows when we set aside differences and join hands; that togetherness is our strength.'
    },
    image: {
      url: '/assets/heritage/mishkal_mosque_calicut.jpg',
      mode: 'cover',
      objectPosition: 'center',
      caption: 'Historic Mishkal Mosque in Calicut — a living testament to centuries of community stewardship and shared heritage.',
      credit: 'Malabar Heritage Archival Photograph'
    },
    sections: [
      {
        heading: 'Together as One Structure',
        paragraphs: [
          'Page 16 recalls the prophetic metaphor comparing believers to a single building whose parts reinforce one another. A Dars does not come into being through the teacher alone; it is sustained together by Ustads, students, and the surrounding community.',
          'One person imparts knowledge, another receives it earnestly, and another provides shade and support. No contribution is small: when even one link pulls away, a gap remains. Collective growth happens when each person honors their place and strengthens those beside them.'
        ]
      },
      {
        heading: 'Four Responsibilities for a New Era',
        paragraphs: [
          'Page 17 distills the entire message of NUEVA ERA into four clear, actionable commitments for every student and visitor:',
          '1. Learn (Padikkuka): Acquire knowledge alongside your teacher and translate what you learn into daily living — for knowledge without practice (amal) is like a tree that bears no fruit.\n2. Verify (Urappakkuka): Do not assume everything seen is true; verify the source and consult people of knowledge when in doubt.\n3. Share (Pankuvekkuha): Share what is beneficial with Adab, remembering that every word is a trust and should never needlessly harm another.\n4. Unite (Orumikkuka): Come together not to divide, but to embrace and support one another so that goodness multiplies.'
        ]
      },
      {
        heading: 'Carrying Dalenzia Beyond the Stage',
        paragraphs: [
          'When competitions conclude and trophies are awarded, these four responsibilities remain the true legacy of Dalenzia Fest 2K26. Turning knowledge into humble action and rivalry into brotherhood is how a festival becomes a living movement.'
        ]
      }
    ],
    keyTakeaway:
      'Learn with sincerity, verify with care, share with Adab, and stand united — that is how knowledge becomes living action.',
    relatedIds: ['the-power-of-reading', 'patience-and-inner-transformation', 'what-is-nueva-era']
  }
];

export const NUEVA_ERA_EDITORIAL_ARTICLES = RAW_EDITORIAL_ARTICLES.map((article) => {
  const reading = calculateReadingTime(article);
  return {
    ...article,
    wordCount: reading.wordCount,
    readMinutes: reading.minutes,
    readTime: reading.label
  };
});

export function getEditorialArticleBySlug(slug) {
  if (!slug) return null;
  const clean = String(slug).trim().toLowerCase();
  return (
    NUEVA_ERA_EDITORIAL_ARTICLES.find(
      (a) => a.slug.toLowerCase() === clean || a.id.toLowerCase() === clean
    ) || null
  );
}
