import type IForeignSymbols from "../types/IForeignSymbols";

/** A program with no headers behind it, for tests that vary one field. */
const noForeignSymbols: IForeignSymbols = {
  c: [],
  cpp: [],
  opaqueTypedefs: new Set<string>(),
  typedefToTag: new Map<string, string>(),
  macros: new Map(),
  macrosUnread: new Set<string>(),
  visibleMacros: new Map(),
  headerTexts: new Map(),
  memberMacros: new Map(),
  macroNames: new Set<string>(),
  integerTypes: new Map<string, string>(),
  disputedHeaders: new Set<string>(),
  unreadDimensions: new Map(),
  structTagsWithBodies: new Set<string>(),
};

export default noForeignSymbols;
