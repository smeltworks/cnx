/**
 * #2776 review: 2.1 decides once, for each argument, the C pointer C holds
 * it as, and E0895 and 2.2's `&` both read that answer. Each case below is
 * one way a value comes to be held as a pointer, or one way it is not, and
 * each runs 1.2 to 1.4 on a real header, so a decision that stops asking the
 * program fails here.
 */
import { describe, expect, it } from "vitest";
import HeaderParser from "../../../../../../cnx/PARSE/2-Parse/HeaderParser";
import CResolver from "../../../../../../cnx/PARSE/3-Declare/c/index";
import SymbolTable from "../../../../../../cnx/PARSE/3-Declare/SymbolTable";
import HeldCPointer from "../../../../../../cnx/TRANSPILE/1-Analyze/helpers/HeldCPointer";
import ArgumentSites from "../../../../../../cnx/TRANSPILE/1-Analyze/helpers/ArgumentSites";
import ValuePositions from "../../../../../../cnx/TRANSPILE/1-Analyze/helpers/ValuePositions";
import CPointerParameter from "../../../../../../cnx/utils/CPointerParameter";
import type IHeldCPointer from "../../../../../../cnx/types/IHeldCPointer";
import testAnalysisContextFor from "../testAnalysisContextFor";

const HEADER = [
  "typedef unsigned char uint8_t;",
  "typedef int int32_t;",
  "typedef struct Dev Dev;",
  "typedef struct { int32_t x; } Point;",
  "typedef struct Spot *SpotRef;",
  "typedef uint8_t Handler(int32_t);",
  "typedef uint8_t (*HandlerPointer)(int32_t);",
  "extern Dev *shared_dev;",
  "Dev *dev_open(void);",
  "Point *point_open(void);",
  "SpotRef spot_open(void);",
  "uint8_t twice(int32_t value);",
  "void take(void *any);",
  "enum { SLOTS = 4 };",
  "typedef const uint8_t *Bytes;",
  "typedef struct { uint8_t *raw; } Inner;",
  "typedef struct {",
  "  uint8_t *data; int32_t size; uint8_t few[2]; uint8_t eight[8];",
  "  int32_t wide[8]; uint8_t cells[2][8]; uint8_t *(*get)(void); Inner inner;",
  "  const uint8_t *fixed; volatile uint8_t *port;",
  "} Box;",
  "typedef const Box *BoxRef;",
  "extern BoxRef shared_ref;",
  "extern Bytes shared_fixed;",
  "extern Box *shared_box;",
  "extern uint8_t *shared_bytes;",
  "extern uint8_t *shared_rows[2];",
  "extern uint8_t **shared_slot;",
  "extern uint8_t shared_array[8];",
  "uint8_t *bytes_get(void);",
  "const uint8_t *fixed_get(void);",
  "Box *box_get(void);",
  "void send(const uint8_t bytes[8]);",
  "void open(uint8_t bytes[]);",
  "void name(const char text[8]);",
  "void rows(const uint8_t cells[2][3]);",
  "void slots(uint8_t *const items[2]);",
].join("\n");

/**
 * Each argument's held C pointer, in source order, for the calls `body`
 * makes inside `void t(<parameters>)`
 */
function heldIn(parameters: string, body: readonly string[]) {
  const symbolTable = new SymbolTable();
  symbolTable.addCSymbols(
    CResolver.resolve(HeaderParser.parseC(HEADER).syntax!, "api.h", symbolTable)
      .symbols,
  );
  const source = [
    "struct Holder {",
    "    Dev device;",
    "}",
    `void t(${parameters}) {`,
    ...body.map((line) => `    ${line}`),
    "}",
  ].join("\n");
  const { syntax, context } = testAnalysisContextFor(source, {
    symbolTable,
    cppMode: false,
  });
  const positions = ValuePositions.of(syntax, context);
  const held = HeldCPointer.ofArguments(positions.sites, context);
  const decided: (IHeldCPointer | null)[] = [];
  for (const [argument] of ArgumentSites.of(positions.sites)) {
    decided.push(HeldCPointer.of(held, argument));
  }
  return { held, decided, positions, context };
}

/** The parameter the one argument of `call` is passed for, as C takes it */
function parameterOf(call: string) {
  const { positions, context } = heldIn("u32 count", [call]);
  const [[argument]] = [...ArgumentSites.of(positions.sites)];
  const callee = context.symbolTable.getCSymbol(call.split("(")[0]);
  if (callee?.kind !== "function") throw new Error(`no function for ${call}`);
  return HeldCPointer.parameterFor(callee.parameters![0], argument, context);
}

describe("HeldCPointer (#2776 review)", () => {
  it("holds a handle one pointer deep, though its C type spells none", () => {
    const { decided } = heldIn("Dev given, Holder holder", [
      "Dev[2] devices <- [dev_open(), dev_open()];",
      "take(given);",
      "take(devices[0]);",
      "take(holder.device);",
    ]);
    expect(decided).toEqual([
      { cType: "Dev", depth: 1 },
      { cType: "Dev", depth: 1 },
      { cType: "Dev", depth: 1 },
    ]);
  });

  it("holds a variable C holds through a pointer, though cnx spells its type without one (ADR-046)", () => {
    const { decided } = heldIn("", [
      "mut Point p <- point_open();",
      "take(p);",
    ]);
    expect(decided).toEqual([{ cType: "Point", depth: 1 }]);
  });

  it("holds a header's pointer variable as deep as its type spells", () => {
    const { decided } = heldIn("", ["take(shared_dev);"]);
    expect(decided).toEqual([{ cType: "Dev*", depth: 1 }]);
  });

  it("holds a typedef of a pointer as deep as the typedef spells", () => {
    const { decided } = heldIn("", [
      "mut SpotRef s <- spot_open();",
      "take(s);",
    ]);
    expect(decided).toEqual([{ cType: "SpotRef", depth: 1 }]);
  });

  it("holds a parameter of a C function type one pointer deep, and a typedef of a function pointer as its typedef spells", () => {
    const { decided } = heldIn("mut Handler handler, HandlerPointer pointer", [
      "take(handler);",
      "take(pointer);",
    ]);
    expect(decided).toEqual([
      { cType: "Handler", depth: 1 },
      { cType: "HandlerPointer", depth: 1 },
    ]);
  });

  it("holds a cstring as C's const char pointer", () => {
    const { decided } = heldIn("cstring text", ["take(text);"]);
    expect(decided).toEqual([{ cType: "const char*", depth: 1 }]);
  });

  it("holds no pointer for a number, a whole array, a literal and a struct C holds by value", () => {
    const { decided } = heldIn("u32 count, cstring[2] names", [
      "Point point <- { x: 1 };",
      "take(count);",
      "take(names);",
      "take(5);",
      'take("text");',
      "take(point);",
    ]);
    expect(decided).toEqual([null, null, null, null, null]);
  });

  it("holds no pointer for a C function's own name, whose address is no pointer deeper", () => {
    const { decided } = heldIn("", ["take(twice);"]);
    expect(decided).toEqual([null]);
  });

  it("reads an argument through its parentheses, as 2.2 asks for it", () => {
    const { decided } = heldIn("", ["mut Dev d <- dev_open();", "take((d));"]);
    expect(decided).toEqual([{ cType: "Dev", depth: 1 }]);
  });

  it("decides arguments alone, and refuses a value it did not decide", () => {
    const { held, positions } = heldIn("", [
      "mut Dev d <- dev_open();",
      "take(d);",
    ]);
    const initializer = [...positions.sites.keys()].find(
      (value) => !held.has(value),
    );
    expect(held.size).toBe(1);
    expect(initializer).toBeDefined();
    expect(() => HeldCPointer.of(held, initializer!)).toThrow(
      "2.1 decided every argument's held C pointer",
    );
  });
});

describe("HeldCPointer.parameterFor", () => {
  it.each([
    ["a header's pointer", "send(shared_bytes);", "uint8_t*", true],
    ["a call that gives one", "send(bytes_get());", "uint8_t*", true],
    ["a field behind a pointer", "send(shared_box.data);", "uint8_t*", true],
    ["an element", "send(shared_rows[1]);", "uint8_t*", true],
    ["an element behind a pointer", "send(shared_slot[1]);", "uint8_t*", true],
    ["a field through a typedef", "send(shared_ref.data);", "uint8_t*", true],
    ["a field of a field", "send(shared_box.inner.raw);", "uint8_t*", true],
    ["a call through a field", "send(shared_box.get());", "uint8_t*", true],
    ["a field of a call's", "send(box_get().data);", "uint8_t*", true],
    ["an array behind a pointer", "send(shared_box.eight);", "uint8_t*", true],
    ["a row behind a pointer", "send(shared_box.cells[1]);", "uint8_t*", true],
    ["one of any length", "open(shared_box.few);", "uint8_t*", false],
    ["a pointer to another type", "send(point_open());", "uint8_t*", true],
    ["one in parentheses", "send((shared_bytes));", "uint8_t*", true],
    [
      "a ternary of two",
      "send((count = 1) ? shared_bytes : bytes_get());",
      "uint8_t*",
      true,
    ],
    [
      "a ternary with an array of the shape",
      "send((count = 1) ? shared_bytes : shared_array);",
      "uint8_t*",
      true,
    ],
    ["one for a mutable array", "open(shared_bytes);", "uint8_t*", false],
    ["one to pointers", "slots(shared_slot);", "uint8_t**", false],
  ])(
    "gives %s the pointer an array parameter is in C",
    (_what, call, type, isConst) => {
      expect(parameterOf(call)).toMatchObject({
        type,
        isConst,
        isArray: false,
        arrayDimensions: undefined,
      });
    },
  );

  it.each([
    ["a whole array", "send(shared_array);"],
    ["a number", "send(count);"],
    ["a literal", "send(5);"],
    ["a list", "send([0*]);"],
    ["a header function's number", "send(twice(1));"],
    ["a ternary with a number", "send((count = 1) ? shared_bytes : 5);"],
    ["a header's enum constant", "send(SLOTS);"],
    ["a number behind a pointer", "send(shared_box.size);"],
    ["a number a pointer points to", "send(shared_bytes[0]);"],
    ["a bit of one", "send(shared_bytes[0, 4]);"],
    ["a short array behind a pointer", "send(shared_box.few);"],
    ["an array of another type behind one", "send(shared_box.wide);"],
    ["rows behind a pointer", "send(shared_box.cells);"],
    ["a struct behind a pointer", "send(shared_box.inner);"],
    ["a function", "send(bytes_get);"],
    ["a pointer and an offset", "send(shared_bytes + 1);"],
    [
      "a ternary with a short array",
      "send((count = 1) ? shared_bytes : shared_box.few);",
    ],
    [
      "a ternary with an array, where the callee writes",
      "open((count = 1) ? shared_bytes : shared_array);",
    ],
    ["a pointer for rows", "rows(shared_bytes);"],
    ["one whose address a field would be", "slots(shared_box.data);"],
    ["a pointer whose address would be it", "slots(shared_bytes);"],
    ["a pointer for text, which ADR-045 passes", "name(shared_bytes);"],
  ])("leaves %s the array its header declares", (_what, call) => {
    expect(parameterOf(call).isArray).toBe(true);
  });
});

/** The pointers the one argument of `call` hands C, and what each loses */
function passedBy(call: string) {
  const { positions, context } = heldIn("u32 count", [call]);
  const [[argument]] = [...ArgumentSites.of(positions.sites)];
  const callee = context.symbolTable.getCSymbol(call.split("(")[0]);
  if (callee?.kind !== "function") throw new Error(`no function for ${call}`);
  return HeldCPointer.passedForArray(argument, context).map((passed) => [
    passed.value.written,
    passed.held.cType,
    CPointerParameter.lostQualifier(
      passed.held.cType,
      callee.parameters![0],
      context,
    ),
  ]);
}

describe("HeldCPointer.passedForArray", () => {
  it.each([
    ["open(shared_bytes);", [["shared_bytes", "uint8_t*", null]]],
    ["open(shared_fixed);", [["shared_fixed", "Bytes", "const"]]],
    ["send(shared_fixed);", [["shared_fixed", "Bytes", null]]],
    ["open(fixed_get());", [["fixed_get()", "const uint8_t*", "const"]]],
    [
      "open(shared_box.fixed);",
      [["shared_box.fixed", "const uint8_t*", "const"]],
    ],
    [
      "open(shared_ref.eight);",
      [["shared_ref.eight", "const uint8_t*", "const"]],
    ],
    ["open(shared_ref.data);", [["shared_ref.data", "uint8_t*", null]]],
    [
      "send(shared_box.port);",
      [["shared_box.port", "volatile uint8_t*", "volatile"]],
    ],
    [
      "open((count = 1) ? shared_bytes : shared_fixed);",
      [
        ["shared_bytes", "uint8_t*", null],
        ["shared_fixed", "Bytes", "const"],
      ],
    ],
    ["slots(shared_slot);", [["shared_slot", "uint8_t**", null]]],
  ])("reads each pointer %s passes, and what it loses", (call, expected) => {
    expect(passedBy(call)).toEqual(expected);
  });
});
