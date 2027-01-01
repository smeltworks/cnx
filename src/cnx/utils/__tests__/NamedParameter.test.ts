/**
 * ADR-029: a parameter of a C parameter list declared under a name cnx gives
 * it, as the function cnx writes in the type a place takes declares each
 * parameter the place's list does.
 */
import { describe, expect, it } from "vitest";

import NamedParameter from "../NamedParameter";

describe("NamedParameter.of", () => {
  it.each([
    ["unsigned int count", "unsigned int given"],
    ["uint32_t", "uint32_t given"],
    ["const char *text", "const char* given"],
    ["const char*", "const char* given"],
    ["struct Dev * const dev", "struct Dev* const given"],
    ["Widget &widget", "Widget& given"],
  ])("names a parameter with no brackets, %s", (written, declared) => {
    expect(NamedParameter.of(written, "given")).toBe(declared);
  });

  it.each([
    ["const uint8_t bytes[4]", "const uint8_t given[4]"],
    ["uint8_t [4]", "uint8_t given[4]"],
    ["const uint8_t grid[4][8]", "const uint8_t given[4][8]"],
  ])("names an array before its sizes, %s", (written, declared) => {
    expect(NamedParameter.of(written, "given")).toBe(declared);
  });

  it.each([
    ["void (*done)(void)", "void (*given)(void)"],
    ["void (*)(void)", "void (*given)(void)"],
    ["void (* const done)(uint8_t code)", "void (*const given)(uint8_t code)"],
    ["int32_t (*rows)[4]", "int32_t (*given)[4]"],
  ])(
    "names a declarator of one pointer in parentheses, %s",
    (written, declared) => {
      expect(NamedParameter.of(written, "given")).toBe(declared);
    },
  );

  it.each([
    ["C's ellipsis", "..."],
    ["an ellipsis among spaces", " ... "],
    ["a pointer to a pointer to a function", "void (**slots)(void)"],
    ["a function that returns a pointer to one", "void (*(*pick)(int))(char)"],
    ["parentheses that hold no pointer", "__typeof__(int) hour"],
    ["parentheses that never close", "void (*done"],
  ])("finds no one place for a name in %s", (_shape, written) => {
    expect(NamedParameter.of(written, "given")).toBeNull();
  });
});
