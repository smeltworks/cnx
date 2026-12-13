import TypeMapping from "./mapType";
import ForeignTypeFacts from "./ForeignTypeFacts";

/**
 * A type name the language knows without any file declaring it.
 *
 * There are two kinds. One is a cnx built-in: `u8`, `string<8>`, or a
 * parameter's unsized `string` (#2160), which 1.4 settles as the bare name
 * `string` because the string type has no capacity to record for it. The
 * other is a C type the language knows by name, such as `uint8_t` or
 * `size_t`, which a system header declares (`ForeignTypeFacts`).
 *
 * A generated header asks two questions about each type name it writes:
 * does the name need a declaration from somewhere else, and can only the
 * source's own C includes give it one. A name known here answers no to both,
 * so both questions read this one answer.
 */
class KnownTypeNames {
  static isKnown(name: string): boolean {
    return (
      TypeMapping.isBuiltInType(name) || ForeignTypeFacts.isKnownSpelling(name)
    );
  }
}

export default KnownTypeNames;
