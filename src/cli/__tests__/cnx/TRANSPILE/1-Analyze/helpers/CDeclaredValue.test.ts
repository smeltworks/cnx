/**
 * What a header declares a value as, followed through each field, element and
 * call. Each case runs 1.2 to 1.4 on a real header.
 */
import { describe, expect, it } from "vitest";
import HeaderParser from "../../../../../../cnx/PARSE/2-Parse/HeaderParser";
import CResolver from "../../../../../../cnx/PARSE/3-Declare/c/index";
import CppResolver from "../../../../../../cnx/PARSE/3-Declare/cpp/index";
import SymbolTable from "../../../../../../cnx/PARSE/3-Declare/SymbolTable";
import CDeclaredValue from "../../../../../../cnx/TRANSPILE/1-Analyze/helpers/CDeclaredValue";
import HeldCPointer from "../../../../../../cnx/TRANSPILE/1-Analyze/helpers/HeldCPointer";
import ArgumentSites from "../../../../../../cnx/TRANSPILE/1-Analyze/helpers/ArgumentSites";
import ValuePositions from "../../../../../../cnx/TRANSPILE/1-Analyze/helpers/ValuePositions";
import testAnalysisContextFor from "../testAnalysisContextFor";

const C_HEADER = [
  "typedef unsigned char uint8_t;",
  "typedef uint8_t mac_t[6];",
  "typedef const mac_t fixed_mac_t;",
  "typedef uint8_t *(*getter_t)(int);",
  "struct tagged { uint8_t few[2]; };",
  "typedef struct {",
  "  mac_t mac; getter_t get; struct { uint8_t *in; } nest;",
  "  struct tagged tag; volatile uint8_t cells[2][8]; uint8_t count;",
  "} box_t;",
  "enum { SLOTS = 4 };",
  "extern mac_t mac;",
  "extern const mac_t const_mac;",
  "extern fixed_mac_t fixed_mac;",
  "extern uint8_t *pair[2];",
  "extern box_t box;",
  "extern box_t boxes[3];",
  "extern box_t **deep;",
  "extern const box_t *held;",
  "extern uint8_t *data;",
  "extern uint8_t number;",
  "uint8_t *data_get(void);",
  "void send(const uint8_t bytes[8]);",
].join("\n");

const CPP_HEADER = [
  "typedef unsigned char uint8_t;",
  "template <typename T> class Cells { public: T *data(); };",
  "class Radio {",
  "public:",
  "  uint8_t *data(); Radio &self(); uint8_t *raw; uint8_t count;",
  "};",
  "enum { SLOTS = 4 };",
  "extern Radio radio;",
  "extern Cells<uint8_t> cells;",
  "uint8_t *same(int value);",
  "uint8_t *same(float value);",
  "uint8_t *differs(int value);",
  "Radio *differs(float value);",
  "void send(const uint8_t bytes[8]);",
].join("\n");

/** The first argument of the call `send(<value>)`, and what judges it */
function argumentOf(value: string, cppMode: boolean) {
  const symbolTable = new SymbolTable();
  if (cppMode) {
    const { syntax } = HeaderParser.parseCpp(CPP_HEADER);
    symbolTable.addCppSymbols(
      CppResolver.resolve(syntax!, "api.hpp", symbolTable).symbols,
    );
  } else {
    const { syntax } = HeaderParser.parseC(C_HEADER);
    symbolTable.addCSymbols(
      CResolver.resolve(syntax!, "api.h", symbolTable).symbols,
    );
  }
  const { syntax, context } = testAnalysisContextFor(
    `void t(u32 count) {\n    u8[8] own <- [0*];\n    send(${value});\n}`,
    { symbolTable, cppMode },
  );
  const positions = ValuePositions.of(syntax, context);
  const [argument] = [...ArgumentSites.of(positions.sites)]
    .map(([written]) => written)
    .filter((written) => written.written === value);
  return { argument, context };
}

function declaredAs(value: string, cppMode: boolean): string | null {
  const { argument, context } = argumentOf(value, cppMode);
  const declared = CDeclaredValue.of(argument, context);
  return (
    declared &&
    `${declared.type}${declared.dimensions.map((size) => `[${size}]`).join("")}`
  );
}

describe("CDeclaredValue.of, a C header's", () => {
  it.each([
    ["a pointer", "data", "uint8_t*"],
    ["a pointer in brackets", "(data)", "uint8_t*"],
    ["what a pointer points to", "data[0]", "uint8_t"],
    ["a bit of a number", "number[0]", "bool"],
    ["bits of a number", "number[0, 4]", "uint8_t"],
    ["an array typedef", "mac", "uint8_t[6]"],
    ["an element of an array typedef", "mac[1]", "uint8_t"],
    ["an array of pointers", "pair", "uint8_t*[2]"],
    ["a slice of an array of pointers, no pointer", "pair[0, 2]", null],
    ["a slice behind a pointer", "data[0, 2]", null],
    ["a struct's field of an array typedef", "box.mac", "uint8_t[6]"],
    ["a row of an array field", "box.cells[1]", "volatile uint8_t[8]"],
    ["a field of a struct a tag names", "box.tag.few", "uint8_t[2]"],
    ["a field of a struct without a name", "box.nest.in", "uint8_t*"],
    ["a call through a field", "box.get(1)", "uint8_t*"],
    ["an element of an array of structs", "boxes[1].count", "uint8_t"],
    ["a field behind two pointers", "deep[1].count", "uint8_t"],
    ["an array behind a pointer to const", "held.mac", "const uint8_t[6]"],
    ["a number behind a pointer to const", "held.count", "const uint8_t"],
    ["a pointer behind a pointer to const", "held.nest.in", "uint8_t*"],
    ["a call", "data_get()", "uint8_t*"],
    ["a function that is not called", "data_get", null],
    ["an enum constant", "SLOTS", null],
    ["an operator's result, no pointer", "data + 1", "int"],
    ["a cnx array", "own", "uint8_t[8]"],
    ["a cnx number", "count", "uint32_t"],
  ])("reads %s, %s", (_what, value, expected) => {
    expect(declaredAs(value, false)).toBe(expected);
  });
});

describe("CDeclaredValue.of, a C++ header's", () => {
  it.each([
    ["a method's result", "radio.data()", "uint8_t*"],
    ["a field of what a method refers to", "radio.self().raw", "uint8_t*"],
    ["a function whose overloads agree", "same(1)", "uint8_t*"],
    ["a function whose overloads differ", "differs(1)", null],
    ["a template's method", "cells.data()", null],
  ])("reads %s, %s", (_what, value, expected) => {
    expect(declaredAs(value, true)).toBe(expected);
  });
});

describe("HeldCPointer.parameterFor, a C++ header's", () => {
  it.each([
    ["a method's pointer", "radio.data()", "uint8_t*"],
    [
      "a template's method, which the compiler judges",
      "cells.data()",
      "uint8_t*",
    ],
    ["an overload set, which the compiler judges", "differs(1)", "uint8_t*"],
    ["a number", "radio.count", "uint8_t"],
    ["an enum constant", "SLOTS", "uint8_t"],
    ["an operator's result", "radio.raw + 1", "uint8_t"],
  ])("passes for %s, %s, the type %s", (_what, value, expected) => {
    const { argument, context } = argumentOf(value, true);
    const send = context.symbolTable.getCppSymbol("send");
    if (send?.kind !== "function") throw new Error("no send");
    expect(
      HeldCPointer.parameterFor(send.parameters![0], argument, context).type,
    ).toBe(expected);
  });
});
