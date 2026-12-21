import type IFrameworkCall from "./types/IFrameworkCall";
import type IFrameworkGroup from "./types/IFrameworkGroup";
import type IFrameworkUncreditedCall from "./types/IFrameworkUncreditedCall";
import type TFrameworkFlow from "./types/TFrameworkFlow";

/** ADR-015: building and reading the ways through a C or C++ function */
class FrameworkFlows {
  /** What runs nothing */
  static readonly NOTHING: IFrameworkGroup = { kind: "sequence", parts: [] };

  static isNothing(flow: TFrameworkFlow): boolean {
    return flow.kind === "sequence" && flow.parts.length === 0;
  }

  /** `parts` in order */
  static sequence(parts: readonly TFrameworkFlow[]): TFrameworkFlow {
    const kept = parts.flatMap((part) =>
      part.kind === "sequence" ? part.parts : [part],
    );
    return kept.length === 1 ? kept[0] : { kind: "sequence", parts: kept };
  }

  /** Each of `parts`, in an order the language leaves open */
  static unordered(parts: readonly TFrameworkFlow[]): TFrameworkFlow {
    const kept = parts.filter((part) => !FrameworkFlows.isNothing(part));
    if (kept.length === 0) return FrameworkFlows.NOTHING;
    return kept.length === 1 ? kept[0] : { kind: "unordered", parts: kept };
  }

  /** One of `parts` */
  static choice(parts: readonly TFrameworkFlow[]): TFrameworkFlow {
    if (parts.every((part) => FrameworkFlows.isNothing(part))) {
      return FrameworkFlows.NOTHING;
    }
    return { kind: "choice", parts };
  }

  /** `parts` as a group of `kind` */
  static group(
    kind: IFrameworkGroup["kind"],
    parts: readonly TFrameworkFlow[],
  ): TFrameworkFlow {
    if (kind === "sequence") return FrameworkFlows.sequence(parts);
    return kind === "unordered"
      ? FrameworkFlows.unordered(parts)
      : FrameworkFlows.choice(parts);
  }

  /** `flow`, or nothing */
  static maybe(flow: TFrameworkFlow): TFrameworkFlow {
    return FrameworkFlows.choice([flow, FrameworkFlows.NOTHING]);
  }

  /** Each call `flow` makes, in the order it is written */
  static calls(flow: TFrameworkFlow): IFrameworkCall[] {
    if (flow.kind === "call") return [flow];
    return FrameworkFlows.children(flow).flatMap((child) =>
      FrameworkFlows.calls(child),
    );
  }

  /**
   * `flow` without each call `uncredited` says calls none of the program's
   * functions, and what it says of each
   */
  static split(
    flow: TFrameworkFlow,
    uncredited: (call: IFrameworkCall) => IFrameworkUncreditedCall | null,
  ): {
    readonly credited: TFrameworkFlow;
    readonly uncredited: readonly IFrameworkUncreditedCall[];
  } {
    const taken: IFrameworkUncreditedCall[] = [];
    const credited = FrameworkFlows.keeping(flow, (call) => {
      const why = uncredited(call);
      if (why !== null) taken.push(why);
      return why === null;
    });
    return { credited, uncredited: taken };
  }

  /** `flow` with only the calls `keeps` accepts */
  private static keeping(
    flow: TFrameworkFlow,
    keeps: (call: IFrameworkCall) => boolean,
  ): TFrameworkFlow {
    switch (flow.kind) {
      case "call":
        return keeps(flow) ? flow : FrameworkFlows.NOTHING;
      case "sequence":
      case "unordered":
      case "choice":
        return FrameworkFlows.group(
          flow.kind,
          flow.parts.map((part) => FrameworkFlows.keeping(part, keeps)),
        );
      case "loop":
        return {
          ...flow,
          test:
            flow.test === null
              ? null
              : FrameworkFlows.keeping(flow.test, keeps),
          body: FrameworkFlows.keeping(flow.body, keeps),
          step: FrameworkFlows.keeping(flow.step, keeps),
        };
      case "switch":
        return { ...flow, body: FrameworkFlows.keeping(flow.body, keeps) };
      default:
        return flow;
    }
  }

  private static children(flow: TFrameworkFlow): readonly TFrameworkFlow[] {
    switch (flow.kind) {
      case "sequence":
      case "unordered":
      case "choice":
        return flow.parts;
      case "loop":
        return flow.test === null
          ? [flow.body, flow.step]
          : [flow.test, flow.body, flow.step];
      case "switch":
        return [flow.body];
      default:
        return [];
    }
  }
}

export default FrameworkFlows;
