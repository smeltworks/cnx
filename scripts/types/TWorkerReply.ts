import type ITestResult from "./ITestResult";

/**
 * What a worker process tells the harness: that it is loaded and can be sent
 * its `init`, that it has read that and can take a fixture, and each result.
 */
type TWorkerReply =
  | { type: "loaded" }
  | { type: "ready" }
  | { type: "result"; cnxFile: string; result: ITestResult };

export default TWorkerReply;
