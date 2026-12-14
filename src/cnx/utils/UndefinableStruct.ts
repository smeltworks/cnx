import { basename } from "node:path";
import BitFieldRange from "./BitFieldRange";
import invariant from "./invariant";
import ForeignTypeFacts from "./ForeignTypeFacts";
import ProseList from "./ProseList";
import type IHeaderFieldReading from "../types/IHeaderFieldReading";
import type IHeaderTypeReading from "../types/IHeaderTypeReading";

/**
 * ADR-015: a header struct with a bit-field cnx cannot write (E0944, E0946)
 * has a field no program can give a value, so no value of it is ever fully
 * defined until its header is fixed. This is the sentence an error about
 * such a struct ends in -- E0965, E0966 or E0381, whichever finds the field
 * unwritten -- naming each such field and the change to its header that
 * lets cnx write it.
 */
class UndefinableStruct {
  /**
   * Why `shown`, a struct as an error names it, cannot be fully defined, for
   * the fields of `names` cnx cannot write; null when it can write each one
   */
  static why(
    shown: string,
    reading: IHeaderTypeReading | null | undefined,
    names: readonly string[],
  ): string | null {
    const fields = (reading?.fields ?? []).filter(
      (field) => names.includes(field.name) && !BitFieldRange.isWritable(field),
    );
    if (fields.length === 0) return null;
    // A reading with fields has the header they are read from
    invariant(
      reading?.header != null,
      "a header struct's reading with fields names its header",
    );
    const header = basename(reading.header);
    const sign = fields.filter(UndefinableStruct.signChosenByCompiler);
    const width = fields.filter(
      (field) => !UndefinableStruct.signChosenByCompiler(field),
    );
    const reasons = [
      ...UndefinableStruct.clause(
        sign,
        "cnx cannot write (E0944)",
        (each) => `declare ${each} signed int or unsigned int in ${header}`,
      ),
      ...UndefinableStruct.clause(
        width,
        "whose width cnx cannot read (E0946)",
        (each) =>
          `write ${each === "it" ? "its" : "each"} width in ${header} as an integer constant cnx reads`,
      ),
    ];
    return `${shown} cannot be fully defined: ${reasons.join("; and ")}`;
  }

  /** `'a' is a bit-field <what>; <fix>`, or nothing for no fields */
  private static clause(
    fields: readonly IHeaderFieldReading[],
    what: string,
    fix: (each: "it" | "each") => string,
  ): string[] {
    if (fields.length === 0) return [];
    const one = fields.length === 1;
    const names = ProseList.of(fields.map((field) => field.name));
    return [
      `${names} ${one ? "is a bit-field" : "are bit-fields"} ${what}; ${fix(one ? "it" : "each")}`,
    ];
  }

  private static signChosenByCompiler(field: IHeaderFieldReading): boolean {
    return ForeignTypeFacts.readField(field)?.signChosenByCompiler === true;
  }
}

export default UndefinableStruct;
