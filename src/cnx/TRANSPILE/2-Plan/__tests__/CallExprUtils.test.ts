import ClampTypes from "../ClampTypes";
import { describe, it, expect, vi } from "vitest";
import CallExprUtils from "../CallExprUtils";

describe("CallExprUtils", () => {
  describe("mapTypeToCType", () => {
    it("maps unsigned integer types", () => {
      expect(CallExprUtils.mapTypeToCType("u8")).toBe("uint8_t");
      expect(CallExprUtils.mapTypeToCType("u16")).toBe("uint16_t");
      expect(CallExprUtils.mapTypeToCType("u32")).toBe("uint32_t");
      expect(CallExprUtils.mapTypeToCType("u64")).toBe("uint64_t");
    });

    it("maps signed integer types", () => {
      expect(CallExprUtils.mapTypeToCType("i8")).toBe("int8_t");
      expect(CallExprUtils.mapTypeToCType("i16")).toBe("int16_t");
      expect(CallExprUtils.mapTypeToCType("i32")).toBe("int32_t");
      expect(CallExprUtils.mapTypeToCType("i64")).toBe("int64_t");
    });

    it("maps float types", () => {
      expect(CallExprUtils.mapTypeToCType("f32")).toBe("float");
      expect(CallExprUtils.mapTypeToCType("f64")).toBe("double");
    });

    it("maps bool type", () => {
      expect(CallExprUtils.mapTypeToCType("bool")).toBe("bool");
    });

    it("returns unknown types unchanged", () => {
      expect(CallExprUtils.mapTypeToCType("MyStruct")).toBe("MyStruct");
      expect(CallExprUtils.mapTypeToCType("CustomType")).toBe("CustomType");
    });
  });

  describe("generateSafeDivModHelperName", () => {
    it("generates safe_div helper name", () => {
      expect(
        CallExprUtils.generateSafeDivModHelperName(
          "safe_div",
          "u32",
          null,
          null,
          null,
        ),
      ).toBe("cnx_safe_div_u32");
      expect(
        CallExprUtils.generateSafeDivModHelperName(
          "safe_div",
          "u64",
          null,
          null,
          null,
        ),
      ).toBe("cnx_safe_div_u64");
    });

    it("generates safe_mod helper name", () => {
      expect(
        CallExprUtils.generateSafeDivModHelperName(
          "safe_mod",
          "u32",
          null,
          null,
          null,
        ),
      ).toBe("cnx_safe_mod_u32");
      expect(
        CallExprUtils.generateSafeDivModHelperName(
          "safe_mod",
          "u16",
          null,
          null,
          null,
        ),
      ).toBe("cnx_safe_mod_u16");
    });

    it("names a helper that divides through a wrap helper apart (#1790)", () => {
      expect(
        CallExprUtils.generateSafeDivModHelperName(
          "safe_div",
          "i32",
          {
            name: "cnx_wrap_div_i32",
            behavior: "wrap",
            operation: "div",
            cnxType: "i32",
            types: ClampTypes.of("i32"),
          },
          null,
          null,
        ),
      ).toBe("cnx_safe_wrap_div_i32");
      expect(
        CallExprUtils.generateSafeDivModHelperName(
          "safe_div",
          "i32",
          {
            name: "cnx_clamp_div_i32",
            behavior: "clamp",
            operation: "div",
            cnxType: "i32",
            types: ClampTypes.of("i32"),
          },
          null,
          null,
        ),
      ).toBe("cnx_safe_div_i32");
    });

    it("names a helper by the bounds it reduces into and narrows into (#2602)", () => {
      expect(
        CallExprUtils.generateSafeDivModHelperName(
          "safe_div",
          "u8",
          null,
          "wrap",
          null,
        ),
      ).toBe("cnx_safe_div_u8_wrap_bounds");
      expect(
        CallExprUtils.generateSafeDivModHelperName(
          "safe_mod",
          "u8",
          null,
          null,
          "clamp",
        ),
      ).toBe("cnx_safe_mod_u8_into_clamp_bounds");
      expect(
        CallExprUtils.generateSafeDivModHelperName(
          "safe_div",
          "i8",
          null,
          "clamp",
          "wrap",
        ),
      ).toBe("cnx_safe_div_i8_clamp_bounds_into_wrap_bounds");
    });

    it("works with all integer types", () => {
      expect(
        CallExprUtils.generateSafeDivModHelperName(
          "safe_div",
          "u8",
          null,
          null,
          null,
        ),
      ).toBe("cnx_safe_div_u8");
      expect(
        CallExprUtils.generateSafeDivModHelperName(
          "safe_mod",
          "u16",
          null,
          null,
          null,
        ),
      ).toBe("cnx_safe_mod_u16");
    });
  });

  describe("resolveTargetParam", () => {
    it("returns local param when signature has the parameter", () => {
      const sig = {
        name: "myFunc",
        parameters: [
          { name: "a", baseType: "u32", isConst: false, isArray: false },
        ],
      };

      const result = CallExprUtils.resolveTargetParam(
        sig,
        0,
        "myFunc",
        null,
        1,
        false,
      );

      expect(result.param).toEqual(sig.parameters[0]);
    });

    it("returns undefined when signature has no parameter at index", () => {
      const sig = {
        name: "myFunc",
        parameters: [
          { name: "a", baseType: "u32", isConst: false, isArray: false },
        ],
      };

      const result = CallExprUtils.resolveTargetParam(
        sig,
        1,
        "myFunc",
        null,
        2,
        false,
      );

      expect(result.param).toBeUndefined();
    });

    it("returns undefined when no signature and no symbol table", () => {
      const result = CallExprUtils.resolveTargetParam(
        undefined,
        0,
        "myFunc",
        null,
        1,
        false,
      );

      expect(result.param).toBeUndefined();
    });

    it("falls back to SymbolTable when no local signature", () => {
      const symbolTable = {
        getOverloadsReadByCName: vi.fn(() => [
          {
            kind: "function",
            sourceLanguage: "c",
            parameters: [
              { name: "val", type: "i32", isConst: true, isArray: false },
            ],
          },
        ]),
      };

      const result = CallExprUtils.resolveTargetParam(
        undefined,
        0,
        "crossFunc",
        symbolTable as any,
        1,
        false,
      );

      expect(result.param).toEqual({
        name: "val",
        baseType: "i32",
        isConst: true,
        isArray: false,
      });
      // Issue #1139: cross-file resolution goes by transpiled C name, which is
      // what codegen holds; the bare-name index misses every scoped function.
      expect(symbolTable.getOverloadsReadByCName).toHaveBeenCalledWith(
        "crossFunc",
      );
    });

    it("skips non-function symbols in SymbolTable", () => {
      const symbolTable = {
        getOverloadsReadByCName: vi.fn(() => [
          { kind: "variable" },
          { kind: "struct" },
        ]),
      };

      const result = CallExprUtils.resolveTargetParam(
        undefined,
        0,
        "crossFunc",
        symbolTable as any,
        1,
        false,
      );

      expect(result.param).toBeUndefined();
    });

    it("skips function symbols without parameter at index", () => {
      const symbolTable = {
        getOverloadsReadByCName: vi.fn(() => [
          {
            kind: "function",
            parameters: [
              { name: "a", type: "u8", isConst: false, isArray: false },
            ],
          },
        ]),
      };

      const result = CallExprUtils.resolveTargetParam(
        undefined,
        1,
        "crossFunc",
        symbolTable as any,
        2,
        false,
      );

      expect(result.param).toBeUndefined();
    });

    it("reads a C++ overload set's parameter from the overloads the call reaches (#2473 review)", () => {
      const symbolTable = {
        getOverloadsReadByCName: vi.fn(() => [
          {
            kind: "function",
            sourceLanguage: "cpp",
            parameters: [
              { name: "v", type: "int32_t", isConst: false, isArray: false },
              { name: "n", type: "int32_t", isConst: false, isArray: false },
            ],
          },
          {
            kind: "function",
            sourceLanguage: "cpp",
            parameters: [
              { name: "out", type: "int32_t*", isConst: false, isArray: false },
              {
                name: "n",
                type: "int32_t",
                isConst: false,
                isArray: false,
                hasDefault: true,
              },
            ],
          },
        ]),
      };

      const one = CallExprUtils.resolveTargetParam(
        undefined,
        0,
        "Rv::put",
        symbolTable as any,
        1,
        false,
      );
      const two = CallExprUtils.resolveTargetParam(
        undefined,
        0,
        "Rv::put",
        symbolTable as any,
        2,
        false,
      );

      expect(one.param?.baseType).toBe("int32_t*");
      expect(two.param?.baseType).toBe("int32_t");
    });

    it("prefers local signature over SymbolTable", () => {
      const sig = {
        name: "myFunc",
        parameters: [
          { name: "local", baseType: "u32", isConst: false, isArray: false },
        ],
      };
      const symbolTable = {
        getOverloadsReadByCName: vi.fn(() => [
          {
            kind: "function",
            parameters: [
              { name: "remote", type: "i64", isConst: true, isArray: false },
            ],
          },
        ]),
      };

      const result = CallExprUtils.resolveTargetParam(
        sig,
        0,
        "myFunc",
        symbolTable as any,
        1,
        false,
      );

      expect(result.param).toEqual(sig.parameters[0]);
      expect(symbolTable.getOverloadsReadByCName).not.toHaveBeenCalled();
    });
  });
});
