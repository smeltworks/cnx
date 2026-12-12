/**
 * #2531: a header's type named in a cnx declaration means the declaration
 * that the declaring file's own headers make. A file that includes the
 * declaring file reads the declaration without including those headers, so
 * looking the name up among its own headers takes whichever declaration the
 * build read first. Where two headers declare the name differently, that is
 * the wrong type, by include order: a false E0869, or a narrowing with none,
 * or `cnx_clamp_add_u8` on a `uint32_t`.
 *
 * So 1.4 reads the name once, in the declaring file's headers, and records
 * the reading on the settled type, as `CallbackCompatibility` records the
 * typedef a using file resolved. Every reader takes the record.
 */

import type IResolvedSymbols from "../../types/IResolvedSymbols";
import type ITargetDescription from "../../types/ITargetDescription";
import ForeignTypeFacts from "../../utils/ForeignTypeFacts";
import type THeaderTypeReader from "./types/THeaderTypeReader";

class HeaderTypeReadings {
  /**
   * How one file's declarations read a header's type: a name that is a cnx
   * struct, enum, bitmap or register type there is cnx's, as the typer
   * decides it; any other the file's headers declare is theirs. A C++
   * `external` name is always a header's.
   *
   * @param headers the file's own headers, or null for a run with none
   * @param isCnxType whether the file sees a cnx type of that C name
   */
  static readerFor(
    headers: IResolvedSymbols | null,
    isCnxType: (cName: string) => boolean,
    target: ITargetDescription | null,
  ): THeaderTypeReader {
    return (type) => {
      if (headers === null) return null;
      if (
        type.kind !== "external" &&
        (isCnxType(type.name) ||
          !ForeignTypeFacts.isForeignType(type.name, headers, target))
      ) {
        return null;
      }
      return ForeignTypeFacts.reading(type.name, headers, target);
    };
  }
}

export default HeaderTypeReadings;
