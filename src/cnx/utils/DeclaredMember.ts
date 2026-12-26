import type TMemberLookup from "../types/TMemberLookup";
import invariant from "./invariant";

/**
 * The C name 3-Declare gave the member `name` of `scopePath` ("" for file
 * scope), read off its symbol and never re-encoded (#2116). One reader for
 * every pass that holds a declaration's scope and name.
 */
class DeclaredMember {
  static cNameOf(
    memberOf: TMemberLookup,
    scopePath: string,
    name: string,
  ): string {
    const declared = memberOf(scopePath, name);
    invariant(
      declared !== undefined,
      `3-Declare declares every member ('${name}' in '${scopePath}')`,
    );
    return declared.fullyQualifiedCName;
  }
}

export default DeclaredMember;
