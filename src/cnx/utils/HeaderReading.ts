import type IArrayShape from "../types/IArrayShape";
import type IHeaderFieldReading from "../types/IHeaderFieldReading";
import type IHeaderReadable from "../types/IHeaderReadable";
import type IHeaderTypeReading from "../types/IHeaderTypeReading";
import type THeaderTypeReader from "../types/THeaderTypeReader";
import type TType from "../types/TType";
import TTypeUtils from "./TTypeUtils";
import CppConstructorHelper from "./CppConstructorHelper";
import type IResolvedSymbols from "../types/IResolvedSymbols";

/**
 * #2531: the one place a value's header type is read. A value a cnx
 * declaration types carries the reading 1.4 took where it was declared, its
 * record; any other is read by its name in the reading file's own headers,
 * through 1.4's reader for that file, which keeps one reading per name.
 * Every fact a reader asks of a header type -- a field, its bits, whether it
 * names a struct -- comes from the reading this returns, so the choice
 * between the record and the file's headers is made here and nowhere else.
 */
class HeaderReading {
  /**
   * A value's header type: its record, else `name` as `read` reads it; null
   * for a value of no header type
   *
   * @param knownForeign whether `name` is a header's whatever cnx declares,
   *   as a value's type name is: a header's walk gave it, or cnx's own types
   *   were asked first
   */
  static of(
    value: IHeaderReadable | null,
    name: string | null,
    read: THeaderTypeReader,
    knownForeign = true,
  ): IHeaderTypeReading | null {
    if (value?.header !== undefined) return value.header;
    return name === null ? null : read(name, knownForeign);
  }

  /**
   * `of` a declared type: a name the declaration wrote, so a header's only
   * where no cnx type claims it, unless it is a C++ `external` type; null for
   * a type that cannot name a header's
   */
  static ofType(
    type: TType,
    read: THeaderTypeReader,
  ): IHeaderTypeReading | null {
    return TTypeUtils.isHeaderNamed(type)
      ? HeaderReading.of(type, type.name, read, type.kind === "external")
      : null;
  }

  /**
   * `type` as the array it is, with `dimensions` of the value's own: through
   * a C header's array typedef, the typedef's element, with the typedef's
   * dimensions after the value's, so neither the dimensions nor the element
   * count the typedef twice (`row_t rows`, with `typedef uint16_t row_t[4]`,
   * counts 4 elements of 16 bits); else the type itself, with `dimensions`. A
   * measured walk counts by it, and 1.4 settles a function's return by it
   * (#2491): `row_t give()` fills a `uint16_t[4]`, as `u16[4] give()` does.
   */
  static arrayOf(
    type: TType,
    dimensions: ReadonlyArray<number | string>,
    read: THeaderTypeReader,
  ): IArrayShape {
    if (!TTypeUtils.isHeaderNamed(type)) return { type, dimensions };
    const reading = HeaderReading.ofType(type, read);
    return reading === null || HeaderReading.elementOf(reading) === reading
      ? { type, dimensions }
      : HeaderReading.arrayOfReading(type.name, reading, dimensions);
  }

  /**
   * A header value of C type `cType`, its type read as `reading`, as
   * `arrayOf` takes a type: through an array typedef, its element, with the
   * typedef's dimensions after `dimensions` (`buf_t two[2]` is
   * `uint8_t[2][3]`, with `typedef uint8_t buf_t[3]`)
   */
  static arrayOfReading(
    cType: string,
    reading: IHeaderTypeReading | null,
    dimensions: ReadonlyArray<number | string>,
  ): IArrayShape {
    if (reading === null) {
      return { type: { kind: "external", name: cType }, dimensions };
    }
    const element = HeaderReading.elementOf(reading);
    return element === reading || reading.named === null
      ? { type: { kind: "external", name: cType, header: reading }, dimensions }
      : {
          type: { kind: "external", name: reading.named, header: element },
          dimensions: [...dimensions, ...reading.dimensions],
        };
  }

  /** A field of the struct a reading names; undefined for one it does not declare */
  static fieldIn(
    reading: IHeaderTypeReading | null,
    member: string,
  ): IHeaderFieldReading | undefined {
    return reading?.fields?.find((field) => field.name === member);
  }

  /**
   * What one element of a value of the type is read as: through an array
   * typedef, its element's reading, as `typedef uint16_t buf_t[4]` is read one
   * `uint16_t` at a time; else the type's own
   */
  /**
   * Whether the reading names a C union, whose members share one storage:
   * a value gives one of them, and a write of one is a write of all of it
   */
  static isUnion(reading: IHeaderTypeReading | null | undefined): boolean {
    const declaration = reading?.declaration ?? null;
    return (
      declaration?.kind === "struct" &&
      "isUnion" in declaration &&
      declaration.isUnion
    );
  }

  /**
   * ADR-015: whether a header struct is defined by its fields, so cnx can
   * tell which of them a program has written: a C struct whose fields are
   * every member it holds, or a C++ aggregate. Not a union, which is one
   * part; not a struct with a member cnx cannot name, whose fields cnx
   * cannot tell are all of it; and not a C++ class its construction defines.
   */
  static isDefinedByFields(
    reading: IHeaderTypeReading | null | undefined,
    typeName: string,
    symbolTable: Pick<
      IResolvedSymbols,
      "getOverloads" | "getCppSymbol" | "getCppMembers"
    >,
  ): boolean {
    const fields = reading?.fields ?? null;
    if (fields === null || fields.length === 0) return false;
    if (HeaderReading.isUnion(reading)) return false;
    return (
      reading?.membersListed === true ||
      CppConstructorHelper.isAggregate(typeName, symbolTable)
    );
  }

  static elementOf(reading: IHeaderTypeReading): IHeaderTypeReading {
    return reading.each ?? reading;
  }
}

export default HeaderReading;
