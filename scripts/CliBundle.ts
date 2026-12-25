/**
 * The CLI as one JavaScript file: what the build tells esbuild.
 *
 * `scripts/build.ts` publishes it as `dist/index.js`.
 */
import { readFileSync } from "node:fs";

import { build } from "esbuild";
import semver from "semver";

import packageJson from "../package.json" with { type: "json" };
import Installation from "../src/cnx/PARSE/1-Discover/Installation";
import BundledCatalog from "../src/cnx/PARSE/2-Parse/BundledCatalog";
import TargetCatalogParser from "../src/cnx/PARSE/2-Parse/TargetCatalogParser";

class CliBundle {
  /** The bundle and its sourcemap, in memory. Run it from the project's root. */
  static async build() {
    const catalog = readFileSync(Installation.CATALOG, "utf-8");
    const bundled = BundledCatalog.toJson(
      catalog,
      TargetCatalogParser.parse(catalog),
    );
    const oldestNode = semver.minVersion(packageJson.engines.node);
    return build({
      entryPoints: ["src/cli/index.ts"],
      bundle: true,
      platform: "node",
      target: `node${oldestNode?.version}`,
      format: "esm",
      outfile: "dist/index.js",
      sourcemap: true,
      // Externalize npm packages to avoid CJS→ESM interop issues (cosmiconfig
      // uses require("fs") internally). Our TypeScript source code is still
      // compiled and bundled — the main win is eliminating tsx JIT compilation.
      packages: "external",
      define: { BUNDLED_CATALOG: JSON.stringify(bundled) },
      write: false,
    });
  }
}

export default CliBundle;
