import type TSymbol from "../types/symbols/TSymbol";

/**
 * The member kinds `bindValue` does not bind, so no position decides them: a
 * type, a register type among them, or a register instance (ADR-072). A type
 * named as a value is E0897's to reject, not this one's
 */
const POSITION_FREE_KINDS: ReadonlySet<string> = new Set([
  "struct",
  "enum",
  "bitmap",
  "register",
]);

/**
 * #1643 review: whether a scope's member, as `IProgram.memberOf` finds it for
 * a file, is one the binder has no position for -- a type or a register. A
 * variable or function member is the binder's alone (`bindValue`, by
 * position). No member, or one of any other kind, is not one: this fails
 * closed. The one place analysis and emission both decide it, so they cannot
 * read a name differently.
 */
class PositionFreeScopeMember {
  static is(member: TSymbol | undefined): member is TSymbol {
    return member !== undefined && POSITION_FREE_KINDS.has(member.kind);
  }
}

export default PositionFreeScopeMember;
