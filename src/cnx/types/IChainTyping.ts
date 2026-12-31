import type IChainStep from "./IChainStep";
import type TPostfixOpSyntax from "./syntax/TPostfixOpSyntax";
import type TValueBinding from "./TValueBinding";

/**
 * A postfix chain or assignment target, typed one operation at a time
 * (#1668). A `this.` or `global.` root has consumed its first `.name`.
 */
interface IChainTyping {
  readonly root: TValueBinding | null;
  readonly steps: ReadonlyArray<IChainStep>;
  /**
   * The operations the steps resolved, one per step in order (#2079 review:
   * a rule that asks WHICH step a chain passes a property through needs the
   * op -- its span and name -- at the same index; a caller re-deriving the
   * pairing from `chain.ops` would be off by one on a `this.` root)
   */
  readonly ops: ReadonlyArray<TPostfixOpSyntax>;
  /**
   * ADR-058: the chain ends on a bitmap field (`"bitmap"`) or a header
   * bit-field (`"header"`), neither of which has an address; null otherwise.
   */
  readonly endsOnBitField: "bitmap" | "header" | null;
}

export default IChainTyping;
