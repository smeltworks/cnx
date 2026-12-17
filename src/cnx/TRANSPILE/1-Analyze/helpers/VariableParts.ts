import ConstantFold from "../../../utils/ConstantFold";
import ConstExprLowering from "../../../utils/ConstExprLowering";
import SubscriptWidth from "../../../utils/SubscriptWidth";
import LengthProperty from "../../../utils/LengthProperty";
import type IConstantEnvironment from "../../../utils/types/IConstantEnvironment";
import type IHeaderTypeReading from "../../../types/IHeaderTypeReading";
import type TType from "../../../types/TType";
import type TExpression from "../../../types/syntax/TExpression";
import type TPostfixOpSyntax from "../../../types/syntax/TPostfixOpSyntax";
import type IAnalysisContext from "../types/IAnalysisContext";
import HeaderReading from "../../../utils/HeaderReading";
import CppConstructorHelper from "../../../utils/CppConstructorHelper";
import HeaderFieldDefinition from "../../../utils/HeaderFieldDefinition";
import BitFieldRange from "../../../utils/BitFieldRange";
import UndefinableStruct from "../../../utils/UndefinableStruct";
import AnonymousStructName from "../../../utils/AnonymousStructName";
import type IVariablePartList from "../types/IVariablePartList";
import type TPartLeaf from "../types/TPartLeaf";
import type ICollectedParts from "../types/ICollectedParts";
import type IUnnamedStructHolder from "../../../utils/types/IUnnamedStructHolder";
import TYPE_WIDTH from "../../../types/TYPE_WIDTH";
import type IUnitPart from "../types/IUnitPart";
import type ISubscriptReach from "../types/ISubscriptReach";
import TypeCheckUtils from "../../../utils/TypeCheckUtils";

/** The parts a chain through a variable reaches */
interface IPartReach {
  /** The path of each place it may reach; `[*]` stands for any element */
  readonly paths: readonly string[];
  /** Whether it reaches each of them whole: no run-time index, no bit range */
  readonly certain: boolean;
  /** The dimension each subscript of an array indexes */
  readonly dimensions: ReadonlyMap<TPostfixOpSyntax, number | string>;
  /**
   * The path of each struct the chain names a field of first, which a read
   * of any of its fields reads whole (ADR-015); null where it names none
   */
  readonly structs: readonly string[] | null;
  /**
   * The path of each integer, string or bitmap field whose bits or
   * characters the chain subscripts, which a write of a bounded one reads
   * whole; null where it subscripts none
   */
  readonly unitHolders: readonly string[] | null;
  /** The subscript of those bits or characters, null where there is none */
  readonly unitOp: TPostfixOpSyntax | null;
}

/** An array's dimensions not yet subscripted, with the type of its elements */
interface IArrayLevel {
  readonly dimensions: readonly (number | string)[];
  readonly elementType: TType;
}

/** A chain's walk so far through the parts of a variable */
interface IReachState {
  paths: string[];
  certain: boolean;
  structs: string[] | null;
  /** The type the chain has reached, null where cnx cannot type it */
  current: TType | null;
  level: IArrayLevel | null;
  /** Inside one member of a value that is one part */
  inOnePart: boolean;
  /** The bits of the bitmap field the chain has reached, null at any other place */
  fieldBits: number | null;
}

const ANY_ELEMENT = "[*]";

/**
 * Paths arranged to match parts by lookup. A path that names no `[*]`
 * element covers exactly the parts it leads, so a `u8[65536]` slice, one
 * path per element, is matched against each part once, not once per path
 */
interface IPathIndex {
  /** The paths that name no `[*]` element */
  readonly named: ReadonlySet<string>;
  /** Every leading run of segments of a named path, `""` and the path included */
  readonly leads: ReadonlySet<string>;
  /** The paths with a `[*]` element, compared one by one */
  readonly unnamed: readonly string[];
}

/**
 * ADR-015: the parts of a variable that define-before-use tracks, and the
 * parts a chain through it reaches -- one encoding for both, so a part a
 * write reaches is a part a read finds.
 *
 * A part is a path: `""` for a whole variable, a field's name, and `[k]`
 * for an array's element `k`, joined by `.`, so `pts[2].x` is `[2].x`. An
 * array is defined element by element: a write defines only the elements
 * the compiler can show it writes, a constant index or a whole array, and
 * a read at a run-time index reads every element. An array whose dimension
 * is not a number, a C macro passed through, starts with one element part,
 * `[*]`, for the elements no write has named: a write at a constant index
 * splits its element off (`splits`), and a read of that element reads the
 * part split off, not `[*]` (`reached`). A header's type is walked through
 * the reading 1.4 recorded on it (#2531), its array fields and an array
 * typedef's dimensions included.
 *
 * A bit of an integer or of a bitmap's field, and a character of a string,
 * is a part as an element is, `[k]`: a part a constant bit or character
 * write names is split off the place that holds it (`unitSplits`), which
 * stays a part with no state of its own, and a write of every bit or
 * character names the place itself.
 */
class VariableParts {
  /** The parts of a variable of `type`, each element's as `leaf` says */
  static of(
    type: TType,
    leaf: TPartLeaf,
    context: IAnalysisContext,
  ): IVariablePartList {
    const out: ICollectedParts = {
      parts: [],
      bounded: new Set(),
      undefinable: new Map(),
    };
    VariableParts.collect(type, "", leaf, context, new Set(), out);
    return out;
  }

  /**
   * The parts `ops`, a chain through a variable of `type`, reaches. A chain
   * stops at a call, and at a bit, a bit range or a character of a string,
   * which is within the part before it. Each subscript in `everyElement`
   * reaches every element of its dimension, as a loop that writes them all
   * does.
   */
  static reach(
    type: TType,
    ops: readonly TPostfixOpSyntax[],
    context: IAnalysisContext,
    env: IConstantEnvironment,
    everyElement: ReadonlySet<TPostfixOpSyntax> = new Set(),
  ): IPartReach {
    const state: IReachState = {
      paths: [""],
      certain: true,
      structs: null,
      current: type,
      level: null,
      inOnePart: false,
      fieldBits: null,
    };
    let unitHolders: string[] | null = null;
    let unitOp: TPostfixOpSyntax | null = null;
    const dimensions = new Map<TPostfixOpSyntax, number | string>();
    for (const op of ops) {
      if (op.kind === "call" || op.kind === "missing") break;
      if (state.inOnePart) {
        // Within one member of a value that is one part: a write there
        // writes some of it, and a read reads all of it
        state.certain = false;
        break;
      }
      if (op.kind === "member") {
        VariableParts.reachMember(state, op.name, context);
        continue;
      }
      const how = { every: everyElement.has(op), context, env };
      if (VariableParts.reachSubscript(state, op, dimensions, how)) continue;
      unitHolders = VariableParts.reachUnit(state, op, dimensions, how);
      if (unitHolders !== null) unitOp = op;
      break;
    }
    return {
      paths: state.paths,
      certain: state.certain,
      dimensions,
      structs: state.structs,
      unitHolders,
      unitOp,
    };
  }

  /**
   * One member of the chain: a union's member writes all of it; a member of
   * a struct whose fields cnx cannot see -- an anonymous one a header nests
   * -- is within the one part it is, which cnx cannot tell is undefined
   */
  private static reachMember(
    state: IReachState,
    name: string,
    context: IAnalysisContext,
  ): void {
    if (VariableParts.isOnePart(state.current, context)) {
      state.inOnePart = true;
      return;
    }
    if (
      state.structs === null &&
      VariableParts.isStruct(state.current, context)
    ) {
      state.structs = state.paths;
    }
    state.paths = state.paths.map((path) => VariableParts.join(path, name));
    state.fieldBits = VariableParts.bitmapFieldBits(
      state.current,
      name,
      context,
    );
    state.current = VariableParts.fieldType(state.current, name, context);
    state.level = null;
  }

  /**
   * A subscript of an array's elements: the walk moved past it, every element
   * of its dimension where `how.every` says so. False where there is no
   * array to index, a bit or a character being within the part before it.
   */
  private static reachSubscript(
    state: IReachState,
    op: Extract<TPostfixOpSyntax, { kind: "subscript" }>,
    dimensions: Map<TPostfixOpSyntax, number | string>,
    how: ISubscriptReach,
  ): boolean {
    const segments = VariableParts.reachElement(state, op, dimensions);
    if (segments === undefined) return false;
    const named = how.every
      ? VariableParts.everySegment(segments.dimension)
      : VariableParts.segmentsOf(op, segments.dimension, how.context, how.env);
    if (named === null) state.certain = false;
    state.paths = state.paths.flatMap((path) =>
      (named ?? [ANY_ELEMENT]).map((segment) =>
        VariableParts.join(path, segment),
      ),
    );
    return true;
  }

  /**
   * A subscript of a bit, a bit range or a string's character: the place
   * before it holds them, as an array its elements. A constant one reaches
   * those bits or characters, every one of them the place itself; a run-time
   * one reaches the place, and is not certain to write any. The places that
   * hold them, or null where the place has none cnx counts.
   */
  private static reachUnit(
    state: IReachState,
    op: Extract<TPostfixOpSyntax, { kind: "subscript" }>,
    dimensions: Map<TPostfixOpSyntax, number | string>,
    how: ISubscriptReach,
  ): string[] | null {
    const count =
      state.fieldBits ?? VariableParts.unitsOf(state.current, how.context);
    if (count === null) {
      state.certain = false;
      return null;
    }
    dimensions.set(op, count);
    const holders = state.paths;
    // The loop that writes every one writes one at each value of its counter
    if (how.every) {
      if (SubscriptWidth.of(op.length, how.context) !== 1) {
        state.certain = false;
      }
      return holders;
    }
    const named = VariableParts.segmentsOf(op, count, how.context, how.env);
    if (named === null) {
      state.certain = false;
      return holders;
    }
    if (new Set(named).size < count) {
      state.paths = holders.flatMap((path) =>
        named.map((segment) => VariableParts.join(path, segment)),
      );
    }
    return holders;
  }

  /**
   * How many bits or characters a place of `type` holds as parts: an
   * integer's bits, a header's integer's included, and a string's
   * characters up to its capacity; null for any other place
   */
  private static unitsOf(
    type: TType | null,
    context: IAnalysisContext,
  ): number | null {
    if (type === null) return null;
    if (type.kind === "primitive") {
      return TypeCheckUtils.isInteger(type.primitive)
        ? TYPE_WIDTH[type.primitive]
        : null;
    }
    if (type.kind === "string") return type.capacity;
    return VariableParts.headerIntegerBits(type, context);
  }

  /** A header's integer's bits, null for any other header type */
  private static headerIntegerBits(
    type: TType,
    context: IAnalysisContext,
  ): number | null {
    const shape = VariableParts.headerShape(type);
    if (shape.kind !== "external" && shape.kind !== "struct") return null;
    const reading = shape.header;
    if (reading === undefined || reading.dimensions.length > 0) return null;
    if (reading.volatile || VariableParts.isStruct(shape, context)) {
      return null;
    }
    const category = reading.element?.category;
    return category === "signed" || category === "unsigned"
      ? reading.bits
      : null;
  }

  /**
   * The bits of field `name` of a bitmap `type`, null for any other place.
   * A bitmap is asked of its symbol: a variable's type may name it as a
   * struct, as `fieldParts` reads it.
   */
  private static bitmapFieldBits(
    type: TType | null,
    name: string,
    context: IAnalysisContext,
  ): number | null {
    if (type?.kind !== "bitmap" && type?.kind !== "struct") return null;
    const symbol = context.program.symbolByCName(type.name);
    if (symbol?.kind !== "bitmap") return null;
    return symbol.fields.get(name)?.width ?? null;
  }

  /**
   * How many bits or characters the place at `path` in a variable of `type`
   * holds as parts (`unitsOf`), null where it holds none
   */
  static unitCount(
    type: TType,
    path: string,
    context: IAnalysisContext,
  ): number | null {
    return VariableParts.holdingType(type, path, context)?.count ?? null;
  }

  /**
   * `part` as a bit or a character of the place that holds it, in a
   * variable of `type`; null for any other part
   */
  static unitAt(
    type: TType,
    part: string,
    context: IAnalysisContext,
  ): IUnitPart | null {
    const cut = part.lastIndexOf(".");
    const segment = part.slice(cut + 1);
    if (!VariableParts.isElement(segment)) return null;
    const holder = cut === -1 ? "" : part.slice(0, cut);
    const held = VariableParts.holdingType(type, holder, context);
    if (held === null) return null;
    return { holder, index: Number(segment.slice(1, -1)), noun: held.noun };
  }

  /** How many bits or characters the place at `path` holds, and which */
  private static holdingType(
    type: TType,
    path: string,
    context: IAnalysisContext,
  ): { readonly count: number; readonly noun: IUnitPart["noun"] } | null {
    const state: IReachState = {
      paths: [""],
      certain: true,
      structs: null,
      current: type,
      level: null,
      inOnePart: false,
      fieldBits: null,
    };
    for (const segment of path === "" ? [] : path.split(".")) {
      if (!segment.startsWith("[")) {
        state.fieldBits = VariableParts.bitmapFieldBits(
          state.current,
          segment,
          context,
        );
        state.current = VariableParts.fieldType(
          state.current,
          segment,
          context,
        );
        state.level = null;
        continue;
      }
      state.level ??= VariableParts.arrayLevel(state.current);
      const level = state.level;
      if (level === null) return null;
      const rest = level.dimensions.slice(1);
      state.current = rest.length === 0 ? level.elementType : null;
      state.level =
        rest.length === 0
          ? null
          : { dimensions: rest, elementType: level.elementType };
    }
    if (state.level !== null) return null;
    const count =
      state.fieldBits ?? VariableParts.unitsOf(state.current, context);
    if (count === null) return null;
    return {
      count,
      noun: state.current?.kind === "string" ? "character" : "bit",
    };
  }

  /**
   * One subscript of the chain: the dimension it indexes, with the walk
   * moved past it. Undefined for a bit or a bit range of an integer, or a
   * string's character, which is within the part before it.
   */
  private static reachElement(
    state: IReachState,
    op: TPostfixOpSyntax,
    dimensions: Map<TPostfixOpSyntax, number | string>,
  ): { readonly dimension: number | string } | undefined {
    state.level ??= VariableParts.arrayLevel(state.current);
    const level = state.level;
    if (level === null) return undefined;
    const dimension = level.dimensions[0];
    dimensions.set(op, dimension);
    const rest = level.dimensions.slice(1);
    if (rest.length === 0) {
      state.current = level.elementType;
      state.level = null;
    } else {
      state.level = { dimensions: rest, elementType: level.elementType };
    }
    return { dimension };
  }

  /**
   * Whether `type` is a struct whose fields are parts of it: a cnx struct,
   * or a header struct its fields define (`HeaderReading.isDefinedByFields`)
   */
  private static isStruct(
    type: TType | null,
    context: IAnalysisContext,
  ): boolean {
    if (type?.kind !== "struct" && type?.kind !== "external") return false;
    if (VariableParts.isCppClass(type.name, context)) return false;
    const symbol = context.program.symbolByCName(type.name);
    if (symbol?.kind === "struct") return true;
    if (symbol !== undefined) return false;
    return HeaderReading.isDefinedByFields(
      type.header,
      type.name,
      context.symbolTable,
    );
  }

  /**
   * Whether a member of `type` is within one part of it: a header struct its
   * fields do not define, such as a union, one part however many members it
   * has, or one whose fields cnx cannot see
   */
  private static isOnePart(
    type: TType | null,
    context: IAnalysisContext,
  ): boolean {
    if (type?.kind !== "struct" && type?.kind !== "external") return false;
    return (
      !VariableParts.isStruct(type, context) &&
      !VariableParts.isCppClass(type.name, context) &&
      context.program.symbolByCName(type.name) === undefined
    );
  }

  /**
   * The parts of `parts` under `unit` that `isUndefined` holds, each subtree
   * every part of which it holds named once by its own path: `inner`, not
   * `inner.x` and `inner.y`. The unit itself is never collapsed, so a
   * struct nothing has written lists each of its fields.
   */
  static summarize(
    unit: string,
    parts: readonly string[],
    isUndefined: (part: string) => boolean,
  ): string[] {
    const under = (
      prefix: string,
      members: readonly string[],
      top: boolean,
    ): string[] => {
      if (!top && members.every(isUndefined)) return [prefix];
      const children = new Map<string, string[]>();
      for (const part of members) {
        const rest = VariableParts.relativeTo(prefix, part);
        if (rest === null) continue;
        if (rest === "") {
          if (isUndefined(part)) children.set(part, []);
          continue;
        }
        const child = VariableParts.join(prefix, rest.split(".")[0]);
        children.set(child, [...(children.get(child) ?? []), part]);
      }
      return [...children].flatMap(([child, held]) =>
        held.length === 0 ? [child] : under(child, held, false),
      );
    };
    return under(unit, parts, true);
  }

  /** The longest leading run of segments every path of `paths` shares */
  static commonPath(paths: readonly string[]): string {
    if (paths.length === 0) return "";
    const split = paths.map((path) => (path === "" ? [] : path.split(".")));
    const shared: string[] = [];
    for (let i = 0; i < split[0].length; i++) {
      const segment = split[0][i];
      if (!split.every((segments) => segments[i] === segment)) break;
      shared.push(segment);
    }
    return shared.join(".");
  }

  /**
   * Whether a write of `path` reaches all of `part`: `part` is at or under
   * it, an every-element `[*]` of `path` holding each element of `part`
   */
  static covers(path: string, part: string): boolean {
    if (path === "") return true;
    const outer = path.split(".");
    const inner = part.split(".");
    if (inner.length < outer.length) return false;
    return outer.every(
      (segment, index) =>
        segment === inner[index] ||
        (segment === ANY_ELEMENT && inner[index].startsWith("[")),
    );
  }

  /**
   * The parts of `parts` a read of `paths` reaches: each that overlaps one,
   * except a `[*]` part where a part split from it names the element read
   */
  static reached(parts: readonly string[], paths: readonly string[]): string[] {
    const index = VariableParts.indexOf(paths);
    const has = new Set(parts);
    return parts.filter((part) => {
      if (part.includes(ANY_ELEMENT)) {
        return paths.some(
          (path) =>
            VariableParts.overlaps(path, part) &&
            !VariableParts.hasSplit(has, part, path),
        );
      }
      return (
        index.leads.has(part) ||
        VariableParts.leadsOf(part).some((lead) => index.named.has(lead)) ||
        index.unnamed.some((path) => VariableParts.overlaps(path, part))
      );
    });
  }

  /** The parts of `parts` a write of one of `paths` reaches all of */
  static covered(parts: readonly string[], paths: readonly string[]): string[] {
    const index = VariableParts.indexOf(paths);
    return parts.filter(
      (part) =>
        VariableParts.leadsOf(part).some((lead) => index.named.has(lead)) ||
        index.unnamed.some((path) => VariableParts.covers(path, part)),
    );
  }

  /** Each part of `parts` a path of `paths` may hold, with the part relative to it */
  static relatives(
    parts: readonly string[],
    paths: readonly string[],
  ): [string, string][] {
    const index = VariableParts.indexOf(paths);
    return parts.flatMap((part) => {
      const holding = part.includes(ANY_ELEMENT)
        ? paths
        : [
            ...VariableParts.leadsOf(part).filter((lead) =>
              index.named.has(lead),
            ),
            ...index.unnamed,
          ];
      return holding.flatMap((path): [string, string][] => {
        const relative = VariableParts.relativeTo(path, part);
        return relative === null ? [] : [[part, relative]];
      });
    });
  }

  /**
   * The parts a write of `path` splits off the `[*]` parts of `parts`, each
   * with the part it starts as: the most specific one it is split from
   */
  static splits(
    parts: readonly string[],
    paths: readonly string[],
  ): [string, string][] {
    const has = new Set(parts);
    const unnamed = parts.filter((part) => part.includes(ANY_ELEMENT));
    const made: [string, string][] = [];
    for (const path of paths) {
      for (const [split, from] of VariableParts.splitsBy(path, unnamed, has)) {
        has.add(split);
        made.push([split, from]);
        if (split.includes(ANY_ELEMENT)) unnamed.push(split);
      }
    }
    return made;
  }

  /**
   * The bits or characters a write of `paths` splits off the places of
   * `parts` that hold them, each with that place: all of them at once, so
   * two states that split a place hold the same parts. `countOf` says how
   * many a place holds, null where it holds none; a place with parts under
   * it already is split.
   */
  static unitSplits(
    parts: readonly string[],
    paths: readonly string[],
    countOf: (holder: string) => number | null,
  ): [string, string][] {
    const has = new Set(parts);
    const split = new Set(
      parts.flatMap((part) => VariableParts.holdersOf(part)),
    );
    const made: [string, string][] = [];
    for (const path of paths) {
      if (has.has(path)) continue;
      const cut = path.lastIndexOf(".");
      const holder = cut === -1 ? "" : path.slice(0, cut);
      if (!VariableParts.isElement(path.slice(cut + 1))) continue;
      if (!has.has(holder) || split.has(holder)) continue;
      const count = countOf(holder);
      if (count === null) continue;
      split.add(holder);
      for (let index = 0; index < count; index++) {
        const unit = VariableParts.join(holder, `[${index}]`);
        has.add(unit);
        made.push([unit, holder]);
      }
    }
    return made;
  }

  /** The parts of `parts` with no part under them: a place split into its bits or characters holds them */
  static leaves(parts: readonly string[]): string[] {
    const split = new Set(
      parts.flatMap((part) => VariableParts.holdersOf(part)),
    );
    return parts.filter((part) => !split.has(part));
  }

  /** Each leading run of `part`'s segments short of all of them, `""` first */
  private static holdersOf(part: string): string[] {
    return part === "" ? [] : VariableParts.leadsOf(part).slice(0, -1);
  }

  /**
   * The parts one write of `path` splits off `unnamed`, none of them in
   * `has`, each from the most specific part it narrows
   */
  private static splitsBy(
    path: string,
    unnamed: readonly string[],
    has: ReadonlySet<string>,
  ): Map<string, string> {
    const found = new Map<string, string>();
    for (const part of unnamed) {
      if (!VariableParts.overlaps(path, part)) continue;
      const split = VariableParts.narrow(part, path);
      if (split === part || has.has(split)) continue;
      const from = found.get(split);
      if (
        from === undefined ||
        VariableParts.unnamed(part) < VariableParts.unnamed(from)
      ) {
        found.set(split, part);
      }
    }
    return found;
  }

  /** `part` with the elements `path` names in place of its `[*]` segments */
  static narrow(part: string, path: string): string {
    if (path === "") return part;
    const named = path.split(".");
    return part
      .split(".")
      .map((segment, index) =>
        segment === ANY_ELEMENT && VariableParts.isElement(named[index])
          ? named[index]
          : segment,
      )
      .join(".");
  }

  /**
   * Whether a read of `read` reads any of `part`: one holds the other, an
   * element `[*]` of either matching any element of the other
   */
  static overlaps(read: string, part: string): boolean {
    if (read === "" || part === "") return true;
    const left = read.split(".");
    const right = part.split(".");
    const shared = Math.min(left.length, right.length);
    for (let i = 0; i < shared; i++) {
      if (!VariableParts.sameSegment(left[i], right[i])) return false;
    }
    return true;
  }

  /**
   * `part` relative to `outer` when `outer` may hold it, an element `[*]`
   * of `outer` matching any element; null when it cannot
   */
  static relativeTo(outer: string, part: string): string | null {
    if (outer === "") return part;
    const left = outer.split(".");
    const right = part.split(".");
    if (right.length < left.length) return null;
    for (let i = 0; i < left.length; i++) {
      if (!VariableParts.sameSegment(left[i], right[i])) return null;
    }
    return right.slice(left.length).join(".");
  }

  static join(outer: string, inner: string): string {
    if (outer === "") return inner;
    return inner === "" ? outer : `${outer}.${inner}`;
  }

  /** Whether `path` holds an element no constant names, `[*]`, which cnx cannot spell */
  static namesAnyElement(path: string): boolean {
    return path.includes(ANY_ELEMENT);
  }

  /** `root` and `path` as cnx writes them: `pts[2].x` */
  static display(root: string, path: string): string {
    return VariableParts.join(root, path).replaceAll(".[", "[");
  }

  /**
   * Whether `has` holds a part split off `part` that holds what a read of
   * `path` reaches of it: where the two differ, `part` has `[*]` and the
   * split the element `path` names
   */
  private static hasSplit(
    has: ReadonlySet<string>,
    part: string,
    path: string,
  ): boolean {
    if (path === "") return false;
    const segments = part.split(".");
    const named = path.split(".");
    // Each `[*]` the path names an element at may be narrowed to it or not
    let candidates = [segments];
    segments.forEach((segment, index) => {
      if (segment !== ANY_ELEMENT || !VariableParts.isElement(named[index])) {
        return;
      }
      candidates = candidates.flatMap((candidate) => [
        candidate,
        candidate.map((kept, at) => (at === index ? named[index] : kept)),
      ]);
    });
    return candidates
      .slice(1)
      .some((candidate) => has.has(candidate.join(".")));
  }

  /** `paths` arranged for lookup */
  private static indexOf(paths: readonly string[]): IPathIndex {
    const named = new Set<string>();
    const leads = new Set<string>();
    const unnamed: string[] = [];
    for (const path of paths) {
      if (path.includes(ANY_ELEMENT)) {
        unnamed.push(path);
        continue;
      }
      named.add(path);
      leads.add("");
      for (const lead of VariableParts.leadsOf(path)) leads.add(lead);
    }
    return { named, leads, unnamed };
  }

  /** `path`, `""` first, then each leading run of its segments */
  private static leadsOf(path: string): string[] {
    if (path === "") return [""];
    const segments = path.split(".");
    return [
      "",
      ...segments.map((_, index) => segments.slice(0, index + 1).join(".")),
    ];
  }

  /** Whether `segment` names one element: `[k]`, not `[*]` */
  private static isElement(segment: string | undefined): boolean {
    return (
      segment !== undefined &&
      segment.startsWith("[") &&
      segment !== ANY_ELEMENT
    );
  }

  /** How many `[*]` segments `part` has */
  private static unnamed(part: string): number {
    return part.split(".").filter((segment) => segment === ANY_ELEMENT).length;
  }

  private static sameSegment(left: string, right: string): boolean {
    if (left === right) return true;
    return (
      (left === ANY_ELEMENT && right.startsWith("[")) ||
      (right === ANY_ELEMENT && left.startsWith("["))
    );
  }

  /**
   * The element segments subscript `op` reaches at one dimension: its start
   * and length when both fold, within the dimension when it is a number;
   * null when they do not fold
   */
  private static segmentsOf(
    op: Extract<TPostfixOpSyntax, { kind: "subscript" }>,
    dimension: number | string | undefined,
    context: IAnalysisContext,
    env: IConstantEnvironment,
  ): string[] | null {
    const start = VariableParts.constantOf(op.start, env);
    const length = SubscriptWidth.of(op.length, context);
    if (start === null || length === null) return null;
    const segments: string[] = [];
    for (let index = start; index < start + length; index++) {
      if (typeof dimension !== "number" || index < dimension) {
        segments.push(`[${index}]`);
      }
    }
    return segments;
  }

  /** Every element segment of a dimension */
  private static everySegment(
    dimension: number | string | undefined,
  ): string[] {
    return typeof dimension === "number"
      ? Array.from({ length: dimension }, (_, index) => `[${index}]`)
      : [ANY_ELEMENT];
  }

  /** `expression`'s value when it folds to a whole number, at least 0 */
  static constantOf(
    expression: TExpression,
    env: IConstantEnvironment,
  ): number | null {
    const value = ConstExprLowering.valueOf(expression, env);
    return value !== undefined && Number.isInteger(value) && value >= 0
      ? value
      : null;
  }

  /**
   * A declaration's whole type: 1.3 records an array's element type and its
   * dimensions apart, on a variable, a local and a field alike
   */
  static declaredType(
    type: TType,
    dimensions: ReadonlyArray<number | string> | undefined,
  ): TType {
    if (type.kind === "array" || dimensions === undefined) return type;
    return dimensions.length === 0
      ? type
      : { kind: "array", elementType: type, dimensions };
  }

  /** The constants `context`'s file sees, for an index that folds */
  static environment(context: IAnalysisContext): IConstantEnvironment {
    return ConstantFold.environment(context.program, context.sourceFile);
  }

  private static arrayLevel(type: TType | null): IArrayLevel | null {
    const shape = type === null ? null : VariableParts.headerShape(type);
    if (shape?.kind !== "array") return null;
    return {
      dimensions:
        shape.dimensions.length > 0 ? shape.dimensions : [ANY_ELEMENT],
      elementType: shape.elementType,
    };
  }

  /**
   * #2531: a header's type as the parts walk it, from the reading 1.4
   * recorded on it: an array typedef is an array of its element
   */
  private static headerShape(type: TType): TType {
    if (type.kind !== "external" && type.kind !== "struct") return type;
    const reading = type.header;
    if (reading === undefined || reading.dimensions.length === 0) return type;
    return VariableParts.readingType(reading, []);
  }

  /**
   * A header reading as a type: an array of its dimensions, `own` leading,
   * of its element, which keeps its reading so its fields are walked too
   */
  private static readingType(
    reading: IHeaderTypeReading,
    own: ReadonlyArray<number | string>,
  ): TType {
    const element = reading.dimensions.length > 0 ? reading.each : reading;
    const elementType: TType = {
      kind: "external",
      name: element?.element?.typeName ?? element?.named ?? "",
      ...(element === null ? {} : { header: element }),
    };
    const dimensions = [...own, ...reading.dimensions];
    return dimensions.length === 0
      ? elementType
      : { kind: "array", elementType, dimensions };
  }

  /** The type of field `name` of `type`, or null where it is not known */
  private static fieldType(
    type: TType | null,
    name: string,
    context: IAnalysisContext,
  ): TType | null {
    if (type?.kind !== "struct" && type?.kind !== "external") return null;
    const headerField = type.header?.fields?.find((each) => each.name === name);
    if (headerField !== undefined) {
      return VariableParts.readingType(
        headerField.type,
        headerField.info.arrayDimensions ?? [],
      );
    }
    if (type.kind !== "struct") return null;
    const symbol = context.program.symbolByCName(type.name);
    if (symbol?.kind !== "struct") return null;
    const field = symbol.fields.get(name);
    return field === undefined
      ? null
      : VariableParts.fieldDeclaredType(field.type, field.dimensions);
  }

  /**
   * A cnx struct field's whole type. A string field's symbol carries its C
   * buffer as its last dimension; that buffer is the string itself, not
   * elements of it, so it is left off as the typer leaves it off
   * (`LengthProperty.fieldDimensions`): a character is no part of its own
   */
  private static fieldDeclaredType(
    type: TType,
    dimensions: ReadonlyArray<number | string> | undefined,
  ): TType {
    return VariableParts.declaredType(
      type,
      dimensions === undefined
        ? undefined
        : LengthProperty.fieldDimensions(type, dimensions),
    );
  }

  private static collect(
    type: TType,
    path: string,
    leaf: TPartLeaf,
    context: IAnalysisContext,
    visiting: Set<string>,
    out: ICollectedParts,
  ): void {
    const level = VariableParts.arrayLevel(type);
    if (level !== null) {
      for (const element of VariableParts.elementPaths(level.dimensions)) {
        VariableParts.collect(
          level.elementType,
          VariableParts.join(path, element),
          leaf,
          context,
          visiting,
          out,
        );
      }
      return;
    }
    if (leaf !== "fields") {
      out.parts.push(path);
      if (leaf === "bounded") out.bounded.add(path);
      return;
    }
    for (const part of VariableParts.fieldParts(
      type,
      path,
      context,
      visiting,
      out,
    )) {
      out.parts.push(part);
    }
  }

  /**
   * A struct's or bitmap's parts, each field's; a C++ class has none, its
   * constructor defines it (#503); anything else is one part
   */
  private static fieldParts(
    type: TType,
    path: string,
    context: IAnalysisContext,
    visiting: Set<string>,
    out: ICollectedParts,
  ): string[] {
    if (type.kind !== "struct" && type.kind !== "bitmap") {
      return type.kind === "external"
        ? VariableParts.headerParts(type, path, context, visiting, out)
        : [path];
    }
    if (VariableParts.isCppClass(type.name, context)) return [];
    const symbol = context.program.symbolByCName(type.name);
    if (symbol?.kind === "bitmap") {
      return [...symbol.fields.keys()].map((field) =>
        VariableParts.join(path, field),
      );
    }
    if (symbol?.kind === "struct" && !visiting.has(type.name)) {
      visiting.add(type.name);
      for (const [name, field] of symbol.fields) {
        VariableParts.collect(
          VariableParts.fieldDeclaredType(field.type, field.dimensions),
          VariableParts.join(path, name),
          field.overflowBounds === null ? "fields" : "bounded",
          context,
          visiting,
          out,
        );
      }
      visiting.delete(type.name);
      return [];
    }
    return type.kind === "struct"
      ? VariableParts.headerParts(type, path, context, visiting, out)
      : [path];
  }

  /**
   * A C or C++ struct's fields, each array and struct field walked in turn,
   * from the reading 1.4 recorded on its type (#2531); one part without
   */
  private static headerParts(
    type: Extract<TType, { kind: "struct" | "external" }>,
    path: string,
    context: IAnalysisContext,
    visiting: Set<string>,
    out: ICollectedParts,
  ): string[] {
    if (VariableParts.isCppClass(type.name, context)) return [];
    const fields = type.header?.fields ?? null;
    if (fields === null || fields.length === 0) return [path];
    // A union's members share one storage, so it is one part; and a struct
    // whose fields cnx cannot tell are all of it is one part too
    if (
      !HeaderReading.isDefinedByFields(
        type.header,
        type.name,
        context.symbolTable,
      )
    ) {
      return [path];
    }
    // A field a value need not give is no part a program defines
    const required = fields.filter(HeaderFieldDefinition.mustDefine);
    for (const field of required) {
      VariableParts.collect(
        VariableParts.readingType(field.type, field.info.arrayDimensions ?? []),
        VariableParts.join(path, field.name),
        "fields",
        context,
        visiting,
        out,
      );
    }
    // A bit-field cnx cannot write is a part no program defines (E0944,
    // E0946), and an error that finds it unwritten says why
    const why = UndefinableStruct.why(
      AnonymousStructName.describe(type.name, VariableParts.holderOf(path)),
      type.header,
      required.map((field) => field.name),
    );
    if (why !== null) {
      for (const field of required) {
        if (!BitFieldRange.isWritable(field)) {
          out.undefinable.set(VariableParts.join(path, field.name), why);
        }
      }
    }
    return [];
  }

  /** The field a part at `path` is held in: its last step not an index */
  private static holderOf(path: string): IUnnamedStructHolder | null {
    const field = path
      .split(".")
      .reverse()
      .find((step) => step !== "" && !step.startsWith("["));
    return field === undefined ? null : { kind: "field", name: field };
  }

  /** #503: a C++ class its construction defines, not its fields */
  private static isCppClass(
    typeName: string,
    context: IAnalysisContext,
  ): boolean {
    return CppConstructorHelper.isConstructed(typeName, context.symbolTable);
  }

  /** `[i].[j]` for each element of an array of `dimensions` */
  private static elementPaths(
    dimensions: readonly (number | string)[],
  ): string[] {
    let paths = [""];
    for (const dimension of dimensions) {
      const segments = VariableParts.everySegment(dimension);
      paths = paths.flatMap((path) =>
        segments.map((segment) => VariableParts.join(path, segment)),
      );
    }
    return paths;
  }
}

export default VariableParts;
