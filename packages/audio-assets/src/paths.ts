/** Where the clips and the manifest live on disk (Node only: build scripts and tests). */
import { fileURLToPath } from 'node:url';

export const PACKAGE_DIR = fileURLToPath(new URL('..', import.meta.url));
export const CLIPS_DIR = fileURLToPath(new URL('../clips', import.meta.url));
export const MANIFEST_PATH = fileURLToPath(new URL('../manifest.json', import.meta.url));
/** Human recordings (`human/<clip id>.mp3`) take priority over TTS: see docs/recording-guide.md. */
export const HUMAN_DIR = fileURLToPath(new URL('../human', import.meta.url));
