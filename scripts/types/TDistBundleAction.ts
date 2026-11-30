/**
 * What the integration harness does about `dist/index.js` before it runs a
 * fixture (#2563).
 *
 * - `use`: run the bundle as it is.
 * - `build`: run `npm run build` first.
 * - `missing`: stop. A forked process found no bundle, and forked processes
 *   never build one.
 */
type TDistBundleAction = "use" | "build" | "missing";

export default TDistBundleAction;
