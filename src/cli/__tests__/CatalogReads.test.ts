/**
 * The target catalog is a cnx program, larger than many of the programs it is
 * read for. One launch may read and parse it once: a transpile for the target
 * it compiles for, or the help for the list of targets it prints. The reads are
 * counted at the file port. The parses are counted too, since 1.1 remembers a
 * file it has read, and a second parse of that text is what costs.
 *
 * The help was written while its options were declared, so a launch that
 * printed none parsed the catalog for it all the same: `--version` once, a
 * transpile twice.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import main from "../index";
import TargetCatalogFile from "../TargetCatalogFile";
import NodeFileSystem from "../../cnx/PARSE/1-Discover/NodeFileSystem";
import TargetCatalogParser from "../../cnx/PARSE/2-Parse/TargetCatalogParser";

const NOT_READ = { reads: 0, parses: 0 };
const READ_ONCE = { reads: 1, parses: 1 };

describe("a launch of the CLI and the target catalog", () => {
  const originalArgv = process.argv;
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), "cnx-catalog-reads-"));
    writeFileSync(join(directory, "main.cnx"), "void main() {\n}\n");
  });

  afterEach(() => {
    process.argv = originalArgv;
    vi.restoreAllMocks();
    rmSync(directory, { recursive: true, force: true });
  });

  /** Runs `cnx <args>` to its exit: what it printed, and its catalog use */
  async function launch(...args: string[]): Promise<{
    printed: string;
    exitCode: number | null;
    catalog: typeof NOT_READ;
  }> {
    const path = TargetCatalogFile.locate(NodeFileSystem.instance);
    const printed: string[] = [];
    vi.spyOn(console, "log").mockImplementation((text) => printed.push(text));
    vi.spyOn(console, "error").mockImplementation((text) => printed.push(text));
    vi.spyOn(process, "exit").mockImplementation((code) => {
      throw new Error(`process.exit(${code})`);
    });
    const readFile = vi.spyOn(NodeFileSystem.instance, "readFile");
    const parse = vi.spyOn(TargetCatalogParser, "parse");
    process.argv = ["node", "cnx", ...args];

    // An option error ends the process itself
    const exitCode = await main().catch((error: unknown) => {
      expect(String(error)).toMatch(/^Error: process\.exit\(/);
      return null;
    });

    return {
      printed: printed.join("\n"),
      exitCode,
      catalog: {
        reads: readFile.mock.calls.filter(([file]) => file === path).length,
        parses: parse.mock.calls.length,
      },
    };
  }

  it.each(["--version", "-v"])("%s does not read it", async (option) => {
    const { printed, catalog } = await launch(option);

    expect(printed).toMatch(/^cnx v\d/);
    expect(catalog).toEqual(NOT_READ);
  });

  it("an option error that prints no help does not read it", async () => {
    const { printed, catalog } = await launch("main.cnx", "-I", "include");

    expect(printed).toContain("Unknown flag '-I...'");
    expect(catalog).toEqual(NOT_READ);
  });

  it("a transpile reads it once, for its target", async () => {
    const { exitCode, catalog } = await launch(
      join(directory, "main.cnx"),
      "--target",
      "cortex-m7",
      "--no-cache",
    );

    expect(exitCode).toBe(0);
    expect(catalog).toEqual(READ_ONCE);
  });

  it.each([
    { how: "no arguments", args: [] },
    { how: "--help", args: ["--help"] },
    { how: "-h", args: ["-h"] },
    { how: "the word help", args: ["help"] },
    { how: "--help after a file", args: ["main.cnx", "--help"] },
    { how: "an unknown option", args: ["--unknown"] },
  ])("the help reads it once and lists it: $how", async ({ args }) => {
    const { printed, catalog } = await launch(...args);

    expect(catalog).toEqual(READ_ONCE);
    // The help is wrapped to the terminal, so its spacing is not the text's
    const parts = printed.replace(/\s+/g, " ").split("Target platforms: ");
    const names = TargetCatalogFile.names(NodeFileSystem.instance).join(", ");
    expect(parts).toHaveLength(2);
    expect(parts[1].startsWith(`${names} Config files`)).toBe(true);
  });
});
