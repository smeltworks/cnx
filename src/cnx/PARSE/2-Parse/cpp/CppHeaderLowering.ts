/**
 * CppHeaderLowering - 1.2's plain-data form of a C++ header (#1991).
 *
 * Reads what 1.3's CppResolver declares off the tree while 1.2 still holds
 * it, so no later pass needs the tree. A template declaration is not
 * lowered: 1.3 declares nothing from one.
 */

import type {
  AbstractDeclaratorContext,
  ClassSpecifierContext,
  DeclarationContext,
  DeclaratorContext,
  DeclSpecifierSeqContext,
  ElaboratedTypeSpecifierContext,
  EnumSpecifierContext,
  FunctionDefinitionContext,
  MemberdeclarationContext,
  MemberDeclaratorContext,
  NamespaceDefinitionContext,
  NoPointerDeclaratorContext,
  ParameterDeclarationContext,
  ParameterDeclSpecifierSeqContext,
  ParametersAndQualifiersContext,
  PointerDeclaratorContext,
  PointerOperatorContext,
  SimpleDeclarationContext,
  TheTypeIdContext,
  TranslationUnitContext,
  TypeNameSpecifierContext,
  TypeSpecifierContext,
} from "./grammar/CPP14Parser";
import type ICppHeaderSyntax from "../types/ICppHeaderSyntax";
import type ICppClassSyntax from "../types/ICppClassSyntax";
import type ICppAnonymousClassSyntax from "../types/ICppAnonymousClassSyntax";
import type ICppMemberTemplate from "../../../types/symbols/cpp/ICppMemberTemplate";
import type ICppEnumSyntax from "../types/ICppEnumSyntax";
import type ICppFunctionDefinitionSyntax from "../types/ICppFunctionDefinitionSyntax";
import type IHeaderDeclaratorSyntax from "../types/IHeaderDeclaratorSyntax";
import type TCppDeclarationSyntax from "../types/TCppDeclarationSyntax";
import type TCppMemberSyntax from "../types/TCppMemberSyntax";
import type TCppTypeSpecifierSyntax from "../types/TCppTypeSpecifierSyntax";
import type IExtractedParameter from "../shared/IExtractedParameter";
import type ISourceSpan from "../../../types/ISourceSpan";
import ElaboratedTypeName from "../shared/ElaboratedTypeName";
import FunctionPointerSpelling from "../../../utils/FunctionPointerSpelling";
import ParameterDeclarator from "../../../utils/ParameterDeclarator";
import PointerLevels from "../../../utils/PointerLevels";
import ModeAttribute from "../shared/ModeAttribute";
import SpacedText from "../shared/SpacedText";
import ParameterExtractorUtils from "../shared/ParameterExtractorUtils";
import ArrayDimensionText from "../../../utils/ArrayDimensionText";
import AnonymousStructName from "../../../utils/AnonymousStructName";
import type IAnonymousMemberSpelling from "../../../utils/types/IAnonymousMemberSpelling";
import LiteralUtils from "../../../utils/LiteralUtils";
import ParserUtils from "../../../utils/ParserUtils";

/** A declaration's specifiers, or a parameter's, which may begin with cv-qualifiers (#2745) */
type TDeclarationSpecifiers =
  | DeclSpecifierSeqContext
  | ParameterDeclSpecifierSeqContext;

class CppHeaderLowering {
  static header(
    tree: TranslationUnitContext,
  ): Omit<ICppHeaderSyntax, "undefinedMacros"> {
    return {
      declarations: CppHeaderLowering.declarations(
        tree.declarationseq()?.declaration() ?? [],
      ),
    };
  }

  private static declarations(
    decls: DeclarationContext[],
  ): TCppDeclarationSyntax[] {
    const lowered: TCppDeclarationSyntax[] = [];
    for (const decl of decls) {
      // #2064: `extern "C"` sets its declarations' linkage, not their scope
      const linkage = decl.linkageSpecification();
      if (linkage) {
        const inner = linkage.declaration();
        lowered.push(
          ...CppHeaderLowering.declarations(
            inner ? [inner] : (linkage.declarationseq()?.declaration() ?? []),
          ),
        );
        continue;
      }
      const one = CppHeaderLowering.declaration(decl);
      if (one) lowered.push(one);
    }
    return lowered;
  }

  private static declaration(
    decl: DeclarationContext,
  ): TCppDeclarationSyntax | null {
    const span = ParserUtils.getSpan(decl);
    const funcDef = decl.functionDefinition();
    if (funcDef) return CppHeaderLowering.functionDefinition(funcDef, span);
    const namespaceDefinition = decl.namespaceDefinition();
    if (namespaceDefinition)
      return CppHeaderLowering.namespace(namespaceDefinition, span);
    const block = decl.blockDeclaration();
    const alias = block?.aliasDeclaration();
    if (alias) {
      const typeId = alias.theTypeId();
      const abstract = typeId.abstractDeclarator();
      return {
        kind: "alias",
        span,
        name: alias.Identifier().getText(),
        ...CppHeaderLowering.aliasedType(typeId),
        ...(ModeAttribute.standsOn(alias) && { type: null }),
        isFunctionType:
          abstract !== null && CppHeaderLowering.namesFunctionType(abstract),
      };
    }
    const simple = block?.simpleDeclaration();
    return simple ? CppHeaderLowering.simpleDeclaration(simple, span) : null;
  }

  /**
   * What `using X = <type-id>;` aliases, read as the typedef that spells it
   * is (`DeclaratorTypes.typedefType`, whose pointer branch this is: an alias
   * behind pointers alone has no function pointer): the type its specifiers name when no
   * declarator follows them, and the pointer when only `*`s do (#2541), a
   * `const` between stars kept in the type, the pointee's `const` on
   * `isConst` and the last star's on `isConstPointer`. Null behind any other
   * declarator.
   */
  private static aliasedType(typeId: TheTypeIdContext): {
    readonly type: string | null;
    readonly isConst: boolean;
    readonly isConstPointer: boolean;
  } {
    const declarator = typeId.abstractDeclarator();
    const operators =
      declarator?.pointerAbstractDeclarator()?.pointerOperator() ?? [];
    const pointersOnly =
      declarator === null ||
      (declarator.pointerAbstractDeclarator()?.noPointerAbstractDeclarator() ===
        null &&
        operators.length > 0 &&
        CppHeaderLowering.starCount(operators) === operators.length);
    if (!pointersOnly) {
      return { type: null, isConst: false, isConstPointer: false };
    }
    const specifiers = typeId.typeSpecifierSeq().typeSpecifier();
    const levels = CppHeaderLowering.pointerLevels(operators);
    return {
      type: PointerLevels.typeOf(
        specifiers
          .flatMap((spec) => CppHeaderLowering.typeSpecifierName(spec) ?? [])
          .join(" "),
        levels,
      ),
      isConst: specifiers.some(
        (spec) => spec.trailingTypeSpecifier()?.cvQualifier()?.Const() != null,
      ),
      isConstPointer: PointerLevels.endInConst(levels),
    };
  }

  /**
   * Whether an alias's abstract declarator names a function type:
   * `void(int)`, or `auto(int) -> void`. Not `void(*)(int)`, a pointer to
   * one, nor `void(&)(int)`, a reference to one.
   */
  private static namesFunctionType(
    declarator: AbstractDeclaratorContext,
  ): boolean {
    if (declarator.trailingReturnType() !== null) {
      return declarator.noPointerAbstractDeclarator() === null;
    }
    const pointer = declarator.pointerAbstractDeclarator();
    const direct = pointer?.noPointerAbstractDeclarator() ?? null;
    return (
      pointer !== null &&
      pointer.pointerOperator().length === 0 &&
      direct !== null &&
      direct.parametersAndQualifiers().length === 1 &&
      direct.pointerAbstractDeclarator() === null &&
      direct.LeftBracket().length === 0
    );
  }

  private static functionDefinition(
    funcDef: FunctionDefinitionContext,
    span: ISourceSpan,
  ): ICppFunctionDefinitionSyntax {
    const declSpecSeq = funcDef.declSpecifierSeq();
    return {
      kind: "functionDefinition",
      span,
      returnType: declSpecSeq
        ? CppHeaderLowering.baseType(declSpecSeq)
        : "void",
      declarator: CppHeaderLowering.declarator(funcDef.declarator()),
    };
  }

  private static namespace(
    namespaceDefinition: NamespaceDefinitionContext,
    span: ISourceSpan,
  ): TCppDeclarationSyntax {
    return {
      kind: "namespace",
      span,
      name:
        namespaceDefinition.Identifier()?.getText() ??
        namespaceDefinition.originalNamespaceName()?.getText() ??
        null,
      declarations: CppHeaderLowering.declarations(
        namespaceDefinition.declarationseq()?.declaration() ?? [],
      ),
    };
  }

  private static simpleDeclaration(
    simple: SimpleDeclarationContext,
    span: ISourceSpan,
  ): TCppDeclarationSyntax | null {
    const declSpecSeq = simple.declSpecifierSeq();
    if (!declSpecSeq) return null;
    const unnamedClass = CppHeaderLowering.unnamedClassSpecifier(declSpecSeq);
    const anonymous =
      unnamedClass === null ? null : CppHeaderLowering.named(unnamedClass);
    return {
      kind: "simple",
      span,
      baseType: CppHeaderLowering.baseType(declSpecSeq),
      isTypedef: declSpecSeq
        .declSpecifier()
        .some((spec) => spec.getText() === "typedef"),
      isConst: CppHeaderLowering.hasQualifier(declSpecSeq, "const"),
      isVolatile: CppHeaderLowering.hasQualifier(declSpecSeq, "volatile"),
      isTypedByMode: ModeAttribute.standsOn(simple),
      typeSpecifiers: CppHeaderLowering.typeSpecifiers(
        declSpecSeq,
        unnamedClass,
        anonymous?.class ?? null,
      ),
      anonymous,
      declarators:
        simple
          .initDeclaratorList()
          ?.initDeclarator()
          .map((init) => CppHeaderLowering.declarator(init.declarator())) ??
        null,
    };
  }

  /**
   * A declaration's class and enum specifiers. Its class with no name is
   * lowered by the caller, which names it too, and is not lowered again here.
   */
  private static typeSpecifiers(
    declSpecSeq: DeclSpecifierSeqContext,
    unnamedClass: ClassSpecifierContext | null,
    unnamedClassLowered: ICppClassSyntax | null,
  ): TCppTypeSpecifierSyntax[] {
    const specs: TCppTypeSpecifierSyntax[] = [];
    for (const spec of declSpecSeq.declSpecifier()) {
      const typeSpec = spec.typeSpecifier();
      const classSpec = typeSpec?.classSpecifier();
      if (classSpec) {
        specs.push({
          kind: "class",
          class:
            classSpec === unnamedClass && unnamedClassLowered !== null
              ? unnamedClassLowered
              : CppHeaderLowering.classSpecifier(classSpec),
        });
      }
      const enumSpec = typeSpec?.enumSpecifier();
      if (enumSpec) {
        specs.push({
          kind: "enum",
          enum: CppHeaderLowering.enumSpecifier(enumSpec),
        });
      }
    }
    return specs;
  }

  private static classSpecifier(
    classSpec: ClassSpecifierContext,
  ): ICppClassSyntax {
    return CppHeaderLowering.classOf(
      classSpec,
      CppHeaderLowering.memberList(CppHeaderLowering.memberDecls(classSpec))
        .members,
    );
  }

  private static memberDecls(
    classSpec: ClassSpecifierContext,
  ): MemberdeclarationContext[] {
    return classSpec.memberSpecification()?.memberdeclaration() ?? [];
  }

  /** A class, given its member declarations as `memberList` lowered them */
  private static classOf(
    classSpec: ClassSpecifierContext,
    members: TCppMemberSyntax[],
  ): ICppClassSyntax {
    const head = classSpec.classHead();
    const decls = CppHeaderLowering.memberDecls(classSpec);
    return {
      name: head.classHeadName()?.className().Identifier()?.getText() ?? null,
      members: classSpec.memberSpecification() ? members : null,
      isUnion: CppHeaderLowering.keyword(classSpec) === "union",
      hasBase: head.baseClause() !== null,
      bases: (
        head.baseClause()?.baseSpecifierList()?.baseSpecifier() ?? []
      ).map((base) => base.baseTypeSpecifier()?.getText() ?? ""),
      hasVirtual: decls.some(
        (decl) =>
          CppHeaderLowering.isVirtual(decl.declSpecifierSeq()) ||
          CppHeaderLowering.isVirtual(
            decl.functionDefinition()?.declSpecifierSeq() ?? null,
          ),
      ),
      hasBitField: decls.some((decl) =>
        (decl.memberDeclaratorList()?.memberDeclarator() ?? []).some(
          (member) => member.Colon() !== null,
        ),
      ),
      hasUnnamedMember: decls.some(
        (decl) => CppHeaderLowering.unnamedMemberClass(decl) !== null,
      ),
      hasNonPublicData: CppHeaderLowering.hasNonPublicData(classSpec),
      templateMembers: decls.flatMap(CppHeaderLowering.memberTemplates),
      enums: decls.flatMap((decl) =>
        (decl.declSpecifierSeq()?.declSpecifier() ?? []).flatMap((spec) => {
          const enumSpec = spec.typeSpecifier()?.enumSpecifier();
          return enumSpec ? [CppHeaderLowering.enumSpecifier(enumSpec)] : [];
        }),
      ),
    };
  }

  /**
   * #2473 review: the functions a member template declares, `template
   * <typename T> void op(T)`, by the arguments they take. One whose count
   * cnx cannot read -- a pack, or a trailing return type -- takes any call,
   * which only leaves more calls unchecked.
   */
  private static memberTemplates(
    decl: MemberdeclarationContext,
  ): ICppMemberTemplate[] {
    const inner = decl.templateDeclaration()?.declaration();
    if (!inner) return [];
    const lowered = CppHeaderLowering.declaration(inner);
    let declarators: readonly IHeaderDeclaratorSyntax[] = [];
    if (lowered?.kind === "functionDefinition") {
      declarators = [lowered.declarator];
    } else if (lowered?.kind === "simple") {
      declarators = lowered.declarators ?? [];
    }
    // A pack takes any number of arguments; a C `...` only past its
    // parameters, which the declarator's `isVariadic` already counts
    const anyCount =
      decl
        .templateDeclaration()
        ?.templateparameterList()
        .getText()
        .includes("...") ?? false;
    return declarators.flatMap((declarator) => {
      if (declarator.name === null) return [];
      // `auto op(T a) -> void` keeps its parameters beside its name, where
      // the declarator does not read them: it is read as taking any call
      if (anyCount || !declarator.isFunction) {
        return [{ name: declarator.name, parameters: [], isVariadic: true }];
      }
      return [
        {
          name: declarator.name,
          parameters: declarator.parameters.map((parameter) =>
            parameter.hasDefault === true ? { hasDefault: true } : {},
          ),
          isVariadic: declarator.isVariadic,
        },
      ];
    });
  }

  /** #1975 review: `uint32_t a : 3;`, whose name and width the class records */
  private static bitFieldDeclarator(
    name: string,
    width: string,
  ): IHeaderDeclaratorSyntax {
    return {
      name,
      isFunction: false,
      isVariadic: false,
      isConstMember: false,
      hasPointer: false,
      pointerLevels: [],
      functionPointerParams: null,
      functionParams: null,
      parameters: [],
      arrayDimensions: [],
      bitWidth: LiteralUtils.cIntegerLiteral(width) ?? width,
    };
  }

  /**
   * Whether a data member of the class is one a designated initializer
   * cannot name. `memberSpecification` holds its labels and its members in
   * order, so a member's access is the last label before it, or the class
   * key's where no label precedes it: private for `class`, public for
   * `struct` and `union`.
   */
  private static hasNonPublicData(classSpec: ClassSpecifierContext): boolean {
    const memberSpec = classSpec.memberSpecification();
    if (!memberSpec) return false;
    const labels = memberSpec.accessSpecifier();
    const startsPrivate = classSpec.classHead().classKey()?.Class() != null;
    return memberSpec.memberdeclaration().some((decl) => {
      if (!CppHeaderLowering.declaresData(decl)) return false;
      const at = decl.start?.tokenIndex ?? 0;
      const before = labels.filter(
        (label) => (label.start?.tokenIndex ?? 0) < at,
      );
      const label = before.at(-1);
      return label === undefined ? startsPrivate : label.Public() == null;
    });
  }

  /** A member declaration that declares a field of each instance */
  private static declaresData(decl: MemberdeclarationContext): boolean {
    const declSpecSeq = decl.declSpecifierSeq();
    const list = decl.memberDeclaratorList();
    if (!declSpecSeq || !list || CppHeaderLowering.isStatic(declSpecSeq)) {
      return false;
    }
    return list.memberDeclarator().some((member) => {
      const declarator = member.declarator();
      if (declarator === null) return member.Colon() !== null;
      return !CppHeaderLowering.declarator(declarator).isFunction;
    });
  }

  private static isVirtual(
    declSpecSeq: DeclSpecifierSeqContext | null,
  ): boolean {
    return (declSpecSeq?.declSpecifier() ?? []).some(
      (spec) => spec.functionSpecifier()?.Virtual() != null,
    );
  }

  private static isStatic(declSpecSeq: DeclSpecifierSeqContext): boolean {
    return declSpecSeq
      .declSpecifier()
      .some((spec) => spec.storageClassSpecifier()?.Static() != null);
  }

  /**
   * A class's member declarations, each lowered once: the members they give
   * the class, and what each is spelled as in the name a class with no name
   * goes by. `memberSpecification` is `(memberdeclaration | accessSpecifier
   * ':')+`; the access labels are not lowered, so 1.3 records every member
   * "public" (#1475).
   *
   * An unnamed member is spelled by its own text and no declarator, as a C
   * header's is, so `struct { union { int a; int b; }; }` and `struct { int
   * a; int b; }` are two names, though `members` lists the same fields for
   * both (#2766 review).
   */
  private static memberList(memberDecls: MemberdeclarationContext[]): {
    members: TCppMemberSyntax[];
    spellings: IAnonymousMemberSpelling[];
  } {
    const members: TCppMemberSyntax[] = [];
    const spellings: IAnonymousMemberSpelling[] = [];
    for (const memberDecl of memberDecls) {
      const span = ParserUtils.getSpan(memberDecl);
      const funcDef = memberDecl.functionDefinition();
      if (funcDef) {
        members.push(CppHeaderLowering.functionDefinition(funcDef, span));
        continue;
      }
      // #2766: an unnamed member's own members are this class's, where it
      // stands (C++ [class.union.anon]), so they are lowered in its place
      const unnamed = CppHeaderLowering.unnamedMemberClass(memberDecl);
      if (unnamed !== null) {
        const inner = CppHeaderLowering.memberList(
          CppHeaderLowering.memberDecls(unnamed),
        );
        members.push(...inner.members);
        spellings.push({
          type: AnonymousStructName.spell(
            CppHeaderLowering.keyword(unnamed),
            inner.spellings,
          ),
          declarator: null,
        });
        continue;
      }
      const declSpecSeq = memberDecl.declSpecifierSeq();
      const list = memberDecl.memberDeclaratorList();
      if (!declSpecSeq || !list) continue;
      const anonymous = CppHeaderLowering.anonymousClass(declSpecSeq);
      const declarators = list
        .memberDeclarator()
        .flatMap((member) => CppHeaderLowering.memberDeclarator(member));
      const fieldType =
        anonymous?.name ?? CppHeaderLowering.baseType(declSpecSeq);
      const isConst = CppHeaderLowering.hasQualifier(declSpecSeq, "const");
      const isVolatile = CppHeaderLowering.hasQualifier(
        declSpecSeq,
        "volatile",
      );
      members.push({
        kind: "declaration",
        span,
        fieldType,
        isConst,
        isVolatile,
        isStatic: CppHeaderLowering.isStatic(declSpecSeq),
        declarators,
        ...(anonymous !== null && { anonymous }),
      });
      const type = PointerLevels.qualified(fieldType, isConst, isVolatile);
      spellings.push(
        ...(declarators.length === 0
          ? [{ type, declarator: null }]
          : declarators.map((declarator) => ({ type, declarator }))),
      );
    }
    return { members, spellings };
  }

  /** The keyword a class is written with, as the name of one with no name spells it */
  private static keyword(classSpec: ClassSpecifierContext): "struct" | "union" {
    return classSpec.classHead().Union() === null ? "struct" : "union";
  }

  /** One declarator of a data member, a bit-field's included; none if neither */
  private static memberDeclarator(
    member: MemberDeclaratorContext,
  ): IHeaderDeclaratorSyntax[] {
    const declarator = member.declarator();
    if (declarator) {
      const lowered = CppHeaderLowering.declarator(declarator);
      // `int t = 1000;` parses as the `= <integer>` of a pure virtual
      // function, which on a data member is its default value
      const hasDefaultValue =
        member.braceOrEqualInitializer() !== null ||
        (member.pureSpecifier() !== null && !lowered.isFunction);
      return [hasDefaultValue ? { ...lowered, hasDefaultValue } : lowered];
    }
    const bitFieldName = member.Identifier()?.getText() ?? null;
    if (bitFieldName === null) return [];
    return [
      CppHeaderLowering.bitFieldDeclarator(
        bitFieldName,
        member.constantExpression()?.getText() ?? "",
      ),
    ];
  }

  /**
   * The class a member's type writes with no name, `struct { ... } inner;`,
   * named as a C header's is, by its keyword and its members' declarations
   */
  private static anonymousClass(
    declSpecSeq: DeclSpecifierSeqContext,
  ): ICppAnonymousClassSyntax | null {
    const classSpec = CppHeaderLowering.unnamedClassSpecifier(declSpecSeq);
    return classSpec === null ? null : CppHeaderLowering.named(classSpec);
  }

  /** The class with no name among a declaration's specifiers */
  private static unnamedClassSpecifier(
    declSpecSeq: DeclSpecifierSeqContext,
  ): ClassSpecifierContext | null {
    for (const spec of declSpecSeq.declSpecifier()) {
      const classSpec = spec.typeSpecifier()?.classSpecifier();
      if (classSpec && classSpec.classHead().classHeadName() === null) {
        return classSpec;
      }
    }
    return null;
  }

  /**
   * The class a member declaration with no declarator writes with no name,
   * `union { int a; int b; };`: an unnamed member. A class written there with
   * a name, `struct Pins { ... };`, declares a type and no member (#2913).
   */
  private static unnamedMemberClass(
    decl: MemberdeclarationContext,
  ): ClassSpecifierContext | null {
    const declSpecSeq = decl.declSpecifierSeq();
    if (declSpecSeq === null || decl.memberDeclaratorList() !== null) {
      return null;
    }
    return CppHeaderLowering.unnamedClassSpecifier(declSpecSeq);
  }

  /**
   * A class with no name, named by its keyword and the member declarations it
   * writes. Its declarations are lowered once, for the name and the class.
   */
  private static named(
    classSpec: ClassSpecifierContext,
  ): ICppAnonymousClassSyntax {
    const list = CppHeaderLowering.memberList(
      CppHeaderLowering.memberDecls(classSpec),
    );
    return {
      name: AnonymousStructName.spell(
        CppHeaderLowering.keyword(classSpec),
        list.spellings,
      ),
      class: CppHeaderLowering.classOf(classSpec, list.members),
    };
  }

  private static enumSpecifier(enumSpec: EnumSpecifierContext): ICppEnumSyntax {
    const head = enumSpec.enumHead();
    return {
      name: head.Identifier()?.getText() ?? null,
      baseType: head.enumbase()?.typeSpecifierSeq().getText() ?? null,
      isScoped:
        head.enumkey().Class() !== null || head.enumkey().Struct() !== null,
      enumerators: (
        enumSpec.enumeratorList()?.enumeratorDefinition() ?? []
      ).map((definition) => definition.enumerator().Identifier().getText()),
    };
  }

  private static declarator(
    declarator: DeclaratorContext,
  ): IHeaderDeclaratorSyntax {
    return CppHeaderLowering.pointedDeclarator(
      declarator.pointerDeclarator(),
      CppHeaderLowering.noPointer(declarator),
    );
  }

  /** What `pointer`'s operators and `noPointer` after them declare */
  private static pointedDeclarator(
    pointer: PointerDeclaratorContext | null,
    noPointer: NoPointerDeclaratorContext | null,
  ): IHeaderDeclaratorSyntax {
    const nested = noPointer
      ? CppHeaderLowering.nestedFunction(pointer, noPointer)
      : null;
    if (nested !== null) return nested;
    const paramsAndQuals = noPointer?.parametersAndQualifiers() ?? null;
    // The list as written, a function's or the one a pointer points to; not
    // the `const` or `noexcept` that may stand behind its `)`
    const behindName =
      paramsAndQuals === null ? null : SpacedText.of(paramsAndQuals);
    const parameterList =
      behindName?.slice(1, FunctionPointerSpelling.closing(behindName, 0)) ??
      null;
    const isFunctionPointer =
      parameterList !== null && CppHeaderLowering.isFunctionPointer(noPointer);
    return {
      name: noPointer ? CppHeaderLowering.noPointerName(noPointer) : null,
      isFunction: paramsAndQuals !== null,
      hasPointer: CppHeaderLowering.hasPointer(pointer),
      pointerLevels: pointer
        ? CppHeaderLowering.pointerLevels(pointer.pointerOperator())
        : [],
      functionPointerParams: isFunctionPointer ? parameterList : null,
      functionParams: isFunctionPointer ? null : parameterList,
      parameters: CppHeaderLowering.parameters(paramsAndQuals),
      isVariadic:
        (paramsAndQuals?.parameterDeclarationClause()?.Ellipsis() ?? null) !==
        null,
      isConstMember:
        paramsAndQuals?.cvqualifierseq()?.getText().includes("const") ?? false,
      arrayDimensions: CppHeaderLowering.sizesOf(
        paramsAndQuals === null
          ? noPointer
          : (noPointer?.noPointerDeclarator() ?? null),
      ),
    };
  }

  /** The sizes of a declarator's arrays, read as the C lowering reads them */
  private static sizesOf(
    beforeList: NoPointerDeclaratorContext | null,
  ): (number | string)[] {
    return ArrayDimensionText.parseC(beforeList?.getText() ?? "");
  }

  /**
   * A function whose name and list stand in parentheses, as the C lowering
   * reads one: `void (*signal(int number))(int)` is the function `signal`,
   * and what stands around the parentheses is what it returns; `int
   * (read_value(int))` groups it alone. Null where they hold no function and
   * no pointer to one.
   */
  private static nestedFunction(
    pointer: PointerDeclaratorContext | null,
    noPointer: NoPointerDeclaratorContext,
  ): IHeaderDeclaratorSyntax | null {
    let base = noPointer;
    for (
      let next = base.noPointerDeclarator();
      next !== null;
      next = base.noPointerDeclarator()
    ) {
      base = next;
    }
    const held = base.pointerDeclarator();
    if (held === null) return null;
    const inner = CppHeaderLowering.pointedDeclarator(
      held,
      held.noPointerDeclarator(),
    );
    if (!inner.isFunction) return null;
    const outer = CppHeaderLowering.pointerLevels(
      pointer?.pointerOperator() ?? [],
    );
    if (base === noPointer) {
      return {
        ...inner,
        hasPointer: inner.hasPointer || outer.length > 0,
        pointerLevels: [...outer, ...inner.pointerLevels],
      };
    }
    const operators = held.pointerOperator().map(SpacedText.of).join("");
    const suffix = SpacedText.of(noPointer).slice(SpacedText.of(base).length);
    return {
      ...inner,
      hasPointer: true,
      pointerLevels: outer,
      returned: {
        before: `(${operators}${inner.returned?.before ?? ""}`,
        after: `${inner.returned?.after ?? ""})${suffix}`,
      },
    };
  }

  /**
   * A declarator behind its pointer operators. C++ has no function that returns
   * a function, so a list behind a list is no part of it: `(same)` in `uint32_t
   * (*hook)(uint32_t code)(same)` is what the pointer starts with.
   */
  private static noPointer(
    declarator: DeclaratorContext,
  ): NoPointerDeclaratorContext | null {
    const written =
      declarator.pointerDeclarator()?.noPointerDeclarator() ??
      declarator.noPointerDeclarator();
    const inner = written?.noPointerDeclarator() ?? null;
    return written?.parametersAndQualifiers() != null &&
      inner?.parametersAndQualifiers() != null
      ? inner
      : written;
  }

  private static declaratorName(declarator: DeclaratorContext): string | null {
    const noPointer = CppHeaderLowering.noPointer(declarator);
    return noPointer ? CppHeaderLowering.noPointerName(noPointer) : null;
  }

  /**
   * A parenthesized pointer declarator, `(*readLevel)` in
   * `float (*readLevel)()`, holds its name inside it (#1760 review).
   */
  private static noPointerName(
    noPointer: NoPointerDeclaratorContext,
  ): string | null {
    const identifier = noPointer
      .declaratorid()
      ?.idExpression()
      .unqualifiedId()
      ?.Identifier();
    if (identifier) return identifier.getText();
    const inner = noPointer.noPointerDeclarator();
    if (inner) return CppHeaderLowering.noPointerName(inner);
    const innerPointer = noPointer.pointerDeclarator();
    return innerPointer
      ? CppHeaderLowering.noPointerName(innerPointer.noPointerDeclarator())
      : null;
  }

  private static hasPointer(pointer: PointerDeclaratorContext | null): boolean {
    return (
      pointer !== null &&
      (pointer.pointerOperator().length > 0 || pointer.getText().includes("*"))
    );
  }

  /**
   * A pointer to a function, `(*readLevel)()`: its parameters apply to a
   * parenthesized pointer declarator, where a function's apply to its name
   * (#1760 review). Parentheses that only group it change nothing, as the C
   * lowering reads them: `((*readLevel))()`.
   */
  private static isFunctionPointer(
    outer: NoPointerDeclaratorContext | null,
  ): boolean {
    if (outer?.parametersAndQualifiers() == null) return false;
    let held = outer.noPointerDeclarator()?.pointerDeclarator() ?? null;
    while (held !== null) {
      if (CppHeaderLowering.starCount(held.pointerOperator()) > 0) return true;
      held = held.noPointerDeclarator().pointerDeclarator();
    }
    return false;
  }

  /** How many of a declarator's pointer operators are `*`, not `&` */
  private static starCount(operators: PointerOperatorContext[]): number {
    return CppHeaderLowering.pointerLevels(operators).length;
  }

  /**
   * The cv-qualifiers written after each of a declarator's `*` operators,
   * outermost first (an `&` is no level): `* const *` is `[["const"], []]`,
   * as the C lowering reads a pointer's levels
   */
  private static pointerLevels(
    operators: readonly PointerOperatorContext[],
  ): string[][] {
    return operators
      .filter((operator) => operator.Star() !== null)
      .map(
        (operator) =>
          operator
            .cvqualifierseq()
            ?.cvQualifier()
            .map((qualifier) => qualifier.getText()) ?? [],
      );
  }

  private static parameters(
    paramsAndQuals: ParametersAndQualifiersContext | null,
  ): IExtractedParameter[] {
    const clause = paramsAndQuals?.parameterDeclarationClause();
    if (!clause) return [];
    return ParameterExtractorUtils.processParameterList(
      clause.parameterDeclarationList(),
      (paramDecl: ParameterDeclarationContext) =>
        CppHeaderLowering.parameter(paramDecl),
    );
  }

  /**
   * As many `*`s as the declarator spells, as the C lowering keeps (#2058).
   * A reference adds none (#2062): its argument is passed as itself, where a
   * pointer takes its address. A nested declarator's `*` is its own, as in C
   * (#2745): `int (*make)(void)` points to a function that returns `int`.
   */
  private static parameter(
    parameterDeclaration: ParameterDeclarationContext,
  ): IExtractedParameter | null {
    const specifiers = parameterDeclaration.parameterDeclSpecifierSeq();
    const baseType = CppHeaderLowering.baseType(specifiers);
    const declarator = parameterDeclaration.declarator();
    const abstractDeclarator = parameterDeclaration.abstractDeclarator();
    // #2473 review: `(void)` is no parameter, as in C
    if (
      declarator === null &&
      abstractDeclarator === null &&
      baseType === "void"
    ) {
      return null;
    }
    const operators =
      declarator?.pointerDeclarator()?.pointerOperator() ??
      abstractDeclarator?.pointerAbstractDeclarator()?.pointerOperator() ??
      [];
    const isReference = operators.some((operator) =>
      operator.getText().startsWith("&"),
    );
    const isRvalueReference = operators.some((operator) =>
      operator.getText().startsWith("&&"),
    );
    const directText = CppHeaderLowering.directText(
      declarator,
      abstractDeclarator,
    );
    const levels = CppHeaderLowering.pointerLevels(operators);
    const isConst = CppHeaderLowering.hasQualifier(specifiers, "const");
    const parameter = ParameterExtractorUtils.buildParameterInfo(
      declarator,
      PointerLevels.typeOf(baseType, levels),
      isConst,
      ParameterDeclarator.isArray(directText),
      (candidate: DeclaratorContext) =>
        CppHeaderLowering.declaratorName(candidate),
    );
    // What a reference binds to is const as its last pointer is, and with
    // none, as its type is: `Handler *const &` and `const Sensor &`
    const bindsConst =
      levels.length === 0 ? isConst : PointerLevels.endInConst(levels);
    return {
      ...parameter,
      ...ParameterDeclarator.extras(
        CppHeaderLowering.hasQualifier(specifiers, "volatile"),
        directText,
        levels,
      ),
      ...(isReference && { isReference }),
      ...(isRvalueReference && { isRvalueReference }),
      ...(isReference && bindsConst && { referencesConst: true }),
      ...(parameterDeclaration.initializerClause() !== null && {
        hasDefault: true,
      }),
    };
  }

  /**
   * A parameter's declarator after its pointers (`data[4]`, `(*make)(void)`),
   * or an abstract one's (`[2][8]`, `(*)(int)`): what ParameterDeclarator
   * reads, as it reads the C lowering's direct declarator, its words kept
   * apart (#1498: `(*h)(uint32_t code)`, not one word for `uint32_t code`).
   */
  private static directText(
    declarator: DeclaratorContext | null,
    abstractDeclarator: AbstractDeclaratorContext | null,
  ): string {
    if (declarator !== null) {
      const pointer = declarator.pointerDeclarator();
      return SpacedText.of(pointer?.noPointerDeclarator() ?? declarator);
    }
    const pointer = abstractDeclarator?.pointerAbstractDeclarator();
    const direct = pointer
      ? pointer.noPointerAbstractDeclarator()
      : abstractDeclarator;
    return direct ? SpacedText.of(direct) : "";
  }

  /**
   * Whether a cv-qualifier token is among the specifiers, a parameter's
   * leading ones included (`const T`, #2745). The base type keeps type
   * specifiers alone, so it drops `volatile` (#1760 review), and `getText()`
   * joins tokens with no separator, so a substring test would read
   * `constants_t` as `const` (#1377).
   */
  private static hasQualifier(
    specifiers: TDeclarationSpecifiers,
    qualifier: "const" | "volatile",
  ): boolean {
    const leading =
      "parameterLeadingSpecifier" in specifiers
        ? specifiers.parameterLeadingSpecifier()
        : [];
    return (
      leading.some((spec) => spec.cvQualifier()?.getText() === qualifier) ||
      specifiers
        .declSpecifier()
        .some(
          (spec) =>
            spec
              .typeSpecifier()
              ?.trailingTypeSpecifier()
              ?.cvQualifier()
              ?.getText() === qualifier,
        )
    );
  }

  /**
   * The type the specifiers name: each type specifier's words in order, and
   * one written with its keyword as the C lowering writes it (#2095).
   */
  private static baseType(specifiers: TDeclarationSpecifiers): string {
    const parts = specifiers.declSpecifier().flatMap((spec) => {
      const name = CppHeaderLowering.typeSpecifierName(spec.typeSpecifier());
      return name === null ? [] : [name];
    });
    return parts.join(" ") || "int";
  }

  /**
   * What one type specifier names: a builtin's word, a name, `struct foo`
   * as `foo`, `enum mode` as itself, `typename T::type` as `T::type`, and a
   * class or enum the specifier defines as C names one. Null for a
   * cv-qualifier, and for a class with no name, which 1.3 reads from the
   * class itself.
   */
  private static typeSpecifierName(
    typeSpec: TypeSpecifierContext | null,
  ): string | null {
    const trailing = typeSpec?.trailingTypeSpecifier();
    const simple = trailing?.simpleTypeSpecifier();
    if (simple) return SpacedText.of(simple);
    const elaborated = trailing?.elaboratedTypeSpecifier();
    // As C++ spells it, without the key: `enum Mode` is `Mode` (Devin, #2746)
    if (elaborated) return CppHeaderLowering.qualifiedName(elaborated);
    const typeName = trailing?.typeNameSpecifier();
    if (typeName) return CppHeaderLowering.qualifiedName(typeName);
    const className = typeSpec?.classSpecifier()?.classHead().classHeadName();
    if (className) return className.getText();
    const enumSpec = typeSpec?.enumSpecifier();
    if (enumSpec) {
      const head = enumSpec.enumHead();
      const name = head.Identifier();
      return name === null
        ? ElaboratedTypeName.ofAnonymousEnum(enumSpec.getText())
        : (head.nestedNameSpecifier()?.getText() ?? "") + name.getText();
    }
    return null;
  }

  /** `outer::foo`: a specifier's nested name, then its own */
  private static qualifiedName(
    spec: ElaboratedTypeSpecifierContext | TypeNameSpecifierContext,
  ): string {
    const own = spec.Identifier() ?? spec.simpleTemplateId();
    return (
      (spec.nestedNameSpecifier()?.getText() ?? "") + (own?.getText() ?? "")
    );
  }
}

export default CppHeaderLowering;
