import type ICacheKind from "./preprocessor/types/ICacheKind";
import type IUnitCacheEntry from "./preprocessor/types/IUnitCacheEntry";
import type IFrameworkCalls from "./types/IFrameworkCalls";
import type TFrameworkFlow from "./types/TFrameworkFlow";

const GROUPS = new Set(["sequence", "unordered", "choice"]);
const MARKS = new Set(["break", "continue", "end", "case"]);
const LABELLED = new Set(["goto", "label"]);

type TFields = Readonly<Record<string, unknown>>;

/**
 * ADR-015: whether what the cache read back is what a file's reading gives,
 * whole, so a cache entry written wrong reads as a miss, never as calls
 */
class FrameworkCallsShape {
  /** The cache of each file's calls: `.cnx/cache/framework-calls` */
  static readonly KIND: ICacheKind<IUnitCacheEntry> = {
    name: "framework-calls",
    holds: (entry): entry is IUnitCacheEntry =>
      "calls" in entry && FrameworkCallsShape.holdsCalls(entry.calls),
  };

  static holdsCalls(value: unknown): value is IFrameworkCalls {
    if (!FrameworkCallsShape.isFields(value)) return false;
    const callers = value.callers;
    const unfollowed = value.unfollowed;
    const defined = value.defined;
    return (
      Array.isArray(unfollowed) &&
      unfollowed.every((name) => typeof name === "string") &&
      Array.isArray(defined) &&
      defined.every((name) => typeof name === "string") &&
      Array.isArray(callers) &&
      callers.every(
        (caller: unknown) =>
          FrameworkCallsShape.isFields(caller) &&
          typeof caller.file === "string" &&
          typeof caller.name === "string" &&
          FrameworkCallsShape.holdsFlow(caller.body),
      )
    );
  }

  private static holdsFlow(value: unknown): value is TFrameworkFlow {
    if (!FrameworkCallsShape.isFields(value)) return false;
    const kind = value.kind;
    if (typeof kind !== "string") return false;
    if (kind === "call") {
      return (
        typeof value.callee === "string" && typeof value.arguments === "number"
      );
    }
    if (GROUPS.has(kind)) {
      const parts = value.parts;
      return (
        Array.isArray(parts) &&
        parts.every((part) => FrameworkCallsShape.holdsFlow(part))
      );
    }
    if (kind === "loop") return FrameworkCallsShape.holdsLoop(value);
    if (kind === "switch") {
      return (
        typeof value.matchesNoCase === "boolean" &&
        FrameworkCallsShape.holdsFlow(value.body)
      );
    }
    if (LABELLED.has(kind)) return typeof value.label === "string";
    return MARKS.has(kind);
  }

  private static holdsLoop(value: TFields): boolean {
    return (
      typeof value.testFirst === "boolean" &&
      (value.test === null || FrameworkCallsShape.holdsFlow(value.test)) &&
      FrameworkCallsShape.holdsFlow(value.body) &&
      FrameworkCallsShape.holdsFlow(value.step)
    );
  }

  private static isFields(value: unknown): value is TFields {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }
}

export default FrameworkCallsShape;
