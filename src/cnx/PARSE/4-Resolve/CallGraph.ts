/**
 * ADR-030: which cnx function each call reaches, whether the call is one
 * before definition, and whether it leads back to the function it is written
 * in (MISRA C:2012 Rule 17.2). Decided once, for every file.
 *
 * 1.3 Declare records what each declaration calls, as written. This is the first
 * pass that holds every file's calls together with the binder, which says what
 * a written name is where it is written (ADR-057). A chain of calls crosses
 * files, so no later pass, which sees one file, can follow it.
 *
 * A function is defined from its declaration onward. A function of a scope is
 * called from anywhere in that scope, whichever of the scope's parts declares
 * it, so calls inside a scope can close a chain. A call cnx rejects as one
 * before definition is no link of a chain.
 */
import type ICallSite from "../../types/ICallSite";
import type IBinderContext from "../../types/IBinderContext";
import type IFileSymbols from "../../types/IFileSymbols";
import type IScopeParts from "../../types/IScopeParts";
import type IWrittenCalls from "../../types/IWrittenCalls";
import type ISourceSpan from "../../types/ISourceSpan";
import type IFunctionSymbol from "../../types/symbols/IFunctionSymbol";
import WrittenBinding from "../../utils/WrittenBinding";
import ScopeParts from "./ScopeParts";
import type IProgramCalls from "./types/IProgramCalls";

type TPosition = Pick<ISourceSpan, "line" | "column">;

/** One call as bound, before the chains it is part of are known */
interface IBoundCall {
  readonly sourceFile: string;
  readonly at: TPosition;
  /** The function the call is written in, or null outside any */
  readonly caller: IFunctionSymbol | null;
  readonly callee: IFunctionSymbol;
  /** The callee is defined below the call, in its file or in a later part */
  readonly ahead: boolean;
  /** `ICallSite.beforeDefinition`, decided once, where the call is bound */
  readonly beforeDefinition: boolean;
}

class CallGraph {
  /**
   * @param files every file's `IFileSymbols`
   * @param binder 1.4's two lookups, which say what a written name is
   * @param scopeParts each scope's parts, by the scope's path
   */
  static derive(
    files: ReadonlyArray<Pick<IFileSymbols, "sourceFile" | "writtenCalls">>,
    binder: IBinderContext["program"],
    scopeParts: ReadonlyMap<string, IScopeParts>,
  ): IProgramCalls {
    const calls = files.flatMap((file) =>
      CallGraph.boundCallsOf(file, binder, scopeParts),
    );
    const links = calls.filter((call) => !call.beforeDefinition);
    const callees = new Map<string, IFunctionSymbol[]>();
    for (const link of links) {
      if (link.caller === null) continue;
      const from = link.caller.fullyQualifiedCName;
      callees.set(from, [...(callees.get(from) ?? []), link.callee]);
    }
    const next = (cName: string): readonly IFunctionSymbol[] =>
      callees.get(cName) ?? [];
    const component = CallGraph.components([...callees.keys()], (cName) =>
      next(cName).map((callee) => callee.fullyQualifiedCName),
    );
    const sites = new Map<string, Map<string, ICallSite>>();
    const scopesCalledAhead = new Map<string, Set<string>>();
    for (const call of calls) {
      const cycle = call.beforeDefinition
        ? null
        : CallGraph.cycleOf(call, component, next);
      CallGraph.inFile(sites, call.sourceFile, () => new Map()).set(
        CallGraph.key(call.at),
        {
          callee: call.callee,
          beforeDefinition: call.beforeDefinition,
          cycle,
        },
      );
      if (CallGraph.needsDeclarationAhead(call)) {
        CallGraph.inFile(
          scopesCalledAhead,
          call.sourceFile,
          () => new Set(),
        ).add(call.callee.scopePath);
      }
    }
    return { sites, scopesCalledAhead };
  }

  /** How a call is found again: by where it is written */
  static key(at: TPosition): string {
    return `${at.line}:${at.column}`;
  }

  /**
   * Whether the C needs the callee declared above the call: cnx accepts the
   * call though the file's C writes the callee below it, and a private
   * function has no header to declare it
   */
  private static needsDeclarationAhead(call: IBoundCall): boolean {
    return (
      call.ahead &&
      !call.beforeDefinition &&
      call.callee.sourceFile === call.sourceFile &&
      call.callee.visibility === "private"
    );
  }

  private static boundCallsOf(
    file: Pick<IFileSymbols, "sourceFile" | "writtenCalls">,
    binder: IBinderContext["program"],
    scopeParts: ReadonlyMap<string, IScopeParts>,
  ): IBoundCall[] {
    const context = { sourceFile: file.sourceFile, program: binder };
    const bound: IBoundCall[] = [];
    for (const written of file.writtenCalls) {
      const caller = CallGraph.callerOf(written, file.sourceFile, binder);
      for (const name of written.callees) {
        const callee = WrittenBinding.functionNamed(name, context);
        if (callee === null) continue;
        const ahead = CallGraph.isAhead(
          callee,
          file.sourceFile,
          name.at,
          scopeParts,
        );
        // A function of a scope is called from anywhere in that scope: from
        // its functions, and from a declaration of the scope itself
        const inOwnScope =
          callee.scopePath !== "" && callee.scopePath === written.scopePath;
        bound.push({
          sourceFile: file.sourceFile,
          at: name.at,
          caller,
          callee,
          ahead,
          beforeDefinition: ahead && !inOwnScope,
        });
      }
    }
    return bound;
  }

  /**
   * The function whose signature or body writes the calls. Null for any other
   * declaration: no function writes its calls, so they are links of no chain.
   */
  private static callerOf(
    written: IWrittenCalls,
    sourceFile: string,
    binder: IBinderContext["program"],
  ): IFunctionSymbol | null {
    if (written.inFunction === null) return null;
    const caller = binder.memberOf(
      sourceFile,
      written.scopePath,
      written.inFunction,
    );
    return caller?.kind === "function" ? caller : null;
  }

  /**
   * Whether `callee` is defined below a call at `at` in `sourceFile`: further
   * down that file, or in a later part of its scope. A function another file
   * declares is otherwise one the file includes, which is defined above it.
   */
  private static isAhead(
    callee: IFunctionSymbol,
    sourceFile: string,
    at: TPosition,
    scopeParts: ReadonlyMap<string, IScopeParts>,
  ): boolean {
    if (callee.sourceFile !== sourceFile) {
      return ScopeParts.isLaterPart(
        scopeParts,
        callee.scopePath,
        sourceFile,
        callee.sourceFile,
      );
    }
    return (
      at.line < callee.span.line ||
      (at.line === callee.span.line && at.column < callee.span.column)
    );
  }

  /**
   * The functions `call` leads back through to its caller, that one last, or
   * null where no chain of calls returns to it
   */
  private static cycleOf(
    call: IBoundCall,
    component: ReadonlyMap<string, number>,
    next: (cName: string) => readonly IFunctionSymbol[],
  ): IFunctionSymbol[] | null {
    const caller = call.caller;
    if (caller === null) return null;
    const from = caller.fullyQualifiedCName;
    const to = call.callee.fullyQualifiedCName;
    if (from === to) return [caller];
    const within = component.get(from);
    if (within === undefined || component.get(to) !== within) return null;
    // Breadth first, so the chain named is a shortest one
    const reachedFrom = new Map<string, IFunctionSymbol | null>([[to, null]]);
    const queue: IFunctionSymbol[] = [call.callee];
    for (const at of queue) {
      if (at.fullyQualifiedCName === from) break;
      for (const callee of next(at.fullyQualifiedCName)) {
        const cName = callee.fullyQualifiedCName;
        if (component.get(cName) !== within || reachedFrom.has(cName)) continue;
        reachedFrom.set(cName, at);
        queue.push(callee);
      }
    }
    const chain: IFunctionSymbol[] = [];
    let step: IFunctionSymbol | null = caller;
    while (step !== null) {
      chain.unshift(step);
      step = reachedFrom.get(step.fullyQualifiedCName) ?? null;
    }
    return chain;
  }

  /**
   * The strongly connected components of the calls, found in one walk and
   * without recursion: two functions share a number exactly when each reaches
   * the other.
   */
  private static components(
    nodes: readonly string[],
    next: (node: string) => readonly string[],
  ): ReadonlyMap<string, number> {
    const order = new Map<string, number>();
    const lowest = new Map<string, number>();
    const open: string[] = [];
    const isOpen = new Set<string>();
    const component = new Map<string, number>();
    const enter = (node: string): { node: string; at: number } => {
      order.set(node, order.size);
      lowest.set(node, order.size - 1);
      open.push(node);
      isOpen.add(node);
      return { node, at: 0 };
    };
    const lower = (node: string, to: number): void => {
      lowest.set(node, Math.min(lowest.get(node) ?? to, to));
    };
    const close = (node: string): void => {
      if (lowest.get(node) !== order.get(node)) return;
      const number = component.size;
      let member: string | undefined;
      do {
        member = open.pop();
        if (member === undefined) break;
        isOpen.delete(member);
        component.set(member, number);
      } while (member !== node);
    };
    for (const root of nodes) {
      if (order.has(root)) continue;
      const walk = [enter(root)];
      while (walk.length > 0) {
        const frame = walk[walk.length - 1];
        const to = next(frame.node)[frame.at];
        frame.at += 1;
        if (to === undefined) {
          close(frame.node);
          walk.pop();
          const parent = walk[walk.length - 1];
          if (parent !== undefined) {
            lower(parent.node, lowest.get(frame.node) ?? 0);
          }
        } else if (!order.has(to)) {
          walk.push(enter(to));
        } else if (isOpen.has(to)) {
          lower(frame.node, order.get(to) ?? 0);
        }
      }
    }
    return component;
  }

  private static inFile<T>(
    byFile: Map<string, T>,
    sourceFile: string,
    empty: () => T,
  ): T {
    let held = byFile.get(sourceFile);
    if (held === undefined) {
      held = empty();
      byFile.set(sourceFile, held);
    }
    return held;
  }
}

export default CallGraph;
