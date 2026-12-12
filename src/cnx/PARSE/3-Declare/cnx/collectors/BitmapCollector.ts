/**
 * BitmapCollector - Extracts bitmap type declarations from parse trees.
 * ADR-034: Bitmaps provide named access to bit regions within an integer backing type.
 *
 * Produces TType-based IBitmapSymbol with proper IScopeSymbol references.
 */

import type TDeclarationSyntax from "../../../../types/syntax/TDeclarationSyntax";
import ESourceLanguage from "../../../../utils/types/ESourceLanguage";
import IBitmapSymbol from "../../../../types/symbols/IBitmapSymbol";
import type IBitmapFieldSymbol from "../../../../types/symbols/IBitmapFieldSymbol";
import type IRepeatedBitmapField from "../../../../types/IRepeatedBitmapField";
import BITMAP_SIZE from "./BITMAP_SIZE";
import BITMAP_BACKING_TYPE from "./BITMAP_BACKING_TYPE";
import ScopeUtils from "../../../../utils/ScopeUtils";
import TVisibility from "../../../../types/TVisibility";
import MemberSymbolBase from "../utils/MemberSymbolBase";
import TypeUtils from "../utils/TypeUtils";
import type IDeclareTypeFacts from "../../types/IDeclareTypeFacts";

class BitmapCollector {
  /**
   * Collect a bitmap declaration and return an IBitmapSymbol.
   *
   * @param syntax The bitmap declaration as 1.2 lowered it (#1991)
   * @param sourceFile Source file path
   * @param scopePath The path of the scope this bitmap belongs to (dotted path, "" at file scope)
   * @param visibility ADR-016 visibility as declared (#1300)
   * @param typeFacts ADR-057 predicate: is this *qualified* name a scope type?
   * @returns The bitmap symbol with proper scope reference. Fields that do not
   *          fill its width are recorded as written: whether they must is
   *          ADR-034's rule, and 2.1 Analyze reports it as E0893 (#1531)
   *          from `declaredFieldBits`, the total counted here. A field whose
   *          name an earlier one already has is recorded as written too, in
   *          `repeatedFields` beside that first field, and reported as E0953
   *          (#2584).
   */
  static collect(
    syntax: Extract<TDeclarationSyntax, { kind: "bitmap" }>,
    sourceFile: string,
    scopePath: string,
    visibility: TVisibility,
    typeFacts?: IDeclareTypeFacts,
  ): IBitmapSymbol {
    const name = syntax.name;
    const bitmapType = syntax.bitmapType;
    const expectedBits = BITMAP_SIZE[bitmapType];
    const backingType = BITMAP_BACKING_TYPE[bitmapType];
    const span = syntax.span;

    // Collect fields with running bit offset. A name already declared keeps
    // its first field; the repeat is recorded with that first field, for 2.1
    // to report (#2584) -- never written over it. Names compare exactly as
    // written: cnx identifiers are case-sensitive, so `En` and `EN` are two.
    const fields = new Map<string, IBitmapFieldSymbol>();
    const repeatedFields: IRepeatedBitmapField[] = [];
    // #1318: a field hangs off the BITMAP, so its identity is the bitmap's
    // source-spelled name plus its own -- an index key, never emitted C.
    const identity = ScopeUtils.identityOf({ name, scopePath });
    const ownerScopedName = identity.cnxScopedName;
    let totalBits = 0;

    for (const member of syntax.members) {
      const fieldName = member.name;
      const width =
        member.width === null ? 1 : Number.parseInt(member.width, 10);

      const field: IBitmapFieldSymbol = {
        ...MemberSymbolBase.of({
          kind: "bitmap_field" as const,
          name: fieldName,
          parentScopedName: ownerScopedName,
          memberSpan: member.span,
          sourceFile,
          visibility,
        }),
        offset: totalBits,
        width,
        // #2583: recorded, not judged, as a register member's type is
        // (#1514): whether it names an enum may be a fact of an included
        // file, and a bare name inside a scope settles in 1.4 (ADR-057)
        type:
          member.type === null
            ? null
            : TypeUtils.resolveType(member.type, scopePath, typeFacts),
      };
      const first = fields.get(fieldName);
      if (first === undefined) {
        fields.set(fieldName, field);
      } else {
        repeatedFields.push({ field, first });
      }
      totalBits += width;
    }

    return {
      kind: "bitmap",
      name,
      scopePath,
      // #1285: identity computed once, from the scope chain, not
      // re-derived by every consumer.
      // #1318 review: the same identity the members were keyed by, not a
      // second call with the same arguments -- change one and the members
      // would keep the old parent name while this reported the new one.
      ...identity,
      sourceFile,
      span,
      sourceLanguage: ESourceLanguage.Cnx,
      visibility,
      backingType,
      bitWidth: expectedBits,
      declaredFieldBits: totalBits,
      fields,
      repeatedFields,
    };
  }
}

export default BitmapCollector;
