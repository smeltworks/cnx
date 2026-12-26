/**
 * ADR-015: a struct or union a header nests with no tag is named by the text
 * its member's type spells it as, which its members are recorded under.
 */
import { describe, it, expect } from "vitest";
import AnonymousStructName from "../AnonymousStructName";
import type IAnonymousMemberSpelling from "../types/IAnonymousMemberSpelling";

/** A member `type name` with the declarator shape `shape` adds */
function member(
  type: string,
  name: string,
  shape: Partial<NonNullable<IAnonymousMemberSpelling["declarator"]>> = {},
): IAnonymousMemberSpelling {
  return {
    type,
    declarator: {
      name,
      pointerLevels: [],
      arrayDimensions: [],
      functionPointerParams: null,
      ...shape,
    },
  };
}

describe("AnonymousStructName.spell", () => {
  it("writes each member's declaration in the struct's keyword", () => {
    expect(
      AnonymousStructName.spell("struct", [
        member("uint32_t", "clock_hz"),
        member("uint32_t", "h_res"),
      ]),
    ).toBe("struct { uint32_t clock_hz; uint32_t h_res; }");
    expect(AnonymousStructName.spell("union", [member("uint8_t", "raw")])).toBe(
      "union { uint8_t raw; }",
    );
    expect(AnonymousStructName.spell("struct", [])).toBe("struct { }");
  });

  // Two structs whose members differ only in a length or a `*` are two
  // types, so they must not share a name and the fields recorded under it
  it("tells apart members that differ only in their declarator's shape", () => {
    const four = AnonymousStructName.spell("struct", [
      member("uint8_t", "buf", { arrayDimensions: [4] }),
    ]);
    const eight = AnonymousStructName.spell("struct", [
      member("uint8_t", "buf", { arrayDimensions: [8] }),
    ]);
    const pointer = AnonymousStructName.spell("struct", [
      member("uint8_t", "buf", { pointerLevels: [[]] }),
    ]);
    expect(four).toBe("struct { uint8_t buf[4]; }");
    expect(eight).toBe("struct { uint8_t buf[8]; }");
    expect(pointer).toBe("struct { uint8_t *buf; }");
  });

  it("writes a bit-field's width, a function pointer's parameters and an unnamed member", () => {
    expect(
      AnonymousStructName.spell("struct", [
        member("uint32_t", "flag", { bitWidth: 1 }),
        member("void", "notify", {
          pointerLevels: [[]],
          functionPointerParams: "int",
        }),
        { type: "union { uint8_t a; }", declarator: null },
      ]),
    ).toBe(
      "struct { uint32_t flag : 1; void (*notify)(int); union { uint8_t a; }; }",
    );
  });

  it("writes what a function pointer's function returns a pointer to", () => {
    expect(
      AnonymousStructName.spell("struct", [
        member("void", "handler_for", {
          pointerLevels: [[]],
          functionPointerParams: "int",
          returned: { before: "(*", after: ")(char)" },
        }),
      ]),
    ).toBe("struct { void (*(*handler_for)(int))(char); }");
  });
});

describe("AnonymousStructName.of", () => {
  it("reads the name a type spells and what stands outside it", () => {
    expect(AnonymousStructName.of("const struct { uint8_t a; } *")).toEqual({
      name: "struct { uint8_t a; }",
      outside: "const  *",
    });
    expect(AnonymousStructName.of("union { uint8_t a; }")).toEqual({
      name: "union { uint8_t a; }",
      outside: "",
    });
  });

  it("reads no name from a type with a tag or none", () => {
    expect(AnonymousStructName.of("uint8_t")).toBeNull();
    expect(AnonymousStructName.of("struct Point")).toBeNull();
  });
});

describe("AnonymousStructName.is", () => {
  it("is a struct's name only with nothing outside it", () => {
    expect(AnonymousStructName.is("struct { uint8_t a; }")).toBe(true);
    expect(AnonymousStructName.is("struct { uint8_t a; } *")).toBe(false);
    expect(AnonymousStructName.is("Point")).toBe(false);
  });
});

describe("AnonymousStructName.describe", () => {
  const unnamed = "struct { uint8_t a; }";

  it.each([
    ["a struct with a name", "Point", { kind: "field", name: "p" }, "'Point'"],
    ["a struct with no holder", unnamed, null, `'${unnamed}'`],
    [
      "a struct a field holds",
      unnamed,
      { kind: "field", name: "inner" },
      "the struct in field 'inner'",
    ],
    [
      "a struct a place holds",
      unnamed,
      { kind: "place", name: "rows[0]" },
      "the struct in 'rows[0]'",
    ],
  ] as const)("names %s", (_, name, holder, shown) => {
    expect(AnonymousStructName.describe(name, holder)).toBe(shown);
  });
});

describe("AnonymousStructName.outsideOf", () => {
  it.each([
    ["const struct { const char *name; } *", "const  *"],
    ["struct { void (*start)(void); }", ""],
    ["const uint8_t*", "const uint8_t*"],
  ])("reads what %s writes as its own", (cType, outside) => {
    expect(AnonymousStructName.outsideOf(cType)).toBe(outside);
  });
});
