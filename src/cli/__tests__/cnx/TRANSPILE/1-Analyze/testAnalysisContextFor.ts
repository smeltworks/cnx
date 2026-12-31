import { isDeepStrictEqual } from "node:util";
import type { ParserRuleContext } from "antlr4ng";
import ProgramLowering from "../../../../../cnx/PARSE/2-Parse/ProgramLowering";
import SyntaxLowering from "../../../../../cnx/PARSE/2-Parse/SyntaxLowering";
import ExpressionNodes from "../../../../../cnx/utils/ExpressionNodes";
import type TExpression from "../../../../../cnx/types/syntax/TExpression";
import type IProgramSyntax from "../../../../../cnx/types/syntax/IProgramSyntax";
import FileTyping from "../../../../../cnx/TRANSPILE/1-Analyze/helpers/FileTyping";
import CnxSourceParser from "../../../../../cnx/PARSE/2-Parse/CnxSourceParser";
import type * as Parser from "../../../../../cnx/PARSE/2-Parse/grammar/CnxParser";
import CnxResolver from "../../../../../cnx/PARSE/3-Declare/cnx/index";
import CppNamespaceUtils from "../../../../../cnx/utils/CppNamespaceUtils";
import SymbolRegistry from "../../../../../cnx/PARSE/3-Declare/SymbolRegistry";
import SymbolTable from "../../../../../cnx/PARSE/3-Declare/SymbolTable";
import Program from "../../../../../cnx/PARSE/4-Resolve/Program";
import TargetCatalogFile from "../../../../TargetCatalogFile";
import RunTarget from "../../../../../cnx/PARSE/2-Parse/RunTarget";
import BuildMachine from "../../../../../cnx/utils/BuildMachine";
import invariant from "../../../../../cnx/utils/invariant";
import type IAnalysisContext from "../../../../../cnx/TRANSPILE/1-Analyze/types/IAnalysisContext";
import type ILexicalFrame from "../../../../../cnx/types/ILexicalFrame";
import NodeFileSystem from "../../../../../cnx/PARSE/1-Discover/NodeFileSystem";
import type THeaderMacro from "../../../../../cnx/types/THeaderMacro";

/** Where a test's source is taken to live */
const TEST_SOURCE = "test.cnx";

/**
 * Parse, declare and resolve `source` the way the pipeline does, and return
 * 2.1's context for it (#1668, C1).
 *
 * `testAnalysisContext(state)` reads facts a test set on `TranspileState`, and
 * stands an EMPTY `Program` in for one the test never built. That was harmless
 * while every analyzer derived its own declarations from the tree. Once they
 * read them from `Program` -- the lexical frames, the bindings, the settled
 * symbols -- an empty program answers "nothing is declared", and every typing
 * test would pass by asserting silence. So this builds the real artifacts:
 *
 * - 1.2 and 1.3 on the source, 1.4 over the one file, with the file's own
 *   `#pragma target` or else `host` (ADR-049: every program has a target);
 * - the settled symbols published to a `SymbolTable`, as
 *   `Program.build` does, on top of any C/C++ symbols the
 *   test put in the table it passes;
 * - the per-file view from `program.codeGenSymbolsFor`, as
 *   `Analyze._inputsOf` reads it.
 *
 * It refuses a context whose program has no resolved target, or declares a
 * function with no lexical frame, so a test cannot run an analyzer against an
 * unfinished program.
 */
function testAnalysisContextFor(
  source: string,
  options: {
    /**
     * Other cnx files the test source includes, path to source. Each is
     * declared as its own file, ahead of the test source, which sees them all
     * -- a cross-file fact is then a real one, not a mocked view.
     */
    helpers?: Record<string, string>;
    /** C/C++ symbols the test registered, as Stage 2 would have */
    symbolTable?: SymbolTable;
    overrides?: Partial<IAnalysisContext>;
    /** The test file's header macros, as its C includes' `-dM` dump gives them */
    macros?: Record<string, THeaderMacro>;
    /** What replaces each macro the test file may name, of either kind */
    replacements?: Record<string, string | null>;
    /** Each header's text (by path), as 1.1 would have read it */
    headerTexts?: Record<string, string>;
    /**
     * #1619: the C type the header compiler gives each `<stdint.h>` name, as
     * its `__UINT32_TYPE__`-style macros give them
     */
    integerTypes?: Record<string, string>;
    /**
     * #1428: the run's mode, as 1.1 would have settled it. Required: a test
     * has no 1.1, so it states its mode, and the program carries it as in a run.
     */
    cppMode: boolean;
  },
): {
  tree: Parser.ProgramContext;
  syntax: IProgramSyntax;
  context: IAnalysisContext;
  /**
   * The context 2.1 receives before it decides any evaluation, as `Analyze`
   * hands it to `runAnalyzers`, which decides them itself
   */
  undecidedContext: IAnalysisContext;
  /**
   * The program's own node for a parse node of `tree`: 2.1 decided the
   * evaluations of the nodes 1.2 lowered into the program, and a second
   * lowering of the same parse node has none (#1754)
   */
  nodeOf: (node: ParserRuleContext) => TExpression;
} {
  const registry = new SymbolRegistry();
  const symbolTable = options.symbolTable ?? new SymbolTable();
  const files = [
    ...Object.entries(options.helpers ?? {}),
    [TEST_SOURCE, source] as const,
  ].map(([path, text]) => {
    const parsed = CnxSourceParser.parse(text);
    return {
      path,
      parsed,
      declared: CnxResolver.resolve(
        ProgramLowering.program(parsed.tree, null),
        path,
        registry,
        // as Declare.sources does: the headers are declared before the source
        (name) => CppNamespaceUtils.isCppNamespace(name, symbolTable),
      ),
    };
  });
  const main = files.at(-1)!;

  const program = Program.build(
    files.map((file) => file.declared),
    {
      registry,
      cppMode: options.cppMode,
      visibility: {
        reachOrder: [],
        cnxIncludesByFile: new Map([
          [
            TEST_SOURCE,
            Object.keys(options.helpers ?? {}).map((path) => ({ path })),
          ],
        ]),
      },
      foreign: {
        c: symbolTable.getAllCSymbols(),
        cpp: symbolTable.getAllCppSymbols(),
        opaqueTypedefs: new Set(symbolTable.getAllOpaqueTypes()),
        typedefToTag: new Map(symbolTable.getAllTypedefToTag()),
        macros: new Map([
          [TEST_SOURCE, new Map(Object.entries(options.macros ?? {}))],
        ]),
        macrosUnread: new Set<string>(),
        visibleMacros: new Map([
          [
            TEST_SOURCE,
            new Map(
              [
                ...Object.keys(options.macros ?? {}).map(
                  (name) => [name, ""] as const,
                ),
                ...Object.entries(options.replacements ?? {}),
              ].map(([name, text]) => [
                name,
                {
                  text: text ?? "",
                  parameters: null,
                  isVariadic: text === null,
                  isOnlyItsArguments: false,
                },
              ]),
            ),
          ],
        ]),
        headerTexts: new Map(Object.entries(options.headerTexts ?? {})),
        memberMacros: new Map(),
        macroNames: new Set(Object.keys(options.macros ?? {})),
        integerTypes: new Map(Object.entries(options.integerTypes ?? {})),
        disputedHeaders: new Set<string>(),
        unreadDimensions: new Map(),
        structTagsWithBodies: new Set(symbolTable.getAllStructTagsWithBodies()),
      },
      // #1881: the test source includes every header its C/C++ symbols name
      headerPathsByFile: new Map([
        [
          TEST_SOURCE,
          new Set(
            [
              ...symbolTable.getAllCSymbols(),
              ...symbolTable.getAllCppSymbols(),
            ].map((symbol) => symbol.sourceFile),
          ),
        ],
      ]),
      filesIncludingForeignHeaders: new Set(
        options.macros ? [TEST_SOURCE] : [],
      ),
      headerStructFields: symbolTable.getAllStructFields(),
      symbolTable,
      target: RunTarget.resolve({
        option: "host",
        catalog: TargetCatalogFile.targets(NodeFileSystem.instance),
        buildMachinePlatform: BuildMachine.platform(),
        files: files.map((file) => ({
          sourcePath: file.path,
          directives: file.parsed.targetDirectives,
        })),
      }),
    },
  );
  invariant(
    program.target().kind === "resolved",
    "a test's program names a known target",
  );

  // Every function the test declares has its lexical frame, so an analyzer
  // reading locals from Program cannot pass by finding none.
  const framed = new Set<string>();
  const collect = (frame: ILexicalFrame): void => {
    if (frame.functionCName !== null) {
      framed.add(frame.functionCName);
    }
    frame.children.forEach(collect);
  };
  collect(program.lexicalFrameAt(TEST_SOURCE, { line: 0, column: 0 }));
  for (const symbol of program.symbolsInFile(TEST_SOURCE)) {
    invariant(
      symbol.kind !== "function" || framed.has(symbol.fullyQualifiedCName),
      `function ${symbol.fullyQualifiedCName} has a lexical frame`,
    );
  }
  const symbols = program.codeGenSymbolsFor(TEST_SOURCE);
  invariant(symbols, "1.4 built this file's symbol view");

  const base: IAnalysisContext = {
    symbols,
    program,
    symbolTable,
    includesForeignHeader: true,
    sourceFile: TEST_SOURCE,
    evaluations: null,
    ...options.overrides,
  };
  // #1754: 2.1's evaluations, decided as runAnalyzers decides them -- from
  // the real walk, the first time something types an operation
  const syntax = main.parsed.program;
  const typing = new FileTyping(syntax, base);
  return {
    tree: main.parsed.tree,
    syntax,
    undecidedContext: base,
    nodeOf: (node) => {
      const lowered = SyntaxLowering.expressionNode(node);
      const own = ExpressionNodes.ofProgram(syntax).filter(
        (candidate) =>
          candidate.kind === lowered.kind &&
          isDeepStrictEqual(candidate.span, lowered.span),
      );
      invariant(own.length === 1, "the program holds this node once");
      return own[0]!;
    },
    context: typing.context,
  };
}

export default testAnalysisContextFor;
