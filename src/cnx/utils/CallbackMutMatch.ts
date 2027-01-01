import CTypeIdentity from "./CTypeIdentity";
import type ICallbackParameterTaking from "../types/ICallbackParameterTaking";
import type ICTypeContext from "./types/ICTypeContext";

/** What a C callback typedef's taking says of a parameter's `mut` */
interface ITakenAs {
  readonly isReadOnly: boolean;
  readonly words: string;
}

/**
 * ADR-071: whether a wired function parameter's `mut` is what its C callback
 * typedef asks for. One rule, read by the declaration check that reports
 * E0879 (`CallbackAssignmentAnalyzer`) and by the signature comparison that
 * must leave that parameter's wording to it (#2886, #2549).
 */
class CallbackMutMatch {
  /**
   * What a taking asks of `mut`, or null where it decides nothing or the
   * taking's type is one the run cannot read.
   */
  static takenAs(
    taking: ICallbackParameterTaking | null,
    context: ICTypeContext,
  ): ITakenAs | null {
    if (taking === null) return null;
    if (taking.by === "pointer") {
      return { isReadOnly: false, words: "'s pointer is not const" };
    }
    if (taking.by === "pointer to const") {
      return { isReadOnly: true, words: "'s pointer is const" };
    }
    const isCopy =
      taking.by === "function" ||
      (taking.type !== null && CTypeIdentity.isRead(taking.type, context));
    return isCopy ? { isReadOnly: true, words: " takes a copy" } : null;
  }

  /** Whether `isConst` contradicts the taking's ADR-071 rule */
  static contradicts(
    isConst: boolean,
    taking: ICallbackParameterTaking | null,
    context: ICTypeContext,
  ): boolean {
    const taken = CallbackMutMatch.takenAs(taking, context);
    return taken !== null && isConst !== taken.isReadOnly;
  }
}

export default CallbackMutMatch;
