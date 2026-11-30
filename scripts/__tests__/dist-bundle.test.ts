/**
 * #2563: the harness runs the transpiler bundle, building a missing one, and
 * never falls back to the much slower `npx tsx` path.
 */
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  existsSync,
  rmSync,
  utimesSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import DistBundle from "../DistBundle";
import type IDistBundleState from "../types/IDistBundleState";
import type TDistBundleAction from "../types/TDistBundleAction";

describe("DistBundle.decide", () => {
  const cases: Array<[string, IDistBundleState, TDistBundleAction]> = [
    [
      "builds a missing bundle",
      { exists: false, fresh: false, isWorker: false, skipRebuild: false },
      "build",
    ],
    [
      "builds a missing bundle even when a stale one would be accepted",
      { exists: false, fresh: false, isWorker: false, skipRebuild: true },
      "build",
    ],
    [
      "rebuilds a stale bundle",
      { exists: true, fresh: false, isWorker: false, skipRebuild: false },
      "build",
    ],
    [
      "uses a stale bundle under CNX_SKIP_DIST_REBUILD",
      { exists: true, fresh: false, isWorker: false, skipRebuild: true },
      "use",
    ],
    [
      "uses a fresh bundle",
      { exists: true, fresh: true, isWorker: false, skipRebuild: false },
      "use",
    ],
    [
      "uses a stale bundle in a forked worker",
      { exists: true, fresh: false, isWorker: true, skipRebuild: false },
      "use",
    ],
    [
      "stops a forked worker that finds no bundle",
      { exists: false, fresh: false, isWorker: true, skipRebuild: false },
      "missing",
    ],
  ];

  it.each(cases)("%s", (_name, state, expected) => {
    expect(DistBundle.decide(state)).toBe(expected);
  });
});

describe("DistBundle.ensure", () => {
  let root: string;
  const savedSkip = process.env.CNX_SKIP_DIST_REBUILD;

  /** A project whose `npm run build` runs `buildScript`, with one source file. */
  function project(buildScript: string): string {
    const dir = mkdtempSync(join(tmpdir(), "cnx-dist-bundle-"));
    writeFileSync(
      join(dir, "package.json"),
      JSON.stringify({ name: "fixture", scripts: { build: buildScript } }),
    );
    mkdirSync(join(dir, "src"));
    writeFileSync(join(dir, "src", "index.ts"), "export {};\n");
    return dir;
  }

  const writesBundle =
    "node -e \"require('fs').mkdirSync('dist',{recursive:true});require('fs').writeFileSync('dist/index.js','')\"";

  beforeEach(() => {
    delete process.env.CNX_SKIP_DIST_REBUILD;
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
    if (savedSkip === undefined) {
      delete process.env.CNX_SKIP_DIST_REBUILD;
    } else {
      process.env.CNX_SKIP_DIST_REBUILD = savedSkip;
    }
  });

  it("builds a missing bundle and returns its path", () => {
    root = project(writesBundle);

    const entry = DistBundle.ensure(root, false);

    expect(entry).toBe(join(root, "dist", "index.js"));
    expect(existsSync(entry)).toBe(true);
  });

  it("fails with the build's output when the build fails", () => {
    root = project("echo build-broke-here && exit 3");

    expect(() => DistBundle.ensure(root, false)).toThrow(
      /npm run build failed \(exit 3\)[\s\S]*build-broke-here/,
    );
  });

  it("fails when the build succeeds but writes no bundle", () => {
    root = project("exit 0");

    expect(() => DistBundle.ensure(root, false)).toThrow(
      /npm run build failed \(exit 0\)/,
    );
  });

  it("stops a forked process that finds no bundle, naming the command", () => {
    root = project(writesBundle);

    expect(() => DistBundle.ensure(root, true)).toThrow(
      /does not exist, and a forked process does not build it\. Run `npm run build`/,
    );
    expect(existsSync(join(root, "dist", "index.js"))).toBe(false);
  });

  it("does not rebuild a bundle newer than every source file", () => {
    root = project("echo must-not-run && exit 9");
    mkdirSync(join(root, "dist"));
    writeFileSync(join(root, "dist", "index.js"), "");
    const past = new Date(Date.now() - 60_000);
    utimesSync(join(root, "src", "index.ts"), past, past);

    expect(DistBundle.ensure(root, false)).toBe(join(root, "dist", "index.js"));
  });

  it("rebuilds a bundle older than a source file", () => {
    root = project("echo rebuilt-stale && exit 4");
    mkdirSync(join(root, "dist"));
    writeFileSync(join(root, "dist", "index.js"), "");
    const past = new Date(Date.now() - 60_000);
    utimesSync(join(root, "dist", "index.js"), past, past);

    expect(() => DistBundle.ensure(root, false)).toThrow(/rebuilt-stale/);
  });
});
