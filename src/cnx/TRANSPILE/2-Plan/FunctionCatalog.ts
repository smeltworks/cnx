import type IFunctionSignature from "../../types/IFunctionSignature";
import type IFunctionCatalog from "../types/IFunctionCatalog";
import invariant from "../../utils/invariant";

/**
 * #1991: 2.2's pre-pass builds this value, one per file, rather than writing
 * each function and callback reference onto TranspileState as it finds it.
 */
class FunctionCatalog implements IFunctionCatalog {
  private readonly known = new Set<string>();
  private readonly signatures = new Map<string, IFunctionSignature>();
  private readonly references = new Set<string>();
  private readonly publicReferences = new Set<string>();
  private readonly referencesByDeclaration = new Map<number, Set<string>>();
  private entered: number | null = null;

  /**
   * The references noted from here on are those of the file's declaration
   * at `index`, a scope block's members with it
   */
  enterDeclaration(index: number): void {
    this.entered = index;
  }

  addFunction(name: string, signature: IFunctionSignature): void {
    this.known.add(name);
    this.signatures.set(name, signature);
  }

  /** A callback type named inside a function body */
  noteReference(typeName: string): void {
    this.references.add(typeName);
    this.noteForDeclaration(typeName);
  }

  /** A callback type named by a declaration another file can see */
  notePublicReference(typeName: string): void {
    this.references.add(typeName);
    this.publicReferences.add(typeName);
    this.noteForDeclaration(typeName);
  }

  private noteForDeclaration(typeName: string): void {
    const entered = this.entered;
    invariant(
      entered !== null,
      `a callback type is named by a declaration of the file ('${typeName}' was noted before any)`,
    );
    const noted = this.referencesByDeclaration.get(entered) ?? new Set();
    noted.add(typeName);
    this.referencesByDeclaration.set(entered, noted);
  }

  get knownFunctions(): ReadonlySet<string> {
    return this.known;
  }

  get functionSignatures(): ReadonlyMap<string, IFunctionSignature> {
    return this.signatures;
  }

  get callbackTypeReferences(): ReadonlySet<string> {
    return this.references;
  }

  get publicCallbackTypeReferences(): ReadonlySet<string> {
    return this.publicReferences;
  }

  get callbackTypeReferencesByDeclaration(): ReadonlyMap<
    number,
    ReadonlySet<string>
  > {
    return this.referencesByDeclaration;
  }
}

export default FunctionCatalog;
