import type IForeignSymbolLookup from "../types/IForeignSymbolLookup";
import type IHeaderPlace from "../types/IHeaderPlace";
import type TPostfixOpSyntax from "../types/syntax/TPostfixOpSyntax";
import ForeignTypeFacts from "./ForeignTypeFacts";
import TypedefChain from "./TypedefChain";

/** What the walk reads of a header */
type THeaderLookup = Pick<
  IForeignSymbolLookup,
  "getCSymbol" | "getCppSymbol" | "getStructFields"
>;

/**
 * Where each step of a chain stands in a header's object, as C types it
 * (#1609). It answers one question, whether a member is reached through a
 * pointer, which C writes `->`: `uart.SR` on a header's `uart_ref uart`, and a
 * member after an element or a field that holds a pointer. Only what C wrote is
 * read here: a struct cnx itself holds through a pointer is the root's to say
 * (`memberAccessChain.rootHolding`).
 */
class HeaderPlace {
  /** A header's variable; null for a name that is none */
  static ofVariable(name: string, lookup: THeaderLookup): IHeaderPlace | null {
    const symbol = ForeignTypeFacts.foreignSymbol(lookup, name);
    if (symbol?.kind !== "variable" || !symbol.type) return null;
    return {
      type: symbol.type,
      dimensions: symbol.isArray ? (symbol.arrayDimensions?.length ?? 1) : 0,
    };
  }

  /** What calling a header's function gives; null for a name that is none */
  static ofResult(name: string, lookup: THeaderLookup): IHeaderPlace | null {
    const symbol = ForeignTypeFacts.foreignSymbol(lookup, name);
    return symbol?.kind === "function" && symbol.type
      ? { type: symbol.type, dimensions: 0 }
      : null;
  }

  /** The place `op` reaches from `place`; null where C's type is not known */
  static after(
    place: IHeaderPlace,
    op: TPostfixOpSyntax,
    lookup: THeaderLookup,
  ): IHeaderPlace | null {
    const { type, dimensions } = HeaderPlace.followed(place, lookup);
    if (op.kind === "subscript") {
      if (dimensions > 0) return { type, dimensions: dimensions - 1 };
      return type.endsWith("*")
        ? { type: HeaderPlace.pointee(type), dimensions: 0 }
        : null;
    }
    if (op.kind !== "member" || dimensions > 0) return null;
    const holder = HeaderPlace.followed(
      { type: HeaderPlace.pointee(type), dimensions: 0 },
      lookup,
    );
    const field = lookup
      .getStructFields(holder.type.replace(/^(?:struct|union) (?!\{)/, ""))
      ?.get(op.name);
    return field === undefined
      ? null
      : {
          type: field.type,
          dimensions: field.arrayDimensions?.length ?? 0,
        };
  }

  /** Whether C holds a pointer at `place`, so a member of it takes `->` */
  static isPointer(place: IHeaderPlace, lookup: THeaderLookup): boolean {
    const { type, dimensions } = HeaderPlace.followed(place, lookup);
    return dimensions === 0 && type.endsWith("*");
  }

  /** `place` with its typedefs followed, an array typedef's sizes counted */
  private static followed(
    place: IHeaderPlace,
    lookup: THeaderLookup,
  ): IHeaderPlace {
    const typedefs = TypedefChain.of(place.type, lookup);
    return {
      type: TypedefChain.unqualified(typedefs.at(-1)?.type ?? place.type),
      dimensions: typedefs.reduce(
        (total, typedef) => total + typedef.arrayDimensions.length,
        place.dimensions,
      ),
    };
  }

  /** What `T*` points to; any other type is itself */
  private static pointee(type: string): string {
    return type.endsWith("*") ? type.slice(0, -1).trim() : type;
  }
}

export default HeaderPlace;
