/**
 * Unit tests for TSymbolInfoAdapter.
 * Tests conversion from TSymbol[] to ISymbolInfo interface for CodeGenerator.
 *
 * ADR-055 Phase 5: These tests verify that the adapter correctly converts
 * discriminated union symbols into the flat map format expected by CodeGenerator.
 */

import { describe, expect, it } from "vitest";
import TSymbolInfoAdapter from "../adapters/TSymbolInfoAdapter";
import ESourceLanguage from "../../../../utils/types/ESourceLanguage";
import IBitmapSymbol from "../../../../types/symbols/IBitmapSymbol";
import IEnumSymbol from "../../../../types/symbols/IEnumSymbol";
import IStructSymbol from "../../../../types/symbols/IStructSymbol";
import IRegisterSymbol from "../../../../types/symbols/IRegisterSymbol";
import IVariableSymbol from "../../../../types/symbols/IVariableSymbol";
import IFunctionSymbol from "../../../../types/symbols/IFunctionSymbol";
import TypeResolver from "../../../../utils/TypeResolver";
import TestScopeUtils from "./testUtils";
import TestSymbolUtils from "./testSymbolUtils";
import TestSourceSpan from "../../../../types/__testUtils__/testSourceSpan";
import TestEnumMembers from "../../../../types/__testUtils__/testEnumMembers";
import TestMembers from "../../../../types/__testUtils__/testMembers";

describe("TSymbolInfoAdapter", () => {
  // Reset global scope between tests to avoid state pollution

  describe("convert structs", () => {
    it("should populate knownStructs set", () => {
      const struct: IStructSymbol = {
        ...TestSymbolUtils.base({
          kind: "struct",
          name: "Point",
          scopePath: "",
          sourceFile: "test.cnx",
          span: TestSourceSpan.at(1),
          sourceLanguage: ESourceLanguage.Cnx,
          visibility: "public",
        }),
        fields: TestMembers.asStructFields(
          "Point",
          new Map([
            [
              "x",
              {
                name: "x",
                type: TypeResolver.resolve("i32"),
                isArray: false,
                isConst: false,
                isAtomic: false,
                isVolatile: false,
                overflowBehavior: "clamp",
                overflowBounds: null,
              },
            ],
            [
              "y",
              {
                name: "y",
                type: TypeResolver.resolve("i32"),
                isArray: false,
                isConst: false,
                isAtomic: false,
                isVolatile: false,
                overflowBehavior: "clamp",
                overflowBounds: null,
              },
            ],
          ]),
        ),
      };

      const info = TSymbolInfoAdapter.convert([struct]);

      expect(info.knownStructs.has("Point")).toBe(true);
    });

    it("should populate structFields map", () => {
      const struct: IStructSymbol = {
        ...TestSymbolUtils.base({
          kind: "struct",
          name: "Point",
          scopePath: "",
          sourceFile: "test.cnx",
          span: TestSourceSpan.at(1),
          sourceLanguage: ESourceLanguage.Cnx,
          visibility: "public",
        }),
        fields: TestMembers.asStructFields(
          "Point",
          new Map([
            [
              "x",
              {
                name: "x",
                type: TypeResolver.resolve("i32"),
                isArray: false,
                isConst: false,
                isAtomic: false,
                isVolatile: false,
                overflowBehavior: "clamp",
                overflowBounds: null,
              },
            ],
            [
              "y",
              {
                name: "y",
                type: TypeResolver.resolve("f32"),
                isArray: false,
                isConst: false,
                isAtomic: false,
                isVolatile: false,
                overflowBehavior: "clamp",
                overflowBounds: null,
              },
            ],
          ]),
        ),
      };

      const info = TSymbolInfoAdapter.convert([struct]);

      expect(info.structFields.get("Point")?.get("x")).toBe("i32");
      expect(info.structFields.get("Point")?.get("y")).toBe("f32");
    });

    it("should populate structFieldArrays for array fields", () => {
      const struct: IStructSymbol = {
        ...TestSymbolUtils.base({
          kind: "struct",
          name: "Buffer",
          scopePath: "",
          sourceFile: "test.cnx",
          span: TestSourceSpan.at(1),
          sourceLanguage: ESourceLanguage.Cnx,
          visibility: "public",
        }),
        fields: TestMembers.asStructFields(
          "Buffer",
          new Map([
            [
              "data",
              {
                name: "data",
                type: TypeResolver.resolve("u8"),
                isArray: true,
                isConst: false,
                isAtomic: false,
                isVolatile: false,
                overflowBehavior: "clamp",
                overflowBounds: null,
                dimensions: [256],
              },
            ],
            [
              "size",
              {
                name: "size",
                type: TypeResolver.resolve("u32"),
                isArray: false,
                isConst: false,
                isAtomic: false,
                isVolatile: false,
                overflowBehavior: "clamp",
                overflowBounds: null,
              },
            ],
          ]),
        ),
      };

      const info = TSymbolInfoAdapter.convert([struct]);

      expect(info.structFieldArrays.get("Buffer")?.has("data")).toBe(true);
      expect(info.structFieldArrays.get("Buffer")?.has("size")).toBe(false);
    });

    it("should populate structFieldDimensions for array fields", () => {
      const struct: IStructSymbol = {
        ...TestSymbolUtils.base({
          kind: "struct",
          name: "Matrix",
          scopePath: "",
          sourceFile: "test.cnx",
          span: TestSourceSpan.at(1),
          sourceLanguage: ESourceLanguage.Cnx,
          visibility: "public",
        }),
        fields: TestMembers.asStructFields(
          "Matrix",
          new Map([
            [
              "values",
              {
                name: "values",
                type: TypeResolver.resolve("f32"),
                isArray: true,
                isConst: false,
                isAtomic: false,
                isVolatile: false,
                overflowBehavior: "clamp",
                overflowBounds: null,
                dimensions: [4, 4],
              },
            ],
          ]),
        ),
      };

      const info = TSymbolInfoAdapter.convert([struct]);

      expect(info.structFieldDimensions.get("Matrix")?.get("values")).toEqual([
        4, 4,
      ]);
    });
  });

  describe("convert enums", () => {
    it("should populate knownEnums set", () => {
      const enumSym: IEnumSymbol = {
        ...TestSymbolUtils.base({
          kind: "enum",
          name: "Color",
          scopePath: "",
          sourceFile: "test.cnx",
          span: TestSourceSpan.at(1),
          sourceLanguage: ESourceLanguage.Cnx,
          visibility: "public",
        }),
        members: TestEnumMembers.of("Color", { Red: 0, Green: 1, Blue: 2 }),
      };

      const info = TSymbolInfoAdapter.convert([enumSym]);

      expect(info.knownEnums.has("Color")).toBe(true);
    });

    it("should populate enumMembers map", () => {
      const enumSym: IEnumSymbol = {
        ...TestSymbolUtils.base({
          kind: "enum",
          name: "Priority",
          scopePath: "",
          sourceFile: "test.cnx",
          span: TestSourceSpan.at(1),
          sourceLanguage: ESourceLanguage.Cnx,
          visibility: "public",
        }),
        members: TestEnumMembers.of("Priority", { LOW: 0, MEDIUM: 1, HIGH: 2 }),
      };

      const info = TSymbolInfoAdapter.convert([enumSym]);

      expect(info.enumMembers.get("Priority")?.get("LOW")).toBe(0);
      expect(info.enumMembers.get("Priority")?.get("MEDIUM")).toBe(1);
      expect(info.enumMembers.get("Priority")?.get("HIGH")).toBe(2);
    });
  });

  // #2583: what an enum-typed bitmap field's rule (E0951) and every clamp
  // into the enum ask of it
  describe("enum value ranges", () => {
    const rangeOf = (values: Record<string, number>) => {
      const enumSym: IEnumSymbol = {
        ...TestSymbolUtils.base({
          kind: "enum",
          name: "Mode",
          scopePath: "",
          sourceFile: "test.cnx",
          span: TestSourceSpan.at(1),
          sourceLanguage: ESourceLanguage.Cnx,
          visibility: "public",
        }),
        members: TestEnumMembers.of("Mode", values),
      };
      return TSymbolInfoAdapter.convert([enumSym]).enumValueRanges.get("Mode");
    };

    it("measures a one-member enum at one bit, the fewest any enum takes", () => {
      expect(rangeOf({ ONLY: 0 })?.bits).toBe(1);
    });

    it("measures an enum at the bits its highest value needs", () => {
      expect(rangeOf({ A: 0, B: 4 })?.bits).toBe(3);
    });

    it("has no gap when the values run 0 through the highest", () => {
      expect(rangeOf({ A: 0, B: 1, C: 2, D: 3 })).toEqual({
        lowest: 0,
        highest: 3,
        runs: [{ first: 0, last: 3 }],
        tableLength: 2,
        bits: 2,
      });
    });

    it("has a gap when a value below the highest is missing", () => {
      expect(rangeOf({ A: 0, B: 1, D: 3 })).toEqual({
        lowest: 0,
        highest: 3,
        runs: [
          { first: 0, last: 1 },
          { first: 3, last: 3 },
        ],
        tableLength: 4,
        bits: 2,
      });
    });

    it("has no gap between the lowest and highest values when they do not start at 0", () => {
      expect(rangeOf({ First: 1, Second: 2 })).toEqual({
        lowest: 1,
        highest: 2,
        runs: [{ first: 1, last: 2 }],
        tableLength: 2,
        bits: 2,
      });
    });

    it("splits values declared out of order into runs, lowest first", () => {
      expect(rangeOf({ Nine: 9, One: 1, Five: 5, Four: 4 })?.runs).toEqual([
        { first: 1, last: 1 },
        { first: 4, last: 5 },
        { first: 9, last: 9 },
      ]);
    });

    it("counts a value two members share once", () => {
      expect(rangeOf({ A: 0, Alias: 0, B: 1 })).toEqual({
        lowest: 0,
        highest: 1,
        runs: [{ first: 0, last: 1 }],
        tableLength: 2,
        bits: 1,
      });
    });

    it("records no range for an enum with no members", () => {
      expect(rangeOf({})).toBeUndefined();
    });
  });

  describe("convert bitmaps", () => {
    it("should populate knownBitmaps set", () => {
      const bitmap: IBitmapSymbol = {
        ...TestSymbolUtils.base({
          kind: "bitmap",
          name: "Status",
          scopePath: "",
          sourceFile: "test.cnx",
          span: TestSourceSpan.at(1),
          sourceLanguage: ESourceLanguage.Cnx,
          visibility: "public",
        }),
        backingType: "uint8_t",
        bitWidth: 8,
        declaredFieldBits: 8,
        repeatedFields: [],
        fields: TestMembers.asBitmapFields(
          "Status",
          new Map([["enabled", { offset: 0, width: 1 }]]),
        ),
      };

      const info = TSymbolInfoAdapter.convert([bitmap]);

      expect(info.knownBitmaps.has("Status")).toBe(true);
    });

    it("should populate bitmapBackingType and bitmapBitWidth", () => {
      const bitmap: IBitmapSymbol = {
        ...TestSymbolUtils.base({
          kind: "bitmap",
          name: "Control",
          scopePath: "",
          sourceFile: "test.cnx",
          span: TestSourceSpan.at(1),
          sourceLanguage: ESourceLanguage.Cnx,
          visibility: "public",
        }),
        backingType: "uint16_t",
        bitWidth: 16,
        declaredFieldBits: 16,
        repeatedFields: [],
        fields: TestMembers.asBitmapFields(
          "Control",
          new Map([
            ["mode", { offset: 0, width: 4 }],
            ["channel", { offset: 4, width: 4 }],
            ["reserved", { offset: 8, width: 8 }],
          ]),
        ),
      };

      const info = TSymbolInfoAdapter.convert([bitmap]);

      expect(info.bitmapBackingType.get("Control")).toBe("uint16_t");
      expect(info.bitmapBitWidth.get("Control")).toBe(16);
    });

    it("should populate bitmapFields with offset and width", () => {
      const bitmap: IBitmapSymbol = {
        ...TestSymbolUtils.base({
          kind: "bitmap",
          name: "Flags",
          scopePath: "",
          sourceFile: "test.cnx",
          span: TestSourceSpan.at(1),
          sourceLanguage: ESourceLanguage.Cnx,
          visibility: "public",
        }),
        backingType: "uint8_t",
        bitWidth: 8,
        declaredFieldBits: 8,
        repeatedFields: [],
        fields: TestMembers.asBitmapFields(
          "Flags",
          new Map([
            ["enabled", { offset: 0, width: 1 }],
            ["mode", { offset: 1, width: 3 }],
            ["reserved", { offset: 4, width: 4 }],
          ]),
        ),
      };

      const info = TSymbolInfoAdapter.convert([bitmap]);

      const fields = info.bitmapFields.get("Flags");
      expect(fields?.get("enabled")).toEqual({
        offset: 0,
        width: 1,
        typeName: null,
        enumType: null,
      });
      expect(fields?.get("mode")).toEqual({
        offset: 1,
        width: 3,
        typeName: null,
        enumType: null,
      });
      expect(fields?.get("reserved")).toEqual({
        offset: 4,
        width: 4,
        typeName: null,
        enumType: null,
      });
    });
  });

  describe("convert scopes", () => {
    it("should populate knownScopes set", () => {
      const motorScope = TestScopeUtils.createMockScope("Motor");

      const info = TSymbolInfoAdapter.convert([motorScope]);

      expect(info.knownScopes.has("Motor")).toBe(true);
    });
  });

  describe("convert registers", () => {
    it("should populate knownRegisters set", () => {
      const register: IRegisterSymbol = {
        ...TestSymbolUtils.base({
          kind: "register",
          name: "GPIO",
          scopePath: "",
          sourceFile: "test.cnx",
          span: TestSourceSpan.at(1),
          sourceLanguage: ESourceLanguage.Cnx,
          visibility: "public",
        }),
        registerType: "Peripheral",
        isParameterLayout: false,
        isHardwareLayout: false,
        addressExpr: null,
        baseAddress: 0x40000000n,
        members: TestMembers.asRegisterMembers(
          "GPIO",
          new Map([
            [
              "DATA",
              {
                offset: {
                  kind: "literal",
                  digits: "0",
                  text: "0x00",
                  typeName: null,
                },
                offsetValue: 0x00n,
                type: TypeResolver.resolve("u32"),
                access: "rw",
              },
            ],
          ]),
        ),
      };

      const info = TSymbolInfoAdapter.convert([register]);

      expect(info.knownRegisters.has("GPIO")).toBe(true);
    });

    it("should populate registerMemberAddresses from each instance member's address", () => {
      const register: IRegisterSymbol = {
        ...TestSymbolUtils.base({
          kind: "register",
          name: "UART",
          scopePath: "",
          sourceFile: "test.cnx",
          span: TestSourceSpan.at(1),
          sourceLanguage: ESourceLanguage.Cnx,
          visibility: "public",
        }),
        registerType: "Peripheral",
        isParameterLayout: false,
        isHardwareLayout: false,
        addressExpr: null,
        baseAddress: 0x40001000n,
        members: TestMembers.asRegisterMembers(
          "UART",
          new Map([
            [
              "TX",
              {
                offset: {
                  kind: "literal",
                  digits: "0",
                  text: "0x00",
                  typeName: null,
                },
                offsetValue: 0x04n,
                // 1.4's whole address: never re-added from the base here
                address: 0x40001004n,
                type: TypeResolver.resolve("u32"),
                access: "wo",
              },
            ],
          ]),
        ),
      };
      // Control: a register type's member has an offset and no address
      const type: IRegisterSymbol = {
        ...register,
        ...TestSymbolUtils.base({
          kind: "register",
          name: "Peripheral",
          scopePath: "",
          sourceFile: "test.cnx",
          span: TestSourceSpan.at(2),
          sourceLanguage: ESourceLanguage.Cnx,
          visibility: "public",
        }),
        registerType: null,
        baseAddress: null,
        members: TestMembers.asRegisterMembers(
          "Peripheral",
          new Map([
            [
              "TX",
              {
                offset: {
                  kind: "literal",
                  digits: "4",
                  text: "0x04",
                  typeName: null,
                },
                offsetValue: 0x04n,
                type: TypeResolver.resolve("u32"),
                access: "wo",
              },
            ],
          ]),
        ),
      };

      const info = TSymbolInfoAdapter.convert([register, type]);

      expect(info.registerMemberAddresses.get("UART__TX")).toBe(0x40001004n);
      expect(info.registerMemberAddresses.has("Peripheral__TX")).toBe(false);
    });

    it("should populate register member info maps", () => {
      const register: IRegisterSymbol = {
        ...TestSymbolUtils.base({
          kind: "register",
          name: "SPI",
          scopePath: "",
          sourceFile: "test.cnx",
          span: TestSourceSpan.at(1),
          sourceLanguage: ESourceLanguage.Cnx,
          visibility: "public",
        }),
        registerType: "Peripheral",
        isParameterLayout: false,
        isHardwareLayout: false,
        addressExpr: null,
        baseAddress: 0x40002000n,
        members: TestMembers.asRegisterMembers(
          "SPI",
          new Map([
            [
              "DATA",
              {
                offset: {
                  kind: "literal",
                  digits: "0",
                  text: "0x00",
                  typeName: null,
                },
                offsetValue: 0x00n,
                address: 0x40002000n,
                type: TypeResolver.resolve("u32"),
                access: "rw",
              },
            ],
            [
              "STATUS",
              {
                offset: {
                  kind: "literal",
                  digits: "4",
                  text: "0x04",
                  typeName: null,
                },
                offsetValue: 0x04n,
                address: 0x40002004n,
                type: TypeResolver.resolve("u8"),
                access: "ro",
              },
            ],
          ]),
        ),
      };

      const info = TSymbolInfoAdapter.convert([register]);

      expect(info.registerMemberAccess.get("SPI__DATA")).toBe("rw");
      expect(info.registerMemberAccess.get("SPI__STATUS")).toBe("ro");
      expect(info.registerMemberAddresses.get("SPI__DATA")).toBe(0x40002000n);
      expect(info.registerMemberAddresses.get("SPI__STATUS")).toBe(0x40002004n);
      expect(info.registerMemberCTypes.get("SPI__DATA")).toBe("uint32_t");
      expect(info.registerMemberCTypes.get("SPI__STATUS")).toBe("uint8_t");
    });

    it("should track bitmap types for register members", () => {
      const bitmap: IBitmapSymbol = {
        ...TestSymbolUtils.base({
          kind: "bitmap",
          name: "StatusFlags",
          scopePath: "",
          sourceFile: "test.cnx",
          span: TestSourceSpan.at(1),
          sourceLanguage: ESourceLanguage.Cnx,
          visibility: "public",
        }),
        backingType: "uint8_t",
        bitWidth: 8,
        declaredFieldBits: 8,
        repeatedFields: [],
        fields: TestMembers.asBitmapFields(
          "StatusFlags",
          new Map([["ready", { offset: 0, width: 1 }]]),
        ),
      };

      const register: IRegisterSymbol = {
        ...TestSymbolUtils.base({
          kind: "register",
          name: "CTRL",
          scopePath: "",
          sourceFile: "test.cnx",
          span: TestSourceSpan.at(1),
          sourceLanguage: ESourceLanguage.Cnx,
          visibility: "public",
        }),
        registerType: "Peripheral",
        isParameterLayout: false,
        isHardwareLayout: false,
        addressExpr: null,
        baseAddress: 0x40003000n,
        members: TestMembers.asRegisterMembers(
          "CTRL",
          new Map([
            [
              "FLAGS",
              {
                offset: {
                  kind: "literal",
                  digits: "0",
                  text: "0x00",
                  typeName: null,
                },
                offsetValue: 0x00n,
                type: TypeResolver.resolve("StatusFlags"),
                access: "rw",
              },
            ],
          ]),
        ),
      };

      const info = TSymbolInfoAdapter.convert([bitmap, register]);

      // #1514: a bitmap member's C type is the bitmap's name, which is what
      // makes it a bitmap member wherever that bitmap is visible
      expect(info.registerMemberCTypes.get("CTRL__FLAGS")).toBe("StatusFlags");
      expect(info.knownBitmaps.has("StatusFlags")).toBe(true);
    });
  });

  describe("mixed symbols", () => {
    it("should handle array of different symbol types", () => {
      const motorScope = TestScopeUtils.createMockScope("Motor");

      const symbols = [
        {
          ...TestSymbolUtils.base({
            kind: "struct",
            name: "Point",
            scopePath: "",
            sourceFile: "test.cnx",
            span: TestSourceSpan.at(1),
            sourceLanguage: ESourceLanguage.Cnx,
            visibility: "public",
          }),
          fields: TestMembers.asStructFields(
            "Point",
            new Map([
              [
                "x",
                {
                  name: "x",
                  type: TypeResolver.resolve("i32"),
                  isArray: false,
                  isConst: false,
                  isAtomic: false,
                  isVolatile: false,
                  overflowBehavior: "clamp",
                  overflowBounds: null,
                },
              ],
            ]),
          ),
        } as IStructSymbol,
        {
          ...TestSymbolUtils.base({
            kind: "enum",
            name: "Color",
            scopePath: "",
            sourceFile: "test.cnx",
            span: TestSourceSpan.at(5),
            sourceLanguage: ESourceLanguage.Cnx,
            visibility: "public",
          }),
          members: TestEnumMembers.of("Color", { Red: 0, Green: 1 }),
        } as IEnumSymbol,
        motorScope,
        {
          ...TestSymbolUtils.base({
            kind: "function",
            name: "main",
            scopePath: "",
            sourceFile: "test.cnx",
            span: TestSourceSpan.at(15),
            sourceLanguage: ESourceLanguage.Cnx,
            visibility: "public",
          }),
          returnType: TypeResolver.resolve("void"),
          returnOverflowBehavior: "clamp",
          returnOverflowBounds: null,
          visibility: "public",
          parameters: [],
        } as IFunctionSymbol,
      ];

      const info = TSymbolInfoAdapter.convert(symbols);

      expect(info.knownStructs.has("Point")).toBe(true);
      expect(info.knownEnums.has("Color")).toBe(true);
      expect(info.knownScopes.has("Motor")).toBe(true);
    });
  });

  // Issue #1333: a scope may be reopened across files, so an included file's
  // scope types must cross the include boundary. Only knownEnums did -- and
  // enumMembers crossed with it, which is why enums were the only kind that
  // ever worked. A bitmap's NAME alone lets the type resolve and then hard-error
  // on the field lookup behind it.
  //
  // Covered here rather than only in tests/bugs/issue-1333-scope-reopening/
  // because integration fixtures do not feed the coverage metric.

  describe("#1301: convert() must not read arrayDimensions", () => {
    /**
     * #1301 shares one declare between transpiler stages 3 and 5, so `convert()`
     * now receives symbols that Stage 3b has already mutated:
     * `SymbolTable.resolveVariableArrayDimensions` casts the readonly view away and
     * REPLACES `arrayDimensions` wholesale, between the cache write and the cache
     * read. Unlike the other mutations of a shared symbol, that one is destructive
     * rather than additive.
     *
     * It is benign only because `convert()` never reads the field. That is a
     * property, not a coincidence to be remembered, so it is asserted here: two
     * symbols differing ONLY in `arrayDimensions` must convert identically. If
     * `convert()` ever starts reading it, this fails and whoever made that change
     * learns that the sharing in #1301 is what their change interacts with.
     */
    it("produces identical output for symbols differing only in arrayDimensions", () => {
      const makeVariable = (
        dimensions: (number | string)[],
      ): IVariableSymbol => ({
        ...TestSymbolUtils.base({
          kind: "variable",
          name: "BUFFER",
          scopePath: "Motor",
          sourceFile: "test.cnx",
          span: TestSourceSpan.at(1),
          sourceLanguage: ESourceLanguage.Cnx,
          visibility: "public",
        }),
        nameSpan: TestSourceSpan.at(1),
        type: TypeResolver.resolve("u8"),
        isConst: false,
        isAtomic: false,
        isVolatile: false,
        overflowBehavior: "clamp",
        overflowBounds: null,
        isArray: true,
        arrayDimensions: dimensions,
        initialValue: undefined,
      });

      // "BUF_LEN" is the unresolved macro form; [16] is what Stage 3b replaces it
      // with. Both must convert to the same ICodeGenSymbols.
      const unresolved = TSymbolInfoAdapter.convert([
        makeVariable(["BUF_LEN"]),
      ]);
      const resolved = TSymbolInfoAdapter.convert([makeVariable([16])]);

      expect(JSON.stringify(resolved, jsonReplacer)).toBe(
        JSON.stringify(unresolved, jsonReplacer),
      );
    });
  });

  /**
   * #1295: `knownScopes` is keyed by the scope's identity, not by its leaf
   * name, so two scopes sharing a leaf stay distinct.
   *
   * This is a unit test rather than a fixture because it has to be. `scopeMember`
   * admits no `scopeDeclaration` and ADR-016 makes that prohibition permanent
   * (#1306), so no `.cnx` program can build two scopes sharing a leaf.
   */
  describe("scopes are keyed by identity, not leaf (#1295)", () => {
    /** `Outer.Inner` and `Other.Inner` -- distinct scopes, same leaf. */
    const outerInner = TestScopeUtils.createMockScope("Inner", "Outer");
    const otherInner = TestScopeUtils.createMockScope("Inner", "Other");

    it("keeps two scopes that share a leaf name distinct", () => {
      const symbols = TSymbolInfoAdapter.convert([outerInner, otherInner]);

      expect(symbols.knownScopes.has("Outer.Inner")).toBe(true);
      expect(symbols.knownScopes.has("Other.Inner")).toBe(true);
    });

    /**
     * NEGATIVE CONTROL. Every assertion above is also satisfied by a lookup that
     * simply misses, so a change breaking every key would pass them. A file-scope
     * scope has no enclosing path, so its identity IS its leaf: these must keep
     * resolving on the bare name, and this case must stay green throughout.
     */
    it("leaves file-scope scopes addressable by their bare name", () => {
      const symbols = TSymbolInfoAdapter.convert([
        TestScopeUtils.createMockScope("Motor"),
      ]);

      expect(symbols.knownScopes.has("Motor")).toBe(true);
    });
  });
});

/** Maps and Sets do not survive JSON.stringify on their own. */
function jsonReplacer(_key: string, value: unknown): unknown {
  if (value instanceof Map) {
    return { __map: [...value.entries()] };
  }
  if (value instanceof Set) {
    return { __set: [...value] };
  }
  return value;
}
