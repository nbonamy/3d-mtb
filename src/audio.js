// Filtered air, grit and brake rub share one looping noise buffer.
let context, master, wind, rubber, disc
export function unlock() {
  if (!window.AudioContext) return
  if (context) {
    context.resume()
    return
  }
  context = new AudioContext()
  master = context.createGain()
  master.connect(context.destination)
  const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  function layer(type, frequency, q) {
    const source = context.createBufferSource(),
      filter = context.createBiquadFilter(),
      gain = context.createGain()
    source.buffer = buffer
    source.loop = true
    filter.type = type
    filter.frequency.value = frequency
    filter.Q.value = q
    gain.gain.value = 0
    source.connect(filter).connect(gain).connect(master)
    source.start()
    return { gain: gain.gain, frequency: filter.frequency }
  }
  wind = layer('lowpass', 400, 0.5)
  rubber = layer('bandpass', 980, 0.9)
  disc = layer('bandpass', 2050, 12)
}
export function tone(hz, vol = 0.09, duration = 0.24, delay = 0) {
  if (!context) return
  const o = context.createOscillator(),
    v = context.createGain(),
    t = context.currentTime + delay
  o.frequency.setValueAtTime(hz, t)
  o.frequency.exponentialRampToValueAtTime(hz * (hz < 200 ? 0.34 : 1.02), t + duration)
  v.gain.setValueAtTime(vol, t)
  v.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  o.connect(v).connect(master)
  o.start(t)
  o.stop(t + duration)
}
export function mix(b, on, braking) {
  if (!context) return
  const now = context.currentTime
  const v = on ? b.speed / 19 : 0
  const skid = Math.abs(b.slide)
  wind.frequency.setTargetAtTime(175 + v * 720, now, 0.08)
  wind.gain.setTargetAtTime(0.48 * v * v, now, 0.07)
  rubber.gain.setTargetAtTime(
    b.air > 0.03 ? 0 : v * (0.11 + 0.18 * b.rough + 0.44 * skid + Math.random() * 0.054),
    now,
    0.035,
  )
  rubber.frequency.setTargetAtTime(290 + v * 810 - Math.abs(b.bank) * 300 + 850 * skid, now, 0.05)
  disc.gain.setTargetAtTime(braking && b.air < 0.03 ? 0.35 * v : 0, now, 0.045)
}
export function mute(silent) {
  if (master) master.gain.value = silent ? 0 : 1
}
