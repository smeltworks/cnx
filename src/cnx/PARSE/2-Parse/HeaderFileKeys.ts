import { resolve } from "node:path";

import type IDiscoveredFile from "../1-Discover/types/IDiscoveredFile";

/**
 * One key per header file, the one 1.2 reads a header's text under: what
 * `HeaderSources` settles a header by, and what `HeaderMacroDumps` finds a
 * header's macro slice by. Deriving a key settles nothing, so a stage that
 * may not settle header sources may still ask it.
 */
class HeaderFileKeys {
  /**
   * One key per header file, however it is spelled: a symlinked directory
   * names one file twice, and under `#pragma once` the compile opens it under
   * only the first spelling
   */
  static keyOf(path: string, real: ReadonlyMap<string, string>): string {
    return real.get(resolve(path)) ?? resolve(path);
  }

  /** Each walked header's resolved path, and the real path 1.1 found it at */
  static realPaths(
    headers: readonly IDiscoveredFile[],
  ): ReadonlyMap<string, string> {
    return new Map(
      headers.map((file) => [
        resolve(file.path),
        file.realPath ?? resolve(file.path),
      ]),
    );
  }

  /**
   * `content`, a unit's text by header, less each of `files`: a header and a
   * file are one when their keys are, however each is spelled
   */
  static without(
    content: ReadonlyMap<string, string>,
    files: readonly string[],
    real: ReadonlyMap<string, string>,
  ): Map<string, string> {
    const dropped = new Set(
      files.map((file) => HeaderFileKeys.keyOf(file, real)),
    );
    return new Map(
      [...content].filter(
        ([path]) => !dropped.has(HeaderFileKeys.keyOf(path, real)),
      ),
    );
  }

  /**
   * The preprocessor names a header by the path it found it along; the walk,
   * by the one it resolved. Both name the same file, and two spellings of it
   * (`"dev.h"`, `"../lib/dev.h"`) are one file's lines.
   */
  static resolvedKeys(
    slices: ReadonlyMap<string, string> | null,
    real: ReadonlyMap<string, string>,
  ): ReadonlyMap<string, string> {
    const resolved = new Map<string, string>();
    for (const [path, text] of slices ?? []) {
      const key = HeaderFileKeys.keyOf(path, real);
      const earlier = resolved.get(key);
      resolved.set(key, earlier === undefined ? text : `${earlier}\n${text}`);
    }
    return resolved;
  }
}

export default HeaderFileKeys;
