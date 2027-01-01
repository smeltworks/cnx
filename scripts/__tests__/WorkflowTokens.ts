const EXPRESSION = /\$\{\{(.*?)\}\}/g;
const SECRETS = /\bsecrets\b/;
const SECRETS_EACH = /\bsecrets\b/g;

/**
 * How a workflow's text names a credential. GitHub reads the names in an
 * expression without regard to case, and `github['token']`, `github.*` and
 * `toJSON(github)` all give what `github.token` gives. A rule that looked for
 * one spelling would pass the others, so every test that asks whether a
 * workflow gives a token asks here, and the text is read in lowercase.
 */
class WorkflowTokens {
  private static written(value: unknown): string {
    return JSON.stringify(value ?? null).toLowerCase();
  }

  /** What is inside each `${{ }}` of a parsed value: lowercase, in order */
  static expressions(value: unknown): string[] {
    return [...WorkflowTokens.written(value).matchAll(EXPRESSION)].map(
      (match) => match[1].trim(),
    );
  }

  /**
   * Whether an expression reaches `context.property`. It does unless each
   * mention of the context is followed by `.` and another property's name:
   * `github.ref_name` does not reach `github.token`, and a bare `github`, in
   * `toJSON(github)` or `github['token']`, does.
   */
  private static reaches(
    expression: string,
    context: string,
    property: string,
  ): boolean {
    const another = String.raw`\s*\.\s*(?!${property}\b)[a-z_][\w-]*`;
    return new RegExp(String.raw`\b${context}\b(?!${another})`).test(
      expression,
    );
  }

  /** Whether `value` gives the secret called `name`, by any spelling */
  static secret(value: unknown, name: string): boolean {
    return WorkflowTokens.expressions(value).some((expression) =>
      WorkflowTokens.reaches(expression, "secrets", name.toLowerCase()),
    );
  }

  /** Whether `value` gives the job's own token, by either of its names */
  static jobToken(value: unknown): boolean {
    return WorkflowTokens.expressions(value).some(
      (expression) =>
        WorkflowTokens.reaches(expression, "secrets", "github_token") ||
        WorkflowTokens.reaches(expression, "github", "token"),
    );
  }

  /** Whether `value` gives anything the step called `stepId` put out */
  static fromStep(value: unknown, stepId: string): boolean {
    return WorkflowTokens.expressions(value).some((expression) =>
      WorkflowTokens.reaches(expression, "steps", stepId.toLowerCase()),
    );
  }

  /**
   * Every place `value` names a credential: each expression that mentions a
   * secret or gives the job's token, as it is written, and `secrets` for each
   * mention outside an expression (a called workflow's `secrets: inherit`).
   */
  static named(value: unknown): string[] {
    const inside = WorkflowTokens.expressions(value).filter(
      (expression) =>
        SECRETS.test(expression) ||
        WorkflowTokens.reaches(expression, "github", "token"),
    );
    const outside = WorkflowTokens.written(value).replaceAll(EXPRESSION, "");
    return [
      ...inside,
      ...[...outside.matchAll(SECRETS_EACH)].map((match) => match[0]),
    ];
  }
}

export default WorkflowTokens;
