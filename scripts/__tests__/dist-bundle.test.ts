/**
 * #2563: the harness runs the transpiler bundle, building a missing one, and
 * never falls back to the much slower `npx tsx` path.
 */
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  existsSync,
  readFileSync,
  readdirSync,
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
      /npm run build failed \(ended with exit status 3\)[\s\S]*build-broke-here/,
    );
  });

  it("fails when the build succeeds but writes no bundle", () => {
    root = project("exit 0");

    expect(() => DistBundle.ensure(root, false)).toThrow(
      /npm run build failed \(ended with exit status 0\)/,
    );
  });

  it("stops a forked process that finds no bundle, naming the command", () => {
    root = project(writesBundle);

    expect(() => DistBundle.ensure(root, true)).toThrow(
      /does not exist, and a forked process does not build it\. Run `npm run build`/,
    );
    expect(existsSync(join(root, "dist", "index.js"))).toBe(false);
  });

  /**
   * A built bundle whose sourcemap lists `src/index.ts` and `package.json`, as
   * the real one does, with every input an hour older than the bundle.
   */
  function builtProject(buildScript: string): string {
    const dir = project(buildScript);
    writeFileSync(join(dir, "tsconfig.json"), "{}\n");
    mkdirSync(join(dir, "scripts"));
    writeFileSync(join(dir, "scripts", "build.ts"), "\n");
    writeFileSync(join(dir, "scripts", "CliBundle.ts"), "\n");
    mkdirSync(join(dir, "targets"));
    writeFileSync(join(dir, "targets", "targets.cnx"), "\n");
    mkdirSync(join(dir, "dist"));
    writeFileSync(join(dir, "dist", "index.js"), "");
    writeFileSync(
      join(dir, "dist", "index.js.map"),
      JSON.stringify({ sources: ["../src/index.ts", "../package.json"] }),
    );
    const past = new Date(Date.now() - 3_600_000);
    for (const input of [
      "src/index.ts",
      "package.json",
      "tsconfig.json",
      "scripts/build.ts",
      "scripts/CliBundle.ts",
      "targets/targets.cnx",
    ]) {
      utimesSync(join(dir, input), past, past);
    }
    return dir;
  }

  /** Makes `file` under `root` newer than the bundle. */
  function touch(file: string): void {
    const later = new Date(Date.now() + 60_000);
    utimesSync(join(root, file), later, later);
  }

  it("does not rebuild a bundle newer than every input", () => {
    root = builtProject("echo must-not-run && exit 9");

    expect(DistBundle.ensure(root, false)).toBe(join(root, "dist", "index.js"));
  });

  it.each([
    ["a source file", "src/index.ts"],
    ["package.json, which the bundle embeds", "package.json"],
    ["the build script", "scripts/build.ts"],
    ["what the build script tells esbuild", "scripts/CliBundle.ts"],
    ["the target catalog, which the bundle carries", "targets/targets.cnx"],
    ["tsconfig.json", "tsconfig.json"],
  ])("rebuilds a bundle older than %s", (_name, file) => {
    root = builtProject("echo rebuilt-stale && exit 4");
    touch(file);

    expect(() => DistBundle.ensure(root, false)).toThrow(/rebuilt-stale/);
  });

  it("rebuilds a bundle that has no sourcemap to list its inputs", () => {
    root = builtProject("echo rebuilt-no-map && exit 4");
    rmSync(join(root, "dist", "index.js.map"));

    expect(() => DistBundle.ensure(root, false)).toThrow(/rebuilt-no-map/);
  });

  it("rebuilds a bundle whose listed source no longer exists", () => {
    root = builtProject("echo rebuilt-gone && exit 4");
    rmSync(join(root, "src", "index.ts"));

    expect(() => DistBundle.ensure(root, false)).toThrow(/rebuilt-gone/);
  });

  it("names the cause when npm cannot be started", () => {
    root = project(writesBundle);
    const savedPath = process.env.PATH;
    process.env.PATH = join(root, "no-such-directory");
    try {
      expect(() => DistBundle.ensure(root, false)).toThrow(
        /npm run build failed \(.*ENOENT/,
      );
    } finally {
      process.env.PATH = savedPath;
    }
  });
});

describe("DistBundle.publish", () => {
  let dir: string;

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("replaces each file whole and leaves no temporary file", () => {
    dir = mkdtempSync(join(tmpdir(), "cnx-dist-publish-"));
    const bundle = join(dir, "dist", "index.js");
    mkdirSync(join(dir, "dist"));
    writeFileSync(bundle, "old");

    DistBundle.publish([
      { path: bundle, contents: new TextEncoder().encode("new bundle") },
      { path: `${bundle}.map`, contents: new TextEncoder().encode("{}") },
    ]);

    expect(readFileSync(bundle, "utf-8")).toBe("new bundle");
    expect(readFileSync(`${bundle}.map`, "utf-8")).toBe("{}");
    expect(readdirSync(join(dir, "dist")).sort()).toEqual([
      "index.js",
      "index.js.map",
    ]);
  });

  it("publishes the sourcemap before the bundle that names it", () => {
    dir = mkdtempSync(join(tmpdir(), "cnx-dist-publish-"));

    const order = DistBundle.publicationOrder([
      { path: "dist/index.js" },
      { path: "dist/index.js.map" },
    ]).map((file) => file.path);

    expect(order).toEqual(["dist/index.js.map", "dist/index.js"]);
  });
});
