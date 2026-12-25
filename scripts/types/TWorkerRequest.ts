import type ITestOptions from "./ITestOptions";

/**
 * What the harness asks of a worker process: `init` once, then fixtures. A
 * message is copied as JSON, so it carries facts, and the worker makes what
 * has methods (its `ITools`) from them.
 */
type TWorkerRequest =
  | { type: "init"; rootDir: string; gcc: boolean; options: ITestOptions }
  | { type: "test"; cnxFile: string; updateMode: boolean };

export default TWorkerRequest;
