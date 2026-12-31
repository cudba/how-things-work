const sound: { enabled: boolean; context: AudioContext | null } = { enabled: true, context: null };

export function toggleSound(): boolean {
  sound.enabled = !sound.enabled;
  return sound.enabled;
}

// Browsers only allow sound after a finger was lifted or a button clicked, so this runs on each of those
export function unlockAudio(): void {
  if (!('AudioContext' in window)) return;
  // Lets iPhones play it even with the silent switch on
  if (navigator.audioSession) navigator.audioSession.type = 'playback';
  sound.context ??= new AudioContext();
  if (sound.context.state !== 'running') void sound.context.resume();
}

export function playPop(fromFrequency: number, toFrequency: number, seconds = 0.15): void {
  const { context } = sound;
  if (!sound.enabled || !context) return;
  const now = context.currentTime + 0.01;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  // Triangle has overtones, which small phone speakers can play; low pure tones get lost
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(fromFrequency, now);
  oscillator.frequency.exponentialRampToValueAtTime(toFrequency, now + seconds);
  gain.gain.setValueAtTime(0.45, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(now);
  oscillator.stop(now + seconds);
}

// Rushing noise that swells and fades
export function playRocketRoar(): void {
  const { context } = sound;
  if (!sound.enabled || !context) return;
  const seconds = 3.5;
  const now = context.currentTime + 0.01;
  const noise = context.createBuffer(1, Math.floor(context.sampleRate * seconds), context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let sampleIndex = 0; sampleIndex < samples.length; sampleIndex++) samples[sampleIndex] = Math.random() * 2 - 1;
  const source = context.createBufferSource();
  source.buffer = noise;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(500, now);
  filter.frequency.exponentialRampToValueAtTime(1800, now + seconds);
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.01, now);
  gain.gain.exponentialRampToValueAtTime(0.5, now + 0.4);
  gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
  source.connect(filter).connect(gain).connect(context.destination);
  source.start(now);
}
