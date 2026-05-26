let audioContext = null

function getAudioContext() {
  if (!audioContext) {
    audioContext = new AudioContext()
  }
  if (audioContext.state === 'suspended') {
    audioContext.resume()
  }
  return audioContext
}

export function playCompletionChime(kind = 'wall') {
  const ctx = getAudioContext()
  const start = ctx.currentTime

  const tones =
    kind === 'work'
      ? [
          { frequency: 440, at: 0, duration: 0.45 },
          { frequency: 554.37, at: 0.28, duration: 0.55 }
        ]
      : kind === 'break'
        ? [{ frequency: 349.23, at: 0, duration: 0.55 }]
        : [
            { frequency: 392, at: 0, duration: 0.5 },
            { frequency: 523.25, at: 0.32, duration: 0.6 }
          ]

  tones.forEach(({ frequency, at, duration }) => {
    const oscillator = ctx.createOscillator()
    const gain = ctx.createGain()

    oscillator.type = 'sine'
    oscillator.frequency.value = frequency
    gain.gain.setValueAtTime(0, start + at)
    gain.gain.linearRampToValueAtTime(0.34, start + at + 0.04)
    gain.gain.exponentialRampToValueAtTime(0.001, start + at + duration)

    oscillator.connect(gain)
    gain.connect(ctx.destination)
    oscillator.start(start + at)
    oscillator.stop(start + at + duration + 0.08)
  })
}

export async function signalSessionComplete({ kind, title, body }) {
  playCompletionChime(kind)
  await window.api?.notifySessionComplete?.({ title, body })
}
