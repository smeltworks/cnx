/**
 * What is done about `dist/index.js` before a run launches cnx (#2563).
 *
 * - `use`: run the bundle as it is.
 * - `build`: run `npm run build` first.
 */
type TDistBundleAction = "use" | "build";

export default TDistBundleAction;
