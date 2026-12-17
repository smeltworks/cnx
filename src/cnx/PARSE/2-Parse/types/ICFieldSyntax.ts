import type IHeaderDeclaratorSyntax from "./IHeaderDeclaratorSyntax";
import type ICAnonymousStructSyntax from "./ICAnonymousStructSyntax";

interface ICFieldSyntax {
  /** The specifier-qualifier list, as written */
  readonly type: string;
  readonly declarator: IHeaderDeclaratorSyntax;
  /** The struct or union its type writes with no tag, where it does */
  readonly anonymous?: ICAnonymousStructSyntax;
}

export default ICFieldSyntax;
