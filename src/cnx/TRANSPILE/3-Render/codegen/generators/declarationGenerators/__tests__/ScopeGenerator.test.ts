/**
 * Unit tests for ScopeGenerator - ADR-016 Scope Declaration Generation
 *
 * #1445 box 3: this file was ~540 lines of hand-built fake parse nodes --
 * `createMockVisibility`, `createMockArrayType`, `createMockScopeMember` and a
 * dozen more -- before 43 tests, with 12 casts to make TypeScript accept them.
 * The generator takes a plan now, so the builders are plan literals.
 *
 * The split is deliberate: what is asserted HERE is what the generator decides
 * from a rendered type string -- the callback typedef substitution, the opaque
 * pointer, which prefixes go in which order, the order it calls the
 * orchestrator in. What the PLANNER decides from a declaration -- whether a
 * private const scalar is skipped, whether the header already defines a type,
 * which of four kinds a member is -- is asserted in
 * `CodeGenerator.coverage.test.ts`, against real source, because that is the
 * input those decisions are actually made from.
 */

import TestSymbolTable from "../../../../../__tests__/TestSymbolTable";
import { describe, it, expect, vi, beforeEach } from "vitest";
import generateScope from "../ScopeGenerator";
import IGeneratorInput from "../../IGeneratorInput";
import IGeneratorOutput from "../../IGeneratorOutput";
import IGeneratorState from "../../IGeneratorState";
import IOrchestrator from "../../IOrchestrator";
import IPlannedScope from "../../../types/IPlannedScope";
import IScopeBlockLines from "../../../types/IScopeBlockLines";
import ScopeText from "../../../helpers/ScopeText";
import TPlannedScopeMember from "../../../types/TPlannedScopeMember";
import TPlannedScopeVariable from "../../../types/TPlannedScopeVariable";
import TestGeneratorState from "../../__tests__/testGeneratorState";
import AdrProvenance from "../../../../../../instrumentation/AdrProvenance";
import TranspileState from "../../../../../TranspileState";
import createMockSymbols from "../../../../../../types/__testUtils__/codeGenSymbolsHelpers";

/**
 * A stub that answers only what it was given and throws for anything else, so
 * "the generator touches exactly these" is an assertion rather than a comment.
 */
function strictStub<T extends object>(provided: Record<string, unknown>): T {
  return new Proxy(provided, {
    get(target, prop) {
      if (typeof prop === "symbol" || prop === "then") {
        return undefined;
      }
      if (prop in target) {
        return target[prop as string];
      }
      throw new Error(`ScopeGenerator must not read .${String(prop)}`);
    },
  }) as T;
}

const STATE: IGeneratorState = TestGeneratorState.create({});

function createMockInput(withSymbols = false): IGeneratorInput {
  return strictStub<IGeneratorInput>({
    symbols: withSymbols
      ? createMockSymbols({
          enumMembers: new Map([["Driver__EState", new Map([["IDLE", 0]])]]),
          memberCNames: new Map([
            ["Driver__EState", new Map([["IDLE", "Driver__EState__IDLE"]])],
          ]),
          structFields: new Map([
            ["Driver__Config", new Map([["timeout", "u32"]])],
          ]),
        })
      : null,
  });
}

function createMockOrchestrator(options?: {
  queued?: string;
  forwarders?: string;
}): IOrchestrator {
  return strictStub<IOrchestrator>({
    state,
    flushPendingTempDeclarations: vi.fn(() => options?.queued ?? ""),
    forwarderDeclarations: vi.fn(() => options?.forwarders ?? ""),
    setCurrentScope: vi.fn(),
    enterFunctionContext: vi.fn(),
    movedParameterComments: vi.fn(() => ""),
    exitFunctionContext: vi.fn(),
    recordCallbackTypedef: vi.fn(),
    applyEffects: vi.fn(),
  });
}

function regular(
  overrides: Partial<Extract<TPlannedScopeVariable, { kind: "regular" }>> = {},
): TPlannedScopeVariable {
  return {
    kind: "regular",
    fullName: "Driver__counter",
    isPrivate: false,
    isConst: false,
    isArray: false,
    isPointer: false,
    declarationLine: 3,
    declaredAt: undefined,
    volatile: "",
    renderType: () => "uint32_t",
    renderArrayTypeDimensions: () => "",
    renderCStyleDimensions: null,
    renderStringCapacityDimension: () => "",
    renderInitializer: () => " = 0",
    note: "",
    ...overrides,
  };
}

function member(
  overrides: Partial<TPlannedScopeMember> = {},
): TPlannedScopeMember {
  return {
    kind: "variable",
    adrLine: 3,
    rank: 0,
    variable: regular(),
    ...overrides,
  } as TPlannedScopeMember;
}

function scope(overrides: Partial<IPlannedScope> = {}): IPlannedScope {
  return {
    name: "Driver",
    declaringScopePath: "Driver",
    typeDefinitions: [],
    members: [],
    ...overrides,
  };
}

/** The lines a scope block rendered, by what they are */
function blockOf(result: IGeneratorOutput): IScopeBlockLines {
  const block = result.scopeBlock;
  if (block === undefined) {
    throw new Error("a scope renders a block");
  }
  return block;
}

/** The block's C when it is the only block of its scope in the file */
function writtenOf(result: IGeneratorOutput): string {
  return ScopeText.whole("Driver", [blockOf(result)]).code;
}

/** The declaration lines of a scope's rendered output, blank lines dropped. */
function declarationsOf(result: IGeneratorOutput): string[] {
  return writtenOf(result)
    .split("\n")
    .filter((line) => line.trim() !== "");
}

let state = new TranspileState();

describe("ScopeGenerator", () => {
  beforeEach(() => {
    state = new TranspileState();
  });

  beforeEach(() => {
    AdrProvenance.reset();
    // `record` silently ignores a call with no current file, so the provenance
    // assertions below would pass on an empty list without this.
    AdrProvenance.beginFile("test.cnx");
  });

  describe("basic scope structure", () => {
    it("returns the block as lines and no text of its own, and enters then clears the scope", () => {
      const orchestrator = createMockOrchestrator();

      const result = generateScope(
        scope(),
        createMockInput(),
        STATE,
        orchestrator,
      );

      expect(result.code).toBe("");
      expect(blockOf(result)).toEqual({
        comments: [],
        typedefs: [],
        types: [],
        prototypes: [],
        variables: [],
        privateFunctions: [],
        publicFunctions: [],
      });
      expect(orchestrator.setCurrentScope).toHaveBeenNthCalledWith(1, "Driver");
      expect(orchestrator.setCurrentScope).toHaveBeenNthCalledWith(2, null);
      expect(result.effects).toEqual([]);
    });

    it("emits no type-definition section when the plan names none", () => {
      const result = generateScope(
        scope({ typeDefinitions: [] }),
        createMockInput(true),
        STATE,
        createMockOrchestrator(),
      );

      expect(declarationsOf(result)).toEqual(["/* Scope: Driver */"]);
    });

    it("emits no type definitions when the file has no symbol info", () => {
      const result = generateScope(
        scope({
          typeDefinitions: [
            { kind: "enum", cName: "Driver__EState", rank: 0, loadHelpers: [] },
          ],
        }),
        createMockInput(false),
        STATE,
        createMockOrchestrator(),
      );

      expect(declarationsOf(result)).toEqual(["/* Scope: Driver */"]);
    });
  });

  // #1241: ADR-016 fires once per MEMBER. Every member records, including the
  // ones nothing is emitted for -- dropping those would silently un-occupy a
  // cell in the generated scope-context matrix, which no test compares against
  // a previous run.
  describe("ADR-016 provenance", () => {
    it("records one site per member, at the member's own line", () => {
      generateScope(
        scope({
          members: [
            member({ adrLine: 3 }),
            member({ kind: "other", adrLine: 7 } as TPlannedScopeMember),
            member({
              kind: "variable",
              adrLine: 11,
              variable: { kind: "skipped" },
            } as TPlannedScopeMember),
          ],
        }),
        createMockInput(),
        STATE,
        createMockOrchestrator(),
      );

      const lines = AdrProvenance.collect()
        .filter((site) => site.adr === "016")
        .map((site) => site.line);
      expect(lines).toEqual([3, 7, 11]);
    });
  });

  describe("variable declarations", () => {
    it("emits a public variable with no static prefix", () => {
      const result = generateScope(
        scope({ members: [member()] }),
        createMockInput(),
        STATE,
        createMockOrchestrator(),
      );

      expect(declarationsOf(result)).toContain("uint32_t Driver__counter = 0;");
    });

    it("emits a private variable as static", () => {
      const result = generateScope(
        scope({
          members: [member({ variable: regular({ isPrivate: true }) })],
        }),
        createMockInput(),
        STATE,
        createMockOrchestrator(),
      );

      expect(declarationsOf(result)).toContain(
        "static uint32_t Driver__counter = 0;",
      );
    });

    it("carries volatile before the type (Issue #998)", () => {
      const result = generateScope(
        scope({
          members: [member({ variable: regular({ volatile: "volatile " }) })],
        }),
        createMockInput(),
        STATE,
        createMockOrchestrator(),
      );

      expect(declarationsOf(result)).toContain(
        "volatile uint32_t Driver__counter = 0;",
      );
    });

    it("orders the prefixes static, volatile, const", () => {
      const result = generateScope(
        scope({
          members: [
            member({
              variable: regular({
                isPrivate: true,
                isConst: true,
                volatile: "volatile ",
              }),
            }),
          ],
        }),
        createMockInput(),
        STATE,
        createMockOrchestrator(),
      );

      expect(declarationsOf(result)).toContain(
        "static volatile const uint32_t Driver__counter = 0;",
      );
    });

    it("emits nothing at all for a skipped variable (Issue #282)", () => {
      const result = generateScope(
        scope({
          members: [member({ variable: { kind: "skipped" } })],
        }),
        createMockInput(),
        STATE,
        createMockOrchestrator(),
      );

      expect(declarationsOf(result)).toEqual(["/* Scope: Driver */"]);
    });

    it("appends array-type, C-style and string-capacity dimensions in order", () => {
      const result = generateScope(
        scope({
          members: [
            member({
              variable: regular({
                isArray: true,
                renderArrayTypeDimensions: () => "[4]",
                renderCStyleDimensions: () => "[2]",
                renderStringCapacityDimension: () => "[33]",
                renderInitializer: () => " = {0}",
                note: "",
              }),
            }),
          ],
        }),
        createMockInput(),
        STATE,
        createMockOrchestrator(),
      );

      expect(declarationsOf(result)).toContain(
        "uint32_t Driver__counter[4][2][33] = {0};",
      );
    });

    it("writes a note its initializer queued above the declaration", () => {
      const result = generateScope(
        scope({ members: [member({ variable: regular() })] }),
        createMockInput(),
        STATE,
        createMockOrchestrator({ queued: "/* note */" }),
      );

      expect(writtenOf(result)).toContain(
        "/* note */\nuint32_t Driver__counter = 0;",
      );
    });

    it("declares the forwarding functions its initializer names above the declaration and its notes", () => {
      const result = generateScope(
        scope({ members: [member({ variable: regular() })] }),
        createMockInput(),
        STATE,
        createMockOrchestrator({
          queued: "/* note */",
          forwarders:
            "/* forwarding */\nstatic inline uint32_t forward(void);\n",
        }),
      );

      expect(writtenOf(result)).toContain(
        "/* forwarding */\nstatic inline uint32_t forward(void);\n/* note */\nuint32_t Driver__counter = 0;",
      );
    });

    it("omits the C-style dimensions the plan says are absent", () => {
      const result = generateScope(
        scope({
          members: [
            member({
              variable: regular({ renderCStyleDimensions: null }),
            }),
          ],
        }),
        createMockInput(),
        STATE,
        createMockOrchestrator(),
      );

      expect(writtenOf(result)).not.toContain("[");
    });

    // Issue #1200: a callback-typed member is its `_fp` typedef, which 2.2
    // writes as it writes every type (TypeGenerationHelper); the generator
    // writes the planned C type as it is
    it("writes a callback-typed member's planned _fp typedef as it is", () => {
      const result = generateScope(
        scope({
          members: [
            member({
              variable: regular({ renderType: () => "onTick_fp" }),
            }),
          ],
        }),
        createMockInput(),
        STATE,
        createMockOrchestrator(),
      );

      expect(declarationsOf(result)).toContain(
        "onTick_fp Driver__counter = 0;",
      );
    });

    // Issues #948 and #958: a handle is declared as a pointer. #1610: the `*`
    // follows the plan's `isPointer`, the declaration's `DeclaredPointer`
    // answer, which 2.2's null initializer is planned from too
    it("writes the `*` of a member the plan declares as a pointer", () => {
      const orchestrator = createMockOrchestrator();

      const result = generateScope(
        scope({
          members: [
            member({
              variable: regular({
                renderType: () => "Handle",
                isPointer: true,
                renderInitializer: () => " = NULL",
              }),
            }),
          ],
        }),
        createMockInput(),
        STATE,
        orchestrator,
      );

      expect(declarationsOf(result)).toContain(
        "Handle* Driver__counter = NULL;",
      );
    });

    // The control: a type C already spells as a pointer (ADR-046's `cstring`)
    // gains no second `*`
    it("writes no second `*` for a type that is already a pointer", () => {
      const result = generateScope(
        scope({
          members: [
            member({
              variable: regular({
                renderType: () => "char*",
                isPointer: true,
              }),
            }),
          ],
        }),
        createMockInput(),
        STATE,
        createMockOrchestrator(),
      );

      expect(declarationsOf(result)).toContain("char* Driver__counter = 0;");
      expect(
        AdrProvenance.collect().filter((site) => site.adr === "030"),
      ).toEqual([]);
    });

    // Issue #996: an array of handles is an array of pointers; which zero it
    // takes is 2.2's (`nullInitialized` holds no array)
    it("writes the `*` of each element of an array of handles", () => {
      const result = generateScope(
        scope({
          members: [
            member({
              variable: regular({
                isArray: true,
                isPointer: true,
                renderType: () => "Handle",
                renderArrayTypeDimensions: () => "[4]",
                renderInitializer: () => " = {0}",
                note: "",
              }),
            }),
          ],
        }),
        createMockInput(),
        STATE,
        createMockOrchestrator(),
      );

      expect(declarationsOf(result)).toContain(
        "Handle* Driver__counter[4] = {0};",
      );
    });

    it("records ADR-030 at the declaration's line for an opaque handle", () => {
      generateScope(
        scope({
          members: [
            member({
              variable: regular({
                declarationLine: 42,
                renderType: () => "Handle",
                isPointer: true,
              }),
            }),
          ],
        }),
        createMockInput(),
        STATE,
        createMockOrchestrator(),
      );

      expect(
        AdrProvenance.collect()
          .filter((site) => site.adr === "030")
          .map((site) => site.line),
      ).toEqual([42]);
    });

    it("records no ADR-030 site for a complete type", () => {
      // The control: a type with a body is not a handle, so it is declared as
      // its value and the matrix is credited with nothing
      generateScope(
        scope({
          members: [
            member({ variable: regular({ renderType: () => "Handle" }) }),
          ],
        }),
        createMockInput(),
        STATE,
        createMockOrchestrator(),
      );

      expect(
        AdrProvenance.collect().filter((site) => site.adr === "030"),
      ).toEqual([]);
    });
  });

  describe("constructor syntax (Issue #375)", () => {
    it.each([
      ["public", false, "Motor Driver__m(Driver__a, Driver__b);"],
      ["private", true, "static Motor Driver__m(Driver__a, Driver__b);"],
    ])("emits a %s constructor declaration", (_l, isPrivate, expected) => {
      const result = generateScope(
        scope({
          members: [
            member({
              variable: {
                kind: "constructor",
                fullName: "Driver__m",
                isPrivate,
                args: ["Driver__a", "Driver__b"],
                renderType: () => "Motor",
              },
            }),
          ],
        }),
        createMockInput(),
        STATE,
        createMockOrchestrator(),
      );

      expect(declarationsOf(result)).toContain(expected);
    });
  });

  describe("function declarations", () => {
    function functionMember(
      isPrivate = false,
    ): Extract<TPlannedScopeMember, { kind: "function" }> {
      return {
        kind: "function",
        adrLine: 5,
        fullName: "Driver__init",
        isPrivate,
        renderReturnType: () => "void",
        renderReturnBuffer: () => null,
        planParameters: () => null,
        renderBody: () => "{ }",
        renderParameterList: () => "void",
      };
    }

    it.each([
      ["public", false, "void Driver__init(void) { }"],
      ["private", true, "static void Driver__init(void) { }"],
    ])("emits a %s function", (_l, isPrivate, expected) => {
      const result = generateScope(
        scope({ members: [functionMember(isPrivate)] }),
        createMockInput(),
        STATE,
        createMockOrchestrator(),
      );

      const block = blockOf(result);
      const functions = isPrivate
        ? block.privateFunctions
        : block.publicFunctions;
      expect(functions).toEqual(["", expected]);
      expect(
        isPrivate ? block.publicFunctions : block.privateFunctions,
      ).toEqual([]);
    });

    it("declares the forwarding functions its body names above the function", () => {
      const result = generateScope(
        scope({ members: [functionMember()] }),
        createMockInput(),
        STATE,
        createMockOrchestrator({
          forwarders:
            "/* forwarding */\nstatic inline uint32_t forward(void);\n",
        }),
      );

      expect(blockOf(result).publicFunctions).toEqual([
        "",
        "/* forwarding */\nstatic inline uint32_t forward(void);\nvoid Driver__init(void) { }",
      ]);
    });

    // Issue #281: the body renders FIRST so parameter modifications are tracked,
    // then auto-const is applied, then the parameter list is rendered from it.
    it("renders the body before the parameter list, with auto-const between", () => {
      const orchestrator = createMockOrchestrator();
      const order: string[] = [];
      const note = (label: string, value: string) => () => {
        order.push(label);
        return value;
      };

      generateScope(
        scope({
          members: [
            {
              ...functionMember(),
              renderReturnType: note("returnType", "void"),
              renderBody: note("body", "{ }"),
              renderParameterList: note("params", "void"),
            },
          ],
        }),
        createMockInput(),
        STATE,
        orchestrator,
      );

      expect(order).toEqual(["returnType", "body", "params"]);
      expect(orchestrator.enterFunctionContext).toHaveBeenCalledWith(
        "Driver__init",
        null,
      );
      expect(orchestrator.exitFunctionContext).toHaveBeenCalledTimes(1);
      expect(orchestrator.recordCallbackTypedef).toHaveBeenCalledWith(
        "Driver__init",
      );
    });

    it("hands the planned parameters to enterFunctionContext", () => {
      const orchestrator = createMockOrchestrator();
      const parameters = [{ name: "n" }] as never;

      generateScope(
        scope({
          members: [{ ...functionMember(), planParameters: () => parameters }],
        }),
        createMockInput(),
        STATE,
        orchestrator,
      );

      expect(orchestrator.enterFunctionContext).toHaveBeenCalledWith(
        "Driver__init",
        parameters,
      );
    });
  });

  describe("type definitions (#1300)", () => {
    it("emits each planned definition through its kind's emitter, with the kind and the place the plan gave it", () => {
      const symbolTable = TestSymbolTable.of(state);
      const result = generateScope(
        scope({
          typeDefinitions: [
            { kind: "enum", cName: "Driver__EState", rank: 0, loadHelpers: [] },
            {
              kind: "struct",
              cName: "Driver__Config",
              rank: 4,
              loadHelpers: [],
            },
          ],
        }),
        createMockInput(true),
        STATE,
        createMockOrchestrator(),
      );

      expect(
        blockOf(result).types.map((type) => [type.kind, type.rank]),
      ).toEqual([
        ["enum", 0],
        ["struct", 4],
      ]);
      const enumAt = writtenOf(result).indexOf("Driver__EState");
      const structAt = writtenOf(result).indexOf("Driver__Config");
      expect(enumAt).toBeGreaterThan(-1);
      expect(structAt).toBeGreaterThan(-1);
      expect(enumAt).toBeLessThan(structAt);
      // The generator reads the table off TranspileState rather than the
      // plan: the generated file's view of it (#2474)
      expect(Object.getPrototypeOf(state.symbolTable)).toBe(symbolTable);
    });

    // ADR-049 (#1414): C cannot declare an enum ahead of its definition, so a
    // helper that reads one comes after it, and before the next definition
    it("writes a load helper after the definition it reads", () => {
      TestSymbolTable.of(state);
      const result = generateScope(
        scope({
          typeDefinitions: [
            {
              kind: "enum",
              cName: "Driver__EState",
              rank: 0,
              loadHelpers: [
                {
                  helper: "cnx_atomic_load_Driver__EState",
                  cType: "Driver__EState",
                  masked: true,
                  follows: "Driver__EState",
                  followsIn: null,
                },
              ],
            },
            {
              kind: "struct",
              cName: "Driver__Config",
              rank: 0,
              loadHelpers: [],
            },
          ],
        }),
        createMockInput(true),
        STATE,
        createMockOrchestrator(),
      );

      const enumAt = writtenOf(result).indexOf("} Driver__EState;");
      const helperAt = writtenOf(result).indexOf(
        "static inline Driver__EState cnx_atomic_load_Driver__EState(",
      );
      const structAt = writtenOf(result).indexOf("Driver__Config");
      expect(enumAt).toBeGreaterThan(-1);
      expect(helperAt).toBeGreaterThan(enumAt);
      expect(structAt).toBeGreaterThan(helperAt);
    });
  });

  describe("members that emit nothing", () => {
    it("contributes no lines for an `other` member", () => {
      const result = generateScope(
        scope({
          members: [
            member({ kind: "other", adrLine: 2 } as TPlannedScopeMember),
          ],
        }),
        createMockInput(),
        STATE,
        createMockOrchestrator(),
      );

      expect(declarationsOf(result)).toEqual(["/* Scope: Driver */"]);
    });
  });

  // #2275 (ADR-016): a scope is written once from every block of it, so a
  // block is returned as lines by what they are, and the caller writes them
  describe("a block's lines, by what they are", () => {
    function functionMember(
      fullName: string,
      isPrivate: boolean,
    ): Extract<TPlannedScopeMember, { kind: "function" }> {
      return {
        kind: "function",
        adrLine: 5,
        fullName,
        isPrivate,
        renderReturnType: () => "void",
        renderReturnBuffer: () => null,
        planParameters: () => null,
        renderBody: () => "{ }",
        renderParameterList: () => "void",
      };
    }

    const block = () =>
      blockOf(
        generateScope(
          scope({
            members: [
              functionMember("Driver__init", false),
              member({ variable: regular({ fullName: "Driver__counter" }) }),
              functionMember("Driver__reset", true),
              member({
                rank: 3,
                variable: regular({ fullName: "Driver__last" }),
              } as TPlannedScopeMember),
              functionMember("Driver__clear", true),
              functionMember("Driver__stop", false),
            ],
          }),
          createMockInput(),
          STATE,
          createMockOrchestrator(),
        ),
      );

    it("returns the variables apart from the functions, in member order, each with its rank", () => {
      expect(block().variables).toEqual([
        { rank: 0, lines: ["uint32_t Driver__counter = 0;"] },
        { rank: 3, lines: ["uint32_t Driver__last = 0;"] },
      ]);
    });

    it("returns the private functions apart from the public ones, each in member order", () => {
      expect(block().privateFunctions).toEqual([
        "",
        "static void Driver__reset(void) { }",
        "",
        "static void Driver__clear(void) { }",
      ]);
      expect(block().publicFunctions).toEqual([
        "",
        "void Driver__init(void) { }",
        "",
        "void Driver__stop(void) { }",
      ]);
    });

    it("declares each private function, and no public one: the header does", () => {
      expect(block().prototypes).toEqual([
        "static void Driver__reset(void);",
        "static void Driver__clear(void);",
      ]);
    });

    it("returns the types apart from every member", () => {
      TestSymbolTable.of(state);
      const result = blockOf(
        generateScope(
          scope({
            typeDefinitions: [
              {
                kind: "enum",
                cName: "Driver__EState",
                rank: 0,
                loadHelpers: [],
              },
            ],
            members: [
              functionMember("Driver__reset", true),
              member({ variable: regular({ fullName: "Driver__counter" }) }),
            ],
          }),
          createMockInput(true),
          STATE,
          createMockOrchestrator(),
        ),
      );

      expect(result.types.map((type) => [type.kind, type.rank])).toEqual([
        ["enum", 0],
      ]);
      expect(result.types[0].lines.join("\n")).toContain("Driver__EState");
      const others = [
        ...result.prototypes,
        ...result.variables,
        ...result.privateFunctions,
        ...result.publicFunctions,
      ];
      expect(others.join("\n")).not.toContain("Driver__EState");
    });

    it("returns no comments: the caller knows what stands above the block", () => {
      expect(block().comments).toEqual([]);
    });

    it("returns no function and no declaration of one for a block that has none", () => {
      const result = blockOf(
        generateScope(
          scope({ members: [member()] }),
          createMockInput(),
          STATE,
          createMockOrchestrator(),
        ),
      );

      expect(result.prototypes).toEqual([]);
      expect(result.privateFunctions).toEqual([]);
      expect(result.publicFunctions).toEqual([]);
      expect(result.variables).toEqual([
        { rank: 0, lines: ["uint32_t Driver__counter = 0;"] },
      ]);
    });

    it("renders the members in plan order whichever lines theirs go to", () => {
      const order: string[] = [];
      const orchestrator = createMockOrchestrator();

      generateScope(
        scope({
          members: [
            {
              ...functionMember("Driver__init", false),
              renderBody: () => {
                order.push("init");
                return "{ }";
              },
            },
            member({
              variable: regular({
                renderInitializer: () => {
                  order.push("counter");
                  return " = 0";
                },
              }),
            }),
          ],
        }),
        createMockInput(),
        STATE,
        orchestrator,
      );

      expect(order).toEqual(["init", "counter"]);
    });
  });

  describe("multiple members", () => {
    it("emits members in plan order", () => {
      const result = generateScope(
        scope({
          members: [
            member({
              variable: regular({ fullName: "Driver__first" }),
            }),
            member({
              variable: regular({ fullName: "Driver__second" }),
            }),
          ],
        }),
        createMockInput(),
        STATE,
        createMockOrchestrator(),
      );

      expect(writtenOf(result).indexOf("Driver__first")).toBeLessThan(
        writtenOf(result).indexOf("Driver__second"),
      );
    });
  });
});
