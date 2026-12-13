/**
 * 2.2 Plan -- every type name a file's public header will name.
 *
 * ## Why this is one function and not two predicates
 *
 * "Which types does this header name?" was derived twice, and both derivations
 * stopped in the same place: at functions and variables (#1520).
 *
 *   `Transpiler._headerNeedsUserCHeaders` branched on `symbol.kind`, handled
 *   `variable` and `function`, and answered `false` for a struct -- so a struct
 *   never asked for the header defining its FIELD's type.
 *
 *   `HeaderGeneratorUtils.collectExternalTypes` walked function returns,
 *   function parameters and variables, and had no struct-field loop.
 *
 * Four `tests/issue-502` headers declared `SeaDash::Parse::ParseResult result;`
 * and included nothing that defines it. Patching one derivation would have left
 * the other wrong, which is why the enumeration moved here instead: a type the
 * header names is a fact about the symbols, and it has one answer.
 *
 * ## It enumerates; it does not judge
 *
 * Whether a name is a builtin, local, forward-declarable or needs an include
 * are all different questions with different answers, asked by different
 * callers. Deciding any of them here would put a second question in a function
 * that answers one -- and it is exactly how the `::` skip came to serve two
 * masters, right for "can this be forward-declared" and wrong for "does this
 * need an include".
 */

import RegisterInstance from "../../utils/RegisterInstance";
import type TSymbol from "../../types/symbols/TSymbol";
import type TType from "../../types/TType";
import type THeaderNamedType from "../../types/THeaderNamedType";
import TTypeUtils from "../../utils/TTypeUtils";
import TypeResolver from "../../utils/TypeResolver";

class HeaderTypeNames {
  /**
   * Every type name the header's declarations will name, bare.
   *
   * @param symbols what the file's header declares, as `PublicInterface`
   *   settled it (`IPublicInterfacePlan.declares`)
   */
  static collect(symbols: readonly TSymbol[]): Set<string> {
    const named = new Set<string>();
    for (const symbol of symbols) {
      HeaderTypeNames.eachTypeOf(symbol, (type) =>
        named.add(
          typeof type === "string" ? type : TypeResolver.getTypeName(type),
        ),
      );
    }
    named.delete("");
    return named;
  }

  /**
   * Every type the header's declarations name that a header could declare,
   * as 1.4 settled it: a struct, an enum or an external type
   * (`THeaderNamedType`), an array's element included. A cnx struct or enum
   * is one too; which are is the caller's question.
   *
   * @param symbols what the file's header declares, as `PublicInterface`
   *   settled it (`IPublicInterfacePlan.declares`)
   */
  static headerNamed(symbols: readonly TSymbol[]): THeaderNamedType[] {
    const found: THeaderNamedType[] = [];
    for (const symbol of symbols) {
      HeaderTypeNames.eachTypeOf(symbol, (type) => {
        if (typeof type === "string") return;
        let element = type;
        while (element.kind === "array") element = element.elementType;
        if (TTypeUtils.isHeaderNamed(element)) found.push(element);
      });
    }
    return found;
  }

  /**
   * The types one symbol names, by kind: its settled type, or the name alone
   * where the symbol holds no more than that.
   */
  private static eachTypeOf(
    symbol: TSymbol,
    visit: (type: TType | string) => void,
  ): void {
    if (symbol.kind === "variable") {
      visit(symbol.type);
      return;
    }

    if (symbol.kind === "function") {
      // #1209: an array return is a `void` function filling a buffer of the
      // element type, which is what the header names
      const returned = symbol.returnType;
      visit(returned.kind === "array" ? returned.elementType : returned);
      for (const parameter of symbol.parameters) {
        visit(parameter.type);
      }
      return;
    }

    // A struct's own name is not what it NAMES -- its fields are. The struct is
    // declared by this header, so it needs nothing included for itself; the
    // types of its fields may need a great deal (#1520).
    if (symbol.kind === "struct") {
      for (const field of symbol.fields.values()) {
        visit(field.type);
      }
      return;
    }

    // A bitmap emits `typedef uint8_t Flags;`, and that `uint8_t` is the one
    // type it names. It is not on a field and not on the symbol's own `type` --
    // it is `backingType`, which is why the first version of this missed it and
    // twelve bitmap headers lost `<stdint.h>`. `headers:standalone:check`
    // caught it, for the second time on the same construct.
    if (symbol.kind === "bitmap") {
      visit(symbol.backingType);
      return;
    }

    // ADR-072: a register type a parameter takes is written as its layout,
    // which spells each member's type and pads its gaps with `uint8_t`
    if (RegisterInstance.isType(symbol) && symbol.isParameterLayout) {
      for (const member of symbol.members.values()) {
        visit(member.type);
      }
      visit("u8");
    }
  }
}

export default HeaderTypeNames;
