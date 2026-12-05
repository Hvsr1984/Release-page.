/**
 * Configuration-driven release manifest.
 * Swap media, chapters, artwork, editorial copy, and credits here
 * to adapt the cinematic release engine for another film or music release.
 */
export const release = Object.freeze({
  title: 'Veezha Veera',
  film: 'OM – Chapter 1: Udhiram – The Blood Wood',
  kicker: 'OM / UDHIRAM',
  tagline: 'A cinematic music release experience.',
  posterSubtitle: 'Chapter — Mudhirathum Blood Moon',
  theatricalDate: '16.10.26',
  duration: 238.292,
  localBytes: 122312565,
  localPath: './private-media/veezha-veera.mp4',
})

export const chapters = [
  {
    label: 'The Entrance', numeral: 'I', slug: 'entrance', at: 0,
    copy: 'Every awakening begins in silence.',
    accent: '#d88675', tint: '116 25 30', intensity: .56, rain: 0,
    blood: { frequency: .08, maxLevel: 1, mist: .45 },
  },
  {
    label: 'The Blood Wood', numeral: 'II', slug: 'blood-wood', at: 40,
    copy: 'Into the heart of the unknown.',
    accent: '#e38079', tint: '172 41 45', intensity: .88, rain: 0,
    blood: { frequency: .54, maxLevel: 3, mist: .55 },
  },
  {
    label: 'The Storm', numeral: 'III', slug: 'storm', at: 110,
    copy: 'When silence turns into fury.',
    accent: '#9fb8c3', tint: '53 70 76', intensity: 1, rain: .84,
    blood: { frequency: .96, maxLevel: 3, mist: .85 },
  },
  {
    label: 'The Awakening', numeral: 'IV', slug: 'awakening', at: 140,
    copy: 'The fire within rises.',
    accent: '#ede8db', tint: '172 41 45', intensity: .78, rain: 0,
    blood: { frequency: .16, maxLevel: 3, mist: .35 },
  },
]

export const totalChapterNumeral = chapters[chapters.length - 1]?.numeral || String(chapters.length)

export function formatClock(seconds) {
  const whole = Math.max(0, Math.floor(seconds || 0))
  return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0')
}

export function chapterAt(seconds) {
  for (let index = chapters.length - 1; index > 0; index--) {
    if (seconds >= chapters[index].at) return index
  }
  return 0
}

export const songCredits = [
  ['Composed, sung & produced', 'Sai Abhyankkar'],
  ['Lyrics', 'Arun Srinivasan'],
  ['Singers', 'Tippu, Sai Abhyankkar'],
  ['Backing vocals', 'Narayanan Ravishankar, Yogi Sekar'],
  ['Female vocals', 'Narmadha, Sivaranjani'],
  ['Keys, synths & bass programming', 'Sai Abhyankkar'],
  ['Electric guitars', 'Keba'],
  ['Rhythm', 'Kalyan'],
  ['Percussion', 'Yanka Rhythms Team'],
  ['Music consultant', 'Adesh Krishna'],
  ['Mix', 'Sai Abhyankkar at YOLO Records'],
  ['Master', 'Rupendhar Venkatesh at Sai Dhwani Studios'],
]

export const filmCredits = [
  ['Written & directed', 'Rajkumar Periasamy'],
  ['Music', 'Sai Abhyankkar'],
  ['Director of photography', 'Ezhil Arasu K'],
  ['Editor', 'R. Kalaivanan'],
  ['Action', 'Yannick Ben, Kecha Khamphakdee'],
  ['Production designer', 'Rajeevan'],
  ['Art director', 'A. Pannerselvam'],
  ['Choreography', 'Sandy'],
  ['Sound design', 'Sync Cinema'],
  ['Sound mix', 'Kannan Ganpat'],
  ['Costume designer', 'Kavya Sriram'],
  ['DI', 'Prasad Lab'],
  ['Colorist', 'Ranga'],
  ['VFX', 'Phantom fx, spectre post'],
  ['VFX supervisor', 'Syam PM'],
  ['Stills', 'V. Sittrarasu'],
  ['Makeup', 'B. Raja'],
  ['Costumer', 'Nagu'],
  ['Publicity design', 'Kabilan'],
  ['PRO', 'Riaz Ahmed, Aim Satish'],
  ['Production controller', 'D. Ramesh Kuchirayar'],
  ['Production executive', 'Meenushri Hariharan'],
  ['Head of operations', 'Avantika Kanagaraj'],
  ['Marketing head', 'Manoj Maddy'],
  ['Produced by', 'Shraddha Agrawal'],
  ['Produced by', 'Dhanush, Azmat Jagmag'],
  ['Creative producer', 'Vishu Ramaswamy'],
  ['Co-producer', 'Sreyas Srinivasan, Sandesh Agrawal'],
  ['Label', 'Divo Music, a Warner Music India company'],
]

export const releaseConfig = Object.freeze({
  release,
  chapters,
  totalChapterNumeral,
  facts: [
    ['Music', 'Sai Abhyankkar'],
    ['Vocals', 'Tippu & Sai Abhyankkar'],
    ['Lyrics', 'Arun Srinivasan'],
    ['Label', 'Divo Music'],
    ['Single released', '19 October 2026'],
    ['Video duration', '03:58'],
    ['Experience', 'Four Cinematic Chapters'],
  ],
  links: [
    {
      label: 'Listen on Apple Music',
      href: 'https://music.apple.com/us/album/veezha-veera-from-om-chapter-1-udhiram-the-blood-wood/6824473544',
    },
  ],
  songCredits,
  filmCredits,
  ticket: {
    serial: '001',
    kicker: 'OM / UDHIRAM',
    headline: 'ADMIT ONE.',
    cta: 'ENTER THE EXPERIENCE',
    meta: 'VEEZHA VEERA / CH. I–IV',
    tearDurationMs: 750,
    inkDurationMs: 480,
    particleCountDesktop: 16,
    particleCountMobile: 8,
    magneticMaxPx: 3,
    bodyMotion: { x: -42, y: 18, rotate: -11 },
    stubMotion: { x: 38, y: -16, rotate: 16 },
  },
  effects: {
    palette: ['#38080D', '#650D16', '#8C1522', '#B52A35'],
    bassSensitivity: 0.56,
    percussionSensitivity: 0.64,
    maxActiveSplatters: 5,
    maxDroplets: 72,
    maxMists: 10,
    cooldowns: { level1: 420, level2: 980, level3: 3200 },
    lifetimes: { level2: [680, 1320], level3: [1550, 2380] },
    protectedMargin: { outerEdgeRatio: 0.17 },
    // Verified peak timestamps from scripts/analyze-audio.mjs (veezha-veera.mp4)
    majorImpacts: [94.12, 133.75, 136.78, 173.06],
  },
})
