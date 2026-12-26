import { join } from "node:path";

import * as prettier from "prettier";

/**
 * Prettier, as `prettier --write` runs it on one file of a repository.
 *
 * Nothing that the repository's configuration says is said here, the plugin
 * least of all. A check that names the plugin itself stays green when
 * `.prettierrc` no longer does, and Prettier then leaves every .cnx file out.
 */
class ConfiguredFormatter {
  private readonly path: string;

  constructor(
    private readonly rootDir: string,
    file: string,
    private readonly options: prettier.Options = {},
  ) {
    this.path = join(rootDir, file);
  }

  /** Whether an ignore file makes Prettier leave the file out. */
  async isIgnored(): Promise<boolean> {
    const { ignored } = await prettier.getFileInfo(this.path, {
      ignorePath: [".gitignore", ".prettierignore"].map((name) =>
        join(this.rootDir, name),
      ),
      resolveConfig: false,
    });
    return ignored;
  }

  /** Formats a text as if it were what the file holds. */
  async format(text: string): Promise<string> {
    const configuration = await prettier.resolveConfig(this.path, {
      editorconfig: true,
    });
    if (configuration?.plugins === undefined) {
      throw new Error(
        "Prettier has no plugin for this file. The settings nearest to it have " +
          "to name one, as .prettierrc at the root does.",
      );
    }
    return prettier.format(text, {
      ...configuration,
      ...this.options,
      filepath: this.path,
    });
  }
}

export default ConfiguredFormatter;
