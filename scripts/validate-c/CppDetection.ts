/**
 * Whether a generated `.c` file needs C++ mode in cppcheck and clang-tidy
 * (simplified from test-utils.ts TestUtils.requiresCpp14).
 *
 * Intentionally simplified -- these patterns only determine which cppcheck/
 * clang-tidy mode to use. A false negative (C++ file analyzed as C) causes
 * cppcheck to handle it gracefully, so full transpiler-level detection
 * (constructor patterns, detectCppSyntax) is not needed here.
 */

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const CPP_FEATURE_PATTERNS = [
  /\b(static_cast|reinterpret_cast|const_cast|dynamic_cast)\s*</,
  /\b(?!string\b)\w+<[^;=<>]+>/,
  /\w+::\w+/,
];

const CPP_HEADER_PATTERNS = [
  /\bclass\s+\w+/,
  /\bnamespace\s+\w+/,
  /\btemplate\s*</,
  /\bpublic\s*:/,
  /\bprivate\s*:/,
  /\bprotected\s*:/,
];

class CppDetection {
  static requiresCpp(cFile: string): boolean {
    try {
      const code = readFileSync(cFile, "utf-8");
      if (CppDetection.hasCppFeatures(code)) return true;

      const includePattern = /#include\s+"([^"]+)"/g;
      let match: RegExpExecArray | null;
      while ((match = includePattern.exec(code)) !== null) {
        const headerPath = join(dirname(cFile), match[1]);
        if (existsSync(headerPath)) {
          const headerContent = readFileSync(headerPath, "utf-8");
          if (CppDetection.hasCppFeatures(headerContent)) return true;
          for (const pattern of CPP_HEADER_PATTERNS) {
            if (pattern.test(headerContent)) return true;
          }
        }
      }
      return false;
    } catch {
      return false;
    }
  }

  private static hasCppFeatures(code: string): boolean {
    return CPP_FEATURE_PATTERNS.some((pattern) => pattern.test(code));
  }
}

export default CppDetection;
