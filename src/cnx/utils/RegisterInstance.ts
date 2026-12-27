import type IProgram from "../types/IProgram";
import type ITypingContext from "../types/ITypingContext";
import type TMemberLookup from "../types/TMemberLookup";
import type IRegisterSymbol from "../types/symbols/IRegisterSymbol";
import type TSymbol from "../types/symbols/TSymbol";
import type TType from "../types/TType";
import RegisterLayout from "./RegisterLayout";
import TypeResolver from "./TypeResolver";
import VisibleMembers from "./VisibleMembers";

/**
 * ADR-072 Part 1: the register instance 1.4 bound a declaration to, if any.
 * 1.4 decides it (`RegisterInstances`); this only reads the stored symbol.
 */
class RegisterInstance {
  /** ADR-072: an instance is a value at an address; its register type is not */
  static isInstance(
    symbol: TSymbol | null | undefined,
  ): symbol is IRegisterSymbol {
    return symbol?.kind === "register" && symbol.registerType !== null;
  }

  /** ADR-072: a register type, a layout that only an instance gives an address */
  static isType(symbol: TSymbol | null | undefined): symbol is IRegisterSymbol {
    return symbol?.kind === "register" && symbol.registerType === null;
  }

  /** ADR-072: the register type `type` names, as a parameter's type does */
  static typeNamedBy(
    program: IProgram | null | undefined,
    type: TType,
  ): IRegisterSymbol | null {
    const symbol = program?.symbolByCName(TypeResolver.getTypeName(type));
    return RegisterInstance.isType(symbol) ? symbol : null;
  }

  /**
   * ADR-072: a member's path within the layout struct of the register type
   * named `layout` (`AT__0x00.RBR`), as 1.4 stored it; undefined where the
   * type or member is unknown
   */
  static layoutPathOf(
    program: IProgram | null | undefined,
    layout: string,
    member: string,
  ): string | undefined {
    const type = program?.symbolByCName(layout);
    const info = RegisterInstance.isType(type)
      ? type.members.get(member)
      : undefined;
    return info === undefined ? undefined : RegisterLayout.pathOf(info);
  }

  /**
   * A type's name as cnx spells it (`Board.Port`, `Display.Config`), from its
   * C name; one no cnx symbol has, a header's, stays as it is
   */
  static cnxNameOf(
    program: IProgram | null | undefined,
    cName: string,
  ): string {
    return program?.symbolByCName(cName)?.cnxScopedName ?? cName;
  }

  /** By the scope path the declaration is a member of ("" is global) */
  static atPath(
    memberOf: TMemberLookup,
    scopePath: string,
    name: string,
  ): IRegisterSymbol | null {
    const symbol = memberOf(scopePath, name);
    return RegisterInstance.isInstance(symbol) ? symbol : null;
  }

  /** By the scope name a program member records (null is global) */
  static inScope(
    context: Pick<ITypingContext, "program" | "sourceFile">,
    scope: string | null,
    name: string,
  ): IRegisterSymbol | null {
    return RegisterInstance.atPath(
      VisibleMembers.of(context),
      RegisterInstance.scopePathOf(context.program, scope),
      name,
    );
  }

  /** The path of the scope a program member records (null is global) */
  static scopePathOf(
    program: IProgram | null | undefined,
    scope: string | null,
  ): string {
    return scope === null ? "" : (program?.scopePathOf(scope) ?? scope);
  }
}

export default RegisterInstance;
