import type IPlannedUnnamedPlace from "./IPlannedUnnamedPlace";
import type IPlannedBitmapOperation from "./IPlannedBitmapOperation";
import type IPlannedCharacterWrite from "./IPlannedCharacterWrite";
import type IPlannedOverflowHelper from "../../../types/IPlannedOverflowHelper";
import type IPlannedSafeDivisionCall from "./IPlannedSafeDivisionCall";
import type TStringValueForm from "../../../types/TStringValueForm";
import type IPlannedArgument from "./IPlannedArgument";
import type IPlannedFunctionParameter from "./IPlannedFunctionParameter";
import type IParameterSyntax from "../../../types/syntax/IParameterSyntax";
import type IPlannedFloatBits from "./IPlannedFloatBits";
import type IPlannedRegisterAccess from "./IPlannedRegisterAccess";
import type IEmissionPlan from "../../../types/IEmissionPlan";
import type TPlannedNarrowing from "./TPlannedNarrowing";
import type IPlannedAtomic from "../../types/IPlannedAtomic";
import type IPlannedAtomicLoad from "../../../types/IPlannedAtomicLoad";
import type IPlannedForwardingFunction from "../../../types/IPlannedForwardingFunction";
import type TAtomicReadSite from "./TAtomicReadSite";
import type IBitmapFieldTarget from "../../../types/IBitmapFieldTarget";
import type IAssignmentSyntax from "../../../types/syntax/IAssignmentSyntax";
import type IProgramSyntax from "../../../types/syntax/IProgramSyntax";
import type TDeclarationSyntax from "../../../types/syntax/TDeclarationSyntax";
import type IVariableDeclarationSyntax from "../../../types/syntax/IVariableDeclarationSyntax";
import type TExpression from "../../../types/syntax/TExpression";
import type TCaseLabelSyntax from "../../../types/syntax/TCaseLabelSyntax";
import type IConstSpelling from "./IConstSpelling";
import type TExpressionOf from "../../../types/syntax/TExpressionOf";
import type TPostfixOpSyntax from "../../../types/syntax/TPostfixOpSyntax";
import type TPlannedBitValue from "../../../types/TPlannedBitValue";
import type TTypeSyntax from "../../../types/syntax/TTypeSyntax";
import type IPlannedCast from "./IPlannedCast";
import type IPlannedOverflowChain from "./IPlannedOverflowChain";
import type IPlannedSliceSource from "./IPlannedSliceSource";
import type IPlannedWholeArrayWrite from "./IPlannedWholeArrayWrite";
import type IPlannedDeclarationCopy from "./IPlannedDeclarationCopy";
import type IPlannedExpectedType from "./IPlannedExpectedType";
import type IPlannedStaticValue from "./IPlannedStaticValue";
import type TType from "../../../types/TType";
import type TPlannedLazyTernary from "./TPlannedLazyTernary";
import type IPlannedType from "./IPlannedType";
import type TNegativeMinimum from "./TNegativeMinimum";
import type IPlannedBitmapClamp from "./IPlannedBitmapClamp";
import type IPlannedLinkReduction from "./IPlannedLinkReduction";
import type IPlannedBoundsNarrowing from "./IPlannedBoundsNarrowing";
import type IPlannedEntryLocal from "./IPlannedEntryLocal";
import type TStructInitializerForm from "./TStructInitializerForm";
import type IFileSetup from "../../types/IFileSetup";
import type IScopeHomePlan from "./IScopeHomePlan";
import type IHeaderSetup from "../../types/IHeaderSetup";

/**
 * 2.2 Plan's artifact for one file: every decision 2.3 Render reads, made
 * before any of the file is written. Render takes this and nothing else from
 * Plan (#1991).
 */
interface IFilePlan {
  /** 1.2's plain data for the file, which Render writes out */
  readonly program: IProgramSyntax;

  /** The file's own header, included first for its public interface, or null (#1164) */
  readonly selfInclude: string | null;

  /** Each of the file's own `#include`s as the C writes it */
  readonly includeDirectives: readonly string[];

  /** ADR-016 (#2275): the scope blocks whose C another file holds, and what that file includes for them */
  readonly scopeHomes: IScopeHomePlan;

  /** Which private scope consts are inlined, not declared (#282) */
  readonly inlinedConsts: ReadonlySet<TDeclarationSyntax>;
  /**
   * #1094: each bit-range width written as its folded value: 2.1's map,
   * folded once (`SubscriptWidth.ofProgram`), never folded again here (third
   * review of #2604)
   */
  readonly foldedWidths: ReadonlyMap<TExpression, number>;
  /** #2493: each case label naming a local const, as its value is written */
  readonly localLabels: ReadonlyMap<TCaseLabelSyntax, IConstSpelling>;
  /** #1791: each local const no C expression reads, which is not declared */
  readonly unreadLocals: ReadonlySet<IVariableDeclarationSyntax>;
  /** ADR-015 / #1610: each uninitialized scalar whose C type is a pointer, at any site: its zero is the null pointer */
  readonly nullInitialized: ReadonlySet<IVariableDeclarationSyntax>;
  /**
   * ADR-044 (#2602): each bounded variable declared without an initializer
   * whose bounds exclude 0, at any site, as its start (`low`) is written:
   * the value its declaration writes where ADR-015 writes a zero
   */
  readonly boundedStarts: ReadonlyMap<
    IVariableDeclarationSyntax,
    IConstSpelling
  >;
  /** #1735: each static-storage value written as its folded value, as it is spelled */
  readonly staticValues: ReadonlyMap<TExpression, IPlannedStaticValue>;
  /** #1735: the declarations a name was folded in, annotated where they are written */
  readonly staticValueNotes: ReadonlySet<TDeclarationSyntax>;

  /** The plan for each type the file writes */
  readonly types: ReadonlyMap<TTypeSyntax, IPlannedType>;

  /** How each call argument is passed and written */
  readonly arguments: ReadonlyMap<TExpression, IPlannedArgument>;

  /** Each function parameter of the file, as its function's context reads it */
  readonly functionParameters: ReadonlyMap<
    IParameterSyntax,
    IPlannedFunctionParameter
  >;

  /** For each written `=`/`!=` comparison, whether it compares strings (ADR-045) */
  readonly comparisons: ReadonlyMap<TExpression, boolean>;

  /** For each written cast, the type it converts from and whether and how it saturates (ADR-024) */
  readonly casts: ReadonlyMap<
    TExpressionOf<"cast">,
    Pick<IPlannedCast, "operandType" | "clampForm">
  >;

  /** Each written `-` literal 2.3 spells as its type's minimum macro (MISRA 10.3) */
  readonly negativeMinimums: ReadonlyMap<
    TExpressionOf<"unary">,
    TNegativeMinimum
  >;
  /** MISRA 10.1: each written `~` of an unsigned operand, and the C type it is cast back to */
  readonly complementCasts: ReadonlyMap<TExpressionOf<"unary">, string>;
  /** ADR-034 (#2583): each run-time value written to a whole bitmap, clamped field by field */
  readonly bitmapClamps: ReadonlyMap<TExpression, IPlannedBitmapClamp>;
  /** ADR-044 (#2602): each run-time value stored into a bounded place, narrowed into its bounds */
  readonly boundedStores: ReadonlyMap<TExpression, IPlannedBoundsNarrowing>;
  /**
   * ADR-044 (#2602): each whole array stored into a bounded array, with the
   * narrowing each element takes as it is copied (`BoundsNarrowing.ofStores`)
   */
  readonly boundedArrayStores: ReadonlyMap<
    TExpression,
    IPlannedBoundsNarrowing
  >;
  /**
   * ADR-044 (#2602): the temporary each string a bounded `u8` array is given
   * by a declaration or a struct field fills, copied from a character at a
   * time, each narrowed (`FilePlanner.planNarrowedStrings`)
   */
  readonly narrowedStrings: ReadonlyMap<TExpression, IPlannedWholeArrayWrite>;
  /**
   * C++: each string literal a struct initializer gives an array field,
   * written as its characters, by the C type each is cast to, null for a
   * `char` element (`FilePlanner.planCharacterListStrings`)
   */
  readonly characterListStrings: ReadonlyMap<TExpression, string | null>;
  /** Each parameter its function's body uses through a local given on entry (`EntryLocals`) */
  readonly entryLocals: ReadonlyMap<IParameterSyntax, IPlannedEntryLocal>;
  /**
   * ADR-044 (#2602): each write of part of a bounded place, a bit range of
   * an integer or a slice of an array, with the narrowing of what it stores
   * (`BoundsNarrowing.ofPartialWrite`)
   */
  readonly boundedPartialWrites: ReadonlyMap<
    IAssignmentSyntax,
    IPlannedBoundsNarrowing
  >;
  /**
   * ADR-044 (#2602): each compound write into a bounded place, with how its
   * one link reduces into its operands' bounds or is narrowed into the
   * target's (`BoundsNarrowing.ofCompound`)
   */
  readonly boundedCompounds: ReadonlyMap<
    IAssignmentSyntax,
    IPlannedLinkReduction
  >;
  /** ADR-034 (#2583): each compound assignment to a whole bitmap, its result clamped field by field */
  readonly compoundBitmapClamps: ReadonlyMap<
    IAssignmentSyntax,
    IPlannedBitmapClamp
  >;
  /**
   * ADR-034: each written binary level or `~` whose operations are
   * whole-bitmap operations, each computed at its bitmap's width
   */
  readonly wholeBitmapOperations: ReadonlyMap<
    TExpression,
    IPlannedBitmapOperation
  >;
  /** ADR-034: each compound assignment to a whole bitmap, computed at its width */
  readonly wholeBitmapCompounds: ReadonlyMap<
    IAssignmentSyntax,
    IPlannedBitmapOperation
  >;
  /** ADR-007: each written range read of a float's bits, and its union */
  readonly floatBitReads: ReadonlyMap<TPostfixOpSyntax, IPlannedFloatBits>;
  /** ADR-007: each assignment target, and the union it writes a float's bits through (null: none) */
  readonly floatBitWrites: ReadonlyMap<TExpression, IPlannedFloatBits | null>;
  /** ADR-034: each assignment, and the bitmap field it writes (null: it writes none) */
  readonly bitmapFieldWrites: ReadonlyMap<
    IAssignmentSyntax,
    IBitmapFieldTarget | null
  >;
  /** ADR-049: each assignment, and how it is written atomically (null: it is not atomic) */
  readonly atomicForms: ReadonlyMap<IAssignmentSyntax, IPlannedAtomic | null>;
  /** ADR-049 (#1414): each read of an atomic value wider than the target's word, and its helper */
  readonly atomicLoads: ReadonlyMap<TAtomicReadSite, IPlannedAtomicLoad>;
  /**
   * ADR-029: each function that lands where its C type spells a number
   * another way than the place's, as it lands, and the function 2.3 writes
   * the name of in its place (`IFunctionForwarding`)
   */
  readonly functionForwarders: ReadonlyMap<
    TExpression,
    IPlannedForwardingFunction
  >;
  /**
   * ADR-029: each name a C++ run's overloads share that 2.1 found where C++
   * picks no function by its place, and the C type 2.3 casts it to, which
   * picks the one its place takes (`IFileTyping.pickedOverloads`)
   */
  readonly overloadPicks: ReadonlyMap<TExpression, string>;
  /**
   * ADR-029: the `#include` of the header that declares each forwarding
   * function the file's C names and another file's C defines
   * (`IForwardingHomeFacts.homeHeaders`)
   */
  readonly forwardingHomeHeaders: ReadonlyArray<string>;
  /** ADR-051: each written `safe_div`/`safe_mod` call, and how it is written */
  readonly safeDivisions: ReadonlyMap<TExpression, IPlannedSafeDivisionCall>;
  /** ADR-044: each written `+ - * / %` chain, and the overflow helpers it calls (null: none) */
  readonly overflowChains: ReadonlyMap<
    TExpression,
    IPlannedOverflowChain | null
  >;
  /**
   * #1175, #2768 review: each written `+ - * / %` chain 2.3 writes as its
   * value and no operation, and that value: 2.1's fold of a chain that calls
   * no overflow helper and is no whole-bitmap operation. Decided once, for
   * the chain's renderer and for the cast of an argument that holds it
   */
  readonly foldedChains: ReadonlyMap<TExpression, string>;
  /** ADR-044 (#2418): each written unary `-` that calls an overflow helper, and that helper */
  readonly overflowNegations: ReadonlyMap<
    TExpressionOf<"unary">,
    IPlannedOverflowHelper
  >;
  /**
   * ADR-044 (#2418, #2602): each written unary `-` over a bounded operand,
   * and how its exact value reduces into the operand's bounds
   */
  readonly boundedNegations: ReadonlyMap<
    TExpressionOf<"unary">,
    IPlannedLinkReduction
  >;
  /** ADR-044: each assignment, and the overflow helper it calls (null: none) */
  readonly compoundOverflows: ReadonlyMap<
    IAssignmentSyntax,
    IPlannedOverflowHelper | null
  >;
  /** #1081: how each slice write reads its source */
  readonly sliceSources: ReadonlyMap<IAssignmentSyntax, IPlannedSliceSource>;
  /** #1731: each assignment that writes one whole `string<N>`, and its capacity */
  readonly stringCopies: ReadonlyMap<IAssignmentSyntax, number>;
  /**
   * #1748: each `<-` of a string into one character of a `string<N>`, and
   * the value's form. ADR-045 makes `s[i]` a `string<1>`, so the string's
   * first character is what is written.
   */
  readonly characterWrites: ReadonlyMap<
    IAssignmentSyntax,
    IPlannedCharacterWrite
  >;
  /**
   * ADR-045: the form of each value written whole into a `string<N>` -- a
   * function's string initializer, and the value of each assignment in
   * `stringCopies` -- as `StringValueForm` decides it (#1257)
   */
  readonly stringValueForms: ReadonlyMap<TExpression, TStringValueForm>;
  /**
   * #2240: each substring part's length, keyed by its chain, folded once
   * here: E0922 has made every one a compile-time constant
   */
  readonly substringCounts: ReadonlyMap<TExpression, number>;
  /**
   * #2236: each struct initializer field value copied into its `string<N>`
   * field, by the field's capacity; its form is in `stringValueForms`
   */
  readonly stringFields: ReadonlyMap<TExpression, number>;
  /** #2207: whether the file copies a string, through `cnx_string_copy` */
  readonly stringCopyHelper: boolean;
  /**
   * #2110 (ADR-035): how many slots each fill-all fills, at every level of a
   * whole array's list. A fill whose size does not fold is absent.
   */
  readonly fillSizes: ReadonlyMap<TExpressionOf<"arrayInitializer">, number>;
  /**
   * Each struct initializer built before its statement, into a temporary
   * that is then its value: a C++ class with a constructor (#1534), or a
   * struct with a `string<N>` field copied in (#2236) or a string a bounded
   * array field is given (ADR-044). Render builds these, and a short-circuit
   * operand holding one is lowered to an `if`, from this one set.
   */
  readonly builtStructInitializers: ReadonlySet<
    TExpressionOf<"structInitializer">
  >;
  /**
   * C only: each array initializer holding a struct value that is not a
   * brace (a variable, a call, a built initializer). Each of its elements
   * names its index, `{[0] = a, [1] = b}`: cppcheck's MISRA addon counts a
   * struct value as the struct's first field, so `{a, b}` reads as a
   * partially initialized array (Rule 9.3) though C initializes every element.
   */
  readonly indexedLists: ReadonlySet<TExpressionOf<"arrayInitializer">>;
  /** #1782: each assignment that writes a whole array, and its copy's shape */
  readonly wholeArrayWrites: ReadonlyMap<
    IAssignmentSyntax,
    IPlannedWholeArrayWrite
  >;
  /**
   * #2602: each assignment whose target's type C cannot spell, and the holder
   * C writes it through
   */
  readonly unnamedPlaces: ReadonlyMap<IAssignmentSyntax, IPlannedUnnamedPlace>;
  /**
   * #2602: each assignment's value of a type C cannot spell, and the place it
   * is spelled from: its holder in C, the target's `decltype` in C++
   */
  readonly heldStructInitializers: ReadonlyMap<
    TExpressionOf<"structInitializer">,
    IPlannedUnnamedPlace
  >;
  /**
   * #1209, #2491: each declaration's initializer that is another array, and
   * how the declaration is copied into from it
   */
  readonly declarationCopies: ReadonlyMap<TExpression, IPlannedDeclarationCopy>;

  /**
   * MISRA 10.3 (#845): the C type a compound write to a narrow variable is
   * cast back to, for each write that is cast
   */
  readonly compoundCasts: ReadonlyMap<IAssignmentSyntax, string>;

  /**
   * ADR-004: the `uintN_t` and the address each byte-aligned write to a
   * write-only register member is written through, for each write that is
   * one memory access
   */
  readonly registerAccesses: ReadonlyMap<
    IAssignmentSyntax,
    IPlannedRegisterAccess
  >;
  /** #2483: each `<-` bit write whose value's bits 2.2 knows, and what it knows */
  readonly bitWriteValues: ReadonlyMap<IAssignmentSyntax, TPlannedBitValue>;
  /** #2483: each bit range read that the bit write it is the value of masks */
  readonly writerMaskedRanges: ReadonlySet<TPostfixOpSyntax>;
  /** ADR-044: every overflow helper the file calls, by the name 2.2 decided */
  readonly overflowHelpers: ReadonlyMap<string, IPlannedOverflowHelper>;
  /**
   * #1927: the C types the file's text uses, which decide `<stdint.h>`,
   * `<stdbool.h>` and `<stddef.h>`
   */
  readonly cTypes: ReadonlySet<string>;
  /** The type each value is rendered against; a value not listed has none */
  readonly expectedTypes: ReadonlyMap<TExpression, IPlannedExpectedType>;
  /**
   * MISRA 10.3: each written postfix or literal value, and the promoted
   * reads in it 2.3 casts or compares, by the index of its typer step (a
   * character literal is step 0) -- empty when it has none
   */
  readonly narrowings: ReadonlyMap<
    TExpression,
    ReadonlyMap<number, TPlannedNarrowing>
  >;
  /** ADR-014: how each written struct initializer is written */
  readonly structInitializers: ReadonlyMap<
    TExpressionOf<"structInitializer">,
    TStructInitializerForm
  >;
  /**
   * #1209: each call to a function returning a `string<N>` or an array, by
   * its call operation, with the return type whose buffer the caller fills
   */
  readonly bufferCalls: ReadonlyMap<TPostfixOpSyntax, TType>;
  /**
   * #1209 (owner ruling): the buffer calls a declaration of the return type
   * stands for whole, which fill the declared variable in place. Nothing it
   * reads can be the variable, which is defined once its declaration closes;
   * an assignment's target can be, so an assignment fills a temporary.
   */
  readonly inPlaceCalls: ReadonlySet<TPostfixOpSyntax>;
  /** #1209: each value a `string<N>` function returns into its caller's buffer */
  readonly stringReturns: ReadonlyMap<TExpression, number>;
  /** #1209: each value an array function returns, and its copy into the caller's buffer */
  readonly arrayReturns: ReadonlyMap<TExpression, IPlannedWholeArrayWrite>;
  /**
   * #2332: each `&&`/`||` operand after the first that holds a struct
   * initializer built before its statement -- or a call filling a buffer
   * (#1209) -- so it is built only when the operand runs
   */
  readonly lazyOperands: ReadonlySet<TExpression>;
  /** #2332: the same for `?:`, by what each branch sets (#1209: or fills) */
  readonly lazyTernaries: ReadonlyMap<
    TExpressionOf<"ternary">,
    TPlannedLazyTernary
  >;

  /** What the file's text costs: its system includes, helpers and requirements */
  readonly emission: IEmissionPlan;
  /** What 2.2 set up for the file, which 2.3 starts from instead of 2.2's leftovers */
  readonly setup: IFileSetup;
  /** What 2.3 captures the file's header from */
  readonly header: IHeaderSetup;
}

export default IFilePlan;
