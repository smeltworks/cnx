/**
 * ADR-058 (#1975 review 2): a length property's subject as
 * `LengthProperty.rule` asks about it, read off the typer's property step.
 * 2.1 judges it, 2.2 plans it and 2.3 writes it from this one reading.
 */
import OperandTyper from "./OperandTyper";
import LengthProperty from "./LengthProperty";
import ForeignTypeFacts from "./ForeignTypeFacts";
import type TSymbol from "../types/symbols/TSymbol";
import type IForeignSymbolLookup from "../types/IForeignSymbolLookup";
import type IChainStep from "../types/IChainStep";
import type IOperandType from "../types/IOperandType";
import type ILengthSubject from "./types/ILengthSubject";
import type TExpression from "../types/syntax/TExpression";

/** Whether a C type name is a struct: a cnx one, or a header's */
type TIsStruct = (typeName: string) => boolean;

class LengthSubject {
  /** The subject of a property step; null when the typer could not type it */
  static of(
    step: IChainStep,
    isStruct: TIsStruct,
    fieldName?: string,
  ): ILengthSubject | null {
    const typed = step.before;
    if (typed === null) return null;
    const isArray = typed.dimensions.length > 0;
    return {
      ...(step.beforeIsBitField && fieldName !== undefined && { fieldName }),
      namesType: step.beforeNamesType,
      category: typed.category,
      isString: !isArray && OperandTyper.isString(typed),
      isArray,
      isStruct: !isArray && typed.typeName !== null && isStruct(typed.typeName),
      isBitField: step.beforeIsBitField,
      spelling: LengthSubject.spelling(typed),
    };
  }

  /**
   * ADR-058's structs, which count their fields (#1535): a cnx struct, or
   * a header's whose fields cnx counts -- not a union (#1975 review)
   */
  static structTest(
    lookup: (cName: string) => TSymbol | undefined,
    headers: IForeignSymbolLookup | null,
  ): TIsStruct {
    return (typeName) =>
      LengthProperty.struct(typeName, lookup) !== undefined ||
      (headers !== null &&
        ForeignTypeFacts.fieldCount(typeName, headers) !== null);
  }

  /**
   * #2583 review: a chain without its last op, as the program spells it --
   * `s.MODE` of `s.MODE.memory_byte_length` -- so a message names the field,
   * not its type. Undefined where a subscript or a call is in the way.
   */
  static chainSpelling(
    primary: TExpression,
    ops: ReadonlyArray<{ kind: string; name?: string }>,
  ): string | undefined {
    let text: string;
    if (primary.kind === "identifier") text = primary.name;
    else if (primary.kind === "root") text = primary.root;
    else return undefined;
    for (const op of ops.slice(0, -1)) {
      if (op.kind !== "member" || op.name === undefined) return undefined;
      text += `.${op.name}`;
    }
    return text;
  }

  /** A subject as a message names it, and `.type_char_count` counts: `u32`, `u8[4]` */
  static spelling(typed: IOperandType): string {
    const dimensions = typed.dimensions.map((d) => `[${d}]`).join("");
    return `${typed.typeName ?? typed.cType ?? typed.category}${dimensions}`;
  }
}

export default LengthSubject;
