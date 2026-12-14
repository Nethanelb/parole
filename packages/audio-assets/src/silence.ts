/**
 * A tiny silent MP3, built byte by byte so no encoder is needed.
 * MPEG-1 Layer III, 32 kbps, 32 kHz, mono: each frame is 144 bytes and 36 ms long.
 * A frame whose header is followed only by zeros (side info and main data) decodes as silence.
 */
const FRAME_BYTES = 144;
const FRAME_MS = 36; // 1152 samples at 32 kHz
// 0xFFFB: sync, MPEG-1, Layer III, no CRC. 0x18: 32 kbps, 32 kHz, no padding. 0xC0: mono.
const HEADER = [0xff, 0xfb, 0x18, 0xc0];

export function silentMp3(targetMs = 300): { bytes: Uint8Array; durationMs: number } {
  const frames = Math.max(1, Math.ceil(targetMs / FRAME_MS));
  const bytes = new Uint8Array(frames * FRAME_BYTES);
  for (let f = 0; f < frames; f++) bytes.set(HEADER, f * FRAME_BYTES);
  return { bytes, durationMs: frames * FRAME_MS };
}
