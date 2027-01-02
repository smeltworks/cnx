/**
 * 1.2: a C header's tree, turned into the plain data 1.3 declares from
 * (#1991: the tree never leaves 1.2).
 */
import type {
  CompilationUnitContext,
  DeclarationContext,
  DeclarationSpecifierContext,
  DeclarationSpecifiers2Context,
  DeclarationSpecifiersContext,
  DeclaratorContext,
  EnumSpecifierContext,
  FunctionDefinitionContext,
  ImplicitIntSpecifiersContext,
  NonTypeSpecifierContext,
  InitDeclaratorListContext,
  ParameterDeclarationContext,
  PointerContext,
  SpecifierQualifierListContext,
  StructDeclarationContext,
  StructDeclarationListContext,
  StructOrUnionSpecifierContext,
} from "./grammar/CParser";
import {
  DirectDeclaratorContext,
  GccAttributeSpecifierContext,
  TypeQualifierContext,
  TypeQualifierListContext,
  TypeSpecifierContext,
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
import ModeAttribute from "../shared/ModeAttribute";
import SpacedText from "../shared/SpacedText";
import SyntaxErrors from "../shared/SyntaxErrors";
import type { ParseTree } from "antlr4ng";
import ElaboratedTypeName from "../shared/ElaboratedTypeName";
import ParameterDeclarator from "../../../utils/ParameterDeclarator";
import PointerLevels from "../../../utils/PointerLevels";

/** The specifiers a declaration, a definition or a parameter begins with */
type TSpecifiers =
  | DeclarationSpecifiersContext
  | DeclarationSpecifiers2Context
  | ImplicitIntSpecifiersContext;

/** One declaration's specifiers, split by kind */
interface ISpecifiers {
  /** Its type specifiers, in the order written; none for C89's implicit `int` */
  readonly types: readonly TypeSpecifierContext[];
  /** Its other specifiers: storage classes, qualifiers, `inline`, alignment */
  readonly others: readonly (
    | NonTypeSpecifierContext
    | DeclarationSpecifierContext
  )[];
}

/** What C's `int f()` says of its parameters */
const UNPROTOTYPED: Pick<
  IHeaderDeclaratorSyntax,
  "functionParams" | "parameters" | "isUnprototyped"
> = { functionParams: "", parameters: [], isUnprototyped: true };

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
    // None for C89's implicit int (`static f(void) { ... }`), which has no
    // type specifier to lower
    const declarationSpecifiers = functionDefinition.declarationSpecifiers();
    const declarator = functionDefinition.declarator();
    const lowered = declarator ? CHeaderLowering.declarator(declarator) : null;
    const behindList =
      functionDefinition.declarationList()?.declaration() ?? [];
    return {
      kind: "functionDefinition",
      span: ParserUtils.getSpan(functionDefinition),
      isVolatile:
        declarationSpecifiers !== null &&
        CHeaderLowering.hasQualifier(declarationSpecifiers, "volatile"),
      isConst:
        declarationSpecifiers !== null &&
        CHeaderLowering.hasQualifier(declarationSpecifiers, "const"),
      typeSpecifiers: declarationSpecifiers
        ? CHeaderLowering.typeSpecifiers(declarationSpecifiers)
        : [],
      declarator:
        lowered !== null && CHeaderLowering.isOldStyle(lowered, behindList)
          ? { ...lowered, ...UNPROTOTYPED }
          : lowered,
    };
  }

  /**
   * `int add(a, b) int a; int b; { ... }`, C's definition with no prototype:
   * the list names its parameters and types none, and a call is not checked
   * against them, so it declares what `int add()` does. What stands behind
   * the list declares those names. The parser reads the macro of
   * `int add(int a) PLACED;` as such a declaration too, and it declares none
   * of them. A list the parser could not read stays unread.
   */
  private static isOldStyle(
    declarator: IHeaderDeclaratorSyntax,
    behindList: readonly DeclarationContext[],
  ): boolean {
    if (!declarator.functionParams || behindList.length === 0) return false;
    const names = declarator.functionParams.split(",");
    const declared = SpacedText.of(behindList[0]).split(/\W+/);
    return names.some((name) => declared.includes(name));
  }

  private static declaration(
    decl: DeclarationContext,
  ): TCExternalDeclarationSyntax | null {
    const declarationSpecifiers =
      decl.declarationSpecifiers() ?? decl.implicitIntSpecifiers();
    if (!declarationSpecifiers) return null;
    const typeSpecs = CHeaderLowering.specifiersOf(declarationSpecifiers).types;
    const structSpec = typeSpecs
      .find((t) => t.structOrUnionSpecifier())
      ?.structOrUnionSpecifier();
    const enumSpec = typeSpecs.find((t) => t.enumSpecifier())?.enumSpecifier();
    const span = ParserUtils.getSpan(decl);
    const initDeclaratorList = decl.initDeclaratorList();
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
      isTypedByMode: ModeAttribute.standsOn(decl),
      typeSpecifiers,
      struct,
      anonymous:
        structSpec && struct && CHeaderLowering.isUnnamed(structSpec)
          ? { name: CHeaderLowering.anonymousStructText(structSpec), struct }
          : null,
      enum: enumSpec ? CHeaderLowering.enum(enumSpec) : null,
      declarators: CHeaderLowering.declarators(initDeclaratorList),
    };
  }

  /** A declaration's declarators that lower; null when it declares none */
  private static declarators(
    initDeclaratorList: InitDeclaratorListContext | null,
  ): IHeaderDeclaratorSyntax[] | null {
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
    specifiers: TSpecifiers,
    qualifier: string,
  ): boolean {
    return CHeaderLowering.specifiersOf(specifiers).others.some(
      (spec) => spec.typeQualifier()?.getText() === qualifier,
    );
  }

  private static hasStorageClass(
    specifiers: TSpecifiers,
    storage: string,
  ): boolean {
    return CHeaderLowering.specifiersOf(specifiers).others.some(
      (spec) => spec.storageClassSpecifier()?.getText() === storage,
    );
  }

  private static typeSpecifiers(
    specifiers: TSpecifiers,
  ): ICTypeSpecifierSyntax[] {
    return CHeaderLowering.specifiersOf(specifiers).types.map((typeSpec) => ({
      text: CHeaderLowering.typeSpecifierText(typeSpec),
      typedefName: typeSpec.typedefName()?.getText() ?? null,
    }));
  }

  /**
   * A declaration's specifiers, which every reader asks for through here
   * (#2745): the grammar keeps those before its first type specifier, that
   * type specifier and the rest apart, so asking one of them for all of them
   * misses the others.
   */
  private static specifiersOf(specifiers: TSpecifiers): ISpecifiers {
    if (!("typeSpecifier" in specifiers)) {
      return { types: [], others: specifiers.nonTypeSpecifier() };
    }
    // Null only where error recovery left the specifiers without their type
    const first = specifiers.typeSpecifier() as TypeSpecifierContext | null;
    const rest = specifiers.declarationSpecifier();
    return {
      types: [
        ...(first === null ? [] : [first]),
        ...rest.flatMap((spec) => spec.typeSpecifier() ?? []),
      ],
      others: [...specifiers.nonTypeSpecifier(), ...rest],
    };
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
    const nested = CHeaderLowering.nestedFunction(declarator, directDeclarator);
    if (nested !== null) return nested;
    // `f(int)` and `f()`; `(x)` is a parenthesized declarator, not a list
    const hasParams =
      directDeclarator.parameterTypeList() !== null ||
      (directDeclarator.LeftParen() !== null &&
        directDeclarator.declarator() === null);
    const isFunctionPointer =
      hasParams && CHeaderLowering.listAppliesToPointer(directDeclarator);
    // The list as written, a function's or the one a pointer points to; null
    // where the parser could not read all of it
    const parameterList =
      hasParams && CHeaderLowering.readsWholeList(directDeclarator)
        ? CHeaderLowering.parameterListText(
            directDeclarator.parameterTypeList(),
          )
        : null;
    return {
      name: CHeaderLowering.declaratorName(declarator),
      isFunction: hasParams,
      hasPointer: declarator.pointer() !== null,
      pointerLevels: CHeaderLowering.pointerLevels(declarator.pointer()),
      // C's `()` leaves a pointer's parameters open, as a list not read does
      functionPointerParams: isFunctionPointer ? (parameterList ?? "") : null,
      functionParams: isFunctionPointer ? null : parameterList,
      parameters: CHeaderLowering.parameters(declarator),
      // `parameterList ',' '...'`: the ellipsis has no accessor of its own
      isVariadic:
        (directDeclarator.parameterTypeList()?.getChildCount() ?? 0) > 1,
      ...(hasParams &&
        directDeclarator.parameterTypeList() === null && {
          isUnprototyped: true,
        }),
      isConstMember: false,
      arrayDimensions: CHeaderLowering.sizesOf(
        hasParams ? directDeclarator.directDeclarator() : directDeclarator,
      ),
    };
  }

  /**
   * The sizes of the arrays a declarator declares, read before its parameter
   * list: `[6]` in `(*connected)(const uint8_t address[6])` is a parameter's
   */
  private static sizesOf(
    beforeList: DirectDeclaratorContext | null,
  ): (number | string)[] {
    return ArrayDimensionText.parseC(beforeList?.getText() ?? "");
  }

  /** The generated accessor claims non-null; a recovery tree breaks that */
  /** `char const* text`, not getText()'s `charconst*text` */
  /**
   * A parameter's declarator after its type and its pointers, its words kept
   * apart: `(*h)(uint32_t code)`. `getText()` would join them, so the list
   * a pointer to a function points to read `uint32_t code` as one word, a
   * type no header declares (#1498).
   */
  private static declaratorText(declarator: ParseTree | null): string {
    return declarator === null ? "" : SpacedText.of(declarator);
  }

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

  /**
   * Whether the parser read a declarator's list to the `)` that ends it. It
   * leaves the list where it meets a spelling it does not know, and what it
   * kept reads as a shorter one: of GNU C's `int f(int n; char s[n], int n)`,
   * which declares `n` ahead of the list, `int n`.
   */
  private static readsWholeList(
    directDeclarator: DirectDeclaratorContext,
  ): boolean {
    return (
      directDeclarator.RightParen() !== null &&
      !SyntaxErrors.within(directDeclarator)
    );
  }

  /**
   * `void (*signal(int number))(int)`: the name and the list that follows it
   * stand inside the parentheses, so `signal` is a function, and what stands
   * around them is what it returns. Null where what they hold is no function
   * and no pointer to one, as in `(*handler)(int)` and `(*rows)[3]`.
   */
  private static nestedFunction(
    declarator: DeclaratorContext,
    directDeclarator: DirectDeclaratorContext,
  ): IHeaderDeclaratorSyntax | null {
    let base = directDeclarator;
    for (
      let next = base.directDeclarator();
      next !== null;
      next = base.directDeclarator()
    ) {
      base = next;
    }
    const held = base.declarator();
    const inner = held === null ? null : CHeaderLowering.declarator(held);
    if (inner?.isFunction !== true) return null;
    // `(int)` after `(*signal(int number))`, or an array's `[3]`
    const suffix = SpacedText.of(directDeclarator).slice(
      SpacedText.of(base).length,
    );
    return {
      ...inner,
      hasPointer: true,
      pointerLevels: CHeaderLowering.pointerLevels(declarator.pointer()),
      returned: {
        before: `(${"*".repeat(inner.pointerLevels.length)}${inner.returned?.before ?? ""}`,
        after: `${inner.returned?.after ?? ""})${suffix}`,
      },
    };
  }

  /** `held`'s declarator, under the pointers written outside its parentheses */
  private static unwrapped(
    declarator: DeclaratorContext,
    held: DeclaratorContext,
  ): IHeaderDeclaratorSyntax | null {
    const inner = CHeaderLowering.declarator(held);
    if (inner === null) return null;
    // `int *(*p)`: the pointers outside the parentheses come first
    const outer = CHeaderLowering.pointerLevels(declarator.pointer());
    return {
      ...inner,
      hasPointer: inner.hasPointer || outer.length > 0,
      pointerLevels: [...outer, ...inner.pointerLevels],
    };
  }

  private static directDeclaratorOf(
    declarator: DeclaratorContext | null,
  ): DirectDeclaratorContext | null {
    return declarator?.getRuleContext(0, DirectDeclaratorContext) ?? null;
  }

  private static declaratorName(
    declarator: DeclaratorContext | null,
  ): string | null {
    let directDeclarator = declarator?.directDeclarator() ?? null;
    while (directDeclarator) {
      const name = directDeclarator.Identifier() ?? directDeclarator.Typeof();
      if (name) return name.getText();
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
    const directText = CHeaderLowering.declaratorText(
      CHeaderLowering.directDeclaratorOf(declarator),
    );
    const levels = CHeaderLowering.pointerLevels(declarator?.pointer() ?? null);
    return {
      ...ParameterExtractorUtils.buildParameterInfo(
        declarator,
        ...CHeaderLowering.parameterShape(
          declarationSpecifiers,
          CHeaderLowering.typeSpecifiers(declarationSpecifiers),
          levels,
          directText,
        ),
        CHeaderLowering.declaratorName,
      ),
      ...ParameterDeclarator.extras(
        CHeaderLowering.hasQualifier(declarationSpecifiers, "volatile"),
        directText,
        levels,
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
    const directText = CHeaderLowering.declaratorText(
      abstract?.directAbstractDeclarator() ?? null,
    );
    const levels = CHeaderLowering.pointerLevels(abstract?.pointer() ?? null);
    const shape = CHeaderLowering.parameterShape(
      specifiers,
      typeSpecifiers,
      levels,
      directText,
    );
    return {
      name: "",
      type: shape[0],
      isConst: shape[1],
      isArray: shape[2],
      ...ParameterDeclarator.extras(
        CHeaderLowering.hasQualifier(specifiers, "volatile"),
        directText,
        levels,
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
    specifiers: TSpecifiers,
    typeSpecifiers: readonly ICTypeSpecifierSyntax[],
    levels: ReadonlyArray<readonly string[]>,
    directText: string,
  ): [type: string, isConst: boolean, isArray: boolean] {
    return [
      PointerLevels.typeOf(DeclaratorTypes.baseType(typeSpecifiers), levels),
      CHeaderLowering.hasQualifier(specifiers, "const"),
      ParameterDeclarator.isArray(directText),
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
      fields: decls.flatMap((decl) => CHeaderLowering.memberFields(decl)),
      enums: CHeaderLowering.memberEnums(decls),
    };
  }

  /** Every enum with a body among these members' specifiers, nested ones too */
  private static memberEnums(
    decls: readonly StructDeclarationContext[],
  ): ICEnumSyntax[] {
    const enums: ICEnumSyntax[] = [];
    for (const decl of decls) {
      for (const typeSpec of decl.specifierQualifierList()?.typeSpecifier() ??
        []) {
        const enumSpec = typeSpec.enumSpecifier();
        if (enumSpec?.enumeratorList()) {
          enums.push(CHeaderLowering.enum(enumSpec));
        }
        const nested = typeSpec
          .structOrUnionSpecifier()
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

  /**
   * The fields one member declaration gives its struct, in declaration order.
   * An unnamed struct or union member (`union { int mosi; int data0; };`)
   * declares no field of its own: its members are the enclosing struct's,
   * where it stands (C11 6.7.2.1p13). They are listed in its place, and the
   * members of an unnamed member inside it in theirs (#2766).
   */
  private static memberFields(decl: StructDeclarationContext): ICFieldSyntax[] {
    const unnamed = CHeaderLowering.unnamedMember(decl);
    if (unnamed === null) return CHeaderLowering.fields(decl);
    return (unnamed.structDeclarationList()?.structDeclaration() ?? []).flatMap(
      (inner) => CHeaderLowering.memberFields(inner),
    );
  }

  /**
   * The struct or union a member declaration with no declarator writes with
   * no tag: an unnamed member. A macro that writes members (`HEADER_FIELDS;`)
   * has no declarator and no such struct, and is none.
   */
  private static unnamedMember(
    decl: StructDeclarationContext,
  ): StructOrUnionSpecifierContext | null {
    const list = decl.specifierQualifierList();
    if (list === null || decl.structDeclaratorList() !== null) return null;
    return CHeaderLowering.unnamedStructSpecifier(list);
  }

  private static fields(decl: StructDeclarationContext): ICFieldSyntax[] {
    const specifierQualifierList = decl.specifierQualifierList();
    const declaratorList = decl.structDeclaratorList();
    if (!specifierQualifierList || !declaratorList) return [];
    const type = CHeaderLowering.specifierQualifierText(specifierQualifierList);
    const anonymous = CHeaderLowering.anonymousStruct(specifierQualifierList);
    return declaratorList.structDeclarator().flatMap((structDecl) => {
      const declarator = structDecl.declarator();
      let lowered = declarator ? CHeaderLowering.declarator(declarator) : null;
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
    const structSpec = CHeaderLowering.unnamedStructSpecifier(list);
    if (structSpec === null) return null;
    return {
      name: CHeaderLowering.anonymousStructText(structSpec),
      struct: CHeaderLowering.struct(structSpec),
    };
  }

  /** The struct or union with no tag and a body among a member's specifiers */
  private static unnamedStructSpecifier(
    list: SpecifierQualifierListContext,
  ): StructOrUnionSpecifierContext | null {
    for (const typeSpec of list.typeSpecifier()) {
      const structSpec = typeSpec.structOrUnionSpecifier();
      if (structSpec && CHeaderLowering.isUnnamed(structSpec)) {
        return structSpec;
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
   * Whether a struct's body holds a member `fields` does not list as one of
   * the struct's own parts. The body is read as the header wrote it, macros
   * unexpanded, so a member can be there and not be read:
   *
   * - one with no name, `union { ... };` (#1975 review). `fields` lists its
   *   members in its place (`memberFields`), and they are not each a part of
   *   the struct: a union's share one storage;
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
    // C11 6.7.2p2: a typedef name is a member's only type specifier, so one
    // beside another is a macro the header did not expand
    const types = list.typeSpecifier();
    return !(
      types.length > 1 && types.some((type) => type.typedefName() !== null)
    );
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

  /**
   * A type specifier as C reads it; an anonymous struct is rebuilt spaced.
   * One with an operand in brackets keeps the operand's words apart:
   * `_Atomic(unsigned int)` and `__typeof__(unsigned long)`, whose words
   * `getText()` joined into one.
   */
  private static typeSpecifierText(typeSpec: TypeSpecifierContext): string {
    const structSpec = typeSpec.structOrUnionSpecifier();
    if (structSpec) {
      const identifier = structSpec.Identifier();
      return identifier
        ? ElaboratedTypeName.of(false, identifier.getText())
        : CHeaderLowering.anonymousStructText(structSpec);
    }
    const enumSpec = typeSpec.enumSpecifier();
    if (enumSpec) {
      const identifier = enumSpec.Identifier();
      return identifier
        ? ElaboratedTypeName.of(true, identifier.getText())
        : ElaboratedTypeName.ofAnonymousEnum(
            (enumSpec.children ?? [])
              .filter((part) => !(part instanceof GccAttributeSpecifierContext))
              .map((part) => part.getText())
              .join(""),
          );
    }
    return SpacedText.of(typeSpec);
  }

  /** A member's or a type name's type, its specifiers in the order written */
  private static specifierQualifierText(
    specifierQualifierList: SpecifierQualifierListContext,
  ): string {
    return (
      (specifierQualifierList.children ?? [])
        .flatMap((child) => {
          if (child instanceof TypeSpecifierContext) {
            return [CHeaderLowering.typeSpecifierText(child)];
          }
          return child instanceof TypeQualifierContext ? [child.getText()] : [];
        })
        .join(" ") || "int"
    );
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
