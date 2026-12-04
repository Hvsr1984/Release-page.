export const release = Object.freeze({
  title: 'Veezha Veera',
  film: 'OM – Chapter 1: Udhiram – The Blood Wood',
  posterSubtitle: 'Chapter — Mudhirathum Blood Moon',
  theatricalDate: '16.10.26',
  duration: 238.292,
  localBytes: 122312565,
  localPath: './private-media/veezha-veera.mp4',
})

export const chapters = [
  { label: 'The Entrance', numeral: 'I', slug: 'entrance', at: 0, copy: 'Every awakening begins in silence.', accent: '#d88675', tint: '116 25 30', intensity: .56, rain: 0 },
  { label: 'The Blood Wood', numeral: 'II', slug: 'blood-wood', at: 40, copy: 'Into the heart of the unknown.', accent: '#e38079', tint: '172 41 45', intensity: .88, rain: 0 },
  { label: 'The Storm', numeral: 'III', slug: 'storm', at: 110, copy: 'When silence turns into fury.', accent: '#9fb8c3', tint: '53 70 76', intensity: 1, rain: .84 },
  { label: 'The Awakening', numeral: 'IV', slug: 'awakening', at: 140, copy: 'The fire within rises.', accent: '#ede8db', tint: '172 41 45', intensity: .78, rain: 0 },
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
