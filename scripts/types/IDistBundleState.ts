/**
 * The facts `DistBundle.decide` reads (#2563).
 */
interface IDistBundleState {
  /** `dist/index.js` exists. */
  exists: boolean;
  /** It is newer than everything it was built from. Meaningless when it does not exist. */
  fresh: boolean;
  /** `CNX_SKIP_DIST_REBUILD` is set: a stale bundle is accepted on purpose. */
  skipRebuild: boolean;
}

export default IDistBundleState;
