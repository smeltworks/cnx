/**
 * Which value a compound assignment, `t op<- e`, has when its parts are read
 * (ADR-024). `judged`: its operation, `t op e`, as 2.1 decides it. `written`:
 * the target and `e`, as 2.3 writes `t op= e`, which evaluates `t` once.
 */
type TPartsReading = "judged" | "written";

export default TPartsReading;
