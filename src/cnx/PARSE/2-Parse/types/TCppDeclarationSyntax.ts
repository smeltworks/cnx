import type ISourceSpan from "../../../types/ISourceSpan";
import type ICppFunctionDefinitionSyntax from "./ICppFunctionDefinitionSyntax";
import type IHeaderDeclaratorSyntax from "./IHeaderDeclaratorSyntax";
import type TCppTypeSpecifierSyntax from "./TCppTypeSpecifierSyntax";
import type ICppAnonymousClassSyntax from "./ICppAnonymousClassSyntax";

/** One C++ declaration 1.3 declares symbols from, as 1.2 lowers it (#1991) */
type TCppDeclarationSyntax =
  | ICppFunctionDefinitionSyntax
  | {
      readonly kind: "namespace";
      readonly span: ISourceSpan;
      readonly name: string | null;
      readonly declarations: readonly TCppDeclarationSyntax[];
    }
  | {
      readonly kind: "alias";
      readonly span: ISourceSpan;
      readonly name: string;
      /**
       * #2473 review: the aliased type, `using R = void;`. #2541: behind
       * pointers alone it is the pointer, `using bytes_t = uint8_t*;`, its
       * `const` kept apart on `isConst` as a typedef's is. Null behind any
       * other declarator, and where GCC's `mode` attribute gives the alias
       * a type this one does not spell (`ModeAttribute`).
       */
      readonly type: string | null;
      /** #2541: an aliased pointer points to const, `using p = const T*;` */
      readonly isConst: boolean;
      /** The aliased pointer is itself const, `using p = T* const;` */
      readonly isConstPointer: boolean;
      /** The declarator names a function type: `using Fn = void(int);` */
      readonly isFunctionType: boolean;
    }
  | {
      readonly kind: "simple";
      readonly span: ISourceSpan;
      readonly baseType: string;
      readonly isTypedef: boolean;
      /** #2541: `const` among the specifiers, which `baseType` leaves out */
      readonly isConst: boolean;
      readonly isVolatile: boolean;
      /**
       * GCC's `mode` attribute is written on it (`ModeAttribute`): the type
       * of what it declares is the mode's, which `baseType` does not spell
       */
      readonly isTypedByMode: boolean;
      readonly typeSpecifiers: readonly TCppTypeSpecifierSyntax[];
      /**
       * The class its specifiers define with no name, with the text a type
       * writing it spells, or null: `struct { int32_t a; } loose;` (#2602)
       */
      readonly anonymous: ICppAnonymousClassSyntax | null;
      /** Null when the declaration has no declarator list */
      readonly declarators: readonly IHeaderDeclaratorSyntax[] | null;
    };

export default TCppDeclarationSyntax;
