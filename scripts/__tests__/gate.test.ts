/**
 * scripts/gate.sh itself, run in a stand-in checkout where every command it
 * calls is a stub. gate-runner.test.ts covers how a check is run; this covers
 * what the list hands to the runner.
 */

import { spawnSync } from "node:child_process";
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import GateRoster from "../gate-roster/GateRoster";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

const STUBS: Record<string, string> = {
  // The checks that transpile say which caches they found, and fill them.
  npm: `case "$*" in
      "run build" | test*)
        found="$(find .cnx tests -type d -name cache | sort | sed 's/^/ /' | tr -d '\\n')"
        echo "npm $*:$found" >>caches-found ;;
    esac
    case "$*" in
      "run coverage:matrix:check" | test*) mkdir -p .cnx/cache tests/project/.cnx/cache ;;
    esac`,
  // CNX_JOBS is read for real. The other call is the CLI smoke check's.
  node: `[ "$1" = --import ] && exec "${process.execPath}" "$@"
    touch examples/nucleo-f446re/blink.c examples/nucleo-f446re/blink.h`,
  npx: "",
  git: "",
};

describe("scripts/gate.sh", () => {
  let dir: string;
  let gate: { status: number | null; output: string };

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-gate-"));
    for (const script of [
      "gate.sh",
      "gate-runner.sh",
      "check-limits.sh",
      "utils/JobLimit.ts",
    ]) {
      cpSync(join(repoRoot, "scripts", script), join(dir, "scripts", script));
    }
    symlinkSync(join(repoRoot, "node_modules"), join(dir, "node_modules"));
    writeFileSync(join(dir, "package.json"), '{ "type": "module" }');
    for (const made of [
      "bin",
      "examples/nucleo-f446re",
      ".cnx/cache",
      ".cnx/another-check",
      "tests/project/.cnx/cache",
    ]) {
      mkdirSync(join(dir, made), { recursive: true });
    }
    for (const [command, script] of Object.entries(STUBS)) {
      writeFileSync(join(dir, "bin", command), `#!/bin/sh\n${script}\n`);
      chmodSync(join(dir, "bin", command), 0o755);
    }

    const run = spawnSync("bash", ["scripts/gate.sh"], {
      cwd: dir,
      encoding: "utf-8",
      env: {
        ...process.env,
        CNX_JOBS: "4",
        TMPDIR: dir,
        PATH: `${join(dir, "bin")}${delimiter}${process.env.PATH}`,
      },
      timeout: 25_000,
    });
    gate = { status: run.status, output: `${run.stdout}${run.stderr}` };
  });
  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("runs every check it lists", () => {
    const list = readFileSync(join(repoRoot, "scripts", "gate.sh"), "utf-8");
    const listed = GateRoster.gateInvocations(list).length;
    expect(gate.output).toContain(`All ${listed} checks passed.`);
    expect(gate.status).toBe(0);
  });

  it("starts without a cache, drops it again before the suite, and re-runs warm", () => {
    const found = readFileSync(join(dir, "caches-found"), "utf-8");
    expect(found.trimEnd().split("\n")).toEqual([
      "npm run build:",
      "npm test:",
      "npm test -- --transpile-only: .cnx/cache tests/project/.cnx/cache",
    ]);
  });

  it("leaves what other checks keep in .cnx", () => {
    expect(existsSync(join(dir, ".cnx", "another-check"))).toBe(true);
  });
});
