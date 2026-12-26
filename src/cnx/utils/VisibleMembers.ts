import type IProgram from "../types/IProgram";
import type TMemberLookup from "../types/TMemberLookup";

/** The members the file of a context sees (`IProgram.memberOf`) */
class VisibleMembers {
  static of(context: {
    readonly program: Pick<IProgram, "memberOf">;
    readonly sourceFile: string;
  }): TMemberLookup {
    return (scopePath, name) =>
      context.program.memberOf(context.sourceFile, scopePath, name);
  }
}

export default VisibleMembers;
