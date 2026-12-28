/**
 * Symbol kind for IDE features
 * Note: cnx doesn't have classes - uses scopes/structs instead
 */
type TSymbolKind =
  | "namespace"
  | "struct"
  | "register"
  | "function"
  | "variable"
  | "parameter"
  | "local"
  | "registerMember"
  | "enum"
  | "enumMember"
  | "bitmap"
  | "bitmapField"
  | "field"
  | "method"
  | "type";

export default TSymbolKind;
