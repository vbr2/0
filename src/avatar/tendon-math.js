export const MIN_TENDON = 0.0;
export const MAX_TENDON = 1.0;
export const NEUTRAL_CENTER = 0.5;
export const BASE_MIDI_NOTE = 60; // C4
export const SEMITONE_STEP = 0.05;
export const MIN_SCALE_FACTOR = 0.1;
export const MAX_SCALE_FACTOR = 2.0;

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function clampTendonValue(value) {
  return clamp(Number.isFinite(value) ? value : 0, MIN_TENDON, MAX_TENDON);
}

/**
 * 基準音 C4 (MIDI 60) で 1.0、半音ごとに ±0.05、0.1〜2.0 にクランプする。
 */
export function computeScaleFactorFromMidi(midiNote) {
  const raw = 1.0 + (midiNote - BASE_MIDI_NOTE) * SEMITONE_STEP;
  return clamp(Math.round(raw * 1000) / 1000, MIN_SCALE_FACTOR, MAX_SCALE_FACTOR);
}

/**
 * 0基準の行は value * scaleFactor、0.5基準の行・眼球は 0.5 + (value - 0.5) * scaleFactor。
 */
export function applyScaleToTendonRow(value, scaleFactor, centeredAtHalf = false) {
  const safeScale = clamp(scaleFactor, MIN_SCALE_FACTOR, MAX_SCALE_FACTOR);
  const scaled = centeredAtHalf
    ? NEUTRAL_CENTER + (value - NEUTRAL_CENTER) * safeScale
    : value * safeScale;
  return clampTendonValue(scaled);
}
