import type ISourceSpan from "../../../types/ISourceSpan";
import type ICppFunctionDefinitionSyntax from "./ICppFunctionDefinitionSyntax";
import type IHeaderDeclaratorSyntax from "./IHeaderDeclaratorSyntax";
import type ICppAnonymousClassSyntax from "./ICppAnonymousClassSyntax";

/** One member of a C++ class as 1.2 lowers it (#1991) */
type TCppMemberSyntax =
  | ICppFunctionDefinitionSyntax
  | {
      readonly kind: "declaration";
      readonly span: ISourceSpan;
      readonly fieldType: string;
      /**
       * A leading `const` or `volatile`, which `fieldType` does not spell: a
       * data member keeps it in its type, as a C struct's field does
       */
      readonly isConst: boolean;
      readonly isVolatile: boolean;
      /** `static`: the class's one value, not a field of each instance */
      readonly isStatic: boolean;
      readonly declarators: readonly IHeaderDeclaratorSyntax[];
      /** The class its type writes with no name, where it does */
      readonly anonymous?: ICppAnonymousClassSyntax;
    };

export default TCppMemberSyntax;
