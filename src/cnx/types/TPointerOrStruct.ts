/**
 * A value that is a C pointer or a struct, whole: no number and no subscript
 * (#1609). The one answer the operator rule and the subscript classifier
 * read, decided by `OperandTyper.pointerOrStruct`.
 */
type TPointerOrStruct = "cstring" | "handle" | "struct";

export default TPointerOrStruct;
