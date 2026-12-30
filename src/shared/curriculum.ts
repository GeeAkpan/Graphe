export type LessonStepType =
  | 'scripture'
  | 'multiple_choice'
  | 'true_false'
  | 'fill_blank'
  | 'matching'
  | 'ordering';

export interface ScriptureStep {
  id: string;
  type: 'scripture';
  title: string;
  reference: string;
  passage: string;
  highlightPhrase?: string;
  insight: string;
}

export interface MultipleChoiceStep {
  id: string;
  type: 'multiple_choice';
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  reference: string;
}

export interface TrueFalseStep {
  id: string;
  type: 'true_false';
  statement: string;
  correctAnswer: boolean;
  explanation: string;
  reference: string;
}

export interface FillBlankStep {
  id: string;
  type: 'fill_blank';
  beforeBlank: string;
  afterBlank: string;
  wordBank: string[];
  correctWord: string;
  explanation: string;
  reference: string;
}

export interface MatchingPair {
  id: string;
  left: string;
  right: string;
}

export interface MatchingStep {
  id: string;
  type: 'matching';
  prompt: string;
  pairs: MatchingPair[];
  explanation: string;
  reference: string;
}

export interface OrderingStep {
  id: string;
  type: 'ordering';
  prompt: string;
  itemsInCorrectOrder: string[];
  explanation: string;
  reference: string;
}

export type LessonStep =
  | ScriptureStep
  | MultipleChoiceStep
  | TrueFalseStep
  | FillBlankStep
  | MatchingStep
  | OrderingStep;

export type NodeKind = 'lesson' | 'checkpoint' | 'challenge' | 'milestone';

export interface Lesson {
  id: string;
  journeyId: string;
  unitId: string;
  title: string;
  subtitle: string;
  kind: NodeKind;
  xpReward: number;
  estimatedMinutes: number;
  scriptureFocus: string;
  steps: LessonStep[];
}

export interface Unit {
  id: string;
  title: string;
  description: string;
  lessons: Lesson[];
}

export type LearningLevelId = 'discover' | 'understand' | 'deepen';

export interface LearningLevelMeta {
  id: LearningLevelId;
  levelNumber: number;
  title: string;
  subtitle: string;
}

export const LEARNING_LEVELS: LearningLevelMeta[] = [
  {
    id: 'discover',
    levelNumber: 1,
    title: 'Discover',
    subtitle: 'Foundations of Scripture, Jesus’ core teachings, and the big story.',
  },
  {
    id: 'understand',
    levelNumber: 2,
    title: 'Understand',
    subtitle: 'Biblical poetry, context, covenants, and how the Testaments connect.',
  },
  {
    id: 'deepen',
    levelNumber: 3,
    title: 'Deepen',
    subtitle: 'Theological depth in the Epistles, doctrine, and word-level study.',
  },
];

export interface Journey {
  id: string;
  level: LearningLevelId;
  title: string;
  subtitle: string;
  description: string;
  coverImage: string;
  accentHex: string;
  units: Unit[];
}

export interface DailyScripture {
  id: string;
  reference: string;
  theme: string;
  text: string;
  reflection: string;
  prayerStarter?: string;
  actionStep?: string;
  quickQuestion: {
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
}

export interface LessonFormationPrompts {
  meditatePrompt: string;
  prayerStarter: string;
  liveItStep: string;
  keyTruth: string;
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  xpBonus: number;
  icon: 'seedling' | 'flame' | 'star' | 'compass' | 'book' | 'crown' | 'trophy';
}

export interface WeeklyChallengeDefinition {
  id: string;
  title: string;
  description: string;
  metric: 'lessons' | 'xp' | 'daily_scriptures';
  target: number;
  xpReward: number;
}

export const LEVEL_THRESHOLDS = [
  { level: 1, title: 'Seeker', minXp: 0 },
  { level: 2, title: 'Reader', minXp: 80 },
  { level: 3, title: 'Listener', minXp: 200 },
  { level: 4, title: 'Disciple', minXp: 360 },
  { level: 5, title: 'Chronicler', minXp: 580 },
  { level: 6, title: 'Scholar', minXp: 850 },
  { level: 7, title: 'Steward', minXp: 1200 },
  { level: 8, title: 'Sage', minXp: 1650 },
];

export function computeLevelFromXp(totalXp: number): {
  level: number;
  title: string;
  currentMinXp: number;
  nextLevelXp: number | null;
  progressPercent: number;
} {
  let current = LEVEL_THRESHOLDS[0];
  let next: (typeof LEVEL_THRESHOLDS)[number] | null = LEVEL_THRESHOLDS[1] ?? null;

  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (totalXp >= LEVEL_THRESHOLDS[i].minXp) {
      current = LEVEL_THRESHOLDS[i];
      next = LEVEL_THRESHOLDS[i + 1] ?? null;
    }
  }

  if (!next) {
    return {
      level: current.level,
      title: current.title,
      currentMinXp: current.minXp,
      nextLevelXp: null,
      progressPercent: 100,
    };
  }

  const span = next.minXp - current.minXp;
  const gained = totalXp - current.minXp;
  const progressPercent = Math.min(100, Math.max(0, Math.round((gained / span) * 100)));

  return {
    level: current.level,
    title: current.title,
    currentMinXp: current.minXp,
    nextLevelXp: next.minXp,
    progressPercent,
  };
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'first-steps',
    title: 'First Page Turned',
    description: 'Complete your very first GRAPHĒ lesson.',
    xpBonus: 15,
    icon: 'seedling',
  },
  {
    id: 'sharp-mind',
    title: 'Attentive Heart',
    description: 'Finish a lesson with 100% accuracy.',
    xpBonus: 20,
    icon: 'star',
  },
  {
    id: 'daily-reader',
    title: 'Morning Light',
    description: 'Reflect on a Daily Scripture passage.',
    xpBonus: 15,
    icon: 'book',
  },
  {
    id: 'streak-3',
    title: 'Steady Rhythm',
    description: 'Maintain a 3-day learning streak.',
    xpBonus: 25,
    icon: 'flame',
  },
  {
    id: 'scholar-300',
    title: 'Rooted Learner',
    description: 'Reach 300 total XP across your journeys.',
    xpBonus: 30,
    icon: 'compass',
  },
  {
    id: 'journey-finisher',
    title: 'Pathway Finisher',
    description: 'Complete every lesson in any Learning Journey.',
    xpBonus: 40,
    icon: 'crown',
  },
];

export const WEEKLY_CHALLENGES: WeeklyChallengeDefinition[] = [
  {
    id: 'weekly-xp-120',
    title: 'Weekly Wisdom Sprint',
    description: 'Earn 120 XP this week through lessons or daily readings.',
    metric: 'xp',
    target: 120,
    xpReward: 40,
  },
  {
    id: 'weekly-lessons-3',
    title: 'Three-Lesson Rhythm',
    description: 'Complete 3 lessons across any learning journey.',
    metric: 'lessons',
    target: 3,
    xpReward: 35,
  },
  {
    id: 'weekly-scripture-2',
    title: 'Quiet Reflections',
    description: 'Read and check in on Daily Scripture twice.',
    metric: 'daily_scriptures',
    target: 2,
    xpReward: 25,
  },
];

export const DAILY_SCRIPTURES: DailyScripture[] = [
  {
    id: 'psalm-119-105',
    reference: 'Psalm 119:105',
    theme: 'Guidance & Clarity',
    text: 'Your word is a lamp to my feet and a light to my path.',
    reflection:
      'In ancient travel at night, a small oil lamp illuminated only the next step ahead—inviting daily trust rather than needing to see the entire road at once.',
    quickQuestion: {
      prompt: 'What imagery does Psalm 119:105 use to describe Scripture?',
      options: ['A fortress wall', 'A lamp and a light', 'A flowing river', 'A harvest field'],
      correctIndex: 1,
      explanation: 'Psalm 119:105 compares God’s word to a lamp for the feet and a light for the path.',
    },
  },
  {
    id: 'proverbs-3-5',
    reference: 'Proverbs 3:5–6',
    theme: 'Trust & Wisdom',
    text: 'Trust in the Lord with all your heart, and do not lean on your own understanding. In all your ways acknowledge him, and he will make straight your paths.',
    reflection:
      'Biblical wisdom pairs humble inquiry with wholehearted trust—inviting God into everyday decisions, not only major crises.',
    quickQuestion: {
      prompt: 'According to Proverbs 3:6, what happens when we acknowledge God in all our ways?',
      options: ['He makes our paths straight', 'We never face questions', 'We receive earthly riches', 'We become kings'],
      correctIndex: 0,
      explanation: 'Proverbs 3:6 promises that acknowledging God in all ways leads to straight, clear paths.',
    },
  },
  {
    id: 'micah-6-8',
    reference: 'Micah 6:8',
    theme: 'Justice & Humility',
    text: 'He has told you, O man, what is good; and what does the Lord require of you but to do justice, and to love kindness, and to walk humbly with your God?',
    reflection:
      'The prophet Micah distills covenant faithfulness into three active postures: fair action toward neighbors, steadfast kindness, and humble companionship with God.',
    quickQuestion: {
      prompt: 'Which three virtues are paired together in Micah 6:8?',
      options: [
        'Power, speed, and wealth',
        'Justice, kindness, and humility',
        'Silence, fasting, and solitude',
        'Poetry, architecture, and music',
      ],
      correctIndex: 1,
      explanation: 'Micah 6:8 calls believers to do justice, love kindness, and walk humbly with God.',
    },
  },
  {
    id: 'matthew-5-14',
    reference: 'Matthew 5:14–16',
    theme: 'Witness & Hope',
    text: 'You are the light of the world. A city set on a hill cannot be hidden.',
    reflection:
      'Jesus reminds his listeners that quiet goodness—hospitality, mercy, and integrity—naturally shines outward like a hillside town at dusk.',
    quickQuestion: {
      prompt: 'In Matthew 5:14, why can a city set on a hill not be hidden?',
      options: ['Its elevated light is visible to all', 'It has tall iron gates', 'It sits beside the sea', 'It is built of gold'],
      correctIndex: 0,
      explanation: 'A city elevated on a hillside shines visibly across the valley, illustrating public goodness.',
    },
  },
  {
    id: 'philippians-4-8',
    reference: 'Philippians 4:8',
    theme: 'Renewed Attention',
    text: 'Whatever is true, whatever is honorable, whatever is just, whatever is pure, whatever is lovely, whatever is commendable, if there is any excellence, if there is anything worthy of praise, think about these things.',
    reflection:
      'Paul encourages the Philippians to intentionally curate what occupies their minds, anchoring peace in truth and beauty.',
    prayerStarter: 'Lord, guard my thoughts today and draw my attention toward what is true, honorable, and lovely.',
    actionStep: 'Replace one moment of anxious scrolling today with two quiet minutes of gratitude.',
    quickQuestion: {
      prompt: 'What does Paul urge the Philippians to focus their thoughts upon in Philippians 4:8?',
      options: [
        'Only ancient legal debates',
        'Things true, honorable, just, pure, and lovely',
        'Secret predictions of the future',
        'Status and rivalry',
      ],
      correctIndex: 1,
      explanation: 'Philippians 4:8 lists virtues like truth, honor, justice, purity, and loveliness as worthy focus.',
    },
  },
  {
    id: 'romans-8-1',
    reference: 'Romans 8:1–2',
    theme: 'Freedom in Christ',
    text: 'There is therefore now no condemnation for those who are in Christ Jesus. For the law of the Spirit of life has set you free in Christ Jesus from the law of sin and death.',
    reflection:
      'Spiritual growth never starts from shame. Paul opens Romans 8 by clearing away condemnation so obedience flows from freedom and love.',
    prayerStarter: 'Father, thank you that in Christ there is no condemnation—help me walk in the freedom of your Spirit today.',
    actionStep: 'Release one lingering self-criticism today and speak grace over yourself and one other person.',
    quickQuestion: {
      prompt: 'What does Romans 8:1 declare for those who are in Christ Jesus?',
      options: [
        'There is now no condemnation',
        'Life will be free of trials',
        'They must earn favor by rituals',
        'They will never have questions',
      ],
      correctIndex: 0,
      explanation: 'Romans 8:1 anchors Christian assurance: there is now no condemnation for those who are in Christ Jesus.',
    },
  },
  {
    id: 'isaiah-40-31',
    reference: 'Isaiah 40:31',
    theme: 'Renewed Strength',
    text: 'But they who wait for the Lord shall renew their strength; they shall mount up with wings like eagles; they shall run and not be weary; they shall walk and not faint.',
    reflection:
      'Waiting on God is not passive idleness—it is hopeful, steady dependence that trades anxious striving for quiet endurance.',
    prayerStarter: 'Lord, where I feel stretched thin today, renew my strength as I wait patiently on you.',
    actionStep: 'Pause for 60 seconds before your busiest task today and hand the outcome to God.',
    quickQuestion: {
      prompt: 'What does Isaiah 40:31 promise to those who wait for the Lord?',
      options: [
        'Their strength shall be renewed',
        'They will escape all work',
        'They will rule over nations',
        'They will never feel tired again',
      ],
      correctIndex: 0,
      explanation: 'Isaiah 40:31 promises renewed strength—soaring, running without weariness, and walking without fainting.',
    },
  },
  {
    id: 'james-1-5',
    reference: 'James 1:5',
    theme: 'Generous Wisdom',
    text: 'If any of you lacks wisdom, let him ask God, who gives generously to all without reproach, and it will be given him.',
    reflection:
      'God never sighs or scolds when we admit we do not know what to do. Asking honestly for wisdom is one of the prayers Scripture most warmly welcomes.',
    prayerStarter: 'God, I ask you for clear, humble wisdom for the decisions sitting in front of me today.',
    actionStep: 'Identify one decision you feel unsure about and pray specifically for wisdom before acting.',
    quickQuestion: {
      prompt: 'How does James 1:5 describe God’s posture when we ask Him for wisdom?',
      options: [
        'He gives generously without reproach',
        'He waits until we pass a test',
        'He grants it only to scholars',
        'He hides it in riddles',
      ],
      correctIndex: 0,
      explanation: 'James emphasizes God’s generous, non-condemning willingness to give wisdom to anyone who asks.',
    },
  },
  {
    id: 'john-15-5',
    reference: 'John 15:5',
    theme: 'Abiding Daily',
    text: 'I am the vine; you are the branches. Whoever abides in me and I in him, he it is that bears much fruit, for apart from me you can do nothing.',
    reflection:
      'A branch does not strain to produce grapes—it stays connected to the vine. Daily time in the Word is less about checking a box and more about staying connected.',
    prayerStarter: 'Jesus, keep me rooted in you today so that every word and action bears good fruit.',
    actionStep: 'Keep one phrase from today’s reading in mind as a quiet anchor during your afternoon.',
    quickQuestion: {
      prompt: 'In John 15:5, what imagery does Jesus use to describe our relationship with Him?',
      options: ['A vine and its branches', 'A ship and its sails', 'A crown and a throne', 'A trumpet and a song'],
      correctIndex: 0,
      explanation: 'Jesus calls Himself the vine and His disciples the branches, emphasizing daily abiding connection.',
    },
  },
  {
    id: 'psalm-46-10',
    reference: 'Psalm 46:10',
    theme: 'Stillness & Trust',
    text: 'Be still, and know that I am God. I will be exalted among the nations, I will be exalted in the earth!',
    reflection:
      'The Hebrew command "be still" literally means "let go" or "drop your hands." God invites anxious hearts to unclench and remember who holds the world.',
    prayerStarter: 'God, quiet the noise inside me right now and help me remember that you are sovereign and near.',
    actionStep: 'Take three slow, silent breaths before opening your next message or meeting.',
    quickQuestion: {
      prompt: 'What posture does Psalm 46:10 invite in the midst of turmoil?',
      options: [
        'Being still and knowing that God is God',
        'Building taller walls',
        'Moving faster than everyone else',
        'Relying only on human strength',
      ],
      correctIndex: 0,
      explanation: 'Psalm 46:10 calls believers to cease striving ("be still") and rest in God’s sovereignty.',
    },
  },
  {
    id: 'lamentations-3-22',
    reference: 'Lamentations 3:22–23',
    theme: 'New Every Morning',
    text: 'The steadfast love of the Lord never ceases; his mercies never come to an end; they are new every morning; great is your faithfulness.',
    reflection:
      'Written amid grief and ruins, this promise reminds us that yesterday’s failures never exhaust God’s mercy—every sunrise starts fresh.',
    prayerStarter: 'Lord, thank you that your mercies are brand new this morning. Meet me in today with fresh grace.',
    actionStep: 'Name one specific evidence of God’s faithfulness from this past week.',
    quickQuestion: {
      prompt: 'How often does Lamentations 3:23 say God’s mercies are renewed?',
      options: ['Every morning', 'Once a year', 'Only during festivals', 'Every seven days'],
      correctIndex: 0,
      explanation: 'Lamentations 3:23 celebrates that God’s compassions and mercies are new every morning.',
    },
  },
  {
    id: 'colossians-3-12',
    reference: 'Colossians 3:12',
    theme: 'Everyday Character',
    text: 'Put on then, as God’s chosen ones, holy and beloved, compassionate hearts, kindness, humility, meekness, and patience.',
    reflection:
      'Paul uses the everyday image of getting dressed each morning: before we step into the world, we intentionally clothe ourselves in compassion and patience.',
    prayerStarter: 'Father, clothe me today in compassion, kindness, humility, and patience toward everyone I meet.',
    actionStep: 'Choose one interaction today where you deliberately respond with patience instead of haste.',
    quickQuestion: {
      prompt: 'Which virtues does Colossians 3:12 encourage believers to "put on" daily?',
      options: [
        'Compassion, kindness, humility, meekness, and patience',
        'Pride, speed, and rivalry',
        'Secrecy and isolation',
        'Wealth and influence',
      ],
      correctIndex: 0,
      explanation: 'Colossians 3:12 calls believers to clothe themselves in compassionate hearts, kindness, humility, meekness, and patience.',
    },
  },
  {
    id: '1-peter-5-7',
    reference: '1 Peter 5:7',
    theme: 'Casting Cares',
    text: 'Casting all your anxieties on him, because he cares for you.',
    reflection:
      'We are not asked to pretend our worries do not exist—we are invited to hand them over directly to a Father who genuinely cares.',
    prayerStarter: 'Lord, I hand you the worry that is weighing on me most right now, trusting that you care for me.',
    actionStep: 'Write down one worry in a single sentence, pray over it, and deliberately set it down.',
    quickQuestion: {
      prompt: 'Why does 1 Peter 5:7 invite believers to cast all their anxieties on God?',
      options: [
        'Because He cares for you',
        'Because worries are illegal',
        'Because friends cannot listen',
        'Because the future is already known to us',
      ],
      correctIndex: 0,
      explanation: 'The reason we can entrust our anxieties to God is deeply personal: "because he cares for you."',
    },
  },
  {
    id: 'hebrews-12-1',
    reference: 'Hebrews 12:1–2',
    theme: 'Steady Endurance',
    text: 'Let us run with endurance the race that is set before us, looking to Jesus, the founder and perfecter of our faith.',
    reflection:
      'Faith is a long-distance walk, not a 100-meter sprint. Fixing our eyes on Jesus keeps our stride steady when motivation rises and falls.',
    prayerStarter: 'Jesus, founder and perfecter of my faith, keep my eyes fixed on you through every step today.',
    actionStep: 'Drop one unnecessary distraction that slows down your focus on what matters most.',
    quickQuestion: {
      prompt: 'Who does Hebrews 12:2 tell believers to look to as they run with endurance?',
      options: [
        'Jesus, the founder and perfecter of our faith',
        'The fastest runner in the crowd',
        'Ancient philosophers',
        'Their own past scorecards',
      ],
      correctIndex: 0,
      explanation: 'Hebrews 12:2 centers endurance on looking to Jesus, the founder and perfecter of our faith.',
    },
  },
];

export function getDailyScriptureForDate(dateStr: string): DailyScripture {
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash * 31 + dateStr.charCodeAt(i)) >>> 0;
  }
  return DAILY_SCRIPTURES[hash % DAILY_SCRIPTURES.length];
}

export const JOURNEYS: Journey[] = [
  {
    id: 'foundations',
    level: 'discover',
    title: 'Foundations of Scripture',
    subtitle: 'Structure, Story & Covenant',
    description:
      'Discover how the 66 books fit together into one unified narrative from creation and promise to fulfillment.',
    coverImage: '/src/assets/images/journey_foundations_cover_1796859250024.jpg',
    accentHex: '#173D2D',
    units: [
      {
        id: 'foundations-u1',
        title: 'Unit 1 · The Library of Scripture',
        description: 'Understand the genres, languages, and overarching story of the Bible.',
        lessons: [
          {
            id: 'foundations-1',
            journeyId: 'foundations',
            unitId: 'foundations-u1',
            title: 'A Unified Library',
            subtitle: '66 books, one coherent story',
            kind: 'lesson',
            xpReward: 30,
            estimatedMinutes: 3,
            scriptureFocus: '2 Timothy 3:16 · Psalm 119:105',
            steps: [
              {
                id: 'f1-s1',
                type: 'scripture',
                title: 'Scripture as Living Guidance',
                reference: '2 Timothy 3:16–17',
                passage:
                  'All Scripture is breathed out by God and profitable for teaching, for reproof, for correction, and for training in righteousness, that the man of God may be complete, equipped for every good work.',
                highlightPhrase: 'equipped for every good work',
                insight:
                  'The Greek word "graphe" simply means "writings." Across 1,500 years and dozens of authors, these writings form a cohesive library of history, poetry, wisdom, and letters.',
              },
              {
                id: 'f1-s2',
                type: 'multiple_choice',
                prompt: 'How many books make up the Protestant Christian Bible across the Old and New Testaments?',
                options: ['27 books', '39 books', '66 books', '72 books'],
                correctIndex: 2,
                explanation:
                  'The Bible contains 66 books in total: 39 in the Old Testament and 27 in the New Testament.',
                reference: '2 Timothy 3:16',
              },
              {
                id: 'f1-s3',
                type: 'true_false',
                statement: 'The New Testament was originally written primarily in Koine Greek.',
                correctAnswer: true,
                explanation:
                  'Yes! While most of the Old Testament was written in Hebrew (with small sections in Aramaic), the New Testament was written in everyday Koine Greek—the common trade language of the Mediterranean.',
                reference: 'Luke 1:1–4',
              },
              {
                id: 'f1-s4',
                type: 'fill_blank',
                beforeBlank: 'Your word is a ',
                afterBlank: ' to my feet and a light to my path.',
                wordBank: ['lamp', 'sword', 'crown', 'river'],
                correctWord: 'lamp',
                explanation:
                  'Psalm 119:105 calls God’s word a "lamp" to our feet—lighting one faithful step at a time.',
                reference: 'Psalm 119:105',
              },
              {
                id: 'f1-s5',
                type: 'matching',
                prompt: 'Match each biblical section to its primary genre or focus.',
                pairs: [
                  { id: 'p1', left: 'Torah (Pentateuch)', right: 'Creation, Exodus & Law' },
                  { id: 'p2', left: 'Psalms & Proverbs', right: 'Hebrew Poetry & Wisdom' },
                  { id: 'p3', left: 'Gospels', right: 'Life & Teachings of Jesus' },
                  { id: 'p4', left: 'Epistles', right: 'Letters to Early Churches' },
                ],
                explanation:
                  'Recognizing literary genre helps us read poetry as poetry, history as history, and letters in their community context.',
                reference: 'Luke 24:44',
              },
            ],
          },
          {
            id: 'foundations-2',
            journeyId: 'foundations',
            unitId: 'foundations-u1',
            title: 'In the Beginning',
            subtitle: 'Creation, order & human dignity',
            kind: 'lesson',
            xpReward: 30,
            estimatedMinutes: 3,
            scriptureFocus: 'Genesis 1:1–27',
            steps: [
              {
                id: 'f2-s1',
                type: 'scripture',
                title: 'Made in God’s Image',
                reference: 'Genesis 1:27',
                passage:
                  'So God created man in his own image, in the image of God he created him; male and female he created them.',
                highlightPhrase: 'in the image of God',
                insight:
                  'In the ancient Near East, only kings were called the "image" of a deity. Genesis boldly declares that every human being bears God’s royal image and stewardship.',
              },
              {
                id: 'f2-s2',
                type: 'multiple_choice',
                prompt: 'What refrain repeats throughout Genesis 1 after God forms each part of creation?',
                options: [
                  '"And God saw that it was good"',
                  '"And the angels sang aloud"',
                  '"And the sea stood still"',
                  '"And humanity built a city"',
                ],
                correctIndex: 0,
                explanation:
                  'Genesis 1 repeatedly affirms the goodness of the material world, culminating in "very good" after humanity is created.',
                reference: 'Genesis 1:31',
              },
              {
                id: 'f2-s3',
                type: 'ordering',
                prompt: 'Order the overarching movement of Genesis 1–2 from beginning to rest.',
                itemsInCorrectOrder: [
                  'Light separated from darkness',
                  'Sky, seas, and dry land formed',
                  'Living creatures fill sea, sky, and earth',
                  'Humanity created in God’s image',
                  'God blesses and rests on the seventh day',
                ],
                explanation:
                  'Genesis 1 moves deliberately from forming spaces (days 1–3) to filling them (days 4–6), crowned by Sabbath rest on day 7.',
                reference: 'Genesis 1:1–2:3',
              },
              {
                id: 'f2-s4',
                type: 'true_false',
                statement: 'According to Genesis 2:2–3, God rested on the seventh day because He grew exhausted.',
                correctAnswer: false,
                explanation:
                  'God’s Sabbath rest signifies completion and royal enthronement over a finished creation—establishing a rhythm of rest for humanity.',
                reference: 'Genesis 2:2–3',
              },
              {
                id: 'f2-s5',
                type: 'fill_blank',
                beforeBlank: 'In the beginning, God created the ',
                afterBlank: ' and the earth.',
                wordBank: ['heavens', 'mountains', 'temples', 'rivers'],
                correctWord: 'heavens',
                explanation:
                  'Genesis 1:1 opens the entire biblical story: "In the beginning, God created the heavens and the earth."',
                reference: 'Genesis 1:1',
              },
            ],
          },
          {
            id: 'foundations-3',
            journeyId: 'foundations',
            unitId: 'foundations-u1',
            title: 'Unit 1 Checkpoint',
            subtitle: 'Test your grasp of Scripture’s story',
            kind: 'checkpoint',
            xpReward: 45,
            estimatedMinutes: 3,
            scriptureFocus: 'Genesis 1 · Psalm 19 · Luke 24',
            steps: [
              {
                id: 'f3-s1',
                type: 'multiple_choice',
                prompt: 'In Luke 24:44, which three divisions of the Hebrew Scriptures does Jesus reference?',
                options: [
                  'Law of Moses, Prophets, and Psalms',
                  'Gospels, Acts, and Revelation',
                  'Judges, Kings, and Chronicles',
                  'Proverbs, Ecclesiastes, and Job',
                ],
                correctIndex: 0,
                explanation:
                  'Jesus cites the traditional threefold Jewish division: the Law (Torah), the Prophets (Nevi’im), and the Writings/Psalms (Ketuvim).',
                reference: 'Luke 24:44',
              },
              {
                id: 'f3-s2',
                type: 'matching',
                prompt: 'Connect each biblical book with its testament.',
                pairs: [
                  { id: 'm1', left: 'Genesis', right: 'Old Testament · Origins' },
                  { id: 'm2', left: 'Isaiah', right: 'Old Testament · Prophecy' },
                  { id: 'm3', left: 'Romans', right: 'New Testament · Epistle' },
                  { id: 'm4', left: 'Acts', right: 'New Testament · Church History' },
                ],
                explanation:
                  'Knowing where each book sits in the two Testaments helps trace promises from the Old Testament into their New Testament fulfillment.',
                reference: '2 Timothy 3:16',
              },
              {
                id: 'f3-s3',
                type: 'true_false',
                statement: 'Genesis 1 teaches that every human being—not only rulers—bears the image of God.',
                correctAnswer: true,
                explanation:
                  'Correct! Genesis 1:27 affirms equal, God-given dignity for every man and woman.',
                reference: 'Genesis 1:27',
              },
              {
                id: 'f3-s4',
                type: 'fill_blank',
                beforeBlank: 'The heavens declare the ',
                afterBlank: ' of God, and the sky above proclaims his handiwork.',
                wordBank: ['glory', 'shadow', 'silence', 'burden'],
                correctWord: 'glory',
                explanation:
                  'Psalm 19:1 celebrates creation itself as a silent testimony to the Creator’s glory.',
                reference: 'Psalm 19:1',
              },
            ],
          },
        ],
      },
      {
        id: 'foundations-u2',
        title: 'Unit 2 · Covenant & Promise',
        description: 'Trace God’s faithful promises through Abraham, the Exodus, and David.',
        lessons: [
          {
            id: 'foundations-4',
            journeyId: 'foundations',
            unitId: 'foundations-u2',
            title: 'The Call of Abraham',
            subtitle: 'Blessed to be a blessing',
            kind: 'lesson',
            xpReward: 35,
            estimatedMinutes: 3,
            scriptureFocus: 'Genesis 12:1–3',
            steps: [
              {
                id: 'f4-s1',
                type: 'scripture',
                title: 'A Promise for All Nations',
                reference: 'Genesis 12:2–3',
                passage:
                  'And I will make of you a great nation, and I will bless you and make your name great, so that you will be a blessing... and in you all the families of the earth shall be blessed.',
                highlightPhrase: 'all the families of the earth shall be blessed',
                insight:
                  'God’s call to Abraham was never meant for one family alone—from the start, the covenant aimed at bringing blessing to every nation.',
              },
              {
                id: 'f4-s2',
                type: 'multiple_choice',
                prompt: 'What was the ultimate purpose of God blessing Abraham in Genesis 12:2?',
                options: [
                  'So that he would become a blessing to all families of the earth',
                  'So that he could build an empire in Egypt',
                  'So that he would stay in Ur forever',
                  'So that he could rule over Rome',
                ],
                correctIndex: 0,
                explanation:
                  'God explicitly told Abraham, "you will be a blessing... in you all the families of the earth shall be blessed."',
                reference: 'Genesis 12:2–3',
              },
              {
                id: 'f4-s3',
                type: 'fill_blank',
                beforeBlank: 'And Abram believed the Lord, and he counted it to him as ',
                afterBlank: '.',
                wordBank: ['righteousness', 'gold', 'tribute', 'strength'],
                correctWord: 'righteousness',
                explanation:
                  'Genesis 15:6 becomes a cornerstone verse later quoted by Paul in Romans 4 and Galatians 3.',
                reference: 'Genesis 15:6',
              },
              {
                id: 'f4-s4',
                type: 'true_false',
                statement: 'God asked Abraham to count the stars as a sign of how numerous his descendants would be.',
                correctAnswer: true,
                explanation:
                  'Yes! In Genesis 15:5, God brought Abraham outside under the night sky and promised descendants as numerous as the stars.',
                reference: 'Genesis 15:5',
              },
            ],
          },
          {
            id: 'foundations-5',
            journeyId: 'foundations',
            unitId: 'foundations-u2',
            title: 'Covenant Challenge',
            subtitle: 'Connect key moments in Israel’s story',
            kind: 'challenge',
            xpReward: 50,
            estimatedMinutes: 4,
            scriptureFocus: 'Genesis · Exodus · 2 Samuel',
            steps: [
              {
                id: 'f5-s1',
                type: 'ordering',
                prompt: 'Arrange these foundational biblical covenants in historical order.',
                itemsInCorrectOrder: [
                  'Noah & Creation (Rainbow sign)',
                  'Abraham (Promise of blessing to all nations)',
                  'Moses at Sinai (Law & Liberation)',
                  'David (Promise of an enduring kingdom)',
                ],
                explanation:
                  'Each covenant builds forward: preserving creation (Noah), forming a blessing family (Abraham), shaping a covenant people (Sinai), and promising a faithful King (David).',
                reference: 'Genesis 9 · Genesis 12 · Exodus 19 · 2 Samuel 7',
              },
              {
                id: 'f5-s2',
                type: 'matching',
                prompt: 'Pair each covenant figure with the key sign or promise.',
                pairs: [
                  { id: 'c1', left: 'Noah', right: 'Bow in the clouds' },
                  { id: 'c2', left: 'Abraham', right: 'Stars in the sky' },
                  { id: 'c3', left: 'Moses', right: 'Stone tablets at Sinai' },
                  { id: 'c4', left: 'David', right: 'An enduring throne' },
                ],
                explanation:
                  'Throughout Scripture, God gives tangible signs and promises so His faithfulness is remembered across generations.',
                reference: '2 Samuel 7:16',
              },
              {
                id: 'f5-s3',
                type: 'multiple_choice',
                prompt: 'Before giving the Ten Commandments at Sinai, how does God introduce Himself in Exodus 20:2?',
                options: [
                  'As the God who brought Israel out of slavery in Egypt',
                  'As a distant ruler demanding gold',
                  'As the builder of Babylon',
                  'As a silent observer of history',
                ],
                correctIndex: 0,
                explanation:
                  'Grace precedes law: God rescues Israel from slavery first, then gives instructions for living in freedom.',
                reference: 'Exodus 20:2',
              },
            ],
          },
          {
            id: 'foundations-6',
            journeyId: 'foundations',
            unitId: 'foundations-u2',
            title: 'Foundations Milestone',
            subtitle: 'From promise to fulfillment',
            kind: 'milestone',
            xpReward: 60,
            estimatedMinutes: 3,
            scriptureFocus: 'Jeremiah 31:31–33 · Luke 22:20',
            steps: [
              {
                id: 'f6-s1',
                type: 'scripture',
                title: 'A Law Written on the Heart',
                reference: 'Jeremiah 31:33',
                passage:
                  'For this is the covenant that I will make with the house of Israel after those days, declares the Lord: I will put my law within them, and I will write it on their hearts.',
                highlightPhrase: 'write it on their hearts',
                insight:
                  'Jeremiah looked ahead to a New Covenant where obedience flows from transformed hearts rather than external stone tablets.',
              },
              {
                id: 'f6-s2',
                type: 'fill_blank',
                beforeBlank: 'I will put my law within them, and I will write it on their ',
                afterBlank: '.',
                wordBank: ['hearts', 'gates', 'scrolls', 'banners'],
                correctWord: 'hearts',
                explanation:
                  'Jeremiah 31:33 promises internal renewal—writing God’s instruction directly on the human heart.',
                reference: 'Jeremiah 31:33',
              },
              {
                id: 'f6-s3',
                type: 'true_false',
                statement: 'The New Testament presents Jesus’ life and self-giving love as the fulfillment of Israel’s covenant promises.',
                correctAnswer: true,
                explanation:
                  'Yes! At the Last Supper (Luke 22:20), Jesus explicitly speaks of "the new covenant in my blood."',
                reference: 'Luke 22:20',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'gospels',
    level: 'discover',
    title: 'Way of the Gospels',
    subtitle: 'Teachings & Parables of Jesus',
    description:
      'Walk through the Sermon on the Mount and Jesus’ unforgettable parables about the Kingdom of God.',
    coverImage: '/src/assets/images/journey_gospels_cover_1796859250936.jpg',
    accentHex: '#266473',
    units: [
      {
        id: 'gospels-u1',
        title: 'Unit 1 · Sermon on the Mount',
        description: 'Explore the Beatitudes, salt and light, and the Lord’s Prayer.',
        lessons: [
          {
            id: 'gospels-1',
            journeyId: 'gospels',
            unitId: 'gospels-u1',
            title: 'The Beatitudes',
            subtitle: 'Upside-down kingdom blessings',
            kind: 'lesson',
            xpReward: 35,
            estimatedMinutes: 3,
            scriptureFocus: 'Matthew 5:3–10',
            steps: [
              {
                id: 'g1-s1',
                type: 'scripture',
                title: 'Blessed Are the Peacemakers',
                reference: 'Matthew 5:3–9',
                passage:
                  'Blessed are the poor in spirit, for theirs is the kingdom of heaven... Blessed are the meek, for they shall inherit the earth... Blessed are the peacemakers, for they shall be called sons of God.',
                highlightPhrase: 'Blessed are the peacemakers',
                insight:
                  'In Jesus’ opening words on the hillside, God’s favor rests not on the powerful or self-sufficient, but on the humble, merciful, and peace-seeking.',
              },
              {
                id: 'g1-s2',
                type: 'matching',
                prompt: 'Match each Beatitude to its promised blessing in Matthew 5.',
                pairs: [
                  { id: 'b1', left: 'Poor in spirit', right: 'Theirs is the kingdom of heaven' },
                  { id: 'b2', left: 'Those who mourn', right: 'They shall be comforted' },
                  { id: 'b3', left: 'The meek', right: 'They shall inherit the earth' },
                  { id: 'b4', left: 'The pure in heart', right: 'They shall see God' },
                ],
                explanation:
                  'Each Beatitude pairs a posture of vulnerability or faithfulness with God’s abundant restoration.',
                reference: 'Matthew 5:3–8',
              },
              {
                id: 'g1-s3',
                type: 'fill_blank',
                beforeBlank: 'Blessed are the ',
                afterBlank: ', for they shall be called sons of God.',
                wordBank: ['peacemakers', 'conquerors', 'wealthy', 'scribes'],
                correctWord: 'peacemakers',
                explanation:
                  'Matthew 5:9 honors active peacemakers—those who reconcile and mend broken relationships.',
                reference: 'Matthew 5:9',
              },
              {
                id: 'g1-s4',
                type: 'true_false',
                statement: 'In Matthew 5, Jesus tells his disciples they are both the "salt of the earth" and the "light of the world."',
                correctAnswer: true,
                explanation:
                  'Right after the Beatitudes (Matthew 5:13–14), Jesus uses salt (preserving/flavoring) and light (illuminating) to describe his followers’ calling.',
                reference: 'Matthew 5:13–14',
              },
            ],
          },
          {
            id: 'gospels-2',
            journeyId: 'gospels',
            unitId: 'gospels-u1',
            title: 'The Lord’s Prayer',
            subtitle: 'How Jesus taught disciples to pray',
            kind: 'lesson',
            xpReward: 35,
            estimatedMinutes: 3,
            scriptureFocus: 'Matthew 6:9–13',
            steps: [
              {
                id: 'g2-s1',
                type: 'scripture',
                title: 'Pray Then Like This',
                reference: 'Matthew 6:9–11',
                passage:
                  'Our Father in heaven, hallowed be your name. Your kingdom come, your will be done, on earth as it is in heaven. Give us this day our daily bread.',
                highlightPhrase: 'on earth as it is in heaven',
                insight:
                  'The Lord’s Prayer moves from worship ("hallowed be your name") and God’s purposes ("your kingdom come") to humble daily trust ("daily bread" and forgiveness).',
              },
              {
                id: 'g2-s2',
                type: 'ordering',
                prompt: 'Place the petitions of the Lord’s Prayer in order.',
                itemsInCorrectOrder: [
                  'Our Father in heaven, hallowed be your name',
                  'Your kingdom come, your will be done',
                  'Give us this day our daily bread',
                  'Forgive us our debts, as we also have forgiven our debtors',
                ],
                explanation:
                  'Notice how the prayer begins centered on God’s honor and kingdom before turning to daily provision and mutual forgiveness.',
                reference: 'Matthew 6:9–12',
              },
              {
                id: 'g2-s3',
                type: 'multiple_choice',
                prompt: 'What does Jesus connect directly with asking God for forgiveness in Matthew 6:12?',
                options: [
                  'Forgiving those who have wronged us',
                  'Traveling to Jerusalem',
                  'Memorizing genealogies',
                  'Offering gold coins',
                ],
                correctIndex: 0,
                explanation:
                  'Receiving God’s mercy goes hand in hand with extending forgiveness to others.',
                reference: 'Matthew 6:12–15',
              },
            ],
          },
          {
            id: 'gospels-3',
            journeyId: 'gospels',
            unitId: 'gospels-u1',
            title: 'Sermon Checkpoint',
            subtitle: 'House built on the rock',
            kind: 'checkpoint',
            xpReward: 45,
            estimatedMinutes: 3,
            scriptureFocus: 'Matthew 7:12–27',
            steps: [
              {
                id: 'g3-s1',
                type: 'fill_blank',
                beforeBlank: 'So whatever you wish that others would do to you, do also to ',
                afterBlank: '.',
                wordBank: ['them', 'kings', 'strangers only', 'yourself'],
                correctWord: 'them',
                explanation:
                  'Matthew 7:12 states the Golden Rule, summarizing the Law and the Prophets.',
                reference: 'Matthew 7:12',
              },
              {
                id: 'g3-s2',
                type: 'multiple_choice',
                prompt: 'In the closing parable of the Sermon on the Mount, who is compared to a wise builder on solid rock?',
                options: [
                  'Everyone who hears Jesus’ words and puts them into practice',
                  'Anyone who builds the tallest tower',
                  'Only scholars who live in stone houses',
                  'People who avoid storms altogether',
                ],
                correctIndex: 0,
                explanation:
                  'Hearing AND doing Jesus’ teachings anchors life like a house built on bedrock when storms arrive.',
                reference: 'Matthew 7:24–25',
              },
              {
                id: 'g3-s3',
                type: 'true_false',
                statement: 'In Matthew 6:26, Jesus points to birds of the air and lilies of the field to counsel against anxious worry.',
                correctAnswer: true,
                explanation:
                  'Yes! Jesus invites his listeners to notice God’s faithful care for creation and seek first God’s kingdom.',
                reference: 'Matthew 6:26–33',
              },
            ],
          },
        ],
      },
      {
        id: 'gospels-u2',
        title: 'Unit 2 · Parables of the Kingdom',
        description: 'Uncover the meaning behind Jesus’ most beloved stories.',
        lessons: [
          {
            id: 'gospels-4',
            journeyId: 'gospels',
            unitId: 'gospels-u2',
            title: 'The Good Samaritan',
            subtitle: 'Who is my neighbor?',
            kind: 'lesson',
            xpReward: 40,
            estimatedMinutes: 3,
            scriptureFocus: 'Luke 10:25–37',
            steps: [
              {
                id: 'g4-s1',
                type: 'scripture',
                title: 'Compassion Across Boundaries',
                reference: 'Luke 10:33–34',
                passage:
                  'But a Samaritan, as he journeyed, came to where he was, and when he saw him, he had compassion. He went to him and bound up his wounds, pouring on oil and wine.',
                highlightPhrase: 'when he saw him, he had compassion',
                insight:
                  'Because Samaritans and Judeans had deep historical tensions, Jesus’ listeners would have been stunned that the Samaritan—not the religious officials—embodied true neighborly love.',
              },
              {
                id: 'g4-s2',
                type: 'multiple_choice',
                prompt: 'How did Jesus reframe the lawyer’s question "Who is my neighbor?" at the end of the parable?',
                options: [
                  'By asking who proved to be a neighbor to the wounded traveler',
                  'By listing distant relatives',
                  'By restricting love to one’s hometown',
                  'By naming local tax collectors',
                ],
                correctIndex: 0,
                explanation:
                  'Instead of defining limits on whom we must love, Jesus asks us to become a merciful neighbor to anyone in need.',
                reference: 'Luke 10:36–37',
              },
              {
                id: 'g4-s3',
                type: 'true_false',
                statement: 'In Luke 10, both a priest and a Levite passed by on the other side before the Samaritan stopped.',
                correctAnswer: true,
                explanation:
                  'Yes—both passed by, highlighting the contrast with the Samaritan’s costly compassion.',
                reference: 'Luke 10:31–33',
              },
            ],
          },
          {
            id: 'gospels-5',
            journeyId: 'gospels',
            unitId: 'gospels-u2',
            title: 'Parables Milestone',
            subtitle: 'Seeds, treasure & lost things found',
            kind: 'milestone',
            xpReward: 60,
            estimatedMinutes: 4,
            scriptureFocus: 'Matthew 13 · Luke 15',
            steps: [
              {
                id: 'g5-s1',
                type: 'matching',
                prompt: 'Match each parable of Jesus to its central kingdom insight.',
                pairs: [
                  { id: 'k1', left: 'Mustard Seed', right: 'Small beginnings grow remarkably wide' },
                  { id: 'k2', left: 'Hidden Treasure', right: 'The Kingdom is worth joyful sacrifice' },
                  { id: 'k3', left: 'Lost Sheep', right: 'God rejoices deeply over one restored life' },
                  { id: 'k4', left: 'Prodigal Son', right: 'A father’s welcoming grace runs to meet us' },
                ],
                explanation:
                  'Jesus’ parables reveal a Kingdom of surprising growth, unmatched value, and welcoming mercy.',
                reference: 'Matthew 13 · Luke 15',
              },
              {
                id: 'g5-s2',
                type: 'fill_blank',
                beforeBlank: 'In Luke 15, the father ran, embraced his returning son, and ',
                afterBlank: ' him.',
                wordBank: ['kissed', 'scolded', 'taxed', 'ignored'],
                correctWord: 'kissed',
                explanation:
                  'While the son was still a long way off, the father felt compassion, ran, embraced him, and kissed him—a vivid picture of divine grace.',
                reference: 'Luke 15:20',
              },
              {
                id: 'g5-s3',
                type: 'multiple_choice',
                prompt: 'In the Parable of the Sower (Matthew 13), what does the seed falling on good soil represent?',
                options: [
                  'One who hears the word, understands it, and bears fruit',
                  'One who hears quickly and forgets',
                  'One who hides wisdom underground',
                  'One who refuses to listen',
                ],
                correctIndex: 0,
                explanation:
                  'Good soil represents an open, attentive heart that nurtures the word until it yields lasting fruit.',
                reference: 'Matthew 13:23',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'psalms',
    level: 'understand',
    title: 'Poetry & Psalms',
    subtitle: 'Songs of Trust, Praise & Wisdom',
    description:
      'Learn how Hebrew poetry uses imagery and parallelism to express honest prayer, lament, and joy.',
    coverImage: '/src/assets/images/journey_psalms_cover_1796859251038.jpg',
    accentHex: '#B58938',
    units: [
      {
        id: 'psalms-u1',
        title: 'Unit 1 · Songs of Trust',
        description: 'Explore Psalm 23, Psalm 1, and how biblical poetry works.',
        lessons: [
          {
            id: 'psalms-1',
            journeyId: 'psalms',
            unitId: 'psalms-u1',
            title: 'The Good Shepherd',
            subtitle: 'Walking through Psalm 23',
            kind: 'lesson',
            xpReward: 35,
            estimatedMinutes: 3,
            scriptureFocus: 'Psalm 23:1–6',
            steps: [
              {
                id: 'p1-s1',
                type: 'scripture',
                title: 'Beside Still Waters',
                reference: 'Psalm 23:1–3',
                passage:
                  'The Lord is my shepherd; I shall not want. He makes me lie down in green pastures. He leads me beside still waters. He restores my soul.',
                highlightPhrase: 'He restores my soul',
                insight:
                  'Psalm 23 shifts naturally between two intimate metaphors: a careful Shepherd guiding sheep through rugged valleys, and a gracious Host welcoming a guest to a banquet table.',
              },
              {
                id: 'p1-s2',
                type: 'fill_blank',
                beforeBlank: 'Even though I walk through the valley of the shadow of death, I will fear no ',
                afterBlank: ', for you are with me.',
                wordBank: ['evil', 'storm', 'night', 'distance'],
                correctWord: 'evil',
                explanation:
                  'Psalm 23:4 grounds courage not in the absence of dark valleys, but in God’s nearness ("for you are with me").',
                reference: 'Psalm 23:4',
              },
              {
                id: 'p1-s3',
                type: 'true_false',
                statement: 'Hebrew poetry relies mainly on rhyming end-words like modern English verse.',
                correctAnswer: false,
                explanation:
                  'Instead of word-end rhyme, Hebrew poetry uses "parallelism"—rhyming thoughts and images across paired lines so its beauty translates into every language.',
                reference: 'Psalm 23:1–2',
              },
              {
                id: 'p1-s4',
                type: 'multiple_choice',
                prompt: 'Which two companions does the psalmist say will pursue him all the days of his life in Psalm 23:6?',
                options: [
                  'Goodness and mercy',
                  'Thunder and lightning',
                  'Gold and silver',
                  'Fame and power',
                ],
                correctIndex: 0,
                explanation:
                  '"Surely goodness and mercy shall follow me all the days of my life, and I shall dwell in the house of the Lord forever."',
                reference: 'Psalm 23:6',
              },
            ],
          },
          {
            id: 'psalms-2',
            journeyId: 'psalms',
            unitId: 'psalms-u1',
            title: 'Rooted by Streams',
            subtitle: 'Psalm 1 & the tree of life',
            kind: 'milestone',
            xpReward: 55,
            estimatedMinutes: 3,
            scriptureFocus: 'Psalm 1:1–3',
            steps: [
              {
                id: 'p2-s1',
                type: 'scripture',
                title: 'A Tree Planted by Water',
                reference: 'Psalm 1:2–3',
                passage:
                  'But his delight is in the law of the Lord, and on his law he meditates day and night. He is like a tree planted by streams of water that yields its fruit in its season.',
                highlightPhrase: 'planted by streams of water',
                insight:
                  'The Hebrew word for "meditate" (hagah) means to murmur or quietly ponder aloud—slowly absorbing Scripture like roots drawing from steady water.',
              },
              {
                id: 'p2-s2',
                type: 'matching',
                prompt: 'Match each Psalm 1 image to its meaning.',
                pairs: [
                  { id: 'ps1', left: 'Streams of water', right: 'Steady nourishment of God’s word' },
                  { id: 'ps2', left: 'Fruit in its season', right: 'Patient, lasting character' },
                  { id: 'ps3', left: 'Leaf does not wither', right: 'Resilience in dry times' },
                  { id: 'ps4', left: 'Chaff in the wind', right: 'Rootless, fleeting pursuits' },
                ],
                explanation:
                  'Psalm 1 opens the entire Psalter by contrasting rooted, nourished wisdom with weightless chaff.',
                reference: 'Psalm 1:3–4',
              },
              {
                id: 'p2-s3',
                type: 'true_false',
                statement: 'Psalm 1 introduces the entire Book of Psalms by praising delight in God’s instruction.',
                correctAnswer: true,
                explanation:
                  'Yes! Psalm 1 and 2 serve as the twin gateway into the 150 Psalms.',
                reference: 'Psalm 1:1–2',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'epistles',
    level: 'deepen',
    title: 'Letters to the Early Church',
    subtitle: 'Faith, Hope & Community',
    description:
      'Step into the correspondence of Paul and James to see how theology shaped everyday love and unity.',
    coverImage: '/src/assets/images/journey_epistles_cover_1796859251373.jpg',
    accentHex: '#1E7F4F',
    units: [
      {
        id: 'epistles-u1',
        title: 'Unit 1 · Faith, Hope & Love',
        description: 'Explore 1 Corinthians 13, Galatians 5, and Philippians.',
        lessons: [
          {
            id: 'epistles-1',
            journeyId: 'epistles',
            unitId: 'epistles-u1',
            title: 'The Fruit of the Spirit',
            subtitle: 'Nine traits of a renewed life',
            kind: 'lesson',
            xpReward: 35,
            estimatedMinutes: 3,
            scriptureFocus: 'Galatians 5:22–23',
            steps: [
              {
                id: 'e1-s1',
                type: 'scripture',
                title: 'Growing Together as One Fruit',
                reference: 'Galatians 5:22–23',
                passage:
                  'But the fruit of the Spirit is love, joy, peace, patience, kindness, goodness, faithfulness, gentleness, self-control; against such things there is no law.',
                highlightPhrase: 'love, joy, peace, patience',
                insight:
                  'Notice Paul uses the singular word "fruit"—not nine disconnected medals, but one integrated harvest of Christlike character.',
              },
              {
                id: 'e1-s2',
                type: 'fill_blank',
                beforeBlank: 'The fruit of the Spirit is love, joy, peace, ',
                afterBlank: ', kindness, goodness, faithfulness, gentleness, self-control.',
                wordBank: ['patience', 'ambition', 'rivalry', 'eloquence'],
                correctWord: 'patience',
                explanation:
                  'Patience (long-suffering) follows love, joy, and peace in Galatians 5:22.',
                reference: 'Galatians 5:22',
              },
              {
                id: 'e1-s3',
                type: 'true_false',
                statement: 'Paul describes spiritual maturity as "fruit" that grows naturally rather than self-made boasting.',
                correctAnswer: true,
                explanation:
                  'Fruit grows organically from staying connected to the Spirit, producing humility rather than pride.',
                reference: 'Galatians 5:25',
              },
            ],
          },
          {
            id: 'epistles-2',
            journeyId: 'epistles',
            unitId: 'epistles-u1',
            title: 'The Greatest of These',
            subtitle: 'Love in 1 Corinthians 13',
            kind: 'milestone',
            xpReward: 60,
            estimatedMinutes: 3,
            scriptureFocus: '1 Corinthians 13:4–13',
            steps: [
              {
                id: 'e2-s1',
                type: 'scripture',
                title: 'The More Excellent Way',
                reference: '1 Corinthians 13:4–7, 13',
                passage:
                  'Love is patient and kind; love does not envy or boast; it is not arrogant or rude... So now faith, hope, and love abide, these three; but the greatest of these is love.',
                highlightPhrase: 'the greatest of these is love',
                insight:
                  'Paul wrote 1 Corinthians 13 to a divided church competing over spiritual gifts—reminding them that gifts without love are empty noise.',
              },
              {
                id: 'e2-s2',
                type: 'multiple_choice',
                prompt: 'In 1 Corinthians 13:13, which three virtues abide forever, and which is named the greatest?',
                options: [
                  'Faith, hope, and love — greatest is love',
                  'Knowledge, courage, and wealth — greatest is knowledge',
                  'Speech, prophecy, and fasting — greatest is prophecy',
                  'Law, justice, and honor — greatest is honor',
                ],
                correctIndex: 0,
                explanation:
                  'Faith, hope, and love abide, and love is the greatest because it reflects God’s own eternal character.',
                reference: '1 Corinthians 13:13',
              },
              {
                id: 'e2-s3',
                type: 'ordering',
                prompt: 'Order the opening descriptions of love in 1 Corinthians 13:4–7.',
                itemsInCorrectOrder: [
                  'Love is patient and kind',
                  'Love does not envy or boast',
                  'It does not insist on its own way',
                  'Love bears all things, believes all things, hopes all things',
                ],
                explanation:
                  'Paul paints love not as a fleeting emotion, but as resilient, humble, everyday faithfulness.',
                reference: '1 Corinthians 13:4–7',
              },
            ],
          },
        ],
      },
    ],
  },
];

export function getAllLessons(): Lesson[] {
  return JOURNEYS.flatMap((j) => j.units.flatMap((u) => u.lessons));
}

export function getLessonById(lessonId: string): Lesson | undefined {
  return getAllLessons().find((l) => l.id === lessonId);
}

export function getJourneyById(journeyId: string): Journey | undefined {
  return JOURNEYS.find((j) => j.id === journeyId);
}

export function isLessonUnlocked(
  journey: Journey,
  lessonId: string,
  completedLessonIds: string[],
): boolean {
  const flatLessons = journey.units.flatMap((u) => u.lessons);
  const idx = flatLessons.findIndex((l) => l.id === lessonId);
  if (idx <= 0) return true;
  const previousLesson = flatLessons[idx - 1];
  return completedLessonIds.includes(previousLesson.id) || completedLessonIds.includes(lessonId);
}

export function getNextLessonForJourney(
  journey: Journey,
  completedLessonIds: string[],
): Lesson {
  const flatLessons = journey.units.flatMap((u) => u.lessons);
  const nextIncomplete = flatLessons.find((l) => !completedLessonIds.includes(l.id));
  return nextIncomplete ?? flatLessons[0];
}

const LESSON_FORMATION_OVERRIDES: Record<string, LessonFormationPrompts> = {
  'foundations-1': {
    keyTruth: 'Scripture is not a collection of disconnected quotes—it is one unified story equipping us for everyday good.',
    meditatePrompt: 'Which part of Scripture feels most familiar to you right now, and which part are you most curious to explore?',
    prayerStarter: 'Lord, open my eyes to see the beauty and unity of your Word as I read it day by day.',
    liveItStep: 'Open one book of the Bible you rarely read and spend two unhurried minutes in its opening chapter.',
  },
  'foundations-2': {
    keyTruth: 'Every human being bears the image of God, and Sabbath rest is woven into the rhythm of creation itself.',
    meditatePrompt: 'How does remembering that every person bears God’s image shape the way you treat someone difficult today?',
    prayerStarter: 'Creator God, thank you for calling creation good and inviting me into your rhythm of purposeful work and rest.',
    liveItStep: 'Show intentional dignity and warmth to someone who is often overlooked today.',
  },
  'foundations-4': {
    keyTruth: 'God blesses His people so that they become a channel of blessing to every family on earth.',
    meditatePrompt: 'Where has God placed a gift, resource, or opportunity in your life that could bless someone else this week?',
    prayerStarter: 'Faithful God, give me Abraham’s trust to step forward when you call, and make my life a blessing to others.',
    liveItStep: 'Do one quiet, generous act for a neighbor, friend, or coworker today without expecting credit.',
  },
  'gospels-1': {
    keyTruth: 'In Jesus’ Kingdom, God’s blessing rests on the humble, merciful, pure-hearted, and peacemaking.',
    meditatePrompt: 'Which of the Beatitudes speaks most directly to the season of life you are walking through today?',
    prayerStarter: 'Jesus, shape my heart with your upside-down Kingdom values—make me humble, merciful, and a maker of peace.',
    liveItStep: 'Bring calm and reconciliation into one tense conversation or relationship today.',
  },
  'gospels-2': {
    keyTruth: 'Prayer begins by lifting our eyes to our Father’s honor and Kingdom before entrusting our daily needs to Him.',
    meditatePrompt: 'What is one "daily bread" need you want to place honestly into your Father’s hands today?',
    prayerStarter: 'Our Father in heaven, hallowed be your name. Your kingdom come in my home, work, and heart today.',
    liveItStep: 'Pray the Lord’s Prayer slowly aloud once today, pausing after each phrase to make it personal.',
  },
  'gospels-4': {
    keyTruth: 'Jesus turns "Who counts as my neighbor?" into "Who can I become a merciful neighbor to today?"',
    meditatePrompt: 'What usually makes you hurry past someone in need—and how can you slow down with compassion today?',
    prayerStarter: 'Lord, give me eyes that actually see the people around me and courage to show costly compassion.',
    liveItStep: 'Check in sincerely on one person who may be carrying a quiet burden this week.',
  },
  'psalms-1': {
    keyTruth: 'Courage in dark valleys does not come from easy circumstances, but from the Shepherd’s nearness.',
    meditatePrompt: 'Which line of Psalm 23 brings the deepest steadiness to your soul right now?',
    prayerStarter: 'Lord, you are my Shepherd. Lead me beside still waters and restore my soul today.',
    liveItStep: 'Read Psalm 23 once slowly before bed tonight, letting each sentence settle your thoughts.',
  },
  'psalms-2': {
    keyTruth: 'Quietly meditating on Scripture day by day roots your life like a tree beside steady streams of water.',
    meditatePrompt: 'What daily habit nourishes your spirit most—and what "chaff" distraction can you trim back?',
    prayerStarter: 'God, plant my heart deeply beside the streams of your Word so my life bears steady fruit in season.',
    liveItStep: 'Pick one verse from this lesson to revisit once this afternoon.',
  },
  'epistles-1': {
    keyTruth: 'Spiritual maturity is organic fruit grown by staying close to the Spirit—not self-made striving.',
    meditatePrompt: 'Which aspect of the fruit of the Spirit (love, joy, peace, patience, kindness...) do you need most today?',
    prayerStarter: 'Holy Spirit, cultivate your fruit in me today—especially where my own patience and strength run dry.',
    liveItStep: 'Practice one deliberate moment of patience or gentleness in a situation that normally frustrates you.',
  },
  'epistles-2': {
    keyTruth: 'Without patient, self-giving love, even the most impressive knowledge or spiritual gifts ring hollow.',
    meditatePrompt: 'Read 1 Corinthians 13:4–7 replacing the word "love" with your own name—where does it gently challenge you?',
    prayerStarter: 'Lord, teach me the more excellent way of patient, humble, resilient love today.',
    liveItStep: 'Encourage someone specifically today with words that build them up rather than compare.',
  },
};

export function getLessonFormationPrompts(lesson: Lesson): LessonFormationPrompts {
  const override = LESSON_FORMATION_OVERRIDES[lesson.id];
  if (override) return override;

  const scriptureStep = lesson.steps.find((s) => s.type === 'scripture');
  return {
    keyTruth:
      scriptureStep?.insight ??
      `Take the truth of ${lesson.scriptureFocus} from your head into your daily walk.`,
    meditatePrompt: `What stood out to you most from ${lesson.scriptureFocus} ("${lesson.title}"), and why does it matter today?`,
    prayerStarter: `Lord, thank you for meeting me in ${lesson.scriptureFocus}. Write this truth on my heart and guide my steps today.`,
    liveItStep: `Carry one insight from ${lesson.title} into a real conversation, choice, or moment of prayer today.`,
  };
}

export interface BibleBookCategory {
  id: 'law' | 'history' | 'poetry' | 'prophets' | 'nt';
  title: string;
  subtitle: string;
  books: string[];
  linkedJourneyId: string;
}

export const BIBLE_BOOK_CATEGORIES: BibleBookCategory[] = [
  {
    id: 'law',
    title: '1. Law & Beginnings',
    subtitle: 'Creation, Patriarchs & Covenant',
    books: ['Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy'],
    linkedJourneyId: 'foundations',
  },
  {
    id: 'history',
    title: '2. History & Kingdom',
    subtitle: 'Judges, Kings, Exile & Return',
    books: [
      'Joshua',
      'Judges',
      'Ruth',
      '1 Samuel',
      '2 Samuel',
      '1 Kings',
      '2 Kings',
      'Ezra',
      'Nehemiah',
      'Esther',
    ],
    linkedJourneyId: 'foundations',
  },
  {
    id: 'poetry',
    title: '3. Poetry & Wisdom',
    subtitle: 'Prayers, Songs & Proverbs',
    books: ['Job', 'Psalms', 'Proverbs', 'Ecclesiastes', 'Song of Solomon'],
    linkedJourneyId: 'psalms',
  },
  {
    id: 'prophets',
    title: '4. Prophets & Promise',
    subtitle: 'Justice, Hope & New Covenant',
    books: [
      'Isaiah',
      'Jeremiah',
      'Ezekiel',
      'Daniel',
      'Hosea',
      'Amos',
      'Jonah',
      'Micah',
      'Malachi',
    ],
    linkedJourneyId: 'foundations',
  },
  {
    id: 'nt',
    title: '5. Gospels & Letters',
    subtitle: 'Jesus, Acts & Early Church',
    books: [
      'Matthew',
      'Mark',
      'Luke',
      'John',
      'Acts',
      'Romans',
      '1 Corinthians',
      'Galatians',
      'Ephesians',
      'Philippians',
      'James',
      '1 Peter',
      'Revelation',
    ],
    linkedJourneyId: 'gospels',
  },
];

export interface BibleGoalCategoryOption {
  id: string;
  categoryLabel: string;
  goalLabel: string;
  description: string;
  preferredJourneyId: string;
}

export const BIBLE_GOAL_CATEGORIES: BibleGoalCategoryOption[] = [
  {
    id: 'big-story',
    categoryLabel: 'Story & Foundations',
    goalLabel: "Understand the Bible's Big Story",
    description: 'Connect Creation, Covenants, and Prophets into one unified narrative.',
    preferredJourneyId: 'foundations',
  },
  {
    id: 'jesus-teachings',
    categoryLabel: 'Life of Jesus',
    goalLabel: "Learn Jesus' Teachings & Parables",
    description: 'Walk through the Sermon on the Mount and Kingdom parables.',
    preferredJourneyId: 'gospels',
  },
  {
    id: 'psalms-wisdom',
    categoryLabel: 'Wisdom & Prayer',
    goalLabel: 'Explore Psalms & Biblical Poetry',
    description: 'Build reflection habits in Hebrew poetry, laments, and Proverbs.',
    preferredJourneyId: 'psalms',
  },
  {
    id: 'early-church',
    categoryLabel: 'Church & Letters',
    goalLabel: 'Study Early Church Letters',
    description: 'Explore Paul and James on grace, faith, hope, and love.',
    preferredJourneyId: 'epistles',
  },
  {
    id: 'unread-breadth',
    categoryLabel: 'Full-Bible Breadth',
    goalLabel: 'Explore Books I Have Not Read Yet',
    description: 'Target unfamiliar sections across all 5 biblical categories.',
    preferredJourneyId: 'foundations',
  },
];

export interface CategoryCoverage {
  categoryId: BibleBookCategory['id'];
  title: string;
  readCount: number;
  totalCount: number;
  percent: number;
  linkedJourneyId: string;
}

export interface StructuredGoalPlan {
  recommendedJourneyId: string;
  recommendedJourneyTitle: string;
  focusSummary: string;
  categoryCoverage: CategoryCoverage[];
  phases: {
    step: string;
    title: string;
    detail: string;
  }[];
}

export function structureStudyGoals(
  bibleGoals: string[],
  booksRead: string[],
  dailyGoalXp: number,
): StructuredGoalPlan {
  const readSet = new Set(booksRead);
  const categoryCoverage: CategoryCoverage[] = BIBLE_BOOK_CATEGORIES.map((cat) => {
    const readCount = cat.books.filter((b) => readSet.has(b)).length;
    return {
      categoryId: cat.id,
      title: cat.title,
      readCount,
      totalCount: cat.books.length,
      percent: Math.round((readCount / cat.books.length) * 100),
      linkedJourneyId: cat.linkedJourneyId,
    };
  });

  // Determine recommended journey based on explicit goals + unread categories
  const matchedGoalOption = BIBLE_GOAL_CATEGORIES.find((g) =>
    bibleGoals.includes(g.goalLabel),
  );

  // Find least-read category to bridge unread gaps
  const leastReadCategory = [...categoryCoverage].sort((a, b) => a.percent - b.percent)[0];
  const wantsBreadth = bibleGoals.includes('Explore Books I Have Not Read Yet');

  let recommendedJourneyId = 'foundations';
  if (wantsBreadth && leastReadCategory) {
    recommendedJourneyId =
      leastReadCategory.categoryId === 'nt' &&
      readSet.has('Matthew') &&
      readSet.has('Luke')
        ? 'epistles'
        : leastReadCategory.linkedJourneyId;
  } else if (matchedGoalOption) {
    recommendedJourneyId = matchedGoalOption.preferredJourneyId;
  } else if (booksRead.length > 0) {
    // If they've already read Genesis/Exodus & Gospels, suggest Epistles or Psalms
    const lawCoverage = categoryCoverage.find((c) => c.categoryId === 'law')?.percent ?? 0;
    const ntCoverage = categoryCoverage.find((c) => c.categoryId === 'nt')?.percent ?? 0;
    const poetryCoverage = categoryCoverage.find((c) => c.categoryId === 'poetry')?.percent ?? 0;

    if (lawCoverage >= 40 && poetryCoverage < 40) {
      recommendedJourneyId = 'psalms';
    } else if (ntCoverage >= 30 && !readSet.has('1 Corinthians')) {
      recommendedJourneyId = 'epistles';
    } else if (lawCoverage >= 40 && ntCoverage < 30) {
      recommendedJourneyId = 'gospels';
    }
  }

  const recJourney = getJourneyById(recommendedJourneyId) ?? JOURNEYS[0];
  const totalRead = booksRead.length;
  const totalBooksTracked = BIBLE_BOOK_CATEGORIES.reduce((s, c) => s + c.books.length, 0);

  const focusSummary =
    totalRead === 0
      ? `Starting fresh (${dailyGoalXp} XP/day) — begin with ${recJourney.title} to build a clear foundation.`
      : `You've read ${totalRead} of ${totalBooksTracked} key books. Your plan prioritizes ${recJourney.title} and bridges ${leastReadCategory.title.replace(/^\d+\.\s*/, '')}.`;

  const unreadSample =
    BIBLE_BOOK_CATEGORIES.find((c) => c.id === leastReadCategory.categoryId)?.books.filter(
      (b) => !readSet.has(b),
    ) ?? [];

  const phases = [
    {
      step: 'Phase 1',
      title: `Focus Journey: ${recJourney.title}`,
      detail: recJourney.subtitle,
    },
    {
      step: 'Phase 2',
      title: `Daily Pace: ${dailyGoalXp} XP / day`,
      detail: 'Complete 1 interactive lesson + Daily Scripture reflection.',
    },
    {
      step: 'Phase 3',
      title: `Next Unread Spotlight: ${leastReadCategory.title.replace(/^\d+\.\s*/, '')}`,
      detail:
        unreadSample.length > 0
          ? `Explore ${unreadSample.slice(0, 3).join(', ')} next.`
          : 'Great coverage — reinforce with Unit Checkpoints!',
    },
  ];

  return {
    recommendedJourneyId: recJourney.id,
    recommendedJourneyTitle: recJourney.title,
    focusSummary,
    categoryCoverage,
    phases,
  };
}

export interface StudyAlarmConfig {
  enabled: boolean;
  planId: string;
  time: string; // HH:MM 24h
  daysOfWeek: number[]; // 0=Sun..6=Sat
  label?: string;
}

export interface ConsistencyPlanOption {
  id: string;
  title: string;
  cadenceLabel: string;
  description: string;
  defaultTime: string;
  daysOfWeek: number[];
  recommendedDailyXp: number;
}

export const CONSISTENCY_PLANS: ConsistencyPlanOption[] = [
  {
    id: 'daily-rhythm',
    title: 'Daily Rhythm',
    cadenceLabel: '7 days / week',
    description: 'Build an unbroken daily habit—one short lesson every day at the same hour.',
    defaultTime: '07:30',
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    recommendedDailyXp: 50,
  },
  {
    id: 'weekday-anchor',
    title: 'Weekday Anchor',
    cadenceLabel: 'Mon – Fri',
    description: 'Anchor your workweek mornings or evenings with focused Scripture study.',
    defaultTime: '08:00',
    daysOfWeek: [1, 2, 3, 4, 5],
    recommendedDailyXp: 50,
  },
  {
    id: 'mwf-pulse',
    title: 'Mon · Wed · Fri Pulse',
    cadenceLabel: '3 days / week',
    description: 'A gentle three-day cadence ideal for steady pacing without pressure.',
    defaultTime: '19:30',
    daysOfWeek: [1, 3, 5],
    recommendedDailyXp: 30,
  },
  {
    id: 'weekend-deep',
    title: 'Weekend Deep Study',
    cadenceLabel: 'Sat & Sun',
    description: 'Unrushed weekend immersion across parables, psalms, and unit checkpoints.',
    defaultTime: '09:00',
    daysOfWeek: [0, 6],
    recommendedDailyXp: 80,
  },
];

export const DEFAULT_STUDY_ALARM: StudyAlarmConfig = {
  enabled: false,
  planId: 'daily-rhythm',
  time: '07:30',
  daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
  label: 'GRAPHĒ Scripture Study',
};

export function formatAlarmTimeDisplay(time24: string): string {
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

