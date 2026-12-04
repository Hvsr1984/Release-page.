import { readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

// Input is a mono, signed 16-bit PCM WAV decoded from the local MP4.
const [wavPath, outputPath = 'src/cinematic-cues.js'] = process.argv.slice(2)
if (!wavPath) throw new Error('Usage: node scripts/analyze-audio.mjs <mono-pcm.wav> [output.js]')
const wav = await readFile(wavPath)
if (wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE') {
  throw new Error('Expected a RIFF WAVE file')
}

const chunks = new Map()
for (let start = 12; start + 8 <= wav.length;) {
  const size = wav.readUInt32LE(start + 4)
  chunks.set(wav.toString('ascii', start, start + 4), wav.subarray(start + 8, start + 8 + size))
  start += 8 + size + (size % 2)
}
const format = chunks.get('fmt ')
const pcm = chunks.get('data')
if (!format || !pcm || format.readUInt16LE(0) !== 1 || format.readUInt16LE(2) !== 1 || format.readUInt16LE(14) !== 16) {
  throw new Error('Expected mono signed 16-bit PCM')
}

const sampleRate = format.readUInt32LE(4)
const sampleCount = Math.floor(pcm.length / 2)
const step = Math.round(sampleRate * .025)
const frames = []
const smoothing = hz => 1 - Math.exp(-2 * Math.PI * hz / sampleRate)
const bassStep = smoothing(145)
const trebleStep = smoothing(2100)
let low = 0
let treble = 0
let previousBass = 0
let previousPercussion = 0
let baseline = .003
for (let start = 0; start + step <= sampleCount; start += step) {
  let power = 0
  let bassPower = 0
  let brightPower = 0
  for (let index = start; index < start + step; index++) {
    const sample = pcm.readInt16LE(index * 2) / 32768
    low += (sample - low) * bassStep
    treble += (sample - treble) * trebleStep
    power += sample ** 2
    bassPower += low ** 2
    brightPower += (sample - treble) ** 2
  }
  const rms = Math.sqrt(power / step)
  const bass = Math.sqrt(bassPower / step)
  const percussion = Math.sqrt(brightPower / step)
  const flux = Math.max(0, bass - previousBass) * .68 + Math.max(0, percussion - previousPercussion) * .62
  const score = flux > Math.max(.022, baseline * 2.35) && rms > .09 ? flux * (.7 + rms) : 0
  frames.push({ time: (start + step / 2) / sampleRate, score, rms, bass })
  previousBass = bass
  previousPercussion = percussion
  baseline += (flux - baseline) * .045
}

// Keep only the strongest attacks in each span. These are accent cues, not a beat grid.
const cues = []
for (let start = 0; start < frames.length; start += 84) {
  const strongest = frames.slice(start, start + 84).reduce((best, frame) => frame.score > best.score ? frame : best)
  if (!strongest.score || strongest.time < .6) continue
  const cue = [Number(strongest.time.toFixed(2)), Number(Math.min(.95, .24 + strongest.score * 2.7).toFixed(2))]
  const last = cues.at(-1)
  if (last && cue[0] - last[0] < .32) {
    if (cue[1] > last[1]) cues[cues.length - 1] = cue
  } else cues.push(cue)
}

const source = await readFile(new URL('../private-media/veezha-veera.mp4', import.meta.url))
const hash = createHash('sha256').update(source).digest('hex')
await writeFile(outputPath, [
  '// Generated with scripts/analyze-audio.mjs from the local video soundtrack.',
  '// Entries are [time in seconds, normalized attack strength].',
  'export const cueSourceHash = ' + JSON.stringify(hash),
  'export const cinematicCues = [',
  ...cues.map(cue => '  ' + JSON.stringify(cue) + ','),
  ']',
  '',
].join('\n'))

console.log(JSON.stringify({
  sampleRate,
  duration: sampleCount / sampleRate,
  cues: cues.length,
  firstCue: cues[0],
  lastCue: cues.at(-1),
  aroundChapters: [40, 110, 140].map(time => ({
    time,
    strongest: frames.filter(frame => Math.abs(frame.time - time) <= 1).sort((a, b) => b.score - a.score).slice(0, 2),
  })),
}, null, 2))
