import { describe, expect, it } from "vitest";
import NullCheckAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/NullCheckAnalyzer";
import SymbolTable from "../../../../../cnx/PARSE/3-Declare/SymbolTable";
import ESourceLanguage from "../../../../../cnx/utils/types/ESourceLanguage";
import TestSourceSpan from "../../../../../cnx/types/__testUtils__/testSourceSpan";
import testAnalysisContextFor from "./testAnalysisContextFor";

/**
 * #2559, #2569: a call through a C function pointer needs a C_NULL check
 * first, under ADR-046's rules for where a check holds, and so does a use of
 * a `c_` global wherever it is declared
 */
const HEADER = "fp.h";

const common = {
  sourceLanguage: ESourceLanguage.C as const,
  sourceFile: HEADER,
  span: TestSourceSpan.at(1),
  visibility: "public" as const,
};

function headers(): SymbolTable {
  const table = new SymbolTable();
  const variable = (name: string, type: string, dimensions: number[] = []) =>
    table.addCSymbol({
      ...common,
      name,
      kind: "variable",
      type,
      isArray: dimensions.length > 0,
      ...(dimensions.length > 0 && { arrayDimensions: dimensions }),
      isExtern: false,
    });
  table.addCSymbol({
    ...common,
    name: "getter_t",
    kind: "type",
    type: "float (*)(void)",
  });
  table.addCSymbol({
    ...common,
    name: "count_t",
    kind: "type",
    type: "uint32_t (*)(void)",
  });
  variable("h_getter", "getter_t");
  variable("c_cb", "getter_t");
  variable("h_arr", "getter_t", [2]);
  variable("h_counts", "count_t", [2]);
  variable("c_text", "const char*");
  variable("c_u", "uint32_t");
  table.addCSymbol({
    ...common,
    name: "text_t",
    kind: "type",
    type: "const char*",
  });
  variable("c_named", "const text_t");
  table.addCSymbol({
    ...common,
    name: "names_t",
    kind: "type",
    type: "const char*",
    arrayDimensions: [2],
  });
  variable("c_names", "names_t");
  variable("c_inline", "float (*)(void)");
  // A header's `const T *p` lowers to type `T *` with `isConst`
  const takes = (name: string, type: string, isConst = false) =>
    table.addCSymbol({
      ...common,
      name,
      kind: "function",
      type: "void",
      parameters: [{ name: "p", type, isConst, isArray: false }],
      parameterList: `${isConst ? "const " : ""}${type} p`,
    });
  takes("unset", "getter_t *");
  takes("use_cb", "getter_t");
  takes("peek_cb", "getter_t *", true);
  takes("reset_text", "char **", true);
  takes("use_text", "char *", true);
  takes("peek_text", "const char * const *");
  return table;
}

function e0908(source: string, helpers?: Record<string, string>): string[] {
  const { syntax, context } = testAnalysisContextFor(source, {
    symbolTable: headers(),
    helpers,
    cppMode: false,
  });
  return new NullCheckAnalyzer(context)
    .analyze(syntax)
    .filter((error) => error.code === "E0908")
    .map((error) => `${error.functionName}@${error.span.line}`);
}

describe("NullCheckAnalyzer: a call through a C function pointer (#2559)", () => {
  it("needs a check, and has one inside it", () => {
    expect(
      e0908(
        [
          "void t() {",
          "    f32 a <- h_getter();",
          "    if (h_getter != C_NULL) {",
          "        f32 b <- h_getter();",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["h_getter@2"]);
  });

  it("keeps a guard inside a branch to that branch", () => {
    expect(
      e0908(
        [
          "f32 t(u32 n) {",
          "    if (n = 1) {",
          "        if (h_getter = C_NULL) {",
          "            return 0.0;",
          "        }",
          "    }",
          "    return h_getter();",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["h_getter@7"]);
  });

  it("ends a check on an index declared again", () => {
    expect(
      e0908(
        [
          "void t() {",
          "    u32 i <- 0;",
          "    if (h_arr[i] != C_NULL) {",
          "        if (i = 0) {",
          "            u32 i <- 1;",
          "            f32 a <- h_arr[i]();",
          "        }",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["h_arr[i]@6"]);
  });

  it("keeps the outer index's check after an inner one shadows it", () => {
    expect(
      e0908(
        [
          "void t() {",
          "    u32 i <- 0;",
          "    if (h_arr[i] != C_NULL) {",
          "        {",
          "            u32 i <- 1;",
          "        }",
          "        f32 a <- h_arr[i]();",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual([]);
  });

  it("takes a for loop's index as another index", () => {
    expect(
      e0908(
        [
          "void t() {",
          "    u32 i <- 0;",
          "    if (h_arr[i] != C_NULL) {",
          "        for (u32 i <- 1; i < 2; i +<- 1) {",
          "            f32 a <- h_arr[i]();",
          "        }",
          "        f32 b <- h_arr[i]();",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["h_arr[i]@5"]);
  });

  it("ends a check reading global.i when global.i is written", () => {
    expect(
      e0908(
        [
          "mut u32 i <- 0;",
          "void t() {",
          "    mut u32 i <- 1;",
          "    if (h_arr[global.i] != C_NULL) {",
          "        i <- 0;",
          "        f32 a <- h_arr[global.i]();",
          "        global.i <- 1;",
          "        f32 b <- h_arr[global.i]();",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["h_arr[global.i]@8"]);
  });

  it("ends a check only for the index an assignment writes", () => {
    expect(
      e0908(
        [
          "void t() {",
          "    mut u32 i <- 0;",
          "    if (h_arr[i] != C_NULL) {",
          "        {",
          "            mut u32 i <- 1;",
          "            i <- 0;",
          "        }",
          "        f32 a <- h_arr[i]();",
          "        i <- 1;",
          "        f32 b <- h_arr[i]();",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["h_arr[i]@10"]);
  });

  it("tracks a C name spelled with c_, and one in parentheses", () => {
    expect(
      e0908(
        [
          "void t() {",
          "    f32 a <- c_cb();",
          "    f32 b <- (h_getter)();",
          "    if ((h_getter) != C_NULL) {",
          "        f32 c <- (h_getter)();",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["c_cb@2", "h_getter@3"]);
  });

  it("takes a parameter named like a function as the parameter", () => {
    expect(
      e0908(
        [
          "f32 quarter() {",
          "    return 0.25;",
          "}",
          "f32 t(getter_t quarter) {",
          "    getter_t f <- quarter;",
          "    return f();",
          "}",
          "f32 u() {",
          "    getter_t f <- quarter;",
          "    return f();",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["f@6"]);
  });

  it("calls with the index read before the assignment writes it", () => {
    expect(
      e0908(
        [
          "void t() {",
          "    mut u32 i <- 0;",
          "    if (h_counts[i] != C_NULL) {",
          "        i <- h_counts[i]();",
          "        u32 j <- h_counts[i]();",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["h_counts[i]@5"]);
  });

  it("reads the enclosing index in the initializer of one shadowing it", () => {
    expect(
      e0908(
        [
          "void t() {",
          "    u32 i <- 0;",
          "    if (h_counts[i] != C_NULL) {",
          "        if (i = 0) {",
          "            u32 i <- h_counts[i]();",
          "            u32 j <- h_counts[i]();",
          "        }",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["h_counts[i]@6"]);
  });
});

describe("NullCheckAnalyzer: a c_ global (#2569)", () => {
  it("is unchecked as global.c_x when a C header declares it", () => {
    expect(
      e0908(
        [
          "#include <string.h>",
          "void t() {",
          "    u64 a <- strlen(global.c_text);",
          "    if (global.c_text != C_NULL) {",
          "        u64 b <- strlen(global.c_text);",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["global.c_text@3"]);
  });

  it("keeps a global's check inside a branch on a parameter of its name", () => {
    expect(
      e0908(
        [
          "#include <string.h>",
          '#include "globals.cnx"',
          "void u(cstring c_shared) {",
          "    if (c_shared != C_NULL) {",
          "        if (global.c_shared = C_NULL) {",
          "            return;",
          "        }",
          "    }",
          "    u64 a <- strlen(global.c_shared);",
          "}",
        ].join("\n"),
        { "globals.cnx": "mut cstring c_shared;" },
      ),
    ).toEqual(["global.c_shared@9"]);
  });

  it("is unchecked as global.c_x and when another file declares it", () => {
    expect(
      e0908(
        [
          "#include <string.h>",
          '#include "globals.cnx"',
          "mut cstring c_mine;",
          "void t() {",
          "    u64 a <- strlen(c_shared);",
          "    u64 b <- strlen(global.c_mine);",
          "    if (global.c_mine != C_NULL) {",
          "        u64 c <- strlen(global.c_mine);",
          "    }",
          "}",
        ].join("\n"),
        { "globals.cnx": "mut cstring c_shared;" },
      ),
    ).toEqual(["c_shared@5", "global.c_mine@6"]);
  });

  it("holds a check through c_x for global.c_x, and the other way", () => {
    expect(
      e0908(
        [
          "#include <string.h>",
          '#include "globals.cnx"',
          "mut cstring c_mine;",
          "void t() {",
          "    if (c_mine != C_NULL) {",
          "        u64 a <- strlen(global.c_mine);",
          "    }",
          "    if (global.c_shared != C_NULL) {",
          "        u64 b <- strlen(c_shared);",
          "    }",
          "}",
          "void u(cstring c_mine) {",
          "    if (c_mine != C_NULL) {",
          "        u64 c <- strlen(global.c_mine);",
          "    }",
          "}",
        ].join("\n"),
        { "globals.cnx": "mut cstring c_shared;" },
      ),
    ).toEqual(["global.c_mine@14"]);
  });

  it("is not NULL when a C header declares it as a number", () => {
    expect(
      e0908(
        [
          "void use(u32 n) {",
          "}",
          "void t() {",
          "    use(global.c_u);",
          "    use(c_u);",
          "}",
        ].join("\n"),
      ),
    ).toEqual([]);
  });

  it("holds a check through c_x for global.c_x when a C header declares it", () => {
    expect(
      e0908(
        [
          "#include <string.h>",
          "void t() {",
          "    u64 a <- strlen(c_text);",
          "    if (c_text != C_NULL) {",
          "        u64 b <- strlen(global.c_text);",
          "        u64 c <- strlen(c_text);",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["c_text@3"]);
  });

  it("is unchecked when a C header declares it through a pointer typedef", () => {
    expect(
      e0908(
        [
          "#include <string.h>",
          "void t() {",
          "    u64 a <- strlen(global.c_named);",
          "    if (c_named != C_NULL) {",
          "        u64 b <- strlen(global.c_named);",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["global.c_named@3"]);
  });

  it("holds a check through global.c_x for an inline C function pointer", () => {
    expect(
      e0908(
        [
          "void t() {",
          "    if (global.c_inline != C_NULL) {",
          "        f32 a <- c_inline();",
          "    }",
          "    f32 b <- c_inline();",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["c_inline@5"]);
  });

  it("ends a check through global.c_x when the pointer is assigned", () => {
    expect(
      e0908(
        [
          "void t(getter_t f) {",
          "    if (global.c_inline != C_NULL) {",
          "        c_inline <- f;",
          "        f32 a <- c_inline();",
          "    }",
          "    if (c_inline != C_NULL) {",
          "        global.c_inline <- f;",
          "        f32 b <- c_inline();",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["c_inline@4", "c_inline@8"]);
  });

  it("takes a scope member named like a function as the member", () => {
    expect(
      e0908(
        [
          "f32 helper() { return 1.0; }",
          "scope S {",
          "    getter_t helper;",
          "    void m() {",
          "        global.c_inline <- helper;",
          "        f32 a <- c_inline();",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["c_inline@6"]);
  });

  it("keeps the check in the branch that does not assign it", () => {
    expect(
      e0908(
        [
          "void t(getter_t f, bool b) {",
          "    if (global.c_inline != C_NULL) {",
          "        if (b) {",
          "            c_inline <- f;",
          "        } else {",
          "            f32 a <- c_inline();",
          "        }",
          "        f32 c <- c_inline();",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["c_inline@8"]);
  });

  it("keeps the global's check when a scope member of its name is assigned", () => {
    expect(
      e0908(
        [
          "scope S {",
          "    getter_t c_inline;",
          "    void m(getter_t f) {",
          "        if (global.c_inline != C_NULL) {",
          "            c_inline <- f;",
          "            f32 a <- global.c_inline();",
          "        }",
          "        if (c_inline != C_NULL) {",
          "            f32 b <- global.c_inline();",
          "        }",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["global.c_inline@9"]);
  });

  it("is not NULL when a C header declares it as an array of pointers", () => {
    expect(
      e0908(
        [
          "void use(cstring[2] names) {",
          "}",
          "void t() {",
          "    use(global.c_names);",
          "    use(c_names);",
          "}",
        ].join("\n"),
      ),
    ).toEqual([]);
  });
});

describe("NullCheckAnalyzer: where a C function pointer's check holds (#2559 review)", () => {
  it("keeps a check each branch's assignment makes", () => {
    expect(
      e0908(
        [
          "f32 quarter() { return 0.25; }",
          "void t(u32 n) {",
          "    mut getter_t fp <- h_getter;",
          "    if (n = 1) { fp <- quarter; } else { fp <- quarter; }",
          "    f32 a <- fp();",
          "    mut getter_t lazy <- h_getter;",
          "    if (lazy = C_NULL) { lazy <- quarter; }",
          "    f32 b <- lazy();",
          "    mut getter_t s <- h_getter;",
          "    switch (n) {",
          "        case 1 { s <- quarter; }",
          "        default { s <- quarter; }",
          "    }",
          "    f32 c <- s();",
          "}",
        ].join("\n"),
      ),
    ).toEqual([]);
  });

  it("drops a check one branch's assignment makes", () => {
    expect(
      e0908(
        [
          "f32 quarter() { return 0.25; }",
          "void t(u32 n) {",
          "    mut getter_t fp <- h_getter;",
          "    if (n = 1) { fp <- quarter; }",
          "    f32 a <- fp();",
          "    mut getter_t w <- h_getter;",
          "    while (n > 0) { w <- quarter; }",
          "    f32 b <- w();",
          "    mut getter_t s <- h_getter;",
          "    switch (n) {",
          "        case 1 { s <- quarter; }",
          "        case 2 { f32 c <- s(); }",
          "    }",
          "    f32 d <- s();",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["fp@5", "w@8", "s@12", "s@14"]);
  });

  it("holds no check for a place a call indexes", () => {
    expect(
      e0908(
        [
          "u32 idx() { return 1; }",
          "void t() {",
          "    bool ok <- h_arr[idx()] != C_NULL && h_arr[idx()]() > 0.0;",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["h_arr[idx()]@3"]);
  });

  it("takes one place however it is spelled", () => {
    expect(
      e0908(
        [
          "scope Svc {",
          "    getter_t cb;",
          "    f32 run(u32 i) {",
          "        if (this.cb != C_NULL) {",
          "            f32 a <- cb();",
          "        }",
          "        if (h_arr[i] != C_NULL) {",
          "            f32 b <- h_arr[ i ]();",
          "        }",
          "        return 0.0;",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual([]);
  });

  it("ends a check on what a mut argument writes", () => {
    expect(
      e0908(
        [
          "struct Ops2 { getter_t get; }",
          "void bump(mut u32 k) { k <- 1; }",
          "void clear(mut Ops2 o) { o.get <- h_getter; }",
          "void keep(u32 k) { }",
          "void t(mut Ops2 ops) {",
          "    mut u32 i <- 0;",
          "    if (h_arr[i] != C_NULL) {",
          "        keep(i);",
          "        f32 a <- h_arr[i]();",
          "        bump(i);",
          "        f32 b <- h_arr[i]();",
          "    }",
          "    if (ops.get != C_NULL) {",
          "        clear(ops);",
          "        f32 c <- ops.get();",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["h_arr[i]@11", "ops.get@15"]);
  });

  // #1609 (ADR-046): a `mut cstring` parameter is the pointer by value, so the
  // function rebinds its own copy and the caller's is still the one checked
  it("keeps a check on a C string passed to a mut cstring parameter", () => {
    expect(
      e0908(
        [
          'cstring spare <- "spare";',
          "void relabel(mut cstring c_label) { c_label <- spare; }",
          "void t() {",
          "    if (c_text != C_NULL) {",
          "        relabel(c_text);",
          "        use_text(c_text);",
          "    }",
          "    use_text(c_text);",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["c_text@8"]);
  });
});

describe("NullCheckAnalyzer: what ends a C function pointer's check (#2559 review 2)", () => {
  it("ends a check on an index a cast or ternary reads", () => {
    expect(
      e0908(
        [
          "void t(bool b) {",
          "    mut u32 i <- 0;",
          "    if (h_arr[(u32)i] != C_NULL) {",
          "        i <- 1;",
          "        f32 a <- h_arr[(u32)i]();",
          "    }",
          "    if (h_arr[(b) ? i : 0] != C_NULL) {",
          "        i <- 0;",
          "        f32 c <- h_arr[(b) ? i : 0]();",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["h_arr[(u32)i]@5", "h_arr[(b) ? i : 0]@9"]);
  });

  it("drops what an && operand proved once a later one writes it", () => {
    expect(
      e0908(
        [
          "bool bump(mut u32 k) { k <- 1; return true; }",
          "void t() {",
          "    mut u32 i <- 0;",
          "    bool ok <- h_arr[i] != C_NULL && bump(i) && h_arr[i]() > 0.0;",
          "    if (h_arr[i] != C_NULL && bump(i)) {",
          "        f32 a <- h_arr[i]();",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["h_arr[i]@4", "h_arr[i]@6"]);
  });

  it("ends a check on what this., global. and (x) arguments write", () => {
    expect(
      e0908(
        [
          "void bump(mut u32 k) { k <- 1; }",
          "scope Svc {",
          "    void inc(mut u32 k) { k <- 1; }",
          "    void run() {",
          "        mut u32 i <- 0;",
          "        if (h_arr[i] != C_NULL) {",
          "            this.inc(i);",
          "            f32 a <- h_arr[i]();",
          "        }",
          "        if (h_arr[i] != C_NULL) {",
          "            global.bump(i);",
          "            f32 b <- h_arr[i]();",
          "        }",
          "        if (h_arr[i] != C_NULL) {",
          "            bump((i));",
          "            f32 c <- h_arr[i]();",
          "        }",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["h_arr[i]@8", "h_arr[i]@12", "h_arr[i]@16"]);
  });

  it("reads a call's arguments before it writes them, and one ternary arm at a time", () => {
    expect(
      e0908(
        [
          "void record(f32 v, mut u32 k) { k <- 1; }",
          "f32 take(mut u32 k) { k <- 1; return 0.0; }",
          "void t(bool b) {",
          "    mut u32 i <- 0;",
          "    if (h_arr[i] != C_NULL) {",
          "        record(h_arr[i](), i);",
          "    }",
          "    if (h_arr[i] != C_NULL) {",
          "        f32 v <- (b) ? take(i) : h_arr[i]();",
          "        f32 w <- h_arr[i]();",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["h_arr[i]@10"]);
  });

  it("ends a check on a pointer a C callee is passed the address of", () => {
    expect(
      e0908(
        [
          "f32 quarter() { return 0.25; }",
          "void t() {",
          "    mut getter_t fp <- quarter;",
          "    use_cb(fp);",
          "    peek_cb(fp);",
          "    f32 a <- fp();",
          "    unset(fp);",
          "    f32 b <- fp();",
          "    if (c_text != C_NULL) {",
          "        use_text(c_text);",
          "        peek_text(c_text);",
          "        use_text(c_text);",
          "        reset_text(c_text);",
          "        use_text(c_text);",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["fp@8", "c_text@14"]);
  });
});
