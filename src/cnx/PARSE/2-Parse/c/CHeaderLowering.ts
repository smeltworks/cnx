/**
 * 1.2: a C header's tree, turned into the plain data 1.3 declares from
 * (#1991: the tree never leaves 1.2).
 */
import type {
  CompilationUnitContext,
  DeclarationContext,
  DeclarationSpecifiersContext,
  DeclaratorContext,
  EnumSpecifierContext,
  FunctionDefinitionContext,
  InitDeclaratorListContext,
  ParameterDeclarationContext,
  PointerContext,
  SpecifierQualifierListContext,
  StructDeclarationContext,
  StructDeclarationListContext,
  StructOrUnionSpecifierContext,
  TypeSpecifierContext,
} from "./grammar/CParser";
import {
  DirectDeclaratorContext,
  TypeQualifierListContext,
} from "./grammar/CParser";
import type ICHeaderSyntax from "../types/ICHeaderSyntax";
import type IHeaderDeclaratorSyntax from "../types/IHeaderDeclaratorSyntax";
import type ICEnumSyntax from "../types/ICEnumSyntax";
import type ICFieldSyntax from "../types/ICFieldSyntax";
import type ICStructSyntax from "../types/ICStructSyntax";
import type ICAnonymousStructSyntax from "../types/ICAnonymousStructSyntax";
import type ICTypeSpecifierSyntax from "../types/ICTypeSpecifierSyntax";
import type TCExternalDeclarationSyntax from "../types/TCExternalDeclarationSyntax";
import type IExtractedParameter from "../shared/IExtractedParameter";
import ParameterExtractorUtils from "../shared/ParameterExtractorUtils";
import DeclaratorTypes from "../shared/DeclaratorTypes";
import ArrayDimensionText from "../../../utils/ArrayDimensionText";
import AnonymousStructName from "../../../utils/AnonymousStructName";
import type IAnonymousMemberSpelling from "../../../utils/types/IAnonymousMemberSpelling";
import LiteralUtils from "../../../utils/LiteralUtils";
import ParserUtils from "../../../utils/ParserUtils";
import SpacedText from "../shared/SpacedText";

/** `DeclarationSpecifiersContext` and `DeclarationSpecifiers2Context` alike */
interface IQualifiedSpecifiers {
  declarationSpecifier(): ReadonlyArray<{
    typeQualifier(): { getText(): string } | null;
  }>;
}

class CHeaderLowering {
  static header(
    tree: CompilationUnitContext,
  ): Omit<ICHeaderSyntax, "undefinedMacros"> {
    const declarations: TCExternalDeclarationSyntax[] = [];
    for (const externalDeclaration of tree
      .translationUnit()
      ?.externalDeclaration() ?? []) {
      const functionDefinition = externalDeclaration.functionDefinition();
      if (functionDefinition) {
        declarations.push(
          CHeaderLowering.functionDefinition(functionDefinition),
        );
        continue;
      }
      const decl = externalDeclaration.declaration();
      const lowered = decl ? CHeaderLowering.declaration(decl) : null;
      if (lowered) declarations.push(lowered);
    }
    return { declarations };
  }

  private static functionDefinition(
    functionDefinition: FunctionDefinitionContext,
  ): TCExternalDeclarationSyntax {
    const declarationSpecifiers = functionDefinition.declarationSpecifiers();
    const declarator = functionDefinition.declarator();
    return {
      kind: "functionDefinition",
      span: ParserUtils.getSpan(functionDefinition),
      typeSpecifiers: declarationSpecifiers
        ? CHeaderLowering.typeSpecifiers(declarationSpecifiers)
        : [],
      declarator: declarator ? CHeaderLowering.declarator(declarator) : null,
    };
  }

  private static declaration(
    decl: DeclarationContext,
  ): TCExternalDeclarationSyntax | null {
    const declarationSpecifiers = decl.declarationSpecifiers();
    if (!declarationSpecifiers) return null;
    const specs = declarationSpecifiers.declarationSpecifier();
    const typeSpecs = specs.flatMap((spec) => spec.typeSpecifier() ?? []);
    const structSpec = typeSpecs
      .find((t) => t.structOrUnionSpecifier())
      ?.structOrUnionSpecifier();
    const enumSpec = typeSpecs.find((t) => t.enumSpecifier())?.enumSpecifier();
    const span = ParserUtils.getSpan(decl);
    const initDeclaratorList = decl.initDeclaratorList();
    const prototype = CHeaderLowering.misreadPrototype(
      typeSpecs,
      initDeclaratorList?.initDeclarator().map((d) => d.declarator()) ?? [],
    );
    const typeSpecifiers = CHeaderLowering.typeSpecifiers(
      declarationSpecifiers,
    );
    const struct = structSpec ? CHeaderLowering.struct(structSpec) : null;
    return {
      kind: "declaration",
      span,
      isTypedef: CHeaderLowering.hasStorageClass(
        declarationSpecifiers,
        "typedef",
      ),
      isExtern: CHeaderLowering.hasStorageClass(
        declarationSpecifiers,
        "extern",
      ),
      isVolatile: CHeaderLowering.hasQualifier(
        declarationSpecifiers,
        "volatile",
      ),
      isConst: CHeaderLowering.hasQualifier(declarationSpecifiers, "const"),
      typeSpecifiers:
        prototype === null ? typeSpecifiers : typeSpecifiers.slice(0, -1),
      struct,
      anonymous:
        structSpec && struct && CHeaderLowering.isUnnamed(structSpec)
          ? { name: CHeaderLowering.anonymousStructText(structSpec), struct }
          : null,
      enum: enumSpec ? CHeaderLowering.enum(enumSpec) : null,
      declarators: CHeaderLowering.declarators(prototype, initDeclaratorList),
    };
  }

  /**
   * A declaration's declarators: the prototype GCC's grammar misread as a
   * type, else each declarator that lowers; null when it declares none
   */
  private static declarators(
    prototype: IHeaderDeclaratorSyntax | null,
    initDeclaratorList: InitDeclaratorListContext | null,
  ): IHeaderDeclaratorSyntax[] | null {
    if (prototype !== null) return [prototype];
    if (!initDeclaratorList) return null;
    return initDeclaratorList.initDeclarator().flatMap((initDeclarator) => {
      const declarator = initDeclarator.declarator();
      const lowered = declarator
        ? CHeaderLowering.declarator(declarator)
        : null;
      return lowered ? [lowered] : [];
    });
  }

  /**
   * Whether a type qualifier token is among the specifiers. `getText()` joins
   * tokens with no separator, so a substring test would read `constraint_t`
   * as `const` and `nonvolatile_cfg_t` as `volatile`.
   */
  private static hasQualifier(
    specifiers: IQualifiedSpecifiers,
    qualifier: string,
  ): boolean {
    return specifiers
      .declarationSpecifier()
      .some((spec) => spec.typeQualifier()?.getText() === qualifier);
  }

  private static hasStorageClass(
    declarationSpecifiers: DeclarationSpecifiersContext,
    storage: string,
  ): boolean {
    return declarationSpecifiers
      .declarationSpecifier()
      .some((spec) => spec.storageClassSpecifier()?.getText() === storage);
  }

  private static typeSpecifiers(
    declarationSpecifiers: Pick<
      DeclarationSpecifiersContext,
      "declarationSpecifier"
    >,
  ): ICTypeSpecifierSyntax[] {
    return declarationSpecifiers.declarationSpecifier().flatMap((spec) => {
      const typeSpec = spec.typeSpecifier();
      if (!typeSpec) return [];
      return [
        {
          text: CHeaderLowering.typeSpecifierText(typeSpec),
          typedefName: typeSpec.typedefName()?.getText() ?? null,
        },
      ];
    });
  }

  /**
   * A declarator, or null for one error recovery left without its direct
   * declarator (an unpreprocessed `#ifdef` branch's `int a, 8[2];`): only that
   * declarator is skipped, not the header
   */
  private static declarator(
    declarator: DeclaratorContext,
  ): IHeaderDeclaratorSyntax | null {
    const directDeclarator = CHeaderLowering.directDeclaratorOf(declarator);
    if (directDeclarator === null) return null;
    const held = CHeaderLowering.parenthesized(directDeclarator);
    if (held !== null) return CHeaderLowering.unwrapped(declarator, held);
    // `f(int)` and `f()`; `(x)` is a parenthesized declarator, not a list
    const hasParams =
      directDeclarator.parameterTypeList() !== null ||
      (directDeclarator.LeftParen() !== null &&
        directDeclarator.declarator() === null);
    const isFunctionPointer =
      hasParams && CHeaderLowering.listAppliesToPointer(directDeclarator);
    return {
      name: CHeaderLowering.declaratorName(declarator),
      isFunction: hasParams,
      hasPointer: declarator.pointer() !== null,
      pointerDepth: CHeaderLowering.pointerDepth(declarator),
      functionPointerParams: isFunctionPointer
        ? CHeaderLowering.parameterListText(
            directDeclarator.parameterTypeList(),
          )
        : null,
      parameters: CHeaderLowering.parameters(declarator),
      // `parameterList ',' '...'`: the ellipsis has no accessor of its own
      isVariadic:
        (directDeclarator.parameterTypeList()?.getChildCount() ?? 0) > 1,
      ...(hasParams &&
        directDeclarator.parameterTypeList() === null && {
          isUnprototyped: true,
        }),
      isConstMember: false,
      arrayDimensions: ArrayDimensionText.parseC(directDeclarator.getText()),
    };
  }

  /** The generated accessor claims non-null; a recovery tree breaks that */
  /** `char const* text`, not getText()'s `charconst*text` */
  private static parameterListText(
    list: ReturnType<DirectDeclaratorContext["parameterTypeList"]>,
  ): string {
    return list === null ? "" : SpacedText.of(list);
  }

  /**
   * `( D )` with no list or size of its own declares what `D` does:
   * `int (read_value(void));` is a function and `int (x);` a variable. Null
   * for any other direct declarator, `(*f)(void)` included.
   */
  private static parenthesized(
    directDeclarator: DirectDeclaratorContext,
  ): DeclaratorContext | null {
    if (directDeclarator.directDeclarator() !== null) return null;
    return directDeclarator.declarator();
  }

  /**
   * Whether the declarator a parameter list applies to is a pointer, through
   * any parentheses that only group it: `(*f)(void)` and `((*f))(void)` both
   * declare a pointer to a function, and `(f)(void)` a function (Devin, #2746)
   */
  private static listAppliesToPointer(
    directDeclarator: DirectDeclaratorContext,
  ): boolean {
    let held = directDeclarator.directDeclarator()?.declarator() ?? null;
    while (held !== null) {
      if (held.pointer() !== null) return true;
      const inner = CHeaderLowering.directDeclaratorOf(held);
      held = inner === null ? null : CHeaderLowering.parenthesized(inner);
    }
    return false;
  }

  /** `held`'s declarator, under the pointers written outside its parentheses */
  private static unwrapped(
    declarator: DeclaratorContext,
    held: DeclaratorContext,
  ): IHeaderDeclaratorSyntax | null {
    const inner = CHeaderLowering.declarator(held);
    if (inner === null) return null;
    const outer = CHeaderLowering.pointerDepth(declarator);
    return {
      ...inner,
      hasPointer: inner.hasPointer || outer > 0,
      pointerDepth: inner.pointerDepth + outer,
    };
  }

  private static directDeclaratorOf(
    declarator: DeclaratorContext | null,
  ): DirectDeclaratorContext | null {
    return declarator?.getRuleContext(0, DirectDeclaratorContext) ?? null;
  }

  /** The `*`s a declarator's pointer spells */
  private static pointerDepth(declarator: DeclaratorContext | null): number {
    return (declarator?.pointer()?.getText() ?? "").split("*").length - 1;
  }

  private static declaratorName(
    declarator: DeclaratorContext | null,
  ): string | null {
    let directDeclarator = declarator?.directDeclarator() ?? null;
    while (directDeclarator) {
      const identifier = directDeclarator.Identifier();
      if (identifier) return identifier.getText();
      const nested = directDeclarator.declarator();
      if (nested) return CHeaderLowering.declaratorName(nested);
      directDeclarator = directDeclarator.directDeclarator();
    }
    return null;
  }

  private static parameters(
    declarator: DeclaratorContext,
  ): IExtractedParameter[] {
    const parameterList = CHeaderLowering.directDeclaratorOf(declarator)
      ?.parameterTypeList()
      ?.parameterList();
    if (!parameterList) return [];
    return ParameterExtractorUtils.processParameterList(
      parameterList,
      CHeaderLowering.parameter,
    );
  }

  private static parameter(
    parameterDeclaration: ParameterDeclarationContext,
  ): IExtractedParameter | null {
    const declarationSpecifiers = parameterDeclaration.declarationSpecifiers();
    if (!declarationSpecifiers) {
      return CHeaderLowering.unnamedParameter(parameterDeclaration);
    }
    const declarator = parameterDeclaration.declarator();
    const directText =
      CHeaderLowering.directDeclaratorOf(declarator)?.getText() ?? "";
    return {
      ...ParameterExtractorUtils.buildParameterInfo(
        declarator,
        ...CHeaderLowering.parameterShape(
          declarationSpecifiers,
          CHeaderLowering.typeSpecifiers(declarationSpecifiers),
          declarator?.pointer() ?? null,
          directText,
        ),
        CHeaderLowering.declaratorName,
      ),
      ...CHeaderLowering.declaratorExtras(
        CHeaderLowering.hasQualifier(declarationSpecifiers, "volatile"),
        directText,
      ),
    };
  }

  /**
   * `char *fgets(char *restrict, int, FILE *restrict)`: a parameter with no name
   * (newlib spells its prototypes that way) is still a parameter. `(void)` is none.
   */
  private static unnamedParameter(
    parameterDeclaration: ParameterDeclarationContext,
  ): IExtractedParameter | null {
    const specifiers = parameterDeclaration.declarationSpecifiers2();
    if (!specifiers) return null;
    const abstract = parameterDeclaration.abstractDeclarator();
    const typeSpecifiers = CHeaderLowering.typeSpecifiers(specifiers);
    if (
      abstract === null &&
      DeclaratorTypes.baseType(typeSpecifiers) === "void"
    ) {
      return null;
    }
    const directText = abstract?.directAbstractDeclarator()?.getText() ?? "";
    const shape = CHeaderLowering.parameterShape(
      specifiers,
      typeSpecifiers,
      abstract?.pointer() ?? null,
      directText,
    );
    return {
      name: "",
      type: shape[0],
      isConst: shape[1],
      isArray: shape[2],
      ...CHeaderLowering.declaratorExtras(
        CHeaderLowering.hasQualifier(specifiers, "volatile"),
        directText,
      ),
    };
  }

  /**
   * A parameter's type, constness and array-ness, named or not (#2103
   * review): the `*`s of its own pointer -- not a nested one, which makes it
   * a pointer to a function or an array -- and a `[...]` after it. One
   * lowering, so `T (*rows)[4]` and `T (*)[4]` lower alike.
   */
  private static parameterShape(
    specifiers: IQualifiedSpecifiers,
    typeSpecifiers: readonly ICTypeSpecifierSyntax[],
    pointer: PointerContext | null,
    directText: string,
  ): [type: string, isConst: boolean, isArray: boolean] {
    return [
      DeclaratorTypes.withQualifiedPointers(
        DeclaratorTypes.baseType(typeSpecifiers),
        CHeaderLowering.pointerLevels(pointer),
      ),
      CHeaderLowering.hasQualifier(specifiers, "const"),
      directText.includes("[") && directText.includes("]"),
    ];
  }

  /**
   * The qualifiers written after each `*` of a pointer, outermost first:
   * `*const *` is `[["const"], []]`. A `^` (Clang's blocks) is no level.
   */
  private static pointerLevels(pointer: PointerContext | null): string[][] {
    const levels: string[][] = [];
    let current: string[] | null = null;
    for (const child of pointer?.children ?? []) {
      if (child instanceof TypeQualifierListContext) {
        current?.push(...child.typeQualifier().map((word) => word.getText()));
      } else {
        current = child.getText() === "*" ? [] : null;
        if (current !== null) levels.push(current);
      }
    }
    return levels;
  }

  /**
   * #1619: what a parameter's type string cannot carry -- a `volatile`
   * pointee, each `[...]` of an array, and whether the declarator nests (`(*f)(void)`, `(*rows)[4]`,
   * `f(void)`), which makes it a pointer to a function or to an array.
   */
  private static declaratorExtras(
    isVolatile: boolean,
    directText: string,
  ): {
    arrayDimensions?: string[];
    isNestedDeclarator?: true;
    isFunctionPointer?: true;
    isVolatile?: true;
  } {
    const qualifiers = isVolatile ? { isVolatile: true as const } : {};
    if (directText.includes("(")) {
      return {
        ...qualifiers,
        isNestedDeclarator: true,
        // `(*make)(void)`: a pointer to a function returning `type` (#2348 review)
        ...(/^\(\*\w*\)\(/.test(directText) && {
          isFunctionPointer: true as const,
        }),
      };
    }
    const open = directText.indexOf("[");
    if (open < 0) return qualifiers;
    // `[4][8]` splits on `]` to `[4`, `[8`, and a trailing empty part
    const dimensions = directText
      .slice(open)
      .split("]")
      .filter((part) => part.startsWith("["))
      .map((part) => part.slice(1));
    return { ...qualifiers, arrayDimensions: dimensions };
  }

  private static struct(
    structSpec: StructOrUnionSpecifierContext,
  ): ICStructSyntax {
    const declList = structSpec.structDeclarationList();
    const decls = declList?.structDeclaration() ?? [];
    return {
      tag: structSpec.Identifier()?.getText() ?? null,
      isUnion: structSpec.structOrUnion()?.getText() === "union",
      hasBody: declList !== null,
      hasBitField: decls.some((decl) =>
        (decl.structDeclaratorList()?.structDeclarator() ?? []).some(
          (structDecl) => structDecl.Colon() !== null,
        ),
      ),
      hasUnrecordedMember:
        declList !== null && CHeaderLowering.hasUnrecordedMember(declList),
      fields: decls.flatMap((decl) => CHeaderLowering.fields(decl)),
      enums: CHeaderLowering.memberEnums(decls),
    };
  }

  /** Every enum with a body among these members' specifiers, nested ones too */
  private static memberEnums(
    decls: readonly StructDeclarationContext[],
  ): ICEnumSyntax[] {
    const enums: ICEnumSyntax[] = [];
    for (const decl of decls) {
      for (
        let list = decl.specifierQualifierList();
        list !== null;
        list = list.specifierQualifierList()
      ) {
        const typeSpec = list.typeSpecifier();
        const enumSpec = typeSpec?.enumSpecifier();
        if (enumSpec?.enumeratorList()) {
          enums.push(CHeaderLowering.enum(enumSpec));
        }
        const nested = typeSpec
          ?.structOrUnionSpecifier()
          ?.structDeclarationList();
        if (nested) {
          enums.push(
            ...CHeaderLowering.memberEnums(nested.structDeclaration()),
          );
        }
      }
    }
    return enums;
  }

  private static fields(decl: StructDeclarationContext): ICFieldSyntax[] {
    const specifierQualifierList = decl.specifierQualifierList();
    const declaratorList = decl.structDeclaratorList();
    if (!specifierQualifierList || !declaratorList) return [];
    const misread = CHeaderLowering.misreadFieldName(decl);
    const type = CHeaderLowering.specifierQualifierText(
      specifierQualifierList,
      misread !== null,
    );
    const anonymous = CHeaderLowering.anonymousStruct(specifierQualifierList);
    return declaratorList.structDeclarator().flatMap((structDecl, index) => {
      const declarator = structDecl.declarator();
      let lowered = declarator ? CHeaderLowering.declarator(declarator) : null;
      if (index === 0 && misread !== null) {
        lowered = CHeaderLowering.nameDeclarator(misread);
      }
      const width = structDecl.constantExpression()?.getText();
      if (lowered && width !== undefined) {
        lowered = {
          ...lowered,
          bitWidth: LiteralUtils.cIntegerLiteral(width) ?? width,
        };
      }
      if (!lowered) return [];
      return [
        anonymous === null
          ? { type, declarator: lowered }
          : { type, declarator: lowered, anonymous },
      ];
    });
  }

  /**
   * The struct or union a member's type writes with no tag and a body,
   * named by the text the member's type spells it as
   */
  private static anonymousStruct(
    list: SpecifierQualifierListContext,
  ): ICAnonymousStructSyntax | null {
    for (
      let at: SpecifierQualifierListContext | null = list;
      at !== null;
      at = at.specifierQualifierList()
    ) {
      const structSpec = at.typeSpecifier()?.structOrUnionSpecifier();
      if (structSpec && CHeaderLowering.isUnnamed(structSpec)) {
        return {
          name: CHeaderLowering.anonymousStructText(structSpec),
          struct: CHeaderLowering.struct(structSpec),
        };
      }
    }
    return null;
  }

  /** A struct or union with no tag and a body, which a type names by its text */
  private static isUnnamed(structSpec: StructOrUnionSpecifierContext): boolean {
    return (
      structSpec.Identifier() === null &&
      structSpec.structDeclarationList() !== null
    );
  }

  /**
   * Whether a struct's body holds a member `fields` does not list. The body
   * is read as the header wrote it, macros unexpanded, so a member can be
   * there and not be read:
   *
   * - one with no name, `union { ... };` (#1975 review);
   * - a macro that writes members, `HEADER_FIELDS;`, read as a declaration
   *   with no declarator;
   * - a macro beside a member's type, `TRACE_FIELD uint32_t count;`: a
   *   typedef name is the only type specifier a declaration may have (C11
   *   6.7.2), so a name beside another type is something the header did not
   *   expand, which may write members of its own.
   *
   * An unnamed bit-field (`uint32_t : 3;`) is padding, and a static
   * assertion declares nothing: both are read whole. A body the parser
   * cannot read is not here: the struct is lost with it and has no fields
   * at all, which every syntax error tried inside a body showed (a missing
   * `;`, a stray token, a declarator with no name, a bad array bound, a
   * macro call).
   */
  private static hasUnrecordedMember(
    declList: StructDeclarationListContext,
  ): boolean {
    return declList
      .structDeclaration()
      .some((decl) => !CHeaderLowering.isRecorded(decl));
  }

  /** Whether `fields` lists everything one struct declaration declares */
  private static isRecorded(decl: StructDeclarationContext): boolean {
    const list = decl.specifierQualifierList();
    if (list === null) return true; // a static assertion
    if (decl.structDeclaratorList() === null) return false;
    const types = CHeaderLowering.memberTypeSpecifiers(list);
    // `uint32_t a : 3;`, whose last typedef name is the field's
    const written =
      CHeaderLowering.misreadFieldName(decl) === null
        ? types
        : types.slice(0, -1);
    return !(
      written.length > 1 && written.some((type) => type.typedefName() !== null)
    );
  }

  /**
   * #1975 review: in `uint32_t a : 3;` the grammar reads `a` as a second type
   * (a typedef name) and the bit-field as unnamed. A typedef name is the only
   * type specifier a declaration may have (C11 6.7.2), so one that follows
   * another names the field -- the first declarator's, and only where that
   * one has no name of its own. `uint8_t a : 3, : 4;` names `a` once, and the
   * padding after it nothing; `__IO uint32_t CR;` names `CR`, and keeps
   * `uint32_t` in its type.
   */
  private static misreadFieldName(
    decl: StructDeclarationContext,
  ): string | null {
    const list = decl.specifierQualifierList();
    const first = decl.structDeclaratorList()?.structDeclarator()[0];
    if (list === null || first === undefined || first.declarator() !== null) {
      return null;
    }
    const types = CHeaderLowering.memberTypeSpecifiers(list);
    const last = types.at(-1)?.typedefName() ?? null;
    return types.length > 1 && last !== null ? last.getText() : null;
  }

  /** The type specifiers of a member's specifier-qualifier list, in order */
  private static memberTypeSpecifiers(
    list: SpecifierQualifierListContext,
  ): TypeSpecifierContext[] {
    const types: TypeSpecifierContext[] = [];
    let current: SpecifierQualifierListContext | null = list;
    while (current) {
      const typeSpec = current.typeSpecifier();
      if (typeSpec) types.push(typeSpec);
      current = current.specifierQualifierList();
    }
    return types;
  }

  /**
   * `uint8_t scale(uint8_t);`: a prototype whose one parameter is an unnamed
   * typedef name. The grammar reads the function's name as a second type
   * specifier (a typedef name) and `(uint8_t)` as a parenthesized declarator
   * naming `uint8_t`, so the function was lost: a call to it was E0422, and
   * `typedef uint8_t Fn(uint8_t);` declared nothing cnx could see. A typedef
   * name is the only type specifier a declaration may have (C11 6.7.2), so
   * one that follows another names the function, as `misreadFieldName`
   * reads a bit-field's name, and the name in parentheses is its
   * parameter's type.
   */
  private static misreadPrototype(
    typeSpecs: readonly TypeSpecifierContext[],
    declarators: ReadonlyArray<DeclaratorContext | null>,
  ): IHeaderDeclaratorSyntax | null {
    const name = typeSpecs.at(-1)?.typedefName()?.getText() ?? null;
    const declarator = declarators.length === 1 ? declarators[0] : null;
    if (typeSpecs.length < 2 || name === null || !declarator) return null;
    if (declarator.pointer() !== null) return null;
    const inner = CHeaderLowering.directDeclaratorOf(declarator)?.declarator();
    if (!inner || inner.pointer() !== null) return null;
    const parameterType = CHeaderLowering.directDeclaratorOf(inner)
      ?.Identifier()
      ?.getText();
    // Exactly `(T)`: anything more is not a parameter list
    if (
      parameterType === undefined ||
      declarator.getText() !== `(${parameterType})`
    ) {
      return null;
    }
    return {
      ...CHeaderLowering.nameDeclarator(name),
      isFunction: true,
      parameters: [
        { name: "", type: parameterType, isConst: false, isArray: false },
      ],
    };
  }

  private static nameDeclarator(name: string): IHeaderDeclaratorSyntax {
    return {
      name,
      isFunction: false,
      isVariadic: false,
      isConstMember: false,
      hasPointer: false,
      pointerDepth: 0,
      functionPointerParams: null,
      parameters: [],
      arrayDimensions: [],
    };
  }

  private static enum(enumSpec: EnumSpecifierContext): ICEnumSyntax {
    return {
      name: enumSpec.Identifier()?.getText() ?? null,
      members: (enumSpec.enumeratorList()?.enumerator() ?? []).flatMap(
        (enumerator) => {
          const name = enumerator
            .enumerationConstant()
            ?.Identifier()
            ?.getText();
          return name ? [{ name, span: ParserUtils.getSpan(enumerator) }] : [];
        },
      ),
    };
  }

  /** A type specifier as C reads it; an anonymous struct is rebuilt spaced */
  private static typeSpecifierText(typeSpec: TypeSpecifierContext): string {
    const structSpec = typeSpec.structOrUnionSpecifier();
    if (structSpec) {
      const identifier = structSpec.Identifier();
      return identifier
        ? identifier.getText()
        : CHeaderLowering.anonymousStructText(structSpec);
    }
    const enumSpec = typeSpec.enumSpecifier();
    if (enumSpec) {
      const identifier = enumSpec.Identifier();
      return identifier
        ? `enum ${identifier.getText()}`
        : `enum ${enumSpec.getText().replace(/^enum/, "")}`;
    }
    return typeSpec.getText();
  }

  private static specifierQualifierText(
    specifierQualifierList: SpecifierQualifierListContext,
    dropLastType = false,
  ): string {
    const parts: string[] = [];
    let current: SpecifierQualifierListContext | null = specifierQualifierList;
    while (current) {
      const typeSpec = current.typeSpecifier();
      const isLastType =
        dropLastType &&
        typeSpec !== null &&
        !CHeaderLowering.hasLaterType(current.specifierQualifierList());
      if (typeSpec && !isLastType) {
        parts.push(CHeaderLowering.typeSpecifierText(typeSpec));
      }
      const typeQualifier = current.typeQualifier();
      if (typeQualifier) parts.push(typeQualifier.getText());
      current = current.specifierQualifierList();
    }
    return parts.join(" ") || "int";
  }

  private static hasLaterType(
    list: SpecifierQualifierListContext | null,
  ): boolean {
    for (let at = list; at; at = at.specifierQualifierList()) {
      if (at.typeSpecifier()) return true;
    }
    return false;
  }

  private static anonymousStructText(
    structSpec: StructOrUnionSpecifierContext,
  ): string {
    const keyword = structSpec.structOrUnion().Struct() ? "struct" : "union";
    const members = (
      structSpec.structDeclarationList()?.structDeclaration() ?? []
    ).flatMap(CHeaderLowering.anonymousMembers);
    return AnonymousStructName.spell(keyword, members);
  }

  /**
   * Each member a member declaration of a struct with no tag declares, as
   * its name spells it; one with no declarator, an unnamed struct, by its
   * type alone
   */
  private static anonymousMembers(
    decl: StructDeclarationContext,
  ): IAnonymousMemberSpelling[] {
    const lowered = CHeaderLowering.fields(decl);
    if (lowered.length > 0) return lowered;
    const list = decl.specifierQualifierList();
    return list
      ? [
          {
            type: CHeaderLowering.specifierQualifierText(list),
            declarator: null,
          },
        ]
      : [];
  }
}

export default CHeaderLowering;
