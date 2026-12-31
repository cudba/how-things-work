// Safari only, not in the standard types yet
interface Navigator {
  readonly audioSession?: { type: 'auto' | 'playback' | 'ambient' };
}
