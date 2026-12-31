import RegisterInstance from "../../utils/RegisterInstance";
import type IFileExports from "../../types/IFileExports";
import type IPublicInterfacePlan from "../../types/IPublicInterfacePlan";
import type TSymbol from "../../types/symbols/TSymbol";
import type TType from "../../types/TType";
import TypeResolver from "../../utils/TypeResolver";
import invariant from "../../utils/invariant";
import DependencyOrder from "../../utils/DependencyOrder";

/**
 * Issues #1161 and #1164 — the single answer to "which symbols form this
 * file's public C interface?"
 *
 * Two predicates used to answer that question and disagreed. One decided
 * whether a `.h` was written (`isExported`, counting functions, structs, enums,
 * bitmaps and consts); the other decided whether the generated `.c` included it
 * (scope-member visibility, which nothing declared at top level can satisfy).
 * When they disagreed a header was written that nothing included, so every
 * external-linkage definition in that `.c` lost its visible declaration
 * (MISRA C:2012 Rule 8.4) and the `.c` redefined inline the very types the
 * header already declared.
 *
 * Both decisions now resolve here, and 2.2 makes them once per file through
 * `planFor`. Every later site reads the stored answer: asking this class again
 * is deciding again, and two callers that merely agree today are a latent
 * divergence, which is what the two issues above were.
 *
 * Which declarations the file makes public is 1.4 Resolve's answer
 * (`FileExports`), read here rather than decided: this class decides only what
 * C makes of it -- the declarations C can name, and the private types a public
 * signature needs complete.
 */
class PublicInterface {
  /**
   * Whether a file that makes `exports` public writes a header: one that
   * gives a file that includes it anything does (ADR-030). The one reading of
   * 1.4's answer, for the file's own plan and for a file that names its
   * header.
   */
  static writesHeader(exports: IFileExports): boolean {
    return exports.gives !== "nothing";
  }

  /**
   * This file's public interface: whether it writes a header, what the header
   * declares, and those declarations' C names.
   *
   * #1300: the `.c` emits a scope type or a register block exactly when the
   * header does not declare it. The two placements are complements of ONE
   * decision, so the `.c` reads `declaredCNames` rather than re-deriving "is it
   * private" -- those two answers agree only until a public signature drags a
   * private type into the header, and then the type is defined in BOTH files
   * and the C compiler rejects the redefinition.
   *
   * A file writes a header when it gives a file that includes it anything
   * (ADR-030): its declarations, or, as a relay, what it includes, which
   * its header includes and declares nothing. One that gives nothing
   * writes none, and including it is an error (ADR-010), so no includer
   * names a header this decides not to write.
   *
   * @param fileSymbols the file's settled symbols, in collection order
   * @param exports what 1.4 Resolve found the file makes public
   *   (`IProgram.exportsOf`); its declarations are a subset of `fileSymbols`
   * @param structRankOf a struct's place, by C name, in the order C defines
   *   structs in (`IProgram.structRankOf`)
   * @param laterPartExports the declarations later parts of the file's scopes
   *   make public: a later part's signature names a private type this file
   *   declares, so this file's header must define it (#2275)
   */
  static planFor(
    fileSymbols: readonly TSymbol[],
    exports: IFileExports,
    structRankOf: (cName: string) => number | undefined,
    laterPartExports: readonly TSymbol[] = [],
  ): IPublicInterfacePlan {
    const declares = Object.freeze(
      PublicInterface.inDefinitionOrder(
        PublicInterface.forFile(
          fileSymbols,
          exports.declarations,
          laterPartExports,
        ),
        structRankOf,
      ),
    );
    return Object.freeze({
      exists: PublicInterface.writesHeader(exports) || declares.length > 0,
      declares,
      declaredCNames: new Set(
        declares.map((symbol) => symbol.fullyQualifiedCName),
      ),
    });
  }

  /**
   * The symbols that make up this file's generated header, in collection
   * order: what it declares, and what what it includes is asked of.
   *
   * A public variable whose type C cannot name is not among them, though it
   * makes the file write a header: it is one of the file's exports. See
   * `isDeclarable`.
   */
  private static forFile(
    fileSymbols: readonly TSymbol[],
    exported: readonly TSymbol[],
    laterPartExports: readonly TSymbol[],
  ): TSymbol[] {
    const isExported = new Set(exported);
    const reachable = PublicInterface.typeClosure(fileSymbols, [
      ...exported,
      ...laterPartExports,
    ]);

    return fileSymbols.filter(
      (symbol) =>
        (isExported.has(symbol) && PublicInterface.isDeclarable(symbol)) ||
        reachable.has(symbol.fullyQualifiedCName),
    );
  }

  /**
   * The header's symbols with its structs each after every struct it holds
   * (ADR-030): a scope declares its types in any order (ADR-016), and C
   * defines a struct before the one that holds it. 1.4 decided the order;
   * a struct stands where a struct stood, so every other symbol keeps its
   * place.
   */
  private static inDefinitionOrder(
    symbols: readonly TSymbol[],
    structRankOf: (cName: string) => number | undefined,
  ): TSymbol[] {
    const rankOf = (symbol: TSymbol): number => {
      const rank = structRankOf(symbol.fullyQualifiedCName);
      invariant(
        rank !== undefined,
        `1.4 Resolve ordered every cnx struct, '${symbol.fullyQualifiedCName}' included`,
      );
      return rank;
    };
    return DependencyOrder.inRankedPlaces(symbols, (symbol) =>
      symbol.kind === "struct" ? rankOf(symbol) : null,
    );
  }

  /**
   * Whether the header can declare this symbol. A variable whose type C
   * cannot name cannot be. It is still one of the file's exports, so the file
   * writes a header: a file that includes this one reaches the files this one
   * includes through its header, so the header is written even when it
   * declares nothing. What the header
   * includes is not asked of the variable's type, which no declaration names
   * and which an includer cannot name either (E0426).
   */
  private static isDeclarable(symbol: TSymbol): boolean {
    return symbol.kind !== "variable" || PublicInterface.namesInC(symbol.type);
  }

  /**
   * Whether C can name this type in a declaration. A C++ template instance
   * (`Buffer<256, 16>`), a namespaced C++ name (`Ns::Config`, the spelling 1.3
   * stores, #2116) and a dotted path cannot be; cnx's own sized string is
   * written as a `char` array.
   */
  private static namesInC(type: TType): boolean {
    if (type.kind === "string") {
      return true;
    }
    const name = TypeResolver.getTypeName(type);
    return !["<", ">", "::", "."].some((part) => name.includes(part));
  }

  /**
   * #1300: the private types an exported declaration forces into the header,
   * transitively.
   *
   * Not a privacy exception. C requires a COMPLETE type wherever a value of it
   * is declared, returned or passed, so a private type named by a public
   * signature has to be defined in the header or no caller can compile:
   *
   *     public Secret expose()      ->  Internal__Secret Internal__expose(void);
   *     public struct W { Secret s; }
   *     public Secret shared <- ...
   *
   * The type stays unnameable from outside -- cnx rejects `Internal.Secret`
   * in another scope either way -- so what reaches the header is completeness,
   * not access. Putting a type in a public signature opts it into the ABI, and
   * that is the author's decision to make.
   *
   * Without this the transpiler exits 0 and emits a header carrying only the
   * incomplete `typedef struct Internal__Secret Internal__Secret;`, which any
   * caller that touches the value fails to compile -- cnx green, cc red.
   */
  private static typeClosure(
    symbols: readonly TSymbol[],
    exported: readonly TSymbol[],
  ): Set<string> {
    // What a name can resolve to. Only type-forming kinds can be pulled in --
    // a header defines types, and a private function or variable is `static`
    // in the `.c` by design (ADR-016).
    //
    // Enum MEMBERS used to be indexed too, because an array dimension crossed
    // the header boundary as a member's NAME: `extern u8 v[Motor__State__COUNT]`
    // needed the enum defined though no declaration named `Motor__State`.
    // #1175: a dimension crosses as its value now (`extern u8 v[3]`), folded
    // once by 1.4 Resolve, so it names nothing this header must define.
    const definedBy = new Map<string, TSymbol>();
    for (const symbol of symbols) {
      // ADR-072: a register type a public signature takes is its layout
      if (
        symbol.kind === "struct" ||
        symbol.kind === "enum" ||
        symbol.kind === "bitmap" ||
        RegisterInstance.isType(symbol)
      ) {
        definedBy.set(symbol.fullyQualifiedCName, symbol);
      }
    }

    const reached = new Set<string>();
    const queue = [...exported];

    while (queue.length > 0) {
      const current = queue.pop()!;
      for (const name of PublicInterface.namesReferencedBy(current)) {
        // Absent means it is not this file's to define -- a primitive, or a
        // type from an include, which the header already handles as an
        // external dependency.
        const definer = definedBy.get(name);
        if (definer === undefined || reached.has(definer.fullyQualifiedCName)) {
          continue;
        }
        reached.add(definer.fullyQualifiedCName);
        queue.push(definer);
      }
    }

    return reached;
  }

  /** Every name this symbol requires the header to declare: the types it names */
  private static namesReferencedBy(symbol: TSymbol): string[] {
    const names: string[] = [];
    const collect = (type: TType): void =>
      PublicInterface.collectTypeNames(type, names);

    if (symbol.kind === "function") {
      collect(symbol.returnType);
      for (const parameter of symbol.parameters) {
        collect(parameter.type);
      }
    } else if (symbol.kind === "variable") {
      collect(symbol.type);
    } else if (symbol.kind === "struct") {
      for (const field of symbol.fields.values()) {
        // `field.type` is the ELEMENT type. A field's dimensions used to be
        // walked too, for an enum member naming its bound -- the header wrote
        // `uint8_t data[Internal__Size__COUNT]`. #1175: it writes the value.
        collect(field.type);
      }
    } else if (symbol.kind === "register") {
      // #1453: a register's accessor casts to its member's type, so a type a
      // public register names must be defined by the header that exports the
      // register -- collected as a variable's is (#1514: whether or not this
      // file could tell it was a bitmap).
      for (const member of symbol.members.values()) {
        collect(member.type);
      }
    }

    return names;
  }

  /**
   * Flatten a TType to the names it depends on.
   *
   * An array needs its ELEMENT type complete; its dimensions are values, not
   * names (#1175). Primitives and strings name nothing -- a cnx string is
   * a fixed-capacity char array.
   */
  private static collectTypeNames(type: TType, into: string[]): void {
    if (type.kind === "array") {
      PublicInterface.collectTypeNames(type.elementType, into);
      return;
    }
    if (type.kind === "primitive" || type.kind === "string") {
      return;
    }
    // Named explicitly, because the fall-through below would otherwise ACCEPT
    // a deferred type: it carries a `name` field, so it matches structurally
    // and TypeScript cannot object. It would contribute the UNQUALIFIED name to
    // the public-interface closure, and this walk's failure mode is silence --
    // an unrecognized name is read as "not mine to define", so the header omits
    // a typedef and the generated C does not compile while the transpiler
    // exits 0.
    invariant(
      type.kind !== "deferred",
      "1.4 Resolve settles every deferred type before the public interface is walked",
    );
    into.push(type.name);
  }
}

export default PublicInterface;
