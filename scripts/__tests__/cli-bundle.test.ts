/**
 * The CLI as it is shipped: one file, built from the sources. Each transpile
 * needs the target catalog, so the build parses it and the bundle carries the
 * answer. A transpile then builds the cnx parser's tables for the user's program
 * alone.
 */
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import semver from "semver";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import packageJson from "../../package.json" with { type: "json" };
import CliBundle from "../CliBundle";

vi.mock("esbuild", { spy: true });

const rootDir = join(__dirname, "..", "..");
const SHIPPED = readFileSync(join(rootDir, "targets", "targets.cnx"), "utf-8");

/** Loaded before the bundle: says at exit how many sets of tables were built */
const COUNTS_TABLES = `import { writeSync } from "node:fs";
import { ATNDeserializer } from "antlr4ng";
const { deserialize } = ATNDeserializer.prototype;
let built = 0;
ATNDeserializer.prototype.deserialize = function (...tables) {
  built += 1;
  return deserialize.apply(this, tables);
};
process.on("exit", () => writeSync(2, "tables built: " + built));
`;

describe("the CLI's bundle", () => {
  let installation: string;

  beforeAll(async () => {
    installation = mkdtempSync(join(tmpdir(), "cnx-cli-bundle-"));
    for (const directory of ["dist", "targets"]) {
      mkdirSync(join(installation, directory));
    }
    symlinkSync(
      join(rootDir, "node_modules"),
      join(installation, "node_modules"),
      "junction",
    );
    writeFileSync(join(installation, "counts-tables.mjs"), COUNTS_TABLES);
    const { outputFiles } = await CliBundle.build();
    for (const { path, contents } of outputFiles) {
      writeFileSync(join(installation, "dist", basename(path)), contents);
    }
  });

  afterAll(() => {
    rmSync(installation, { recursive: true, force: true });
  });

  /** Runs `cnx --help` from the bundle, with `catalog` installed beside it */
  function help(catalog: string): { printed: string; tables: string } {
    writeFileSync(join(installation, "targets", "targets.cnx"), catalog);
    const run = spawnSync(
      process.execPath,
      [
        "--import",
        pathToFileURL(join(installation, "counts-tables.mjs")).href,
        join(installation, "dist", "index.js"),
        "--help",
      ],
      // The CLI runs nothing under vitest's own variable
      { encoding: "utf-8", env: { ...process.env, VITEST: undefined } },
    );
    expect(run.status).toBe(0);
    return { printed: run.stdout, tables: run.stderr };
  }

  it("is written for the oldest Node that package.json promises", () => {
    const oldest = semver.minVersion(packageJson.engines.node);

    expect(build).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ target: `node${oldest?.version}` }),
    );
  });

  it("parses nothing for the shipped catalog, and prints what parsing gives", () => {
    const bundled = help(SHIPPED);
    const parsed = help(`${SHIPPED}// the same targets\n`);

    expect(bundled.tables).toBe("tables built: 0");
    expect(parsed.tables).toBe("tables built: 2");
    expect(bundled.printed).toContain("cortex-m7");
    expect(bundled.printed).toBe(parsed.printed);
  });

  it("lists the targets of an edited catalog", () => {
    const edited = help(
      SHIPPED.replaceAll('"cortex-m7"', '"cortex-m7-edited"'),
    );

    expect(edited.printed).toContain("cortex-m7-edited");
  });
});
