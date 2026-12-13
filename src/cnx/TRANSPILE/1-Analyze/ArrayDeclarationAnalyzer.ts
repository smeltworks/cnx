/**
 * ADR-035: an array's list initializer has one element per slot at every
 * level (E0866), or the fill-all form `[v*]` for a level.
 *
 * #1322. Codegen counted the elements it had just generated, the outer list
 * only, so `u8[2][2] m <- [[1, 2, 3], [4, 5]]` was accepted and reached C as an
 * excess-elements initializer. One rule now, with the declared dimensions
 * read off the type and the elements counted off the list -- at EVERY level.
 *
 * A declared size is a value -- `u8[SIZE]` with a scope's own `SIZE` -- so
 * this is 2.1's. Whether the brackets, the sizes and the initializer are
 * written in an accepted form is syntax, and 1.2's `ArrayForm` reports it
 * (#1991). Both read `VariableDeclarations.ruled` (#2073), so a declaration
 * that reaches here is one 1.2 judged and accepted.
 */

import BindingSite from "../../utils/BindingSite";
import ArrayListCount from "./helpers/ArrayListCount";
import ValuePositions from "./helpers/ValuePositions";
import ArrayValueRule from "../../utils/ArrayValueRule";
import ForHeaderVariable from "../../utils/ForHeaderVariable";
import OperandTyper from "../../utils/OperandTyper";
import TypeText from "../../utils/TypeText";
import VariableDeclarations from "../../utils/VariableDeclarations";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type ISourceSite from "../../types/ISourceSite";
import type IValuePositions from "../../types/IValuePositions";
import type IVariableDeclarationSite from "../../types/syntax/IVariableDeclarationSite";
import type IVariableDeclarationSyntax from "../../types/syntax/IVariableDeclarationSyntax";
import IArrayDeclarationError from "./types/IArrayDeclarationError";
import type IAnalysisContext from "./types/IAnalysisContext";

class ArrayDeclarationCheck {
  private readonly found: IArrayDeclarationError[] = [];

  constructor(private readonly context: IAnalysisContext) {}

  public errors(): IArrayDeclarationError[] {
    return this.found;
  }

  /**
   * #1823 (ADR-036): a `for` header declares one scalar loop variable. 1.2
   * rejects an array written there (E0917); a header typedef can name one
   * too (`typedef uint8_t Buf[4]`), which only the symbols can tell.
   */
  public forHeader(declaration: IVariableDeclarationSyntax): void {
    const type = declaration.type;
    if (type.kind !== "user") return;
    // #2531: a header's type, as 1.4's reader reads it for this file
    const reading = OperandTyper.headerReader(this.context)(type.name, false);
    if ((reading?.dimensions.length ?? 0) === 0) return;
    this.found.push({
      code: "E0917",
      span: declaration.span,
      declaredAt: BindingSite.ofCName(type.name, this.context),
      message: ForHeaderVariable.message(true, declaration.name),
      helpText: ForHeaderVariable.HELP,
    });
  }

  /**
   * A list is counted against the sizes 2.1 settled for the declaration's
   * initializer, once, where its position was decided (#1754 review): the
   * declaration's own, and a C header's array typedef's, which its spelling
   * does not show. 1.2 judged an initializer that is not a list wherever the
   * syntax writes the array; a typedef's is judged here by the same rule.
   */
  public variable(
    entry: IVariableDeclarationSite,
    positions: IValuePositions,
  ): void {
    const declaration = entry.declaration;
    const initializer = declaration.initializer;
    if (initializer === null) return;
    const at = ValuePositions.at(positions.positions, initializer);
    if (!at.isArray) return;
    const element =
      at.typeText === null ? null : TypeText.withoutDimensions(at.typeText);
    const declaredAt = this.typedefOf(declaration, at.typeText);
    if (initializer.kind === "arrayInitializer") {
      const counted = ArrayListCount.mismatches(
        initializer,
        at.dimensions.map((size) => (size === "" ? null : size)),
        element,
        this.context,
      );
      this.found.push(
        ...counted.map((error) =>
          declaredAt === undefined ? error : { ...error, declaredAt },
        ),
      );
      return;
    }
    if (declaration.type.kind === "array") return;
    const inFunction = entry.site === "statement";
    if (
      ArrayValueRule.takesWithoutList(initializer, element, inFunction, false)
    ) {
      return;
    }
    this.found.push({
      code: "E0866",
      span: initializer.span,
      declaredAt,
      message: ArrayValueRule.notAListMessage(initializer, inFunction),
      helpText: ArrayValueRule.notAListHelp(inFunction),
    });
  }

  /**
   * The C header typedef whose sizes a declaration's spelling does not show
   * (`bytes_t` for `uint8_t[3]`), which a count against them is about
   */
  private typedefOf(
    declaration: IVariableDeclarationSyntax,
    settled: string | null,
  ): ISourceSite | undefined {
    const type = declaration.type;
    if (settled === type.text) return undefined;
    const element = type.kind === "array" ? type.element : type;
    return element.kind === "user"
      ? BindingSite.ofCName(element.name, this.context)
      : undefined;
  }
}

class ArrayDeclarationAnalyzer {
  /** #1456: handed in rather than read off shared state. */
  constructor(private readonly context: IAnalysisContext) {}

  /** The declarations 1.2 judged, in source order (#1991, #2073) */
  public analyze(
    program: IProgramSyntax,
    positions: IValuePositions,
  ): IArrayDeclarationError[] {
    const check = new ArrayDeclarationCheck(this.context);
    for (const entry of VariableDeclarations.ruled(program)) {
      check.variable(entry, positions);
    }
    for (const entry of VariableDeclarations.forHeaders(program)) {
      check.forHeader(entry.declaration);
    }
    return check.errors();
  }
}

export default ArrayDeclarationAnalyzer;
