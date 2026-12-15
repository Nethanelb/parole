/** Audio clips and their manifest (`manifest.json` at the package root, files in `clips/`). Node only. */
export {
  checkManifest,
  clipFile,
  clipStageOrders,
  type ManifestCheck,
  REQUIRED_UNTIL_STAGE,
  recordings,
  voiceSlug,
} from './manifest';
export { CLIPS_DIR, HUMAN_DIR, MANIFEST_PATH, PACKAGE_DIR } from './paths';
export { silentMp3 } from './silence';
