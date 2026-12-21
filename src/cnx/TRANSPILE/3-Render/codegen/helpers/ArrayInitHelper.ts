/**
 * ArrayInitHelper - Handles array initialization with size inference and fill-all syntax
 *
 * Issue #644: Extracted from CodeGenerator to reduce file size.
 *
 * Handles:
 * - Array initializers with size inference: u8[] data <- [1, 2, 3]
 * - Fill-all syntax: u8 data[10] <- [0*]
 * - Array size validation
 *
 * Migrated to use CodeGenState instead of constructor DI.
 */

import invariant from "../../../../utils/invariant";
import ComplianceAnnotations from "../../../2-Plan/ComplianceAnnotations";
import UnnamedPlaceSpelling from "./UnnamedPlaceSpelling";
import ConstQualifier from "../../../../utils/ConstQualifier";
import type TranspileState from "../../../TranspileState";
import type IPlannedWholeArrayWrite from "../../../2-Plan/types/IPlannedWholeArrayWrite";

/**
 * Result from processing array initialization.
 */
interface IArrayInitResult {
  /** Whether this was an array initializer (vs regular expression) */
  isArrayInit: boolean;
  /** The dimension suffix to add to declaration (e.g., "[3]") */
  dimensionSuffix: string;
  /** The final initializer value */
  initValue: string;
}

/**
 * Callbacks required for array initialization.
 * These need CodeGenerator context and cannot be replaced with static state.
 *
 * #1445 box 3: these are THUNKS, and the nodes they used to take are closed
 * over by the caller. This module never read anything off those three
 * contexts -- each was received and handed straight back to the callback the
 * caller supplied -- so naming `ExpressionContext`, `TypeContext` and
 * `ArrayDimensionContext` here bought a dependency on the grammar purely to
 * pass values through.
 *
 * Thunks rather than pre-generated strings, deliberately: this helper decides
 * whether, and in what order, each renders.
 */
interface IArrayInitCallbacks {
  /** Generate the initializer expression's code */
  generateExpression: () => string;
  /** Generate the declaration's array dimension suffix */
  generateArrayDimensions: () => string;
}

/**
 * Handles array initialization with size inference and fill-all syntax.
 */
const ARGUMENT_COMMENT =
  "/* ADR-035 / Issue #2157: a list for an array parameter is an array of the parameter's shape, written where the argument stands. */";

class ArrayInitHelper {
  /** #1209: above an array copied whole from another, element by element */
  static readonly ARRAY_COPY_COMMENT =
    "/* ADR-035 / Issue #1209: C has no array assignment, so the array is copied element by element. */";

  /**
   * Process array initialization expression.
   * Returns null if not an array initializer pattern.
   *
   * @param name - Variable name
   * @param hasEmptyArrayDim - Whether any dimension is empty (for inference)
   * @param declaredSize - First dimension size if explicit, null otherwise
   * @param callbacks - Callbacks to CodeGenerator methods
   */
  static processArrayInit(
    name: string,
    hasEmptyArrayDim: boolean,
    declaredSize: number | null,
    callbacks: IArrayInitCallbacks,
    state: TranspileState,
  ): IArrayInitResult | null {
    // Reset and generate initializer
    state.resetArrayInitTracking();

    const initValue = callbacks.generateExpression();

    // Check if it was an array initializer
    if (!state.wasArrayInit()) {
      return null;
    }

    const dimensionSuffix = hasEmptyArrayDim
      ? ArrayInitHelper._processSizeInference(name, declaredSize, state)
      : ArrayInitHelper._processExplicitSize(declaredSize, callbacks, state);

    return { isArrayInit: true, dimensionSuffix, initValue };
  }

  /**
   * An inferred size (`u8[] data <- [1, 2, 3]`) is the declaration's: 1.3
   * counted the list and 1.4 settled it, and the `.h` states that number.
   *
   * #1664 box 3: this used to count the elements it had just rendered -- a
   * second derivation of one fact, which agreed with the header only while
   * nothing else shaped the suffix. For `u8[][3] n` it emitted `n[2]` against
   * the header's `n[2][3]` (#1822, now E0892 in pass 1.2). The rendered count
   * survives as the check that the two still agree.
   */
  private static _processSizeInference(
    name: string,
    declaredSize: number | null,
    state: TranspileState,
  ): string {
    // #1322: E0876 rejects the fill-all form on an inferred size in pass 1.2
    // (ADR-035); an inferred size is counted from a list.
    invariant(
      state.lastArrayFillValue === undefined,
      `an inferred array size comes from a list -- E0876 rejects the fill-all ` +
        `form [${state.lastArrayFillValue}*] on '${name}' in pass 1.2, before this runs`,
    );
    ArrayInitHelper.assertInferredSize(name, declaredSize, state);
    return `[${declaredSize}]`;
  }

  /**
   * The rendered list has exactly the elements 1.3 counted for an omitted
   * size. Every declaration renderer that emits an inferred size asks this,
   * right after rendering the list (#1824 review: the scope-member renderer
   * had no check at all).
   */
  static assertInferredSize(
    name: string,
    declaredSize: number | null,
    state: TranspileState,
  ): asserts declaredSize is number {
    invariant(
      declaredSize !== null,
      `an inferred size is its declaration's count, and '${name}' has none ` +
        `here -- a declaration fact that never reached render`,
    );
    invariant(
      state.lastArrayInitCount === declaredSize,
      `an inferred size is its declaration's -- 1.3 counted [${declaredSize}] ` +
        `for '${name}' but ${state.lastArrayInitCount} element(s) rendered`,
    );
  }

  /**
   * Process explicit array size with validation
   */
  private static _processExplicitSize(
    declaredSize: number | null,
    callbacks: IArrayInitCallbacks,
    state: TranspileState,
  ): string {
    const dimensionSuffix = callbacks.generateArrayDimensions();

    // #1322: the element count is E0866's in pass 2.1 (ADR-035); an
    // initializer shorter than the declaration would be emitted as C's
    // partial initialization, which MISRA 9.3 forbids, so it is asserted.
    invariant(
      declaredSize === null ||
        state.lastArrayFillValue !== undefined ||
        state.lastArrayInitCount === declaredSize,
      `an array initializer has the declared number of elements -- E0866 rejects ` +
        `${state.lastArrayInitCount} for [${declaredSize}] in pass 2.1, before this runs`,
    );

    return dimensionSuffix;
  }

  /**
   * A temporary of a whole array's own type, initialized by its rendered
   * value as a declaration is (#1782, #2157): C can neither assign an array
   * nor pass a list for one.
   */
  static temporaryArray(
    array: IPlannedWholeArrayWrite,
    renderedValue: string,
    state: TranspileState,
  ): { readonly name: string; readonly declaration: string } {
    const name = state.getNextTempVarName();
    return {
      name,
      declaration: `${ArrayInitHelper.readOnlyElement(array)} ${name}${ArrayInitHelper.shapeOf(array)} = ${renderedValue};`,
    };
  }

  /**
   * A list passed for an array parameter (#2157), evaluated where it stands,
   * as any argument is: under `&&`, `||` or `?:` it is not evaluated when
   * its operand is not. C writes it as a compound literal. C++ has none, so
   * the array type is named before the statement -- a typedef evaluates
   * nothing -- and the list is that type's temporary, which lives to the end
   * of the full expression.
   */
  static arrayArgument(
    array: IPlannedWholeArrayWrite,
    renderedValue: string,
    state: TranspileState,
  ): string {
    if (!state.pendingTempDeclarations.includes(ARGUMENT_COMMENT)) {
      state.pendingTempDeclarations.push(ARGUMENT_COMMENT);
    }
    // A compound literal and a functional cast take a braced list; a string
    // in braces initializes a `uint8_t` array (C11 6.7.9p14, C++ [dcl.init.string])
    const init = array.fromList ? renderedValue : `{${renderedValue}}`;
    const shape = ArrayInitHelper.shapeOf(array);
    const element = ArrayInitHelper.readOnlyElement(array);
    if (!state.cppMode) return `(${element}${shape})${init}`;
    const type = `${state.getNextTempVarName()}_t`;
    state.pendingTempDeclarations.push(`typedef ${element} ${type}${shape};`);
    return `static_cast<${type}&>(${type}${init})`;
  }

  /**
   * A whole array's element as a temporary holds it, read-only, as a
   * read-only parameter is written (`ConstQualifier.readOnlyElement`): `const
   * uint8_t`, and a pointer const itself, `const char* const` (#2205).
   */
  private static readOnlyElement(array: IPlannedWholeArrayWrite): string {
    return ConstQualifier.readOnlyElement(
      UnnamedPlaceSpelling.named(array.elementCType),
    );
  }

  /**
   * C has no array assignment, so a whole array is copied element by element
   * (#1782): into an assignment's target, and into the caller's buffer a
   * function returning an array fills (#1209). ADR-044 (#2602): `stored`
   * gives what lands in an element of a bounded array, given the element.
   */
  static elementCopy(
    target: string,
    source: { readonly text: string; readonly grouped: boolean },
    dimensions: ReadonlyArray<number | string>,
    state: TranspileState,
    stored?: (element: string) => string,
  ): string[] {
    const read = source.grouped ? `(${source.text})` : source.text;
    const lines: string[] = [];
    const indexes = dimensions.map(() => state.getNextTempVarName());
    const subscripts = indexes.map((index) => `[${index}]`).join("");
    dimensions.forEach((size, depth) => {
      const index = indexes[depth];
      const bound = typeof size === "number" ? `${size}U` : size;
      lines.push(
        `${"    ".repeat(depth)}for (uint32_t ${index} = 0U; ${index} < ${bound}; ${index}++) {`,
      );
    });
    const depth = dimensions.length;
    const element = `${read}${subscripts}`;
    lines.push(
      `${"    ".repeat(depth)}${target}${subscripts} = ${stored?.(element) ?? element};`,
    );
    for (let level = depth - 1; level >= 0; level--) {
      lines.push(`${"    ".repeat(level)}}`);
    }
    return lines;
  }

  private static shapeOf(array: IPlannedWholeArrayWrite): string {
    return array.dimensions.map((size) => `[${size}]`).join("");
  }

  /**
   * A fill-all's list (ADR-035): its value once per slot of its level, the
   * count 2.2 planned (#2110). C fills every slot `{v}` leaves out with zero,
   * so a zero or empty-string fill stays `{v}`. A size that does not fold is
   * a zero fill (E0866), which C writes `{0}`: the one partial list MISRA
   * C:2012 Rule 9.3 allows, where `{0U}` leaves the rest out. C++ keeps
   * `{v}`, since it converts no `0` to an enum.
   */
  static fillAll(
    value: string,
    size: number | null,
    indexed: boolean,
    cppMode: boolean,
  ): string {
    if (indexed) {
      invariant(
        size !== null,
        "E0866 rejects a fill other than zero whose size does not fold, in pass 2.1",
      );
    } else if (size === null) {
      return cppMode
        ? `{${value}}`
        : `{0} ${ComplianceAnnotations.render(ComplianceAnnotations.ZERO_FILL)}`;
    } else if (value === "0" || value === '""') {
      return `{${value}}`;
    }
    return ArrayInitHelper.list(new Array<string>(size).fill(value), indexed);
  }

  /**
   * A list's elements; `indexed` (`IFilePlan.indexedLists`) names each
   * element's index, so a checker that counts a struct value as one field
   * still sees every element initialized (MISRA C:2012 Rule 9.3)
   */
  static list(elements: readonly string[], indexed: boolean): string {
    const written = indexed
      ? elements.map((element, index) => `[${index}] = ${element}`)
      : elements;
    return `{${written.join(", ")}}`;
  }
}

export default ArrayInitHelper;
