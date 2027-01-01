/**
 * 2.3 Render's last step for the run's C: each file's text, written once
 * from what every file's render returned (ADR-016, #2275).
 *
 * A scope whose parts are in several files is one scope in C. Its home's
 * file holds every part, written once after the home's other declarations:
 * the home's blocks, then each later part's in the order 1.1 reached their
 * files (`ScopeText.whole`). So one file's text needs other files' renders,
 * and it is written here, after all of them, as `HeaderRenderer` writes the
 * headers (#1323).
 *
 * The head of a file -- its banner, system includes and helpers -- is what
 * 2.2 planned for it and for every later part written into it, each helper
 * once (`EmissionPlan.merge`). This prints; it decides nothing but that.
 */
import { basename } from "node:path";
import type IEmissionPlan from "../../../types/IEmissionPlan";
import type IPlannedAtomicLoad from "../../../types/IPlannedAtomicLoad";
import GeneratedBanner from "../../../utils/GeneratedBanner";
import invariant from "../../../utils/invariant";
import ToolchainRequirementUtils from "../../../utils/ToolchainRequirementUtils";
import CTypeIncludes from "../../2-Plan/CTypeIncludes";
import EmissionPlan from "../../2-Plan/EmissionPlan";
import atomicGenerators from "./generators/statements/AtomicGenerator";
import helperGenerators from "./generators/support/HelperGenerator";
import ForwardingFunctionText from "./helpers/ForwardingFunctionText";
import InterruptMask from "./helpers/InterruptMask";
import ScopeText from "./helpers/ScopeText";
import WrittenCTypes from "../../../utils/WrittenCTypes";
import type IMovedScopePart from "./types/IMovedScopePart";
import type IRenderedFileSource from "./types/IRenderedFileSource";
import type IScopeBlockLines from "./types/IScopeBlockLines";
import type ISourceParts from "./types/ISourceParts";
import type ISourceRenderResult from "./types/ISourceRenderResult";

/** The later parts one home holds, in part order, with the files they came from */
interface IAdopted {
  readonly from: ISourceParts;
  readonly part: IMovedScopePart;
}

class SourceRenderer {
  /**
   * Each file's C and what it costs, by source path.
   *
   * @param sources what 2.3 returned for every file of the run, by source path
   */
  static render(
    sources: ReadonlyMap<string, ISourceParts>,
  ): ISourceRenderResult {
    const sourcesBySourcePath = new Map<string, IRenderedFileSource>();
    const errorsBySourcePath = new Map<string, unknown>();
    const adoptedByHome = SourceRenderer.adoptedByHome(
      sources,
      errorsBySourcePath,
    );
    for (const source of sources.values()) {
      if (errorsBySourcePath.has(source.sourcePath)) continue;
      try {
        sourcesBySourcePath.set(
          source.sourcePath,
          SourceRenderer.renderFile(
            source,
            adoptedByHome.get(source.sourcePath) ?? [],
          ),
        );
      } catch (err) {
        errorsBySourcePath.set(source.sourcePath, err);
      }
    }
    return { sourcesBySourcePath, errorsBySourcePath };
  }

  /**
   * The later parts each home holds, in the order 1.1 reached their files,
   * which 2.2 planned for each file. A part whose home was not rendered is
   * its own file's failure: its blocks have no file.
   */
  private static adoptedByHome(
    bySourcePath: ReadonlyMap<string, ISourceParts>,
    errorsBySourcePath: Map<string, unknown>,
  ): ReadonlyMap<string, readonly IAdopted[]> {
    const inPartOrder = [...bySourcePath.values()].sort(
      (first, second) => first.reachPosition - second.reachPosition,
    );
    const adopted = new Map<string, IAdopted[]>();
    for (const from of inPartOrder) {
      for (const part of from.movedParts) {
        if (!bySourcePath.has(part.home)) {
          errorsBySourcePath.set(
            from.sourcePath,
            new Error(
              `Internal: the home of a scope this file declares a part of was not rendered (${part.home})`,
            ),
          );
          continue;
        }
        const held = adopted.get(part.home) ?? [];
        held.push({ from, part });
        adopted.set(part.home, held);
      }
    }
    return adopted;
  }

  private static renderFile(
    source: ISourceParts,
    adopted: readonly IAdopted[],
  ): IRenderedFileSource {
    // A file whose every declaration is written into another file's C has no
    // head of its own
    const head = EmissionPlan.merge([
      ...(source.keepsDeclarations ? [source.head] : []),
      ...adopted.map(({ from }) => from.head),
    ]);
    const requirements = EmissionPlan.requirements(head);

    const output: string[] = [...source.includes];
    const adoptedIncludes = SourceRenderer.adoptedIncludes(source, adopted);
    if (adoptedIncludes.length > 0) {
      output.push(...adoptedIncludes, "");
    }
    output.push(...source.directives);
    SourceRenderer.addAutoIncludes(output, head);
    SourceRenderer.addGeneratedHelpers(output, head, source.cppMode);
    output.push(...source.declarations);

    const banner = SourceRenderer.banner(source, requirements);
    // Each scope the file holds later parts of, once, from every part
    const pieces = SourceRenderer.heldScopes(
      source,
      adopted,
      head.atomicLoads.filter(
        (load) => load.follows !== null && load.followsIn === source.sourcePath,
      ),
    );
    let code = [...banner, ...output].join("\n");
    for (const lines of pieces) {
      if (lines.length === 0) continue;
      // One blank line between two pieces, however each of them ends
      const above = SourceRenderer.withoutTrailingNewlines(code);
      const piece = SourceRenderer.withoutTrailingNewlines(lines.join("\n"));
      code = `${above}\n\n${piece}\n`;
    }
    // ADR-029: each forwarding function 2.2 planned for this C is defined
    // under every declaration, where the function it calls is declared
    const forwarding = head.forwardingFunctions
      .filter((planned) => planned.definedIn === source.sourcePath)
      .map((planned) =>
        ForwardingFunctionText.definition(planned, source).join("\n"),
      );
    if (forwarding.length > 0) {
      const above = SourceRenderer.withoutTrailingNewlines(code);
      code = `${above}\n\n${ForwardingFunctionText.NOTE}\n${forwarding.join("\n\n")}\n`;
    }
    SourceRenderer.assertHeadersPlanned(code, [
      source,
      ...adopted.map(({ from }) => from),
    ]);
    return { code, requirements };
  }

  /**
   * Each scope the file holds later parts of, one piece per scope, in the
   * order the home meets them: the home's blocks, then each later part's in
   * part order
   */
  private static heldScopes(
    source: ISourceParts,
    adopted: readonly IAdopted[],
    loads: readonly IPlannedAtomicLoad[],
  ): readonly (readonly string[])[] {
    const byScope = new Map<string, IScopeBlockLines[]>();
    const held = [
      ...source.heldScopes,
      ...adopted.flatMap(({ part }) => part.scopes),
    ];
    for (const part of held) {
      const ofScope = byScope.get(part.scope) ?? [];
      ofScope.push(...part.blocks);
      byScope.set(part.scope, ofScope);
    }
    // ADR-029: the C holds each callback typedef once. The file's own
    // declarations wrote theirs above every scope written here.
    const writtenTypedefs = new Set(source.callbackTypedefs);
    const placedHelpers = new Set<string>();
    return [...byScope].map(([scope, blocks]) => {
      const written = ScopeText.whole(
        scope,
        blocks.map((block) =>
          SourceRenderer.withFollowingHelpers(
            SourceRenderer.withNewTypedefs(block, writtenTypedefs),
            loads,
            placedHelpers,
          ),
        ),
      );
      return [...written.comments, written.code];
    });
  }

  /**
   * #2275: a wide atomic helper planned by a file whose expression is written
   * into this home's C follows the type it reads in the home's scope block,
   * even when that block or that expression came from another part.
   */
  private static withFollowingHelpers(
    block: IScopeBlockLines,
    loads: readonly IPlannedAtomicLoad[],
    placed: Set<string>,
  ): IScopeBlockLines {
    if (block.types.length === 0 || loads.length === 0) return block;
    let changed = false;
    const types = block.types.map((type) => {
      const helpers = loads
        .filter((load) => load.follows === type.cName)
        .flatMap((load) => {
          if (placed.has(load.helper)) return [];
          placed.add(load.helper);
          if (type.lines.some((line) => line.includes(load.helper))) return [];
          return atomicGenerators.generateAtomicLoadHelper(load);
        });
      if (helpers.length === 0) return type;
      changed = true;
      return { ...type, lines: [...type.lines, ...helpers] };
    });
    return changed ? { ...block, types } : block;
  }

  /**
   * The block with the callback typedefs the C does not hold yet, which are
   * then among those it holds
   */
  private static withNewTypedefs(
    block: IScopeBlockLines,
    held: Set<string>,
  ): IScopeBlockLines {
    const typedefs = block.typedefs.filter(
      (typedef) => !held.has(typedef.name),
    );
    for (const typedef of typedefs) held.add(typedef.name);
    return { ...block, typedefs };
  }

  private static withoutTrailingNewlines(text: string): string {
    let end = text.length;
    while (end > 0 && text[end - 1] === "\n") end -= 1;
    return text.slice(0, end);
  }

  /**
   * The `#include` lines a home writes for its later parts, each once, and
   * none the home's own includes already write
   */
  private static adoptedIncludes(
    source: ISourceParts,
    adopted: readonly IAdopted[],
  ): string[] {
    const written = new Set(source.includes);
    const lines: string[] = [];
    for (const { part } of adopted) {
      for (const line of part.includes) {
        if (written.has(line)) continue;
        written.add(line);
        lines.push(line);
      }
    }
    return lines;
  }

  /**
   * The file's own header comment, including what its output costs.
   *
   * Only requirements above the mode's baseline are listed, so an ordinary C99
   * file is unchanged. The point is that the requirement travels with the
   * artifact: someone handed a generated .c can see what it needs without
   * having the .cnx, the transpiler, or this repository.
   *
   * Emitted on the .c/.cpp only. The companion header does not contain the
   * constructs -- the IRQ wrappers, the static asserts and the helpers are all
   * emitted into the implementation file -- so repeating the line there would
   * claim a cost the header does not carry.
   */
  private static banner(
    source: ISourceParts,
    requirements: IRenderedFileSource["requirements"],
  ): readonly string[] {
    const lines = [
      "/**",
      GeneratedBanner.line(basename(source.sourcePath)),
      " * A safer C for embedded systems",
    ];
    const requires = ToolchainRequirementUtils.describeForBanner(
      requirements,
      source.cppMode ? "cpp" : "c",
    );
    for (const line of requires) {
      lines.push(` * ${line}`);
    }
    lines.push(" */", "");
    return lines;
  }

  /**
   * Print the system includes the plan decided on.
   *
   * Deliberately holds no condition. It used to hold five `if (needs*)` tests
   * plus a dedup that re-parsed `#include` lines already in `output` -- so the
   * emitted text was an input to the decision, and the answer depended on how
   * much of the file had been rendered. Both moved into `EmissionPlan`.
   */
  private static addAutoIncludes(output: string[], plan: IEmissionPlan): void {
    if (plan.systemIncludes.length === 0) return;
    output.push(
      ...plan.systemIncludes.map((target) => `#include ${target}`),
      "",
    );
  }

  /**
   * Print the deferred blocks and helpers the plan decided on.
   *
   * Every `if` below tests a decision the plan already made, never a question.
   * The float assert's keyword arrives WITH the requirement key it costs, so
   * the two cannot disagree -- #1143 kept them in step by computing both from
   * one ternary at this site; the plan keeps them in step by making them two
   * fields of one record, and the ternary is gone from here.
   */
  private static addGeneratedHelpers(
    output: string[],
    plan: IEmissionPlan,
    cppMode: boolean,
  ): void {
    const floatAssert = plan.floatStaticAssert;
    if (floatAssert !== null) {
      output.push(
        `${floatAssert.keyword}(sizeof(float) == 4, "Float bit indexing requires 32-bit float");`,
        `${floatAssert.keyword}(sizeof(double) == 8, "Float bit indexing requires 64-bit double");`,
        "",
      );
    }

    if (plan.irqWrappers !== null) {
      output.push(...InterruptMask.wrappers());
    }

    // ADR-049 (#1414): a masked load calls the wrappers above it. One for a
    // type this file declares follows that type's declaration instead
    for (const load of plan.atomicLoads) {
      if (load.follows !== null) continue;
      output.push(...atomicGenerators.generateAtomicLoadHelper(load));
    }

    if (plan.isrTypedef) {
      output.push(
        "/* ADR-040: ISR function pointer type */",
        "typedef void (*ISR)(void);",
        "",
      );
    }

    output.push(
      ...helperGenerators.generateOverflowHelpers(
        plan.overflowHelpers,
        plan.panicOverflowHelpers !== null,
      ),
      ...helperGenerators.generateStringCopyHelper(plan.stringCopyHelper),
      ...helperGenerators.generateSafeDivHelpers(plan.safeDivOps),
      ...helperGenerators.generateLengthHelpers(plan.lengthHelpers),
      ...helperGenerators.generateCastHelpers(plan.castHelpers, cppMode),
      ...helperGenerators.generateEnumClampHelper(plan.enumClampHelper),
      ...helperGenerators.generateEnumRunTables(plan.enumRunTables),
      ...helperGenerators.generateEnumFieldClampHelpers(
        plan.enumFieldClampHelpers,
        cppMode,
      ),
    );
  }

  /**
   * Every type a system header declares that the file's C spells
   * (`<stdint.h>`, `<stdbool.h>`, `<stddef.h>`) needs only the headers 2.2
   * planned from the C types of the files written into it (#1991)
   */
  private static assertHeadersPlanned(
    code: string,
    files: readonly ISourceParts[],
  ): void {
    const plannedHeaders = new Set(
      files.flatMap((file) => CTypeIncludes.decide(file.cTypes)),
    );
    const missing = CTypeIncludes.decide(WrittenCTypes.of(code)).filter(
      (header) => !plannedHeaders.has(header),
    );
    invariant(
      missing.length === 0,
      `2.2 planned the headers of every C type 2.3 writes (missing ${missing.join(", ")})`,
    );
  }
}

export default SourceRenderer;
