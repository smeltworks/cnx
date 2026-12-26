/**
 * StructCollector - Collects struct and union symbols from C parse trees.
 */

import type TStructLayout from "../../../../types/TStructLayout";
import type ICFieldSyntax from "../../../2-Parse/types/ICFieldSyntax";
import type ICAnonymousStructSyntax from "../../../2-Parse/types/ICAnonymousStructSyntax";
import type ICStructSyntax from "../../../2-Parse/types/ICStructSyntax";
import type IHeaderDeclaratorSyntax from "../../../2-Parse/types/IHeaderDeclaratorSyntax";
import type ICStructSymbol from "../../../../types/symbols/c/ICStructSymbol";
import type ICFieldInfo from "../../../../types/symbols/c/ICFieldInfo";
import ESourceLanguage from "../../../../utils/types/ESourceLanguage";
import SymbolTable from "../../SymbolTable";
import SymbolUtils from "../../SymbolUtils";
import DeclaratorTypes from "../../../2-Parse/shared/DeclaratorTypes";
import type ISourceSpan from "../../../../types/ISourceSpan";

/**
 * Options for struct collection.
 * Consolidates optional parameters to avoid exceeding 7-parameter limit.
 */
interface ICollectOptions {
  /** The typedef that names a struct written with no tag */
  typedefName?: string | null;
  /** Whether a typedef of its declaration has the tag's name too */
  tagIsTypedef?: boolean;
  /** Array to collect warnings */
  warnings?: string[];
}

class StructCollector {
  /**
   * Collect a struct or union symbol from a specifier context.
   *
   * @param structSpec The struct/union specifier context
   * @param sourceFile Source file path
   * @param span Source span of the declaration
   * @param symbolTable Optional symbol table for field tracking
   * @param options Optional collection options (typedef info, warnings)
   */
  static collect(
    structSpec: ICStructSyntax,
    sourceFile: string,
    span: ISourceSpan,
    symbolTable: SymbolTable | null,
    options: ICollectOptions = {},
  ): ICStructSymbol | null {
    const { typedefName, tagIsTypedef, warnings } = options;
    const tag = structSpec.tag;

    // Use typedef name for anonymous structs (e.g., typedef struct { ... } AppConfig;)
    const name = tag || typedefName;
    if (!name) return null; // Skip if no name available

    const isUnion = structSpec.isUnion;

    // Extract fields if struct has a body
    const fields = StructCollector.collectFields(
      structSpec,
      name,
      sourceFile,
      symbolTable,
      warnings,
    );

    // A tag needs the 'struct' keyword where no typedef has its name: the
    // `NamedPoint` of "struct NamedPoint { ... };", and the `_widget` of
    // "typedef struct _widget { ... } widget_t;" (#1609). But "typedef struct
    // { ... } Rectangle;" -> just "Rectangle var"
    const needsStructKeyword = Boolean(tag && !tagIsTypedef);

    // Issue #958: Record struct tag body for query-time opaque resolution
    if (symbolTable && structSpec.hasBody && tag) {
      symbolTable.markStructTagHasBody(tag);
    }

    return {
      kind: "struct",
      name,
      sourceFile,
      span,
      sourceLanguage: ESourceLanguage.C,
      visibility: "public",
      isUnion,
      needsStructKeyword,
      fields: fields.size > 0 ? fields : undefined,
    };
  }

  /**
   * Records what one typedef of a struct declares: a pointer to it, or the
   * struct itself. An array of it or a function returning it is neither.
   */
  static markTypedef(
    structSpec: ICStructSyntax,
    declarator: IHeaderDeclaratorSyntax,
    symbolTable: SymbolTable,
  ): void {
    const typedefName = declarator.name;
    if (!typedefName) return;

    // Issue #957/#1164: a pointer typedef ("typedef struct X *Y") is already
    // a pointer, not a handle, but the header still must not forward-declare
    // it as a struct. Record it.
    if (declarator.hasPointer) {
      symbolTable.markPointerTypedef(typedefName);
      return;
    }
    if (!DeclaratorTypes.declaresSpecifiedType(declarator)) return;

    // Issue #948/#958: a typedef declared against a forward-declared struct
    // -- the one handle mark (ADR-030). Such a type is held through a pointer
    // (ADR-006) unless a body arrives for its tag, which `OpaqueTypeResolution`
    // decides. Inline typedefs with bodies (typedef struct { ... } X;) are
    // concrete value types.
    if (!structSpec.hasBody) symbolTable.markOpaqueType(typedefName);

    // #2103: with or without a body, `typedef struct _w {...} w;` names one
    // type twice, and a C pointer argument check compares by that identity
    if (structSpec.tag) {
      symbolTable.registerStructTagAlias(structSpec.tag, typedefName);
    }
  }

  private static collectFields(
    structSpec: ICStructSyntax,
    structName: string,
    sourceFile: string,
    symbolTable: SymbolTable | null,
    warnings?: string[],
  ): ReadonlyMap<string, ICFieldInfo> {
    const fields = new Map<string, ICFieldInfo>();
    for (const field of structSpec.fields) {
      StructCollector.processField(field, structName, fields, warnings);
      if (symbolTable && field.anonymous) {
        StructCollector.collectAnonymous(
          field.anonymous,
          sourceFile,
          symbolTable,
          warnings,
        );
      }
    }
    const layout = StructCollector.layoutOf(structSpec);
    if (symbolTable && layout !== null) {
      symbolTable.setStructLayout(structName, layout, sourceFile);
    }
    if (symbolTable && structSpec.hasUnrecordedMember) {
      symbolTable.markStructMembersUnlisted(structName, sourceFile);
    }
    return fields;
  }

  /**
   * The members of a struct or union a header writes with no name, as a
   * member's type, a variable's, or that of a typedef of an array of it or a
   * pointer to it, recorded as a named struct's are, under the text that type
   * names it by, so a reading of it finds them (ADR-014, ADR-015). It has no
   * symbol: nothing can name it but what holds it.
   */
  static collectAnonymous(
    anonymous: ICAnonymousStructSyntax,
    sourceFile: string,
    symbolTable: SymbolTable,
    warnings?: string[],
  ): void {
    const fields = StructCollector.collectFields(
      anonymous.struct,
      anonymous.name,
      sourceFile,
      symbolTable,
      warnings,
    );
    symbolTable.registerCStructFields(anonymous.name, fields, sourceFile);
  }

  /** Why a struct's fields do not sum to its length, or null when they do */
  private static layoutOf(structSpec: ICStructSyntax): TStructLayout | null {
    if (structSpec.isUnion) return "union";
    if (structSpec.hasBitField) return "bit-packed";
    return structSpec.hasUnrecordedMember ? "unrecorded-member" : null;
  }

  private static processField(
    field: ICFieldSyntax,
    structName: string,
    fields: Map<string, ICFieldInfo>,
    warnings?: string[],
  ): void {
    const fieldName = field.declarator.name;
    if (!fieldName) return;
    if (warnings && SymbolUtils.isReservedFieldName(fieldName)) {
      warnings.push(
        SymbolUtils.getReservedFieldWarning("C", structName, fieldName),
      );
    }
    const arrayDimensions = field.declarator.arrayDimensions;
    const declaredType = DeclaratorTypes.declaredType(
      field.type,
      field.declarator,
    );
    const dims = arrayDimensions.length > 0 ? [...arrayDimensions] : undefined;
    const bitWidth = field.declarator.bitWidth;
    fields.set(fieldName, {
      name: fieldName,
      type: declaredType,
      arrayDimensions: dims,
      ...(bitWidth !== undefined && { bitWidth }),
    });
  }
}

export default StructCollector;
