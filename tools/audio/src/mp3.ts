/**
 * A small MP3 (MPEG audio Layer III) frame reader, so durations and silence trimming need no
 * ffmpeg. It reads frame headers and the start of the side info: `part2_3_length` is how many
 * bits of audio a granule carries, which is near zero in silent frames.
 */

export interface Mp3Frame {
  /** Byte offset of the frame header. */
  offset: number;
  length: number;
  samples: number;
  sampleRate: number;
  /** Audio bits in the frame (sum of `part2_3_length` over granules and channels). */
  bits: number;
  /**
   * Loudest `global_gain` of a granule that has coded values (`big_values` > 0); 0 for a
   * frame of digital silence. A rough loudness: Azure's speech is ~145–190, its noise ~120–139.
   */
  gain: number;
}

export interface Mp3Info {
  frames: Mp3Frame[];
  durationMs: number;
  sampleRate: number;
  channels: number;
  /** Bytes before the first frame (an ID3v2 tag). */
  start: number;
}

// Bitrates in kbps by index, for MPEG-1 and MPEG-2/2.5 Layer III.
const BITRATES_V1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const BITRATES_V2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
const RATES_V1 = [44100, 48000, 32000];

interface Header {
  v1: boolean;
  length: number;
  samples: number;
  sampleRate: number;
  channels: number;
  crc: boolean;
}

function header(b: Uint8Array, i: number): Header | undefined {
  if (i + 4 > b.length) return undefined;
  const b0 = b[i] ?? 0;
  const b1 = b[i + 1] ?? 0;
  const b2 = b[i + 2] ?? 0;
  const b3 = b[i + 3] ?? 0;
  if (b0 !== 0xff || (b1 & 0xe0) !== 0xe0) return undefined;
  const version = (b1 >> 3) & 3; // 3 = MPEG-1, 2 = MPEG-2, 0 = MPEG-2.5
  const layer = (b1 >> 1) & 3; // 1 = Layer III
  if (version === 1 || layer !== 1) return undefined;
  const v1 = version === 3;
  const kbps = (v1 ? BITRATES_V1 : BITRATES_V2)[(b2 >> 4) & 15];
  const rateIndex = (b2 >> 2) & 3;
  if (!kbps || rateIndex === 3) return undefined;
  const sampleRate = (RATES_V1[rateIndex] ?? 0) / (v1 ? 1 : version === 2 ? 2 : 4);
  const padding = (b2 >> 1) & 1;
  const samples = v1 ? 1152 : 576;
  const length = Math.floor(((samples / 8) * kbps * 1000) / sampleRate) + padding;
  return {
    v1,
    length,
    samples,
    sampleRate,
    channels: b3 >> 6 === 3 ? 1 : 2,
    crc: (b1 & 1) === 0,
  };
}

/** Reads `n` bits at bit offset `pos` (big-endian). */
function bitsAt(b: Uint8Array, pos: number, n: number): number {
  let v = 0;
  for (let k = 0; k < n; k++) {
    const p = pos + k;
    v = (v << 1) | (((b[p >> 3] ?? 0) >> (7 - (p & 7))) & 1);
  }
  return v;
}

/** Side info of each granule: part2_3_length (12 bits), big_values (9), global_gain (8). */
function sideInfo(b: Uint8Array, offset: number, h: Header): { bits: number; gain: number } {
  const side = (offset + 4 + (h.crc ? 2 : 0)) * 8;
  const mono = h.channels === 1;
  // Bits before the first granule: main_data_begin, private bits and (MPEG-1) scfsi.
  const lead = h.v1 ? (mono ? 18 : 20) : mono ? 9 : 10;
  const block = h.v1 ? 59 : 63;
  const granules = h.v1 ? 2 : 1;
  let bits = 0;
  let gain = 0;
  for (let g = 0; g < granules * h.channels; g++) {
    const at = side + lead + g * block;
    bits += bitsAt(b, at, 12);
    if (bitsAt(b, at + 12, 9) > 0) gain = Math.max(gain, bitsAt(b, at + 21, 8));
  }
  return { bits, gain };
}

/** Size of an ID3v2 tag at the start, if any. */
function id3Size(b: Uint8Array): number {
  if (b[0] !== 0x49 || b[1] !== 0x44 || b[2] !== 0x33) return 0;
  const size =
    (((b[6] ?? 0) & 0x7f) << 21) |
    (((b[7] ?? 0) & 0x7f) << 14) |
    (((b[8] ?? 0) & 0x7f) << 7) |
    ((b[9] ?? 0) & 0x7f);
  return 10 + size;
}

/** Every Layer III frame of the file; throws if there is none. */
export function readMp3(bytes: Uint8Array): Mp3Info {
  const start = id3Size(bytes);
  let i = start;
  while (i < bytes.length && !header(bytes, i)) i++;
  const frames: Mp3Frame[] = [];
  let channels = 1;
  while (i < bytes.length) {
    const h = header(bytes, i);
    if (!h || i + h.length > bytes.length) break;
    channels = h.channels;
    frames.push({
      offset: i,
      length: h.length,
      samples: h.samples,
      sampleRate: h.sampleRate,
      ...sideInfo(bytes, i, h),
    });
    i += h.length;
  }
  const first = frames[0];
  if (!first) throw new Error('not an MP3 (no Layer III frames found)');
  const samples = frames.reduce((n, f) => n + f.samples, 0);
  return {
    frames,
    durationMs: Math.round((samples / first.sampleRate) * 1000),
    sampleRate: first.sampleRate,
    channels,
    start: frames[0]?.offset ?? start,
  };
}

export function mp3DurationMs(bytes: Uint8Array): number {
  return readMp3(bytes).durationMs;
}

/** Frames at or above this `global_gain` count as speech (Azure 24 kHz mono, checked live). */
export const SPEECH_GAIN = 145;
/** Frames kept after the last speech frame, so the voice fades out (5 × 24 ms at 24 kHz). */
export const TAIL_FRAMES = 5;

/**
 * Cuts the quiet frames after the last speech frame, keeping `TAIL_FRAMES`. Azure ignores
 * `Tailing-exact` for phrases and pads them to ~1.9 s ("Ben fatto": ~0.8 s of noise floor).
 * Only the end is cut: a frame may borrow bits from earlier frames (the bit reservoir), never
 * from later ones, so the frames kept stay intact. Returns the input if there is nothing to cut.
 */
export function trimTrailingSilence(
  bytes: Uint8Array,
  opts: { speechGain?: number; tailFrames?: number } = {},
): Uint8Array {
  const { frames } = readMp3(bytes);
  const speech = opts.speechGain ?? SPEECH_GAIN;
  let last = -1;
  frames.forEach((f, i) => {
    if (f.gain >= speech) last = i;
  });
  if (last < 0) return bytes;
  const cut = frames[last + 1 + (opts.tailFrames ?? TAIL_FRAMES)];
  return cut ? bytes.slice(0, cut.offset) : bytes;
}
