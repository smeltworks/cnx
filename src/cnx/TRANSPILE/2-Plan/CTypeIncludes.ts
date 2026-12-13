/**
 * 2.2 Plan -- which system headers declare the C types a file emits.
 *
 * The one predicate for `<stdint.h>`, `<stdbool.h>` and `<stddef.h>` (#1927).
 * The `.c` asks it about the C types 2.2 planned (`IEmissionFacts.cTypes`),
 * and the `.h` about the C types its exported symbols map to
 * (`HeaderIncludes`). Different inputs, one question: "does this text use a
 * name that header declares?".
 *
 * Before #1927 the `.c` asked a different question -- "is this cnx name in
 * `TYPE_MAP`?" -- so `f32` pulled `<stdint.h>` into the `.c` while the `.h`,
 * asking about `float`, correctly did not.
 */

import SYSTEM_INCLUDE_TARGETS from "./SYSTEM_INCLUDE_TARGETS";
import ForeignTypeFacts from "../../utils/ForeignTypeFacts";
import type TSystemHeader from "../../types/TSystemHeader";

/**
 * The system headers a C type can be declared by, in the order a file
 * includes them. Which header declares which type is
 * `ForeignTypeFacts.declaringHeader`'s, beside the C types the language knows
 * by name, so a type cnx accepts without a header symbol has its header here.
 */
const DECLARING_HEADERS: ReadonlyArray<TSystemHeader> = [
  "stdint",
  "stdbool",
  "stddef",
];

class CTypeIncludes {
  /**
   * The system headers declaring any of `cTypes`, in `DECLARING_HEADERS`'
   * order: `<stdint.h>`, `<stdbool.h>`, `<stddef.h>`.
   *
   * @param cTypes C type spellings as emitted, decoration included
   *   (`uint8_t*`, `char[65]`)
   */
  static decide(cTypes: Iterable<string>): string[] {
    const declaring = new Set<TSystemHeader>();
    for (const cType of cTypes) {
      // A template's arguments are types it spells too (`Vector<uint32_t>`)
      for (const part of cType.split(/[<>,]/)) {
        const header = ForeignTypeFacts.declaringHeader(
          CTypeIncludes.baseTypeOf(part),
        );
        if (header) declaring.add(header);
      }
    }
    return DECLARING_HEADERS.filter((header) => declaring.has(header)).map(
      (header) => SYSTEM_INCLUDE_TARGETS[header],
    );
  }

  /**
   * The type without its pointer, array or qualifier decoration.
   *
   * `mapType` returns `uint8_t*` for a pointer and `char[65]` for a
   * `string<64>`, and the question here is about the element type either way.
   */
  private static baseTypeOf(cType: string): string {
    // Written without regular expressions on purpose. `/\s*\*+$/` and
    // `/\[[^\]]*\]$/` both let one quantifier feed another over the same
    // input, which SonarCloud flags as super-linear backtracking (S5852).
    // Index arithmetic answers the same question in one pass.
    const array = cType.indexOf("[");
    const withoutArray = array === -1 ? cType : cType.slice(0, array);
    const words = withoutArray.replaceAll("*", " ").trim().split(/\s+/);
    return words.at(-1) ?? "";
  }
}

export default CTypeIncludes;
