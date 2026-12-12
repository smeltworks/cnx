import type IHeaderFieldReading from "../types/IHeaderFieldReading";
import type IHeaderReadable from "../types/IHeaderReadable";
import type IHeaderTypeReading from "../types/IHeaderTypeReading";
import type THeaderTypeReader from "../types/THeaderTypeReader";
import type TType from "../types/TType";
import TTypeUtils from "./TTypeUtils";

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
  static elementOf(reading: IHeaderTypeReading): IHeaderTypeReading {
    return reading.each ?? reading;
  }
}

export default HeaderReading;
