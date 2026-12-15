/**
 * A struct's declared fields, against every place that names or gives them
 * (#2061, ADR-014, ADR-015).
 *
 * A struct initializer names fields (`{ x: 1, z: 2 }`) and a chain reads or
 * writes one (`a.z`). Each was emitted as written at exit 0, and the compiler
 * rejected the C: `'P' has no member named 'z'`. A bitmap has this rule
 * already (E0882); a struct had none.
 *
 * One question at every position: which fields does the struct declare. The
 * struct is the one the position settles -- the type the initializer's
 * position gives it, or the type the typer gave a chain's prefix -- and its
 * fields are the ones 1.3 declared, wherever the struct is declared: a cnx
 * struct's, or a C header struct's as the headers that declare it read.
 *
 * Asked the other way, the same fields decide whether a struct is given a
 * complete value (ADR-015). A struct initializer gives every field a value,
 * so one that leaves a field out is an error wherever it stands: C would
 * write zero there, or a callback's default, and neither is a value the
 * program wrote. A union's initializer gives one member, which is all of it.
 * A read-only struct is never written after it is declared, so it is given
 * its value there or never.
 *
 * A header struct's field is judged missing only where its fields are every
 * member it holds, which 1.3 records (`membersListed`): not one with a member
 * its header's text does not show, an unnamed one or one a macro writes, and
 * not a C++ class, whose members include its functions and what it inherits.
 * Whether a value gives every field is judged wherever cnx can tell: against
 * each field the header shows, a bit-field cnx cannot write (E0944, E0946)
 * included, which no value can give, so the error says the header must be
 * fixed; and for a C++ class only where it is an aggregate, since a
 * constructor defines any other (#503).
 *
 * Not this rule's: a length property (E0867); a member of a value with no
 * members (E0927); a bitmap's member (E0882).
 *
 * Error codes:
 * - E0963: a field the struct does not declare
 * - E0965: a struct initializer that leaves out a field
 * - E0966: a read-only struct declared with no initializer
 */
import BindingSite from "../../utils/BindingSite";
import AnonymousStructName from "../../utils/AnonymousStructName";
import type ISourceSite from "../../types/ISourceSite";
import ExpressionNodes from "../../utils/ExpressionNodes";
import OperandTyper from "../../utils/OperandTyper";
import ProgramAccesses from "../../utils/ProgramAccesses";
import SourceOrder from "../../utils/SourceOrder";
import type IChainStep from "../../types/IChainStep";
import type IValuePositions from "../../types/IValuePositions";
import type IOperandType from "../../types/IOperandType";
import HeaderReading from "../../utils/HeaderReading";
import HeaderFieldDefinition from "../../utils/HeaderFieldDefinition";
import UndefinableStruct from "../../utils/UndefinableStruct";
import type IHeaderTypeReading from "../../types/IHeaderTypeReading";
import type ISyntaxNode from "../../types/syntax/ISyntaxNode";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type TExpressionOf from "../../types/syntax/TExpressionOf";
import StructInitializerType from "./helpers/StructInitializerType";
import ValuePositions from "./helpers/ValuePositions";
import type IAnalysisContext from "./types/IAnalysisContext";
import type IDeclaredFieldsError from "./types/IDeclaredFieldsError";
import ProseList from "../../utils/ProseList";
import type ILexicalFrame from "../../types/ILexicalFrame";
import type TType from "../../types/TType";
import type ISourceSpan from "../../types/ISourceSpan";
import type IUnnamedStructHolder from "../../utils/types/IUnnamedStructHolder";
import type IValueSite from "../../types/IValueSite";

/** A struct's declared fields */
interface IDeclaredStruct {
  readonly name: string;
  /** Each field it declares that cnx can see */
  readonly fields: readonly string[];
  /** Whether `fields` is every member, so a name it does not list is none */
  readonly membersListed: boolean;
  /**
   * The fields a value of it gives: each but a C++ field its default member
   * initializer gives a value, a bit-field cnx cannot write included
   */
  readonly required: readonly string[];
  /** A header struct's reading, which says why a field cannot be written */
  readonly reading: IHeaderTypeReading | null;
  /**
   * A union, C's or C++'s, which an initializer naming one member defines,
   * so `required` is empty, though a value of it is still given
   */
  readonly isUnion: boolean;
  readonly declaredAt: ISourceSite | undefined;
}

class DeclaredFieldsAnalyzer {
  private readonly found: IDeclaredFieldsError[] = [];

  public constructor(
    private readonly context: IAnalysisContext,
    private readonly positions: IValuePositions,
  ) {}

  public analyze(program: IProgramSyntax): IDeclaredFieldsError[] {
    for (const expr of ProgramAccesses.expressions(program)) {
      if (expr.kind === "structInitializer") this.checkInitializer(expr);
    }
    // Every chain, read or written
    for (const expr of ExpressionNodes.ofProgram(program)) {
      if (expr.kind === "postfix") this.checkChain(expr);
    }
    this.checkReadOnlyStructs();
    return this.found.sort(SourceOrder.bySpan);
  }

  /**
   * Each name a `{ field: value }` writes, against the struct it builds: the
   * type the walk settled where it stands. An assignment's target or a
   * parameter is already a C name, which resolving its spelling again at the
   * initializer took for a scope's own type of that name.
   */
  private checkInitializer(init: TExpressionOf<"structInitializer">): void {
    const site = this.positions.sites.get(init);
    const candidates = StructInitializerType.candidatesAt(
      ValuePositions.at(this.positions.positions, init),
      site,
      init.span,
      this.context,
    );
    // The type the walk settled carries the struct as the file that declared
    // the destination reads it, which a header of the same name this file
    // also includes may declare differently (#2531)
    const destination = site?.destination ?? null;
    const valueOf = (cName: string): IOperandType | null =>
      destination?.typeName === cName ? destination : null;
    const cName =
      candidates?.find((c) => this.declaredFields(c, valueOf(c)) !== null) ??
      null;
    if (cName === null) return;
    const holder = DeclaredFieldsAnalyzer.holderAt(site);
    for (const field of init.fields) {
      this.check(cName, valueOf(cName), field.name, field, holder);
    }
    this.checkComplete(
      this.declaredFields(cName, valueOf(cName))!,
      init,
      holder,
    );
  }

  /** E0965: each field the struct declares, given a value */
  private checkComplete(
    struct: IDeclaredStruct,
    init: TExpressionOf<"structInitializer">,
    holder: IUnnamedStructHolder | null,
  ): void {
    const given = new Set(init.fields.map((field) => field.name));
    const leftOut = struct.required.filter((field) => !given.has(field));
    if (leftOut.length === 0) return;
    const shown = AnonymousStructName.describe(struct.name, holder);
    const undefinable = UndefinableStruct.why(shown, struct.reading, leftOut);
    this.found.push({
      code: "E0965",
      span: init.span,
      declaredAt: struct.declaredAt,
      message:
        undefinable ??
        `struct initializer for ${shown} leaves out ${ProseList.of(leftOut)}`,
      helpText:
        undefinable === null
          ? `Give every field of ${shown} a value: ${struct.required.join(", ")}. A field left out holds zero or a callback's default, and neither is a value the program wrote (ADR-015).`
          : DeclaredFieldsAnalyzer.headerHelp(
              shown,
              `The initializer leaves out ${ProseList.of(leftOut)}.`,
            ),
    });
  }

  /**
   * The help for a struct no value defines until its header is fixed, and
   * what else the error found
   */
  private static headerHelp(shown: string, also: string | null): string {
    const fixed = `Fix the header: until then no initializer can give ${shown} every field, and no write can (ADR-015).`;
    return also === null ? fixed : `${fixed} ${also}`;
  }

  /**
   * E0966: a read-only struct with no initializer -- a local, a global or a
   * scope variable -- which nothing can write after it is declared
   */
  private checkReadOnlyStructs(): void {
    const program = this.context.program;
    const visit = (frame: ILexicalFrame): void => {
      for (const declaration of frame.declarations) {
        if (
          (declaration.kind === "local" || declaration.kind === "for") &&
          declaration.isConst &&
          !declaration.isAtomic &&
          declaration.initialValue === null
        ) {
          this.checkReadOnly(
            declaration.name,
            declaration.type,
            declaration.span,
          );
        }
      }
      for (const child of frame.children) visit(child);
    };
    visit(
      program.lexicalFrameAt(this.context.sourceFile, { line: 0, column: 0 }),
    );
    for (const symbol of program.symbolsInFile(this.context.sourceFile)) {
      if (
        symbol.kind === "variable" &&
        symbol.isConst &&
        !symbol.isAtomic &&
        (symbol.initialValue ?? null) === null
      ) {
        this.checkReadOnly(symbol.name, symbol.type, symbol.span);
      }
    }
  }

  private checkReadOnly(name: string, type: TType, at: ISourceSpan): void {
    if (type.kind !== "struct" && type.kind !== "external") return;
    const struct = this.declaredFields(type.name, null);
    if (struct?.isUnion === true) {
      this.found.push({
        code: "E0966",
        span: at,
        aboutItsPosition: true,
        message: `read-only '${name}' has no initializer, so '${struct.name}', a union, is never given a value`,
        helpText: `Give one member a value where '${name}' is declared, or declare it \`mut\` and write a member before it is used (ADR-015).`,
      });
      return;
    }
    if (struct === null || struct.required.length === 0) return;
    const shown = `'${struct.name}'`;
    const undefinable = UndefinableStruct.why(
      shown,
      struct.reading,
      struct.required,
    );
    this.found.push({
      code: "E0966",
      span: at,
      aboutItsPosition: true,
      message:
        undefinable === null
          ? `read-only '${name}' has no initializer, so its fields ${ProseList.of(struct.required)} of '${struct.name}' are never written`
          : `read-only '${name}' has no initializer, and ${undefinable}`,
      helpText:
        undefinable === null
          ? `Give every field a value where '${name}' is declared, or declare it \`mut\` and write each field before it is used (ADR-015).`
          : DeclaredFieldsAnalyzer.headerHelp(shown, null),
    });
  }

  /**
   * Each `.name` step whose prefix is a struct. A chain is reported once: the
   * typer gives no type past a field the struct does not declare.
   */
  private checkChain(chain: TExpressionOf<"postfix">): void {
    const steps = OperandTyper.chainOf(chain, this.context).steps;
    for (const [index, step] of steps.entries()) {
      const cName = DeclaredFieldsAnalyzer.structPrefixOf(step);
      if (cName !== null && step.member !== null) {
        const field = index > 0 ? steps[index - 1].member : null;
        this.check(
          cName,
          step.before,
          step.member,
          chain.ops[index],
          field === null
            ? { kind: "place", name: chain.primary.written }
            : { kind: "field", name: field },
        );
      }
    }
  }

  /** What holds an initializer's struct: the field it gives, or the place assigned */
  private static holderAt(
    site: IValueSite | undefined,
  ): IUnnamedStructHolder | null {
    if (site?.site.kind === "field") {
      return { kind: "field", name: site.site.field };
    }
    return site?.site.kind === "assignment"
      ? { kind: "place", name: site.site.assignment.target.written }
      : null;
  }

  /** The C name of the type a field step's prefix has, when it may be a struct */
  private static structPrefixOf(step: IChainStep): string | null {
    const before = step.before;
    if (step.property !== null || step.beforeNamesType) return null;
    if (before === null || before.dimensions.length > 0) return null;
    return before.bitmapTypeName === null ? before.typeName : null;
  }

  /** `name` is not a field of the struct `cName`, where its fields are known */
  private check(
    cName: string,
    value: IOperandType | null,
    name: string,
    at: ISyntaxNode,
    holder: IUnnamedStructHolder | null,
  ): void {
    if (this.namesMacro(cName, value, name, at, holder)) return;
    const struct = this.declaredFields(cName, value);
    if (struct === null || !struct.membersListed) return;
    if (struct.fields.includes(name)) return;
    const shown = AnonymousStructName.describe(struct.name, holder);
    this.found.push({
      code: "E0963",
      span: at.span,
      declaredAt: struct.declaredAt,
      message: `${shown} has no field '${name}'`,
      helpText:
        struct.fields.length === 0
          ? `${shown} declares no fields.`
          : `${shown} declares: ${struct.fields.join(", ")}.`,
    });
  }

  /**
   * Whether `name`, written as a field of the header struct `cName`, is an
   * object-like macro this file's headers define (Devin, #2746): the C the
   * file generates names whatever the macro expands to, whichever member the
   * header declares. A member declared before the macro is hidden by it
   * (`uint8_t SLOT;`, then `#define SLOT payload[4]`); one it reshapes is
   * the expansion, which as an operand indexes it (`p.payload[4]`); and one
   * it renames is read under the name it expands to, which is the one to
   * write. Reported as E0963, the name not reaching a field.
   */
  private namesMacro(
    cName: string,
    value: IOperandType | null,
    name: string,
    at: ISyntaxNode,
    holder: IUnnamedStructHolder | null,
  ): boolean {
    if (this.context.program.symbolByCName(cName) !== undefined) return false;
    const reading = HeaderReading.of(
      value,
      cName,
      OperandTyper.headerReader(this.context),
    );
    if (reading?.fields == null) return false;
    const program = this.context.program;
    if (program.headerMacro(this.context.sourceFile, name) === null) {
      return false;
    }
    const shown = AnonymousStructName.describe(cName, holder);
    this.found.push({
      code: "E0963",
      span: at.span,
      declaredAt:
        reading.declaration === null
          ? undefined
          : BindingSite.ofSymbol(reading.declaration),
      message: `'${name}' is a macro this file's headers define, so it names no field of ${shown}: the generated C names what it expands to`,
      helpText: `${shown} declares: ${reading.fields.map((field) => field.name).join(", ")}. A member its header names as a macro cannot be named here; rename the member or the macro in the header, or do not include the header that defines the macro.`,
    });
    return true;
  }

  /**
   * The members the struct `cName` declares: a cnx struct's fields, or a
   * header struct's or union's as the file's headers read it, where those
   * fields are every member it has. Null where they are not known to be:
   * an opaque type, a struct with a member its header's text does not show,
   * a C++ class, and any other type. `declaredAt` is the declaration the
   * fields are read from: a header's, the one in the headers that read them,
   * wherever the file reaches the struct through.
   */
  private declaredFields(
    cName: string,
    value: IOperandType | null,
  ): IDeclaredStruct | null {
    const struct = this.context.program.symbolByCName(cName);
    if (struct?.kind === "struct") {
      const fields = [...struct.fields.keys()];
      return {
        name: struct.cnxScopedName,
        fields,
        membersListed: true,
        required: fields,
        reading: null,
        isUnion: false,
        declaredAt: BindingSite.ofSymbol(struct),
      };
    }
    if (struct !== undefined) return null;
    const reading = HeaderReading.of(
      value,
      cName,
      OperandTyper.headerReader(this.context),
    );
    if (!reading || reading.fields === null) return null;
    const definedByFields = HeaderReading.isDefinedByFields(
      reading,
      cName,
      this.context.symbolTable,
    );
    if (!reading.membersListed && !definedByFields) return null;
    return {
      name: cName,
      fields: reading.fields.map((field) => field.name),
      membersListed: reading.membersListed,
      required: definedByFields
        ? reading.fields
            .filter(HeaderFieldDefinition.mustDefine)
            .map((field) => field.name)
        : [],
      reading,
      isUnion: HeaderReading.isUnion(reading),
      declaredAt:
        reading.declaration === null
          ? undefined
          : BindingSite.ofSymbol(reading.declaration),
    };
  }
}

export default DeclaredFieldsAnalyzer;
