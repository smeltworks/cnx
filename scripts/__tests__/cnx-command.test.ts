/**
 * `bin/cnx.js`, which a user starts as `cnx`. It starts the bundle in `dist/`,
 * so how that one ends has to be how cnx ends, and what stops cnx has to stop
 * the bundle too.
 *
 * It runs from a folder of its own, where a stand-in is the bundle.
 */

import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import TranspilerLaunch from "../utils/TranspilerLaunch";

/** A bundle that says who it is and then works until it is stopped */
const WORKS =
  "process.stdout.write(`${process.pid}\\n`); setInterval(() => {}, 1000);";

describe("bin/cnx.js", () => {
  let folder: string;
  let command: string;

  const bundle = (source: string): void => {
    writeFileSync(join(folder, "dist", "index.js"), source);
  };

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cnx-command-"));
    command = join(folder, "bin", "cnx.js");
    mkdirSync(join(folder, "bin"));
    mkdirSync(join(folder, "dist"));
    writeFileSync(join(folder, "package.json"), '{ "type": "module" }\n');
    copyFileSync(TranspilerLaunch.COMMAND, command);
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  it.each([0, 1, 3])("ends with the bundle's exit code %i", (code) => {
    bundle(`process.exitCode = ${code};`);
    const run = spawnSync(process.execPath, [command]);
    expect([run.status, run.signal]).toEqual([code, null]);
  });

  // The system does this to a program that takes too much memory
  it("has no exit code when the bundle was killed", () => {
    bundle('process.kill(process.pid, "SIGKILL");');
    const run = spawnSync(process.execPath, [command]);
    expect([run.status, run.signal]).toEqual([null, "SIGKILL"]);
  });

  /** The process id that the bundle prints when it runs */
  function bundleOf(cnx: ChildProcess): Promise<number> {
    return new Promise((resolve) => {
      cnx.stdout!.once("data", (text: Buffer) => resolve(Number(text)));
    });
  }

  function isRunning(id: number): boolean {
    try {
      return process.kill(id, 0);
    } catch {
      return false;
    }
  }

  it.each(["SIGTERM", "SIGINT"] as const)(
    "stops the bundle when %s stops it, and ends after it",
    async (signal) => {
      bundle(WORKS);
      const cnx = spawn(process.execPath, [command], {
        stdio: ["ignore", "pipe", "inherit"],
      });
      const id = await bundleOf(cnx);
      expect(isRunning(id)).toBe(true);
      const end = new Promise((resolve) => {
        cnx.once("exit", (...how) => resolve(how));
      });

      cnx.kill(signal);

      expect(await end).toEqual([null, signal]);
      expect(isRunning(id)).toBe(false);
    },
  );
});
