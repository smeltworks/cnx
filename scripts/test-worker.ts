/**
 * Test Worker - Runs individual tests for parallel execution
 *
 * This worker receives test file paths via IPC and executes them,
 * returning results to the main process.
 */

// Import shared types
import ITools from "./types/ITools";
import ITestOptions from "./types/ITestOptions";
import ITestResult from "./types/ITestResult";
import type TWorkerReply from "./types/TWorkerReply";
import type TWorkerRequest from "./types/TWorkerRequest";

// Import shared test utilities
import CaughtError from "../src/cnx/utils/CaughtError";
import NodeFileSystem from "../src/cnx/PARSE/1-Discover/NodeFileSystem";
import TargetMatrix from "./TargetMatrix";
import TestUtils from "./test-utils";

let rootDir: string;
let tools: ITools | undefined;
let testOptions: ITestOptions = {};

/**
 * Run a single test
 * Delegates to shared TestUtils.runTest() to eliminate duplication with test.ts
 */
async function runTest(
  cnxFile: string,
  updateMode: boolean,
): Promise<ITestResult> {
  // Belt to the parent's braces. If a `test` ever arrives before `init` again,
  // the first thing to dereference `tools` was `TestUtils.runTest` reading
  // `tools.gcc`, and that was reported as a failure OF THE FIXTURE -- an
  // infrastructure crash wearing a test result's clothes. Saying so here costs
  // one branch and keeps the next occurrence self-describing: it ends this
  // process, and the reason is on its stderr.
  if (tools === undefined) {
    throw new Error(
      "worker received a test before its init message; " +
        "this is a harness scheduling fault, not a fixture failure",
    );
  }
  return TestUtils.runTest(cnxFile, updateMode, tools, rootDir, testOptions);
}

/** What Node says of a message to a parent that is no longer there */
const PARENT_HAS_ENDED: readonly (string | null)[] = [
  "EPIPE",
  "ECONNRESET",
  "ERR_IPC_CHANNEL_CLOSED",
];

/**
 * Answer the parent. When that has ended before this process, the run is over
 * and has said what it came to. So this one ends as well, without a word: the
 * summary stays the last thing that the run prints.
 */
function reply(message: TWorkerReply): void {
  process.send!(message, (error: Error | null) => {
    if (error === null) return;
    if (PARENT_HAS_ENDED.includes(CaughtError.systemCodeOf(error))) {
      process.exit(1);
    }
    throw error;
  });
}

// Listen for messages from parent process via IPC. The parent ends this
// process when it has no more work for it.
process.on("message", async (message: TWorkerRequest) => {
  if (message.type === "init") {
    rootDir = message.rootDir;
    tools = {
      gcc: message.gcc,
      matrix: new TargetMatrix(NodeFileSystem.instance),
    };
    testOptions = message.options;
    reply({ type: "ready" });
  } else if (message.type === "test") {
    const { cnxFile, updateMode } = message;
    const result = await runTest(cnxFile, updateMode);
    reply({ type: "result", cnxFile, result });
  }
});

// Signal that the worker is loaded (but not yet initialized)
reply({ type: "loaded" });

/** @public test seam: test-worker.test.ts imports the worker to pin its readiness check */
export default runTest;
