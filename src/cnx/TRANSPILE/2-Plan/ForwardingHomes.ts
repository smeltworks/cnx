import { dirname } from "node:path";
import type IAnalysis from "../1-Analyze/types/IAnalysis";
import type IFunctionForwarding from "../../types/IFunctionForwarding";
import FileFacts from "../../utils/FileFacts";
import invariant from "../../utils/invariant";
import type IForwardingHomeFacts from "../types/IForwardingHomeFacts";
import HoldingFile from "./HoldingFile";
import ScopeHomePlan from "./ScopeHomePlan";
import type IForwardingHome from "./types/IForwardingHome";

/**
 * ADR-029: which C of the run defines a function cnx writes to call another
 * through (`IFunctionForwarding`), where more than one C names it.
 *
 * The function stands for the one it calls, so a place that holds it is
 * compared with it: what one file registers, another removes by naming the
 * same function. That needs one address, so one definition. A function a
 * single C names is `static` there. One that several name has external
 * linkage and a home: the first file whose C names it, in the order the run
 * reaches its files, which is the rule a scope's home follows (ADR-016). The
 * home's header declares it, once for the program (MISRA C:2012 Rule 8.5),
 * and each other file that names it includes that header.
 *
 * A run of one source writes that source alone, and sees no other C that
 * names the function: it is `static` there, as a later part of a scope
 * stays in its own file (`ScopeHomePlan.homesOf`).
 *
 * A home writes a header. The run reaches a file after the files it
 * includes, so the first of several is one that another file includes, and
 * such a file makes something public or passes its includes on (E0520).
 */
class ForwardingHomes {
  /**
   * By C name, in name order: each forwarding function more than one C of
   * the run names, with the files that name it
   */
  static of(analysis: IAnalysis): ReadonlyMap<string, IForwardingHome> {
    const named = new Map<
      string,
      { forwarding: IFunctionForwarding; files: Set<string> }
    >();
    for (const [sourcePath, file] of analysis.files) {
      const typing = file.typing;
      invariant(typing !== null, "2.1 hands 2.2 the typing of every file");
      const homes = HoldingFile.homesByScopePath(
        ScopeHomePlan.homesOf(sourcePath, analysis),
        analysis.program,
      );
      for (const [value, forwarding] of typing.forwardedFunctions) {
        const held = named.get(forwarding.name) ?? {
          forwarding,
          files: new Set<string>(),
        };
        held.files.add(
          HoldingFile.of(value, sourcePath, analysis.program, homes),
        );
        named.set(forwarding.name, held);
      }
    }
    const shared = [...named.values()]
      .filter((each) => each.files.size > 1)
      .sort((a, b) => a.forwarding.name.localeCompare(b.forwarding.name));
    return new Map(
      shared.map(({ forwarding, files }) => [
        forwarding.name,
        {
          forwarding,
          namedIn: [...files].sort(
            (a, b) =>
              ScopeHomePlan.reachPositionOf(a, analysis) -
              ScopeHomePlan.reachPositionOf(b, analysis),
          ),
        },
      ]),
    );
  }

  /**
   * What `sourcePath`'s plan reads of the run's shared forwarding functions
   *
   * @param writesHeader whether a file writes a header; a home does
   */
  static factsOf(
    sourcePath: string,
    shared: ReadonlyMap<string, IForwardingHome>,
    analysis: IAnalysis,
    writesHeader: (file: string) => boolean,
  ): IForwardingHomeFacts {
    const homes = new Map<string, string>();
    const declared: IFunctionForwarding[] = [];
    const others = new Set<string>();
    for (const [name, { forwarding, namedIn }] of shared) {
      const [home] = namedIn;
      invariant(
        writesHeader(home),
        `the home of a forwarding function writes the header that declares it (${home})`,
      );
      homes.set(name, home);
      if (home === sourcePath) {
        declared.push(forwarding);
      } else if (namedIn.includes(sourcePath)) {
        others.add(home);
      }
    }
    const own = FileFacts.outputsOf(analysis.discovery, sourcePath);
    return {
      homes,
      declared,
      homeHeaders: ScopeHomePlan.headersOf(
        sourcePath,
        analysis,
        [...others],
        dirname(own.source),
        writesHeader,
      ),
    };
  }
}

export default ForwardingHomes;
