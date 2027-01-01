import type IFunctionPointerSpelling from "./IFunctionPointerSpelling";

/**
 * A C type's own pointers, and what they point to: a function type's parts
 * where it is one, otherwise the type without its pointers and qualifiers
 */
interface ITypeLayers {
  readonly pointers: number;
  readonly under: string;
  readonly function: IFunctionPointerSpelling | null;
}

export default ITypeLayers;
