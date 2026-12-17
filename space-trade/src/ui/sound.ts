let audio: AudioContext | undefined
const notes = {
  tap: [460],
  trade: [540, 810],
  sell: [490, 735, 980],
  dock: [440, 660, 554],
  depart: [220, 440],
  win: [330, 440, 554, 660, 880],
  report: [660, 580],
  heart: [523, 659, 784],
}
export function chime(id: keyof typeof notes, muted: boolean) {
  if (muted || !window.AudioContext) return
  try {
    const ctx = (audio ??= new AudioContext())
    if (ctx.state === 'suspended') void ctx.resume()
    notes[id].forEach((frequency, i) => {
      const t = ctx.currentTime + i * 0.088
      const oscillator = ctx.createOscillator(),
        gain = ctx.createGain()
      oscillator.frequency.value = frequency
      oscillator.type = 'sine'
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.043, t + 0.014)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2)
      oscillator.connect(gain).connect(ctx.destination)
      oscillator.start(t)
      oscillator.stop(t + 0.22)
    })
  } catch {
    /* Audio is optional on devices without interactive playback. */
  }
}
