/**
 * E0879's ADR-071 rule: a function wired to a C function-pointer typedef has
 * each pointer parameter `mut` exactly where the typedef's is not const, and
 * none `mut` where the typedef takes a copy (#2146). The parameters are matched
 * as C counts them, and the const is the one of what the pointer points to
 * (#1609). E0940, the analyzer's other rule, needs no header and is tested
 * beside it.
 */
import { describe, expect, it } from "vitest";
import CallbackAssignmentAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/CallbackAssignmentAnalyzer";
import headerTable from "./headerTable";
import testAnalysisContextFor from "./testAnalysisContextFor";

/** The E0879s of `onCall`, `declared` so and given to a C `void (*)(taken)` */
function wired(declared: string, taken: string): string[] {
  const header = [
    "typedef struct point { int32_t x; } Point;",
    "typedef struct dev Dev;",
    "typedef uint32_t count_t;",
    "typedef uint32_t *count_ref_t;",
    "typedef uint32_t tick_f(void);",
    "typedef uint32_t (*tick_t)(void);",
    `typedef void (*call_cb_t)(${taken});`,
    "void hear(call_cb_t handler);",
  ].join("\n");
  const { syntax, context } = testAnalysisContextFor(
    `u32 tick() { return 1; }\n${declared}\nvoid t() {\n    hear(onCall);\n}\n`,
    { symbolTable: headerTable("c", header), cppMode: false },
  );
  return new CallbackAssignmentAnalyzer(context)
    .analyze(syntax)
    .map((error) => `${error.code} ${error.message.split(": ")[1]}`);
}

const READ_ONLY =
  "E0879 parameter 'given' is read-only, and the type's pointer is not const";
const MUT = "E0879 parameter 'given' is `mut`, and the type's pointer is const";
const COPIED = "E0879 parameter 'given' is `mut`, and the type takes a copy";

describe("CallbackAssignmentAnalyzer, a function in a C typedef's shape (ADR-071)", () => {
  it.each([
    ["a pointer to const", "const Point *where", []],
    ["a pointer it may write through", "Point *where", [READ_ONLY]],
    // The const after the `*` is the parameter's own
    ["a const pointer to it", "Point *const where", [READ_ONLY]],
  ])("takes a read-only struct as %s", (_case, taken, reported) => {
    expect(wired("void onCall(Point given) { }", taken)).toEqual(reported);
  });

  // ADR-045: the buffer a string or an array is returned through is C's first
  it.each(["string<8>", "u8[4]"])(
    "matches the parameter after the buffer a %s is returned through",
    (returned) => {
      const taken = "char *out, const Point *where";
      const reads = `${returned} onCall(Point given) { ${returned} r; return r; }`;
      const writes = reads.replace("(Point", "(mut Point");
      expect(wired(reads, taken)).toEqual([]);
      expect(wired(writes, taken)).toEqual([MUT]);
      // Control: a function returning nothing has no such buffer, so its one
      // parameter is `out`
      expect(wired("void onCall(Point given) { }", taken)).toEqual([READ_ONLY]);
    },
  );

  // An array of handles is an array of pointers: the const is its elements'
  it.each([
    ["Dev[2] given", "Dev *const *ports", []],
    ["Dev[2] given", "Dev *const ports[2]", []],
    ["Dev[2] given", "Dev **ports", [READ_ONLY]],
    ["mut Dev[2] given", "Dev **ports", []],
    ["mut Dev[2] given", "Dev *const *ports", [MUT]],
  ])("takes %s as %s", (declared, taken, reported) => {
    expect(wired(`void onCall(${declared}) { }`, taken)).toEqual(reported);
  });

  // ADR-006: a write to a `mut` parameter reaches the caller, and a copy
  // takes none there. A pointer to a function is a value too, however spelled
  it.each([
    ["u32 given", "uint32_t value"],
    ["u32 given", "count_t value"],
    ["Point given", "Point where"],
    ["Point given", "struct point where"],
    ["tick given", "uint32_t (*source)(void)"],
    ["tick given", "tick_t source"],
    ["tick given", "tick_f source"],
    ["tick given", "tick_f *source"],
  ])("takes %s where C copies %s, and no `mut` one", (declared, taken) => {
    expect(wired(`void onCall(${declared}) { }`, taken)).toEqual([]);
    expect(wired(`void onCall(mut ${declared}) { }`, taken)).toEqual([COPIED]);
  });

  it.each([
    // The pointer a typedef names is no copy
    ["mut u32 given", "count_ref_t value"],
    // A type no header the run read declares may be a pointer
    ["mut u32 given", "ticks_t value"],
    // One pointer more is a variable that holds a function
    ["mut tick given", "tick_t *source"],
  ])("says nothing of %s where C takes %s", (declared, taken) => {
    expect(wired(`void onCall(${declared}) { }`, taken)).toEqual([]);
  });
});
