/**
 * #2602: the holder a value of a struct type with no name is written
 * through, asked by 2.1 (E0968) and 2.2 (the C spelling) alike.
 */
import { describe, it, expect } from "vitest";
import UnnamedHolder from "../UnnamedHolder";
import type IChainStep from "../../types/IChainStep";
import type IOperandType from "../../types/IOperandType";

const UNNAMED = "struct { uint8_t a; }";

const value = (typeName: string | null, dimensions: number[] = []) =>
  ({
    typeName,
    cType: null,
    dimensions,
    category: "unsigned",
    bitWidth: null,
    stringCapacity: null,
    enumTypeName: null,
    bitmapTypeName: null,
    structTypeName: null,
    handleTypeName: null,
    callbackTypeName: null,
    overflow: null,
    overflowBounds: null,
    hasSideEffect: false,
    volatileAccess: false,
    signChosenByCompiler: false,
    bitWidthUnread: false,
    form: { kind: "declared" },
    binding: null,
  }) satisfies IOperandType;

const step = (before: IOperandType | null): IChainStep => ({
  before,
  subscript: null,
  after: null,
  property: null,
  callee: null,
  member: null,
  beforeNamesType: false,
  beforeIsBitField: false,
  subscriptRejection: null,
  fieldBits: null,
  enumField: null,
  beforeEnumField: null,
  beforeRegisterMember: null,
  beforeRegister: null,
  register: null,
  registerMember: null,
});

describe("UnnamedHolder.isUnnamed", () => {
  it.each([
    ["a struct with no name", value(UNNAMED), true],
    ["an array of one", value(UNNAMED, [2]), true],
    ["a struct with a name", value("Point"), false],
    ["a pointer to one", value(`${UNNAMED} *`), false],
    ["no type", value(null), false],
    ["no place", null, false],
  ])("is %s: %s", (_, destination, expected) => {
    expect(UnnamedHolder.isUnnamed(destination)).toBe(expected);
  });
});

describe("UnnamedHolder.stepOf", () => {
  it("is the last step entered from a single struct with a name", () => {
    // panel.items[0].inner: Panel, then an array, then a struct with no name
    const steps = [
      step(value("Panel")),
      step(value("Item", [2])),
      step(value("Item")),
      step(value(UNNAMED)),
    ];
    expect(UnnamedHolder.stepOf(steps)).toBe(2);
  });

  it("is -1 when no step is", () => {
    // rows[0].inner: an array of a struct with no name, then one
    const steps = [step(value(UNNAMED, [2])), step(value(UNNAMED)), step(null)];
    expect(UnnamedHolder.stepOf(steps)).toBe(-1);
  });
});
