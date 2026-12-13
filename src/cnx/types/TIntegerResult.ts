import type TConstResult from "./TConstResult";

/**
 * A constant fold whose value, when it has one, is an integer: what folding
 * at an integer type gives, where a floating value is no answer
 */
type TIntegerResult = Exclude<TConstResult, { kind: "float" }>;

export default TIntegerResult;
