/**
 * scripts/gate.sh itself, run in a stand-in checkout where every command it
 * calls but git is a stub. gate-runner.test.ts covers how a check is run; this
 * covers what the list hands to the runner, and what a run records.
 */

import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import GateRoster from "../gate-roster/GateRoster";
import TrackedFiles from "../utils/TrackedFiles";
import ScriptRun from "./ScriptRun";

const STUBS: Record<string, string> = {
  // The checks that transpile say which caches they found, and fill them.
  npm: `case "$*" in
      "run build" | test*)
        found="$(find .cnx tests -type d -name cache | sort | sed 's/^/ /' | tr -d '\\n')"
        echo "npm $*:$found" >>caches-found ;;
    esac
    [ "$*" != "$BROKEN_CHECK" ] || exit 1
    case "$*" in
      "run coverage:matrix:check" | test*) mkdir -p .cnx/cache tests/project/.cnx/cache ;;
    esac`,
  // CNX_JOBS is read for real. The other call is the CLI smoke check's.
  node: `[ "$1" = --import ] && exec "${process.execPath}" "$@"
    touch examples/nucleo-f446re/blink.c examples/nucleo-f446re/blink.h`,
  npx: "",
};

describe("scripts/gate.sh", () => {
  let dir: string;
  let gate: { status: number | null; output: string };

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-gate-"));
    for (const script of [
      "gate.sh",
      "gate-record.sh",
      "gate-runner.sh",
      "check-limits.sh",
      "utils/JobLimit.ts",
    ]) {
      cpSync(
        join(ScriptRun.REPO_ROOT, "scripts", script),
        join(dir, "scripts", script),
      );
    }
    symlinkSync(
      join(ScriptRun.REPO_ROOT, "node_modules"),
      join(dir, "node_modules"),
    );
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

    // What the stubs write is ignored, as what a real check writes is.
    writeFileSync(join(dir, ".gitignore"), "*\n!forgotten.h\n");
    git("init", "--quiet");
    git("add", "--force", ".gitignore");
    commit("first");

    gate = runGate();
  });

  function runGate(brokenCheck = "") {
    return ScriptRun.of("bash", ["scripts/gate.sh"], {
      cwd: dir,
      env: {
        ...gitEnvironment(),
        BROKEN_CHECK: brokenCheck,
        CNX_JOBS: "4",
        TMPDIR: dir,
        PATH: `${join(dir, "bin")}${delimiter}${process.env.PATH}`,
      },
    });
  }
  /**
   * Without what a hook exports, which names the project's own repository, and
   * without what the developer's own settings change.
   */
  function gitEnvironment(): NodeJS.ProcessEnv {
    return { ...TrackedFiles.gitEnvironment(), GIT_CONFIG_GLOBAL: "/dev/null" };
  }
  function git(...args: string[]): string {
    const { status, output } = ScriptRun.of("git", args, {
      cwd: dir,
      env: gitEnvironment(),
    });
    if (status !== 0) throw new Error(`git ${args.join(" ")}: ${output}`);
    return output.trim();
  }
  function commit(message: string): void {
    const identity = ["user.name=test", "user.email=test@example.com"];
    git(
      ...identity.flatMap((setting) => ["-c", setting]),
      ...["commit", "--quiet", "--allow-empty", "--message", message],
    );
  }
  /** The commits a push would let through. */
  function recorded(): string[] {
    const record = join(dir, ".cnx", "gate-passed");
    return existsSync(record) ? readdirSync(record) : [];
  }
  function recordFunctions(script: string) {
    return ScriptRun.of(
      "sh",
      ["-e", "-c", `. ./scripts/gate-record.sh\n${script}`],
      { cwd: dir, env: gitEnvironment() },
    );
  }

  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("runs every check it lists", () => {
    const list = readFileSync(
      join(ScriptRun.REPO_ROOT, "scripts", "gate.sh"),
      "utf-8",
    );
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

  it("records the commit it passed on, until a later run of it fails", () => {
    expect(recorded()).toEqual([git("rev-parse", "HEAD")]);
    expect(runGate("run cspell:check").status).toBe(1);
    expect(recorded()).toEqual([]);
  });

  it("fails on an untracked file, though git is set to hide those", () => {
    // Forgotten in a commit, it would be there for the checks and not in what
    // is pushed.
    git("config", "status.showUntrackedFiles", "no");
    writeFileSync(join(dir, "forgotten.h"), "");
    const run = runGate();
    const commit = recordFunctions('echo "commit: $(checked_out_commit)"');
    rmSync(join(dir, "forgotten.h"));
    git("config", "--unset", "status.showUntrackedFiles");

    expect(run.output).toContain("?? forgotten.h");
    expect(run.output).toMatch(/1 failed[^]*working tree clean/);
    expect(run.status).toBe(1);
    expect(commit.output).toBe("commit: \n");
  });

  it.each([
    { change: "a file that is not committed", script: "echo new >>.gitignore" },
    {
      change: "another commit",
      script:
        "git -c user.name=t -c user.email=t@example.com commit -q --allow-empty -m more",
    },
    { change: "no commit to start from", script: "commit=" },
    {
      change: "changes that were there all along",
      script: "commit=; echo new >>.gitignore",
    },
  ])("records nothing after $change", ({ script }) => {
    const run = recordFunctions(
      `commit="$(checked_out_commit)"\n${script}\nrecord_gate_pass "$commit"`,
    );
    git("checkout", "--quiet", ".gitignore");
    expect(run.output).toContain("Not recorded for a push");
    expect(run.status).toBe(0);
    expect(recorded()).toEqual([]);
  });

  it("does not take a git that fails for a clean checkout", () => {
    const run = recordFunctions(
      `git() { [ "$1" != status ] || return 1; command git "$@"; }
       echo "commit: $(checked_out_commit)"`,
    );
    expect(run.output).toBe("commit: \n");
  });

  it("has passed on no commit when it is asked about none", () => {
    mkdirSync(join(dir, ".cnx", "gate-passed"), { recursive: true });
    expect(recordFunctions('gate_has_passed ""').status).toBe(1);
  });

  it("stops at once in a checkout that is not installed (#2563)", () => {
    rmSync(join(dir, "node_modules"));
    const run = runGate();
    expect(run.status).toBe(1);
    expect(run.output).toBe(
      "This checkout is not installed (no node_modules/.bin/tsx). Run: npm ci\n",
    );
  });
});
