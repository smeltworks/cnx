import type ITypeAssignmentPair from "./ITypeAssignmentPair";

/**
 * ADR-029: E0879's answer for a function and the function type its place
 * takes, with the function cnx writes between the two where they are one
 * type only in cnx (`FunctionForwarding`)
 */
type TFunctionMatch = Pick<ITypeAssignmentPair, "signature" | "forwarding">;

export default TFunctionMatch;
