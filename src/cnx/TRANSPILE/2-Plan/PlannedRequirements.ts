import invariant from "../../utils/invariant";
import RequirementSites from "../../utils/RequirementSites";
import ReservedCnxName from "../../utils/ReservedCnxName";
import type IRequirementSite from "../../types/IRequirementSite";
import type TDeferredSiteKey from "../../types/TDeferredSiteKey";
import type TIncludeHeader from "../../types/TIncludeHeader";
import type IPlannedSafeDivision from "../../types/IPlannedSafeDivision";
import type IPlannedOverflowHelper from "../../types/IPlannedOverflowHelper";
import type IPlannedAtomicLoad from "../../types/IPlannedAtomicLoad";
import type IPlannedForwardingFunction from "../../types/IPlannedForwardingFunction";

/**
 * #1991: what one file's plan requires -- its headers, helpers and deferred
 * forms, with the sites that asked (#1143) -- collected while 2.2 plans the
 * file and read once, to build its emission plan. `planFile` makes one per
 * file, so 2.2 writes no shared state for it and nothing outlives the file.
 *
 * The sites are attribution only: the banner and the file result list them,
 * and no decision reads one (#1928, #1997).
 */
class PlannedRequirements {
  private readonly headers = new Set<TIncludeHeader>();
  private readonly sites = new Map<TDeferredSiteKey, IRequirementSite[]>();
  private readonly castHelperKeys = new Set<string>();
  private readonly safeDivisionHelpers = new Map<
    string,
    IPlannedSafeDivision
  >();
  private readonly plannedOverflowHelpers = new Map<
    string,
    IPlannedOverflowHelper
  >();
  private readonly lengthHelperNames = new Set<string>();
  private enumClampRead = false;
  private readonly enumFieldClampTypes = new Set<string>();
  private readonly enumRunTables = new Map<string, readonly number[]>();
  private readonly plannedAtomicLoads = new Map<string, IPlannedAtomicLoad>();
  private readonly plannedForwardingFunctions: IPlannedForwardingFunction[] =
    [];
  private wideAtomicStore = false;
  private ldrexStrexLoop = false;
  private compareExchangeLoop = false;
  private wideCompareExchangeLoop = false;
  private readonly sourcePath: string;

  constructor(sourcePath: string) {
    this.sourcePath = sourcePath;
  }

  /**
   * The one sink for a header or deferred emission the plan needs. Only the
   * two whose plan blocks carry sites record one: "isr" carries none.
   */
  require(header: TIncludeHeader, line: number | null = null): void {
    if (header === "irq_wrappers" || header === "float_static_assert") {
      this.noteSite(header, line);
    }
    this.headers.add(header);
  }

  requires(header: TIncludeHeader): boolean {
    return this.headers.has(header);
  }

  /**
   * #1668: a single-evaluation saturating cast's helper. It uses the limit
   * macros, so it needs `<limits.h>` exactly as the inline form does.
   */
  castHelper(sourceType: string, targetType: string): void {
    this.castHelperKeys.add(`${sourceType}_${targetType}`);
    this.require("limits");
  }

  /** ADR-051: a safe_div/safe_mod helper, keyed by its name */
  safeDivision(helper: IPlannedSafeDivision): void {
    const planned = this.safeDivisionHelpers.get(helper.name);
    // Every call with the helper's name shares its one body (#1790 review),
    // the helpers it reduces and narrows through included (#2602)
    invariant(
      planned === undefined ||
        (planned.inner === helper.inner &&
          planned.reduction?.helper === helper.reduction?.helper &&
          planned.reduction?.ofOperands === helper.reduction?.ofOperands &&
          planned.narrowing === helper.narrowing),
      `${helper.name} is planned with one body`,
    );
    this.safeDivisionHelpers.set(helper.name, helper);
  }

  /** ADR-044: an overflow helper, keyed by the name 2.2 decided (#1790 review) */
  overflowHelper(helper: IPlannedOverflowHelper): void {
    this.plannedOverflowHelpers.set(helper.name, helper);
  }

  /**
   * ADR-034 (#2583): a value is clamped into the enum `enumCName`, through
   * the clamp helper, which reads the enum's run table: each run's first and
   * last value, flattened
   */
  noteEnumClamp(
    enumCName: string,
    runs: readonly { first: number; last: number }[],
  ): string {
    this.enumClampRead = true;
    this.enumRunTables.set(
      enumCName,
      runs.flatMap((run) => [run.first, run.last]),
    );
    return ReservedCnxName.enumRunsTable(enumCName);
  }

  /**
   * ADR-034 (#2583): a run-time value written to a whole bitmap is clamped
   * field by field, through the helper for its backing type (`"u8"`), which
   * calls the clamp helper
   */
  noteEnumFieldClamp(backingType: string): void {
    this.enumFieldClampTypes.add(backingType);
  }

  /** ADR-058: a runtime integer length's helper, `"cnx_value_bit_length"` */
  lengthHelper(name: string): void {
    this.lengthHelperNames.add(name);
  }

  /** #1997: an LDREX/STREX loop, whose site the requirement carries */
  noteLdrexStrexLoop(): void {
    this.ldrexStrexLoop = true;
    this.noteSite("ldrex_strex_loop", null);
  }

  /**
   * #1789: a GNU `__atomic` compare-exchange loop, whose site the requirement
   * carries. `wide`: its type is wider than the target's word, so the
   * compiler calls libatomic for it.
   */
  noteCompareExchangeLoop(wide: boolean): void {
    this.compareExchangeLoop = true;
    this.noteSite("compare_exchange_loop", null);
    if (wide) {
      this.wideCompareExchangeLoop = true;
      this.noteSite("wide_compare_exchange_loop", null);
    }
  }

  /**
   * ADR-049 (#1414): a load of an atomic value wider than the target's word,
   * through its helper. Masked, it needs the IRQ wrappers; otherwise it is a
   * GNU `__atomic_load`, whose site the requirement carries.
   */
  atomicLoad(load: IPlannedAtomicLoad, line: number): void {
    this.plannedAtomicLoads.set(load.helper, load);
    if (load.masked) {
      this.require("irq_wrappers", line);
    } else {
      this.noteSite("wide_atomic_load", line);
    }
  }

  /**
   * ADR-029: a function cnx writes in the type a place takes, once for each
   * value it stands for. `EmissionPlan` keeps one of a name for each C that
   * defines it.
   */
  forwardingFunction(planned: IPlannedForwardingFunction): void {
    this.plannedForwardingFunctions.push(planned);
  }

  get forwardingFunctions(): readonly IPlannedForwardingFunction[] {
    return this.plannedForwardingFunctions;
  }

  /**
   * ADR-049 (#1414): a store wider than the target's word on a target that
   * cannot mask interrupts: a compare-exchange retry loop, which the
   * compiler makes through libatomic
   */
  noteWideAtomicStore(line: number): void {
    this.wideAtomicStore = true;
    this.noteSite("wide_atomic_store", line);
  }

  get atomicLoads(): ReadonlyMap<string, IPlannedAtomicLoad> {
    return this.plannedAtomicLoads;
  }

  get emitsWideAtomicStore(): boolean {
    return this.wideAtomicStore;
  }

  get castHelpers(): ReadonlySet<string> {
    return this.castHelperKeys;
  }

  get emitsEnumClampHelper(): boolean {
    return this.enumClampRead;
  }

  get enumFieldClamps(): ReadonlySet<string> {
    return this.enumFieldClampTypes;
  }

  /** Each clamped enum's C name to its run table's values */
  get enumRuns(): ReadonlyMap<string, readonly number[]> {
    return this.enumRunTables;
  }

  get lengthHelpers(): ReadonlySet<string> {
    return this.lengthHelperNames;
  }

  get safeDivisions(): ReadonlyMap<string, IPlannedSafeDivision> {
    return this.safeDivisionHelpers;
  }

  get overflowHelpers(): ReadonlyMap<string, IPlannedOverflowHelper> {
    return this.plannedOverflowHelpers;
  }

  get emitsCompareExchangeLoop(): boolean {
    return this.compareExchangeLoop;
  }

  get emitsWideCompareExchangeLoop(): boolean {
    return this.wideCompareExchangeLoop;
  }

  get emitsLdrexStrexLoop(): boolean {
    return this.ldrexStrexLoop;
  }

  sitesOf(key: TDeferredSiteKey): readonly IRequirementSite[] {
    return this.sites.get(key) ?? [];
  }

  private noteSite(key: TDeferredSiteKey, line: number | null): void {
    RequirementSites.accumulate(this.sites, key, [
      { sourcePath: this.sourcePath, line },
    ]);
  }
}

export default PlannedRequirements;
