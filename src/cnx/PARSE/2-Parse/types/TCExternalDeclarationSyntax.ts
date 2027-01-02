import type ISourceSpan from "../../../types/ISourceSpan";
import type ICTypeSpecifierSyntax from "./ICTypeSpecifierSyntax";
import type IHeaderDeclaratorSyntax from "./IHeaderDeclaratorSyntax";
import type ICStructSyntax from "./ICStructSyntax";
import type ICAnonymousStructSyntax from "./ICAnonymousStructSyntax";
import type ICEnumSyntax from "./ICEnumSyntax";

type TCExternalDeclarationSyntax =
  | {
      readonly kind: "functionDefinition";
      readonly span: ISourceSpan;
      readonly isVolatile: boolean;
      readonly isConst: boolean;
      readonly typeSpecifiers: readonly ICTypeSpecifierSyntax[];
      readonly declarator: IHeaderDeclaratorSyntax | null;
    }
  | {
      readonly kind: "declaration";
      readonly span: ISourceSpan;
      readonly isTypedef: boolean;
      readonly isExtern: boolean;
      readonly isVolatile: boolean;
      /** #1619: `const` among the specifiers, e.g. `typedef const uint8_t CByte` */
      readonly isConst?: boolean;
      /**
       * GCC's `mode` attribute is written on it (`ModeAttribute`): the type
       * of what it declares is the mode's, which its specifiers do not spell
       */
      readonly isTypedByMode: boolean;
      readonly typeSpecifiers: readonly ICTypeSpecifierSyntax[];
      readonly struct: ICStructSyntax | null;
      /**
       * The struct, when it has no tag and a body, with the text its
       * declarators' type names it by: `extern struct { uint8_t a; } loose;`
       * (#2602)
       */
      readonly anonymous: ICAnonymousStructSyntax | null;
      readonly enum: ICEnumSyntax | null;
      /** null when the declaration has no init-declarator list */
      readonly declarators: readonly IHeaderDeclaratorSyntax[] | null;
    };

export default TCExternalDeclarationSyntax;
