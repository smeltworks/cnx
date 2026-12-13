import type IFunctionDeclarationSyntax from "./IFunctionDeclarationSyntax";
import type IOverflowBoundsSyntax from "./IOverflowBoundsSyntax";
import type IRegisterDeclarationSyntax from "./IRegisterDeclarationSyntax";
import type IStructDeclarationSyntax from "./IStructDeclarationSyntax";
import type ISyntaxNode from "./ISyntaxNode";
import type TExpression from "./TExpression";
import type TStatement from "./TStatement";
import type TTypeSyntax from "./TTypeSyntax";
import type TOverflowBehavior from "../TOverflowBehavior";

/** A declaration that may stand in a scope */
type TMemberDeclaration =
  | Extract<
      TStatement,
      { kind: "variableDeclaration" | "constructorDeclaration" }
    >
  | ({ readonly kind: "function" } & IFunctionDeclarationSyntax)
  | ({ readonly kind: "register" } & IRegisterDeclarationSyntax)
  | ({ readonly kind: "struct" } & IStructDeclarationSyntax)
  | (ISyntaxNode & {
      readonly kind: "enum";
      readonly name: string;
      readonly members: ReadonlyArray<
        ISyntaxNode & {
          readonly name: string;
          readonly value: TExpression | null;
        }
      >;
    })
  | (ISyntaxNode & {
      readonly kind: "bitmap";
      readonly name: string;
      /** As written: `bitmap8`, `bitmap16`, ... */
      readonly bitmapType: string;
      readonly members: ReadonlyArray<
        ISyntaxNode & {
          /** #2583: the enum the field holds as written, or null for an integer field */
          readonly type: TTypeSyntax | null;
          readonly name: string;
          /** The width literal as written, or null for a one-bit field */
          readonly width: string | null;
          /**
           * ADR-044: the `clamp` or `wrap` written on the field, and its
           * bounds. The grammar takes none on a bitmap field yet, so 1.2
           * lowers null; this field is where the rule lands (#2726 review)
           */
          readonly overflow: TOverflowBehavior | null;
          readonly overflowBounds: IOverflowBoundsSyntax | null;
        }
      >;
    })
  | (ISyntaxNode & { readonly kind: "missing" });

export default TMemberDeclaration;
