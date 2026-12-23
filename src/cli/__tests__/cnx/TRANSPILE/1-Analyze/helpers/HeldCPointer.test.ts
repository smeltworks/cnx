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
import ValuePositions from "../../../../../../cnx/TRANSPILE/1-Analyze/helpers/ValuePositions";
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
  for (const [argument] of ValuePositions.arguments(positions.sites)) {
    decided.push(HeldCPointer.of(held, argument));
  }
  return { held, decided, positions };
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
