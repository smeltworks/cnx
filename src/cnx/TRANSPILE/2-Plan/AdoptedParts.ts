/**
 * What the home of a scope takes at the head of its C for the later parts
 * written into it (ADR-016, #2275): each later part's file's own header and
 * includes, and the helpers its file planned.
 *
 * A later part's file plans as one file, so the home takes that file's whole
 * head, the part of it the file's other declarations asked for included.
 */
import { dirname } from "node:path";
import type IAdoptedParts from "../../types/IAdoptedParts";
import type IProgram from "../../types/IProgram";
import type TRunFacts from "../../PARSE/2-Parse/types/TRunFacts";
import FileFacts from "../../utils/FileFacts";
import IncludePath from "../../utils/IncludePath";
import ScopeHome from "../../utils/ScopeHome";
import type IFilePlan from "./types/IFilePlan";

class AdoptedParts {
  /**
   * Each home's adopted parts, by the home's source path. Only a home that is
   * planned in this run is listed, and its later parts are in the order 1.1
   * reached their files.
   */
  static byHome(
    plans: ReadonlyMap<string, IFilePlan>,
    program: IProgram,
    discovery: TRunFacts,
  ): ReadonlyMap<string, IAdoptedParts> {
    const laterFilesByHome = new Map<string, string[]>();
    for (const sourceFile of AdoptedParts.inReachOrder(plans, discovery)) {
      const plan = plans.get(sourceFile);
      if (plan === undefined) continue;
      const homes = new Set(
        plan.program.declarations.flatMap((entry) => {
          const home = ScopeHome.movedTo(
            program,
            sourceFile,
            entry.declaration,
          );
          return home !== null && plans.has(home) ? [home] : [];
        }),
      );
      for (const home of homes) {
        const later = laterFilesByHome.get(home) ?? [];
        later.push(sourceFile);
        laterFilesByHome.set(home, later);
      }
    }

    const adopted = new Map<string, IAdoptedParts>();
    for (const [home, laterFiles] of laterFilesByHome) {
      adopted.set(home, AdoptedParts.of(home, laterFiles, plans, discovery));
    }
    return adopted;
  }

  /** The planned files in the order 1.1 reached them, then any it did not list */
  private static inReachOrder(
    plans: ReadonlyMap<string, IFilePlan>,
    discovery: TRunFacts,
  ): string[] {
    const reached = discovery.reachOrder.filter((file) => plans.has(file));
    const listed = new Set(reached);
    return [
      ...reached,
      ...[...plans.keys()].filter((file) => !listed.has(file)),
    ];
  }

  private static of(
    home: string,
    laterFiles: readonly string[],
    plans: ReadonlyMap<string, IFilePlan>,
    discovery: TRunFacts,
  ): IAdoptedParts {
    const homePlan = plans.get(home);
    const homeDirectory = dirname(FileFacts.outputsOf(discovery, home).source);
    const written = new Set<string>(homePlan?.includeDirectives ?? []);
    if (homePlan !== undefined && homePlan.selfInclude !== null) {
      written.add(`#include "${homePlan.selfInclude}"`);
    }
    const includeLines: string[] = [];
    const add = (line: string): void => {
      if (written.has(line)) return;
      written.add(line);
      includeLines.push(line);
    };
    const later = laterFiles.flatMap((file) => {
      const plan = plans.get(file);
      return plan === undefined ? [] : [{ file, plan }];
    });
    for (const { file, plan } of later) {
      for (const line of plan.includeDirectives) add(line);
      if (plan.selfInclude !== null) {
        const header = FileFacts.outputsOf(discovery, file).header;
        add(`#include "${IncludePath.relative(homeDirectory, header)}"`);
      }
    }
    return { includeLines, emission: later.map(({ plan }) => plan.emission) };
  }
}

export default AdoptedParts;
