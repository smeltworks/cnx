/**
 * GCC's `mode` attribute on a header's declaration: the compiler gives the
 * typedef it is written on the mode's type, which its specifiers do not
 * spell. avr-libc declares every `<stdint.h>` name so, and each was read as
 * the `unsigned int` or `int` its specifiers say.
 */
import { describe, it, expect } from "vitest";
import type { ParserRuleContext } from "antlr4ng";
import HeaderParser from "../../HeaderParser";
import CResolver from "../../../3-Declare/c/index";
import CppResolver from "../../../3-Declare/cpp/index";
import HeaderDeclarations from "../../../3-Declare/HeaderDeclarations";
import SymbolTable from "../../../3-Declare/SymbolTable";
import TypedefChain from "../../../../utils/TypedefChain";
import ModeAttribute from "../ModeAttribute";

const BYTE = "typedef unsigned int byte_t __attribute__((__mode__(__QI__)));";

describe("ModeAttribute.isWrittenIn", () => {
  it.each([
    ["behind the declarator", BYTE],
    ["among the specifiers", "typedef int __attribute__((mode(SI))) word_t;"],
    ["in front of them", "__attribute((mode(DI))) typedef int wide_t;"],
    [
      "behind another attribute of its list",
      "typedef int wide_t __attribute__((aligned(sizeof(int)), mode(DI)));",
    ],
    [
      "in a list of its own behind another",
      "typedef int half_t __attribute__((unused)) __attribute__((__mode__(__HI__)));",
    ],
    [
      "on a typedef of a struct whose member has none",
      "typedef struct { int a; } whole_t __attribute__((mode(SI)));",
    ],
  ])("finds the attribute %s", (_where, written) => {
    expect(ModeAttribute.isWrittenIn(written)).toBe(true);
  });

  // NEGATIVE CONTROL -- another attribute, a `mode` that is an operand, and
  // an attribute of a member inside the declaration's braces
  it.each([
    ["no attribute", "typedef unsigned int plain_t;"],
    ["another attribute", "typedef int lined_t __attribute__((aligned(4)));"],
    [
      "an attribute whose operand is named mode",
      "typedef int lined_t __attribute__((aligned(mode)));",
    ],
    [
      "a list that closes before the word",
      "typedef int mode __attribute__((unused));",
    ],
    ["a list that does not close", "typedef int open_t __attribute__((unused"],
    [
      "a member's attribute",
      "typedef struct { int a __attribute__((mode(QI))); } holder_t;",
    ],
    [
      "a member's attribute in a struct of a struct",
      "typedef struct { struct { int a __attribute__((mode(QI))); } in; } outer_t;",
    ],
  ])("finds none with %s", (_what, written) => {
    expect(ModeAttribute.isWrittenIn(written)).toBe(false);
  });
});

describe("ModeAttribute.standsOn", () => {
  it("reads a declaration that has no source text by its tokens", () => {
    const declaration = {
      start: null,
      stop: null,
      getText: () => BYTE,
    } as unknown as ParserRuleContext;
    expect(ModeAttribute.standsOn(declaration)).toBe(true);
  });
});

/** The symbol a header records for `name`, as a run declares it */
function recorded(language: "c" | "cpp", header: string, name: string) {
  const symbols =
    language === "c"
      ? CResolver.resolve(HeaderParser.parseC(header).syntax!, "h.h").symbols
      : CppResolver.resolve(HeaderParser.parseCpp(header).syntax!, "h.hpp")
          .symbols;
  return symbols.find((symbol) => symbol.name === name);
}

describe.each(["c", "cpp"] as const)(
  "a typedef of a %s header that a mode attribute types",
  (language) => {
    it("records no type, its specifiers spelling none it has", () => {
      const symbol = recorded(language, BYTE, "byte_t");
      expect(symbol).toMatchObject({ kind: "type", name: "byte_t" });
      expect(symbol).not.toHaveProperty("type");
    });

    it("records none for a pointer typedef either", () => {
      const symbol = recorded(
        language,
        "typedef int *near_t __attribute__((mode(SI)));",
        "near_t",
      );
      expect(symbol).toMatchObject({ kind: "type", name: "near_t" });
      expect(symbol).not.toHaveProperty("type");
    });

    // NEGATIVE CONTROL -- a typedef with another attribute, or none, records
    // the type its specifiers spell
    it.each([
      "typedef unsigned int plain_t;",
      "typedef unsigned int plain_t __attribute__((aligned(4)));",
    ])("records the spelled type of `%s`", (header) => {
      expect(recorded(language, header, "plain_t")).toMatchObject({
        kind: "type",
        type: "unsigned int",
      });
    });
  },
);

describe("a C++ alias that a mode attribute types", () => {
  it("records no type", () => {
    const symbol = recorded(
      "cpp",
      "using alias_t __attribute__((__mode__(__QI__))) = unsigned int;",
      "alias_t",
    );
    expect(symbol).toMatchObject({ kind: "type", name: "alias_t" });
    expect(symbol).not.toHaveProperty("type");
  });

  // NEGATIVE CONTROL
  it("records the type another alias names", () => {
    expect(
      recorded("cpp", "using alias_t = unsigned int;", "alias_t"),
    ).toMatchObject({ type: "unsigned int" });
  });
});

describe("a typedef chain through a typedef a mode attribute types", () => {
  const table = (): SymbolTable => {
    const symbols = new SymbolTable();
    symbols.addCSymbols(
      CResolver.resolve(
        HeaderParser.parseC(
          `${BYTE}\ntypedef byte_t level_t;\ntypedef unsigned int count_t;\ntypedef struct _dev Dev;\ntypedef Dev Device;`,
        ).syntax!,
        "h.h",
        symbols,
      ).symbols,
    );
    HeaderDeclarations.aliasTypedefChains(symbols);
    return symbols;
  };

  it("ends at the typedef, which names only itself", () => {
    expect(
      TypedefChain.of("level_t", table()).map((link) => link.type),
    ).toEqual(["byte_t"]);
    expect(TypedefChain.link("byte_t", table())).toBeNull();
  });

  // NEGATIVE CONTROL -- a typedef with no attribute is followed
  it("follows a typedef with no attribute to what it spells", () => {
    expect(
      TypedefChain.of("count_t", table()).map((link) => link.type),
    ).toEqual(["unsigned int"]);
  });

  it("still shares a struct's tag along a chain of typedefs", () => {
    expect(table().getStructTagForTypedef("Device")).toBe("_dev");
  });
});
