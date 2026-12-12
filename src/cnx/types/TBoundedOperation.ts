/**
 * ADR-044 (#2602): an operation that reduces its exact value into its
 * operands' bounds -- the arithmetic operators, `+ - * / %`
 */
type TBoundedOperation = "add" | "sub" | "mul" | "div" | "mod";

export default TBoundedOperation;
