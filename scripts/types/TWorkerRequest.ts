import type ITestOptions from "./ITestOptions";
import type ITools from "./ITools";

/** What the harness asks of a worker process: `init` once, then fixtures. */
type TWorkerRequest =
  | { type: "init"; rootDir: string; tools: ITools; options: ITestOptions }
  | { type: "test"; cnxFile: string; updateMode: boolean };

export default TWorkerRequest;
