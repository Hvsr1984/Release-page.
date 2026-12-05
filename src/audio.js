const ranges = [[20,60], [60,150], [150,400], [400,2000], [2000,5000], [5000,12000]]
const clamp = (value, low, high) => Math.max(low, Math.min(high, value))

export function createAudioAnalysis(element) {
  const bands = new Float32Array(ranges.length)
  const peaks = new Float32Array(ranges.length).fill(.35)
  const frame = { bands, impulse: 0, beat: false, rms: 0 }
  let context, analyser, spectrum, wave, bins, output
  let unavailable = location.protocol === 'file:'
  let average = .07
  let averageFlux = .03
  let previousLow = 0
  let previousBright = 0
  let lastBeat = -10
  let previousTime = -1

  async function resume() {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio || unavailable) return false
    try {
      context ??= new Audio()
      // Attach the media element only after the audio device is active.
      if (context.state !== 'running') await context.resume()
      if (analyser) return true
      analyser = context.createAnalyser()
      analyser.fftSize = 2048
      analyser.smoothingTimeConstant = .3
      spectrum = new Uint8Array(analyser.frequencyBinCount)
      wave = new Uint8Array(analyser.fftSize)
      const hzPerBin = context.sampleRate / analyser.fftSize
      bins = ranges.map(([low, high]) => [
        clamp(Math.ceil(low / hzPerBin), 1, spectrum.length - 1),
        clamp(Math.ceil(high / hzPerBin), 2, spectrum.length),
      ])
      output = context.createGain()
      analyser.connect(output)
      output.connect(context.destination)
      context.createMediaElementSource(element).connect(analyser)
      syncMute()
      return true
    } catch {
      if (analyser) {
        unavailable = true
        analyser = null
      }
      return false
    }
  }

  function syncMute() {
    if (output) output.gain.value = element.muted ? 0 : 1
  }

  function reset() {
    average = .07
    averageFlux = .03
    previousLow = 0
    previousBright = 0
    lastBeat = -10
    previousTime = -1
    frame.impulse = 0
    frame.beat = false
    frame.rms = 0
    bands.fill(0)
  }

  function sample(delta) {
    frame.beat = false
    if (!analyser || context.state !== 'running' || element.paused || element.seeking || element.ended) return frame
    const now = element.currentTime
    if (previousTime >= 0 && (now < previousTime || now - previousTime > .45)) reset()
    previousTime = now
    analyser.getByteFrequencyData(spectrum)
    analyser.getByteTimeDomainData(wave)
    let sum = 0
    for (let i = 0; i < wave.length; i += 4) sum += ((wave[i] - 128) / 128) ** 2
    frame.rms = Math.sqrt(sum / (wave.length / 4))
    let lowEnergy = 0
    let brightEnergy = 0
    bins.forEach(([from, to], index) => {
      let squares = 0
      for (let i = from; i < to; i++) squares += (spectrum[i] / 255) ** 2
      const energy = Math.sqrt(squares / Math.max(1, to - from))
      peaks[index] = Math.max(.25, energy, peaks[index] * Math.exp(-delta * .23))
      const level = clamp((energy / peaks[index]) * energy * 1.15, 0, 1)
      bands[index] += (level - bands[index]) * (1 - Math.exp(-delta * (level > bands[index] ? 25 : 7)))
      if (index < 2) lowEnergy += energy * (index === 0 ? .62 : .38)
      if (index > 2) brightEnergy += energy / 3
    })
    const flux = Math.max(0, lowEnergy - previousLow) * .72 + Math.max(0, brightEnergy - previousBright) * .48
    const refractory = now - lastBeat > .19
    const attack = lowEnergy > Math.max(.13, average * .96) || brightEnergy - previousBright > .08
    if (refractory && attack && frame.rms > .031 && flux > Math.max(.018, averageFlux * 1.7)) {
      lastBeat = now
      frame.beat = true
      frame.impulse = clamp(flux * 3.3 + lowEnergy * .32, 0, .85)
    }
    average += (lowEnergy - average) * (1 - Math.exp(-delta * 2.1))
    averageFlux += (flux - averageFlux) * (1 - Math.exp(-delta * 2.7))
    previousLow = lowEnergy
    previousBright = brightEnergy
    frame.impulse *= Math.exp(-delta * 6.4)
    return frame
  }

  return { resume, reset, sample, syncMute, getContext: () => context }
}
