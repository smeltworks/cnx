/**
 * The facts `DistBundle.decide` reads (#2563).
 */
interface IDistBundleState {
  /** `dist/index.js` exists. */
  exists: boolean;
  /** It is newer than every `.ts` file under `src/`. Meaningless when it does not exist. */
  fresh: boolean;
  /** This process was forked (`process.send` is set): a harness or vitest worker. */
  isWorker: boolean;
  /** `CNX_SKIP_DIST_REBUILD` is set: a stale bundle is accepted on purpose. */
  skipRebuild: boolean;
}

export default IDistBundleState;
