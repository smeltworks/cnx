import type IForkPolicyPlace from "../types/IForkPolicyPlace";
import type IForkPolicyReading from "../types/IForkPolicyReading";
import type IForkTrustOutcome from "../types/IForkTrustOutcome";
import type TForkTrustMode from "../types/TForkTrustMode";
import Repo from "../utils/Repo";
import ToolProcess from "../utils/ToolProcess";

/**
 * Issue #2856: a fork's pull request runs its own copy of the workflow file,
 * so `runs-on:` and every job's `if:` guard are attacker-controlled text. No
 * edit to those files closes that -- a fork can add a new workflow file too.
 * The boundary GitHub gives at the repository and organization is the fork-PR
 * workflow approval policy: with `all_external_contributors` no run from an
 * external contributor starts until a maintainer approves it, so an edited
 * `runs-on:` schedules no job on the repository's persistent self-hosted
 * runners. `first_time_contributors` (the setting before this check existed)
 * lets every returning fork contributor run without approval.
 */
class ForkTrust {
  /**
   * GitHub's strictest policy: every workflow run from a pull request opened
   * by an external contributor waits for a maintainer's approval. A run that
   * is waiting has scheduled no job, so it reaches no runner.
   */
  static readonly REQUIRED_POLICY = "all_external_contributors";

  /** What the entry accepts as its argument. */
  static readonly MODES: readonly TForkTrustMode[] = ["check", "apply"];

  /**
   * The organization's default first, then this repository's own setting,
   * which overrides it. A repo without an override inherits the org's, so
   * both must hold: the org entry protects repositories created later, and
   * the repository entry is the one that governs this one today.
   */
  static places(): IForkPolicyPlace[] {
    const suffix = "actions/permissions/fork-pr-contributor-approval";
    return [
      {
        name: `organization ${Repo.OWNER}`,
        path: `orgs/${Repo.OWNER}/${suffix}`,
      },
      {
        name: `repository ${Repo.slug()}`,
        path: `repos/${Repo.slug()}/${suffix}`,
      },
    ];
  }

  /** Whether a reported policy holds every fork workflow for approval. */
  static held(policy: string | undefined): boolean {
    return policy === ForkTrust.REQUIRED_POLICY;
  }

  /** The mode named on the command line, or undefined when it is not one. */
  static mode(arg: string | undefined): TForkTrustMode | undefined {
    const mode = arg ?? "check";
    return ForkTrust.MODES.find((known) => known === mode);
  }

  /** Reads one place's policy through the authenticated gh CLI. */
  static read(place: IForkPolicyPlace): IForkPolicyReading {
    const raw = ToolProcess.outputOf("gh", ["api", place.path]);
    const parsed = JSON.parse(raw) as { approval_policy?: unknown };
    const policy =
      typeof parsed.approval_policy === "string"
        ? parsed.approval_policy
        : undefined;
    return { place, policy };
  }

  /** Reads every place. Writes nothing. */
  static check(): IForkPolicyReading[] {
    return ForkTrust.places().map((place) => ForkTrust.read(place));
  }

  /** The places whose policy is not the required one. */
  static open(readings: readonly IForkPolicyReading[]): IForkPolicyReading[] {
    return readings.filter((reading) => !ForkTrust.held(reading.policy));
  }

  /**
   * Sets every place that does not hold the required policy, then reads them
   * all back. Idempotent: a place already at the required policy is untouched.
   */
  static apply(): IForkPolicyReading[] {
    for (const reading of ForkTrust.check()) {
      if (ForkTrust.held(reading.policy)) continue;
      ToolProcess.outputOf("gh", [
        "api",
        "-X",
        "PUT",
        reading.place.path,
        "-f",
        `approval_policy=${ForkTrust.REQUIRED_POLICY}`,
      ]);
    }
    return ForkTrust.check();
  }

  /**
   * Reads or sets according to `mode`, and decides the exit code once from
   * the readings it returns: 1 while any place is open, 0 when all hold.
   */
  static run(mode: TForkTrustMode): IForkTrustOutcome {
    const readings = mode === "apply" ? ForkTrust.apply() : ForkTrust.check();
    const open = ForkTrust.open(readings);
    return { readings, open, exitCode: open.length === 0 ? 0 : 1 };
  }

  /** A reported policy as the report prints it. */
  static describe(policy: string | undefined): string {
    return policy ?? "(none reported)";
  }
}

export default ForkTrust;
