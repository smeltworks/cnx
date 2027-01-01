/**
 * 2.2's options for one file, read off 2.1's artifact (#1991): the host
 * hands 2.2 what 2.1 returned and decides nothing in between.
 */
import type IAnalysis from "../1-Analyze/types/IAnalysis";
import type IFileIncludes from "../../PARSE/1-Discover/types/IFileIncludes";
import type IFunctionForwarding from "../../types/IFunctionForwarding";
import type IHeaderIncludePlan from "../../types/IHeaderIncludePlan";
import type IPublicInterfacePlan from "../../types/IPublicInterfacePlan";
import type IProgram from "../../types/IProgram";
import type IResolvedSymbols from "../../types/IResolvedSymbols";
import type TSymbol from "../../types/symbols/TSymbol";
import invariant from "../../utils/invariant";
import FileFacts from "../../utils/FileFacts";
import type ICodeGeneratorOptions from "../types/ICodeGeneratorOptions";
import ForwardingFunctionTypes from "./ForwardingFunctionTypes";
import ForwardingHomes from "./ForwardingHomes";
import HeaderIncludes from "./HeaderIncludes";
import HeaderUserIncludes from "./HeaderUserIncludes";
import PublicInterface from "./PublicInterface";
import ScopeHomePlan from "./ScopeHomePlan";

class PlanOptions {
  static of(sourcePath: string, analysis: IAnalysis): ICodeGeneratorOptions {
    const program = analysis.program;
    const discovery = analysis.discovery;
    const symbolInfo = FileFacts.symbolsFor(program, sourcePath);
    const target = program.target();
    invariant(
      target.kind === "resolved",
      "Stage 3b halts a run whose target did not resolve",
    );
    const includes = FileFacts.includesOf(discovery, sourcePath);
    const outputs = FileFacts.outputsOf(discovery, sourcePath);
    const view = program.symbolTableFor(sourcePath);
    // #1515: decided by the rule's owner, once per file, and read by every
    // later site. 1.3 Declare used to answer whether the file writes a
    // header, which put an emission decision in the parse layer. Which
    // declarations the file makes public is 1.4's answer, read here.
    const plans = new Map<string, IPublicInterfacePlan>();
    const planOf = (file: string): IPublicInterfacePlan => {
      const known = plans.get(file);
      if (known !== undefined) return known;
      // #2275: a later part's public signature can name a private type this
      // earlier file declares, so this file's header is planned with the
      // exports of the later parts that can see it.
      const laterPartExports = program
        .laterPartFilesOf(file)
        .filter((part) => analysis.files.has(part))
        .flatMap((part) => program.exportsOf(part).declarations);
      const plan = PublicInterface.planFor(
        program.symbolsInFile(file),
        program.exportsOf(file),
        (cName) => program.structRankOf(cName),
        laterPartExports,
      );
      plans.set(file, plan);
      return plan;
    };
    const publicInterface = planOf(sourcePath);
    const writesHeader = (file: string): boolean => planOf(file).exists;
    const declaredByHeader = (cName: string): boolean => {
      const symbol = program.symbolByCName(cName);
      return (
        symbol !== undefined &&
        analysis.files.has(symbol.sourceFile) &&
        planOf(symbol.sourceFile).declaredCNames.has(cName)
      );
    };
    // ADR-029: the forwarding functions more than one C of the run names,
    // each defined by its home, whose header declares it
    const forwardingHomes = ForwardingHomes.factsOf(
      sourcePath,
      ForwardingHomes.of(analysis),
      analysis,
      writesHeader,
    );
    return {
      program,
      debugMode: discovery.run.debugMode,
      targetDescription: target.description,
      sourcePath,
      declaredByHeader,
      symbolInfo,
      selfInclude: outputs.selfInclude,
      includeRewrites: includes.includeRewrites,
      includeKinds: includes.kinds,
      scopeHomes: ScopeHomePlan.factsOf(sourcePath, analysis, writesHeader),
      forwardingHomes,
      header: {
        anchor: discovery.anchor,
        includes: discovery.includes,
        ownIncludes: includes,
        publicInterface,
        headerIncludes: PlanOptions.headerIncludesOf(
          publicInterface.declares,
          includes,
          ScopeHomePlan.earlierPartHeaders(sourcePath, analysis, writesHeader),
          view,
          program,
          forwardingHomes.declared,
        ),
        forwardingFunctions: forwardingHomes.declared,
      },
    };
  }

  /**
   * The header's includes, decided with what it declares. 2.3 used to ask
   * both questions while it captured the header.
   */
  private static headerIncludesOf(
    declares: readonly TSymbol[],
    ownIncludes: IFileIncludes,
    earlierPartHeaders: readonly string[],
    view: IResolvedSymbols,
    program: IProgram,
    forwardingFunctions: ReadonlyArray<IFunctionForwarding>,
  ): IHeaderIncludePlan {
    // #424: the header names a macro or a type that only the source's C
    // includes declare, so it carries them. ADR-029: a forwarding function
    // it declares repeats a C header's types, its place's or its callee's.
    const cHeadersIncluded =
      forwardingFunctions.length > 0 ||
      HeaderUserIncludes.needed(declares, view, program);
    // #2275: the earlier parts of the file's scopes follow its own includes,
    // as if the file had included them
    const cnxIncludes = [...ownIncludes.userIncludes, ...earlierPartHeaders];
    const userIncludes = cHeadersIncluded
      ? [...cnxIncludes, ...ownIncludes.cHeaderIncludes]
      : cnxIncludes;
    return Object.freeze({
      cHeadersIncluded,
      userIncludes: Object.freeze(userIncludes),
      // #1517: 2.2 Plan decides; the header generator prints
      systemIncludes: Object.freeze(
        HeaderIncludes.decide(
          declares,
          userIncludes,
          forwardingFunctions.flatMap((forwarding) => [
            ...ForwardingFunctionTypes.declared(forwarding),
          ]),
        ),
      ),
    });
  }
}

export default PlanOptions;
