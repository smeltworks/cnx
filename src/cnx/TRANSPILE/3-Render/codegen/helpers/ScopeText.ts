import type IScopeBlockLines from "../types/IScopeBlockLines";
import type IScopeTypeLines from "../types/IScopeTypeLines";
import DependencyOrder from "../../../../utils/DependencyOrder";

/** The lines of a block that are its functions, each a run of the scope's C */
type TCategory = "privateFunctions" | "publicFunctions";

/**
 * ADR-016 (#2275): the C of one scope, written once from every block that
 * declares a part of it: its types, the declarations of its private
 * functions, its variables, then its functions, private before public.
 *
 * A declaration of a scope names any type of it, a function any declaration
 * of it, a variable may hold the address of any function of it, and C
 * declares before use. So the order is the scope's, whatever order its
 * blocks and its files declare things in.
 */
class ScopeText {
  /**
   * What stands above a scope written from more than one block. That is not
   * the obvious translation of any one of them, so it says why.
   */
  static readonly MERGED_NOTE =
    "/* ADR-016: every block of the scope is written here as one: its types, its variables, then its functions, private before public (a function names any declaration of its scope, and C declares before use). */";

  /**
   * What stands above the declarations of a scope's private functions. They
   * are not the obvious translation of the scope, so the note says why they
   * are there.
   */
  static readonly PRIVATE_PROTOTYPES_NOTE =
    "/* ADR-016: the private functions of the scope, declared ahead of their definitions (a variable of the scope may hold a function's address, and any function of the scope may call them). */";

  /**
   * The kinds of type a scope defines, in the order a generated header emits
   * their sections (#1300). The `.c` follows it: a struct that names an enum
   * declared below it still comes second, and the two files disagreeing on
   * that was an exit-0 miscompile.
   */
  private static readonly TYPE_KINDS: ReadonlyArray<IScopeTypeLines["kind"]> = [
    "enum",
    "bitmap",
    "struct",
  ];

  /** In the order a scope's C holds them, under its types */
  private static readonly CATEGORIES: readonly TCategory[] = [
    "privateFunctions",
    "publicFunctions",
  ];

  /** The line above everything a file's C writes for a scope */
  static banner(scopeName: string): string {
    return `/* Scope: ${scopeName} */`;
  }

  /**
   * The scope's C from its blocks, in the order their files declare them,
   * the home's first.
   *
   * @returns the comments that stand above the scope, and its C
   */
  static whole(
    scopeName: string,
    blocks: readonly IScopeBlockLines[],
  ): { readonly comments: readonly string[]; readonly code: string } {
    // The first block's comments stand above the scope, as do those of a
    // block that declares nothing; any other block's stand above its first
    // line
    const placed = blocks.map((block, index) =>
      index === 0 ? block : ScopeText.withCommentsInPlace(block),
    );
    const linesOf = (category: TCategory | "prototypes"): string[] =>
      placed.flatMap((block) => block[category]);
    const types = ScopeText.typesOf(placed);
    const typedefs = placed.flatMap((block) =>
      block.typedefs.map((typedef) => typedef.text),
    );
    const prototypes = linesOf("prototypes");
    const variables = ScopeText.variablesOf(placed);
    const merged = blocks.length > 1;
    // A blank line above each run under the types, unless the banner is
    // above it
    const typedefLines =
      typedefs.length === 0
        ? []
        : [...(types.length > 0 || merged ? [""] : []), ...typedefs];
    const declared =
      prototypes.length === 0
        ? []
        : [
            ...(types.length > 0 || merged || typedefs.length > 0 ? [""] : []),
            ScopeText.PRIVATE_PROTOTYPES_NOTE,
            ...prototypes,
          ];
    // One blank line under them, unless the next line is one already
    const above = typedefLines.length > 0 || declared.length > 0;
    const gap = above && (variables[0] ?? "") !== "" ? [""] : [];
    const code = [
      ScopeText.banner(scopeName),
      ...(merged ? [ScopeText.MERGED_NOTE] : []),
      ...types,
      // ADR-029: a callback typedef names the types of its parameters, and
      // the functions below name it
      ...typedefLines,
      ...declared,
      ...gap,
      ...variables,
      ...linesOf("privateFunctions"),
      ...linesOf("publicFunctions"),
      "",
    ].join("\n");
    return { comments: placed.flatMap((block) => block.comments), code };
  }

  /**
   * The scope's types under one blank line: by kind, the structs each after
   * every struct it holds (ADR-030), and otherwise in the order the blocks
   * declare them
   */
  private static typesOf(blocks: readonly IScopeBlockLines[]): string[] {
    const types = blocks
      .flatMap((block) => block.types)
      .sort(
        (a, b) =>
          ScopeText.TYPE_KINDS.indexOf(a.kind) -
            ScopeText.TYPE_KINDS.indexOf(b.kind) || a.rank - b.rank,
      )
      .flatMap((type) => type.lines);
    return types.length === 0 ? [] : ["", ...types];
  }

  /**
   * The scope's variables and registers: the variables each after every
   * variable it is declared from (ADR-030), each standing where a variable
   * stood, so a register keeps its place
   */
  private static variablesOf(blocks: readonly IScopeBlockLines[]): string[] {
    return DependencyOrder.inRankedPlaces(
      blocks.flatMap((block) => block.variables),
      (storage) => storage.rank,
    ).flatMap((storage) => storage.lines);
  }

  /**
   * The block with its comments above its first line, where it has one: a
   * line of a function opens with the blank line that stands above it, and
   * the comments go under that
   */
  private static withCommentsInPlace(
    block: IScopeBlockLines,
  ): IScopeBlockLines {
    if (block.comments.length === 0) return block;
    if (block.types.length > 0) {
      const first = block.types[0];
      const commented = {
        ...first,
        lines: [...block.comments, ...first.lines],
      };
      return {
        ...block,
        comments: [],
        types: [commented, ...block.types.slice(1)],
      };
    }
    if (block.variables.length > 0) {
      const first = block.variables[0];
      const commented = {
        ...first,
        lines: ScopeText.under(block.comments, first.lines),
      };
      return {
        ...block,
        comments: [],
        variables: [commented, ...block.variables.slice(1)],
      };
    }
    const first = ScopeText.CATEGORIES.find(
      (category) => block[category].length > 0,
    );
    if (first === undefined) return block;
    return {
      ...block,
      comments: [],
      [first]: ScopeText.under(block.comments, block[first]),
    };
  }

  /** `lines` with `comments` above its first line that is not blank */
  private static under(
    comments: readonly string[],
    lines: readonly string[],
  ): string[] {
    return lines[0] === ""
      ? ["", ...comments, ...lines.slice(1)]
      : [...comments, ...lines];
  }
}

export default ScopeText;
