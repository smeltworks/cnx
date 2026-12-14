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
import type ICppMemberTemplate from "../../../types/symbols/cpp/ICppMemberTemplate";
import type ICppEnumSyntax from "../types/ICppEnumSyntax";
import type ICppFunctionDefinitionSyntax from "../types/ICppFunctionDefinitionSyntax";
import type IHeaderDeclaratorSyntax from "../types/IHeaderDeclaratorSyntax";
import type TCppDeclarationSyntax from "../types/TCppDeclarationSyntax";
import type TCppMemberSyntax from "../types/TCppMemberSyntax";
import type TCppTypeSpecifierSyntax from "../types/TCppTypeSpecifierSyntax";
import type IExtractedParameter from "../shared/IExtractedParameter";
import type ISourceSpan from "../../../types/ISourceSpan";
import DeclaratorTypes from "../shared/DeclaratorTypes";
import ElaboratedTypeName from "../shared/ElaboratedTypeName";
import ParameterDeclarator from "../shared/ParameterDeclarator";
import SpacedText from "../shared/SpacedText";
import ParameterExtractorUtils from "../shared/ParameterExtractorUtils";
import ArrayDimensionText from "../../../utils/ArrayDimensionText";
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
      return {
        kind: "alias",
        span,
        name: alias.Identifier().getText(),
        ...CppHeaderLowering.aliasedType(alias.theTypeId()),
      };
    }
    const simple = block?.simpleDeclaration();
    return simple ? CppHeaderLowering.simpleDeclaration(simple, span) : null;
  }

  /**
   * What `using X = <type-id>;` aliases: the type as written when no
   * declarator follows its specifiers, and the pointer when only `*`s do
   * (#2541), spelled as a typedef of it is, `uint8_t*` with `const` apart on
   * `isConst`. Null behind any other declarator.
   */
  private static aliasedType(typeId: TheTypeIdContext): {
    readonly type: string | null;
    readonly isConst: boolean;
  } {
    const specifiers = typeId.typeSpecifierSeq().typeSpecifier();
    const declarator = typeId.abstractDeclarator();
    if (declarator === null) {
      return {
        type: specifiers.map((spec) => spec.getText()).join(" "),
        isConst: false,
      };
    }
    const operators =
      declarator.pointerAbstractDeclarator()?.pointerOperator() ?? [];
    const pointersOnly =
      declarator.pointerAbstractDeclarator()?.noPointerAbstractDeclarator() ===
        null &&
      operators.length > 0 &&
      CppHeaderLowering.starCount(operators) === operators.length;
    if (!pointersOnly) return { type: null, isConst: false };
    const words = specifiers.map((spec) => spec.getText());
    return {
      type: DeclaratorTypes.withPointers(
        words
          .filter((word) => word !== "const" && word !== "volatile")
          .join(" "),
        operators.length,
      ),
      isConst: words.includes("const"),
    };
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
    return {
      kind: "simple",
      span,
      baseType: CppHeaderLowering.baseType(declSpecSeq),
      isTypedef: declSpecSeq
        .declSpecifier()
        .some((spec) => spec.getText() === "typedef"),
      isConst: CppHeaderLowering.hasQualifier(declSpecSeq, "const"),
      isVolatile: CppHeaderLowering.hasQualifier(declSpecSeq, "volatile"),
      typeSpecifiers: CppHeaderLowering.typeSpecifiers(declSpecSeq),
      declarators:
        simple
          .initDeclaratorList()
          ?.initDeclarator()
          .map((init) => CppHeaderLowering.declarator(init.declarator())) ??
        null,
    };
  }

  private static typeSpecifiers(
    declSpecSeq: DeclSpecifierSeqContext,
  ): TCppTypeSpecifierSyntax[] {
    const specs: TCppTypeSpecifierSyntax[] = [];
    for (const spec of declSpecSeq.declSpecifier()) {
      const typeSpec = spec.typeSpecifier();
      const classSpec = typeSpec?.classSpecifier();
      if (classSpec) {
        specs.push({
          kind: "class",
          class: CppHeaderLowering.classSpecifier(classSpec),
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
    const memberSpec = classSpec.memberSpecification();
    const head = classSpec.classHead();
    const decls = memberSpec?.memberdeclaration() ?? [];
    return {
      name: head.classHeadName()?.className().Identifier()?.getText() ?? null,
      members: memberSpec ? CppHeaderLowering.members(decls) : null,
      isUnion: head.Union() !== null,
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
        (decl) =>
          decl.memberDeclaratorList() === null &&
          (decl.declSpecifierSeq()?.declSpecifier() ?? []).some(
            (spec) => spec.typeSpecifier()?.classSpecifier() != null,
          ),
      ),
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
      pointerQualifiers: [],
      functionPointerParams: null,
      parameters: [],
      arrayDimensions: [],
      bitWidth: LiteralUtils.cIntegerLiteral(width) ?? width,
    };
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
   * `memberSpecification` is `(memberdeclaration | accessSpecifier ':')+`;
   * the access labels are not lowered, so 1.3 records every member "public"
   * (#1475).
   */
  private static members(
    memberDecls: MemberdeclarationContext[],
  ): TCppMemberSyntax[] {
    const members: TCppMemberSyntax[] = [];
    for (const memberDecl of memberDecls) {
      const span = ParserUtils.getSpan(memberDecl);
      const funcDef = memberDecl.functionDefinition();
      if (funcDef) {
        members.push(CppHeaderLowering.functionDefinition(funcDef, span));
        continue;
      }
      const declSpecSeq = memberDecl.declSpecifierSeq();
      const list = memberDecl.memberDeclaratorList();
      if (!declSpecSeq || !list) continue;
      const declarators: IHeaderDeclaratorSyntax[] = [];
      for (const member of list.memberDeclarator()) {
        const declarator = member.declarator();
        const bitFieldName = member.Identifier()?.getText() ?? null;
        if (declarator) {
          declarators.push(CppHeaderLowering.declarator(declarator));
        } else if (bitFieldName !== null) {
          declarators.push(
            CppHeaderLowering.bitFieldDeclarator(
              bitFieldName,
              member.constantExpression()?.getText() ?? "",
            ),
          );
        }
      }
      members.push({
        kind: "declaration",
        span,
        fieldType: CppHeaderLowering.baseType(declSpecSeq),
        isStatic: CppHeaderLowering.isStatic(declSpecSeq),
        declarators,
      });
    }
    return members;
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
    const pointer = declarator.pointerDeclarator();
    const noPointer = CppHeaderLowering.noPointer(declarator);
    const paramsAndQuals = noPointer?.parametersAndQualifiers() ?? null;
    return {
      name: noPointer ? CppHeaderLowering.noPointerName(noPointer) : null,
      isFunction: paramsAndQuals !== null,
      hasPointer: CppHeaderLowering.hasPointer(pointer),
      pointerQualifiers: pointer
        ? CppHeaderLowering.pointerQualifiers(pointer.pointerOperator())
        : [],
      functionPointerParams:
        paramsAndQuals && CppHeaderLowering.isFunctionPointer(declarator)
          ? SpacedText.of(paramsAndQuals).slice(1, -1)
          : null,
      parameters: CppHeaderLowering.parameters(paramsAndQuals),
      isVariadic:
        (paramsAndQuals?.parameterDeclarationClause()?.Ellipsis() ?? null) !==
        null,
      isConstMember:
        paramsAndQuals?.cvqualifierseq()?.getText().includes("const") ?? false,
      arrayDimensions: noPointer
        ? ArrayDimensionText.parseC(noPointer.getText())
        : [],
    };
  }

  private static noPointer(
    declarator: DeclaratorContext,
  ): NoPointerDeclaratorContext | null {
    return (
      declarator.pointerDeclarator()?.noPointerDeclarator() ??
      declarator.noPointerDeclarator()
    );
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
   * (#1760 review).
   */
  private static isFunctionPointer(declarator: DeclaratorContext): boolean {
    const outer = declarator.pointerDeclarator()?.noPointerDeclarator();
    const inner = outer?.noPointerDeclarator()?.pointerDeclarator();
    return (
      outer?.parametersAndQualifiers() != null &&
      inner != null &&
      CppHeaderLowering.starCount(inner.pointerOperator()) > 0
    );
  }

  /** How many of a declarator's pointer operators are `*`, not `&` */
  private static starCount(operators: PointerOperatorContext[]): number {
    return CppHeaderLowering.pointerQualifiers(operators).length;
  }

  /**
   * What follows each of a declarator's `*` operators, in order (an `&` is
   * none): `* const *` is `["const", ""]`
   */
  private static pointerQualifiers(
    operators: readonly PointerOperatorContext[],
  ): string[] {
    return operators
      .filter((operator) => operator.getText().startsWith("*"))
      .map((operator) => {
        const qualifiers = operator.cvqualifierseq();
        return qualifiers === null ? "" : SpacedText.of(qualifiers);
      });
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
    const directText = CppHeaderLowering.directText(
      declarator,
      abstractDeclarator,
    );
    const parameter = ParameterExtractorUtils.buildParameterInfo(
      declarator,
      DeclaratorTypes.withQualifiedPointers(
        baseType,
        CppHeaderLowering.pointerQualifiers(operators),
      ),
      CppHeaderLowering.hasQualifier(specifiers, "const"),
      ParameterDeclarator.isArray(directText),
      (candidate: DeclaratorContext) =>
        CppHeaderLowering.declaratorName(candidate),
    );
    return {
      ...parameter,
      ...ParameterDeclarator.extras(
        CppHeaderLowering.hasQualifier(specifiers, "volatile"),
        directText,
      ),
      ...(isReference && { isReference }),
      ...(parameterDeclaration.initializerClause() !== null && {
        hasDefault: true,
      }),
    };
  }

  /**
   * A parameter's declarator after its pointers (`data[4]`, `(*make)(void)`),
   * or an abstract one's (`[2][8]`, `(*)(int)`): what ParameterDeclarator
   * reads, as it reads the C lowering's direct declarator.
   */
  private static directText(
    declarator: DeclaratorContext | null,
    abstractDeclarator: AbstractDeclaratorContext | null,
  ): string {
    if (declarator !== null) {
      const pointer = declarator.pointerDeclarator();
      return (pointer?.noPointerDeclarator() ?? declarator).getText();
    }
    const pointer = abstractDeclarator?.pointerAbstractDeclarator();
    if (pointer) return pointer.noPointerAbstractDeclarator()?.getText() ?? "";
    return abstractDeclarator?.getText() ?? "";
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
    if (simple) return simple.getText();
    const elaborated = trailing?.elaboratedTypeSpecifier();
    if (elaborated) {
      return ElaboratedTypeName.of(
        elaborated.Enum() !== null,
        CppHeaderLowering.qualifiedName(elaborated),
      );
    }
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
        : ElaboratedTypeName.of(
            true,
            (head.nestedNameSpecifier()?.getText() ?? "") + name.getText(),
          );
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
