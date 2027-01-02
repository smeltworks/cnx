import Installation from "../Installation";
import NodeFileSystem from "../NodeFileSystem";
import noIncludes from "./noIncludes";
import type IPipelineFile from "../types/IPipelineFile";
import type ISourceGraph from "../types/ISourceGraph";

/**
 * The part of 1.1's graph that 1.2 through 2.1 read, for in-memory files and
 * the installed catalog. Like 1.1, it records the includes of every file (here,
 * none), so a pass after it finds each file's facts.
 */
function testSourceGraph(
  files: readonly IPipelineFile[],
): Pick<
  ISourceGraph,
  | "cnxFiles"
  | "includedBy"
  | "reachOrder"
  | "anchor"
  | "includes"
  | "outputs"
  | "writtenHeaders"
  | "targetCatalog"
  | "headerFiles"
  | "headerTexts"
  | "headerIncludes"
  | "headerEdges"
  | "headerUnit"
  | "headerSearchPaths"
  | "includeSearchPaths"
  | "run"
  | "compileSources"
> {
  const catalog = Installation.catalog(NodeFileSystem.instance);
  const includes = new Map(files.map((file) => [file.path, noIncludes()]));
  return {
    cnxFiles: files,
    includedBy: [],
    // The files are given with each after the files it includes
    reachOrder: files.map((file) => file.path),
    anchor: {
      directory: "/p",
      projectRoot: undefined,
      defines: {},
      platformio: null,
      configuredCompiler: null,
      configuredCompilerPath: null,
      compileDatabase: null,
      charFlag: null,
    },
    includes: { c: includes, cpp: includes },
    outputs: { c: new Map(), cpp: new Map() },
    writtenHeaders: { paths: [], includers: new Map() },
    headerFiles: [],
    headerTexts: new Map(),
    headerIncludes: [],
    headerEdges: new Map(),
    headerUnit: {
      directives: [],
      sites: new Map(),
      unresolvedSystem: [],
      generatedHeaders: [],
      searchesSystemPath: false,
      resolutions: new Map(),
    },
    headerSearchPaths: new Map(),
    includeSearchPaths: [],
    run: { debugMode: false, parseOnly: false, target: {} },
    compileSources: [],
    targetCatalog: {
      path: catalog,
      text: NodeFileSystem.instance.readFile(catalog),
      // Pinned, not the runner: which row `host` denotes must not depend on
      // which machine runs the suite (a unit test asserts the same thing
      // everywhere), and the graph stands in for one 1.1 read.
      buildMachinePlatform: "linux-x64",
    },
  };
}

export default testSourceGraph;
