import { describe, expect, it } from "vitest";

import FileExports from "../../../PARSE/4-Resolve/FileExports";
import ESourceLanguage from "../../../utils/types/ESourceLanguage";
import PublicInterface from "../PublicInterface";
import TestSourceSpan from "../../../types/__testUtils__/testSourceSpan";
import TestMembers from "../../../types/__testUtils__/testMembers";
import TestSymbolUtils from "../../../PARSE/3-Declare/cnx/__tests__/testSymbolUtils";
import type IBitmapSymbol from "../../../types/symbols/IBitmapSymbol";
import type IRegisterSymbol from "../../../types/symbols/IRegisterSymbol";
import type IStructSymbol from "../../../types/symbols/IStructSymbol";
import type TSymbol from "../../../types/symbols/TSymbol";
import TypeResolver from "../../../utils/TypeResolver";
import HeaderTestSymbols from "../__testUtils__/HeaderTestSymbols";
import type TType from "../../../types/TType";

/**
 * #1453: a register is part of the public interface, and its accessor block
 * is rendered into the header -- the only file a `#define` can be exported
 * from. Before this, `isHeaderVisible` excluded registers because no header
 * path emitted one, so a board file declaring the hardware wrote an empty
 * header and every consumer's `HW.CTRL` reached the C compiler undeclared.
 *
 * The closure has to follow a register's member types for the same reason a
 * public function's signature drags a private struct in (#1300): the accessor
 * casts to the member's type, so a private bitmap a public register names is
 * defined in the header or the header does not compile.
 */
const FILE = "hw.cnx";

const base = <K extends "register" | "bitmap">(
  kind: K,
  name: string,
  scopePath: string,
  visibility: "public" | "private",
) =>
  TestSymbolUtils.base({
    kind,
    name,
    scopePath,
    sourceFile: FILE,
    span: TestSourceSpan.at(1),
    sourceLanguage: ESourceLanguage.Cnx,
    visibility,
  });

const register = (
  name: string,
  scopePath: string,
  visibility: "public" | "private",
  bitmapType?: string,
): IRegisterSymbol => ({
  ...base("register", name, scopePath, visibility),
  registerType: "Peripheral",
  isParameterLayout: false,
  isHardwareLayout: false,
  addressExpr: null,
  baseAddress: 0x40000000n,
  members: TestMembers.asRegisterMembers(
    scopePath === "" ? name : `${scopePath}__${name}`,
    new Map([
      [
        "DR",
        {
          offset: {
            kind: "literal",
            digits: "0",
            text: "0x00",
            typeName: null,
          },
          offsetValue: 0x00n,
          type: TypeResolver.resolve(bitmapType ?? "u32"),
          access: "rw",
        },
      ],
    ]),
  ),
});

const bitmap = (
  name: string,
  scopePath: string,
  visibility: "public" | "private",
): IBitmapSymbol => ({
  ...base("bitmap", name, scopePath, visibility),
  backingType: "uint8_t",
  bitWidth: 8,
  declaredFieldBits: 8,
  repeatedFields: [],
  fields: TestMembers.asBitmapFields(
    scopePath === "" ? name : `${scopePath}__${name}`,
    new Map([["LED", { offset: 0, width: 1 }]]),
  ),
});

/** 1.4's order for structs that hold nothing declared below them: the file's */
const rankInOrder =
  (symbols: readonly TSymbol[]) =>
  (cName: string): number | undefined => {
    const at = symbols.findIndex(
      (symbol) => symbol.fullyQualifiedCName === cName,
    );
    return at === -1 ? undefined : at;
  };

/** The plan 2.2 makes from a file's symbols and what 1.4 found they export */
const planOf = (symbols: TSymbol[]) =>
  PublicInterface.planFor(
    symbols,
    FileExports.of(symbols, []),
    rankInOrder(symbols),
  );

const interfaceOf = (symbols: TSymbol[]): string[] =>
  planOf(symbols).declares.map((symbol) => symbol.fullyQualifiedCName);

describe("PublicInterface -- registers (#1453)", () => {
  it("counts a file-scope register toward the public interface", () => {
    expect(interfaceOf([register("HW", "", "public")])).toEqual(["HW"]);
  });

  it("counts a public scoped register, and not a private one", () => {
    expect(
      interfaceOf([
        register("R", "Board", "public"),
        register("Hidden", "Board", "private"),
      ]),
    ).toEqual(["Board__R"]);
  });

  it("drags a private bitmap into the header when a public register names it", () => {
    // The accessor is `(*(volatile Chip__Pins*)(...))`, so the header that
    // exports the register must define `Chip__Pins` or it does not compile.
    const pins = bitmap("Pins", "Chip", "private");
    const found = interfaceOf([
      pins,
      register("R", "Chip", "public", pins.fullyQualifiedCName),
    ]);
    expect(found).toContain("Chip__R");
    expect(found).toContain("Chip__Pins");
  });

  it("leaves a private bitmap out when only a private register names it", () => {
    const pins = bitmap("Pins", "Chip", "private");
    expect(
      interfaceOf([
        pins,
        register("Hidden", "Chip", "private", pins.fullyQualifiedCName),
      ]),
    ).toEqual([]);
  });

  // #1300: the .c leaves out what the header defines, by C name
  it("names what the header declares by C name", () => {
    const pins = bitmap("Pins", "Chip", "private");
    const plan = planOf([
      pins,
      register("R", "Chip", "public", pins.fullyQualifiedCName),
      register("Hidden", "Chip", "private"),
    ]);
    expect(plan.declaredCNames).toEqual(new Set(["Chip__R", "Chip__Pins"]));
  });

  // #1161, #1164: no header, so the .c includes none
  it("writes no header for a file whose symbols are all private", () => {
    const plan = planOf([register("Hidden", "Chip", "private")]);
    expect(plan.exists).toBe(false);
    expect(plan.declares).toEqual([]);
    expect(plan.declaredCNames).toEqual(new Set());
  });
});

/**
 * A variable whose type C cannot name is not declared in the header, so it
 * is not part of the interface: counting it wrote a header of include guards
 * alone for a file whose only public symbols were C++ template instances.
 */
describe("PublicInterface -- the order of the header's structs (ADR-030, #2275)", () => {
  const holding = (name: string, held: string[]): IStructSymbol => ({
    ...TestSymbolUtils.base({ kind: "struct", name, sourceFile: FILE }),
    fields: TestMembers.asStructFields(
      name,
      new Map(
        held.map((type) => [
          type.toLowerCase(),
          {
            type: { kind: "struct", name: type },
            isConst: false,
            isAtomic: false,
            overflowBehavior: "clamp",
            overflowBounds: null,
            isArray: false,
          },
        ]),
      ),
    ),
  });
  const counter = HeaderTestSymbols.variable("counter", {
    kind: "primitive",
    primitive: "u32",
  });
  // A scope declares its types in any order: `Mast` holds `Yard`, below it
  const symbols = [holding("Mast", ["Yard"]), counter, holding("Yard", [])];
  const declaredWith = (ranks: Record<string, number>): string[] =>
    PublicInterface.planFor(
      symbols,
      FileExports.of(symbols, []),
      (cName) => ranks[cName],
    ).declares.map((symbol) => symbol.name);

  it("puts each struct after every struct it holds, as 1.4 ranked them, and leaves every other symbol where it was", () => {
    expect(declaredWith({ Yard: 0, Mast: 1 })).toEqual([
      "Yard",
      "counter",
      "Mast",
    ]);
  });

  it("keeps the order of the file where no struct holds one below it", () => {
    expect(declaredWith({ Mast: 0, Yard: 1 })).toEqual([
      "Mast",
      "counter",
      "Yard",
    ]);
  });

  it("refuses a struct 1.4 did not rank", () => {
    expect(() => declaredWith({ Mast: 0 })).toThrow(
      "1.4 Resolve ordered every cnx struct, 'Yard' included",
    );
  });
});

describe("PublicInterface -- a private type named by a later part's export (#2275)", () => {
  const packet = (): IStructSymbol => ({
    ...TestSymbolUtils.base({
      kind: "struct",
      name: "Packet",
      sourceFile: FILE,
      span: TestSourceSpan.at(1),
      sourceLanguage: ESourceLanguage.Cnx,
      visibility: "private",
    }),
    fields: TestMembers.asStructFields("Chronometer__Packet", new Map()),
  });
  const later = (name: string, parameterType: TType): TSymbol => ({
    ...HeaderTestSymbols.function(name, parameterType),
    sourceFile: "later.cnx",
  });

  it("drags the private type into this file's header when a later part exports a signature naming it", () => {
    const symbol = packet();
    const plan = PublicInterface.planFor(
      [symbol],
      FileExports.of([symbol], []),
      rankInOrder([symbol]),
      [later("getId", { kind: "struct", name: "Packet" })],
    );

    expect(plan.declares.map((declared) => declared.name)).toContain("Packet");
    expect(plan.declaredCNames).toContain("Packet");
  });

  it("writes a header for the private type alone, with no export of this file's own", () => {
    const symbol = packet();
    const plan = PublicInterface.planFor(
      [symbol],
      FileExports.of([symbol], []),
      rankInOrder([symbol]),
      [later("getId", { kind: "struct", name: "Packet" })],
    );

    expect(plan.exists).toBe(true);
  });

  it("leaves the private type out when no later part's export names it", () => {
    const symbol = packet();
    const plan = planOf([symbol]);

    expect(plan.exists).toBe(false);
    expect(plan.declares).toEqual([]);
  });
});

describe("PublicInterface -- a variable C cannot name", () => {
  const external = (name: string): TType => ({ kind: "external", name });

  const declared = (types: Record<string, TType>): string[] =>
    planOf(
      Object.entries(types).map(([name, type]) =>
        HeaderTestSymbols.variable(name, type),
      ),
    ).declares.map((symbol) => symbol.name);

  // One name per arm, so a dropped arm leaves its name in the interface
  it.each(["std::vector<int>", "Vec<", "Vec>", "Lib::Data", "lib.Data"])(
    "leaves out a variable of %s",
    (name) => {
      expect(declared({ value: external(name) })).toEqual([]);
    },
  );

  it("keeps a sized string, which C writes as a char array", () => {
    expect(declared({ name: { kind: "string", capacity: 32 } })).toEqual([
      "name",
    ]);
  });

  it("keeps the variables C can name beside one it cannot", () => {
    expect(
      declared({
        cppData: external("Lib::Data"),
        regularData: { kind: "struct", name: "MyStruct" },
        count: { kind: "primitive", primitive: "u32" },
      }),
    ).toEqual(["regularData", "count"]);
  });

  // A file that includes this one reaches the files this one includes
  // through its header, so the header is written though it declares nothing
  it("still makes the file write a header", () => {
    const plan = planOf([
      HeaderTestSymbols.variable("sizedBuffer", external("Buffer<256, 16>")),
    ]);
    expect(plan.exists).toBe(true);
    expect(plan.declares).toEqual([]);
  });
});

describe("PublicInterface: whether a file writes a header (ADR-030)", () => {
  const INCLUDES_BASE = [{ path: "/project/base.cnx" }];
  const main = HeaderTestSymbols.function("main", {
    kind: "primitive",
    primitive: "u32",
  });

  it("writes a header for a relay, which declares nothing and gives what it includes", () => {
    const plan = PublicInterface.planFor(
      [],
      FileExports.of([], INCLUDES_BASE),
      rankInOrder([]),
    );
    expect([plan.exists, plan.declares]).toEqual([true, []]);
  });

  it("writes no header for a file that gives nothing, though it includes a cnx file", () => {
    // Its top-level main makes it a program, which is not a relay (ADR-010)
    const plan = PublicInterface.planFor(
      [main],
      FileExports.of([main], INCLUDES_BASE),
      rankInOrder([main]),
    );
    expect([plan.exists, plan.declares]).toEqual([false, []]);
  });
});
