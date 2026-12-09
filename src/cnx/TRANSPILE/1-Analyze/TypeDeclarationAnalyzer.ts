/**
 * A declared type whose own shape is invalid: E0893 and E0953 (ADR-034), a
 * bitmap field typed by what is not an enum (E0950) or by an enum too wide for
 * it (E0951, #2583), and an enum
 * member's value that is negative (E0894), has no value (E0909), overflows
 * (E0910) or leaves `i32` (E0911) -- ADR-017 "Member Values", #1669.
 *
 * #1531. Both rules were throws in 1.3 Declare's collectors, so each reached
 * the user as `1:0 Code generation failed: Error: ...` -- no code, no
 * position, and a prefix naming a pass that never saw the declaration. A
 * throw also stopped the run at the first offender, so a file declaring three
 * bad bitmaps reported one.
 *
 * 1.3 still records the facts: each field's width beside the bitmap's size,
 * and each member's value. This asks the one question of them, so a width or
 * a value is derived once, by its collector, and judged once, here.
 *
 * The declarations are read from the symbol table rather than the tree. That
 * is what makes a scope-declared bitmap or enum one of them with nothing
 * extra: 1.3 registers it under the file like any other.
 */

import ConstantDiagnostics from "./helpers/ConstantDiagnostics";
import type IBitmapFieldSymbol from "../../types/symbols/IBitmapFieldSymbol";
import type IRepeatedBitmapField from "../../types/IRepeatedBitmapField";
import type IBitmapSymbol from "../../types/symbols/IBitmapSymbol";
import TypeResolver from "../../utils/TypeResolver";
import type IEnumMemberSymbol from "../../types/symbols/IEnumMemberSymbol";
import type IEnumSymbol from "../../types/symbols/IEnumSymbol";
import type TEnumMemberValue from "../../types/TEnumMemberValue";
import type IAnalysisContext from "./types/IAnalysisContext";
import type ITypeDeclarationError from "./types/ITypeDeclarationError";
import SourceOrder from "../../utils/SourceOrder";
import BitRangeText from "../../utils/BitRangeText";
import ReservedGapName from "../../utils/ReservedGapName";

class TypeDeclarationAnalyzer {
  public constructor(private readonly context: IAnalysisContext) {}

  public analyze(): ITypeDeclarationError[] {
    const found: ITypeDeclarationError[] = [];
    const declared = this.context.symbolTable.getTSymbolsByFile(
      this.context.sourceFile,
    );
    for (const symbol of declared) {
      if (symbol.kind === "bitmap") {
        found.push(
          ...TypeDeclarationAnalyzer.bitmapWidth(symbol),
          ...TypeDeclarationAnalyzer.repeatedFieldNames(symbol),
        );
      } else if (symbol.kind === "enum") {
        found.push(...this.enumValues(symbol));
      }
    }
    // The table's order is registration order, not the source's.
    return found.sort(SourceOrder.bySpan);
  }

  /**
   * #2583: each bitmap field typed by a name that is not a cnx enum (E0950),
   * or by an enum whose highest value the field's width cannot hold (E0951).
   *
   * Run after the undefined-type check, so a name that denotes nothing is
   * E0426 there, and every name reaching here denotes something. Whether it
   * is an enum, and its highest value, are asked of the names the file sees,
   * so an enum from an included file counts.
   */
  public analyzeFieldTypes(): ITypeDeclarationError[] {
    const found: ITypeDeclarationError[] = [];
    const declared = this.context.symbolTable.getTSymbolsByFile(
      this.context.sourceFile,
    );
    for (const symbol of declared) {
      if (symbol.kind !== "bitmap") continue;
      for (const field of symbol.fields.values()) {
        const error = this.fieldTypeError(symbol, field);
        if (error !== null) found.push(error);
      }
    }
    return found.sort(SourceOrder.bySpan);
  }

  private fieldTypeError(
    bitmap: IBitmapSymbol,
    field: IBitmapFieldSymbol,
  ): ITypeDeclarationError | null {
    if (field.type === null) return null;
    const typeName = TypeResolver.getTypeName(field.type);
    const named = `${bitmap.cnxScopedName}.${field.name}`;
    const symbols = this.context.symbols;
    // The enum 1.3 resolved the field's type to; none for a type written
    // that names no cnx enum
    const enumType =
      symbols.bitmapFields.get(bitmap.fullyQualifiedCName)?.get(field.name)
        ?.enumType ?? null;
    if (enumType === null) {
      return {
        code: "E0950",
        span: field.span,
        message: `Bitmap field '${named}' is typed by '${typeName}', which is not a cnx enum`,
        helpText:
          "A bitmap field holds an integer, or the value of an enum declared in cnx (ADR-034). Name an enum, or drop the type",
      };
    }
    const range = symbols.enumValueRanges.get(enumType);
    if (range === undefined || range.highest < 2 ** field.width) return null;
    return {
      code: "E0951",
      span: field.span,
      message: `Enum '${enumType}' does not fit bitmap field '${named}': its highest value ${range.highest} needs ${range.bits} bits, and the field has ${field.width}`,
      helpText:
        "Every value of a field's enum must fit the field (ADR-034). Widen the field, or type it by an enum whose values fit",
    };
  }

  private static bitmapWidth(bitmap: IBitmapSymbol): ITypeDeclarationError[] {
    // #2584: the total 1.3 counted over every field the source writes, a
    // repeated name's included. Adding up the map here instead -- one field
    // per name -- reported a bitmap whose fields fill it as short, and passed
    // one that overflows.
    const totalBits = bitmap.declaredFieldBits;
    if (totalBits === bitmap.bitWidth) {
      return [];
    }
    // `bitmap${N}` is the keyword itself, not a guess at it: ADR-034 names
    // each bitmap type by the number of bits it holds.
    return [
      {
        code: "E0893",
        span: bitmap.span,
        // the bitmap declared here: no other file supplies its fields (#2584)
        aboutItsPosition: true,
        message: `Bitmap '${bitmap.cnxScopedName}' has ${totalBits} bits but bitmap${bitmap.bitWidth} requires exactly ${bitmap.bitWidth} bits`,
        helpText:
          "A bitmap's field widths must add up to its size (ADR-034). Resize a field, or declare the bitmap with the size its fields add up to",
      },
    ];
  }

  /**
   * E0953 (#2584): a field name used more than once in one bitmap, at each
   * repeat against the name's first field. 1.3 Declare found each repeat and
   * paired it with that first field; this only reads the pair. A name is
   * unique within its bitmap, so another bitmap's fields never count.
   */
  private static repeatedFieldNames(
    bitmap: IBitmapSymbol,
  ): ITypeDeclarationError[] {
    return bitmap.repeatedFields.map(
      ({ field, first }: IRepeatedBitmapField) => ({
        code: "E0953",
        span: field.span,
        aboutItsPosition: true,
        // "more than once", not "twice": a third use is reported too, and
        // each repeat is set against the first (#2584 review)
        message: `Bitmap '${bitmap.cnxScopedName}' names field '${field.name}' more than once: first at ${TypeDeclarationAnalyzer.fieldPosition(first)}, again at ${TypeDeclarationAnalyzer.fieldPosition(field)}`,
        helpText: TypeDeclarationAnalyzer.repeatedFieldHelp(bitmap, field.name),
      }),
    );
  }

  /**
   * Numbering is the fix for a gap only: a gap is a `Reserved` field
   * (ADR-034, "`Reserved` Fields"), and one that occurs more than once is
   * spelled `Reserved1`, `Reserved2`, as the importer spells the gaps it finds
   * (ADR-072). Any other repeated name is two fields that each want a name of
   * their own, not `Run1` and `Run2` (#2584 review). `ReservedGapName` decides
   * what a gap is: exactly `Reserved` and digits only, so `RESERVED` and
   * `ReservedBits` are fields. The hint names one number per use of the gap,
   * counted from the repeats 1.3 Declare recorded, so a gap written three
   * times gets three names. The suggested names skip any the bitmap already
   * uses, read from the names 1.3 Declare stored, so following the hint never
   * makes a fresh repeat (#2584 review).
   */
  private static repeatedFieldHelp(
    bitmap: IBitmapSymbol,
    name: string,
  ): string {
    const help = "Give each field of a bitmap its own name (ADR-034)";
    if (!ReservedGapName.isGap(name)) {
      return help;
    }
    const uses =
      1 +
      bitmap.repeatedFields.filter(({ field }) => field.name === name).length;
    const names = ReservedGapName.unusedNumberedNames(bitmap.fields, uses);
    return `${help}. Number a gap that occurs more than once: ${names.join(", ")}`;
  }

  /** A field's source position and the bits it occupies: `18:17 (bits 1-3)`. */
  private static fieldPosition(field: IBitmapFieldSymbol): string {
    return `${field.span.line}:${field.span.column} (${BitRangeText.of(field)})`;
  }

  /**
   * #1669: each member's value as 1.4 Resolve settled it (ADR-017 "Member
   * Values") -- the symbol table holds what 1.3 recorded, which is the value
   * as written, not its number.
   */
  private enumValues(enumSymbol: IEnumSymbol): ITypeDeclarationError[] {
    const settled = this.context.program.enumMemberValues(
      enumSymbol.fullyQualifiedCName,
    );
    return [...enumSymbol.members.values()].flatMap((member, index) => {
      const error = TypeDeclarationAnalyzer.memberError(
        enumSymbol,
        member,
        settled[index],
      );
      return error === null ? [] : [error];
    });
  }

  private static memberError(
    enumSymbol: IEnumSymbol,
    member: IEnumMemberSymbol,
    settled: TEnumMemberValue | undefined,
  ): ITypeDeclarationError | null {
    const named = `${enumSymbol.cnxScopedName}.${member.name}`;
    switch (settled?.kind) {
      case "value":
        return settled.value >= 0n
          ? null
          : {
              code: "E0894",
              span: member.span,
              aboutItsPosition: true,
              message: `Negative values not allowed in enum (found ${settled.value} in ${named})`,
              helpText:
                "An enum member's value is 0 or more (ADR-017). Use a non-negative value",
            };
      case "notConstant":
      case "foreign": {
        const why = ConstantDiagnostics.why(settled);
        return why === null
          ? null
          : {
              code: "E0909",
              span: member.span,
              message: `Enum member value must be known at compile time (${named}): ${why}`,
              helpText:
                "A member's value is built from literals, read-only bindings, length properties, casts and the members of its enum declared above it (ADR-017)",
            };
      }
      case "overflow":
        return {
          code: "E0910",
          span: member.span,
          aboutItsPosition: true,
          message: `Enum member value overflows ${settled.typeName} at compile time (${named}): the arithmetic would clamp or wrap (ADR-044)`,
          helpText: ConstantDiagnostics.OVERFLOW_HELP,
        };
      case "outOfRange":
        return {
          code: "E0911",
          span: member.span,
          aboutItsPosition: true,
          message: `Enum member value does not fit i32 (found ${settled.value} in ${named})`,
          helpText:
            "A member's value is an i32 (ADR-017). Use a value of at most 2147483647",
        };
      default:
        // `follows`: its value is the member above's, reported there
        return null;
    }
  }
}

export default TypeDeclarationAnalyzer;
