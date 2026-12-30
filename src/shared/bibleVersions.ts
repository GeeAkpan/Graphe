export type BibleVersionId = 'bsb' | 'web' | 'net' | 'leb' | 'fbv' | 'kjv' | 'asv' | 'bbe';

export interface BibleVerse {
  verse: number;
  text: string;
}

export interface BibleChapterBundle {
  id: string;
  book: string;
  chapter: number;
  title: string;
  verses: BibleVerse[];
}

export interface BibleVersionMetadata {
  id: BibleVersionId;
  code: string;
  name: string;
  year: string;
  style: string;
  description: string;
  license: string;
}

export interface BibleVersionBundle {
  metadata: BibleVersionMetadata;
  chapters: BibleChapterBundle[];
  downloadedAt?: string;
  byteSize?: number;
}

export const BIBLE_VERSIONS: BibleVersionMetadata[] = [
  {
    id: 'bsb',
    code: 'BSB',
    name: 'Berean Standard Bible',
    year: '2020',
    style: 'Clear Modern Standard',
    description:
      'Crisp, natural contemporary English balancing word-for-word accuracy with smooth readability.',
    license: 'Public Domain (CC0)',
  },
  {
    id: 'web',
    code: 'WEB',
    name: 'World English Bible',
    year: '2020',
    style: 'Modern Readable English',
    description:
      'Clear, natural contemporary English updated directly from classic manuscript traditions.',
    license: 'Public Domain',
  },
  {
    id: 'net',
    code: 'NET',
    name: 'New English Translation',
    year: '2019',
    style: 'Modern Scholarly',
    description:
      'Fresh scholarly translation from the original Hebrew, Aramaic, and Greek manuscripts.',
    license: 'Open License',
  },
  {
    id: 'leb',
    code: 'LEB',
    name: 'Lexham English Bible',
    year: '2012',
    style: 'Modern Literal Study',
    description:
      'Transparent, close-to-the-original English translation crafted for careful Bible study.',
    license: 'Open License',
  },
  {
    id: 'fbv',
    code: 'FBV',
    name: 'Free Bible Version',
    year: '2018',
    style: 'Warm Contemporary',
    description:
      'Everyday conversational English designed to make Scripture immediately clear and personal.',
    license: 'Open License (CC BY-SA)',
  },
  {
    id: 'kjv',
    code: 'KJV',
    name: 'King James Version',
    year: '1769',
    style: 'Classic Poetic English',
    description:
      'Timeless literary cadence treasured for memorization, Psalms, and historic English phrasing.',
    license: 'Public Domain',
  },
  {
    id: 'asv',
    code: 'ASV',
    name: 'American Standard Version',
    year: '1901',
    style: 'Literal & Study-Focused',
    description:
      'Faithful word-for-word rendering prized for close textual comparison and word study.',
    license: 'Public Domain',
  },
  {
    id: 'bbe',
    code: 'BBE',
    name: 'Bible in Basic English',
    year: '1965',
    style: 'Simple Everyday English',
    description:
      'Translated using an accessible 1,000-word vocabulary for effortless reading and clarity.',
    license: 'Public Domain',
  },
];

const CHAPTERS_BY_VERSION: Partial<Record<BibleVersionId, BibleChapterBundle[]>> = {
  kjv: [
    {
      id: 'gen-1',
      book: 'Genesis',
      chapter: 1,
      title: 'Creation of Heaven and Earth',
      verses: [
        { verse: 1, text: 'In the beginning God created the heaven and the earth.' },
        { verse: 2, text: 'And the earth was without form, and void; and darkness was upon the face of the deep. And the Spirit of God moved upon the face of the waters.' },
        { verse: 3, text: 'And God said, Let there be light: and there was light.' },
        { verse: 4, text: 'And God saw the light, that it was good: and God divided the light from the darkness.' },
        { verse: 5, text: 'And God called the light Day, and the darkness he called Night. And the evening and the morning were the first day.' },
        { verse: 27, text: 'So God created man in his own image, in the image of God created he him; male and female created he them.' },
        { verse: 31, text: 'And God saw every thing that he had made, and, behold, it was very good. And the evening and the morning were the sixth day.' },
      ],
    },
    {
      id: 'psa-1',
      book: 'Psalms',
      chapter: 1,
      title: 'The Tree Planted by Rivers of Water',
      verses: [
        { verse: 1, text: 'Blessed is the man that walketh not in the counsel of the ungodly, nor standeth in the way of sinners, nor sitteth in the seat of the scornful.' },
        { verse: 2, text: 'But his delight is in the law of the LORD; and in his law doth he meditate day and night.' },
        { verse: 3, text: 'And he shall be like a tree planted by the rivers of water, that bringeth forth his fruit in his season; his leaf also shall not wither; and whatsoever he doeth shall prosper.' },
      ],
    },
    {
      id: 'psa-23',
      book: 'Psalms',
      chapter: 23,
      title: 'The LORD Is My Shepherd',
      verses: [
        { verse: 1, text: 'The LORD is my shepherd; I shall not want.' },
        { verse: 2, text: 'He maketh me to lie down in green pastures: he leadeth me beside the still waters.' },
        { verse: 3, text: 'He restoreth my soul: he leadeth me in the paths of righteousness for his name’s sake.' },
        { verse: 4, text: 'Yea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me; thy rod and thy staff they comfort me.' },
        { verse: 5, text: 'Thou preparest a table before me in the presence of mine enemies: thou anointest my head with oil; my cup runneth over.' },
        { verse: 6, text: 'Surely goodness and mercy shall follow me all the days of my life: and I will dwell in the house of the LORD for ever.' },
      ],
    },
    {
      id: 'mat-5',
      book: 'Matthew',
      chapter: 5,
      title: 'The Beatitudes',
      verses: [
        { verse: 3, text: 'Blessed are the poor in spirit: for theirs is the kingdom of heaven.' },
        { verse: 4, text: 'Blessed are they that mourn: for they shall be comforted.' },
        { verse: 5, text: 'Blessed are the meek: for they shall inherit the earth.' },
        { verse: 6, text: 'Blessed are they which do hunger and thirst after righteousness: for they shall be filled.' },
        { verse: 7, text: 'Blessed are the merciful: for they shall obtain mercy.' },
        { verse: 8, text: 'Blessed are the pure in heart: for they shall see God.' },
        { verse: 9, text: 'Blessed are the peacemakers: for they shall be called the children of God.' },
        { verse: 14, text: 'Ye are the light of the world. A city that is set on an hill cannot be hid.' },
      ],
    },
    {
      id: 'jhn-1',
      book: 'John',
      chapter: 1,
      title: 'The Word Made Flesh',
      verses: [
        { verse: 1, text: 'In the beginning was the Word, and the Word was with God, and the Word was God.' },
        { verse: 4, text: 'In him was life; and the life was the light of men.' },
        { verse: 5, text: 'And the light shineth in darkness; and the darkness comprehended it not.' },
        { verse: 14, text: 'And the Word was made flesh, and dwelt among us, (and we beheld his glory, the glory as of the only begotten of the Father,) full of grace and truth.' },
      ],
    },
    {
      id: '1co-13',
      book: '1 Corinthians',
      chapter: 13,
      title: 'The Way of Love',
      verses: [
        { verse: 4, text: 'Charity suffereth long, and is kind; charity envieth not; charity vaunteth not itself, is not puffed up,' },
        { verse: 7, text: 'Beareth all things, believeth all things, hopeth all things, endureth all things.' },
        { verse: 8, text: 'Charity never faileth: but whether there be prophecies, they shall fail; whether there be tongues, they shall cease; whether there be knowledge, it shall vanish away.' },
        { verse: 13, text: 'And now abideth faith, hope, charity, these three; but the greatest of these is charity.' },
      ],
    },
    {
      id: 'php-4',
      book: 'Philippians',
      chapter: 4,
      title: 'Peace Beyond Understanding',
      verses: [
        { verse: 4, text: 'Rejoice in the Lord alway: and again I say, Rejoice.' },
        { verse: 6, text: 'Be careful for nothing; but in every thing by prayer and supplication with thanksgiving let your requests be made known unto God.' },
        { verse: 7, text: 'And the peace of God, which passeth all understanding, shall keep your hearts and minds through Christ Jesus.' },
        { verse: 8, text: 'Finally, brethren, whatsoever things are true, whatsoever things are honest, whatsoever things are just, whatsoever things are pure, whatsoever things are lovely, whatsoever things are of good report; if there be any virtue, and if there be any praise, think on these things.' },
      ],
    },
  ],
  web: [
    {
      id: 'gen-1',
      book: 'Genesis',
      chapter: 1,
      title: 'Creation of Heaven and Earth',
      verses: [
        { verse: 1, text: 'In the beginning, God created the heavens and the earth.' },
        { verse: 2, text: 'The earth was formless and empty. Darkness was on the surface of the deep and God’s Spirit was hovering over the surface of the waters.' },
        { verse: 3, text: 'God said, “Let there be light,” and there was light.' },
        { verse: 4, text: 'God saw the light, and saw that it was good. God divided the light from the darkness.' },
        { verse: 5, text: 'God called the light “day”, and the darkness he called “night”. There was evening and there was morning, the first day.' },
        { verse: 27, text: 'God created man in his own image. In God’s image he created him; male and female he created them.' },
        { verse: 31, text: 'God saw everything that he had made, and, behold, it was very good. There was evening and there was morning, a sixth day.' },
      ],
    },
    {
      id: 'psa-1',
      book: 'Psalms',
      chapter: 1,
      title: 'The Tree Planted by Streams',
      verses: [
        { verse: 1, text: 'Blessed is the man who doesn’t walk in the counsel of the wicked, nor stand on the path of sinners, nor sit in the seat of scoffers;' },
        { verse: 2, text: 'but his delight is in Yahweh’s law. On his law he meditates day and night.' },
        { verse: 3, text: 'He will be like a tree planted by the streams of water, that produces its fruit in its season, whose leaf also does not wither. Whatever he does shall prosper.' },
      ],
    },
    {
      id: 'psa-23',
      book: 'Psalms',
      chapter: 23,
      title: 'Yahweh Is My Shepherd',
      verses: [
        { verse: 1, text: 'Yahweh is my shepherd; I shall lack nothing.' },
        { verse: 2, text: 'He makes me lie down in green pastures. He leads me beside still waters.' },
        { verse: 3, text: 'He restores my soul. He guides me in the paths of righteousness for his name’s sake.' },
        { verse: 4, text: 'Even though I walk through the valley of the shadow of death, I will fear no evil, for you are with me. Your rod and your staff, they comfort me.' },
        { verse: 5, text: 'You prepare a table before me in the presence of my enemies. You anoint my head with oil. My cup runs over.' },
        { verse: 6, text: 'Surely goodness and loving kindness shall follow me all the days of my life, and I will dwell in Yahweh’s house forever.' },
      ],
    },
    {
      id: 'mat-5',
      book: 'Matthew',
      chapter: 5,
      title: 'The Beatitudes',
      verses: [
        { verse: 3, text: '“Blessed are the poor in spirit, for theirs is the Kingdom of Heaven.' },
        { verse: 4, text: 'Blessed are those who mourn, for they shall be comforted.' },
        { verse: 5, text: 'Blessed are the gentle, for they shall inherit the earth.' },
        { verse: 6, text: 'Blessed are those who hunger and thirst for righteousness, for they shall be filled.' },
        { verse: 7, text: 'Blessed are the merciful, for they shall obtain mercy.' },
        { verse: 8, text: 'Blessed are the pure in heart, for they shall see God.' },
        { verse: 9, text: 'Blessed are the peacemakers, for they shall be called children of God.”' },
        { verse: 14, text: '“You are the light of the world. A city located on a hill can’t be hidden.”' },
      ],
    },
    {
      id: 'jhn-1',
      book: 'John',
      chapter: 1,
      title: 'The Word Became Flesh',
      verses: [
        { verse: 1, text: 'In the beginning was the Word, and the Word was with God, and the Word was God.' },
        { verse: 4, text: 'In him was life, and the life was the light of men.' },
        { verse: 5, text: 'The light shines in the darkness, and the darkness hasn’t overcome it.' },
        { verse: 14, text: 'The Word became flesh, and lived among us. We saw his glory, such glory as of the one and only Son of the Father, full of grace and truth.' },
      ],
    },
    {
      id: '1co-13',
      book: '1 Corinthians',
      chapter: 13,
      title: 'The Excellence of Love',
      verses: [
        { verse: 4, text: 'Love is patient and is kind. Love doesn’t envy. Love doesn’t brag, is not proud,' },
        { verse: 7, text: 'bears all things, believes all things, hopes all things, and endures all things.' },
        { verse: 8, text: 'Love never fails. But where there are prophecies, they will be done away with. Where there are various languages, they will cease. Where there is knowledge, it will be done away with.' },
        { verse: 13, text: 'But now faith, hope, and love remain—these three. The greatest of these is love.' },
      ],
    },
    {
      id: 'php-4',
      book: 'Philippians',
      chapter: 4,
      title: 'Rejoice & Peace of God',
      verses: [
        { verse: 4, text: 'Rejoice in the Lord always! Again I will say, “Rejoice!”' },
        { verse: 6, text: 'In nothing be anxious, but in everything, by prayer and petition with thanksgiving, let your requests be made known to God.' },
        { verse: 7, text: 'And the peace of God, which surpasses all understanding, will guard your hearts and your thoughts in Christ Jesus.' },
        { verse: 8, text: 'Finally, brothers, whatever things are true, whatever things are honorable, whatever things are just, whatever things are pure, whatever things are lovely, whatever things are of good report: if there is any virtue and if there is any praise, think about these things.' },
      ],
    },
  ],
  asv: [
    {
      id: 'gen-1',
      book: 'Genesis',
      chapter: 1,
      title: 'Creation of the Heavens and Earth',
      verses: [
        { verse: 1, text: 'In the beginning God created the heavens and the earth.' },
        { verse: 2, text: 'And the earth was waste and void; and darkness was upon the face of the deep: and the Spirit of God moved upon the face of the waters.' },
        { verse: 3, text: 'And God said, Let there be light: and there was light.' },
        { verse: 4, text: 'And God saw the light, that it was good: and God divided the light from the darkness.' },
        { verse: 5, text: 'And God called the light Day, and the darkness he called Night. And there was evening and there was morning, one day.' },
        { verse: 27, text: 'And God created man in his own image, in the image of God created he him; male and female created he them.' },
        { verse: 31, text: 'And God saw everything that he had made, and, behold, it was very good. And there was evening and there was morning, the sixth day.' },
      ],
    },
    {
      id: 'psa-1',
      book: 'Psalms',
      chapter: 1,
      title: 'Blessed Is the Man',
      verses: [
        { verse: 1, text: 'Blessed is the man that walketh not in the counsel of the wicked, nor standeth in the way of sinners, nor sitteth in the seat of scoffers:' },
        { verse: 2, text: 'But his delight is in the law of Jehovah; and on his law doth he meditate day and night.' },
        { verse: 3, text: 'And he shall be like a tree planted by the streams of water, that bringeth forth its fruit in its season, whose leaf also doth not wither; and whatsoever he doeth shall prosper.' },
      ],
    },
    {
      id: 'psa-23',
      book: 'Psalms',
      chapter: 23,
      title: 'Jehovah Is My Shepherd',
      verses: [
        { verse: 1, text: 'Jehovah is my shepherd; I shall not want.' },
        { verse: 2, text: 'He maketh me to lie down in green pastures; he leadeth me beside still waters.' },
        { verse: 3, text: 'He restoreth my soul: he guideth me in the paths of righteousness for his name’s sake.' },
        { verse: 4, text: 'Yea, though I walk through the valley of the shadow of death, I will fear no evil; for thou art with me; thy rod and thy staff, they comfort me.' },
        { verse: 5, text: 'Thou preparest a table before me in the presence of mine enemies: thou hast anointed my head with oil; my cup runneth over.' },
        { verse: 6, text: 'Surely goodness and lovingkindness shall follow me all the days of my life; and I shall dwell in the house of Jehovah for ever.' },
      ],
    },
    {
      id: 'mat-5',
      book: 'Matthew',
      chapter: 5,
      title: 'The Beatitudes',
      verses: [
        { verse: 3, text: 'Blessed are the poor in spirit: for theirs is the kingdom of heaven.' },
        { verse: 4, text: 'Blessed are they that mourn: for they shall be comforted.' },
        { verse: 5, text: 'Blessed are the meek: for they shall inherit the earth.' },
        { verse: 6, text: 'Blessed are they that hunger and thirst after righteousness: for they shall be filled.' },
        { verse: 7, text: 'Blessed are the merciful: for they shall obtain mercy.' },
        { verse: 8, text: 'Blessed are the pure in heart: for they shall see God.' },
        { verse: 9, text: 'Blessed are the peacemakers: for they shall be called sons of God.' },
        { verse: 14, text: 'Ye are the light of the world. A city set on a hill cannot be hid.' },
      ],
    },
    {
      id: 'jhn-1',
      book: 'John',
      chapter: 1,
      title: 'The Word Became Flesh',
      verses: [
        { verse: 1, text: 'In the beginning was the Word, and the Word was with God, and the Word was God.' },
        { verse: 4, text: 'In him was life; and the life was the light of men.' },
        { verse: 5, text: 'And the light shineth in the darkness; and the darkness apprehended it not.' },
        { verse: 14, text: 'And the Word became flesh, and dwelt among us (and we beheld his glory, glory as of the only begotten from the Father), full of grace and truth.' },
      ],
    },
    {
      id: '1co-13',
      book: '1 Corinthians',
      chapter: 13,
      title: 'Love Never Faileth',
      verses: [
        { verse: 4, text: 'Love suffereth long, and is kind; love envieth not; love vaunteth not itself, is not puffed up,' },
        { verse: 7, text: 'beareth all things, believeth all things, hopeth all things, endureth all things.' },
        { verse: 8, text: 'Love never faileth: but whether there be prophecies, they shall be done away; whether there be tongues, they shall cease; whether there be knowledge, it shall be done away.' },
        { verse: 13, text: 'But now abideth faith, hope, love, these three; and the greatest of these is love.' },
      ],
    },
    {
      id: 'php-4',
      book: 'Philippians',
      chapter: 4,
      title: 'Guard Your Hearts and Minds',
      verses: [
        { verse: 4, text: 'Rejoice in the Lord always: again I will say, Rejoice.' },
        { verse: 6, text: 'In nothing be anxious; but in everything by prayer and supplication with thanksgiving let your requests be made known unto God.' },
        { verse: 7, text: 'And the peace of God, which passeth all understanding, shall guard your hearts and your thoughts in Christ Jesus.' },
        { verse: 8, text: 'Finally, brethren, whatsoever things are true, whatsoever things are honorable, whatsoever things are just, whatsoever things are pure, whatsoever things are lovely, whatsoever things are of good report; if there be any virtue, and if there be any praise, think on these things.' },
      ],
    },
  ],
  bbe: [
    {
      id: 'gen-1',
      book: 'Genesis',
      chapter: 1,
      title: 'At the First',
      verses: [
        { verse: 1, text: 'At the first God made the heaven and the earth.' },
        { verse: 2, text: 'And the earth was waste and without form; and it was dark on the face of the deep: and the Spirit of God was moving on the face of the waters.' },
        { verse: 3, text: 'And God said, Let there be light: and there was light.' },
        { verse: 4, text: 'And God, looking on the light, saw that it was good: and God made a division between the light and the dark,' },
        { verse: 5, text: 'Naming the light, Day, and the dark, Night. And there was evening and there was morning, the first day.' },
        { verse: 27, text: 'And God made man in his image, in the image of God he made him: male and female he made them.' },
        { verse: 31, text: 'And God saw everything which he had made, and it was very good. And there was evening and there was morning, the sixth day.' },
      ],
    },
    {
      id: 'psa-1',
      book: 'Psalms',
      chapter: 1,
      title: 'Happy Is the Man',
      verses: [
        { verse: 1, text: 'Happy is the man who does not go in the company of sinners, or take his place in the way of evil-doers, or in the seat of those who make sport of what is good.' },
        { verse: 2, text: 'But whose delight is in the law of the Lord, and whose mind is on his law day and night.' },
        { verse: 3, text: 'He will be like a tree planted by the rivers of water, which gives its fruit at the right time, whose leaves will ever be green; and he will do well in all his undertakings.' },
      ],
    },
    {
      id: 'psa-23',
      book: 'Psalms',
      chapter: 23,
      title: 'The Lord Takes Care of Me',
      verses: [
        { verse: 1, text: 'The Lord takes care of me as his sheep; I will not be without any good thing.' },
        { verse: 2, text: 'He makes a resting-place for me in the green fields: he is my guide by the quiet waters.' },
        { verse: 3, text: 'He gives new life to my soul: he is my guide in the ways of righteousness because of his name.' },
        { verse: 4, text: 'Yes, though I go through the valley of deep shade, I will have no fear of evil; for you are with me, your rod and your support are my comfort.' },
        { verse: 5, text: 'You make ready a table for me in front of my haters: you put oil on my head; my cup is overflowing.' },
        { verse: 6, text: 'Truly, blessing and mercy will be with me all the days of my life; and I will have a resting-place in the house of the Lord for ever.' },
      ],
    },
    {
      id: 'mat-5',
      book: 'Matthew',
      chapter: 5,
      title: 'The Happy Ones',
      verses: [
        { verse: 3, text: 'Happy are the poor in spirit: for the kingdom of heaven is theirs.' },
        { verse: 4, text: 'Happy are those who are sad: for they will be comforted.' },
        { verse: 5, text: 'Happy are the gentle: for the earth will be their heritage.' },
        { verse: 6, text: 'Happy are those whose heart’s desire is for righteousness: for they will have their fill.' },
        { verse: 7, text: 'Happy are those who have mercy: for they will be given mercy.' },
        { verse: 8, text: 'Happy are the clean in heart: for they will see God.' },
        { verse: 9, text: 'Happy are the peacemakers: for they will be named sons of God.' },
        { verse: 14, text: 'You are the light of the world. A town put on a hill may be seen by all.' },
      ],
    },
    {
      id: 'jhn-1',
      book: 'John',
      chapter: 1,
      title: 'The Word in Flesh',
      verses: [
        { verse: 1, text: 'From the first he was the Word, and the Word was in relation with God and was God.' },
        { verse: 4, text: 'In him was life; and that life was the light of men.' },
        { verse: 5, text: 'And the light goes on shining in the dark; it is not overcome by the dark.' },
        { verse: 14, text: 'And so the Word became flesh and took a place among us for a time; and we saw his glory—such glory as is given to an only son by his father—saw it to be true and full of grace.' },
      ],
    },
    {
      id: '1co-13',
      book: '1 Corinthians',
      chapter: 13,
      title: 'Love Is Patient',
      verses: [
        { verse: 4, text: 'Love is never tired of waiting; love is kind; love has no envy; love has no high opinion of itself, love has no pride;' },
        { verse: 7, text: 'Has the power of undergoing all things, having faith in all things, hoping all things.' },
        { verse: 8, text: 'Though the prophet’s word may come to an end, tongues come to nothing, and knowledge have no more value, love has no end.' },
        { verse: 13, text: 'But now we still have faith, hope, love, these three; and the greatest of these is love.' },
      ],
    },
    {
      id: 'php-4',
      book: 'Philippians',
      chapter: 4,
      title: 'Have Joy in the Lord',
      verses: [
        { verse: 4, text: 'Have joy in the Lord at all times: again I say, Have joy.' },
        { verse: 6, text: 'Have no cares; but in everything with prayer and praise let your requests be made known to God.' },
        { verse: 7, text: 'And the peace of God, which is deeper than all knowledge, will keep your hearts and minds in Christ Jesus.' },
        { verse: 8, text: 'For the rest, my brothers, whatever things are true, whatever things have honour, whatever things are upright, whatever things are holy, whatever things are beautiful, whatever things are of value, if there is any virtue and if there is any praise, give thought to these things.' },
      ],
    },
  ],
};

export function getBibleBundleForVersion(versionId: BibleVersionId): BibleVersionBundle {
  const metadata = BIBLE_VERSIONS.find((v) => v.id === versionId) ?? BIBLE_VERSIONS[0];
  const chapters = CHAPTERS_BY_VERSION[metadata.id] ?? CHAPTERS_BY_VERSION.web ?? [];
  return {
    metadata,
    chapters,
  };
}

export interface LicensedBibleVersionInfo {
  id: 'nkjv' | 'amp' | 'nlt' | 'msg' | 'esv' | 'tpt';
  code: string;
  name: string;
  publisher: string;
  gatewayCode: string;
  style: string;
}

export const LICENSED_BIBLE_VERSIONS: LicensedBibleVersionInfo[] = [
  {
    id: 'nkjv',
    code: 'NKJV',
    name: 'New King James Version',
    publisher: 'Thomas Nelson',
    gatewayCode: 'NKJV',
    style: 'Modernized Classic Cadence',
  },
  {
    id: 'amp',
    code: 'AMP',
    name: 'Amplified Bible',
    publisher: 'The Lockman Foundation',
    gatewayCode: 'AMP',
    style: 'Expanded Word Nuances',
  },
  {
    id: 'nlt',
    code: 'NLT',
    name: 'New Living Translation',
    publisher: 'Tyndale House',
    gatewayCode: 'NLT',
    style: 'Warm Thought-for-Thought',
  },
  {
    id: 'msg',
    code: 'MESSAGE',
    name: 'The Message',
    publisher: 'NavPress',
    gatewayCode: 'MSG',
    style: 'Contemporary Idiomatic',
  },
  {
    id: 'esv',
    code: 'ESV',
    name: 'English Standard Version',
    publisher: 'Crossway',
    gatewayCode: 'ESV',
    style: 'Essentially Literal Literary',
  },
  {
    id: 'tpt',
    code: 'TPT',
    name: 'The Passion Translation',
    publisher: 'BroadStreet Publishing',
    gatewayCode: 'TPT',
    style: 'Heart-Focused Paraphrase',
  },
];
