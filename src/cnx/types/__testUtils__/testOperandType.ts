import type IOperandType from "../IOperandType";

/**
 * A type 2.1 settled, for a test that needs one without running 2.1: an
 * unsigned 8-bit element spelled `typeName`, with `dimensions` its sizes
 */
function testOperandType(
  typeName: string,
  dimensions: ReadonlyArray<number | string> = [],
): IOperandType {
  return {
    typeName,
    cType: null,
    dimensions,
    category: "unsigned",
    bitWidth: 8,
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
  };
}

export default testOperandType;
