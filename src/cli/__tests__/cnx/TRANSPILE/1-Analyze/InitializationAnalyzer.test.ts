/**
 * Unit tests for InitializationAnalyzer
 * Issue #503: Tests for C++ class initialization handling
 */

import type IFrameworkDefinition from "../../../../../cnx/PARSE/2-Parse/types/IFrameworkDefinition";
import CompileDatabaseHelp from "../../../../../cnx/utils/CompileDatabaseHelp";
import TestSymbolTable from "../../../../../cnx/TRANSPILE/__tests__/TestSymbolTable";
import { CharStream, CommonTokenStream } from "antlr4ng";
import { describe, expect, it, beforeEach } from "vitest";
import { CnxLexer } from "../../../../../cnx/PARSE/2-Parse/grammar/CnxLexer";
import { CnxParser } from "../../../../../cnx/PARSE/2-Parse/grammar/CnxParser";
import InitializationAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/InitializationAnalyzer";
import ProgramLowering from "../../../../../cnx/PARSE/2-Parse/ProgramLowering";
import SymbolTable from "../../../../../cnx/PARSE/3-Declare/SymbolTable";
import HeaderParser from "../../../../../cnx/PARSE/2-Parse/HeaderParser";
import CResolver from "../../../../../cnx/PARSE/3-Declare/c/index";
import TranspileState from "../../../../../cnx/TRANSPILE/TranspileState";
import ESourceLanguage from "../../../../../cnx/utils/types/ESourceLanguage";
import TestSourceSpan from "../../../../../cnx/types/__testUtils__/testSourceSpan";
import Program from "../../../../../cnx/PARSE/4-Resolve/Program";
import type IProgram from "../../../../../cnx/types/IProgram";
import testAnalysisContextFor from "./testAnalysisContextFor";
import DefinitionFacts from "../../../../../cnx/TRANSPILE/1-Analyze/DefinitionFacts";
import VariableParts from "../../../../../cnx/TRANSPILE/1-Analyze/helpers/VariableParts";
import CallCount from "../../../../../cnx/utils/__testUtils__/CallCount";
import type IFunctionSymbol from "../../../../../cnx/types/symbols/IFunctionSymbol";
import type IAnalysisContext from "../../../../../cnx/TRANSPILE/1-Analyze/types/IAnalysisContext";
import type IProgramSyntax from "../../../../../cnx/types/syntax/IProgramSyntax";
import FrameworkCalls from "../../../../../cnx/PARSE/2-Parse/FrameworkCalls";
import FrameworkCallScan from "../../../../../cnx/PARSE/2-Parse/FrameworkCallScan";
import CompilationTokens from "../../../../../cnx/PARSE/2-Parse/CompilationTokens";
import type IFrameworkCalls from "../../../../../cnx/PARSE/2-Parse/types/IFrameworkCalls";

/**
 * Parse cnx source code into an AST
 */
function parse(source: string) {
  const charStream = CharStream.fromString(source);
  const lexer = new CnxLexer(charStream);
  const tokenStream = new CommonTokenStream(lexer);
  const parser = new CnxParser(tokenStream);
  return parser.program();
}

let state = new TranspileState();

/** #2004: the analyzer binds through the program 1.4 built from `code` */
function contextFor(
  code: string,
  symbolTable: SymbolTable = TestSymbolTable.of(state),
) {
  return testAnalysisContextFor(code, { cppMode: false, symbolTable }).context;
}

/**
 * ADR-015: what the run knows of the functions of `syntax`, its one file,
 * so that the calls it makes reach only its own functions
 */
function factsAlone(
  context: IAnalysisContext,
  syntax: IProgramSyntax,
  database: string | null = null,
  definitions: readonly IFrameworkDefinition[] = [],
  framework: IFrameworkCalls = FrameworkCalls.NONE,
) {
  return DefinitionFacts.of(
    [{ sourceFile: context.sourceFile, program: syntax }],
    () => context,
    framework,
    { database, definitions },
  );
}

/** ADR-015: `syntax` analyzed as the run's one file, as `factsAlone` takes it */
function analyzeAlone(
  context: IAnalysisContext,
  syntax: IProgramSyntax,
  database: string | null = null,
  definitions: readonly IFrameworkDefinition[] = [],
  framework: IFrameworkCalls = FrameworkCalls.NONE,
) {
  const facts = factsAlone(context, syntax, database, definitions, framework);
  return new InitializationAnalyzer(context, facts).analyze(syntax);
}

/**
 * ADR-015: what `text`, a framework's file the build compiles as
 * core/main.cpp, or as core/main.c when `inC`, calls of the functions
 * `names` names
 */
function frameworkOf(
  text: string,
  names: readonly string[],
  inC = false,
): IFrameworkCalls {
  return frameworkOfFiles(
    { [inC ? "core/main.c" : "core/main.cpp"]: text },
    names,
  );
}

/**
 * The calls each of `files`, by its path, makes of `names`, as one build
 * reads them: a path that ends in `.c` is read as C
 */
function frameworkOfFiles(
  files: Readonly<Record<string, string>>,
  names: readonly string[],
): IFrameworkCalls {
  const readings = Object.entries(files).map(([file, text]) =>
    FrameworkCallScan.of(
      CompilationTokens.of(text, file, file.endsWith(".c")),
      (name) => names.some((named) => name.endsWith(named)),
    ),
  );
  return {
    callers: readings.flatMap((reading) => reading.callers),
    unfollowed: readings.flatMap((reading) => reading.unfollowed),
    defined: readings.flatMap((reading) => reading.defined),
  };
}

describe("InitializationAnalyzer", () => {
  // Reset TranspileState before each test
  beforeEach(() => {
    state = new TranspileState();
    state.sourcePath = "test.cnx";
    TestSymbolTable.install(state);
  });

  // ========================================================================
  // Issue #503: C++ Class Initialization
  // ========================================================================

  describe("C++ class initialization (Issue #503)", () => {
    it("should not flag C++ class variables as uninitialized", () => {
      const code = `
        void main() {
          CppMessage msg;
          u16 pgn <- msg.pgn;
        }
      `;
      const tree = parse(code);

      // Set up TranspileState with C++ class
      TestSymbolTable.of(state).addCppSymbol({
        name: "CppMessage",
        unqualifiedName: "CppMessage",
        kind: "class",
        hasAggregateShape: false,
        sourceLanguage: ESourceLanguage.Cpp,
        sourceFile: "CppMessage.hpp",
        span: TestSourceSpan.at(1),
        visibility: "public",
      });
      // Add the field so the analyzer knows about it
      TestSymbolTable.of(state).addStructField(
        "CppMessage",
        "pgn",
        "u16",
        undefined,
        undefined,
        "test.h",
      );

      // Build external struct fields from symbol table
      state.program = Program.build([], {
        cppMode: false,
        headerStructFields: state.symbolTable.getAllStructFields(),
      });

      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      // Should have NO errors - C++ class is initialized by constructor
      expect(errors).toHaveLength(0);
    });

    it("should still flag cnx structs as uninitialized", () => {
      const code = `
        struct MyStruct {
          u16 value;
        }
        void main() {
          MyStruct s;
          u16 v <- s.value;
        }
      `;
      const tree = parse(code);

      // No C++ symbols in symbol table - MyStruct is a cnx struct
      const symbolTable = new SymbolTable();

      const errors = analyzeAlone(
        contextFor(code, symbolTable),
        ProgramLowering.program(tree, null),
      );

      // SHOULD have an error - cnx struct is NOT initialized
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].code).toBe("E0381");
      expect(errors[0].message).toContain("'s.value'");
    });

    it("should not flag C++ struct variables as uninitialized", () => {
      const code = `
        void main() {
          CppStruct data;
          u32 val <- data.value;
        }
      `;
      const tree = parse(code);

      // Set up TranspileState with C++ struct (not class)
      TestSymbolTable.of(state).addCppSymbol({
        name: "CppStruct",
        unqualifiedName: "CppStruct",
        kind: "struct",
        sourceLanguage: ESourceLanguage.Cpp,
        sourceFile: "types.hpp",
        span: TestSourceSpan.at(1),
        visibility: "public",
      });
      TestSymbolTable.of(state).addStructField(
        "CppStruct",
        "value",
        "u32",
        undefined,
        undefined,
        "test.h",
      );

      // Build external struct fields from symbol table
      state.program = Program.build([], {
        cppMode: false,
        headerStructFields: state.symbolTable.getAllStructFields(),
      });

      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      // Should have NO errors - C++ structs also have default constructors
      expect(errors).toHaveLength(0);
    });

    it("should still flag C struct variables as uninitialized", () => {
      const code = `
        void main() {
          CStruct data;
          u32 val <- data.value;
        }
      `;
      const tree = parse(code);

      // Set up TranspileState with C struct (not C++)
      TestSymbolTable.of(state).addCSymbol({
        name: "CStruct",
        kind: "struct",
        sourceLanguage: ESourceLanguage.C,
        sourceFile: "types.h",
        span: TestSourceSpan.at(1),
        visibility: "public",
        isUnion: false,
      });
      TestSymbolTable.of(state).addStructField(
        "CStruct",
        "value",
        "u32",
        undefined,
        undefined,
        "test.h",
      );

      // Build external struct fields from symbol table (as pipeline does)
      state.program = Program.build([], {
        cppMode: false,
        headerStructFields: state.symbolTable.getAllStructFields(),
      });

      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      // SHOULD have an error - C structs don't have constructors
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].code).toBe("E0381");
    });

    it("should work without symbol table (backward compatibility)", () => {
      const code = `
        struct LocalStruct {
          u16 field;
        }
        void main() {
          LocalStruct s;
          u16 f <- s.field;
        }
      `;
      const tree = parse(code);

      // No symbol table passed - should still work
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      // Should have an error for uninitialized local struct
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].code).toBe("E0381");
    });
  });

  // ========================================================================
  // Basic Initialization Checks
  // ========================================================================

  // ADR-010: a database could have shown what calls an entry point, so its
  // E0381 help says which was missing: a database, or a file it lists that
  // calls the function
  describe("an entry point's help names what the build did not say", () => {
    const code = `
      mut u32 count;
      void tick() {
        count +<- 1;
      }
    `;
    const helpOf = (
      database: string | null,
      definitions: readonly IFrameworkDefinition[] = [],
    ) =>
      analyzeAlone(
        contextFor(code),
        ProgramLowering.program(parse(code), null),
        database,
        definitions,
      ).map((error) => error.helpText);

    it("says no compile database was found, and the line that names one", () => {
      expect(helpOf(null)).toEqual([
        `'tick' starts with only what initializers define: nothing else in the program calls it or hands it over. ${CompileDatabaseHelp.NONE_FOUND}`,
      ]);
    });

    it("names the file the database lists that defines it too, and that file's entry", () => {
      expect(
        helpOf("/proj/compile_commands.json", [
          { name: "other", file: "/proj/src/other.cpp", line: 2 },
          { name: "tick", file: "/proj/src/old.cpp", line: 7 },
        ]),
      ).toEqual([
        "'tick' starts with only what initializers define: nothing else in the program calls it or hands it over, and no file the compile database lists calls it. src/old.cpp, at compile_commands.json:7, defines 'tick' too, so the framework's calls of it are not credited; if it is an old copy of this program's output, remove it or rebuild it",
      ]);
    });

    it("says no file the database lists calls it, and nothing of finding one", () => {
      expect(helpOf("/proj/compile_commands.json")).toEqual([
        "'tick' starts with only what initializers define: nothing else in the program calls it or hands it over, and no file the compile database lists calls it",
      ]);
    });
    it("says it of a read through a call too, before the read's own help", () => {
      const through = `
        mut u32 count;
        void step() {
          count +<- 1;
        }
        void tick() {
          step();
        }
      `;
      const helps = analyzeAlone(
        contextFor(through),
        ProgramLowering.program(parse(through), null),
        "/proj/compile_commands.json",
        [{ name: "tick", file: "/proj/src/old.cpp", line: 7 }],
      ).map((error) => error.helpText);

      expect(helps).toHaveLength(1);
      expect(helps[0]).toMatch(
        /^'tick' starts with only what initializers define: .*src\/old\.cpp, at compile_commands\.json:7, defines 'tick' too, .*remove it or rebuild it\. 'step' reads 'count' at [^:]+:4:\d+; define it before this call/,
      );
    });
  });

  // ADR-015: a framework's call that does not count as the program's says
  // why, where it would have defined what a read finds undefined
  describe("a framework's call that is not credited says why", () => {
    const code = `
      mut u32 count;
      void setup() {
        count <- 0;
      }
      void loop() {
        count +<- 1;
      }
    `;
    const errorsOf = (framework: IFrameworkCalls, cnx = code) =>
      analyzeAlone(
        contextFor(cnx),
        ProgramLowering.program(parse(cnx), null),
        "/proj/compile_commands.json",
        [],
        framework,
      );
    const helpsOf = (framework: IFrameworkCalls, cnx = code) =>
      errorsOf(framework, cnx).map((error) => error.helpText);
    const ofMain = (text: string, inC = false) =>
      helpsOf(frameworkOf(text, ["setup", "loop"], inC));
    /** What the run knows of `code`'s functions, with `framework`'s calls of them */
    const factsOf = (framework: IFrameworkCalls) => {
      const context = contextFor(code);
      const facts = factsAlone(
        context,
        ProgramLowering.program(parse(code), null),
        "/proj/compile_commands.json",
        [],
        framework,
      );
      return { context, facts };
    };
    const notCredited = (why: string) =>
      `'main' in core/main.cpp calls 'setup', which defines 'count', but that call is not credited: ${why}`;

    it("names the file that uses the name in a way cnx does not follow", () => {
      expect(
        ofMain(
          "void hook(void (*)(void)); int main(void) { hook(setup); setup(); for (;;) loop(); }",
        ),
      ).toEqual([
        notCredited(
          "core/main.cpp uses the name 'setup' in a way cnx does not follow",
        ),
      ]);
    });

    it("names the file that declares a function of its own by the name", () => {
      expect(
        ofMain(
          "static void setup(void) {} int main(void) { setup(); for (;;) loop(); }",
          true,
        ),
      ).toEqual([
        "'main' in core/main.c calls 'setup', which defines 'count', but that call is not credited: core/main.c declares a 'setup' of its own, which the call reaches",
      ]);
    });

    it("says the call reaches a parameter or local by the name", () => {
      expect(
        ofMain("int main(void (*setup)(void)) { setup(); for (;;) loop(); }"),
      ).toEqual([
        notCredited(
          "the call reaches a parameter or local named 'setup' in core/main.cpp",
        ),
      ]);
    });

    it("says how many arguments the call passes, and how many the function takes", () => {
      expect(ofMain("int main(void) { setup(1); for (;;) loop(); }")).toEqual([
        notCredited(
          "the call passes 1 argument, and 'setup' takes 0 arguments",
        ),
      ]);
    });

    it("credits none of the file's calls of a name another of its calls passes another number of arguments to", () => {
      expect(
        ofMain(
          "void setup(); void prime(void) { setup(1); } int main(void) { setup(); for (;;) loop(); }",
          true,
        ),
      ).toEqual([
        "'main' in core/main.c calls 'setup', which defines 'count', but that call is not credited: core/main.c uses the name 'setup' in a way cnx does not follow",
      ]);
    });

    it("credits none of the file's calls of a name one of its function bodies uses as a value", () => {
      expect(
        ofMain(
          "void setup(void); void (*hook)(void); void arm(void) { hook = setup; } int main(void) { setup(); for (;;) loop(); }",
          true,
        ),
      ).toEqual([
        "'main' in core/main.c calls 'setup', which defines 'count', but that call is not credited: core/main.c uses the name 'setup' in a way cnx does not follow",
      ]);
    });

    it("takes no call by a longer name that ends with the function's for a call of it", () => {
      // The scan keeps every call whose name ends with one of the program's
      // functions' names, and board_setup() is the framework's own: loop()
      // reads what nothing defined, and no call of setup() is there to explain
      const errors = errorsOf(
        frameworkOf(
          "void board_setup(void); int main(void) { board_setup(); for (;;) loop(); }",
          ["setup", "loop"],
          true,
        ),
      );

      expect(
        errors.map((error) => [error.code, error.message, error.helpText]),
      ).toEqual([
        ["E0381", "use of uninitialized variable 'count'", undefined],
      ]);
    });

    it("credits another file's calls of a name one file's call passes another number of arguments to", () => {
      expect(
        helpsOf(
          frameworkOfFiles(
            {
              "core/prime.c": "void setup(); void prime(void) { setup(1); }",
              "core/main.c":
                "void setup(); int main(void) { setup(); for (;;) loop(); }",
            },
            ["setup", "loop"],
          ),
        ),
      ).toEqual([]);
    });

    it("makes a function an entry point where one file's call of it passes another number of arguments, though another file's call of it is credited", () => {
      expect(
        helpsOf(
          frameworkOfFiles(
            {
              "core/prime.c": "void loop(); void prime(void) { loop(1); }",
              "core/main.c":
                "void setup(void); void loop(void); int main(void) { setup(); for (;;) loop(); }",
            },
            ["setup", "loop"],
          ),
        ),
      ).toEqual([
        "'loop' starts with only what initializers define: core/prime.c uses its name in a way cnx does not follow",
      ]);
    });

    it("says the function is private to its file", () => {
      const scoped = `
        mut u32 count;
        scope Board {
          private void setup() {
            count <- 0;
          }
          public void loop() {
            count +<- 1;
          }
        }
      `;

      expect(
        helpsOf(
          frameworkOf(
            "int main(void) { Board__setup(); for (;;) Board__loop(); }",
            ["setup", "loop"],
          ),
          scoped,
        ),
      ).toEqual([
        notCredited(
          "'setup' is private to its file, so the call reaches another function by its name",
        ),
      ]);
    });

    it("names each call once", () => {
      expect(
        ofMain(
          "void hook(void (*)(void)); int main(void) { hook(setup); setup(); setup(); for (;;) loop(); }",
        ),
      ).toEqual([
        notCredited(
          "core/main.cpp uses the name 'setup' in a way cnx does not follow",
        ),
      ]);
    });

    it("names no call whose function defines nothing the read needs", () => {
      const quiet = `
        mut u32 count;
        void setup() {
        }
        void loop() {
          count +<- 1;
        }
      `;

      expect(
        helpsOf(
          frameworkOf("int main(void) { setup(1); for (;;) loop(); }", [
            "setup",
            "loop",
          ]),
          quiet,
        ),
      ).toEqual([undefined]);
    });

    it("names no call whose function leaves what the read needs undefined on a way out", () => {
      const partly = `
        mut u32 count;
        mut bool ready;
        void setup() {
          ready <- true;
          if (ready = true) {
            count <- 0;
          }
        }
        void loop() {
          count +<- 1;
        }
      `;

      expect(
        helpsOf(
          frameworkOf("int main(void) { setup(1); for (;;) loop(); }", [
            "setup",
            "loop",
          ]),
          partly,
        ),
      ).toEqual([undefined]);
    });

    it("names no call whose function defines only some of what the read needs", () => {
      const halved = `
        struct Halves {
          u32 low;
          u32 high;
        }
        mut Halves halves;
        mut Halves copy;
        void setup() {
          halves.low <- 0;
        }
        void loop() {
          copy <- halves;
        }
      `;

      expect(
        helpsOf(
          frameworkOf("int main(void) { setup(1); for (;;) loop(); }", [
            "setup",
            "loop",
          ]),
          halved,
        ),
      ).toEqual([undefined]);
    });

    it("names no call where the walk has more ways than cnx follows, and each call is checked from the start", () => {
      const whisked = `
        mut u32 count;
        void setup() {
          count <- 0;
        }
        u32 dollop() {
          return 1;
        }
        void whisk(u32 first, u32 second) {
          count +<- first;
        }
      `;
      const nested = `${"whisk(dollop(), ".repeat(13)}dollop()${")".repeat(13)}`;

      expect(
        helpsOf(
          frameworkOf(
            `void hook(void (*)(void)); int main(void) { hook(setup); setup(); ${nested}; }`,
            ["setup", "dollop", "whisk"],
          ),
          whisked,
        ),
      ).toEqual([
        "'whisk' is checked as if nothing ran before it: 'main' in core/main.cpp, which calls it, has more ways through it than cnx follows",
      ]);
    });

    it("walks only the calls it credits, so calls that reach another function add no way through the body", () => {
      // Each call of whisk() passes two arguments, and the program's takes
      // one, so none is credited. Walked, their unordered arguments, nested
      // thirteen deep, would take more ways than cnx follows, and loop()
      // would be checked as if setup() had not run
      const whisked = `${code}
        void whisk(u32 first) {
        }
      `;
      const nested = `${"whisk(whisk(0, 0), ".repeat(13)}whisk(0, 0)${")".repeat(13)}`;

      expect(
        helpsOf(
          frameworkOf(
            `int whisk(int, int); int main(void) { setup(); ${nested}; for (;;) loop(); }`,
            ["setup", "loop", "whisk"],
            true,
          ),
          whisked,
        ),
      ).toEqual([]);
    });

    it("names no call of a name that is none of the program's functions", () => {
      expect(
        ofMain(
          "void hook(void (*)(void)); int main(void) { hook(Vendor_setup); Vendor_setup(); for (;;) loop(); }",
        ),
      ).toEqual([undefined]);
    });

    it("names the first file that uses an entry point's name in a way cnx does not follow", () => {
      expect(
        helpsOf({
          callers: [
            {
              file: "core/main.cpp",
              name: "main",
              body: { kind: "call", callee: "loop", arguments: 1 },
              uncredited: [],
            },
          ],
          unfollowed: [{ name: "loop", file: "core/hook.cpp" }],
          defined: [],
        }),
      ).toEqual([
        "'loop' starts with only what initializers define: core/hook.cpp uses its name in a way cnx does not follow",
      ]);
    });

    it("names the file that uses an entry point's name in a way cnx does not follow, though nothing else starts it", () => {
      expect(
        helpsOf({
          callers: [],
          unfollowed: [{ name: "loop", file: "core/hook.cpp" }],
          defined: [],
        }),
      ).toEqual([
        "'loop' starts with only what initializers define: core/hook.cpp uses its name in a way cnx does not follow",
      ]);
    });

    it.each([
      [
        "the first file that uses its name in a way cnx does not follow",
        "loop",
        "core/hook.cpp",
      ],
      ["null where no file does", "setup", null],
    ])("unfollowedIn gives %s", (_, name, file) => {
      const { context, facts } = factsOf({
        callers: [],
        unfollowed: [
          { name: "loop", file: "core/hook.cpp" },
          { name: "loop", file: "core/tail.cpp" },
        ],
        defined: [],
      });
      const callee = context.program.symbolByCName(name) as IFunctionSymbol;
      expect(facts.unfollowedIn(callee)).toBe(file);
    });

    it("keeps only the framework functions it credits with a call of the program's functions", () => {
      // prime() passes setup() an argument it does not take, so none of the
      // file's calls of setup() is credited, and prime() makes no other
      const { facts } = factsOf(
        frameworkOf(
          "void setup(); void loop(void); void prime(void) { setup(1); } int main(void) { setup(); for (;;) loop(); }",
          ["setup", "loop"],
          true,
        ),
      );

      expect(facts.frameworkCallers().map((caller) => caller.name)).toEqual([
        "main",
      ]);
    });
  });

  describe("basic initialization", () => {
    it("should not flag initialized variables", () => {
      const code = `
        void main() {
          u32 x <- 5;
          u32 y <- x;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      expect(errors).toHaveLength(0);
    });

    it("should flag uninitialized primitive variables", () => {
      const code = `
        void main() {
          u32 x;
          u32 y <- x;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].code).toBe("E0381");
      expect(errors[0].variable).toBe("x");
    });

    it("flags a global read before it is defined: zero storage is not a definition (ADR-015)", () => {
      const code = `
        u32 globalVar;
        void main() {
          u32 x <- globalVar;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      expect(errors.map((error) => error.variable)).toEqual(["globalVar"]);
    });

    it("should not flag function parameters", () => {
      const code = `
        void process(u32 param) {
          u32 x <- param;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      expect(errors).toHaveLength(0);
    });
  });

  // ========================================================================
  // Control Flow: if/else Branch Analysis
  // ========================================================================

  describe("control flow - if/else branches", () => {
    it("should keep initialization when both if and else branches initialize", () => {
      const code = `
        void main() {
          u32 x;
          bool cond <- true;
          if (cond) {
            x <- 5;
          } else {
            x <- 10;
          }
          u32 y <- x;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      // Both branches initialize x, so using x after if-else is safe
      expect(errors).toHaveLength(0);
    });

    it("should flag possibly uninitialized after if-without-else", () => {
      const code = `
        void main() {
          u32 x;
          bool cond <- true;
          if (cond) {
            x <- 5;
          }
          u32 y <- x;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      // Without else, x might not be initialized
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].code).toBe("E0381");
      expect(errors[0].variable).toBe("x");
    });
  });

  // ========================================================================
  // Control Flow: Deterministic For Loops
  // ========================================================================

  describe("control flow - deterministic for loops", () => {
    it("should preserve initialization in deterministic for loop", () => {
      const code = `
        void main() {
          mut u32 sum;
          for (mut u32 i <- 0; i < 4; i <- i + 1) {
            sum <- 42;
          }
          u32 result <- sum;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      // Deterministic for-loop (0 to 4) will definitely run
      // so sum is guaranteed initialized
      expect(errors).toHaveLength(0);
    });

    it("should merge struct field state through deterministic for loop", () => {
      const code = `
        struct Point {
          u32 x;
          u32 y;
        }
        void main() {
          mut Point p;
          p.x <- 1;
          for (mut u32 i <- 0; i < 3; i <- i + 1) {
            p.y <- i;
          }
          u32 a <- p.x;
          u32 b <- p.y;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      // p.x initialized before loop, p.y initialized in deterministic loop
      // mergeInitializationState merges p.x from beforeState
      expect(errors).toHaveLength(0);
    });
  });

  // ========================================================================
  // Write Context Tracking
  // ========================================================================

  describe("write context tracking", () => {
    it("should not flag assignment target as uninitialized use", () => {
      const code = `
        void main() {
          mut u32 x;
          x <- 5;
          u32 y <- x;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      // x is assigned (write context) then read - no error
      expect(errors).toHaveLength(0);
    });
  });

  // #1991: each place the walk of 1.2's syntax reads, in the order it runs
  describe("every position 1.2 records", () => {
    const found = (code: string) =>
      analyzeAlone(
        contextFor(code),
        ProgramLowering.program(parse(code), null),
      ).map((e) => [e.code, e.variable, e.span.line]);

    it("reads a do-while's condition after its body", () => {
      expect(
        found(
          `void main() {\n  mut u32 x;\n  do {\n    x <- 1;\n  } while (x < 3);\n}`,
        ),
      ).toEqual([]);
    });

    it("reads a global that nothing has defined", () => {
      expect(found(`u32 g;\nvoid main() {\n  u32 y <- g;\n}`)).toEqual([
        ["E0381", "g", 3],
      ]);
    });

    it("defines no other part through a bit write", () => {
      expect(
        found(
          `struct P {\n  u8 x;\n  u8 y;\n}\nvoid main() {\n  mut P p;\n  p.x[0] <- true;\n  u8 v <- p.y;\n}`,
        ),
      ).toEqual([["E0381", "p", 8]]);
    });

    it("does not read an array for its .length", () => {
      expect(
        found(`void main() {\n  u8 arr[4];\n  u32 n <- arr.length;\n}`),
      ).toEqual([]);
    });

    it("does not read an array for an element's .length", () => {
      expect(
        found(`void main() {\n  u8 grid[2][3];\n  u32 n <- grid[0].length;\n}`),
      ).toEqual([]);
    });

    it("reads an assignment target's subscript", () => {
      expect(
        found(`void main() {\n  u8 x <- 0;\n  u8 i;\n  x[i] <- true;\n}`),
      ).toEqual([["E0381", "i", 4]]);
    });

    it("reads a for loop's update", () => {
      expect(
        found(
          `void main() {\n  u32 n;\n  for (u32 i <- 0; i < 3; i <- i + n) {\n  }\n}`,
        ),
      ).toEqual([["E0381", "n", 3]]);
    });

    it("reads a for loop's declaring init", () => {
      expect(
        found(
          `void main() {\n  u32 n;\n  for (u32 i <- n; i < 3; i +<- 1) {\n  }\n}`,
        ),
      ).toEqual([["E0381", "n", 3]]);
    });

    it("reads a for loop's assigning init", () => {
      expect(
        found(
          `void main() {\n  u32 n;\n  u32 i <- 0;\n  for (i <- n; i < 3; i +<- 1) {\n  }\n}`,
        ),
      ).toEqual([["E0381", "n", 4]]);
    });

    it("reads a scope member's initializer", () => {
      expect(found(`scope S {\n  u8 count;\n  u8 limit <- count;\n}`)).toEqual([
        ["E0381", "count", 3],
      ]);
    });

    it("reads inside a parenthesized primary with ops", () => {
      expect(
        found(`void main() {\n  u8 x;\n  bool b <- (x + 1)[0];\n}`),
      ).toEqual([["E0381", "x", 3]]);
    });

    it("reads a subscript's index", () => {
      expect(
        found(
          `void main() {\n  u8 arr[4];\n  u8 i;\n  arr <- [1*];\n  u8 v <- arr[i];\n}`,
        ),
      ).toEqual([["E0381", "i", 5]]);
    });

    it("reads an else branch", () => {
      expect(
        found(
          `void main() {\n  u8 x;\n  if (true) {\n  } else {\n    u8 y <- x;\n  }\n}`,
        ),
      ).toEqual([["E0381", "x", 5]]);
    });
  });

  describe("bindings (#2004)", () => {
    it("fails loudly when 1.4 frames no declaration for a function-body local", () => {
      const code = `
        void process() {
          u32 x <- 1;
        }
      `;
      const real = contextFor(code);
      const program: IProgram = Object.create(real.program, {
        lexicalFrameAt: {
          value: (
            sourceFile: string,
            at: { line: number; column: number },
          ) => ({
            ...real.program.lexicalFrameAt(sourceFile, at),
            declarations: [],
          }),
        },
      });
      const context = { ...real, program };
      expect(() =>
        analyzeAlone(context, ProgramLowering.program(parse(code), null)),
      ).toThrow("1.4 frames every declaration in a function body ('x')");
    });
  });

  describe("parameters", () => {
    it("treats a parameter as initialized by its caller", () => {
      const code = `
        void process(u32 param1) {
          u32 x <- param1;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );
      expect(errors).toHaveLength(0);
    });
  });

  // ========================================================================
  // Group A: Struct Field Tracking
  // ========================================================================

  describe("struct field tracking", () => {
    it("should track struct field-by-field initialization", () => {
      const code = `
        struct Point {
          u32 x;
          u32 y;
        }
        void main() {
          mut Point p;
          p.x <- 10;
          p.y <- 20;
          u32 a <- p.x;
          u32 b <- p.y;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      expect(errors).toHaveLength(0);
    });

    it("should flag uninitialized struct field read", () => {
      const code = `
        struct Point {
          u32 x;
          u32 y;
        }
        void main() {
          Point p;
          p.x <- 10;
          u32 a <- p.y;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe("E0381");
      expect(errors[0].message).toBe(
        "use of 'p.y' before 'p' is fully defined: 'p.y' is not written",
      );
    });

    it("should recognize struct parameter fields as initialized", () => {
      const code = `
        struct Config {
          u32 timeout;
          u32 retries;
        }
        void process(Config cfg) {
          u32 t <- cfg.timeout;
          u32 r <- cfg.retries;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      expect(errors).toHaveLength(0);
    });

    it("should mark all fields initialized on whole struct assignment", () => {
      const code = `
        struct Point {
          u32 x;
          u32 y;
        }
        void main() {
          Point a <- {x: 1, y: 2};
          mut Point b;
          b <- a;
          u32 v <- b.x;
          u32 w <- b.y;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      expect(errors).toHaveLength(0);
    });

    it("should detect partially initialized struct (not all fields assigned)", () => {
      const code = `
        struct Vec3 {
          u32 x;
          u32 y;
          u32 z;
        }
        void main() {
          Vec3 v;
          v.x <- 1;
          v.y <- 2;
          u32 val <- v.z;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe("E0381");
      expect(errors[0].message).toBe(
        "use of 'v.z' before 'v' is fully defined: 'v.z' is not written",
      );
    });
  });

  // ========================================================================
  // Group B: Array Element Assignment
  // ========================================================================

  describe("array element assignment", () => {
    it("should track initialization through array element assignment", () => {
      const code = `
        void main() {
          u32 arr[3] <- [0, 0, 0];
          arr[0] <- 10;
        }
      `;
      const { tree, context } = testAnalysisContextFor(code, {
        cppMode: false,
      });
      const errors = analyzeAlone(context, ProgramLowering.program(tree, null));

      expect(errors).toHaveLength(0);
    });
  });

  // ========================================================================
  // Group C: While Loop
  // ========================================================================

  describe("control flow - while loop", () => {
    it("should conservatively treat while loop as possibly not executing", () => {
      const code = `
        void main() {
          u32 x;
          u32 count <- 0;
          while (count < 5) {
            x <- 5;
            count <- count + 1;
          }
          u32 y <- x;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe("E0381");
      expect(errors[0].variable).toBe("x");
    });
  });

  // ========================================================================
  // Group D: For Loop Variants (isDeterministicForLoop)
  // ========================================================================

  describe("control flow - non-deterministic for loops", () => {
    it("should flag non-deterministic for loop with non-zero init", () => {
      const code = `
        void main() {
          u32 sum;
          for (u32 i <- 1; i < 4; i <- i + 1) {
            sum <- 42;
          }
          u32 r <- sum;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe("E0381");
      expect(errors[0].variable).toBe("sum");
    });

    it("should handle deterministic for loop with pre-declared variable (forAssignment)", () => {
      const code = `
        void main() {
          mut u32 sum;
          mut u32 i <- 0;
          for (i <- 0; i < 4; i <- i + 1) {
            sum <- 42;
          }
          u32 r <- sum;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      // forAssignment path: i already initialized, loop is deterministic (0 < 4)
      expect(errors).toHaveLength(0);
    });

    it("should flag non-deterministic for loop with non-< condition", () => {
      const code = `
        void main() {
          u32 sum;
          for (u32 i <- 0; i != 4; i <- i + 1) {
            sum <- 42;
          }
          u32 r <- sum;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe("E0381");
      expect(errors[0].variable).toBe("sum");
    });

    it("should flag non-deterministic for loop with zero bound", () => {
      const code = `
        void main() {
          u32 sum;
          for (u32 i <- 0; i < 0; i <- i + 1) {
            sum <- 42;
          }
          u32 r <- sum;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      // bound is 0, so loop never runs — non-deterministic
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe("E0381");
      expect(errors[0].variable).toBe("sum");
    });

    it("should flag non-deterministic forAssignment with non-zero init", () => {
      const code = `
        void main() {
          u32 sum;
          u32 i <- 0;
          for (i <- 1; i < 4; i <- i + 1) {
            sum <- 42;
          }
          u32 r <- sum;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      // forAssignment with non-zero init is non-deterministic, sum may not be set
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe("E0381");
      expect(errors[0].variable).toBe("sum");
    });
  });

  // ========================================================================
  // Group E: Function Call Arguments
  // ========================================================================

  describe("function call arguments", () => {
    it("should mark variables passed as function arguments as initialized", () => {
      const code = `
        void fill(mut u32 result) {
          result <- 42;
        }
        void main() {
          mut u32 x;
          fill(x);
          u32 y <- x;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      expect(errors).toHaveLength(0);
    });

    it("reads a struct member passed as a call argument", () => {
      const code = `
        struct Point {
          u32 x;
        }
        void consume(u32 val) { }
        void main() {
          Point p;
          consume(p.x);
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      expect(errors.map((error) => error.variable)).toEqual(["p"]);
    });
  });

  // ========================================================================
  // Group F: .length on Non-String Type
  // ========================================================================

  describe(".length on non-string type", () => {
    it("should not flag .length access on array type", () => {
      const code = `
        void main() {
          u32 arr[5] <- [1, 2, 3, 4, 5];
          u32 len <- arr.length;
        }
      `;
      const { tree, context } = testAnalysisContextFor(code, {
        cppMode: false,
      });
      const errors = analyzeAlone(context, ProgramLowering.program(tree, null));

      expect(errors).toHaveLength(0);
    });
  });

  describe("ADR-058 length properties (#1867)", () => {
    it("does not read a never-written field's value for its length", () => {
      const code = `
        struct Pair { u32 a; u8[4] b; }
        void main() {
          Pair p;
          u32 n <- p.a.type_byte_length + p.b.type_element_count + p.b.type_bit_length;
        }
      `;
      const { tree, context } = testAnalysisContextFor(code, {
        cppMode: false,
      });
      const errors = analyzeAlone(context, ProgramLowering.program(tree, null));

      expect(errors).toHaveLength(0);
    });

    it("still reads the field's value without a length property", () => {
      const code = `
        struct Pair { u32 a; u8[4] b; }
        void main() {
          Pair p;
          u32 n <- p.a;
        }
      `;
      const { tree, context } = testAnalysisContextFor(code, {
        cppMode: false,
      });
      const errors = analyzeAlone(context, ProgramLowering.program(tree, null));

      expect(errors.map((e) => e.code)).toEqual(["E0381"]);
    });
  });

  // ========================================================================
  // Group G: String Type Properties
  // ========================================================================

  describe("string type properties", () => {
    it("reads a string through .value_char_count, never through .size", () => {
      const code = `
        void main() {
          string<32> s;
          u32 size <- s.size;
          u32 len <- s.value_char_count;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe("E0381");
      expect(errors[0].variable).toBe("s");
      expect(errors[0].span.line).toBe(5);
    });

    it("should not flag .length on initialized string", () => {
      const code = `
        void main() {
          string<32> s <- "hello";
          u32 len <- s.length;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      expect(errors).toHaveLength(0);
    });
  });

  // ========================================================================
  // Group H: Global Scope with Scopes
  // ========================================================================

  describe("global scope with scopes", () => {
    it("should handle scope member variables as globally initialized", () => {
      const code = `
        scope LED {
          mut u32 brightness;
          public void on() {
            brightness <- 100;
          }
        }
        void main() {
          LED.on();
        }
      `;
      const { tree, context } = testAnalysisContextFor(code, {
        cppMode: false,
      });
      const errors = analyzeAlone(context, ProgramLowering.program(tree, null));

      expect(errors).toHaveLength(0);
    });

    it("should handle scope member variable with user type", () => {
      const code = `
        struct Config {
          u32 timeout;
        }
        scope System {
          mut Config settings;
          public void init() {
            settings.timeout <- 100;
          }
        }
        void main() {
          System.init();
        }
      `;
      const { tree, context } = testAnalysisContextFor(code, {
        cppMode: false,
      });
      const errors = analyzeAlone(context, ProgramLowering.program(tree, null));

      expect(errors).toHaveLength(0);
    });

    it("reads a global struct's field that nothing has defined", () => {
      const code = `
        struct Config {
          u32 timeout;
        }
        Config globalConfig;
        void main() {
          u32 t <- globalConfig.timeout;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      expect(errors.map((error) => error.variable)).toEqual(["globalConfig"]);
    });
  });

  // ========================================================================
  // Group I: Compound Assignment (Issue #1012)
  // ========================================================================

  describe("compound assignment (Issue #1012)", () => {
    it("should flag compound assignment on uninitialized variable", () => {
      const code = `
        void main() {
          u32 sum;
          sum +<- 5;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe("E0381");
      expect(errors[0].variable).toBe("sum");
    });

    it("should not flag compound assignment on initialized variable", () => {
      const code = `
        void main() {
          mut u32 sum <- 0;
          sum +<- 5;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      expect(errors).toHaveLength(0);
    });

    it("should flag compound assignment on uninitialized struct field", () => {
      const code = `
        struct Point {
          u32 x;
          u32 y;
        }
        void main() {
          Point p;
          p.x +<- 10;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe("E0381");
      expect(errors[0].message).toContain("'p.x'");
      expect(errors[0].variable).toBe("p");
    });

    it("should not flag compound assignment on initialized struct field", () => {
      const code = `
        struct Point {
          u32 x;
          u32 y;
        }
        void main() {
          mut Point p <- {x: 10, y: 20};
          p.x +<- 5;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      expect(errors).toHaveLength(0);
    });

    it("should flag all compound operators on uninitialized variable", () => {
      const operators = [
        "+<-",
        "-<-",
        "*<-",
        "/<-",
        "%<-",
        "&<-",
        "|<-",
        "^<-",
        "<<<-",
        ">><-",
      ];

      for (const op of operators) {
        const code = `
          void main() {
            u32 x;
            x ${op} 1;
          }
        `;
        const tree = parse(code);
        const errors = analyzeAlone(
          contextFor(code),
          ProgramLowering.program(tree, null),
        );

        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].code).toBe("E0381");
        expect(errors[0].variable).toBe("x");
      }
    });

    it("should not flag simple assignment on uninitialized variable", () => {
      const code = `
        void main() {
          mut u32 x;
          x <- 5;
          u32 y <- x;
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      // Simple assignment initializes the variable, so no error
      expect(errors).toHaveLength(0);
    });

    it("should flag compound assignment on array element with uninitialized array", () => {
      const code = `
        void main() {
          u32[4] arr;
          arr[0] +<- 5;
        }
      `;
      const { tree, context } = testAnalysisContextFor(code, {
        cppMode: false,
      });
      const errors = analyzeAlone(context, ProgramLowering.program(tree, null));

      // Array is uninitialized, reading arr[0] for compound assignment is an error
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe("E0381");
      expect(errors[0].variable).toBe("arr[0]");
    });

    it("should not flag compound assignment on array element with initialized array", () => {
      const code = `
        void main() {
          mut u32[4] arr <- [1, 2, 3, 4];
          arr[0] +<- 5;
        }
      `;
      const { tree, context } = testAnalysisContextFor(code, {
        cppMode: false,
      });
      const errors = analyzeAlone(context, ProgramLowering.program(tree, null));

      expect(errors).toHaveLength(0);
    });
  });

  // ========================================================================
  // Group J: C++ Non-Struct Symbol
  // ========================================================================

  describe("C++ non-struct symbol", () => {
    it("should not treat C++ enum as auto-initialized", () => {
      const code = `
        void main() {
          CppEnum e;
          u32 val <- e;
        }
      `;
      const tree = parse(code);

      const symbolTable = new SymbolTable();
      symbolTable.addCppSymbol({
        name: "CppEnum",
        unqualifiedName: "CppEnum",
        kind: "enum",
        sourceLanguage: ESourceLanguage.Cpp,
        sourceFile: "types.hpp",
        span: TestSourceSpan.at(1),
        visibility: "public",
      });

      const errors = analyzeAlone(
        contextFor(code, symbolTable),
        ProgramLowering.program(tree, null),
      );

      // C++ enums don't have constructors - should flag as uninitialized
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe("E0381");
      expect(errors[0].variable).toBe("e");
    });
  });

  // ========================================================================
  // Issue #1019: Scope Member Initialization
  // ========================================================================

  describe("scope member initialization (Issue #1019)", () => {
    it("should allow reading scope member with inline initializer", () => {
      const code = `
        scope S {
          u32 value <- 42;
          public u32 get() { return value; }
        }
        void main() {
          u32 v <- S.get();
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      expect(errors).toHaveLength(0);
    });

    it("should allow reading scope member assigned in another function", () => {
      const code = `
        scope S {
          mut u32 value;
          public void init() { value <- 10; }
          public u32 get() { return value; }
        }
        void main() {
          S.init();
          u32 v <- S.get();
        }
      `;
      const { tree, context } = testAnalysisContextFor(code, {
        cppMode: false,
      });
      const errors = analyzeAlone(context, ProgramLowering.program(tree, null));

      // value is assigned in init(), so get() can read it
      expect(errors).toHaveLength(0);
    });

    it("should flag uninitialized scope member read", () => {
      const code = `
        scope S {
          u32 value;
          public u32 get() { return value; }
        }
        void main() {
          u32 v <- S.get();
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      // value is never assigned - should error
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].code).toBe("E0381");
      expect(errors[0].variable).toBe("value");
    });

    it("should detect assignment in do-while body", () => {
      const code = `
        scope S {
          mut u32 count;
          public void init() {
            mut u32 i <- 0;
            do {
              count <- i;
              i <- i + 1;
            } while (i < 1);
          }
          public u32 get() { return count; }
        }
        void main() {
          S.init();
          u32 c <- S.get();
        }
      `;
      const { tree, context } = testAnalysisContextFor(code, {
        cppMode: false,
      });
      const errors = analyzeAlone(context, ProgramLowering.program(tree, null));

      // count is assigned inside do-while in init()
      expect(errors).toHaveLength(0);
    });

    it("flags a scope variable an if with no else may leave undefined", () => {
      const code = `
        scope S {
          mut u32 value;
          public void set(bool flag) {
            if (flag = true) {
              value <- 1;
            }
          }
          public u32 get() { return value; }
        }
        void main() {
          S.set(true);
          u32 v <- S.get();
        }
      `;
      const { tree, context } = testAnalysisContextFor(code, {
        cppMode: false,
      });
      const errors = analyzeAlone(context, ProgramLowering.program(tree, null));

      // ADR-015: a write that may not run does not define it for the call
      expect(errors.map((error) => error.span.line)).toEqual([13]);
    });

    it("should detect assignment in for loop", () => {
      const code = `
        scope S {
          mut u32 total;
          public void calc() {
            for (mut u32 i <- 0; i < 5; i <- i + 1) {
              total <- i;
            }
          }
          public u32 get() { return total; }
        }
        void main() {
          S.calc();
          u32 t <- S.get();
        }
      `;
      const { tree, context } = testAnalysisContextFor(code, {
        cppMode: false,
      });
      const errors = analyzeAlone(context, ProgramLowering.program(tree, null));

      // total is assigned in for loop
      expect(errors).toHaveLength(0);
    });

    it("should detect assignment via this.member", () => {
      const code = `
        scope S {
          mut u32 data;
          public void set() { this.data <- 100; }
          public u32 get() { return data; }
        }
        void main() {
          S.set();
          u32 d <- S.get();
        }
      `;
      const tree = parse(code);
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(tree, null),
      );

      // data is assigned via this.data
      expect(errors).toHaveLength(0);
    });

    it("flags a scope variable a switch with no default may leave undefined", () => {
      const code = `
        scope S {
          mut u32 result;
          public void choose(u32 opt) {
            switch (opt) {
              case 1 { result <- 10; }
              case 2 { result <- 20; }
            }
          }
          public u32 get() { return result; }
        }
        void main() {
          S.choose(1);
          u32 r <- S.get();
        }
      `;
      const { tree, context } = testAnalysisContextFor(code, {
        cppMode: false,
      });
      const errors = analyzeAlone(context, ProgramLowering.program(tree, null));

      // ADR-015: a write that may not run does not define it for the call
      expect(errors.map((error) => error.span.line)).toEqual([14]);
    });

    it("flags a scope variable a loop that may not run leaves undefined", () => {
      const code = `
        scope S {
          mut u32 counter;
          public void loop() {
            mut u32 i <- 0;
            while (i < 3) {
              counter <- i;
              i <- i + 1;
            }
          }
          public u32 get() { return counter; }
        }
        void main() {
          S.loop();
          u32 c <- S.get();
        }
      `;
      const { tree, context } = testAnalysisContextFor(code, {
        cppMode: false,
      });
      const errors = analyzeAlone(context, ProgramLowering.program(tree, null));

      // ADR-015: a write that may not run does not define it for the call
      expect(errors.map((error) => error.span.line)).toEqual([15]);
    });

    it("should detect assignment in switch default case", () => {
      const code = `
        scope S {
          mut u32 result;
          public void choose(u32 opt) {
            switch (opt) {
              case 1 { result <- 10; }
              default { result <- 99; }
            }
          }
          public u32 get() { return result; }
        }
        void main() {
          S.choose(5);
          u32 r <- S.get();
        }
      `;
      const { tree, context } = testAnalysisContextFor(code, {
        cppMode: false,
      });
      const errors = analyzeAlone(context, ProgramLowering.program(tree, null));

      // result is assigned in default case
      expect(errors).toHaveLength(0);
    });
  });
  // ========================================================================
  // #1283 review: ADR-029 defaults, read from the resolved program
  // ========================================================================

  describe("ADR-029 defaults are not initialization (#1283, #1980)", () => {
    const errorsOf = (code: string) => {
      const { syntax, context } = testAnalysisContextFor(code, {
        cppMode: false,
      });
      return analyzeAlone(context, syntax);
    };

    const STAGE = `
      u32 tickDefault() { return 10; }
      scope Pump {
        public struct Stage {
          tickDefault handler;
          u32 count;
        }
        public u32 run() {
          ARRAY
          return 0;
        }
      }
    `;

    it.each([
      ["this.Stage[2] stages;", "this. element type"],
      ["Stage[2] stages;", "bare scope-nested element type"],
      ["Stage stages[2];", "C-style dimension"],
    ])(
      "flags a callback read from an array of a scope-nested struct before assignment (%s, %s)",
      (array) => {
        const code = STAGE.replace(
          "ARRAY",
          `${array}\n          u32 r <- stages[1].handler();`,
        );
        expect(errorsOf(code).map((e) => [e.code, e.variable])).toEqual([
          ["E0381", "stages[1]"],
        ]);
      },
    );

    const HOLDER = `
      u32 tickDefault() { return 10; }
      struct Ticker {
        tickDefault handler;
        u32 count;
      }
      struct Holder {
        Ticker inner;
        u32 total;
      }
      u32 main() {
        Holder h;
        READ
        return 0;
      }
    `;

    it("flags a callback inside a nested struct field before assignment (E0381)", () => {
      const code = HOLDER.replace("READ", "u32 r <- h.inner.handler();");
      expect(errorsOf(code).map((e) => [e.code, e.variable])).toEqual([
        ["E0381", "h"],
      ]);
    });

    it("flags a non-callback field inside a nested struct field (E0381)", () => {
      const errors = errorsOf(
        HOLDER.replace("READ", "u32 c <- h.inner.count;"),
      );
      expect(errors.map((e) => [e.code, e.variable])).toEqual([["E0381", "h"]]);
    });

    it("flags a nested struct read whole before assignment, though its default covers every field (E0381)", () => {
      const code = `
        u32 tickDefault() { return 10; }
        struct Inner { tickDefault handler; }
        struct Outer { Inner inner; u32 total; }
        u32 main() {
          Outer o;
          Inner copy <- o.inner;
          return 0;
        }
      `;
      expect(errorsOf(code).map((e) => [e.code, e.variable])).toEqual([
        ["E0381", "o"],
      ]);
    });
  });

  // ========================================================================
  // ADR-044 (#2602): a bounded place is defined before it is read
  // ========================================================================

  describe("bounded places (ADR-044)", () => {
    /** Each E0381 as the place it names */
    function undefinedReads(code: string): string[] {
      return analyzeAlone(
        contextFor(code),
        ProgramLowering.program(parse(code), null),
      ).map((error) => `${error.code} ${error.variable}`);
    }

    const structs = `
      struct Slot {
        clamp(1, 8) u8 width;
        u8 tag;
      }
      struct Rack {
        Slot first;
        Slot[2] spare;
        u8 count;
      }
    `;

    it("finds a bounded field at any depth, each element apart", () => {
      const code = `${structs}
        u8 read() {
          Rack rack <- { count: 1, first: { tag: 2 }, spare: [{ tag: 3 }, { width: 4, tag: 5 }] };
          u8 a <- rack.count;
          u8 b <- rack.first.tag;
          u8 c <- rack.first.width;
          u8 d <- rack.spare[1].tag;
          u8 e <- rack.spare[1].width;
          u8 f <- rack.spare[0].width;
          return a + b + c + d + e + f;
        }
      `;
      // Each read uses all of `rack`, whose two left-out bounded fields
      // are the parts not written
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(parse(code), null),
      );
      expect(errors.map((error) => error.variable)).toEqual(
        Array(6).fill("rack"),
      );
      expect(new Set(errors.map((error) => error.message))).toEqual(
        new Set(
          [
            "count",
            "first.tag",
            "first.width",
            "spare[1].tag",
            "spare[1].width",
            "spare[0].width",
          ].map(
            (field) =>
              `use of 'rack.${field}' before 'rack' is fully defined: 'rack.first.width' and 'rack.spare[0].width' are not written`,
          ),
        ),
      );
    });

    it("defines an element's field where that element's initializer writes it", () => {
      const code = `${structs}
        u8 read() {
          Slot[2] listed <- [{ width: 1, tag: 1 }, { width: 2, tag: 2 }];
          Slot[2] filled <- [{ width: 3 }*];
          Slot[2] partly <- [{ width: 1 }, { tag: 2 }];
          return listed[0].width + filled[1].width + partly[0].width + partly[1].width;
        }
      `;
      expect(undefinedReads(code)).toEqual(["E0381 partly[1]"]);
    });

    it("reads a place written with this., global. or its scope's name", () => {
      const code = `
        mut wrap(10, 20) u8 circle;
        scope Meter {
          public mut wrap(100, 200) u16 level;
          u16 own() {
            return this.level;
          }
          void set() {
            this.level <- 150;
            level <- this.level;
          }
        }
        u16 outside() {
          return global.circle + Meter.level;
        }
        u16 written() {
          Meter.level <- 120;
          global.circle <- 15;
          return Meter.level + global.circle;
        }
      `;
      expect(undefinedReads(code)).toEqual([
        "E0381 this.level",
        "E0381 global.circle",
        "E0381 Meter.level",
      ]);
    });

    it("reads a whole read-only struct in an initializer", () => {
      const code = `${structs}
        Slot fixed <- { tag: 3 };
        Slot full <- { width: 2, tag: 3 };
        Slot copied <- fixed;
        Slot copiedFull <- full;
        scope Meter {
          Slot inner <- fixed;
        }
      `;
      expect(undefinedReads(code)).toEqual(["E0381 fixed", "E0381 fixed"]);
    });

    it("starts each initializer from the declarations, not a function's writes", () => {
      const code = `
        mut wrap(10, 20) u8 circle;
        void fill() {
          circle <- 15;
        }
        u8 copied <- circle;
      `;
      expect(undefinedReads(code)).toEqual(["E0381 circle"]);
    });

    it("finds a way through no case only in a switch on no enum", () => {
      const code = `
        enum Mode { FAST, SLOW }
        u8 onEnum(Mode m) {
          mut wrap(10, 20) u8 every;
          switch (m) {
            case Mode.FAST {
              every <- 11;
            }
            case Mode.SLOW {
              every <- 12;
            }
          }
          return every;
        }
        u8 onInteger(u8 n) {
          mut wrap(10, 20) u8 some;
          switch (n) {
            case 1 {
              some <- 11;
            }
            case 2 {
              some <- 12;
            }
          }
          return some;
        }
      `;
      expect(undefinedReads(code)).toEqual(["E0381 some"]);
    });

    it("defines one element's field for no other element", () => {
      const code = `${structs}
        u8 read() {
          mut Slot[3] slots <- [{ tag: 1 }*];
          mut Slot[2] whole <- [{ tag: 1 }, { tag: 2 }];
          slots[0].width <- 3;
          slots[1] <- { width: 1, tag: 1 };
          whole <- [{ width: 1, tag: 1 }*];
          return slots[0].width + slots[1].width + slots[2].width + whole[1].width;
        }
      `;
      expect(undefinedReads(code)).toEqual(["E0381 slots[2]"]);
    });

    it("defines the parts under a member written whole, except those its initializer leaves out", () => {
      const code = `${structs}
        u8 write() {
          mut Rack rack <- { count: 1 };
          rack.first <- { tag: 2 };
          u8 a <- rack.first.width;
          rack.first.width <- 3;
          u8 b <- rack.first.width;
          Slot copy <- rack.first;
          return a + b + copy.tag;
        }
      `;
      // `rack.first.width` is defined by its write; the spare widths the
      // initializer leaves out are not, so `rack` is used undefined
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(parse(code), null),
      ).map((error) => error.message);
      expect(errors).toEqual([
        "use of 'rack.first.width' before 'rack' is fully defined: 'rack.first.width', 'rack.spare[0].width' and 'rack.spare[1].width' are not written",
        "use of 'rack.first.width' before 'rack' is fully defined: 'rack.spare[0].width' and 'rack.spare[1].width' are not written",
        "use of 'rack.first' before 'rack' is fully defined: 'rack.spare[0].width' and 'rack.spare[1].width' are not written",
      ]);
    });

    it("defines a constant index's element only, and everything through a whole write", () => {
      const code = `
        u8 fill() {
          mut wrap(10, 20) u8[2] ring;
          ring[0] <- 11;
          u8 a <- ring[0];
          u8 z <- ring[1];
          ring <- [12*];
          u8 b <- ring[1];
          return a + z + b;
        }
      `;
      expect(undefinedReads(code)).toEqual(["E0381 ring[1]"]);
    });

    it("forgets a write a loop body may not run, and keeps one every way through makes", () => {
      const code = `
        mut wrap(10, 20) u8 level;
        u8 loop(u8 n) {
          while (n > 0) {
            level <- 11;
          }
          u8 a <- level;
          return a;
        }
        u8 nested(u8 pick) {
          switch (pick) {
            case 1 {
              if (pick = 1) {
                level <- 11;
              } else {
                level <- 12;
              }
            }
            default {
              level <- 13;
            }
          }
          return level;
        }
      `;
      expect(undefinedReads(code)).toEqual(["E0381 level"]);
    });

    it("checks a mut argument against what its callee reads before it writes", () => {
      const code = `
        void set(mut wrap(10, 20) u8 place) {
          place <- 15;
        }
        void bump(mut wrap(10, 20) u8 place) {
          place +<- 1;
        }
        void raw(mut u8 place) {
          place <- 1;
        }
        void call() {
          mut wrap(10, 20) u8 bounded;
          mut wrap(10, 20) u8 unset;
          mut u8 plain;
          set(bounded);
          bump(unset);
          raw(plain);
          u8 after <- plain + bounded;
          bump(bounded);
        }
      `;
      expect(undefinedReads(code)).toEqual(["E0381 unset"]);
    });

    // Devin review of #2746: each way a bounded part's state reaches a read
    it.each([
      [
        "an element replaced by a struct initializer",
        `u8 run() {
          mut Slot[2] slots <- [{ width: 5, tag: 1 }*];
          slots[0] <- { tag: 3 };
          return slots[0].width;
        }`,
        ["E0381 slots[0]"],
      ],
      [
        "a ternary's arm that leaves the field out",
        `u8 run(bool flag) {
          Slot pick <- (flag = true) ? { tag: 1 } : { width: 5, tag: 2 };
          return pick.width;
        }`,
        ["E0381 pick"],
      ],
      [
        "a replacement in an if with no else",
        `u8 run(bool reset) {
          mut Slot slot <- { width: 5, tag: 1 };
          if (reset = true) {
            slot <- { tag: 3 };
          }
          return slot.width;
        }`,
        ["E0381 slot"],
      ],
      [
        "a replacement in a for loop that may not run",
        `u8 run(u8 count) {
          mut Slot slot <- { width: 5, tag: 1 };
          for (mut u8 i <- 0; i < count; i +<- 1) {
            slot <- { tag: 3 };
          }
          return slot.width;
        }`,
        ["E0381 slot"],
      ],
      [
        "a while loop's condition, read again after its body",
        `u8 run() {
          mut Slot slot <- { width: 5, tag: 1 };
          mut u8 turns <- 0;
          while (slot.width < 6) {
            slot <- { tag: 3 };
            turns +<- 1;
          }
          return turns;
        }`,
        ["E0381 slot"],
      ],
      [
        "a for header's declaration, read at the condition",
        `u8 run() {
          mut u8 total <- 0;
          for (mut clamp(1, 8) u8 k; k < 5; total +<- 1) {
            k <- 2;
          }
          return total;
        }`,
        ["E0381 k"],
      ],
      [
        "a safe_div output in one ternary arm",
        `u8 run(bool flag, u8 n, u8 d) {
          mut clamp(0, 100) u8 q;
          bool failed <- (flag = true) ? safe_div(q, n, d, 0) : false;
          return (failed = true) ? 0 : q;
        }`,
        ["E0381 q"],
      ],
      [
        "a safe_div output after &&",
        `u8 run(bool flag, u8 n, u8 d) {
          mut clamp(0, 100) u8 q;
          bool failed <- (flag = true) && safe_div(q, n, d, 0);
          return (failed = true) ? 0 : q;
        }`,
        ["E0381 q"],
      ],
      [
        "a safe_div output that is also its numerator",
        `u8 run(u8 d) {
          mut clamp(0, 100) u8 q;
          bool failed <- safe_div(q, q, d, 0);
          return (failed = true) ? 0 : q;
        }`,
        ["E0381 q"],
      ],
      [
        "a safe_div output that is also its default",
        `u8 run(u8 n, u8 d) {
          mut clamp(0, 100) u8 q;
          bool failed <- safe_div(q, n, d, q);
          return (failed = true) ? 0 : q;
        }`,
        ["E0381 q"],
      ],
      [
        "a loop condition after a switch one case of which runs on",
        `u8 run(u8 pick) {
          mut Slot slot <- { width: 5, tag: 1 };
          while (slot.width < 6) {
            slot <- { tag: 3 };
            switch (pick) {
              case 1 {
                return 1;
              }
              default {
                pick <- 2;
              }
            }
          }
          return 0;
        }`,
        ["E0381 slot"],
      ],
      // Devin review of #2746: an initializer in a loop that writes every element
      [
        "a loop fill whose initializer leaves the field out",
        `u8 run(u8 pick) {
          mut Slot[2] slots;
          for (mut u32 i <- 0; i < 2; i +<- 1) {
            slots[i] <- { tag: 1 };
          }
          return slots[0].width;
        }`,
        ["E0381 slots[0]"],
      ],
      [
        "a loop fill that leaves the field out in an if with no else",
        `u8 run(u8 pick) {
          mut Slot[2] slots;
          for (mut u32 i <- 0; i < 2; i +<- 1) {
            slots[i] <- { width: 5, tag: 1 };
            if (pick = 1) {
              slots[i] <- { tag: 3 };
            }
          }
          return slots[0].width;
        }`,
        ["E0381 slots[0]"],
      ],
      [
        "a loop fill that leaves the field out in a while",
        `u8 run(u8 pick) {
          mut Slot[2] slots;
          for (mut u32 i <- 0; i < 2; i +<- 1) {
            slots[i] <- { width: 5, tag: 1 };
            mut u8 n <- 0;
            while (n < pick) {
              slots[i] <- { tag: 3 };
              n +<- 1;
            }
          }
          return slots[0].width;
        }`,
        ["E0381 slots[0]"],
      ],
      [
        "a loop fill that writes the field, then leaves it out",
        `u8 run(u8 pick) {
          mut Slot[2] slots;
          for (mut u32 i <- 0; i < 2; i +<- 1) {
            slots[i].width <- 5;
            slots[i] <- { tag: 3 };
          }
          return slots[0].width;
        }`,
        ["E0381 slots[0]"],
      ],
      [
        "loop fill arms that leave the field out last in one",
        `u8 run(u8 pick) {
          mut Slot[2] slots;
          for (mut u32 i <- 0; i < 2; i +<- 1) {
            if (pick = 1) {
              slots[i] <- { tag: 1 };
              slots[i].width <- 3;
            } else {
              slots[i].width <- 4;
              slots[i] <- { tag: 2 };
            }
          }
          return slots[0].width;
        }`,
        ["E0381 slots[0]"],
      ],
    ])("reports %s", (_label, body, expected) => {
      expect(undefinedReads(structs + body)).toEqual(expected);
    });

    it.each([
      [
        "an if arm that returns",
        `u8 run(bool early) {
          mut clamp(1, 20) u8 level;
          if (early = true) {
            return 0;
          } else {
            level <- 12;
          }
          return level;
        }`,
      ],
      [
        "an else arm that returns",
        `u8 run(bool late) {
          mut clamp(1, 20) u8 level;
          if (late = true) {
            level <- 12;
          } else {
            return 0;
          }
          return level;
        }`,
      ],
      [
        "a switch case that returns",
        `u8 run(u8 pick) {
          mut clamp(1, 20) u8 level;
          switch (pick) {
            case 1 {
              return 0;
            }
            default {
              level <- 3;
            }
          }
          return level;
        }`,
      ],
      [
        "a loop body that returns before the update",
        `u8 run(u8 count) {
          mut Slot slot <- { width: 5, tag: 1 };
          for (mut u8 i <- 0; i < count; i +<- 1) {
            slot <- { tag: 3 };
            return 0;
          }
          return slot.width;
        }`,
      ],
      [
        "a safe_div output",
        `u8 run(u8 numerator, u8 divisor) {
          mut clamp(0, 100) u8 quotient;
          bool failed <- safe_div(quotient, numerator, divisor, 0);
          return (failed = true) ? 0 : quotient;
        }`,
      ],
      [
        "a safe_div output in both ternary arms",
        `u8 run(bool flag, u8 n, u8 d) {
          mut clamp(0, 100) u8 q;
          bool failed <- (flag = true) ? safe_div(q, n, d, 0) : safe_div(q, d, n, 0);
          return (failed = true) ? 0 : q;
        }`,
      ],
      [
        "a safe_div output read later in its && chain",
        `u8 run(bool flag, u8 n, u8 d) {
          mut clamp(0, 100) u8 q;
          bool ok <- (flag = true) && safe_div(q, n, d, 0) && (q > 3);
          return (ok = true) ? 1 : 0;
        }`,
      ],
      [
        "a safe_div output before &&",
        `u8 run(bool flag, u8 n, u8 d) {
          mut clamp(0, 100) u8 q;
          bool failed <- safe_div(q, n, d, 0) && (flag = true);
          return (failed = true) ? 0 : q;
        }`,
      ],
      [
        "a loop body that ends in a switch every case of which returns",
        `u8 run(u8 pick) {
          mut Slot slot <- { width: 5, tag: 1 };
          while (slot.width < 6) {
            slot <- { tag: 3 };
            switch (pick) {
              case 1 {
                return 1;
              }
              default {
                return 2;
              }
            }
          }
          return 0;
        }`,
      ],
      [
        "a parenthesized initializer that writes the field",
        `u8 run() {
          Slot slot <- ({ width: 5, tag: 1 });
          return slot.width;
        }`,
      ],
      [
        "a loop fill whose initializer writes every field",
        `u8 run(u8 pick) {
          mut Slot[2] slots;
          for (mut u32 i <- 0; i < 2; i +<- 1) {
            slots[i] <- { width: 5, tag: 1 };
          }
          return slots[0].width;
        }`,
      ],
      [
        "a loop fill that leaves the field out, then writes it",
        `u8 run(u8 pick) {
          mut Slot[2] slots;
          for (mut u32 i <- 0; i < 2; i +<- 1) {
            slots[i] <- { tag: 3 };
            slots[i].width <- 5;
          }
          return slots[0].width;
        }`,
      ],
      [
        "loop fill arms that each write the field after their initializer",
        `u8 run(u8 pick) {
          mut Slot[2] slots;
          for (mut u32 i <- 0; i < 2; i +<- 1) {
            if (pick = 1) {
              slots[i] <- { tag: 1 };
              slots[i].width <- 3;
            } else {
              slots[i] <- { tag: 2 };
              slots[i].width <- 4;
            }
          }
          return slots[0].width;
        }`,
      ],
      [
        "a loop fill whose later initializer writes every field",
        `u8 run(u8 pick) {
          mut Slot[2] slots;
          for (mut u32 i <- 0; i < 2; i +<- 1) {
            slots[i] <- { tag: 3 };
            slots[i] <- { width: 5, tag: 1 };
          }
          return slots[0].width;
        }`,
      ],
      [
        "a loop path that leaves the field out, then returns",
        `u8 run(u8 pick) {
          mut Slot[2] slots;
          for (mut u32 i <- 0; i < 2; i +<- 1) {
            slots[i] <- { width: 5, tag: 1 };
            if (pick = 1) {
              slots[i] <- { tag: 3 };
              return 0;
            }
          }
          return slots[0].width;
        }`,
      ],
      [
        "a loop that leaves a constant element's field out, then writes it",
        `u8 run() {
          mut Slot[2] slots <- [{ width: 5, tag: 1 }*];
          for (mut u32 i <- 0; i < 2; i +<- 1) {
            slots[i] <- { width: 5, tag: 1 };
            slots[0] <- { tag: 2 };
            slots[0].width <- 3;
          }
          return slots[0].width;
        }`,
      ],
    ])("accepts the read after %s", (_label, body) => {
      expect(undefinedReads(structs + body)).toEqual([]);
    });
  });
  // ========================================================================
  // ADR-015: across function calls, and the elements of an array
  // ========================================================================

  describe("across function calls and array elements (ADR-015)", () => {
    /** Each E0381 as its code, the place it names, and its line */
    const reads = (code: string) =>
      analyzeAlone(
        contextFor(code),
        ProgramLowering.program(parse(code), null),
      ).map((error) => [error.code, error.variable, error.span.line]);

    it.each([
      [
        "a call checks what its callee needs, then defines what it defines",
        `mut u32 total;
void reset() {
  total <- 0;
}
u32 next() {
  total +<- 1;
  return total;
}
void run() {
  u32 early <- next();
  reset();
  u32 later <- next();
}`,
        [["E0381", "total", 10]],
      ],
      [
        // ADR-029: a local of its type holds it from where the local is
        // created, after 'ticks' is written
        "a function a local of its type holds starts where the local is created",
        `mut u32 ticks;
void onTimer() {
  ticks +<- 1;
}
void main() {
  ticks <- 0;
  onTimer();
  mut onTimer handler;
  handler <- onTimer;
}`,
        [],
      ],
      [
        // A global of its type holds it before 'main' runs
        "a function a global of its type holds starts with initializers only",
        `mut u32 ticks;
void onTimer() {
  ticks +<- 1;
}
mut onTimer handler;
void main() {
  ticks <- 0;
  onTimer();
  handler <- onTimer;
}`,
        [["E0381", "ticks", 5]],
      ],
      [
        // Nothing else starts it, so it is an entry point
        "a function only it hands over is an entry point",
        `mut u32 ticks;
void onTimer() {
  ticks +<- 1;
  onTimer handler <- onTimer;
}
void main() {
  ticks <- 0;
}`,
        [["E0381", "ticks", 3]],
      ],
      [
        "functions only each other starts are entry points",
        `mut u32 ticks;
void ping() {
  ticks +<- 1;
  pong();
}
void pong() {
  ping();
}
void main() {
  ticks <- 0;
}`,
        // 7 reaches the same read as 3: 2.1 reports it once, run-wide
        // (`ReadCauses`), not here
        [
          ["E0381", "ticks", 3],
          ["E0381", "ticks", 7],
        ],
      ],
      [
        // ADR-015: `main` is an entry point by its name, though called
        "main is an entry point, though another function calls it",
        `mut u32 ticks;
void boot() {
  ticks <- 0;
  main();
}
void main() {
  ticks +<- 1;
}`,
        [["E0381", "ticks", 7]],
      ],
      [
        "control: the same pair, started from main",
        `mut u32 ticks;
void ping() {
  ticks +<- 1;
  pong();
}
void pong() {
  ping();
}
void main() {
  ticks <- 0;
  pong();
}`,
        [],
      ],
      [
        "a recursive function defines what every path through it defines",
        `mut u32 depth;
void count(u32 n) {
  depth <- n;
  if (n > 0) {
    count(n - 1);
  }
}
void main() {
  count(3);
  u32 d <- depth;
}`,
        [],
      ],
      [
        "control: a recursive function that defines on one path only",
        `mut u32 depth;
void count(u32 n) {
  if (n > 0) {
    depth <- n;
    count(n - 1);
  }
}
void main() {
  count(3);
  u32 d <- depth;
}`,
        [["E0381", "depth", 10]],
      ],
      [
        "a string field's length read reads the field",
        `struct Named {
  string<8> name;
}
void main() {
  mut Named n;
  u32 count <- n.name.value_char_count;
}`,
        [["E0381", "n", 6]],
      ],
      [
        "a character write to a string field defines nothing; a whole write does",
        `struct Named {
  string<8> name;
  u8 tag;
}
void main() {
  mut Named n;
  n.tag <- 1;
  n.name[0] <- 'a';
  u8 first <- n.name[0];
  n.name <- "ab";
  u8 again <- n.name[0];
}`,
        [["E0381", "n", 9]],
      ],
      [
        "a parenthesized argument names its place, and its subscript is read",
        `struct Cell {
  u32 x;
}
void fill(mut u32 v) {
  v <- 1;
}
void main() {
  mut Cell[2] cells;
  mut u32 i;
  fill((cells[i]).x);
  fill((cells[0]).x);
  u32 first <- (cells[0]).x;
  u32 second <- (cells[1]).x;
}`,
        [
          ["E0381", "i", 10],
          ["E0381", "cells[1]", 13],
        ],
      ],
      [
        // #1609 (ADR-046): the parameter is the pointer by value, so the
        // function rebinds its own copy and defines nothing of its caller's
        "a C string passed to a `mut cstring` parameter is read",
        `cstring spare <- "spare";
void relabel(mut cstring label) {
  label <- spare;
}
void main() {
  mut cstring text;
  relabel(text);
  mut cstring[2] rows;
  relabel(rows[1]);
}`,
        [
          ["E0381", "text", 7],
          ["E0381", "rows[1]", 9],
        ],
      ],
      [
        "control: one with a value, and an array of them its callee fills",
        `cstring spare <- "spare";
void relabel(mut cstring label) {
  label <- spare;
}
void fill(mut cstring[2] labels) {
  labels[0] <- spare;
  labels[1] <- spare;
}
void main() {
  mut cstring text <- "text";
  relabel(text);
  mut cstring[2] rows;
  fill(rows);
  relabel(rows[1]);
}`,
        [],
      ],
    ])("%s", (_case, code, expected) => {
      expect(reads(code)).toEqual(expected);
    });

    it("a string field is one part, not one per character", () => {
      const context = contextFor(`struct Named {
  string<8> name;
  string<4>[3] names;
  u8 tag;
}
void main() {
}`);
      expect(
        VariableParts.of({ kind: "struct", name: "Named" }, "fields", context)
          .parts,
      ).toEqual(["name", "names.[0]", "names.[1]", "names.[2]", "tag"]);
    });

    it("a call checks each part a callee needs once, however many reads need it", () => {
      const code = `mut u32 total;
u32 twice() {
  u32 a <- total;
  u32 b <- total;
  return a + b;
}
void main() {
  u32 c <- twice();
}`;
      const context = contextFor(code);
      const facts = factsAlone(
        context,
        ProgramLowering.program(parse(code), null),
      );
      const twice = context.program.symbolByCName("twice") as IFunctionSymbol;
      const definitions = facts.of(twice);
      expect(definitions?.needs.map((need) => need.at.line)).toEqual([3, 4]);
      expect(definitions?.callNeeds.map((need) => need.at.line)).toEqual([3]);
    });

    const loop = (bound: string, body: string) => `u8 SIZE <- 4;
u32 main() {
  mut u32[SIZE] buf;
  for (mut u8 k <- 0; k < ${bound}; k +<- 1) {
    ${body}
  }
  return buf[2];
}`;

    it.each([
      [
        "a constant equal to the element count",
        loop("SIZE", "buf[k] <- 1;"),
        [],
      ],
      ["the element count", loop("buf.type_element_count", "buf[k] <- 1;"), []],
      [
        "a bound short of the element count",
        loop("3", "buf[k] <- 1;"),
        [["E0381", "buf[2]", 7]],
      ],
      [
        "a body that writes on one path",
        loop("SIZE", "if (k > 0) { buf[k] <- 1; }"),
        [["E0381", "buf[2]", 7]],
      ],
      [
        "a body that writes the counter",
        loop("SIZE", "buf[k] <- 1; k +<- 1;"),
        [["E0381", "buf[2]", 7]],
      ],
    ])(
      "defines every element through a loop to %s, or not",
      (_case, code, expected) => {
        expect(reads(code)).toEqual(expected);
      },
    );

    // Devin review of #2746: one counter in two subscripts writes a diagonal
    const grid = (body: string, read: string) => `u8 SIZE <- 2;
u32 main() {
  mut u32[SIZE][SIZE] grid;
  for (mut u8 i <- 0; i < SIZE; i +<- 1) {
    ${body}
  }
  return grid${read};
}`;

    it.each([
      [
        "a diagonal, which one counter in both subscripts writes",
        grid("grid[i][i] <- 1;", "[0][1]"),
        [["E0381", "grid[0][1]", 7]],
      ],
      [
        "every element, which a counter in each subscript writes",
        grid(
          "for (mut u8 j <- 0; j < SIZE; j +<- 1) { grid[i][j] <- 1; }",
          "[0][1]",
        ),
        [],
      ],
      ["one column, the element read", grid("grid[i][0] <- 1;", "[1][0]"), []],
      [
        "one column, another element read",
        grid("grid[i][0] <- 1;", "[1][1]"),
        [["E0381", "grid[1][1]", 7]],
      ],
    ])("a loop that writes %s", (_case, code, expected) => {
      expect(reads(code)).toEqual(expected);
    });
  });

  // #2746: E0381 names the value a read uses -- an element a constant index
  // names, or else the array or struct the read reaches into -- and each part
  // of it not yet written (ADR-015: a struct is used once all of it is)
  // ADR-015: a C union's members share one storage, so it is one part
  describe("a C union", () => {
    it("is written by a write of any member, and read by a read of any", () => {
      const table = new SymbolTable();
      table.addCSymbols(
        CResolver.resolve(
          HeaderParser.parseC(
            "typedef union { int i; float f; } Value; typedef struct { Value v; int n; } Box;",
          ).syntax!,
          "api.h",
          table,
        ).symbols,
      );
      const code = `u32 run() {
  mut Value v;
  v.i <- 1;
  f32 value <- v.f;
  mut Box b;
  b.v.f <- 2.0;
  i32 early <- b.n;
  return 0;
}`;
      expect(
        analyzeAlone(
          contextFor(code, table),
          ProgramLowering.program(parse(code), null),
        ).map((error) => error.message),
      ).toEqual([
        "use of 'b.n' before 'b' is fully defined: 'b.n' is not written",
      ]);
    });
  });

  // #1498 review: a whole array a C function is passed is the address of its
  // first element, which the callee writes through, and a pointer to a C
  // function type is a typedef of a pointer to it, whose address is passed
  describe("a C function's out-parameter of function pointers", () => {
    it("is defined by the call, an array's elements as a variable", () => {
      const table = new SymbolTable();
      table.addCSymbols(
        CResolver.resolve(
          HeaderParser.parseC(
            "typedef unsigned char Handler(int); typedef unsigned char (*HandlerPointer)(int); void fill_slots(Handler *slots[2]); void take_slot(Handler **slot);",
          ).syntax!,
          "api.h",
          table,
        ).symbols,
      );
      const code = `u32 run() {
  mut HandlerPointer[2] slots;
  fill_slots(slots);
  mut HandlerPointer handler;
  take_slot(handler);
  mut HandlerPointer[2] unwritten;
  if (slots[0] != C_NULL && handler != C_NULL) {
    return 1;
  }
  if (unwritten[1] != C_NULL) {
    return 2;
  }
  return 0;
}`;
      expect(
        analyzeAlone(
          contextFor(code, table),
          ProgramLowering.program(parse(code), null),
        ).map((error) => [error.variable, error.span.line]),
      ).toEqual([["unwritten[1]", 10]]);
    });
  });

  // ADR-015: a call through a callback value is a call of each function the
  // value may hold -- each the run names as a value with its signature
  describe("a call through a callback value", () => {
    const reads = (code: string) =>
      analyzeAlone(
        contextFor(code),
        ProgramLowering.program(parse(code), null),
      ).map((error) => [error.variable, error.span.line]);
    const SLOT = `mut u8 ticks;
void onTick() {
  ticks <- 1;
}
void idle() {
}
struct Slot { onTick handler; u8 tag; }`;

    it.each([
      [
        "defines what the function it holds defines",
        `${SLOT}
u32 main() {
  mut Slot slot;
  slot.handler <- onTick;
  slot.tag <- 3;
  slot.handler();
  return ticks;
}`,
        [],
      ],
      [
        "defines only what every function it may hold defines",
        `${SLOT}
u32 main() {
  mut Slot slot;
  slot.handler <- onTick;
  slot.tag <- 3;
  slot.handler <- idle;
  slot.handler();
  return ticks;
}`,
        [["ticks", 14]],
      ],
      [
        "defines nothing where the run names no function as a value",
        `mut u8 ticks;
void onTick() {
  ticks <- 1;
}
struct Slot { onTick handler; u8 tag; }
u32 run(Slot slot) {
  slot.handler();
  return ticks;
}`,
        [["ticks", 8]],
      ],
      [
        "hands a mut argument to the function it holds",
        `void fill(mut u8 out) {
  out <- 4;
}
struct Filler { fill run; }
u32 main() {
  Filler f <- { run: fill };
  mut u8 v;
  f.run(v);
  return v;
}`,
        [],
      ],
      [
        "checks what any function it may hold needs",
        `mut u8 seen;
void count() {
  seen +<- 1;
}
void other() {
}
struct Hook { count run; }
u32 main() {
  Hook h <- { run: other };
  Hook g <- { run: count };
  h.run();
  return 0;
}`,
        // 10: naming 'count' as a value hands it over where 'seen' is
        // unwritten; 11, where 'h.run' may hold 'count', reaches the same
        // read, which 2.1 reports once, run-wide (`ReadCauses`)
        [
          ["seen", 10],
          ["seen", 11],
        ],
      ],
    ])("%s", (_case, code, expected) => {
      expect(reads(code)).toEqual(expected);
    });

    it("gives each report the read it leads to and how its site reaches it", () => {
      const code = `mut u8 seen;
void count() {
  seen +<- 1;
}
void other() {
}
struct Hook { count run; }
u32 main() {
  Hook h <- { run: other };
  Hook g <- { run: count };
  h.run();
  return 0;
}`;
      const errors = analyzeAlone(
        contextFor(code),
        ProgramLowering.program(parse(code), null),
      );
      expect(errors.map((error) => error.cause)).toEqual([
        {
          read: expect.stringMatching(/\|3:2\|seen$/),
          use: "the handover of 'count'",
          adr: "015",
        },
        {
          read: expect.stringMatching(/\|3:2\|seen$/),
          use: "the call to 'h.run'",
          adr: "015",
        },
      ]);
    });
  });

  describe("the part E0381 names", () => {
    const messages = (body: string) => {
      const code = `struct Pair { u32 a; u32 b; }
u32 main(u32 i) {
${body}
}`;
      return analyzeAlone(
        contextFor(code),
        ProgramLowering.program(parse(code), null),
      ).map((error) => [error.variable, error.message]);
    };

    it.each([
      [
        "an element read at a constant index",
        "  mut u8[4] a;\n  a[0] <- 1;\n  return a[1];",
        [["a[1]", "use of uninitialized variable 'a[1]'"]],
      ],
      [
        "an element read at a run-time index",
        "  mut u8[4] a;\n  a[0] <- 1;\n  return a[i];",
        [
          [
            "a",
            "use of 'a[i]' before 'a' is fully defined: 'a[1]', 'a[2]' and 'a[3]' are not written",
          ],
        ],
      ],
      [
        "a field of an element",
        "  mut Pair[2] ps;\n  ps[0].a <- 1;\n  return ps[0].b;",
        [
          [
            "ps[0]",
            "use of 'ps[0].b' before 'ps[0]' is fully defined: 'ps[0].b' is not written",
          ],
        ],
      ],
      [
        "a struct read whole, one field not defined",
        "  mut Pair p;\n  p.a <- 1;\n  Pair q <- p;\n  return q.a;",
        [["p", "use of 'p' before it is fully defined: 'p.b' is not written"]],
      ],
      [
        "a variable nothing defines",
        "  mut u32 x;\n  return x;",
        [["x", "use of uninitialized variable 'x'"]],
      ],
      [
        "a field written, read before the struct is",
        "  mut Pair p;\n  p.a <- 1;\n  return p.a;",
        [
          [
            "p",
            "use of 'p.a' before 'p' is fully defined: 'p.b' is not written",
          ],
        ],
      ],
      [
        "a field read once every field is written",
        "  mut Pair p;\n  p.a <- 1;\n  p.b <- 2;\n  return p.a;",
        [],
      ],
      [
        "a field of a struct nothing has written",
        "  mut Pair p;\n  return p.a;",
        [
          [
            "p",
            "use of 'p.a' before 'p' is defined: 'p.a' and 'p.b' are not written",
          ],
        ],
      ],
    ])("%s", (_case, body, expected) => {
      expect(messages(body)).toEqual(expected);
    });

    it("reports a global read at a run-time index once, naming the array", () => {
      const code = `mut u8[4] buffer;
u32 main(u32 i) {
  return buffer[i];
}`;
      expect(
        analyzeAlone(
          contextFor(code),
          ProgramLowering.program(parse(code), null),
        ).map((error) => [error.variable, error.message]),
      ).toEqual([["buffer", "use of 'buffer[i]' before 'buffer' is defined"]]);
    });
  });

  // Devin review of #2746: an array has a part per element, and each match
  // of a write or read against them is looked up, not compared pairwise
  describe("a large array", () => {
    const COMPARATORS = ["covers", "overlaps", "relativeTo"] as const;

    /**
     * What goes through a list: a method, or the iterator that a `for...of`, a
     * spread or a `new Set` asks for. A loop over its indexes calls neither,
     * so none of these counts sees one
     */
    const SCANS = [
      Symbol.iterator,
      "concat",
      "entries",
      "every",
      "filter",
      "find",
      "findIndex",
      "flatMap",
      "forEach",
      "includes",
      "indexOf",
      "join",
      "lastIndexOf",
      "map",
      "reduce",
      "slice",
      "some",
      "sort",
    ] as const;

    /**
     * How many calls the analysis of `code`, which finds no error, makes of
     * the functions `names` names on `owner`, as `CallCount` counts them
     */
    function callsFor<Owner extends object>(
      code: string,
      owner: Owner,
      names: readonly (keyof Owner)[],
      counts?: (on: Owner) => boolean,
    ): number {
      const context = contextFor(code);
      const syntax = ProgramLowering.program(parse(code), null);
      const { result, calls } = CallCount.during(
        () => analyzeAlone(context, syntax),
        owner,
        names,
        counts,
      );
      expect(result).toEqual([]);
      // A count that saw no call would keep within any bound
      expect(calls).toBeGreaterThan(0);
      return calls;
    }

    it("compares each part of a 2048-element array a bounded number of times", () => {
      const code = `u32 main() {
  mut u8[2048] buffer;
  for (mut u32 i <- 0; i < 2048; i +<- 1) {
    buffer[i] <- 0;
  }
  u64 big <- 9;
  buffer[0, 2040] <- big;
  u32 slice <- buffer[0, 2040];
  mut clamp(1, 9) u8[2048] levels <- [1*];
  levels[0, 2040] <- [2, 3];
  return slice + buffer[7] + levels[5];
}`;
      // Pairwise, the fill alone is 2048 x 2048 comparisons
      expect(callsFor(code, VariableParts, COMPARATORS)).toBeLessThan(
        20 * 2048,
      );
    });

    /**
     * How often the analysis of `code` goes through a list of the parts of an
     * array of `elements`: a list of at least half as many, for a write that
     * splits parts off one by one makes the list longer as it goes
     */
    const scansOfLists = (code: string, elements: number) =>
      callsFor(
        code,
        Array.prototype,
        SCANS,
        (list) => list.length >= elements / 2,
      );

    /**
     * How often the analysis of `code` goes through the parts of an array for
     * those a write covers. A call's exits are joined too, so its row counts
     * only these: a scan the join makes is for the rows of a slice to find
     */
    const scansForWrites = (code: string) =>
      callsFor(code, VariableParts, ["covered"]);

    it.each([
      [
        "writes a slice of an array and joins two paths through it",
        scansOfLists,
        (elements: number) => `u8 main(u8 pick) {
  mut u8[${elements}] buffer;
  buffer[0, ${elements}] <- 0;
  if (pick = 1) {
    buffer[0] <- 1;
  } else {
    buffer[1] <- 2;
  }
  return buffer[7];
}`,
      ],
      [
        "writes a slice of an array whose length it does not know",
        scansOfLists,
        (elements: number) => `void fill(mut u8[] buffer) {
  buffer[0, ${elements}] <- 0;
}`,
      ],
      [
        "applies a call that defines each element of an array",
        scansForWrites,
        (elements: number) => `mut u8[${elements}] buffer;
void fill() {
  buffer[0, ${elements}] <- 0;
}
u8 main() {
  fill();
  return buffer[7];
}`,
      ],
    ])(
      "%s with no more scans of its parts for twice the elements",
      (_what, scansIn, code) => {
        // Each of these once made a scan or more for each element
        expect(scansIn(code(256), 256)).toBeLessThanOrEqual(
          scansIn(code(128), 128),
        );
      },
    );
  });
});
