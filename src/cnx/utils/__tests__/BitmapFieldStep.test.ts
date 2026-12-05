import { describe, it, expect } from "vitest";
import BitmapFieldStep from "../BitmapFieldStep";
import type IChainStep from "../../types/IChainStep";
import type IOperandType from "../../types/IOperandType";
import type IBitmapFieldProjection from "../../types/IBitmapFieldProjection";

const layout: IBitmapFieldProjection = {
  offset: 2,
  width: 3,
  typeName: null,
  enumType: null,
};
const bitmapFields = new Map([["Flags", new Map([["Mode", layout]])]]);

function step(fields: Partial<IChainStep>): IChainStep {
  return {
    before: null,
    subscript: null,
    property: null,
    member: null,
    ...fields,
  } as IChainStep;
}

/** ADR-007 §1: `x[a]` is `x[a, 1]`, a subscript one bit long */
const oneBit = {
  form: { kind: "bitRange", width: 1 },
} as unknown as IOperandType;

const flags = {
  bitmapTypeName: "Flags",
  dimensions: [],
} as unknown as IOperandType;

describe("BitmapFieldStep.fieldOf", () => {
  it("names the field a step reads off a bitmap value", () => {
    expect(
      BitmapFieldStep.fieldOf(
        step({ before: flags, member: "Mode" }),
        bitmapFields,
      ),
    ).toEqual({ bitmapType: "Flags", fieldName: "Mode", layout });
  });

  it("names none for a field the bitmap does not declare", () => {
    expect(
      BitmapFieldStep.fieldOf(
        step({ before: flags, member: "Nope" }),
        bitmapFields,
      ),
    ).toBeNull();
  });
});

describe("BitmapFieldStep.writesBits", () => {
  const field = { bitmapType: "Flags", fieldName: "Mode", layout };

  it("is a subscript of bits, of any length, or a bitmap field", () => {
    expect(
      BitmapFieldStep.writesBits(
        step({ subscript: "bit_range", after: oneBit }),
        null,
      ),
    ).toBe(true);
    expect(
      BitmapFieldStep.writesBits(step({ subscript: "bit_range" }), null),
    ).toBe(true);
    expect(BitmapFieldStep.writesBits(step({ member: "Mode" }), field)).toBe(
      true,
    );
  });

  it("is not a whole-value write or an array element", () => {
    expect(BitmapFieldStep.writesBits(undefined, null)).toBe(false);
    expect(BitmapFieldStep.writesBits(step({ member: "x" }), null)).toBe(false);
    expect(
      BitmapFieldStep.writesBits(step({ subscript: "array_element" }), null),
    ).toBe(false);
  });
});

describe("BitmapFieldStep.writesOneBit", () => {
  it("is a subscript one bit long, or a one-bit field", () => {
    const one: IBitmapFieldProjection = {
      offset: 0,
      width: 1,
      typeName: null,
      enumType: null,
    };
    expect(
      BitmapFieldStep.writesOneBit(
        step({ subscript: "bit_range", after: oneBit }),
        null,
      ),
    ).toBe(true);
    expect(
      BitmapFieldStep.writesOneBit(step({ member: "A" }), {
        bitmapType: "Flags",
        fieldName: "A",
        layout: one,
      }),
    ).toBe(true);
  });

  it("is not a bit range or a wider field", () => {
    expect(
      BitmapFieldStep.writesOneBit(step({ subscript: "bit_range" }), null),
    ).toBe(false);
    expect(
      BitmapFieldStep.writesOneBit(step({ member: "Mode" }), {
        bitmapType: "Flags",
        fieldName: "Mode",
        layout,
      }),
    ).toBe(false);
  });
});

// #2583: what a chain does with a field typed by an enum, by the step after it
describe("BitmapFieldStep.enumFieldUse", () => {
  const typed: IBitmapFieldProjection = { ...layout, enumType: "Mode" };
  const typedFields = new Map([["Flags", new Map([["Mode", typed]])]]);
  const field = step({ before: flags, member: "Mode" });

  it("is the value when nothing follows the field", () => {
    expect(BitmapFieldStep.enumFieldUse([field], 0, typedFields)).toEqual({
      field: { bitmapType: "Flags", fieldName: "Mode", layout: typed },
      enumType: "Mode",
      use: "value",
    });
  });

  it("is its bits when a subscript follows, and a length when a property does", () => {
    const bits = [field, step({ subscript: "bit_range" })];
    const length = [field, step({ property: "type_bit_length" })];
    expect(BitmapFieldStep.enumFieldUse(bits, 0, typedFields)?.use).toBe(
      "bits",
    );
    expect(BitmapFieldStep.enumFieldUse(length, 0, typedFields)?.use).toBe(
      "length",
    );
  });

  // Round 4 of #2611: a bit range's type length is the compiler's number too
  it("is a length when a subscript is measured by its type, and bits when by its value", () => {
    const range = step({ subscript: "bit_range" });
    const typeLength = [field, range, step({ property: "type_bit_length" })];
    const memoryLength = [
      field,
      range,
      step({ property: "memory_byte_length" }),
    ];
    const valueLength = [field, range, step({ property: "value_bit_length" })];
    expect(BitmapFieldStep.enumFieldUse(typeLength, 0, typedFields)?.use).toBe(
      "length",
    );
    expect(
      BitmapFieldStep.enumFieldUse(memoryLength, 0, typedFields)?.use,
    ).toBe("length");
    expect(BitmapFieldStep.enumFieldUse(valueLength, 0, typedFields)?.use).toBe(
      "bits",
    );
  });

  it("is null for an untyped field, and for a step before the chain", () => {
    expect(BitmapFieldStep.enumFieldUse([field], 0, bitmapFields)).toBeNull();
    expect(BitmapFieldStep.enumFieldUse([field], -1, typedFields)).toBeNull();
  });
});
