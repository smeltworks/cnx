import type IProgram from "./IProgram";

/**
 * What binding a written name asks: the file it is written in, and 1.4's two
 * lookups. 2.1 passes its analysis context. 1.4 passes the same two lookups
 * while it builds the program they will be read from (#1601).
 */
interface IBinderContext {
  readonly sourceFile: string;
  readonly program: Pick<IProgram, "bindValue" | "memberOf">;
}

export default IBinderContext;
