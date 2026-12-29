/**
 * ADR-029 callback recognition (#895, #1544), decided by 1.4 over what 1.3
 * recorded (#1825).
 *
 * Each case runs the real 1.3 resolver and builds the real program, so the
 * uses `CallbackUseCollector` records, the binder that says what each name is
 * (#1601) and the rule `CallbackCompatibility` applies are tested together, as
 * production runs them.
 */
import ProgramLowering from "../../2-Parse/ProgramLowering";
import { describe, it, expect } from "vitest";
import CnxSourceParser from "../../2-Parse/CnxSourceParser";
import CnxResolver from "../../3-Declare/cnx/index";
import SymbolRegistry from "../../3-Declare/SymbolRegistry";
import SymbolTable from "../../3-Declare/SymbolTable";
import Program from "../Program";
import noForeignSymbols from "./noForeignSymbols";
import ESourceLanguage from "../../../utils/types/ESourceLanguage";
import TestSourceSpan from "../../../types/__testUtils__/testSourceSpan";
import type ICallbackWiring from "../../../types/ICallbackWiring";

/**
 * The program of `sources`, its files given in declaration order. Each file
 * includes every file before it, and every header of the table.
 */
function programOf(sources: ReadonlyArray<string>, symbolTable: SymbolTable) {
  const registry = new SymbolRegistry();
  const names = sources.map((_source, index) => `file${index}.cnx`);
  const files = sources.map((source, index) =>
    CnxResolver.resolve(
      ProgramLowering.program(CnxSourceParser.parse(source).tree, null),
      names[index],
      registry,
    ),
  );
  const headerSymbols = symbolTable.getAllCSymbols();
  const headers = new Set(headerSymbols.map((symbol) => symbol.sourceFile));
  return Program.build(files, {
    cppMode: false,
    registry,
    symbolTable,
    foreign: { ...noForeignSymbols, c: headerSymbols },
    headerPathsByFile: new Map(names.map((name) => [name, headers])),
    filesIncludingForeignHeaders: new Set(names),
    visibility: {
      reachOrder: [],
      cnxIncludesByFile: new Map(
        names.map((name, index) => [
          name,
          names.slice(0, index).map((path) => ({ path })),
        ]),
      ),
    },
  });
}

/** The functions one program wires to a C callback typedef. */
function callbacksIn(
  sources: ReadonlyArray<string>,
  symbolTable: SymbolTable,
): ReadonlyMap<string, ICallbackWiring> {
  return programOf(sources, symbolTable).callbackCompatibleFunctions();
}

/** A C typedef, of a function pointer or not. */
function addCTypedef(symbolTable: SymbolTable, name: string, type: string) {
  symbolTable.addCSymbol({
    name,
    kind: "type",
    sourceLanguage: ESourceLanguage.C,
    sourceFile: "callback_types.h",
    span: TestSourceSpan.at(1),
    visibility: "public",
    type,
  });
}

/** `typedef void log_fn(uint32_t);`: a function TYPE, with no `(*)` in it */
function addLogFunctionType(symbolTable: SymbolTable): void {
  symbolTable.addCSymbol({
    name: "log_fn",
    kind: "type",
    sourceLanguage: ESourceLanguage.C,
    sourceFile: "callback_types.h",
    span: TestSourceSpan.at(1),
    visibility: "public",
    type: "void (uint32_t)",
    isFunctionType: true,
  });
}

/**
 * Issue #895: `widget_set_flush_cb`, whose second parameter is a function
 * pointer typedef.
 */
function addWidgetCallbackSymbols(symbolTable: SymbolTable): void {
  symbolTable.addCSymbol({
    name: "widget_set_flush_cb",
    kind: "function",
    sourceLanguage: ESourceLanguage.C,
    sourceFile: "widget.h",
    span: TestSourceSpan.at(1),
    visibility: "public",
    type: "void",
    parameters: [
      { name: "w", type: "widget_t*", isConst: false, isArray: false },
      { name: "cb", type: "flush_cb_t", isConst: false, isArray: false },
    ],
    parameterList: "widget_t *w, flush_cb_t cb",
  });
  addCTypedef(
    symbolTable,
    "flush_cb_t",
    "void (*)(widget_t*, const rect_t*, uint8_t*)",
  );
}

/** A table declaring `PointCallback`, a function pointer typedef. */
function pointCallbackTable(): SymbolTable {
  const symbolTable = new SymbolTable();
  addCTypedef(symbolTable, "PointCallback", "void (*)(uint32_t)");
  return symbolTable;
}

describe("CallbackCompatibility", () => {
  it("recognizes a function assigned to a C function pointer typedef", () => {
    const callbacks = callbacksIn(
      [
        `
        void my_handler(u32 x) {
          u32 y <- x;
        }
        void main() {
          PointCallback cb <- my_handler;
        }
      `,
      ],
      pointCallbackTable(),
    );

    expect(callbacks.get("my_handler")?.name).toBe("PointCallback");
  });

  it("does not recognize one assigned to a typedef of a plain value", () => {
    const symbolTable = new SymbolTable();
    addCTypedef(symbolTable, "MyType", "uint32_t");

    const callbacks = callbacksIn(
      [
        `
        void my_handler(u32 x) {
          u32 y <- x;
        }
        void main() {
          MyType cb <- my_handler;
        }
      `,
      ],
      symbolTable,
    );

    expect(callbacks.has("my_handler")).toBe(false);
  });

  it("does not recognize a call as a reference to the function called", () => {
    const callbacks = callbacksIn(
      [
        `
        void my_handler(u32 x) {
          u32 y <- x;
        }
        void main() {
          u32 result <- my_handler(5);
        }
      `,
      ],
      pointCallbackTable(),
    );

    expect(callbacks.has("my_handler")).toBe(false);
  });

  it("does not recognize a name no file declares as a function", () => {
    // The negative control for #1544's program-wide set: the typedef gate
    // passes, and the name is a variable.
    const callbacks = callbacksIn(
      [
        `
        u32 not_a_function <- 0;
        void main() {
          PointCallback cb <- not_a_function;
        }
      `,
      ],
      pointCallbackTable(),
    );

    expect(callbacks.has("not_a_function")).toBe(false);
  });

  it.each([
    [
      "if",
      `u32 flag <- 1;
          if (flag = 1) {
            PointCallback cb <- my_handler;
          }`,
    ],
    [
      "else",
      `u32 flag <- 0;
          if (flag = 1) {
            u32 x <- 1;
          } else {
            PointCallback cb <- my_handler;
          }`,
    ],
    [
      "while",
      `u32 running <- 1;
          while (running = 1) {
            PointCallback cb <- my_handler;
            running <- 0;
          }`,
    ],
    [
      "for",
      `for (u32 i <- 0; i < 1; i <- i + 1) {
            PointCallback cb <- my_handler;
          }`,
    ],
  ])("finds the assignment inside a %s block", (_kind, body) => {
    const callbacks = callbacksIn(
      [
        `
        void my_handler(u32 x) {
          u32 y <- x;
        }
        void main() {
          ${body}
        }
      `,
      ],
      pointCallbackTable(),
    );

    expect(callbacks.get("my_handler")?.name).toBe("PointCallback");
  });

  it("keys a scope-qualified function by its transpiled C name", () => {
    const callbacks = callbacksIn(
      [
        `
        scope Handlers {
          public void on_point(u32 x) {
            u32 y <- x;
          }
        }
        void main() {
          PointCallback cb <- Handlers.on_point;
        }
      `,
      ],
      pointCallbackTable(),
    );

    expect(callbacks.get("Handlers__on_point")?.name).toBe("PointCallback");
  });

  it("recognizes a function passed to a C function pointer parameter (Issue #895)", () => {
    const symbolTable = new SymbolTable();
    addWidgetCallbackSymbols(symbolTable);

    const callbacks = callbacksIn(
      [
        `
        void my_flush(u32 w) {
          u32 x <- w;
        }
        void main() {
          u32 w <- 0;
          global.widget_set_flush_cb(w, my_flush);
        }
      `,
      ],
      symbolTable,
    );

    expect(callbacks.get("my_flush")?.name).toBe("flush_cb_t");
    // The argument in the first position is not a callback position.
    expect(callbacks.has("w")).toBe(false);
  });

  it("resolves this.member to the enclosing scope (Issue #895 Bug A)", () => {
    const symbolTable = new SymbolTable();
    addWidgetCallbackSymbols(symbolTable);

    const callbacks = callbacksIn(
      [
        `
        scope ScopeAP {
          public void cb(u32 w) {
            u32 x <- w;
          }

          public void register_it() {
            u32 w <- 0;
            global.widget_set_flush_cb(w, this.cb);
          }
        }
      `,
      ],
      symbolTable,
    );

    expect(callbacks.get("ScopeAP__cb")?.name).toBe("flush_cb_t");
  });

  it("resolves global.Scope.member (Issue #895 Bug A)", () => {
    const symbolTable = new SymbolTable();
    addWidgetCallbackSymbols(symbolTable);

    const callbacks = callbacksIn(
      [
        `
        scope ScopeAP {
          public void cb(u32 w) {
            u32 x <- w;
          }
        }

        void register_from_global() {
          u32 w <- 0;
          global.widget_set_flush_cb(w, global.ScopeAP.cb);
        }
      `,
      ],
      symbolTable,
    );

    expect(callbacks.get("ScopeAP__cb")?.name).toBe("flush_cb_t");
  });

  it("recognizes a function wired in a file other than the one declaring it (#1544)", () => {
    const callbacks = callbacksIn(
      [
        `
        void my_handler(u32 x) {
          u32 y <- x;
        }
      `,
        `
        void main() {
          PointCallback cb <- my_handler;
        }
      `,
      ],
      pointCallbackTable(),
    );

    expect(callbacks.get("my_handler")?.name).toBe("PointCallback");
  });

  it("recognizes a function named through global. with one name after it (#1601)", () => {
    // 1.3 read the function from the spelling, and one name after `global.`
    // named nothing: the function was never a callback.
    const symbolTable = pointCallbackTable();
    addWidgetCallbackSymbols(symbolTable);

    const callbacks = callbacksIn(
      [
        `
        void on_point(u32 x) {
          u32 y <- x;
        }
        void on_flush(u32 w) {
          u32 x <- w;
        }
        void on_both(u32 w) {
          u32 x <- w;
        }
        void main() {
          PointCallback cb <- global.on_point;
          widget_set_flush_cb(0, global.on_flush);
          global.widget_set_flush_cb(0, global.on_both);
        }
      `,
      ],
      symbolTable,
    );

    expect(callbacks.get("on_point")?.name).toBe("PointCallback");
    expect(callbacks.get("on_flush")?.name).toBe("flush_cb_t");
    expect(callbacks.get("on_both")?.name).toBe("flush_cb_t");
  });

  /** A scope with a member `tick`, beside a global function `tick` */
  const twoTicks = (wiring: string): string => `
        void tick(u32 x) {
          u32 y <- x;
        }
        scope Timer {
          void tick(u32 x) {
            u32 y <- x;
          }
          public void wire() {
            PointCallback cb <- ${wiring};
          }
        }
      `;

  it.each([
    ["a bare name in the scope", "tick", "Timer__tick", "tick"],
    ["this.name", "this.tick", "Timer__tick", "tick"],
    ["global.name", "global.tick", "tick", "Timer__tick"],
    ["global.Scope.name", "global.Timer.tick", "Timer__tick", "tick"],
  ])(
    "binds %s to the function ADR-057 gives it, and not to the other of its name (#1601)",
    (_spelling, wiring, named, other) => {
      const callbacks = callbacksIn([twoTicks(wiring)], pointCallbackTable());

      expect(callbacks.get(named)?.name).toBe("PointCallback");
      expect(callbacks.has(other)).toBe(false);
    },
  );

  it("does not take a local for the function that shares its name (#1601)", () => {
    // The argument is the local `held`. The function `held` is never placed
    // anywhere, so it is no callback; read from the spelling, it was one.
    const symbolTable = pointCallbackTable();
    addWidgetCallbackSymbols(symbolTable);

    const program = programOf(
      [
        `
        void held(u32 w) {
          u32 x <- w;
        }
        void on_flush(u32 w) {
          u32 x <- w;
        }
        void main() {
          flush_cb_t held <- on_flush;
          widget_set_flush_cb(0, held);
        }
        void later() {
          widget_set_flush_cb(0, on_flush);
          flush_cb_t on_flush_late <- on_flush;
        }
      `,
      ],
      symbolTable,
    );

    expect(program.callbackCompatibleFunctions().has("held")).toBe(false);
    expect(program.callbackFunctions().has("held")).toBe(false);
    expect(program.callbackCompatibleFunctions().get("on_flush")?.name).toBe(
      "flush_cb_t",
    );
    expect(program.callbackFunctions().has("on_flush")).toBe(true);
  });

  it("reads the called function as the header's only where no cnx declaration hides it (#1601)", () => {
    const symbolTable = new SymbolTable();
    addWidgetCallbackSymbols(symbolTable);
    const wiredFrom = (call: string) =>
      callbacksIn(
        [
          `
        void on_flush(u32 w) {
          u32 x <- w;
        }
        scope Panel {
          void widget_set_flush_cb(u32 w, u32 unused) {
            u32 x <- w + unused;
          }
          public void wire() {
            ${call}
          }
        }
      `,
        ],
        symbolTable,
      ).has("on_flush");

    // Inside `Panel` the bare name is the scope's own function (ADR-057),
    // whose second parameter is no callback type.
    expect(wiredFrom("widget_set_flush_cb(0, on_flush);")).toBe(false);
    expect(wiredFrom("this.widget_set_flush_cb(0, on_flush);")).toBe(false);
    // `global.` reaches the header's function past the member
    expect(wiredFrom("global.widget_set_flush_cb(0, on_flush);")).toBe(true);
  });

  it("takes a declared type's function from the settled type, not from its spelling (#1601)", () => {
    const typedBy = (parameterType: string) =>
      programOf(
        [
          `
        void tickShape(u32 count) {
          u32 x <- count;
        }
        void otherShape(u32 count) {
          u32 x <- count;
        }
        scope Clock {
          void tickShape(u32 count) {
            u32 x <- count;
          }
          void run(${parameterType} handler) {
            handler(1);
          }
        }
      `,
        ],
        new SymbolTable(),
      ).callbackFunctions();

    // Bare inside `Clock`, the name is the scope's own function (ADR-057).
    // Both spellings were recorded, so the global of the name was a callback
    // nothing had made it.
    expect([...typedBy("tickShape")]).toEqual(["Clock__tickShape"]);
    // `this.` was recorded as a name no function has, and named nothing
    expect([...typedBy("this.tickShape")]).toEqual(["Clock__tickShape"]);
    expect([...typedBy("global.tickShape")]).toEqual(["tickShape"]);
    expect([...typedBy("otherShape")]).toEqual(["otherShape"]);
    expect([...typedBy("u32")]).toEqual([]);
  });

  it("recognizes a function passed for a pointer to a typedef of a function type, and for none of a plain type (#1601)", () => {
    // `typedef void log_fn(uint32_t);` names a function TYPE, and
    // `register_fn(log_fn *handler, plain_t *count)` takes a pointer to it.
    // Recognition asked for the name of a function-pointer typedef, which
    // `log_fn*` is not, while the wiring beside it could read the type.
    const symbolTable = new SymbolTable();
    addLogFunctionType(symbolTable);
    addCTypedef(symbolTable, "plain_t", "uint32_t");
    symbolTable.addCSymbol({
      name: "register_fn",
      kind: "function",
      sourceLanguage: ESourceLanguage.C,
      sourceFile: "callback_types.h",
      span: TestSourceSpan.at(2),
      visibility: "public",
      type: "void",
      parameters: [
        { name: "handler", type: "log_fn*", isConst: false, isArray: false },
        { name: "count", type: "plain_t*", isConst: false, isArray: false },
      ],
      parameterList: "log_fn *handler, plain_t *count",
    });

    const callbacks = callbacksIn(
      [
        `
        void on_log(u32 level) {
          u32 x <- level;
        }
        void on_count(u32 level) {
          u32 x <- level;
        }
        void main() {
          register_fn(on_log, on_count);
        }
      `,
      ],
      symbolTable,
    );

    expect(callbacks.get("on_log")?.name).toBe("log_fn*");
    expect(callbacks.get("on_log")?.takes.map((taking) => taking?.by)).toEqual([
      "value",
    ]);
    expect(callbacks.has("on_count")).toBe(false);
  });

  it("recognizes a function given to a variable whose type names a pointer to a function type, and to none of a plain pointer (#1601)", () => {
    // `typedef log_fn *log_ref;` names the pointer. A variable of it holds a
    // function, as a parameter of `log_fn *` takes one.
    const symbolTable = new SymbolTable();
    addLogFunctionType(symbolTable);
    addCTypedef(symbolTable, "log_ref", "log_fn*");
    addCTypedef(symbolTable, "plain_ref", "uint32_t*");

    const callbacks = callbacksIn(
      [
        `
        void on_log(u32 level) {
          u32 x <- level;
        }
        void on_count(u32 level) {
          u32 x <- level;
        }
        void main() {
          log_ref held <- on_log;
          plain_ref other <- on_count;
        }
      `,
      ],
      symbolTable,
    );

    expect(callbacks.get("on_log")?.name).toBe("log_ref");
    expect(callbacks.get("on_log")?.takes.map((taking) => taking?.by)).toEqual([
      "value",
    ]);
    expect(callbacks.has("on_count")).toBe(false);
  });

  it("lets a later use of a function win the typedef an earlier one recorded", () => {
    const symbolTable = pointCallbackTable();
    addCTypedef(symbolTable, "OtherCallback", "void (*)(uint32_t)");

    const callbacks = callbacksIn(
      [
        `
        void my_handler(u32 x) {
          u32 y <- x;
        }
        void first() {
          PointCallback a <- my_handler;
        }
      `,
        `
        void second() {
          OtherCallback b <- my_handler;
        }
      `,
      ],
      symbolTable,
    );

    expect(callbacks.get("my_handler")?.name).toBe("OtherCallback");
  });
});

/**
 * #895, #1609: the wiring holds how the typedef takes each parameter, which
 * 2.2 writes the function by and 2.1 holds its `mut` to
 */
describe("CallbackCompatibility: how the typedef takes each parameter", () => {
  /** How `CB` takes `onNote`, declared as `declared`, each parameter's own */
  const takes = (
    declared: string,
    typedefs: Readonly<Record<string, string>>,
  ) => {
    const symbolTable = new SymbolTable();
    for (const [name, type] of Object.entries(typedefs)) {
      addCTypedef(symbolTable, name, type);
    }
    return callbacksIn(
      [`${declared} { }\nvoid main() { CB cb <- onNote; }`],
      symbolTable,
    )
      .get("onNote")
      ?.takes.map((taking) => taking?.by ?? null);
  };

  it("reads each against the cnx parameter's own type", () => {
    expect(
      takes("void onNote(u32 count, mut u32 total, u8[4] data)", {
        CB: "void (*)(uint32_t, uint32_t *, const uint8_t data[4])",
      }),
    ).toEqual(["value", "pointer", "pointer to const"]);
  });

  // The typedef is followed to the type it declares, a parameter's likewise
  it("follows an alias of the callback typedef, and of a parameter's type", () => {
    expect(
      takes("void onNote(u32 count)", {
        CB: "point_cb_t",
        point_cb_t: "void (*)(count_view_t)",
        count_view_t: "const uint32_t *",
      }),
    ).toEqual(["pointer to const"]);
  });

  it("starts after the buffer a string is returned through (ADR-045)", () => {
    const filled = { CB: "void (*)(char *out, uint32_t count)" };
    expect(takes("string<8> onNote(u32 count)", filled)).toEqual(["value"]);
    // Control: with no buffer, the first parameter is `out`, a pointer
    expect(takes("void onNote(u32 count)", filled)).toEqual(["pointer"]);
  });

  it("records none for a C string, which keeps its own C type (ADR-046)", () => {
    expect(
      takes("void onNote(cstring text, mut cstring rest, cstring[2] names)", {
        CB: "void (*)(const char *, const char **, const char *const *)",
      }),
    ).toEqual([null, null, null]);
  });

  it("records none past the typedef's own parameters", () => {
    expect(
      takes("void onNote(u32 count, u32 rest)", { CB: "void (*)(uint32_t)" }),
    ).toEqual(["value", null]);
  });
});
