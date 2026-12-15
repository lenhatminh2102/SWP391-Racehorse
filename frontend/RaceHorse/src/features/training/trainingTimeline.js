export const duration = 120
export const frequency = 2
export function clock(seconds) {
  return [Math.floor(seconds / 60), Math.floor(seconds % 60)].map(n => String(n).padStart(2, '0')).join(':')
}

// Integrate the simulated speed once. The horse and charts share this timeline.
export function buildTimeline() {
  const samples = []
  let distance = 0
  let heart = 72
  for (let i = 0; i <= duration * frequency; i++) {
    const t = i / frequency
    const pace = t < 20 ? 14 + .5*t : t < 50 ? 24 + .75*(t-20)
      : t < 90 ? 46.5 + 4*Math.sin((t-50)/4) : 44.3 - 1.1*(t-90)
    const speed = pace + Math.sin(t*2.7)*1.2 + Math.sin(t*5)*.7
    if (i) {
      distance += (samples[i-1].speed + speed) / (2 * 3.6 * frequency)
      heart += (61 + 2.45*speed - heart) * .075
    }
    samples.push({ speed, heart, distance })
  }
  return samples
}
