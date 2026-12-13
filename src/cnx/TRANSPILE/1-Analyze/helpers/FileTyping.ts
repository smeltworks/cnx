import Evaluations from "./Evaluations";
import ValuePositions from "./ValuePositions";
import ConstantFold from "../../../utils/ConstantFold";
import SubscriptWidth from "../../../utils/SubscriptWidth";
import type IConstantEnvironment from "../../../utils/types/IConstantEnvironment";
import type IAnalysisContext from "../types/IAnalysisContext";
import type IEvaluation from "../../../types/IEvaluation";
import type IEvaluations from "../../../types/IEvaluations";
import type IValuePositions from "../../../types/IValuePositions";
import type IProgramSyntax from "../../../types/syntax/IProgramSyntax";
import type TExpression from "../../../types/syntax/TExpression";

/**
 * #1754: one file's typing in 2.1 -- the walk that places every value, then
 * the evaluations every operation runs at, and the subscript lengths that
 * fold -- each decided once, the first
 * time a step asks for it, so an earlier step's error stops the file before
 * either. The walk types with evaluations of its own, which decide an
 * operation it reads; `evaluations()` reuses those rather than deciding them
 * again (#1754 review).
 */
class FileTyping {
  /** The operations the walk decided when it read them */
  private readonly decidedInWalk = new Map<TExpression, IEvaluation>();
  /** Each operation a modifier cast encloses (#2732), read once */
  private readonly casts: ReturnType<typeof Evaluations.enclosingCasts>;
  private walked: IValuePositions | null = null;
  private decided: IEvaluations | null = null;
  private folded: ReadonlyMap<TExpression, number> | null = null;
  /** The caller's context, with no evaluations: 2.1 decides them here */
  private readonly undecided: IAnalysisContext;
  /** The file's constants, which the walk's evaluations and the rest fold with */
  private readonly environment: IConstantEnvironment;
  /** What every step after the walk types with */
  readonly context: IAnalysisContext;

  constructor(
    private readonly program: IProgramSyntax,
    context: IAnalysisContext,
  ) {
    this.undecided = { ...context, evaluations: null };
    this.casts = Evaluations.enclosingCasts(program);
    this.environment = ConstantFold.environment(
      context.program,
      context.sourceFile,
    );
    const evaluations = (): IEvaluations => this.evaluations();
    this.context = {
      ...this.undecided,
      get evaluations(): IEvaluations {
        return evaluations();
      },
    };
  }

  /** Where every value lands: walked once, the first time a step asks */
  positions(): IValuePositions {
    this.walked ??= ValuePositions.of(this.program, {
      ...this.undecided,
      evaluations: Evaluations.whileWalking(
        this.undecided,
        this.decidedInWalk,
        this.casts,
        this.environment,
      ),
    });
    return this.walked;
  }

  /** The type every operation runs at: decided once, after the walk */
  evaluations(): IEvaluations {
    this.decided ??= Evaluations.of(
      this.program,
      this.positions(),
      this.undecided,
      this.decidedInWalk,
      this.casts,
      this.environment,
    );
    return this.decided;
  }

  /**
   * Each subscript length that folds: folded once, the first time a step
   * asks (third review of #2604)
   */
  subscriptWidths(): ReadonlyMap<TExpression, number> {
    this.folded ??= SubscriptWidth.ofProgram(this.program, this.undecided);
    return this.folded;
  }
}

export default FileTyping;
