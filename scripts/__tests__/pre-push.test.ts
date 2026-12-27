/**
 * The pre-push hook lets through what the gate has passed on, and nothing else.
 *
 * Every test is a real `git push` between scratch repositories, so git itself
 * tells the hook what is pushed. The hook and the record are the real files, and
 * the hook runs as husky runs it, `sh -e`. The gate is a stand-in: gate.test.ts
 * covers the real one.
 */

import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import TrackedFiles from "../utils/TrackedFiles";
import ScriptRun from "./ScriptRun";

/** Says how it was started, then passes or fails as the file `verdict` says. */
const GATE = `#!/bin/bash
source scripts/gate-record.sh
commit="$(checked_out_commit)"
echo "options: $*, GIT_DIR: \${GIT_DIR-unset}" >>.cnx/gate-runs
[ "$(cat .cnx/verdict)" = pass ] || exit 1
record_gate_pass "$commit"
`;

describe("the pre-push hook", () => {
  let dir: string;
  let work: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-pre-push-"));
    work = join(dir, "work");
    git(dir, "init", "--quiet", "--bare", "remote.git");
    git(dir, "init", "--quiet", "--initial-branch=main", "work");
    for (const file of [".husky/pre-push", "scripts/gate-record.sh"]) {
      cpSync(join(ScriptRun.REPO_ROOT, file), join(work, file));
    }
    writeFileSync(join(work, "scripts", "gate.sh"), GATE);
    chmodSync(join(work, "scripts", "gate.sh"), 0o755);
    writeFileSync(join(work, ".gitignore"), ".cnx/\n");
    mkdirSync(join(work, ".cnx"));
    gateWill("pass");

    mkdirSync(join(dir, "hooks"));
    writeFileSync(
      join(dir, "hooks", "pre-push"),
      '#!/bin/sh\nexec sh -e .husky/pre-push "$@"\n',
    );
    chmodSync(join(dir, "hooks", "pre-push"), 0o755);
    git(work, "config", "core.hooksPath", join(dir, "hooks"));
    git(work, "config", "user.name", "test");
    git(work, "config", "user.email", "test@example.com");
    git(work, "remote", "add", "origin", join(dir, "remote.git"));
    commit("first");
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  function run(cwd: string, args: string[]) {
    // Without what a hook exports, or this would write to the project's own
    // repository when the hook runs these tests.
    return ScriptRun.of("git", args, {
      cwd,
      env: {
        ...TrackedFiles.gitEnvironment(),
        // Nor what the developer's own settings change.
        GIT_CONFIG_GLOBAL: "/dev/null",
      },
    });
  }
  function git(cwd: string, ...args: string[]): string {
    const { status, output } = run(cwd, args);
    if (status !== 0) throw new Error(`git ${args.join(" ")}: ${output}`);
    return output.trim();
  }
  function commit(content: string): void {
    writeFileSync(join(work, "file"), content);
    git(work, "add", "--all");
    git(work, "commit", "--quiet", "--message", content);
  }
  function gateWill(verdict: string): void {
    writeFileSync(join(work, ".cnx", "verdict"), verdict);
  }
  function gateRuns(): string[] {
    const runs = join(work, ".cnx", "gate-runs");
    return existsSync(runs)
      ? readFileSync(runs, "utf-8").trim().split("\n")
      : [];
  }
  const push = (...args: string[]) => run(work, ["push", "origin", ...args]);
  const remoteRefs = () => git(join(dir, "remote.git"), "for-each-ref");

  it("runs the gate once for a commit, however often it is pushed", () => {
    expect(push("main").status).toBe(0);
    expect(push("main:another").status).toBe(0);
    expect(remoteRefs()).toContain("refs/heads/another");
    expect(gateRuns()).toEqual([
      "options: --stop-at-first-failure, GIT_DIR: unset",
    ]);
  });

  it("hides from the gate which repository git names for a hook", () => {
    // git does so in a linked worktree, and a check's git commands would obey
    // it over the directory they run in.
    const linked = join(dir, "linked");
    git(work, "worktree", "add", "--quiet", linked);
    cpSync(join(work, ".cnx"), join(linked, ".cnx"), { recursive: true });
    const hook = join(dir, "hooks", "pre-push");
    writeFileSync(
      hook,
      readFileSync(hook, "utf-8").replace("exec", 'echo "in: $GIT_DIR"\nexec'),
    );
    const pushed = run(linked, ["push", "origin", "linked"]);
    const named = git(linked, "rev-parse", "--absolute-git-dir");
    expect(pushed.output.split("\n")).toContain(`in: ${named}`); // control
    expect(pushed.status).toBe(0);
    expect(
      readFileSync(join(linked, ".cnx", "gate-runs"), "utf-8").trim(),
    ).toBe("options: --stop-at-first-failure, GIT_DIR: unset");
  });

  it("runs the gate again for another commit", () => {
    push("main");
    commit("second");
    expect(push("main").status).toBe(0);
    expect(gateRuns()).toHaveLength(2);
  });

  it("blocks the push when the gate fails, and asks it again next time", () => {
    gateWill("fail");
    const blocked = push("main");
    expect(blocked.status).toBe(1);
    expect(blocked.output).toContain("❌ Push blocked: the gate failed");
    expect(push("main").status).toBe(1);
    expect(gateRuns()).toHaveLength(2);
    expect(remoteRefs()).toBe("");
  });

  it("asks the record, not only how the gate ended", () => {
    writeFileSync(
      join(work, "scripts", "gate.sh"),
      "#!/bin/bash\necho ran >>.cnx/gate-runs\n",
    );
    commit("a gate that records nothing");
    const blocked = push("main");
    expect(blocked.status).toBe(1);
    expect(blocked.output).toContain("the gate did not record a pass");
    expect(gateRuns()).toEqual(["ran"]);
  });

  it("blocks uncommitted changes at once, without running the gate", () => {
    writeFileSync(join(work, "file"), "not committed");
    writeFileSync(join(work, "new-file"), "");
    const blocked = push("main");
    expect(blocked.status).toBe(1);
    expect(blocked.output).toContain(" M file");
    expect(blocked.output).toContain("?? new-file");
    expect(blocked.output).toContain("❌ Push blocked: commit or remove");
    expect(gateRuns()).toEqual([]);
  });

  it("checks what is pushed, not what is checked out", () => {
    git(work, "checkout", "--quiet", "-b", "feature");
    commit("second");
    const blocked = push("main");
    expect(blocked.status).toBe(1);
    expect(blocked.output).toContain(
      "the gate has not passed on refs/heads/main, which is not checked out",
    );
    expect(gateRuns()).toEqual([]);

    // One the gate has passed on needs no checkout.
    git(work, "checkout", "--quiet", "main");
    push("main");
    git(work, "checkout", "--quiet", "feature");
    expect(push("main:another").status).toBe(0);
    expect(gateRuns()).toHaveLength(1);
  });

  it("checks every ref of a push", () => {
    push("main");
    git(work, "branch", "passed");
    commit("second");
    gateWill("fail");
    expect(push("passed", "main").status).toBe(1);
    expect(gateRuns()).toHaveLength(2);
    expect(remoteRefs()).not.toContain("passed");
  });

  it("reads an annotated tag as the commit it names", () => {
    push("main");
    git(work, "tag", "--annotate", "v1", "--message", "one");
    expect(push("v1").status).toBe(0);
    expect(gateRuns()).toHaveLength(1);
  });

  it("deletes a remote branch without running the gate", () => {
    push("main", "main:another");
    commit("second");
    expect(push("--delete", "another").status).toBe(0);
    expect(remoteRefs()).not.toContain("another");
    expect(gateRuns()).toHaveLength(1);
  });
});
