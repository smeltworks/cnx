import type TAssignmentOperator from "./TAssignmentOperator";

/** A compound assignment's operator, `+<-` (ADR-001): every one but `<-` */
type TCompoundOperator = Exclude<TAssignmentOperator, "<-">;

export default TCompoundOperator;
