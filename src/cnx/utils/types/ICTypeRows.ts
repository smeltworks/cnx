import type ICType from "./ICType";

/** A parameter's C type, with the sizes of the arrays it points to */
interface ICTypeRows {
  /** For `const uint8_t (*)[8]`, `const uint8_t*` */
  readonly type: ICType;
  /** `[8]` there, and empty for a type that points to no array */
  readonly rows: ReadonlyArray<number | string>;
}

export default ICTypeRows;
