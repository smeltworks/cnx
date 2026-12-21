import type CompilationTokens from "./CompilationTokens";
import type IFrameworkCall from "./types/IFrameworkCall";
import type IFrameworkNameUse from "./types/IFrameworkNameUse";
import type IFrameworkUncreditedCall from "./types/IFrameworkUncreditedCall";

/**
 * ADR-015: names a compilation uses in one way, each with its first such
 * use in the compilation's text, whose file a help names
 */
class CompilationNameUses {
  private readonly firstAt = new Map<string, number>();

  constructor(private readonly tokens: CompilationTokens) {}

  /** The use of the name at `index` */
  add(index: number): void {
    const name = this.tokens.text(index);
    const first = this.firstAt.get(name);
    if (first === undefined || index < first) this.firstAt.set(name, index);
  }

  /** Each use `other`, of the same compilation, holds */
  addAll(other: CompilationNameUses): void {
    for (const index of other.firstAt.values()) this.add(index);
  }

  /** `call`, which credits none of the program's functions for `why` when its name is used here */
  uncredited(
    call: IFrameworkCall,
    why: IFrameworkUncreditedCall["why"],
  ): IFrameworkUncreditedCall | null {
    const first = this.firstAt.get(call.callee);
    if (first === undefined) return null;
    return {
      callee: call.callee,
      arguments: call.arguments,
      why,
      file: this.tokens.fileOf(first),
    };
  }

  /** Each name used here, by name, with the file of its first use */
  uses(): IFrameworkNameUse[] {
    return [...this.firstAt]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, index]) => ({ name, file: this.tokens.fileOf(index) }));
  }
}

export default CompilationNameUses;
