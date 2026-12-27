/**
 * Unit tests for ToolProcess: the limits that every tool it starts has, and how
 * a tool that did not end by itself is reported.
 *
 * The programs are real ones. The limit is recorded on its way to Node and
 * replaced by a short one, so that a test need not wait for half an hour.
 */

import ToolProcess from "../utils/ToolProcess";

const limits = vi.hoisted((): unknown[] => []);

vi.mock("node:child_process", async (importOriginal) => {
  const real = await importOriginal<typeof import("node:child_process")>();
  return {
    ...real,
    spawnSync: (
      command: string,
      args: string[],
      options: { timeout?: number },
    ) => {
      limits.push(options.timeout);
      return real.spawnSync(command, args, { ...options, timeout: 1500 });
    },
  };
});

const shell = (script: string) => ToolProcess.run("sh", ["-c", script]);

describe("ToolProcess", () => {
  beforeEach(() => {
    limits.length = 0;
  });

  it("gives the status of a tool that ended by itself, and what it printed", () => {
    expect(shell("echo out; echo err >&2; exit 3")).toMatchObject({
      status: 3,
      signal: null,
      stdout: "out\n",
      stderr: "err\n",
      end: "ended with exit status 3",
    });
  });

  it("gives every tool half an hour, so that only one that hangs is stopped", () => {
    shell("exit 0");
    ToolProcess.outputOf("sh", ["-c", "exit 0"]);
    expect(limits).toEqual([30 * 60 * 1000, 30 * 60 * 1000]);
  });

  it("says of a tool that reached the limit that it was the limit", () => {
    expect(shell("echo half; exec sleep 60")).toMatchObject({
      status: null,
      stdout: "half\n",
      end: "stopped at its time limit of 1800 s",
    });
  });

  it("has no status for a tool that was stopped, whatever it exits with", () => {
    const run = shell("trap 'exit 0' TERM; while :; do sleep 0.1; done");
    expect(run.status).toBeNull();
    expect(run.end).toBe("stopped at its time limit of 1800 s");
  });

  // Node keeps 1 MiB unless it is told otherwise, and stops what prints more
  it("keeps the output of a tool that prints a lot", () => {
    const run = ToolProcess.run("head", ["-c", "2097152", "/dev/zero"]);
    expect(run.status).toBe(0);
    expect(run.stdout).toHaveLength(2 * 1024 * 1024);
  });

  it("says of a tool that never stops printing that it was the output", () => {
    const run = ToolProcess.run("yes", []);
    expect(run.status).toBeNull();
    expect(run.end).toBe("stopped at its output limit of 64 MiB");
  });

  it("names the signal that ended a tool", () => {
    expect(shell("kill -KILL $$")).toMatchObject({
      status: null,
      signal: "SIGKILL",
      end: "stopped by SIGKILL",
    });
  });

  it("says why a tool did not start", () => {
    const run = ToolProcess.run("cnx-no-such-tool", []);
    expect(run.status).toBeNull();
    expect(run.end).toMatch(/cnx-no-such-tool.*ENOENT/);
    expect(run.isMissing).toBe(true);
  });

  it("is not missing when it fails to do its work", () => {
    expect(shell("exit 127").isMissing).toBe(false);
  });

  it("passes on the folder and the environment it is given", () => {
    const run = ToolProcess.run("sh", ["-c", 'pwd; echo "$ONLY"'], {
      cwd: "/",
      env: { PATH: process.env.PATH, ONLY: "this" },
    });
    expect(run.stdout).toBe("/\nthis\n");
  });

  describe("statusOf", () => {
    it("is the exit status of a tool that ended by itself", () => {
      expect(ToolProcess.statusOf("the tool", shell("exit 0"))).toBe(0);
      expect(ToolProcess.statusOf("the tool", shell("exit 3"))).toBe(3);
    });

    // Else a test that expects a tool to fail passes when it is killed
    it("throws for one that did not, with its name and what it said", () => {
      const run = shell("echo half >&2; kill -KILL $$");
      expect(() => ToolProcess.statusOf("the tool", run)).toThrow(
        "the tool did not finish: stopped by SIGKILL\nhalf",
      );
    });
  });

  describe("reasonOf", () => {
    it("quotes all that a tool said when that is little", () => {
      const run = shell("echo first >&2; echo last >&2; exit 2");
      expect(ToolProcess.reasonOf(run)).toBe(
        "ended with exit status 2\nfirst\nlast",
      );
    });

    // It becomes the result of a fixture, and a line on the console
    it("quotes the end of it when a tool said a lot", () => {
      const run = shell("yes 'again and again' >&2");
      const reason = ToolProcess.reasonOf(run);
      expect(run.stderr.length).toBeGreaterThan(ToolProcess.QUOTE_LIMIT);
      expect(reason).toMatch(
        /^stopped at its output limit of 64 MiB\n\[\.\.\.\]/,
      );
      expect(reason).toContain("again and again\nagain and again");
      expect(reason.length).toBeLessThan(ToolProcess.QUOTE_LIMIT + 100);
    });
  });

  describe("outputOf", () => {
    it("gives what a tool printed", () => {
      expect(ToolProcess.outputOf("echo", ["1.2.3"])).toBe("1.2.3\n");
    });

    it("runs the tool where and as it is told", () => {
      const environment = { PATH: process.env.PATH, ONLY: "this" };
      expect(
        ToolProcess.outputOf("sh", ["-c", 'pwd; echo "$ONLY"'], {
          cwd: "/",
          env: environment,
        }),
      ).toBe("/\nthis\n");
    });

    it("throws for a tool that failed, with its command and what it said", () => {
      expect(() =>
        ToolProcess.outputOf("sh", ["-c", "echo broken >&2; exit 2"]),
      ).toThrow(
        "sh -c echo broken >&2; exit 2: ended with exit status 2\nbroken",
      );
    });
  });
});
