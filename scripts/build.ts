#!/usr/bin/env tsx
/**
 * Build the cnx transpiler into a single JS bundle using esbuild.
 *
 * Output: dist/index.js (ESM, for the oldest Node that package.json's `engines`
 * accepts, with sourcemaps)
 *
 * This eliminates the tsx/npx overhead (~300-500ms per invocation) from:
 *   - Integration tests (952 tests × `npx tsx src/cli/index.ts`)
 *   - CLI usage via `bin/cnx.js`
 *   - CI pipeline jobs
 */

import { existsSync } from "node:fs";

import CliBundle from "./CliBundle";
import DistBundle from "./DistBundle";
import ToolProcess from "./utils/ToolProcess";

// #2563: esbuild writes nothing itself. DistBundle.publish renames each file
// into place, so a harness reading dist/index.js while another process builds
// it never loads a partial bundle.
const bundle = await CliBundle.build();
DistBundle.publish(bundle.outputFiles);

// Issue #1364: the Prettier plugin is built here too.
//
// `.prettierrc` loads it from `prettier-plugin/dist/`, so every Prettier run --
// including the `lint-staged` pre-commit hook -- needs it present. Building it
// out of band meant a fresh clone could not run `prettier --check .` at all.
//
// The esbuild invocation lives in `prettier-plugin/package.json` and is called
// rather than repeated here: the plugin is a separately publishable package and
// must build the same way from either entry point.
//
// It has its own dependency tree, so it is skipped (rather than failed) when
// that tree has not been installed.
const pluginDir = new URL("../prettier-plugin/", import.meta.url);
if (existsSync(new URL("node_modules/antlr4ng/", pluginDir))) {
  const plugin = ToolProcess.run(
    "npm",
    ["--prefix", "prettier-plugin", "run", "build"],
    { shell: process.platform === "win32" },
  );
  process.stdout.write(plugin.stdout);
  process.stderr.write(plugin.stderr);
  const status = ToolProcess.statusOf("the build of prettier-plugin", plugin);
  if (status !== 0) process.exit(status);
} else {
  // `prepare` installs this tree on `npm install`, so reaching here means a
  // deliberately partial checkout. Fail rather than warn: `.prettierrc` points
  // `*.cnx` at the bundle, so continuing defers the error to the first commit
  // that touches a `.cnx`, where it surfaces inside the pre-commit hook as a
  // bare "Cannot find module" long after this message has scrolled away.
  console.error(
    "prettier-plugin dependencies are missing. Run `npm run plugin:install`.",
  );
  process.exit(1);
}
