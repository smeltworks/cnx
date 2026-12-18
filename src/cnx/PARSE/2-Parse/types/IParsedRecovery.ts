import type ICHeaderSyntax from "./ICHeaderSyntax";
import type TParsedHeader from "./TParsedHeader";

/**
 * Issue #985 recovery, parsed (#1991): each slice 1.1 preprocessed as a
 * translation unit, as its own language and as C, and the macro names 1.1 found.
 */
interface IParsedRecovery {
  readonly slices: ReadonlyArray<{
    readonly path: string;
    /** Null for a file 1.2 also read on its own, which 1.3 declares from that reading */
    readonly parsed: TParsedHeader | null;
    readonly asC: ICHeaderSyntax | null;
  }>;
  readonly macroNames: ReadonlySet<string>;
}

export default IParsedRecovery;
