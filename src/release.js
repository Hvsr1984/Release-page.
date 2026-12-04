export const release = Object.freeze({
  title: 'Veezha Veera',
  film: 'OM – Chapter 1: Udhiram – The Blood Wood',
  duration: 238.292,
  localBytes: 122312565,
  localPath: './private-media/veezha-veera.mp4',
})

export const chapters = [
  { label: 'The Entrance', numeral: 'I', slug: 'entrance', at: 0, copy: 'Every awakening begins in silence.', accent: '#e3a092', tint: '157 61 54', intensity: .58 },
  { label: 'The Blood Wood', numeral: 'II', slug: 'blood-wood', at: 40, copy: 'Into the heart of the unknown.', accent: '#ed9181', tint: '187 49 43', intensity: .86 },
  { label: 'The Storm', numeral: 'III', slug: 'storm', at: 110, copy: 'When silence turns into fury.', accent: '#b4cdd6', tint: '79 132 158', intensity: 1 },
  { label: 'The Awakening', numeral: 'IV', slug: 'awakening', at: 140, copy: 'The fire within rises.', accent: '#f6c3a2', tint: '203 108 63', intensity: .79 },
]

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
