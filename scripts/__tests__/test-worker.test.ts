import { describe, expect, it, beforeAll, vi } from "vitest";

/**
 * The worker's readiness guard.
 *
 * A worker without its `init` message once took a fixture and ran it with
 * `tools` undefined. The crash was reported as a failure of whichever fixture
 * it had, so on CI an unrelated test seemed to break now and then (PR #1507).
 *
 * `FixtureWorkers` hands a worker no fixture before it says that it is ready,
 * and its own tests hold it to that. This is the second half: if it ever
 * happens again, the message names the harness and not the fixture.
 */
describe("test-worker readiness", () => {
  let runTest: (cnxFile: string, updateMode: boolean) => Promise<unknown>;

  beforeAll(async () => {
    // The module announces itself with `process.send!` at import time, which is
    // undefined outside a forked child. Stub before importing, not after.
    process.send = ((): boolean => true) as typeof process.send;
    const module = await import("../test-worker");
    runTest = module.default;
  });

  it("refuses a test that arrives before init, and says why", async () => {
    await expect(runTest("anything.test.cnx", false)).rejects.toThrow(
      /harness scheduling fault, not a fixture failure/,
    );
  });
});

/** What becomes of a worker whose first answer meets `error` */
describe("a worker that cannot answer", () => {
  async function answering(error: Error | null): Promise<unknown[][]> {
    vi.resetModules();
    process.send = ((
      _message: unknown,
      done: (error: Error | null) => void,
    ) => {
      done(error);
      return true;
    }) as typeof process.send;
    const exit = vi.spyOn(process, "exit").mockImplementation((status) => {
      throw new Error(`exit ${status}`);
    });
    try {
      await import("../test-worker").catch((thrown: Error) => {
        if (!thrown.message.startsWith("exit ")) throw thrown;
      });
      return exit.mock.calls;
    } finally {
      exit.mockRestore();
    }
  }
  const failure = (code: string): Error =>
    Object.assign(new Error(`write ${code}`), { code });

  it.each(["EPIPE", "ERR_IPC_CHANNEL_CLOSED"])(
    "ends without a word on %s, for its parent has ended",
    async (code) => {
      expect(await answering(failure(code))).toEqual([[1]]);
    },
  );

  it("says of any other failure what it was", async () => {
    await expect(answering(failure("ENOBUFS"))).rejects.toThrow(
      "write ENOBUFS",
    );
  });

  it("goes on when its answer has gone out", async () => {
    expect(await answering(null)).toEqual([]);
  });
});
