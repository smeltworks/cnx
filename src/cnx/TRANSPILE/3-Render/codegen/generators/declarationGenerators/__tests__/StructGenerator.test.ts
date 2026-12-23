/**
 * Unit tests for the struct declaration generator.
 *
 * #1445 box 3: the generator takes `IPlannedStruct`, so these build plans. The
 * four renders stay callbacks in the plan -- each is conditional in the
 * generator, so a test can also assert that a branch does NOT render, which is
 * what the tracked-dimensions case is really about.
 */
import { describe, it, expect } from "vitest";
import generateStruct from "../StructGenerator";
import IGeneratorInput from "../../IGeneratorInput";
import IGeneratorState from "../../IGeneratorState";
import IOrchestrator from "../../IOrchestrator";
import TestGeneratorState from "../../__tests__/testGeneratorState";
import type IPlannedStruct from "../../../types/IPlannedStruct";
import type IPlannedStructField from "../../../types/IPlannedStructField";
import createMockSymbols from "../../../../../../types/__testUtils__/codeGenSymbolsHelpers";

// ========================================================================
// Test Helpers
// ========================================================================

/** The C types the type ladder resolves the primitives to. */
const C_TYPES: Record<string, string> = {
  u8: "uint8_t",
  u16: "uint16_t",
  u32: "uint32_t",
  i32: "int32_t",
  f32: "float",
  bool: "bool",
  string: "char",
};

/** Struct field definition for test setup. */
interface IStructFieldDef {
  name: string;
  type: string;
  /** Dimensions written after the NAME, e.g. ["4"] or ["4", "4"]. */
  arrayDims?: string[];
  /** Dimensions written on the TYPE, e.g. "[16]" for `u8[16] data`. */
  typeDims?: string;
  /** A callback field's C type, its `_fp` typedef as 2.2 writes it (ADR-029). */
  callbackTypedef?: string;
}

/** A planned field. */
function field(def: IStructFieldDef): IPlannedStructField {
  return {
    name: def.name,
    hasNameDimensions: (def.arrayDims?.length ?? 0) > 0,
    hasTypeDimensions: def.typeDims !== undefined,
    cType: def.callbackTypedef ?? C_TYPES[def.type] ?? def.type,
    renderTypeDimensions: () => def.typeDims ?? "",
    renderNameDimensions: () =>
      (def.arrayDims ?? []).map((dim) => `[${dim}]`).join(""),
  };
}

/** Each planned struct's field definitions, for the mock orchestrator's brace */
const definitions = new WeakMap<IPlannedStruct, IStructFieldDef[]>();

/** A planned struct. */
function planned(name: string, fields: IStructFieldDef[]): IPlannedStruct {
  const struct = { name, fields: fields.map(field) };
  definitions.set(struct, fields);
  return struct;
}

/**
 * Create minimal mock input with optional callback types and field dimensions.
 */
function createMockInput(
  options: {
    structFieldDimensions?: Map<string, Map<string, readonly number[]>>;
    knownEnums?: Set<string>;
  } = {},
): IGeneratorInput {
  return {
    symbols: createMockSymbols({
      structFieldDimensions: options.structFieldDimensions ?? new Map(),
      knownEnums: options.knownEnums ?? new Set(),
    }),
  } as unknown as IGeneratorInput;
}

/** Create minimal mock state. */
function createMockState(): IGeneratorState {
  return TestGeneratorState.create();
}

/**
 * The generator reaches the orchestrator for one thing: the struct's ADR-029
 * default brace, or null when it has none (#1283). The brace's spelling is
 * `StructDefaultInitializer`'s and is tested there; this mock gives every
 * struct with a callback field a designated brace naming those fields.
 */
function createMockOrchestrator(struct: IPlannedStruct): IOrchestrator {
  const callbackFields = (definitions.get(struct) ?? []).filter(
    (f) => f.callbackTypedef !== undefined,
  );
  const brace =
    callbackFields.length === 0
      ? null
      : `{ ${callbackFields.map((f) => `.${f.name} = ${f.type}`).join(", ")} }`;
  return {
    renderStructDefault: () => brace,
  } as unknown as IOrchestrator;
}

/** Run the generator on a plan. */
function generate(struct: IPlannedStruct, input: IGeneratorInput) {
  return generateStruct(
    struct,
    input,
    createMockState(),
    createMockOrchestrator(struct),
  );
}

// ========================================================================
// Tests
// ========================================================================

describe("StructGenerator", () => {
  describe("basic struct generation", () => {
    it("generates struct with single field", () => {
      const struct = planned("Point", [{ name: "x", type: "i32" }]);
      const input = createMockInput();

      const result = generate(struct, input);

      expect(result.code).toBe(
        `typedef struct Point {
    int32_t x;
} Point;
`,
      );
    });

    it("generates struct with multiple fields", () => {
      const struct = planned("Point3D", [
        { name: "x", type: "f32" },
        { name: "y", type: "f32" },
        { name: "z", type: "f32" },
      ]);
      const input = createMockInput();

      const result = generate(struct, input);

      expect(result.code).toBe(
        `typedef struct Point3D {
    float x;
    float y;
    float z;
} Point3D;
`,
      );
    });

    it("generates struct with mixed types", () => {
      const struct = planned("Config", [
        { name: "id", type: "u32" },
        { name: "enabled", type: "bool" },
        { name: "value", type: "f32" },
      ]);
      const input = createMockInput();

      const result = generate(struct, input);

      expect(result.code).toContain("uint32_t id;");
      expect(result.code).toContain("bool enabled;");
      expect(result.code).toContain("float value;");
    });
  });

  describe("array fields (ADR-036)", () => {
    it("generates struct with single-dimension array field", () => {
      const struct = planned("Buffer", [
        { name: "data", type: "u8", arrayDims: ["256"] },
      ]);
      const input = createMockInput();

      const result = generate(struct, input);

      expect(result.code).toContain("uint8_t data[256];");
    });

    it("generates struct with multi-dimension array field", () => {
      const struct = planned("Matrix", [
        { name: "values", type: "f32", arrayDims: ["4", "4"] },
      ]);
      const input = createMockInput();

      const result = generate(struct, input);

      expect(result.code).toContain("float values[4][4];");
    });

    it("uses tracked dimensions when available", () => {
      const struct = planned("StringArray", [
        { name: "items", type: "string", arrayDims: ["4"] },
      ]);
      // Tracked dimensions include string capacity
      const structFieldDimensions = new Map([
        ["StringArray", new Map([["items", [4, 65] as readonly number[]]])],
      ]);
      const input = createMockInput({ structFieldDimensions });

      const result = generate(struct, input);

      expect(result.code).toContain("char items[4][65];");
    });

    /**
     * The tracked-dimension branch renders NEITHER dimension source. That is
     * why they are thunks: rendering them would register effects for
     * dimensions this field does not emit.
     */
    it("renders no written dimension when tracked ones are used", () => {
      let renders = 0;
      const counting = (): string => {
        renders += 1;
        return "[IGNORED]";
      };

      const struct: IPlannedStruct = {
        name: "StringArray",
        fields: [
          {
            ...field({ name: "items", type: "string", arrayDims: ["4"] }),
            renderTypeDimensions: counting,
            renderNameDimensions: counting,
          },
        ],
      };

      const result = generate(
        struct,
        createMockInput({
          structFieldDimensions: new Map([
            ["StringArray", new Map([["items", [4, 65] as readonly number[]]])],
          ]),
        }),
      );

      expect(result.code).toContain("char items[4][65];");
      expect(renders).toBe(0);
    });
  });

  describe("callback fields (ADR-029)", () => {
    it("generates struct with callback field", () => {
      const struct = planned("Handler", [
        {
          name: "onEvent",
          type: "EventCallback",
          callbackTypedef: "EventCallback_t",
        },
      ]);
      const input = createMockInput();

      const result = generate(struct, input);

      expect(result.code).toContain("EventCallback_t onEvent;");
    });

    it("generates init function for struct with callback", () => {
      const struct = planned("Handler", [
        {
          name: "callback",
          type: "MyCallback",
          callbackTypedef: "MyCallback_t",
        },
      ]);
      const input = createMockInput();

      const result = generate(struct, input);

      // #1283: the body is the struct's default brace, the same one every
      // declaration with no initializer uses.
      expect(result.code).toContain("Handler Handler_init(void) {");
      expect(result.code).toContain(
        "Handler value = { .callback = MyCallback };",
      );
      expect(result.code).toContain("return value;");
      expect(result.code).not.toContain("return (Handler){");
    });

    it("generates init function with multiple callbacks", () => {
      const struct = planned("EventManager", [
        {
          name: "onStart",
          type: "StartCallback",
          callbackTypedef: "StartCallback_t",
        },
        {
          name: "onStop",
          type: "StopCallback",
          callbackTypedef: "StopCallback_t",
        },
      ]);
      const input = createMockInput();

      const result = generate(struct, input);

      expect(result.code).toContain(
        "EventManager value = { .onStart = StartCallback, .onStop = StopCallback };",
      );
    });

    it("generates callback array field", () => {
      const struct = planned("Handlers", [
        {
          name: "callbacks",
          type: "Handler",
          callbackTypedef: "Handler_t",
          arrayDims: ["4"],
        },
      ]);
      const input = createMockInput();

      const result = generate(struct, input);

      expect(result.code).toContain("Handler_t callbacks[4];");
    });

    // A callback field is written as every field is, so the dimensions on its
    // type are written too: `helperFn[2] handlers` is `helperFn_fp handlers[2]`
    it("generates the type's dimensions of a callback array field", () => {
      const struct = planned("Handlers", [
        {
          name: "handlers",
          type: "Handler",
          callbackTypedef: "Handler_t",
          typeDims: "[2]",
        },
      ]);

      const result = generate(struct, createMockInput());

      expect(result.code).toContain("Handler_t handlers[2];");
    });
  });

  describe("effects", () => {
    it("returns empty effects for simple struct", () => {
      const struct = planned("Simple", [{ name: "value", type: "u32" }]);
      const input = createMockInput();

      const result = generate(struct, input);

      expect(result.effects).toEqual([]);
    });
  });

  describe("named struct for forward declaration (Issue #296)", () => {
    it("uses named struct syntax", () => {
      const struct = planned("Node", [{ name: "value", type: "i32" }]);
      const input = createMockInput();

      const result = generate(struct, input);

      // Should be "typedef struct Node {" not "typedef struct {"
      expect(result.code).toContain("typedef struct Node {");
    });
  });
});
