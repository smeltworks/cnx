// Generated from grammar/C.g4 by ANTLR 4.13.1

import * as antlr from "antlr4ng";
import { Token } from "antlr4ng";

import { CListener } from "./CListener.js";
import { CVisitor } from "./CVisitor.js";

// for running tests with parameters, TODO: discuss strategy for typed parameters in CI
// eslint-disable-next-line no-unused-vars
type int = number;


export class CParser extends antlr.Parser {
    public static readonly T__0 = 1;
    public static readonly T__1 = 2;
    public static readonly T__2 = 3;
    public static readonly T__3 = 4;
    public static readonly T__4 = 5;
    public static readonly T__5 = 6;
    public static readonly T__6 = 7;
    public static readonly T__7 = 8;
    public static readonly T__8 = 9;
    public static readonly T__9 = 10;
    public static readonly T__10 = 11;
    public static readonly T__11 = 12;
    public static readonly T__12 = 13;
    public static readonly T__13 = 14;
    public static readonly T__14 = 15;
    public static readonly T__15 = 16;
    public static readonly T__16 = 17;
    public static readonly T__17 = 18;
    public static readonly T__18 = 19;
    public static readonly T__19 = 20;
    public static readonly T__20 = 21;
    public static readonly T__21 = 22;
    public static readonly T__22 = 23;
    public static readonly T__23 = 24;
    public static readonly T__24 = 25;
    public static readonly T__25 = 26;
    public static readonly T__26 = 27;
    public static readonly T__27 = 28;
    public static readonly T__28 = 29;
    public static readonly T__29 = 30;
    public static readonly T__30 = 31;
    public static readonly T__31 = 32;
    public static readonly T__32 = 33;
    public static readonly T__33 = 34;
    public static readonly Auto = 35;
    public static readonly Break = 36;
    public static readonly Case = 37;
    public static readonly Char = 38;
    public static readonly Const = 39;
    public static readonly Continue = 40;
    public static readonly Default = 41;
    public static readonly Do = 42;
    public static readonly Double = 43;
    public static readonly Else = 44;
    public static readonly Enum = 45;
    public static readonly Extern = 46;
    public static readonly Float = 47;
    public static readonly For = 48;
    public static readonly Goto = 49;
    public static readonly If = 50;
    public static readonly Inline = 51;
    public static readonly Int = 52;
    public static readonly Long = 53;
    public static readonly Register = 54;
    public static readonly Restrict = 55;
    public static readonly Return = 56;
    public static readonly Short = 57;
    public static readonly Signed = 58;
    public static readonly Sizeof = 59;
    public static readonly Static = 60;
    public static readonly Struct = 61;
    public static readonly Switch = 62;
    public static readonly Typedef = 63;
    public static readonly Union = 64;
    public static readonly Unsigned = 65;
    public static readonly Void = 66;
    public static readonly Volatile = 67;
    public static readonly While = 68;
    public static readonly Alignas = 69;
    public static readonly Alignof = 70;
    public static readonly Atomic = 71;
    public static readonly Bool = 72;
    public static readonly Complex = 73;
    public static readonly Generic = 74;
    public static readonly Imaginary = 75;
    public static readonly Noreturn = 76;
    public static readonly StaticAssert = 77;
    public static readonly ThreadLocal = 78;
    public static readonly LeftParen = 79;
    public static readonly RightParen = 80;
    public static readonly LeftBracket = 81;
    public static readonly RightBracket = 82;
    public static readonly LeftBrace = 83;
    public static readonly RightBrace = 84;
    public static readonly Less = 85;
    public static readonly LessEqual = 86;
    public static readonly Greater = 87;
    public static readonly GreaterEqual = 88;
    public static readonly LeftShift = 89;
    public static readonly RightShift = 90;
    public static readonly Plus = 91;
    public static readonly PlusPlus = 92;
    public static readonly Minus = 93;
    public static readonly MinusMinus = 94;
    public static readonly Star = 95;
    public static readonly Div = 96;
    public static readonly Mod = 97;
    public static readonly And = 98;
    public static readonly Or = 99;
    public static readonly AndAnd = 100;
    public static readonly OrOr = 101;
    public static readonly Caret = 102;
    public static readonly Not = 103;
    public static readonly Tilde = 104;
    public static readonly Question = 105;
    public static readonly Colon = 106;
    public static readonly Semi = 107;
    public static readonly Comma = 108;
    public static readonly Assign = 109;
    public static readonly StarAssign = 110;
    public static readonly DivAssign = 111;
    public static readonly ModAssign = 112;
    public static readonly PlusAssign = 113;
    public static readonly MinusAssign = 114;
    public static readonly LeftShiftAssign = 115;
    public static readonly RightShiftAssign = 116;
    public static readonly AndAssign = 117;
    public static readonly XorAssign = 118;
    public static readonly OrAssign = 119;
    public static readonly Equal = 120;
    public static readonly NotEqual = 121;
    public static readonly Arrow = 122;
    public static readonly Dot = 123;
    public static readonly Ellipsis = 124;
    public static readonly Identifier = 125;
    public static readonly Constant = 126;
    public static readonly DigitSequence = 127;
    public static readonly StringLiteral = 128;
    public static readonly MultiLineMacro = 129;
    public static readonly Directive = 130;
    public static readonly AsmBlock = 131;
    public static readonly Whitespace = 132;
    public static readonly Newline = 133;
    public static readonly BlockComment = 134;
    public static readonly LineComment = 135;
    public static readonly RULE_primaryExpression = 0;
    public static readonly RULE_genericSelection = 1;
    public static readonly RULE_genericAssocList = 2;
    public static readonly RULE_genericAssociation = 3;
    public static readonly RULE_postfixExpression = 4;
    public static readonly RULE_argumentExpressionList = 5;
    public static readonly RULE_unaryExpression = 6;
    public static readonly RULE_unaryOperator = 7;
    public static readonly RULE_castExpression = 8;
    public static readonly RULE_multiplicativeExpression = 9;
    public static readonly RULE_additiveExpression = 10;
    public static readonly RULE_shiftExpression = 11;
    public static readonly RULE_relationalExpression = 12;
    public static readonly RULE_equalityExpression = 13;
    public static readonly RULE_andExpression = 14;
    public static readonly RULE_exclusiveOrExpression = 15;
    public static readonly RULE_inclusiveOrExpression = 16;
    public static readonly RULE_logicalAndExpression = 17;
    public static readonly RULE_logicalOrExpression = 18;
    public static readonly RULE_conditionalExpression = 19;
    public static readonly RULE_assignmentExpression = 20;
    public static readonly RULE_assignmentOperator = 21;
    public static readonly RULE_expression = 22;
    public static readonly RULE_constantExpression = 23;
    public static readonly RULE_declaration = 24;
    public static readonly RULE_implicitIntSpecifiers = 25;
    public static readonly RULE_declarationSpecifiers = 26;
    public static readonly RULE_declarationSpecifiers2 = 27;
    public static readonly RULE_nonTypeSpecifier = 28;
    public static readonly RULE_declarationSpecifier = 29;
    public static readonly RULE_initDeclaratorList = 30;
    public static readonly RULE_initDeclarator = 31;
    public static readonly RULE_storageClassSpecifier = 32;
    public static readonly RULE_typeSpecifier = 33;
    public static readonly RULE_structOrUnionSpecifier = 34;
    public static readonly RULE_structOrUnion = 35;
    public static readonly RULE_structDeclarationList = 36;
    public static readonly RULE_structDeclaration = 37;
    public static readonly RULE_specifierQualifierList = 38;
    public static readonly RULE_structDeclaratorList = 39;
    public static readonly RULE_structDeclarator = 40;
    public static readonly RULE_enumSpecifier = 41;
    public static readonly RULE_enumeratorList = 42;
    public static readonly RULE_enumerator = 43;
    public static readonly RULE_enumerationConstant = 44;
    public static readonly RULE_atomicTypeSpecifier = 45;
    public static readonly RULE_typeQualifier = 46;
    public static readonly RULE_functionSpecifier = 47;
    public static readonly RULE_alignmentSpecifier = 48;
    public static readonly RULE_declarator = 49;
    public static readonly RULE_directDeclarator = 50;
    public static readonly RULE_vcSpecificModifer = 51;
    public static readonly RULE_gccDeclaratorExtension = 52;
    public static readonly RULE_gccAttributeSpecifier = 53;
    public static readonly RULE_gccAttributeList = 54;
    public static readonly RULE_gccAttribute = 55;
    public static readonly RULE_pointer = 56;
    public static readonly RULE_typeQualifierList = 57;
    public static readonly RULE_parameterTypeList = 58;
    public static readonly RULE_parameterList = 59;
    public static readonly RULE_parameterDeclaration = 60;
    public static readonly RULE_identifierList = 61;
    public static readonly RULE_typeName = 62;
    public static readonly RULE_abstractDeclarator = 63;
    public static readonly RULE_directAbstractDeclarator = 64;
    public static readonly RULE_typedefName = 65;
    public static readonly RULE_initializer = 66;
    public static readonly RULE_initializerList = 67;
    public static readonly RULE_designation = 68;
    public static readonly RULE_designatorList = 69;
    public static readonly RULE_designator = 70;
    public static readonly RULE_staticAssertDeclaration = 71;
    public static readonly RULE_statement = 72;
    public static readonly RULE_labeledStatement = 73;
    public static readonly RULE_compoundStatement = 74;
    public static readonly RULE_blockItemList = 75;
    public static readonly RULE_blockItem = 76;
    public static readonly RULE_expressionStatement = 77;
    public static readonly RULE_selectionStatement = 78;
    public static readonly RULE_iterationStatement = 79;
    public static readonly RULE_forCondition = 80;
    public static readonly RULE_forDeclaration = 81;
    public static readonly RULE_forExpression = 82;
    public static readonly RULE_jumpStatement = 83;
    public static readonly RULE_compilationUnit = 84;
    public static readonly RULE_translationUnit = 85;
    public static readonly RULE_externalDeclaration = 86;
    public static readonly RULE_functionDefinition = 87;
    public static readonly RULE_declarationList = 88;

    public static readonly literalNames = [
        null, "'__extension__'", "'__builtin_va_arg'", "'__builtin_offsetof'", 
        "'__alignof__'", "'__alignof'", "'__thread'", "'__signed'", "'__signed__'", 
        "'__m128'", "'__m128d'", "'__m128i'", "'__int128'", "'__int128_t'", 
        "'__uint128_t'", "'__typeof__'", "'__typeof'", "'__const'", "'__const__'", 
        "'__restrict'", "'__restrict__'", "'__volatile'", "'__volatile__'", 
        "'__inline'", "'__inline__'", "'__stdcall'", "'__declspec'", "'__cdecl'", 
        "'__clrcall'", "'__fastcall'", "'__thiscall'", "'__vectorcall'", 
        "'__asm'", "'__asm__'", "'__attribute__'", "'auto'", "'break'", 
        "'case'", "'char'", "'const'", "'continue'", "'default'", "'do'", 
        "'double'", "'else'", "'enum'", "'extern'", "'float'", "'for'", 
        "'goto'", "'if'", "'inline'", "'int'", "'long'", "'register'", "'restrict'", 
        "'return'", "'short'", "'signed'", "'sizeof'", "'static'", "'struct'", 
        "'switch'", "'typedef'", "'union'", "'unsigned'", "'void'", "'volatile'", 
        "'while'", "'_Alignas'", "'_Alignof'", "'_Atomic'", "'_Bool'", "'_Complex'", 
        "'_Generic'", "'_Imaginary'", "'_Noreturn'", "'_Static_assert'", 
        "'_Thread_local'", "'('", "')'", "'['", "']'", "'{'", "'}'", "'<'", 
        "'<='", "'>'", "'>='", "'<<'", "'>>'", "'+'", "'++'", "'-'", "'--'", 
        "'*'", "'/'", "'%'", "'&'", "'|'", "'&&'", "'||'", "'^'", "'!'", 
        "'~'", "'?'", "':'", "';'", "','", "'='", "'*='", "'/='", "'%='", 
        "'+='", "'-='", "'<<='", "'>>='", "'&='", "'^='", "'|='", "'=='", 
        "'!='", "'->'", "'.'", "'...'"
    ];

    public static readonly symbolicNames = [
        null, null, null, null, null, null, null, null, null, null, null, 
        null, null, null, null, null, null, null, null, null, null, null, 
        null, null, null, null, null, null, null, null, null, null, null, 
        null, null, "Auto", "Break", "Case", "Char", "Const", "Continue", 
        "Default", "Do", "Double", "Else", "Enum", "Extern", "Float", "For", 
        "Goto", "If", "Inline", "Int", "Long", "Register", "Restrict", "Return", 
        "Short", "Signed", "Sizeof", "Static", "Struct", "Switch", "Typedef", 
        "Union", "Unsigned", "Void", "Volatile", "While", "Alignas", "Alignof", 
        "Atomic", "Bool", "Complex", "Generic", "Imaginary", "Noreturn", 
        "StaticAssert", "ThreadLocal", "LeftParen", "RightParen", "LeftBracket", 
        "RightBracket", "LeftBrace", "RightBrace", "Less", "LessEqual", 
        "Greater", "GreaterEqual", "LeftShift", "RightShift", "Plus", "PlusPlus", 
        "Minus", "MinusMinus", "Star", "Div", "Mod", "And", "Or", "AndAnd", 
        "OrOr", "Caret", "Not", "Tilde", "Question", "Colon", "Semi", "Comma", 
        "Assign", "StarAssign", "DivAssign", "ModAssign", "PlusAssign", 
        "MinusAssign", "LeftShiftAssign", "RightShiftAssign", "AndAssign", 
        "XorAssign", "OrAssign", "Equal", "NotEqual", "Arrow", "Dot", "Ellipsis", 
        "Identifier", "Constant", "DigitSequence", "StringLiteral", "MultiLineMacro", 
        "Directive", "AsmBlock", "Whitespace", "Newline", "BlockComment", 
        "LineComment"
    ];
    public static readonly ruleNames = [
        "primaryExpression", "genericSelection", "genericAssocList", "genericAssociation", 
        "postfixExpression", "argumentExpressionList", "unaryExpression", 
        "unaryOperator", "castExpression", "multiplicativeExpression", "additiveExpression", 
        "shiftExpression", "relationalExpression", "equalityExpression", 
        "andExpression", "exclusiveOrExpression", "inclusiveOrExpression", 
        "logicalAndExpression", "logicalOrExpression", "conditionalExpression", 
        "assignmentExpression", "assignmentOperator", "expression", "constantExpression", 
        "declaration", "implicitIntSpecifiers", "declarationSpecifiers", 
        "declarationSpecifiers2", "nonTypeSpecifier", "declarationSpecifier", 
        "initDeclaratorList", "initDeclarator", "storageClassSpecifier", 
        "typeSpecifier", "structOrUnionSpecifier", "structOrUnion", "structDeclarationList", 
        "structDeclaration", "specifierQualifierList", "structDeclaratorList", 
        "structDeclarator", "enumSpecifier", "enumeratorList", "enumerator", 
        "enumerationConstant", "atomicTypeSpecifier", "typeQualifier", "functionSpecifier", 
        "alignmentSpecifier", "declarator", "directDeclarator", "vcSpecificModifer", 
        "gccDeclaratorExtension", "gccAttributeSpecifier", "gccAttributeList", 
        "gccAttribute", "pointer", "typeQualifierList", "parameterTypeList", 
        "parameterList", "parameterDeclaration", "identifierList", "typeName", 
        "abstractDeclarator", "directAbstractDeclarator", "typedefName", 
        "initializer", "initializerList", "designation", "designatorList", 
        "designator", "staticAssertDeclaration", "statement", "labeledStatement", 
        "compoundStatement", "blockItemList", "blockItem", "expressionStatement", 
        "selectionStatement", "iterationStatement", "forCondition", "forDeclaration", 
        "forExpression", "jumpStatement", "compilationUnit", "translationUnit", 
        "externalDeclaration", "functionDefinition", "declarationList",
    ];

    public get grammarFileName(): string { return "C.g4"; }
    public get literalNames(): (string | null)[] { return CParser.literalNames; }
    public get symbolicNames(): (string | null)[] { return CParser.symbolicNames; }
    public get ruleNames(): string[] { return CParser.ruleNames; }
    public get serializedATN(): number[] { return CParser._serializedATN; }

    protected createFailedPredicateException(predicate?: string, message?: string): antlr.FailedPredicateException {
        return new antlr.FailedPredicateException(this, predicate, message);
    }

    public constructor(input: antlr.TokenStream) {
        super(input);
        this.interpreter = new antlr.ParserATNSimulator(this, CParser._ATN, CParser.decisionsToDFA, new antlr.PredictionContextCache());
    }
    public primaryExpression(): PrimaryExpressionContext {
        let localContext = new PrimaryExpressionContext(this.context, this.state);
        this.enterRule(localContext, 0, CParser.RULE_primaryExpression);
        let _la: number;
        try {
            this.state = 211;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 2, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 178;
                this.match(CParser.Identifier);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 179;
                this.match(CParser.Constant);
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 181;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                do {
                    {
                    {
                    this.state = 180;
                    this.match(CParser.StringLiteral);
                    }
                    }
                    this.state = 183;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                } while (_la === 128);
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 185;
                this.match(CParser.LeftParen);
                this.state = 186;
                this.expression();
                this.state = 187;
                this.match(CParser.RightParen);
                }
                break;
            case 5:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 189;
                this.genericSelection();
                }
                break;
            case 6:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 191;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 1) {
                    {
                    this.state = 190;
                    this.match(CParser.T__0);
                    }
                }

                this.state = 193;
                this.match(CParser.LeftParen);
                this.state = 194;
                this.compoundStatement();
                this.state = 195;
                this.match(CParser.RightParen);
                }
                break;
            case 7:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 197;
                this.match(CParser.T__1);
                this.state = 198;
                this.match(CParser.LeftParen);
                this.state = 199;
                this.unaryExpression();
                this.state = 200;
                this.match(CParser.Comma);
                this.state = 201;
                this.typeName();
                this.state = 202;
                this.match(CParser.RightParen);
                }
                break;
            case 8:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 204;
                this.match(CParser.T__2);
                this.state = 205;
                this.match(CParser.LeftParen);
                this.state = 206;
                this.typeName();
                this.state = 207;
                this.match(CParser.Comma);
                this.state = 208;
                this.unaryExpression();
                this.state = 209;
                this.match(CParser.RightParen);
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public genericSelection(): GenericSelectionContext {
        let localContext = new GenericSelectionContext(this.context, this.state);
        this.enterRule(localContext, 2, CParser.RULE_genericSelection);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 213;
            this.match(CParser.Generic);
            this.state = 214;
            this.match(CParser.LeftParen);
            this.state = 215;
            this.assignmentExpression();
            this.state = 216;
            this.match(CParser.Comma);
            this.state = 217;
            this.genericAssocList();
            this.state = 218;
            this.match(CParser.RightParen);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public genericAssocList(): GenericAssocListContext {
        let localContext = new GenericAssocListContext(this.context, this.state);
        this.enterRule(localContext, 4, CParser.RULE_genericAssocList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 220;
            this.genericAssociation();
            this.state = 225;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 108) {
                {
                {
                this.state = 221;
                this.match(CParser.Comma);
                this.state = 222;
                this.genericAssociation();
                }
                }
                this.state = 227;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public genericAssociation(): GenericAssociationContext {
        let localContext = new GenericAssociationContext(this.context, this.state);
        this.enterRule(localContext, 6, CParser.RULE_genericAssociation);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 230;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CParser.T__0:
            case CParser.T__6:
            case CParser.T__7:
            case CParser.T__8:
            case CParser.T__9:
            case CParser.T__10:
            case CParser.T__11:
            case CParser.T__12:
            case CParser.T__13:
            case CParser.T__14:
            case CParser.T__15:
            case CParser.T__16:
            case CParser.T__17:
            case CParser.T__18:
            case CParser.T__19:
            case CParser.T__20:
            case CParser.T__21:
            case CParser.Char:
            case CParser.Const:
            case CParser.Double:
            case CParser.Enum:
            case CParser.Float:
            case CParser.Int:
            case CParser.Long:
            case CParser.Restrict:
            case CParser.Short:
            case CParser.Signed:
            case CParser.Struct:
            case CParser.Union:
            case CParser.Unsigned:
            case CParser.Void:
            case CParser.Volatile:
            case CParser.Atomic:
            case CParser.Bool:
            case CParser.Complex:
            case CParser.Identifier:
                {
                this.state = 228;
                this.typeName();
                }
                break;
            case CParser.Default:
                {
                this.state = 229;
                this.match(CParser.Default);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
            this.state = 232;
            this.match(CParser.Colon);
            this.state = 233;
            this.assignmentExpression();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public postfixExpression(): PostfixExpressionContext {
        let localContext = new PostfixExpressionContext(this.context, this.state);
        this.enterRule(localContext, 8, CParser.RULE_postfixExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 249;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 7, this.context) ) {
            case 1:
                {
                this.state = 235;
                this.primaryExpression();
                }
                break;
            case 2:
                {
                this.state = 237;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 1) {
                    {
                    this.state = 236;
                    this.match(CParser.T__0);
                    }
                }

                this.state = 239;
                this.match(CParser.LeftParen);
                this.state = 240;
                this.typeName();
                this.state = 241;
                this.match(CParser.RightParen);
                this.state = 242;
                this.match(CParser.LeftBrace);
                this.state = 243;
                this.initializerList();
                this.state = 245;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 108) {
                    {
                    this.state = 244;
                    this.match(CParser.Comma);
                    }
                }

                this.state = 247;
                this.match(CParser.RightBrace);
                }
                break;
            }
            this.state = 266;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (((((_la - 79)) & ~0x1F) === 0 && ((1 << (_la - 79)) & 40965) !== 0) || _la === 122 || _la === 123) {
                {
                this.state = 264;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case CParser.LeftBracket:
                    {
                    this.state = 251;
                    this.match(CParser.LeftBracket);
                    this.state = 252;
                    this.expression();
                    this.state = 253;
                    this.match(CParser.RightBracket);
                    }
                    break;
                case CParser.LeftParen:
                    {
                    this.state = 255;
                    this.match(CParser.LeftParen);
                    this.state = 257;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 62) !== 0) || ((((_la - 59)) & ~0x1F) === 0 && ((1 << (_la - 59)) & 1083393) !== 0) || ((((_la - 91)) & ~0x1F) === 0 && ((1 << (_la - 91)) & 12959) !== 0) || ((((_la - 125)) & ~0x1F) === 0 && ((1 << (_la - 125)) & 15) !== 0)) {
                        {
                        this.state = 256;
                        this.argumentExpressionList();
                        }
                    }

                    this.state = 259;
                    this.match(CParser.RightParen);
                    }
                    break;
                case CParser.Arrow:
                case CParser.Dot:
                    {
                    this.state = 260;
                    _la = this.tokenStream.LA(1);
                    if(!(_la === 122 || _la === 123)) {
                    this.errorHandler.recoverInline(this);
                    }
                    else {
                        this.errorHandler.reportMatch(this);
                        this.consume();
                    }
                    this.state = 261;
                    this.match(CParser.Identifier);
                    }
                    break;
                case CParser.PlusPlus:
                    {
                    this.state = 262;
                    this.match(CParser.PlusPlus);
                    }
                    break;
                case CParser.MinusMinus:
                    {
                    this.state = 263;
                    this.match(CParser.MinusMinus);
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                }
                this.state = 268;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public argumentExpressionList(): ArgumentExpressionListContext {
        let localContext = new ArgumentExpressionListContext(this.context, this.state);
        this.enterRule(localContext, 10, CParser.RULE_argumentExpressionList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 269;
            this.assignmentExpression();
            this.state = 274;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 108) {
                {
                {
                this.state = 270;
                this.match(CParser.Comma);
                this.state = 271;
                this.assignmentExpression();
                }
                }
                this.state = 276;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public unaryExpression(): UnaryExpressionContext {
        let localContext = new UnaryExpressionContext(this.context, this.state);
        this.enterRule(localContext, 12, CParser.RULE_unaryExpression);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 280;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 12, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 277;
                    _la = this.tokenStream.LA(1);
                    if(!(_la === 59 || _la === 92 || _la === 94)) {
                    this.errorHandler.recoverInline(this);
                    }
                    else {
                        this.errorHandler.reportMatch(this);
                        this.consume();
                    }
                    }
                    }
                }
                this.state = 282;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 12, this.context);
            }
            this.state = 294;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CParser.T__0:
            case CParser.T__1:
            case CParser.T__2:
            case CParser.Generic:
            case CParser.LeftParen:
            case CParser.Identifier:
            case CParser.Constant:
            case CParser.StringLiteral:
                {
                this.state = 283;
                this.postfixExpression();
                }
                break;
            case CParser.Plus:
            case CParser.Minus:
            case CParser.Star:
            case CParser.And:
            case CParser.Not:
            case CParser.Tilde:
                {
                this.state = 284;
                this.unaryOperator();
                this.state = 285;
                this.castExpression();
                }
                break;
            case CParser.T__3:
            case CParser.T__4:
            case CParser.Sizeof:
            case CParser.Alignof:
                {
                this.state = 287;
                _la = this.tokenStream.LA(1);
                if(!(_la === 4 || _la === 5 || _la === 59 || _la === 70)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 288;
                this.match(CParser.LeftParen);
                this.state = 289;
                this.typeName();
                this.state = 290;
                this.match(CParser.RightParen);
                }
                break;
            case CParser.AndAnd:
                {
                this.state = 292;
                this.match(CParser.AndAnd);
                this.state = 293;
                this.match(CParser.Identifier);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public unaryOperator(): UnaryOperatorContext {
        let localContext = new UnaryOperatorContext(this.context, this.state);
        this.enterRule(localContext, 14, CParser.RULE_unaryOperator);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 296;
            _la = this.tokenStream.LA(1);
            if(!(((((_la - 91)) & ~0x1F) === 0 && ((1 << (_la - 91)) & 12437) !== 0))) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public castExpression(): CastExpressionContext {
        let localContext = new CastExpressionContext(this.context, this.state);
        this.enterRule(localContext, 16, CParser.RULE_castExpression);
        let _la: number;
        try {
            this.state = 308;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 15, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 299;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 1) {
                    {
                    this.state = 298;
                    this.match(CParser.T__0);
                    }
                }

                this.state = 301;
                this.match(CParser.LeftParen);
                this.state = 302;
                this.typeName();
                this.state = 303;
                this.match(CParser.RightParen);
                this.state = 304;
                this.castExpression();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 306;
                this.unaryExpression();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 307;
                this.match(CParser.DigitSequence);
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public multiplicativeExpression(): MultiplicativeExpressionContext {
        let localContext = new MultiplicativeExpressionContext(this.context, this.state);
        this.enterRule(localContext, 18, CParser.RULE_multiplicativeExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 310;
            this.castExpression();
            this.state = 315;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (((((_la - 95)) & ~0x1F) === 0 && ((1 << (_la - 95)) & 7) !== 0)) {
                {
                {
                this.state = 311;
                _la = this.tokenStream.LA(1);
                if(!(((((_la - 95)) & ~0x1F) === 0 && ((1 << (_la - 95)) & 7) !== 0))) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 312;
                this.castExpression();
                }
                }
                this.state = 317;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public additiveExpression(): AdditiveExpressionContext {
        let localContext = new AdditiveExpressionContext(this.context, this.state);
        this.enterRule(localContext, 20, CParser.RULE_additiveExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 318;
            this.multiplicativeExpression();
            this.state = 323;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 91 || _la === 93) {
                {
                {
                this.state = 319;
                _la = this.tokenStream.LA(1);
                if(!(_la === 91 || _la === 93)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 320;
                this.multiplicativeExpression();
                }
                }
                this.state = 325;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public shiftExpression(): ShiftExpressionContext {
        let localContext = new ShiftExpressionContext(this.context, this.state);
        this.enterRule(localContext, 22, CParser.RULE_shiftExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 326;
            this.additiveExpression();
            this.state = 331;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 89 || _la === 90) {
                {
                {
                this.state = 327;
                _la = this.tokenStream.LA(1);
                if(!(_la === 89 || _la === 90)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 328;
                this.additiveExpression();
                }
                }
                this.state = 333;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public relationalExpression(): RelationalExpressionContext {
        let localContext = new RelationalExpressionContext(this.context, this.state);
        this.enterRule(localContext, 24, CParser.RULE_relationalExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 334;
            this.shiftExpression();
            this.state = 339;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (((((_la - 85)) & ~0x1F) === 0 && ((1 << (_la - 85)) & 15) !== 0)) {
                {
                {
                this.state = 335;
                _la = this.tokenStream.LA(1);
                if(!(((((_la - 85)) & ~0x1F) === 0 && ((1 << (_la - 85)) & 15) !== 0))) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 336;
                this.shiftExpression();
                }
                }
                this.state = 341;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public equalityExpression(): EqualityExpressionContext {
        let localContext = new EqualityExpressionContext(this.context, this.state);
        this.enterRule(localContext, 26, CParser.RULE_equalityExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 342;
            this.relationalExpression();
            this.state = 347;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 120 || _la === 121) {
                {
                {
                this.state = 343;
                _la = this.tokenStream.LA(1);
                if(!(_la === 120 || _la === 121)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 344;
                this.relationalExpression();
                }
                }
                this.state = 349;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public andExpression(): AndExpressionContext {
        let localContext = new AndExpressionContext(this.context, this.state);
        this.enterRule(localContext, 28, CParser.RULE_andExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 350;
            this.equalityExpression();
            this.state = 355;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 98) {
                {
                {
                this.state = 351;
                this.match(CParser.And);
                this.state = 352;
                this.equalityExpression();
                }
                }
                this.state = 357;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public exclusiveOrExpression(): ExclusiveOrExpressionContext {
        let localContext = new ExclusiveOrExpressionContext(this.context, this.state);
        this.enterRule(localContext, 30, CParser.RULE_exclusiveOrExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 358;
            this.andExpression();
            this.state = 363;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 102) {
                {
                {
                this.state = 359;
                this.match(CParser.Caret);
                this.state = 360;
                this.andExpression();
                }
                }
                this.state = 365;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public inclusiveOrExpression(): InclusiveOrExpressionContext {
        let localContext = new InclusiveOrExpressionContext(this.context, this.state);
        this.enterRule(localContext, 32, CParser.RULE_inclusiveOrExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 366;
            this.exclusiveOrExpression();
            this.state = 371;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 99) {
                {
                {
                this.state = 367;
                this.match(CParser.Or);
                this.state = 368;
                this.exclusiveOrExpression();
                }
                }
                this.state = 373;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public logicalAndExpression(): LogicalAndExpressionContext {
        let localContext = new LogicalAndExpressionContext(this.context, this.state);
        this.enterRule(localContext, 34, CParser.RULE_logicalAndExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 374;
            this.inclusiveOrExpression();
            this.state = 379;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 100) {
                {
                {
                this.state = 375;
                this.match(CParser.AndAnd);
                this.state = 376;
                this.inclusiveOrExpression();
                }
                }
                this.state = 381;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public logicalOrExpression(): LogicalOrExpressionContext {
        let localContext = new LogicalOrExpressionContext(this.context, this.state);
        this.enterRule(localContext, 36, CParser.RULE_logicalOrExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 382;
            this.logicalAndExpression();
            this.state = 387;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 101) {
                {
                {
                this.state = 383;
                this.match(CParser.OrOr);
                this.state = 384;
                this.logicalAndExpression();
                }
                }
                this.state = 389;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public conditionalExpression(): ConditionalExpressionContext {
        let localContext = new ConditionalExpressionContext(this.context, this.state);
        this.enterRule(localContext, 38, CParser.RULE_conditionalExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 390;
            this.logicalOrExpression();
            this.state = 396;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 105) {
                {
                this.state = 391;
                this.match(CParser.Question);
                this.state = 392;
                this.expression();
                this.state = 393;
                this.match(CParser.Colon);
                this.state = 394;
                this.conditionalExpression();
                }
            }

            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public assignmentExpression(): AssignmentExpressionContext {
        let localContext = new AssignmentExpressionContext(this.context, this.state);
        this.enterRule(localContext, 40, CParser.RULE_assignmentExpression);
        try {
            this.state = 404;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 27, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 398;
                this.conditionalExpression();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 399;
                this.unaryExpression();
                this.state = 400;
                this.assignmentOperator();
                this.state = 401;
                this.assignmentExpression();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 403;
                this.match(CParser.DigitSequence);
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public assignmentOperator(): AssignmentOperatorContext {
        let localContext = new AssignmentOperatorContext(this.context, this.state);
        this.enterRule(localContext, 42, CParser.RULE_assignmentOperator);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 406;
            _la = this.tokenStream.LA(1);
            if(!(((((_la - 109)) & ~0x1F) === 0 && ((1 << (_la - 109)) & 2047) !== 0))) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public expression(): ExpressionContext {
        let localContext = new ExpressionContext(this.context, this.state);
        this.enterRule(localContext, 44, CParser.RULE_expression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 408;
            this.assignmentExpression();
            this.state = 413;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 108) {
                {
                {
                this.state = 409;
                this.match(CParser.Comma);
                this.state = 410;
                this.assignmentExpression();
                }
                }
                this.state = 415;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public constantExpression(): ConstantExpressionContext {
        let localContext = new ConstantExpressionContext(this.context, this.state);
        this.enterRule(localContext, 46, CParser.RULE_constantExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 416;
            this.conditionalExpression();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public declaration(): DeclarationContext {
        let localContext = new DeclarationContext(this.context, this.state);
        this.enterRule(localContext, 48, CParser.RULE_declaration);
        try {
            this.state = 430;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 29, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 418;
                this.declarationSpecifiers();
                this.state = 419;
                this.initDeclaratorList();
                this.state = 420;
                this.match(CParser.Semi);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 422;
                this.implicitIntSpecifiers();
                this.state = 423;
                this.initDeclaratorList();
                this.state = 424;
                this.match(CParser.Semi);
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 426;
                this.declarationSpecifiers();
                this.state = 427;
                this.match(CParser.Semi);
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 429;
                this.staticAssertDeclaration();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public implicitIntSpecifiers(): ImplicitIntSpecifiersContext {
        let localContext = new ImplicitIntSpecifiersContext(this.context, this.state);
        this.enterRule(localContext, 50, CParser.RULE_implicitIntSpecifiers);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 433;
            this.errorHandler.sync(this);
            alternative = 1;
            do {
                switch (alternative) {
                case 1:
                    {
                    {
                    this.state = 432;
                    this.nonTypeSpecifier();
                    }
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                this.state = 435;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 30, this.context);
            } while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public declarationSpecifiers(): DeclarationSpecifiersContext {
        let localContext = new DeclarationSpecifiersContext(this.context, this.state);
        this.enterRule(localContext, 52, CParser.RULE_declarationSpecifiers);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 440;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 31, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 437;
                    this.nonTypeSpecifier();
                    }
                    }
                }
                this.state = 442;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 31, this.context);
            }
            this.state = 443;
            this.typeSpecifier();
            this.state = 447;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 32, this.context);
            while (alternative !== 1 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1 + 1) {
                    {
                    {
                    this.state = 444;
                    this.declarationSpecifier();
                    }
                    }
                }
                this.state = 449;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 32, this.context);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public declarationSpecifiers2(): DeclarationSpecifiers2Context {
        let localContext = new DeclarationSpecifiers2Context(this.context, this.state);
        this.enterRule(localContext, 54, CParser.RULE_declarationSpecifiers2);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 453;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 33, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 450;
                    this.nonTypeSpecifier();
                    }
                    }
                }
                this.state = 455;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 33, this.context);
            }
            this.state = 456;
            this.typeSpecifier();
            this.state = 460;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 34, this.context);
            while (alternative !== 1 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1 + 1) {
                    {
                    {
                    this.state = 457;
                    this.declarationSpecifier();
                    }
                    }
                }
                this.state = 462;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 34, this.context);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public nonTypeSpecifier(): NonTypeSpecifierContext {
        let localContext = new NonTypeSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 56, CParser.RULE_nonTypeSpecifier);
        try {
            this.state = 467;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CParser.T__5:
            case CParser.Auto:
            case CParser.Extern:
            case CParser.Register:
            case CParser.Static:
            case CParser.Typedef:
            case CParser.ThreadLocal:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 463;
                this.storageClassSpecifier();
                }
                break;
            case CParser.T__16:
            case CParser.T__17:
            case CParser.T__18:
            case CParser.T__19:
            case CParser.T__20:
            case CParser.T__21:
            case CParser.Const:
            case CParser.Restrict:
            case CParser.Volatile:
            case CParser.Atomic:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 464;
                this.typeQualifier();
                }
                break;
            case CParser.T__22:
            case CParser.T__23:
            case CParser.T__24:
            case CParser.T__25:
            case CParser.T__33:
            case CParser.Inline:
            case CParser.Noreturn:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 465;
                this.functionSpecifier();
                }
                break;
            case CParser.Alignas:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 466;
                this.alignmentSpecifier();
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public declarationSpecifier(): DeclarationSpecifierContext {
        let localContext = new DeclarationSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 58, CParser.RULE_declarationSpecifier);
        try {
            this.state = 474;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 36, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 469;
                this.storageClassSpecifier();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 470;
                this.typeSpecifier();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 471;
                this.typeQualifier();
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 472;
                this.functionSpecifier();
                }
                break;
            case 5:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 473;
                this.alignmentSpecifier();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public initDeclaratorList(): InitDeclaratorListContext {
        let localContext = new InitDeclaratorListContext(this.context, this.state);
        this.enterRule(localContext, 60, CParser.RULE_initDeclaratorList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 476;
            this.initDeclarator();
            this.state = 481;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 108) {
                {
                {
                this.state = 477;
                this.match(CParser.Comma);
                this.state = 478;
                this.initDeclarator();
                }
                }
                this.state = 483;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public initDeclarator(): InitDeclaratorContext {
        let localContext = new InitDeclaratorContext(this.context, this.state);
        this.enterRule(localContext, 62, CParser.RULE_initDeclarator);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 484;
            this.declarator();
            this.state = 487;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 109) {
                {
                this.state = 485;
                this.match(CParser.Assign);
                this.state = 486;
                this.initializer();
                }
            }

            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public storageClassSpecifier(): StorageClassSpecifierContext {
        let localContext = new StorageClassSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 64, CParser.RULE_storageClassSpecifier);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 489;
            _la = this.tokenStream.LA(1);
            if(!(_la === 6 || ((((_la - 35)) & ~0x1F) === 0 && ((1 << (_la - 35)) & 302516225) !== 0) || _la === 78)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public typeSpecifier(): TypeSpecifierContext {
        let localContext = new TypeSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 66, CParser.RULE_typeSpecifier);
        let _la: number;
        try {
            this.state = 523;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CParser.Void:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 491;
                this.match(CParser.Void);
                }
                break;
            case CParser.Char:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 492;
                this.match(CParser.Char);
                }
                break;
            case CParser.Short:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 493;
                this.match(CParser.Short);
                }
                break;
            case CParser.Int:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 494;
                this.match(CParser.Int);
                }
                break;
            case CParser.Long:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 495;
                this.match(CParser.Long);
                }
                break;
            case CParser.Float:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 496;
                this.match(CParser.Float);
                }
                break;
            case CParser.Double:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 497;
                this.match(CParser.Double);
                }
                break;
            case CParser.Signed:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 498;
                this.match(CParser.Signed);
                }
                break;
            case CParser.T__6:
                this.enterOuterAlt(localContext, 9);
                {
                this.state = 499;
                this.match(CParser.T__6);
                }
                break;
            case CParser.T__7:
                this.enterOuterAlt(localContext, 10);
                {
                this.state = 500;
                this.match(CParser.T__7);
                }
                break;
            case CParser.Unsigned:
                this.enterOuterAlt(localContext, 11);
                {
                this.state = 501;
                this.match(CParser.Unsigned);
                }
                break;
            case CParser.Bool:
                this.enterOuterAlt(localContext, 12);
                {
                this.state = 502;
                this.match(CParser.Bool);
                }
                break;
            case CParser.Complex:
                this.enterOuterAlt(localContext, 13);
                {
                this.state = 503;
                this.match(CParser.Complex);
                }
                break;
            case CParser.T__8:
                this.enterOuterAlt(localContext, 14);
                {
                this.state = 504;
                this.match(CParser.T__8);
                }
                break;
            case CParser.T__9:
                this.enterOuterAlt(localContext, 15);
                {
                this.state = 505;
                this.match(CParser.T__9);
                }
                break;
            case CParser.T__10:
                this.enterOuterAlt(localContext, 16);
                {
                this.state = 506;
                this.match(CParser.T__10);
                }
                break;
            case CParser.T__11:
                this.enterOuterAlt(localContext, 17);
                {
                this.state = 507;
                this.match(CParser.T__11);
                }
                break;
            case CParser.T__12:
                this.enterOuterAlt(localContext, 18);
                {
                this.state = 508;
                this.match(CParser.T__12);
                }
                break;
            case CParser.T__13:
                this.enterOuterAlt(localContext, 19);
                {
                this.state = 509;
                this.match(CParser.T__13);
                }
                break;
            case CParser.T__0:
                this.enterOuterAlt(localContext, 20);
                {
                this.state = 510;
                this.match(CParser.T__0);
                this.state = 511;
                this.match(CParser.LeftParen);
                this.state = 512;
                _la = this.tokenStream.LA(1);
                if(!((((_la) & ~0x1F) === 0 && ((1 << _la) & 3584) !== 0))) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 513;
                this.match(CParser.RightParen);
                }
                break;
            case CParser.Atomic:
                this.enterOuterAlt(localContext, 21);
                {
                this.state = 514;
                this.atomicTypeSpecifier();
                }
                break;
            case CParser.Struct:
            case CParser.Union:
                this.enterOuterAlt(localContext, 22);
                {
                this.state = 515;
                this.structOrUnionSpecifier();
                }
                break;
            case CParser.Enum:
                this.enterOuterAlt(localContext, 23);
                {
                this.state = 516;
                this.enumSpecifier();
                }
                break;
            case CParser.Identifier:
                this.enterOuterAlt(localContext, 24);
                {
                this.state = 517;
                this.typedefName();
                }
                break;
            case CParser.T__14:
            case CParser.T__15:
                this.enterOuterAlt(localContext, 25);
                {
                this.state = 518;
                _la = this.tokenStream.LA(1);
                if(!(_la === 15 || _la === 16)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 519;
                this.match(CParser.LeftParen);
                this.state = 520;
                this.constantExpression();
                this.state = 521;
                this.match(CParser.RightParen);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public structOrUnionSpecifier(): StructOrUnionSpecifierContext {
        let localContext = new StructOrUnionSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 68, CParser.RULE_structOrUnionSpecifier);
        let _la: number;
        try {
            this.state = 548;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 43, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 525;
                this.structOrUnion();
                this.state = 529;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 34) {
                    {
                    {
                    this.state = 526;
                    this.gccAttributeSpecifier();
                    }
                    }
                    this.state = 531;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                this.state = 533;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 125) {
                    {
                    this.state = 532;
                    this.match(CParser.Identifier);
                    }
                }

                this.state = 535;
                this.match(CParser.LeftBrace);
                this.state = 536;
                this.structDeclarationList();
                this.state = 537;
                this.match(CParser.RightBrace);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 539;
                this.structOrUnion();
                this.state = 543;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 34) {
                    {
                    {
                    this.state = 540;
                    this.gccAttributeSpecifier();
                    }
                    }
                    this.state = 545;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                this.state = 546;
                this.match(CParser.Identifier);
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public structOrUnion(): StructOrUnionContext {
        let localContext = new StructOrUnionContext(this.context, this.state);
        this.enterRule(localContext, 70, CParser.RULE_structOrUnion);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 550;
            _la = this.tokenStream.LA(1);
            if(!(_la === 61 || _la === 64)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public structDeclarationList(): StructDeclarationListContext {
        let localContext = new StructDeclarationListContext(this.context, this.state);
        this.enterRule(localContext, 72, CParser.RULE_structDeclarationList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 553;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 552;
                this.structDeclaration();
                }
                }
                this.state = 555;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 8388482) !== 0) || ((((_la - 34)) & ~0x1F) === 0 && ((1 << (_la - 34)) & 3383503409) !== 0) || ((((_la - 66)) & ~0x1F) === 0 && ((1 << (_la - 66)) & 2275) !== 0) || _la === 125);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public structDeclaration(): StructDeclarationContext {
        let localContext = new StructDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 74, CParser.RULE_structDeclaration);
        let _la: number;
        try {
            this.state = 577;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 47, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 560;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 34) {
                    {
                    {
                    this.state = 557;
                    this.gccAttributeSpecifier();
                    }
                    }
                    this.state = 562;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                this.state = 563;
                this.specifierQualifierList();
                this.state = 564;
                this.structDeclaratorList();
                this.state = 565;
                this.match(CParser.Semi);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 570;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 34) {
                    {
                    {
                    this.state = 567;
                    this.gccAttributeSpecifier();
                    }
                    }
                    this.state = 572;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                this.state = 573;
                this.specifierQualifierList();
                this.state = 574;
                this.match(CParser.Semi);
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 576;
                this.staticAssertDeclaration();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public specifierQualifierList(): SpecifierQualifierListContext {
        let localContext = new SpecifierQualifierListContext(this.context, this.state);
        this.enterRule(localContext, 76, CParser.RULE_specifierQualifierList);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 582;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 48, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 579;
                    this.typeQualifier();
                    }
                    }
                }
                this.state = 584;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 48, this.context);
            }
            this.state = 585;
            this.typeSpecifier();
            this.state = 590;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 50, this.context);
            while (alternative !== 1 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1 + 1) {
                    {
                    this.state = 588;
                    this.errorHandler.sync(this);
                    switch (this.interpreter.adaptivePredict(this.tokenStream, 49, this.context) ) {
                    case 1:
                        {
                        this.state = 586;
                        this.typeSpecifier();
                        }
                        break;
                    case 2:
                        {
                        this.state = 587;
                        this.typeQualifier();
                        }
                        break;
                    }
                    }
                }
                this.state = 592;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 50, this.context);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public structDeclaratorList(): StructDeclaratorListContext {
        let localContext = new StructDeclaratorListContext(this.context, this.state);
        this.enterRule(localContext, 78, CParser.RULE_structDeclaratorList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 593;
            this.structDeclarator();
            this.state = 598;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 108) {
                {
                {
                this.state = 594;
                this.match(CParser.Comma);
                this.state = 595;
                this.structDeclarator();
                }
                }
                this.state = 600;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public structDeclarator(): StructDeclaratorContext {
        let localContext = new StructDeclaratorContext(this.context, this.state);
        this.enterRule(localContext, 80, CParser.RULE_structDeclarator);
        let _la: number;
        try {
            this.state = 607;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 53, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 601;
                this.declarator();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 603;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4194304000) !== 0) || ((((_la - 79)) & ~0x1F) === 0 && ((1 << (_la - 79)) & 8454145) !== 0) || _la === 125) {
                    {
                    this.state = 602;
                    this.declarator();
                    }
                }

                this.state = 605;
                this.match(CParser.Colon);
                this.state = 606;
                this.constantExpression();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public enumSpecifier(): EnumSpecifierContext {
        let localContext = new EnumSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 82, CParser.RULE_enumSpecifier);
        let _la: number;
        try {
            this.state = 634;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 58, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 609;
                this.match(CParser.Enum);
                this.state = 613;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 34) {
                    {
                    {
                    this.state = 610;
                    this.gccAttributeSpecifier();
                    }
                    }
                    this.state = 615;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                this.state = 617;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 125) {
                    {
                    this.state = 616;
                    this.match(CParser.Identifier);
                    }
                }

                this.state = 619;
                this.match(CParser.LeftBrace);
                this.state = 620;
                this.enumeratorList();
                this.state = 622;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 108) {
                    {
                    this.state = 621;
                    this.match(CParser.Comma);
                    }
                }

                this.state = 624;
                this.match(CParser.RightBrace);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 626;
                this.match(CParser.Enum);
                this.state = 630;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 34) {
                    {
                    {
                    this.state = 627;
                    this.gccAttributeSpecifier();
                    }
                    }
                    this.state = 632;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                this.state = 633;
                this.match(CParser.Identifier);
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public enumeratorList(): EnumeratorListContext {
        let localContext = new EnumeratorListContext(this.context, this.state);
        this.enterRule(localContext, 84, CParser.RULE_enumeratorList);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 636;
            this.enumerator();
            this.state = 641;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 59, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 637;
                    this.match(CParser.Comma);
                    this.state = 638;
                    this.enumerator();
                    }
                    }
                }
                this.state = 643;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 59, this.context);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public enumerator(): EnumeratorContext {
        let localContext = new EnumeratorContext(this.context, this.state);
        this.enterRule(localContext, 86, CParser.RULE_enumerator);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 644;
            this.enumerationConstant();
            this.state = 647;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 109) {
                {
                this.state = 645;
                this.match(CParser.Assign);
                this.state = 646;
                this.constantExpression();
                }
            }

            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public enumerationConstant(): EnumerationConstantContext {
        let localContext = new EnumerationConstantContext(this.context, this.state);
        this.enterRule(localContext, 88, CParser.RULE_enumerationConstant);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 649;
            this.match(CParser.Identifier);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public atomicTypeSpecifier(): AtomicTypeSpecifierContext {
        let localContext = new AtomicTypeSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 90, CParser.RULE_atomicTypeSpecifier);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 651;
            this.match(CParser.Atomic);
            this.state = 652;
            this.match(CParser.LeftParen);
            this.state = 653;
            this.typeName();
            this.state = 654;
            this.match(CParser.RightParen);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public typeQualifier(): TypeQualifierContext {
        let localContext = new TypeQualifierContext(this.context, this.state);
        this.enterRule(localContext, 92, CParser.RULE_typeQualifier);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 656;
            _la = this.tokenStream.LA(1);
            if(!(((((_la - 17)) & ~0x1F) === 0 && ((1 << (_la - 17)) & 4194367) !== 0) || ((((_la - 55)) & ~0x1F) === 0 && ((1 << (_la - 55)) & 69633) !== 0))) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public functionSpecifier(): FunctionSpecifierContext {
        let localContext = new FunctionSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 94, CParser.RULE_functionSpecifier);
        try {
            this.state = 668;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CParser.Inline:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 658;
                this.match(CParser.Inline);
                }
                break;
            case CParser.Noreturn:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 659;
                this.match(CParser.Noreturn);
                }
                break;
            case CParser.T__22:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 660;
                this.match(CParser.T__22);
                }
                break;
            case CParser.T__23:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 661;
                this.match(CParser.T__23);
                }
                break;
            case CParser.T__24:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 662;
                this.match(CParser.T__24);
                }
                break;
            case CParser.T__33:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 663;
                this.gccAttributeSpecifier();
                }
                break;
            case CParser.T__25:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 664;
                this.match(CParser.T__25);
                this.state = 665;
                this.match(CParser.LeftParen);
                this.state = 666;
                this.match(CParser.Identifier);
                this.state = 667;
                this.match(CParser.RightParen);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public alignmentSpecifier(): AlignmentSpecifierContext {
        let localContext = new AlignmentSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 96, CParser.RULE_alignmentSpecifier);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 670;
            this.match(CParser.Alignas);
            this.state = 671;
            this.match(CParser.LeftParen);
            this.state = 674;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 62, this.context) ) {
            case 1:
                {
                this.state = 672;
                this.typeName();
                }
                break;
            case 2:
                {
                this.state = 673;
                this.constantExpression();
                }
                break;
            }
            this.state = 676;
            this.match(CParser.RightParen);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public declarator(): DeclaratorContext {
        let localContext = new DeclaratorContext(this.context, this.state);
        this.enterRule(localContext, 98, CParser.RULE_declarator);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 679;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 95 || _la === 102) {
                {
                this.state = 678;
                this.pointer();
                }
            }

            this.state = 681;
            this.directDeclarator(0);
            this.state = 685;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 64, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 682;
                    this.gccDeclaratorExtension();
                    }
                    }
                }
                this.state = 687;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 64, this.context);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }

    public directDeclarator(): DirectDeclaratorContext;
    public directDeclarator(_p: number): DirectDeclaratorContext;
    public directDeclarator(_p?: number): DirectDeclaratorContext {
        if (_p === undefined) {
            _p = 0;
        }

        let parentContext = this.context;
        let parentState = this.state;
        let localContext = new DirectDeclaratorContext(this.context, parentState);
        let previousContext = localContext;
        let _startState = 100;
        this.enterRecursionRule(localContext, 100, CParser.RULE_directDeclarator, _p);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 705;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 65, this.context) ) {
            case 1:
                {
                this.state = 689;
                this.match(CParser.Identifier);
                }
                break;
            case 2:
                {
                this.state = 690;
                this.match(CParser.LeftParen);
                this.state = 691;
                this.declarator();
                this.state = 692;
                this.match(CParser.RightParen);
                }
                break;
            case 3:
                {
                this.state = 694;
                this.match(CParser.Identifier);
                this.state = 695;
                this.match(CParser.Colon);
                this.state = 696;
                this.match(CParser.DigitSequence);
                }
                break;
            case 4:
                {
                this.state = 697;
                this.vcSpecificModifer();
                this.state = 698;
                this.match(CParser.Identifier);
                }
                break;
            case 5:
                {
                this.state = 700;
                this.match(CParser.LeftParen);
                this.state = 701;
                this.vcSpecificModifer();
                this.state = 702;
                this.declarator();
                this.state = 703;
                this.match(CParser.RightParen);
                }
                break;
            }
            this.context!.stop = this.tokenStream.LT(-1);
            this.state = 752;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 72, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    if (this.parseListeners != null) {
                        this.triggerExitRuleEvent();
                    }
                    previousContext = localContext;
                    {
                    this.state = 750;
                    this.errorHandler.sync(this);
                    switch (this.interpreter.adaptivePredict(this.tokenStream, 71, this.context) ) {
                    case 1:
                        {
                        localContext = new DirectDeclaratorContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CParser.RULE_directDeclarator);
                        this.state = 707;
                        if (!(this.precpred(this.context, 9))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 9)");
                        }
                        this.state = 708;
                        this.match(CParser.LeftBracket);
                        this.state = 710;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        if (((((_la - 17)) & ~0x1F) === 0 && ((1 << (_la - 17)) & 4194367) !== 0) || ((((_la - 55)) & ~0x1F) === 0 && ((1 << (_la - 55)) & 69633) !== 0)) {
                            {
                            this.state = 709;
                            this.typeQualifierList();
                            }
                        }

                        this.state = 713;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 62) !== 0) || ((((_la - 59)) & ~0x1F) === 0 && ((1 << (_la - 59)) & 1083393) !== 0) || ((((_la - 91)) & ~0x1F) === 0 && ((1 << (_la - 91)) & 12959) !== 0) || ((((_la - 125)) & ~0x1F) === 0 && ((1 << (_la - 125)) & 15) !== 0)) {
                            {
                            this.state = 712;
                            this.assignmentExpression();
                            }
                        }

                        this.state = 715;
                        this.match(CParser.RightBracket);
                        }
                        break;
                    case 2:
                        {
                        localContext = new DirectDeclaratorContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CParser.RULE_directDeclarator);
                        this.state = 716;
                        if (!(this.precpred(this.context, 8))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 8)");
                        }
                        this.state = 717;
                        this.match(CParser.LeftBracket);
                        this.state = 718;
                        this.match(CParser.Static);
                        this.state = 720;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        if (((((_la - 17)) & ~0x1F) === 0 && ((1 << (_la - 17)) & 4194367) !== 0) || ((((_la - 55)) & ~0x1F) === 0 && ((1 << (_la - 55)) & 69633) !== 0)) {
                            {
                            this.state = 719;
                            this.typeQualifierList();
                            }
                        }

                        this.state = 722;
                        this.assignmentExpression();
                        this.state = 723;
                        this.match(CParser.RightBracket);
                        }
                        break;
                    case 3:
                        {
                        localContext = new DirectDeclaratorContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CParser.RULE_directDeclarator);
                        this.state = 725;
                        if (!(this.precpred(this.context, 7))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 7)");
                        }
                        this.state = 726;
                        this.match(CParser.LeftBracket);
                        this.state = 727;
                        this.typeQualifierList();
                        this.state = 728;
                        this.match(CParser.Static);
                        this.state = 729;
                        this.assignmentExpression();
                        this.state = 730;
                        this.match(CParser.RightBracket);
                        }
                        break;
                    case 4:
                        {
                        localContext = new DirectDeclaratorContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CParser.RULE_directDeclarator);
                        this.state = 732;
                        if (!(this.precpred(this.context, 6))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 6)");
                        }
                        this.state = 733;
                        this.match(CParser.LeftBracket);
                        this.state = 735;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        if (((((_la - 17)) & ~0x1F) === 0 && ((1 << (_la - 17)) & 4194367) !== 0) || ((((_la - 55)) & ~0x1F) === 0 && ((1 << (_la - 55)) & 69633) !== 0)) {
                            {
                            this.state = 734;
                            this.typeQualifierList();
                            }
                        }

                        this.state = 737;
                        this.match(CParser.Star);
                        this.state = 738;
                        this.match(CParser.RightBracket);
                        }
                        break;
                    case 5:
                        {
                        localContext = new DirectDeclaratorContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CParser.RULE_directDeclarator);
                        this.state = 739;
                        if (!(this.precpred(this.context, 5))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 5)");
                        }
                        this.state = 740;
                        this.match(CParser.LeftParen);
                        this.state = 741;
                        this.parameterTypeList();
                        this.state = 742;
                        this.match(CParser.RightParen);
                        }
                        break;
                    case 6:
                        {
                        localContext = new DirectDeclaratorContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CParser.RULE_directDeclarator);
                        this.state = 744;
                        if (!(this.precpred(this.context, 4))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 4)");
                        }
                        this.state = 745;
                        this.match(CParser.LeftParen);
                        this.state = 747;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        if (_la === 125) {
                            {
                            this.state = 746;
                            this.identifierList();
                            }
                        }

                        this.state = 749;
                        this.match(CParser.RightParen);
                        }
                        break;
                    }
                    }
                }
                this.state = 754;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 72, this.context);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.unrollRecursionContexts(parentContext);
        }
        return localContext;
    }
    public vcSpecificModifer(): VcSpecificModiferContext {
        let localContext = new VcSpecificModiferContext(this.context, this.state);
        this.enterRule(localContext, 102, CParser.RULE_vcSpecificModifer);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 755;
            _la = this.tokenStream.LA(1);
            if(!((((_la) & ~0x1F) === 0 && ((1 << _la) & 4194304000) !== 0))) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public gccDeclaratorExtension(): GccDeclaratorExtensionContext {
        let localContext = new GccDeclaratorExtensionContext(this.context, this.state);
        this.enterRule(localContext, 104, CParser.RULE_gccDeclaratorExtension);
        let _la: number;
        try {
            this.state = 766;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CParser.T__31:
            case CParser.T__32:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 757;
                _la = this.tokenStream.LA(1);
                if(!(_la === 32 || _la === 33)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 758;
                this.match(CParser.LeftParen);
                this.state = 760;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                do {
                    {
                    {
                    this.state = 759;
                    this.match(CParser.StringLiteral);
                    }
                    }
                    this.state = 762;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                } while (_la === 128);
                this.state = 764;
                this.match(CParser.RightParen);
                }
                break;
            case CParser.T__33:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 765;
                this.gccAttributeSpecifier();
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public gccAttributeSpecifier(): GccAttributeSpecifierContext {
        let localContext = new GccAttributeSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 106, CParser.RULE_gccAttributeSpecifier);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 768;
            this.match(CParser.T__33);
            this.state = 769;
            this.match(CParser.LeftParen);
            this.state = 770;
            this.match(CParser.LeftParen);
            this.state = 771;
            this.gccAttributeList();
            this.state = 772;
            this.match(CParser.RightParen);
            this.state = 773;
            this.match(CParser.RightParen);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public gccAttributeList(): GccAttributeListContext {
        let localContext = new GccAttributeListContext(this.context, this.state);
        this.enterRule(localContext, 108, CParser.RULE_gccAttributeList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 776;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4294967294) !== 0) || ((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 4294967295) !== 0) || ((((_la - 64)) & ~0x1F) === 0 && ((1 << (_la - 64)) & 4294868991) !== 0) || ((((_la - 96)) & ~0x1F) === 0 && ((1 << (_la - 96)) & 4294963199) !== 0) || ((((_la - 128)) & ~0x1F) === 0 && ((1 << (_la - 128)) & 255) !== 0)) {
                {
                this.state = 775;
                this.gccAttribute();
                }
            }

            this.state = 784;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 108) {
                {
                {
                this.state = 778;
                this.match(CParser.Comma);
                this.state = 780;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4294967294) !== 0) || ((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 4294967295) !== 0) || ((((_la - 64)) & ~0x1F) === 0 && ((1 << (_la - 64)) & 4294868991) !== 0) || ((((_la - 96)) & ~0x1F) === 0 && ((1 << (_la - 96)) & 4294963199) !== 0) || ((((_la - 128)) & ~0x1F) === 0 && ((1 << (_la - 128)) & 255) !== 0)) {
                    {
                    this.state = 779;
                    this.gccAttribute();
                    }
                }

                }
                }
                this.state = 786;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public gccAttribute(): GccAttributeContext {
        let localContext = new GccAttributeContext(this.context, this.state);
        this.enterRule(localContext, 110, CParser.RULE_gccAttribute);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 787;
            _la = this.tokenStream.LA(1);
            if(_la<=0 || ((((_la - 79)) & ~0x1F) === 0 && ((1 << (_la - 79)) & 536870915) !== 0)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            this.state = 793;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 79) {
                {
                this.state = 788;
                this.match(CParser.LeftParen);
                this.state = 790;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 62) !== 0) || ((((_la - 59)) & ~0x1F) === 0 && ((1 << (_la - 59)) & 1083393) !== 0) || ((((_la - 91)) & ~0x1F) === 0 && ((1 << (_la - 91)) & 12959) !== 0) || ((((_la - 125)) & ~0x1F) === 0 && ((1 << (_la - 125)) & 15) !== 0)) {
                    {
                    this.state = 789;
                    this.argumentExpressionList();
                    }
                }

                this.state = 792;
                this.match(CParser.RightParen);
                }
            }

            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public pointer(): PointerContext {
        let localContext = new PointerContext(this.context, this.state);
        this.enterRule(localContext, 112, CParser.RULE_pointer);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 799;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 795;
                _la = this.tokenStream.LA(1);
                if(!(_la === 95 || _la === 102)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 797;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 17)) & ~0x1F) === 0 && ((1 << (_la - 17)) & 4194367) !== 0) || ((((_la - 55)) & ~0x1F) === 0 && ((1 << (_la - 55)) & 69633) !== 0)) {
                    {
                    this.state = 796;
                    this.typeQualifierList();
                    }
                }

                }
                }
                this.state = 801;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 95 || _la === 102);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public typeQualifierList(): TypeQualifierListContext {
        let localContext = new TypeQualifierListContext(this.context, this.state);
        this.enterRule(localContext, 114, CParser.RULE_typeQualifierList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 804;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 803;
                this.typeQualifier();
                }
                }
                this.state = 806;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (((((_la - 17)) & ~0x1F) === 0 && ((1 << (_la - 17)) & 4194367) !== 0) || ((((_la - 55)) & ~0x1F) === 0 && ((1 << (_la - 55)) & 69633) !== 0));
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public parameterTypeList(): ParameterTypeListContext {
        let localContext = new ParameterTypeListContext(this.context, this.state);
        this.enterRule(localContext, 116, CParser.RULE_parameterTypeList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 808;
            this.parameterList();
            this.state = 811;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 108) {
                {
                this.state = 809;
                this.match(CParser.Comma);
                this.state = 810;
                this.match(CParser.Ellipsis);
                }
            }

            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public parameterList(): ParameterListContext {
        let localContext = new ParameterListContext(this.context, this.state);
        this.enterRule(localContext, 118, CParser.RULE_parameterList);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 813;
            this.parameterDeclaration();
            this.state = 818;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 84, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 814;
                    this.match(CParser.Comma);
                    this.state = 815;
                    this.parameterDeclaration();
                    }
                    }
                }
                this.state = 820;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 84, this.context);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public parameterDeclaration(): ParameterDeclarationContext {
        let localContext = new ParameterDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 120, CParser.RULE_parameterDeclaration);
        let _la: number;
        try {
            this.state = 828;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 86, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 821;
                this.declarationSpecifiers();
                this.state = 822;
                this.declarator();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 824;
                this.declarationSpecifiers2();
                this.state = 826;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 79)) & ~0x1F) === 0 && ((1 << (_la - 79)) & 8454149) !== 0)) {
                    {
                    this.state = 825;
                    this.abstractDeclarator();
                    }
                }

                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public identifierList(): IdentifierListContext {
        let localContext = new IdentifierListContext(this.context, this.state);
        this.enterRule(localContext, 122, CParser.RULE_identifierList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 830;
            this.match(CParser.Identifier);
            this.state = 835;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 108) {
                {
                {
                this.state = 831;
                this.match(CParser.Comma);
                this.state = 832;
                this.match(CParser.Identifier);
                }
                }
                this.state = 837;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public typeName(): TypeNameContext {
        let localContext = new TypeNameContext(this.context, this.state);
        this.enterRule(localContext, 124, CParser.RULE_typeName);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 838;
            this.specifierQualifierList();
            this.state = 840;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 79)) & ~0x1F) === 0 && ((1 << (_la - 79)) & 8454149) !== 0)) {
                {
                this.state = 839;
                this.abstractDeclarator();
                }
            }

            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public abstractDeclarator(): AbstractDeclaratorContext {
        let localContext = new AbstractDeclaratorContext(this.context, this.state);
        this.enterRule(localContext, 126, CParser.RULE_abstractDeclarator);
        let _la: number;
        try {
            this.state = 853;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 91, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 842;
                this.pointer();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 844;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 95 || _la === 102) {
                    {
                    this.state = 843;
                    this.pointer();
                    }
                }

                this.state = 846;
                this.directAbstractDeclarator(0);
                this.state = 850;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 7) !== 0)) {
                    {
                    {
                    this.state = 847;
                    this.gccDeclaratorExtension();
                    }
                    }
                    this.state = 852;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }

    public directAbstractDeclarator(): DirectAbstractDeclaratorContext;
    public directAbstractDeclarator(_p: number): DirectAbstractDeclaratorContext;
    public directAbstractDeclarator(_p?: number): DirectAbstractDeclaratorContext {
        if (_p === undefined) {
            _p = 0;
        }

        let parentContext = this.context;
        let parentState = this.state;
        let localContext = new DirectAbstractDeclaratorContext(this.context, parentState);
        let previousContext = localContext;
        let _startState = 128;
        this.enterRecursionRule(localContext, 128, CParser.RULE_directAbstractDeclarator, _p);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 901;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 98, this.context) ) {
            case 1:
                {
                this.state = 856;
                this.match(CParser.LeftParen);
                this.state = 857;
                this.abstractDeclarator();
                this.state = 858;
                this.match(CParser.RightParen);
                this.state = 862;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 92, this.context);
                while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                    if (alternative === 1) {
                        {
                        {
                        this.state = 859;
                        this.gccDeclaratorExtension();
                        }
                        }
                    }
                    this.state = 864;
                    this.errorHandler.sync(this);
                    alternative = this.interpreter.adaptivePredict(this.tokenStream, 92, this.context);
                }
                }
                break;
            case 2:
                {
                this.state = 865;
                this.match(CParser.LeftBracket);
                this.state = 867;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 17)) & ~0x1F) === 0 && ((1 << (_la - 17)) & 4194367) !== 0) || ((((_la - 55)) & ~0x1F) === 0 && ((1 << (_la - 55)) & 69633) !== 0)) {
                    {
                    this.state = 866;
                    this.typeQualifierList();
                    }
                }

                this.state = 870;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 62) !== 0) || ((((_la - 59)) & ~0x1F) === 0 && ((1 << (_la - 59)) & 1083393) !== 0) || ((((_la - 91)) & ~0x1F) === 0 && ((1 << (_la - 91)) & 12959) !== 0) || ((((_la - 125)) & ~0x1F) === 0 && ((1 << (_la - 125)) & 15) !== 0)) {
                    {
                    this.state = 869;
                    this.assignmentExpression();
                    }
                }

                this.state = 872;
                this.match(CParser.RightBracket);
                }
                break;
            case 3:
                {
                this.state = 873;
                this.match(CParser.LeftBracket);
                this.state = 874;
                this.match(CParser.Static);
                this.state = 876;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 17)) & ~0x1F) === 0 && ((1 << (_la - 17)) & 4194367) !== 0) || ((((_la - 55)) & ~0x1F) === 0 && ((1 << (_la - 55)) & 69633) !== 0)) {
                    {
                    this.state = 875;
                    this.typeQualifierList();
                    }
                }

                this.state = 878;
                this.assignmentExpression();
                this.state = 879;
                this.match(CParser.RightBracket);
                }
                break;
            case 4:
                {
                this.state = 881;
                this.match(CParser.LeftBracket);
                this.state = 882;
                this.typeQualifierList();
                this.state = 883;
                this.match(CParser.Static);
                this.state = 884;
                this.assignmentExpression();
                this.state = 885;
                this.match(CParser.RightBracket);
                }
                break;
            case 5:
                {
                this.state = 887;
                this.match(CParser.LeftBracket);
                this.state = 888;
                this.match(CParser.Star);
                this.state = 889;
                this.match(CParser.RightBracket);
                }
                break;
            case 6:
                {
                this.state = 890;
                this.match(CParser.LeftParen);
                this.state = 892;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 134217666) !== 0) || ((((_la - 34)) & ~0x1F) === 0 && ((1 << (_la - 34)) & 3988666931) !== 0) || ((((_la - 66)) & ~0x1F) === 0 && ((1 << (_la - 66)) & 5355) !== 0) || _la === 125) {
                    {
                    this.state = 891;
                    this.parameterTypeList();
                    }
                }

                this.state = 894;
                this.match(CParser.RightParen);
                this.state = 898;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 97, this.context);
                while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                    if (alternative === 1) {
                        {
                        {
                        this.state = 895;
                        this.gccDeclaratorExtension();
                        }
                        }
                    }
                    this.state = 900;
                    this.errorHandler.sync(this);
                    alternative = this.interpreter.adaptivePredict(this.tokenStream, 97, this.context);
                }
                }
                break;
            }
            this.context!.stop = this.tokenStream.LT(-1);
            this.state = 946;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 105, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    if (this.parseListeners != null) {
                        this.triggerExitRuleEvent();
                    }
                    previousContext = localContext;
                    {
                    this.state = 944;
                    this.errorHandler.sync(this);
                    switch (this.interpreter.adaptivePredict(this.tokenStream, 104, this.context) ) {
                    case 1:
                        {
                        localContext = new DirectAbstractDeclaratorContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CParser.RULE_directAbstractDeclarator);
                        this.state = 903;
                        if (!(this.precpred(this.context, 5))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 5)");
                        }
                        this.state = 904;
                        this.match(CParser.LeftBracket);
                        this.state = 906;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        if (((((_la - 17)) & ~0x1F) === 0 && ((1 << (_la - 17)) & 4194367) !== 0) || ((((_la - 55)) & ~0x1F) === 0 && ((1 << (_la - 55)) & 69633) !== 0)) {
                            {
                            this.state = 905;
                            this.typeQualifierList();
                            }
                        }

                        this.state = 909;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 62) !== 0) || ((((_la - 59)) & ~0x1F) === 0 && ((1 << (_la - 59)) & 1083393) !== 0) || ((((_la - 91)) & ~0x1F) === 0 && ((1 << (_la - 91)) & 12959) !== 0) || ((((_la - 125)) & ~0x1F) === 0 && ((1 << (_la - 125)) & 15) !== 0)) {
                            {
                            this.state = 908;
                            this.assignmentExpression();
                            }
                        }

                        this.state = 911;
                        this.match(CParser.RightBracket);
                        }
                        break;
                    case 2:
                        {
                        localContext = new DirectAbstractDeclaratorContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CParser.RULE_directAbstractDeclarator);
                        this.state = 912;
                        if (!(this.precpred(this.context, 4))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 4)");
                        }
                        this.state = 913;
                        this.match(CParser.LeftBracket);
                        this.state = 914;
                        this.match(CParser.Static);
                        this.state = 916;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        if (((((_la - 17)) & ~0x1F) === 0 && ((1 << (_la - 17)) & 4194367) !== 0) || ((((_la - 55)) & ~0x1F) === 0 && ((1 << (_la - 55)) & 69633) !== 0)) {
                            {
                            this.state = 915;
                            this.typeQualifierList();
                            }
                        }

                        this.state = 918;
                        this.assignmentExpression();
                        this.state = 919;
                        this.match(CParser.RightBracket);
                        }
                        break;
                    case 3:
                        {
                        localContext = new DirectAbstractDeclaratorContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CParser.RULE_directAbstractDeclarator);
                        this.state = 921;
                        if (!(this.precpred(this.context, 3))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 3)");
                        }
                        this.state = 922;
                        this.match(CParser.LeftBracket);
                        this.state = 923;
                        this.typeQualifierList();
                        this.state = 924;
                        this.match(CParser.Static);
                        this.state = 925;
                        this.assignmentExpression();
                        this.state = 926;
                        this.match(CParser.RightBracket);
                        }
                        break;
                    case 4:
                        {
                        localContext = new DirectAbstractDeclaratorContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CParser.RULE_directAbstractDeclarator);
                        this.state = 928;
                        if (!(this.precpred(this.context, 2))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 2)");
                        }
                        this.state = 929;
                        this.match(CParser.LeftBracket);
                        this.state = 930;
                        this.match(CParser.Star);
                        this.state = 931;
                        this.match(CParser.RightBracket);
                        }
                        break;
                    case 5:
                        {
                        localContext = new DirectAbstractDeclaratorContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CParser.RULE_directAbstractDeclarator);
                        this.state = 932;
                        if (!(this.precpred(this.context, 1))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 1)");
                        }
                        this.state = 933;
                        this.match(CParser.LeftParen);
                        this.state = 935;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 134217666) !== 0) || ((((_la - 34)) & ~0x1F) === 0 && ((1 << (_la - 34)) & 3988666931) !== 0) || ((((_la - 66)) & ~0x1F) === 0 && ((1 << (_la - 66)) & 5355) !== 0) || _la === 125) {
                            {
                            this.state = 934;
                            this.parameterTypeList();
                            }
                        }

                        this.state = 937;
                        this.match(CParser.RightParen);
                        this.state = 941;
                        this.errorHandler.sync(this);
                        alternative = this.interpreter.adaptivePredict(this.tokenStream, 103, this.context);
                        while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                            if (alternative === 1) {
                                {
                                {
                                this.state = 938;
                                this.gccDeclaratorExtension();
                                }
                                }
                            }
                            this.state = 943;
                            this.errorHandler.sync(this);
                            alternative = this.interpreter.adaptivePredict(this.tokenStream, 103, this.context);
                        }
                        }
                        break;
                    }
                    }
                }
                this.state = 948;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 105, this.context);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.unrollRecursionContexts(parentContext);
        }
        return localContext;
    }
    public typedefName(): TypedefNameContext {
        let localContext = new TypedefNameContext(this.context, this.state);
        this.enterRule(localContext, 130, CParser.RULE_typedefName);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 949;
            this.match(CParser.Identifier);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public initializer(): InitializerContext {
        let localContext = new InitializerContext(this.context, this.state);
        this.enterRule(localContext, 132, CParser.RULE_initializer);
        let _la: number;
        try {
            this.state = 959;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CParser.T__0:
            case CParser.T__1:
            case CParser.T__2:
            case CParser.T__3:
            case CParser.T__4:
            case CParser.Sizeof:
            case CParser.Alignof:
            case CParser.Generic:
            case CParser.LeftParen:
            case CParser.Plus:
            case CParser.PlusPlus:
            case CParser.Minus:
            case CParser.MinusMinus:
            case CParser.Star:
            case CParser.And:
            case CParser.AndAnd:
            case CParser.Not:
            case CParser.Tilde:
            case CParser.Identifier:
            case CParser.Constant:
            case CParser.DigitSequence:
            case CParser.StringLiteral:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 951;
                this.assignmentExpression();
                }
                break;
            case CParser.LeftBrace:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 952;
                this.match(CParser.LeftBrace);
                this.state = 953;
                this.initializerList();
                this.state = 955;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 108) {
                    {
                    this.state = 954;
                    this.match(CParser.Comma);
                    }
                }

                this.state = 957;
                this.match(CParser.RightBrace);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public initializerList(): InitializerListContext {
        let localContext = new InitializerListContext(this.context, this.state);
        this.enterRule(localContext, 134, CParser.RULE_initializerList);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 962;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 81 || _la === 123) {
                {
                this.state = 961;
                this.designation();
                }
            }

            this.state = 964;
            this.initializer();
            this.state = 972;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 110, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 965;
                    this.match(CParser.Comma);
                    this.state = 967;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if (_la === 81 || _la === 123) {
                        {
                        this.state = 966;
                        this.designation();
                        }
                    }

                    this.state = 969;
                    this.initializer();
                    }
                    }
                }
                this.state = 974;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 110, this.context);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public designation(): DesignationContext {
        let localContext = new DesignationContext(this.context, this.state);
        this.enterRule(localContext, 136, CParser.RULE_designation);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 975;
            this.designatorList();
            this.state = 976;
            this.match(CParser.Assign);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public designatorList(): DesignatorListContext {
        let localContext = new DesignatorListContext(this.context, this.state);
        this.enterRule(localContext, 138, CParser.RULE_designatorList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 979;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 978;
                this.designator();
                }
                }
                this.state = 981;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 81 || _la === 123);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public designator(): DesignatorContext {
        let localContext = new DesignatorContext(this.context, this.state);
        this.enterRule(localContext, 140, CParser.RULE_designator);
        try {
            this.state = 989;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CParser.LeftBracket:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 983;
                this.match(CParser.LeftBracket);
                this.state = 984;
                this.constantExpression();
                this.state = 985;
                this.match(CParser.RightBracket);
                }
                break;
            case CParser.Dot:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 987;
                this.match(CParser.Dot);
                this.state = 988;
                this.match(CParser.Identifier);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public staticAssertDeclaration(): StaticAssertDeclarationContext {
        let localContext = new StaticAssertDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 142, CParser.RULE_staticAssertDeclaration);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 991;
            this.match(CParser.StaticAssert);
            this.state = 992;
            this.match(CParser.LeftParen);
            this.state = 993;
            this.constantExpression();
            this.state = 994;
            this.match(CParser.Comma);
            this.state = 996;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 995;
                this.match(CParser.StringLiteral);
                }
                }
                this.state = 998;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 128);
            this.state = 1000;
            this.match(CParser.RightParen);
            this.state = 1001;
            this.match(CParser.Semi);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public statement(): StatementContext {
        let localContext = new StatementContext(this.context, this.state);
        this.enterRule(localContext, 144, CParser.RULE_statement);
        let _la: number;
        try {
            this.state = 1040;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 119, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1003;
                this.labeledStatement();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1004;
                this.compoundStatement();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 1005;
                this.expressionStatement();
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 1006;
                this.selectionStatement();
                }
                break;
            case 5:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 1007;
                this.iterationStatement();
                }
                break;
            case 6:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 1008;
                this.jumpStatement();
                }
                break;
            case 7:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 1009;
                _la = this.tokenStream.LA(1);
                if(!(_la === 32 || _la === 33)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 1010;
                _la = this.tokenStream.LA(1);
                if(!(_la === 21 || _la === 22 || _la === 67)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 1011;
                this.match(CParser.LeftParen);
                this.state = 1020;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 62) !== 0) || ((((_la - 59)) & ~0x1F) === 0 && ((1 << (_la - 59)) & 1083393) !== 0) || ((((_la - 91)) & ~0x1F) === 0 && ((1 << (_la - 91)) & 12959) !== 0) || ((((_la - 125)) & ~0x1F) === 0 && ((1 << (_la - 125)) & 15) !== 0)) {
                    {
                    this.state = 1012;
                    this.logicalOrExpression();
                    this.state = 1017;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    while (_la === 108) {
                        {
                        {
                        this.state = 1013;
                        this.match(CParser.Comma);
                        this.state = 1014;
                        this.logicalOrExpression();
                        }
                        }
                        this.state = 1019;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                    }
                    }
                }

                this.state = 1035;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 106) {
                    {
                    {
                    this.state = 1022;
                    this.match(CParser.Colon);
                    this.state = 1031;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 62) !== 0) || ((((_la - 59)) & ~0x1F) === 0 && ((1 << (_la - 59)) & 1083393) !== 0) || ((((_la - 91)) & ~0x1F) === 0 && ((1 << (_la - 91)) & 12959) !== 0) || ((((_la - 125)) & ~0x1F) === 0 && ((1 << (_la - 125)) & 15) !== 0)) {
                        {
                        this.state = 1023;
                        this.logicalOrExpression();
                        this.state = 1028;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        while (_la === 108) {
                            {
                            {
                            this.state = 1024;
                            this.match(CParser.Comma);
                            this.state = 1025;
                            this.logicalOrExpression();
                            }
                            }
                            this.state = 1030;
                            this.errorHandler.sync(this);
                            _la = this.tokenStream.LA(1);
                        }
                        }
                    }

                    }
                    }
                    this.state = 1037;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                this.state = 1038;
                this.match(CParser.RightParen);
                this.state = 1039;
                this.match(CParser.Semi);
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public labeledStatement(): LabeledStatementContext {
        let localContext = new LabeledStatementContext(this.context, this.state);
        this.enterRule(localContext, 146, CParser.RULE_labeledStatement);
        try {
            this.state = 1055;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CParser.Identifier:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1042;
                this.match(CParser.Identifier);
                this.state = 1043;
                this.match(CParser.Colon);
                this.state = 1045;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 120, this.context) ) {
                case 1:
                    {
                    this.state = 1044;
                    this.statement();
                    }
                    break;
                }
                }
                break;
            case CParser.Case:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1047;
                this.match(CParser.Case);
                this.state = 1048;
                this.constantExpression();
                this.state = 1049;
                this.match(CParser.Colon);
                this.state = 1050;
                this.statement();
                }
                break;
            case CParser.Default:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 1052;
                this.match(CParser.Default);
                this.state = 1053;
                this.match(CParser.Colon);
                this.state = 1054;
                this.statement();
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public compoundStatement(): CompoundStatementContext {
        let localContext = new CompoundStatementContext(this.context, this.state);
        this.enterRule(localContext, 148, CParser.RULE_compoundStatement);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1057;
            this.match(CParser.LeftBrace);
            this.state = 1059;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 134217726) !== 0) || ((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 4294963199) !== 0) || ((((_la - 64)) & ~0x1F) === 0 && ((1 << (_la - 64)) & 4161337343) !== 0) || ((((_la - 98)) & ~0x1F) === 0 && ((1 << (_la - 98)) & 2013266533) !== 0)) {
                {
                this.state = 1058;
                this.blockItemList();
                }
            }

            this.state = 1061;
            this.match(CParser.RightBrace);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public blockItemList(): BlockItemListContext {
        let localContext = new BlockItemListContext(this.context, this.state);
        this.enterRule(localContext, 150, CParser.RULE_blockItemList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1064;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 1063;
                this.blockItem();
                }
                }
                this.state = 1066;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 134217726) !== 0) || ((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 4294963199) !== 0) || ((((_la - 64)) & ~0x1F) === 0 && ((1 << (_la - 64)) & 4161337343) !== 0) || ((((_la - 98)) & ~0x1F) === 0 && ((1 << (_la - 98)) & 2013266533) !== 0));
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public blockItem(): BlockItemContext {
        let localContext = new BlockItemContext(this.context, this.state);
        this.enterRule(localContext, 152, CParser.RULE_blockItem);
        try {
            this.state = 1070;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 124, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1068;
                this.statement();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1069;
                this.declaration();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public expressionStatement(): ExpressionStatementContext {
        let localContext = new ExpressionStatementContext(this.context, this.state);
        this.enterRule(localContext, 154, CParser.RULE_expressionStatement);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1073;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 62) !== 0) || ((((_la - 59)) & ~0x1F) === 0 && ((1 << (_la - 59)) & 1083393) !== 0) || ((((_la - 91)) & ~0x1F) === 0 && ((1 << (_la - 91)) & 12959) !== 0) || ((((_la - 125)) & ~0x1F) === 0 && ((1 << (_la - 125)) & 15) !== 0)) {
                {
                this.state = 1072;
                this.expression();
                }
            }

            this.state = 1075;
            this.match(CParser.Semi);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public selectionStatement(): SelectionStatementContext {
        let localContext = new SelectionStatementContext(this.context, this.state);
        this.enterRule(localContext, 156, CParser.RULE_selectionStatement);
        try {
            this.state = 1092;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CParser.If:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1077;
                this.match(CParser.If);
                this.state = 1078;
                this.match(CParser.LeftParen);
                this.state = 1079;
                this.expression();
                this.state = 1080;
                this.match(CParser.RightParen);
                this.state = 1081;
                this.statement();
                this.state = 1084;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 126, this.context) ) {
                case 1:
                    {
                    this.state = 1082;
                    this.match(CParser.Else);
                    this.state = 1083;
                    this.statement();
                    }
                    break;
                }
                }
                break;
            case CParser.Switch:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1086;
                this.match(CParser.Switch);
                this.state = 1087;
                this.match(CParser.LeftParen);
                this.state = 1088;
                this.expression();
                this.state = 1089;
                this.match(CParser.RightParen);
                this.state = 1090;
                this.statement();
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public iterationStatement(): IterationStatementContext {
        let localContext = new IterationStatementContext(this.context, this.state);
        this.enterRule(localContext, 158, CParser.RULE_iterationStatement);
        try {
            this.state = 1114;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CParser.While:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1094;
                this.match(CParser.While);
                this.state = 1095;
                this.match(CParser.LeftParen);
                this.state = 1096;
                this.expression();
                this.state = 1097;
                this.match(CParser.RightParen);
                this.state = 1098;
                this.statement();
                }
                break;
            case CParser.Do:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1100;
                this.match(CParser.Do);
                this.state = 1101;
                this.statement();
                this.state = 1102;
                this.match(CParser.While);
                this.state = 1103;
                this.match(CParser.LeftParen);
                this.state = 1104;
                this.expression();
                this.state = 1105;
                this.match(CParser.RightParen);
                this.state = 1106;
                this.match(CParser.Semi);
                }
                break;
            case CParser.For:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 1108;
                this.match(CParser.For);
                this.state = 1109;
                this.match(CParser.LeftParen);
                this.state = 1110;
                this.forCondition();
                this.state = 1111;
                this.match(CParser.RightParen);
                this.state = 1112;
                this.statement();
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public forCondition(): ForConditionContext {
        let localContext = new ForConditionContext(this.context, this.state);
        this.enterRule(localContext, 160, CParser.RULE_forCondition);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1120;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 130, this.context) ) {
            case 1:
                {
                this.state = 1116;
                this.forDeclaration();
                }
                break;
            case 2:
                {
                this.state = 1118;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 62) !== 0) || ((((_la - 59)) & ~0x1F) === 0 && ((1 << (_la - 59)) & 1083393) !== 0) || ((((_la - 91)) & ~0x1F) === 0 && ((1 << (_la - 91)) & 12959) !== 0) || ((((_la - 125)) & ~0x1F) === 0 && ((1 << (_la - 125)) & 15) !== 0)) {
                    {
                    this.state = 1117;
                    this.expression();
                    }
                }

                }
                break;
            }
            this.state = 1122;
            this.match(CParser.Semi);
            this.state = 1124;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 62) !== 0) || ((((_la - 59)) & ~0x1F) === 0 && ((1 << (_la - 59)) & 1083393) !== 0) || ((((_la - 91)) & ~0x1F) === 0 && ((1 << (_la - 91)) & 12959) !== 0) || ((((_la - 125)) & ~0x1F) === 0 && ((1 << (_la - 125)) & 15) !== 0)) {
                {
                this.state = 1123;
                this.forExpression();
                }
            }

            this.state = 1126;
            this.match(CParser.Semi);
            this.state = 1128;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 62) !== 0) || ((((_la - 59)) & ~0x1F) === 0 && ((1 << (_la - 59)) & 1083393) !== 0) || ((((_la - 91)) & ~0x1F) === 0 && ((1 << (_la - 91)) & 12959) !== 0) || ((((_la - 125)) & ~0x1F) === 0 && ((1 << (_la - 125)) & 15) !== 0)) {
                {
                this.state = 1127;
                this.forExpression();
                }
            }

            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public forDeclaration(): ForDeclarationContext {
        let localContext = new ForDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 162, CParser.RULE_forDeclaration);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1130;
            this.declarationSpecifiers();
            this.state = 1132;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4194304000) !== 0) || ((((_la - 79)) & ~0x1F) === 0 && ((1 << (_la - 79)) & 8454145) !== 0) || _la === 125) {
                {
                this.state = 1131;
                this.initDeclaratorList();
                }
            }

            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public forExpression(): ForExpressionContext {
        let localContext = new ForExpressionContext(this.context, this.state);
        this.enterRule(localContext, 164, CParser.RULE_forExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1134;
            this.assignmentExpression();
            this.state = 1139;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 108) {
                {
                {
                this.state = 1135;
                this.match(CParser.Comma);
                this.state = 1136;
                this.assignmentExpression();
                }
                }
                this.state = 1141;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public jumpStatement(): JumpStatementContext {
        let localContext = new JumpStatementContext(this.context, this.state);
        this.enterRule(localContext, 166, CParser.RULE_jumpStatement);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1152;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 136, this.context) ) {
            case 1:
                {
                this.state = 1142;
                this.match(CParser.Goto);
                this.state = 1143;
                this.match(CParser.Identifier);
                }
                break;
            case 2:
                {
                this.state = 1144;
                this.match(CParser.Continue);
                }
                break;
            case 3:
                {
                this.state = 1145;
                this.match(CParser.Break);
                }
                break;
            case 4:
                {
                this.state = 1146;
                this.match(CParser.Return);
                this.state = 1148;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 62) !== 0) || ((((_la - 59)) & ~0x1F) === 0 && ((1 << (_la - 59)) & 1083393) !== 0) || ((((_la - 91)) & ~0x1F) === 0 && ((1 << (_la - 91)) & 12959) !== 0) || ((((_la - 125)) & ~0x1F) === 0 && ((1 << (_la - 125)) & 15) !== 0)) {
                    {
                    this.state = 1147;
                    this.expression();
                    }
                }

                }
                break;
            case 5:
                {
                this.state = 1150;
                this.match(CParser.Goto);
                this.state = 1151;
                this.unaryExpression();
                }
                break;
            }
            this.state = 1154;
            this.match(CParser.Semi);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public compilationUnit(): CompilationUnitContext {
        let localContext = new CompilationUnitContext(this.context, this.state);
        this.enterRule(localContext, 168, CParser.RULE_compilationUnit);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1157;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4294967234) !== 0) || ((((_la - 34)) & ~0x1F) === 0 && ((1 << (_la - 34)) & 3988666931) !== 0) || ((((_la - 66)) & ~0x1F) === 0 && ((1 << (_la - 66)) & 536886507) !== 0) || ((((_la - 102)) & ~0x1F) === 0 && ((1 << (_la - 102)) & 8388641) !== 0)) {
                {
                this.state = 1156;
                this.translationUnit();
                }
            }

            this.state = 1159;
            this.match(CParser.EOF);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public translationUnit(): TranslationUnitContext {
        let localContext = new TranslationUnitContext(this.context, this.state);
        this.enterRule(localContext, 170, CParser.RULE_translationUnit);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1162;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 1161;
                this.externalDeclaration();
                }
                }
                this.state = 1164;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4294967234) !== 0) || ((((_la - 34)) & ~0x1F) === 0 && ((1 << (_la - 34)) & 3988666931) !== 0) || ((((_la - 66)) & ~0x1F) === 0 && ((1 << (_la - 66)) & 536886507) !== 0) || ((((_la - 102)) & ~0x1F) === 0 && ((1 << (_la - 102)) & 8388641) !== 0));
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public externalDeclaration(): ExternalDeclarationContext {
        let localContext = new ExternalDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 172, CParser.RULE_externalDeclaration);
        try {
            this.state = 1169;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 139, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1166;
                this.functionDefinition();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1167;
                this.declaration();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 1168;
                this.match(CParser.Semi);
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public functionDefinition(): FunctionDefinitionContext {
        let localContext = new FunctionDefinitionContext(this.context, this.state);
        this.enterRule(localContext, 174, CParser.RULE_functionDefinition);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1173;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 140, this.context) ) {
            case 1:
                {
                this.state = 1171;
                this.declarationSpecifiers();
                }
                break;
            case 2:
                {
                this.state = 1172;
                this.implicitIntSpecifiers();
                }
                break;
            }
            this.state = 1175;
            this.declarator();
            this.state = 1177;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 134217666) !== 0) || ((((_la - 34)) & ~0x1F) === 0 && ((1 << (_la - 34)) & 3988666931) !== 0) || ((((_la - 66)) & ~0x1F) === 0 && ((1 << (_la - 66)) & 7403) !== 0) || _la === 125) {
                {
                this.state = 1176;
                this.declarationList();
                }
            }

            this.state = 1179;
            this.compoundStatement();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public declarationList(): DeclarationListContext {
        let localContext = new DeclarationListContext(this.context, this.state);
        this.enterRule(localContext, 176, CParser.RULE_declarationList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1182;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 1181;
                this.declaration();
                }
                }
                this.state = 1184;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 134217666) !== 0) || ((((_la - 34)) & ~0x1F) === 0 && ((1 << (_la - 34)) & 3988666931) !== 0) || ((((_la - 66)) & ~0x1F) === 0 && ((1 << (_la - 66)) & 7403) !== 0) || _la === 125);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }

    public override sempred(localContext: antlr.ParserRuleContext | null, ruleIndex: number, predIndex: number): boolean {
        switch (ruleIndex) {
        case 50:
            return this.directDeclarator_sempred(localContext as DirectDeclaratorContext, predIndex);
        case 64:
            return this.directAbstractDeclarator_sempred(localContext as DirectAbstractDeclaratorContext, predIndex);
        }
        return true;
    }
    private directDeclarator_sempred(localContext: DirectDeclaratorContext | null, predIndex: number): boolean {
        switch (predIndex) {
        case 0:
            return this.precpred(this.context, 9);
        case 1:
            return this.precpred(this.context, 8);
        case 2:
            return this.precpred(this.context, 7);
        case 3:
            return this.precpred(this.context, 6);
        case 4:
            return this.precpred(this.context, 5);
        case 5:
            return this.precpred(this.context, 4);
        }
        return true;
    }
    private directAbstractDeclarator_sempred(localContext: DirectAbstractDeclaratorContext | null, predIndex: number): boolean {
        switch (predIndex) {
        case 6:
            return this.precpred(this.context, 5);
        case 7:
            return this.precpred(this.context, 4);
        case 8:
            return this.precpred(this.context, 3);
        case 9:
            return this.precpred(this.context, 2);
        case 10:
            return this.precpred(this.context, 1);
        }
        return true;
    }

    public static readonly _serializedATN: number[] = [
        4,1,135,1187,2,0,7,0,2,1,7,1,2,2,7,2,2,3,7,3,2,4,7,4,2,5,7,5,2,6,
        7,6,2,7,7,7,2,8,7,8,2,9,7,9,2,10,7,10,2,11,7,11,2,12,7,12,2,13,7,
        13,2,14,7,14,2,15,7,15,2,16,7,16,2,17,7,17,2,18,7,18,2,19,7,19,2,
        20,7,20,2,21,7,21,2,22,7,22,2,23,7,23,2,24,7,24,2,25,7,25,2,26,7,
        26,2,27,7,27,2,28,7,28,2,29,7,29,2,30,7,30,2,31,7,31,2,32,7,32,2,
        33,7,33,2,34,7,34,2,35,7,35,2,36,7,36,2,37,7,37,2,38,7,38,2,39,7,
        39,2,40,7,40,2,41,7,41,2,42,7,42,2,43,7,43,2,44,7,44,2,45,7,45,2,
        46,7,46,2,47,7,47,2,48,7,48,2,49,7,49,2,50,7,50,2,51,7,51,2,52,7,
        52,2,53,7,53,2,54,7,54,2,55,7,55,2,56,7,56,2,57,7,57,2,58,7,58,2,
        59,7,59,2,60,7,60,2,61,7,61,2,62,7,62,2,63,7,63,2,64,7,64,2,65,7,
        65,2,66,7,66,2,67,7,67,2,68,7,68,2,69,7,69,2,70,7,70,2,71,7,71,2,
        72,7,72,2,73,7,73,2,74,7,74,2,75,7,75,2,76,7,76,2,77,7,77,2,78,7,
        78,2,79,7,79,2,80,7,80,2,81,7,81,2,82,7,82,2,83,7,83,2,84,7,84,2,
        85,7,85,2,86,7,86,2,87,7,87,2,88,7,88,1,0,1,0,1,0,4,0,182,8,0,11,
        0,12,0,183,1,0,1,0,1,0,1,0,1,0,1,0,3,0,192,8,0,1,0,1,0,1,0,1,0,1,
        0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,3,0,212,8,
        0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,2,1,2,1,2,5,2,224,8,2,10,2,12,2,
        227,9,2,1,3,1,3,3,3,231,8,3,1,3,1,3,1,3,1,4,1,4,3,4,238,8,4,1,4,
        1,4,1,4,1,4,1,4,1,4,3,4,246,8,4,1,4,1,4,3,4,250,8,4,1,4,1,4,1,4,
        1,4,1,4,1,4,3,4,258,8,4,1,4,1,4,1,4,1,4,1,4,5,4,265,8,4,10,4,12,
        4,268,9,4,1,5,1,5,1,5,5,5,273,8,5,10,5,12,5,276,9,5,1,6,5,6,279,
        8,6,10,6,12,6,282,9,6,1,6,1,6,1,6,1,6,1,6,1,6,1,6,1,6,1,6,1,6,1,
        6,3,6,295,8,6,1,7,1,7,1,8,3,8,300,8,8,1,8,1,8,1,8,1,8,1,8,1,8,1,
        8,3,8,309,8,8,1,9,1,9,1,9,5,9,314,8,9,10,9,12,9,317,9,9,1,10,1,10,
        1,10,5,10,322,8,10,10,10,12,10,325,9,10,1,11,1,11,1,11,5,11,330,
        8,11,10,11,12,11,333,9,11,1,12,1,12,1,12,5,12,338,8,12,10,12,12,
        12,341,9,12,1,13,1,13,1,13,5,13,346,8,13,10,13,12,13,349,9,13,1,
        14,1,14,1,14,5,14,354,8,14,10,14,12,14,357,9,14,1,15,1,15,1,15,5,
        15,362,8,15,10,15,12,15,365,9,15,1,16,1,16,1,16,5,16,370,8,16,10,
        16,12,16,373,9,16,1,17,1,17,1,17,5,17,378,8,17,10,17,12,17,381,9,
        17,1,18,1,18,1,18,5,18,386,8,18,10,18,12,18,389,9,18,1,19,1,19,1,
        19,1,19,1,19,1,19,3,19,397,8,19,1,20,1,20,1,20,1,20,1,20,1,20,3,
        20,405,8,20,1,21,1,21,1,22,1,22,1,22,5,22,412,8,22,10,22,12,22,415,
        9,22,1,23,1,23,1,24,1,24,1,24,1,24,1,24,1,24,1,24,1,24,1,24,1,24,
        1,24,1,24,3,24,431,8,24,1,25,4,25,434,8,25,11,25,12,25,435,1,26,
        5,26,439,8,26,10,26,12,26,442,9,26,1,26,1,26,5,26,446,8,26,10,26,
        12,26,449,9,26,1,27,5,27,452,8,27,10,27,12,27,455,9,27,1,27,1,27,
        5,27,459,8,27,10,27,12,27,462,9,27,1,28,1,28,1,28,1,28,3,28,468,
        8,28,1,29,1,29,1,29,1,29,1,29,3,29,475,8,29,1,30,1,30,1,30,5,30,
        480,8,30,10,30,12,30,483,9,30,1,31,1,31,1,31,3,31,488,8,31,1,32,
        1,32,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,
        1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,
        1,33,1,33,1,33,1,33,1,33,1,33,1,33,3,33,524,8,33,1,34,1,34,5,34,
        528,8,34,10,34,12,34,531,9,34,1,34,3,34,534,8,34,1,34,1,34,1,34,
        1,34,1,34,1,34,5,34,542,8,34,10,34,12,34,545,9,34,1,34,1,34,3,34,
        549,8,34,1,35,1,35,1,36,4,36,554,8,36,11,36,12,36,555,1,37,5,37,
        559,8,37,10,37,12,37,562,9,37,1,37,1,37,1,37,1,37,1,37,5,37,569,
        8,37,10,37,12,37,572,9,37,1,37,1,37,1,37,1,37,3,37,578,8,37,1,38,
        5,38,581,8,38,10,38,12,38,584,9,38,1,38,1,38,1,38,5,38,589,8,38,
        10,38,12,38,592,9,38,1,39,1,39,1,39,5,39,597,8,39,10,39,12,39,600,
        9,39,1,40,1,40,3,40,604,8,40,1,40,1,40,3,40,608,8,40,1,41,1,41,5,
        41,612,8,41,10,41,12,41,615,9,41,1,41,3,41,618,8,41,1,41,1,41,1,
        41,3,41,623,8,41,1,41,1,41,1,41,1,41,5,41,629,8,41,10,41,12,41,632,
        9,41,1,41,3,41,635,8,41,1,42,1,42,1,42,5,42,640,8,42,10,42,12,42,
        643,9,42,1,43,1,43,1,43,3,43,648,8,43,1,44,1,44,1,45,1,45,1,45,1,
        45,1,45,1,46,1,46,1,47,1,47,1,47,1,47,1,47,1,47,1,47,1,47,1,47,1,
        47,3,47,669,8,47,1,48,1,48,1,48,1,48,3,48,675,8,48,1,48,1,48,1,49,
        3,49,680,8,49,1,49,1,49,5,49,684,8,49,10,49,12,49,687,9,49,1,50,
        1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,
        1,50,1,50,1,50,3,50,706,8,50,1,50,1,50,1,50,3,50,711,8,50,1,50,3,
        50,714,8,50,1,50,1,50,1,50,1,50,1,50,3,50,721,8,50,1,50,1,50,1,50,
        1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,3,50,736,8,50,
        1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,3,50,748,8,50,
        1,50,5,50,751,8,50,10,50,12,50,754,9,50,1,51,1,51,1,52,1,52,1,52,
        4,52,761,8,52,11,52,12,52,762,1,52,1,52,3,52,767,8,52,1,53,1,53,
        1,53,1,53,1,53,1,53,1,53,1,54,3,54,777,8,54,1,54,1,54,3,54,781,8,
        54,5,54,783,8,54,10,54,12,54,786,9,54,1,55,1,55,1,55,3,55,791,8,
        55,1,55,3,55,794,8,55,1,56,1,56,3,56,798,8,56,4,56,800,8,56,11,56,
        12,56,801,1,57,4,57,805,8,57,11,57,12,57,806,1,58,1,58,1,58,3,58,
        812,8,58,1,59,1,59,1,59,5,59,817,8,59,10,59,12,59,820,9,59,1,60,
        1,60,1,60,1,60,1,60,3,60,827,8,60,3,60,829,8,60,1,61,1,61,1,61,5,
        61,834,8,61,10,61,12,61,837,9,61,1,62,1,62,3,62,841,8,62,1,63,1,
        63,3,63,845,8,63,1,63,1,63,5,63,849,8,63,10,63,12,63,852,9,63,3,
        63,854,8,63,1,64,1,64,1,64,1,64,1,64,5,64,861,8,64,10,64,12,64,864,
        9,64,1,64,1,64,3,64,868,8,64,1,64,3,64,871,8,64,1,64,1,64,1,64,1,
        64,3,64,877,8,64,1,64,1,64,1,64,1,64,1,64,1,64,1,64,1,64,1,64,1,
        64,1,64,1,64,1,64,1,64,3,64,893,8,64,1,64,1,64,5,64,897,8,64,10,
        64,12,64,900,9,64,3,64,902,8,64,1,64,1,64,1,64,3,64,907,8,64,1,64,
        3,64,910,8,64,1,64,1,64,1,64,1,64,1,64,3,64,917,8,64,1,64,1,64,1,
        64,1,64,1,64,1,64,1,64,1,64,1,64,1,64,1,64,1,64,1,64,1,64,1,64,1,
        64,1,64,3,64,936,8,64,1,64,1,64,5,64,940,8,64,10,64,12,64,943,9,
        64,5,64,945,8,64,10,64,12,64,948,9,64,1,65,1,65,1,66,1,66,1,66,1,
        66,3,66,956,8,66,1,66,1,66,3,66,960,8,66,1,67,3,67,963,8,67,1,67,
        1,67,1,67,3,67,968,8,67,1,67,5,67,971,8,67,10,67,12,67,974,9,67,
        1,68,1,68,1,68,1,69,4,69,980,8,69,11,69,12,69,981,1,70,1,70,1,70,
        1,70,1,70,1,70,3,70,990,8,70,1,71,1,71,1,71,1,71,1,71,4,71,997,8,
        71,11,71,12,71,998,1,71,1,71,1,71,1,72,1,72,1,72,1,72,1,72,1,72,
        1,72,1,72,1,72,1,72,1,72,1,72,5,72,1016,8,72,10,72,12,72,1019,9,
        72,3,72,1021,8,72,1,72,1,72,1,72,1,72,5,72,1027,8,72,10,72,12,72,
        1030,9,72,3,72,1032,8,72,5,72,1034,8,72,10,72,12,72,1037,9,72,1,
        72,1,72,3,72,1041,8,72,1,73,1,73,1,73,3,73,1046,8,73,1,73,1,73,1,
        73,1,73,1,73,1,73,1,73,1,73,3,73,1056,8,73,1,74,1,74,3,74,1060,8,
        74,1,74,1,74,1,75,4,75,1065,8,75,11,75,12,75,1066,1,76,1,76,3,76,
        1071,8,76,1,77,3,77,1074,8,77,1,77,1,77,1,78,1,78,1,78,1,78,1,78,
        1,78,1,78,3,78,1085,8,78,1,78,1,78,1,78,1,78,1,78,1,78,3,78,1093,
        8,78,1,79,1,79,1,79,1,79,1,79,1,79,1,79,1,79,1,79,1,79,1,79,1,79,
        1,79,1,79,1,79,1,79,1,79,1,79,1,79,1,79,3,79,1115,8,79,1,80,1,80,
        3,80,1119,8,80,3,80,1121,8,80,1,80,1,80,3,80,1125,8,80,1,80,1,80,
        3,80,1129,8,80,1,81,1,81,3,81,1133,8,81,1,82,1,82,1,82,5,82,1138,
        8,82,10,82,12,82,1141,9,82,1,83,1,83,1,83,1,83,1,83,1,83,3,83,1149,
        8,83,1,83,1,83,3,83,1153,8,83,1,83,1,83,1,84,3,84,1158,8,84,1,84,
        1,84,1,85,4,85,1163,8,85,11,85,12,85,1164,1,86,1,86,1,86,3,86,1170,
        8,86,1,87,1,87,3,87,1174,8,87,1,87,1,87,3,87,1178,8,87,1,87,1,87,
        1,88,4,88,1183,8,88,11,88,12,88,1184,1,88,3,447,460,590,2,100,128,
        89,0,2,4,6,8,10,12,14,16,18,20,22,24,26,28,30,32,34,36,38,40,42,
        44,46,48,50,52,54,56,58,60,62,64,66,68,70,72,74,76,78,80,82,84,86,
        88,90,92,94,96,98,100,102,104,106,108,110,112,114,116,118,120,122,
        124,126,128,130,132,134,136,138,140,142,144,146,148,150,152,154,
        156,158,160,162,164,166,168,170,172,174,176,0,20,1,0,122,123,3,0,
        59,59,92,92,94,94,3,0,4,5,59,59,70,70,5,0,91,91,93,93,95,95,98,98,
        103,104,1,0,95,97,2,0,91,91,93,93,1,0,89,90,1,0,85,88,1,0,120,121,
        1,0,109,119,7,0,6,6,35,35,46,46,54,54,60,60,63,63,78,78,1,0,9,11,
        1,0,15,16,2,0,61,61,64,64,5,0,17,22,39,39,55,55,67,67,71,71,2,0,
        25,25,27,31,1,0,32,33,2,0,79,80,108,108,2,0,95,95,102,102,2,0,21,
        22,67,67,1315,0,211,1,0,0,0,2,213,1,0,0,0,4,220,1,0,0,0,6,230,1,
        0,0,0,8,249,1,0,0,0,10,269,1,0,0,0,12,280,1,0,0,0,14,296,1,0,0,0,
        16,308,1,0,0,0,18,310,1,0,0,0,20,318,1,0,0,0,22,326,1,0,0,0,24,334,
        1,0,0,0,26,342,1,0,0,0,28,350,1,0,0,0,30,358,1,0,0,0,32,366,1,0,
        0,0,34,374,1,0,0,0,36,382,1,0,0,0,38,390,1,0,0,0,40,404,1,0,0,0,
        42,406,1,0,0,0,44,408,1,0,0,0,46,416,1,0,0,0,48,430,1,0,0,0,50,433,
        1,0,0,0,52,440,1,0,0,0,54,453,1,0,0,0,56,467,1,0,0,0,58,474,1,0,
        0,0,60,476,1,0,0,0,62,484,1,0,0,0,64,489,1,0,0,0,66,523,1,0,0,0,
        68,548,1,0,0,0,70,550,1,0,0,0,72,553,1,0,0,0,74,577,1,0,0,0,76,582,
        1,0,0,0,78,593,1,0,0,0,80,607,1,0,0,0,82,634,1,0,0,0,84,636,1,0,
        0,0,86,644,1,0,0,0,88,649,1,0,0,0,90,651,1,0,0,0,92,656,1,0,0,0,
        94,668,1,0,0,0,96,670,1,0,0,0,98,679,1,0,0,0,100,705,1,0,0,0,102,
        755,1,0,0,0,104,766,1,0,0,0,106,768,1,0,0,0,108,776,1,0,0,0,110,
        787,1,0,0,0,112,799,1,0,0,0,114,804,1,0,0,0,116,808,1,0,0,0,118,
        813,1,0,0,0,120,828,1,0,0,0,122,830,1,0,0,0,124,838,1,0,0,0,126,
        853,1,0,0,0,128,901,1,0,0,0,130,949,1,0,0,0,132,959,1,0,0,0,134,
        962,1,0,0,0,136,975,1,0,0,0,138,979,1,0,0,0,140,989,1,0,0,0,142,
        991,1,0,0,0,144,1040,1,0,0,0,146,1055,1,0,0,0,148,1057,1,0,0,0,150,
        1064,1,0,0,0,152,1070,1,0,0,0,154,1073,1,0,0,0,156,1092,1,0,0,0,
        158,1114,1,0,0,0,160,1120,1,0,0,0,162,1130,1,0,0,0,164,1134,1,0,
        0,0,166,1152,1,0,0,0,168,1157,1,0,0,0,170,1162,1,0,0,0,172,1169,
        1,0,0,0,174,1173,1,0,0,0,176,1182,1,0,0,0,178,212,5,125,0,0,179,
        212,5,126,0,0,180,182,5,128,0,0,181,180,1,0,0,0,182,183,1,0,0,0,
        183,181,1,0,0,0,183,184,1,0,0,0,184,212,1,0,0,0,185,186,5,79,0,0,
        186,187,3,44,22,0,187,188,5,80,0,0,188,212,1,0,0,0,189,212,3,2,1,
        0,190,192,5,1,0,0,191,190,1,0,0,0,191,192,1,0,0,0,192,193,1,0,0,
        0,193,194,5,79,0,0,194,195,3,148,74,0,195,196,5,80,0,0,196,212,1,
        0,0,0,197,198,5,2,0,0,198,199,5,79,0,0,199,200,3,12,6,0,200,201,
        5,108,0,0,201,202,3,124,62,0,202,203,5,80,0,0,203,212,1,0,0,0,204,
        205,5,3,0,0,205,206,5,79,0,0,206,207,3,124,62,0,207,208,5,108,0,
        0,208,209,3,12,6,0,209,210,5,80,0,0,210,212,1,0,0,0,211,178,1,0,
        0,0,211,179,1,0,0,0,211,181,1,0,0,0,211,185,1,0,0,0,211,189,1,0,
        0,0,211,191,1,0,0,0,211,197,1,0,0,0,211,204,1,0,0,0,212,1,1,0,0,
        0,213,214,5,74,0,0,214,215,5,79,0,0,215,216,3,40,20,0,216,217,5,
        108,0,0,217,218,3,4,2,0,218,219,5,80,0,0,219,3,1,0,0,0,220,225,3,
        6,3,0,221,222,5,108,0,0,222,224,3,6,3,0,223,221,1,0,0,0,224,227,
        1,0,0,0,225,223,1,0,0,0,225,226,1,0,0,0,226,5,1,0,0,0,227,225,1,
        0,0,0,228,231,3,124,62,0,229,231,5,41,0,0,230,228,1,0,0,0,230,229,
        1,0,0,0,231,232,1,0,0,0,232,233,5,106,0,0,233,234,3,40,20,0,234,
        7,1,0,0,0,235,250,3,0,0,0,236,238,5,1,0,0,237,236,1,0,0,0,237,238,
        1,0,0,0,238,239,1,0,0,0,239,240,5,79,0,0,240,241,3,124,62,0,241,
        242,5,80,0,0,242,243,5,83,0,0,243,245,3,134,67,0,244,246,5,108,0,
        0,245,244,1,0,0,0,245,246,1,0,0,0,246,247,1,0,0,0,247,248,5,84,0,
        0,248,250,1,0,0,0,249,235,1,0,0,0,249,237,1,0,0,0,250,266,1,0,0,
        0,251,252,5,81,0,0,252,253,3,44,22,0,253,254,5,82,0,0,254,265,1,
        0,0,0,255,257,5,79,0,0,256,258,3,10,5,0,257,256,1,0,0,0,257,258,
        1,0,0,0,258,259,1,0,0,0,259,265,5,80,0,0,260,261,7,0,0,0,261,265,
        5,125,0,0,262,265,5,92,0,0,263,265,5,94,0,0,264,251,1,0,0,0,264,
        255,1,0,0,0,264,260,1,0,0,0,264,262,1,0,0,0,264,263,1,0,0,0,265,
        268,1,0,0,0,266,264,1,0,0,0,266,267,1,0,0,0,267,9,1,0,0,0,268,266,
        1,0,0,0,269,274,3,40,20,0,270,271,5,108,0,0,271,273,3,40,20,0,272,
        270,1,0,0,0,273,276,1,0,0,0,274,272,1,0,0,0,274,275,1,0,0,0,275,
        11,1,0,0,0,276,274,1,0,0,0,277,279,7,1,0,0,278,277,1,0,0,0,279,282,
        1,0,0,0,280,278,1,0,0,0,280,281,1,0,0,0,281,294,1,0,0,0,282,280,
        1,0,0,0,283,295,3,8,4,0,284,285,3,14,7,0,285,286,3,16,8,0,286,295,
        1,0,0,0,287,288,7,2,0,0,288,289,5,79,0,0,289,290,3,124,62,0,290,
        291,5,80,0,0,291,295,1,0,0,0,292,293,5,100,0,0,293,295,5,125,0,0,
        294,283,1,0,0,0,294,284,1,0,0,0,294,287,1,0,0,0,294,292,1,0,0,0,
        295,13,1,0,0,0,296,297,7,3,0,0,297,15,1,0,0,0,298,300,5,1,0,0,299,
        298,1,0,0,0,299,300,1,0,0,0,300,301,1,0,0,0,301,302,5,79,0,0,302,
        303,3,124,62,0,303,304,5,80,0,0,304,305,3,16,8,0,305,309,1,0,0,0,
        306,309,3,12,6,0,307,309,5,127,0,0,308,299,1,0,0,0,308,306,1,0,0,
        0,308,307,1,0,0,0,309,17,1,0,0,0,310,315,3,16,8,0,311,312,7,4,0,
        0,312,314,3,16,8,0,313,311,1,0,0,0,314,317,1,0,0,0,315,313,1,0,0,
        0,315,316,1,0,0,0,316,19,1,0,0,0,317,315,1,0,0,0,318,323,3,18,9,
        0,319,320,7,5,0,0,320,322,3,18,9,0,321,319,1,0,0,0,322,325,1,0,0,
        0,323,321,1,0,0,0,323,324,1,0,0,0,324,21,1,0,0,0,325,323,1,0,0,0,
        326,331,3,20,10,0,327,328,7,6,0,0,328,330,3,20,10,0,329,327,1,0,
        0,0,330,333,1,0,0,0,331,329,1,0,0,0,331,332,1,0,0,0,332,23,1,0,0,
        0,333,331,1,0,0,0,334,339,3,22,11,0,335,336,7,7,0,0,336,338,3,22,
        11,0,337,335,1,0,0,0,338,341,1,0,0,0,339,337,1,0,0,0,339,340,1,0,
        0,0,340,25,1,0,0,0,341,339,1,0,0,0,342,347,3,24,12,0,343,344,7,8,
        0,0,344,346,3,24,12,0,345,343,1,0,0,0,346,349,1,0,0,0,347,345,1,
        0,0,0,347,348,1,0,0,0,348,27,1,0,0,0,349,347,1,0,0,0,350,355,3,26,
        13,0,351,352,5,98,0,0,352,354,3,26,13,0,353,351,1,0,0,0,354,357,
        1,0,0,0,355,353,1,0,0,0,355,356,1,0,0,0,356,29,1,0,0,0,357,355,1,
        0,0,0,358,363,3,28,14,0,359,360,5,102,0,0,360,362,3,28,14,0,361,
        359,1,0,0,0,362,365,1,0,0,0,363,361,1,0,0,0,363,364,1,0,0,0,364,
        31,1,0,0,0,365,363,1,0,0,0,366,371,3,30,15,0,367,368,5,99,0,0,368,
        370,3,30,15,0,369,367,1,0,0,0,370,373,1,0,0,0,371,369,1,0,0,0,371,
        372,1,0,0,0,372,33,1,0,0,0,373,371,1,0,0,0,374,379,3,32,16,0,375,
        376,5,100,0,0,376,378,3,32,16,0,377,375,1,0,0,0,378,381,1,0,0,0,
        379,377,1,0,0,0,379,380,1,0,0,0,380,35,1,0,0,0,381,379,1,0,0,0,382,
        387,3,34,17,0,383,384,5,101,0,0,384,386,3,34,17,0,385,383,1,0,0,
        0,386,389,1,0,0,0,387,385,1,0,0,0,387,388,1,0,0,0,388,37,1,0,0,0,
        389,387,1,0,0,0,390,396,3,36,18,0,391,392,5,105,0,0,392,393,3,44,
        22,0,393,394,5,106,0,0,394,395,3,38,19,0,395,397,1,0,0,0,396,391,
        1,0,0,0,396,397,1,0,0,0,397,39,1,0,0,0,398,405,3,38,19,0,399,400,
        3,12,6,0,400,401,3,42,21,0,401,402,3,40,20,0,402,405,1,0,0,0,403,
        405,5,127,0,0,404,398,1,0,0,0,404,399,1,0,0,0,404,403,1,0,0,0,405,
        41,1,0,0,0,406,407,7,9,0,0,407,43,1,0,0,0,408,413,3,40,20,0,409,
        410,5,108,0,0,410,412,3,40,20,0,411,409,1,0,0,0,412,415,1,0,0,0,
        413,411,1,0,0,0,413,414,1,0,0,0,414,45,1,0,0,0,415,413,1,0,0,0,416,
        417,3,38,19,0,417,47,1,0,0,0,418,419,3,52,26,0,419,420,3,60,30,0,
        420,421,5,107,0,0,421,431,1,0,0,0,422,423,3,50,25,0,423,424,3,60,
        30,0,424,425,5,107,0,0,425,431,1,0,0,0,426,427,3,52,26,0,427,428,
        5,107,0,0,428,431,1,0,0,0,429,431,3,142,71,0,430,418,1,0,0,0,430,
        422,1,0,0,0,430,426,1,0,0,0,430,429,1,0,0,0,431,49,1,0,0,0,432,434,
        3,56,28,0,433,432,1,0,0,0,434,435,1,0,0,0,435,433,1,0,0,0,435,436,
        1,0,0,0,436,51,1,0,0,0,437,439,3,56,28,0,438,437,1,0,0,0,439,442,
        1,0,0,0,440,438,1,0,0,0,440,441,1,0,0,0,441,443,1,0,0,0,442,440,
        1,0,0,0,443,447,3,66,33,0,444,446,3,58,29,0,445,444,1,0,0,0,446,
        449,1,0,0,0,447,448,1,0,0,0,447,445,1,0,0,0,448,53,1,0,0,0,449,447,
        1,0,0,0,450,452,3,56,28,0,451,450,1,0,0,0,452,455,1,0,0,0,453,451,
        1,0,0,0,453,454,1,0,0,0,454,456,1,0,0,0,455,453,1,0,0,0,456,460,
        3,66,33,0,457,459,3,58,29,0,458,457,1,0,0,0,459,462,1,0,0,0,460,
        461,1,0,0,0,460,458,1,0,0,0,461,55,1,0,0,0,462,460,1,0,0,0,463,468,
        3,64,32,0,464,468,3,92,46,0,465,468,3,94,47,0,466,468,3,96,48,0,
        467,463,1,0,0,0,467,464,1,0,0,0,467,465,1,0,0,0,467,466,1,0,0,0,
        468,57,1,0,0,0,469,475,3,64,32,0,470,475,3,66,33,0,471,475,3,92,
        46,0,472,475,3,94,47,0,473,475,3,96,48,0,474,469,1,0,0,0,474,470,
        1,0,0,0,474,471,1,0,0,0,474,472,1,0,0,0,474,473,1,0,0,0,475,59,1,
        0,0,0,476,481,3,62,31,0,477,478,5,108,0,0,478,480,3,62,31,0,479,
        477,1,0,0,0,480,483,1,0,0,0,481,479,1,0,0,0,481,482,1,0,0,0,482,
        61,1,0,0,0,483,481,1,0,0,0,484,487,3,98,49,0,485,486,5,109,0,0,486,
        488,3,132,66,0,487,485,1,0,0,0,487,488,1,0,0,0,488,63,1,0,0,0,489,
        490,7,10,0,0,490,65,1,0,0,0,491,524,5,66,0,0,492,524,5,38,0,0,493,
        524,5,57,0,0,494,524,5,52,0,0,495,524,5,53,0,0,496,524,5,47,0,0,
        497,524,5,43,0,0,498,524,5,58,0,0,499,524,5,7,0,0,500,524,5,8,0,
        0,501,524,5,65,0,0,502,524,5,72,0,0,503,524,5,73,0,0,504,524,5,9,
        0,0,505,524,5,10,0,0,506,524,5,11,0,0,507,524,5,12,0,0,508,524,5,
        13,0,0,509,524,5,14,0,0,510,511,5,1,0,0,511,512,5,79,0,0,512,513,
        7,11,0,0,513,524,5,80,0,0,514,524,3,90,45,0,515,524,3,68,34,0,516,
        524,3,82,41,0,517,524,3,130,65,0,518,519,7,12,0,0,519,520,5,79,0,
        0,520,521,3,46,23,0,521,522,5,80,0,0,522,524,1,0,0,0,523,491,1,0,
        0,0,523,492,1,0,0,0,523,493,1,0,0,0,523,494,1,0,0,0,523,495,1,0,
        0,0,523,496,1,0,0,0,523,497,1,0,0,0,523,498,1,0,0,0,523,499,1,0,
        0,0,523,500,1,0,0,0,523,501,1,0,0,0,523,502,1,0,0,0,523,503,1,0,
        0,0,523,504,1,0,0,0,523,505,1,0,0,0,523,506,1,0,0,0,523,507,1,0,
        0,0,523,508,1,0,0,0,523,509,1,0,0,0,523,510,1,0,0,0,523,514,1,0,
        0,0,523,515,1,0,0,0,523,516,1,0,0,0,523,517,1,0,0,0,523,518,1,0,
        0,0,524,67,1,0,0,0,525,529,3,70,35,0,526,528,3,106,53,0,527,526,
        1,0,0,0,528,531,1,0,0,0,529,527,1,0,0,0,529,530,1,0,0,0,530,533,
        1,0,0,0,531,529,1,0,0,0,532,534,5,125,0,0,533,532,1,0,0,0,533,534,
        1,0,0,0,534,535,1,0,0,0,535,536,5,83,0,0,536,537,3,72,36,0,537,538,
        5,84,0,0,538,549,1,0,0,0,539,543,3,70,35,0,540,542,3,106,53,0,541,
        540,1,0,0,0,542,545,1,0,0,0,543,541,1,0,0,0,543,544,1,0,0,0,544,
        546,1,0,0,0,545,543,1,0,0,0,546,547,5,125,0,0,547,549,1,0,0,0,548,
        525,1,0,0,0,548,539,1,0,0,0,549,69,1,0,0,0,550,551,7,13,0,0,551,
        71,1,0,0,0,552,554,3,74,37,0,553,552,1,0,0,0,554,555,1,0,0,0,555,
        553,1,0,0,0,555,556,1,0,0,0,556,73,1,0,0,0,557,559,3,106,53,0,558,
        557,1,0,0,0,559,562,1,0,0,0,560,558,1,0,0,0,560,561,1,0,0,0,561,
        563,1,0,0,0,562,560,1,0,0,0,563,564,3,76,38,0,564,565,3,78,39,0,
        565,566,5,107,0,0,566,578,1,0,0,0,567,569,3,106,53,0,568,567,1,0,
        0,0,569,572,1,0,0,0,570,568,1,0,0,0,570,571,1,0,0,0,571,573,1,0,
        0,0,572,570,1,0,0,0,573,574,3,76,38,0,574,575,5,107,0,0,575,578,
        1,0,0,0,576,578,3,142,71,0,577,560,1,0,0,0,577,570,1,0,0,0,577,576,
        1,0,0,0,578,75,1,0,0,0,579,581,3,92,46,0,580,579,1,0,0,0,581,584,
        1,0,0,0,582,580,1,0,0,0,582,583,1,0,0,0,583,585,1,0,0,0,584,582,
        1,0,0,0,585,590,3,66,33,0,586,589,3,66,33,0,587,589,3,92,46,0,588,
        586,1,0,0,0,588,587,1,0,0,0,589,592,1,0,0,0,590,591,1,0,0,0,590,
        588,1,0,0,0,591,77,1,0,0,0,592,590,1,0,0,0,593,598,3,80,40,0,594,
        595,5,108,0,0,595,597,3,80,40,0,596,594,1,0,0,0,597,600,1,0,0,0,
        598,596,1,0,0,0,598,599,1,0,0,0,599,79,1,0,0,0,600,598,1,0,0,0,601,
        608,3,98,49,0,602,604,3,98,49,0,603,602,1,0,0,0,603,604,1,0,0,0,
        604,605,1,0,0,0,605,606,5,106,0,0,606,608,3,46,23,0,607,601,1,0,
        0,0,607,603,1,0,0,0,608,81,1,0,0,0,609,613,5,45,0,0,610,612,3,106,
        53,0,611,610,1,0,0,0,612,615,1,0,0,0,613,611,1,0,0,0,613,614,1,0,
        0,0,614,617,1,0,0,0,615,613,1,0,0,0,616,618,5,125,0,0,617,616,1,
        0,0,0,617,618,1,0,0,0,618,619,1,0,0,0,619,620,5,83,0,0,620,622,3,
        84,42,0,621,623,5,108,0,0,622,621,1,0,0,0,622,623,1,0,0,0,623,624,
        1,0,0,0,624,625,5,84,0,0,625,635,1,0,0,0,626,630,5,45,0,0,627,629,
        3,106,53,0,628,627,1,0,0,0,629,632,1,0,0,0,630,628,1,0,0,0,630,631,
        1,0,0,0,631,633,1,0,0,0,632,630,1,0,0,0,633,635,5,125,0,0,634,609,
        1,0,0,0,634,626,1,0,0,0,635,83,1,0,0,0,636,641,3,86,43,0,637,638,
        5,108,0,0,638,640,3,86,43,0,639,637,1,0,0,0,640,643,1,0,0,0,641,
        639,1,0,0,0,641,642,1,0,0,0,642,85,1,0,0,0,643,641,1,0,0,0,644,647,
        3,88,44,0,645,646,5,109,0,0,646,648,3,46,23,0,647,645,1,0,0,0,647,
        648,1,0,0,0,648,87,1,0,0,0,649,650,5,125,0,0,650,89,1,0,0,0,651,
        652,5,71,0,0,652,653,5,79,0,0,653,654,3,124,62,0,654,655,5,80,0,
        0,655,91,1,0,0,0,656,657,7,14,0,0,657,93,1,0,0,0,658,669,5,51,0,
        0,659,669,5,76,0,0,660,669,5,23,0,0,661,669,5,24,0,0,662,669,5,25,
        0,0,663,669,3,106,53,0,664,665,5,26,0,0,665,666,5,79,0,0,666,667,
        5,125,0,0,667,669,5,80,0,0,668,658,1,0,0,0,668,659,1,0,0,0,668,660,
        1,0,0,0,668,661,1,0,0,0,668,662,1,0,0,0,668,663,1,0,0,0,668,664,
        1,0,0,0,669,95,1,0,0,0,670,671,5,69,0,0,671,674,5,79,0,0,672,675,
        3,124,62,0,673,675,3,46,23,0,674,672,1,0,0,0,674,673,1,0,0,0,675,
        676,1,0,0,0,676,677,5,80,0,0,677,97,1,0,0,0,678,680,3,112,56,0,679,
        678,1,0,0,0,679,680,1,0,0,0,680,681,1,0,0,0,681,685,3,100,50,0,682,
        684,3,104,52,0,683,682,1,0,0,0,684,687,1,0,0,0,685,683,1,0,0,0,685,
        686,1,0,0,0,686,99,1,0,0,0,687,685,1,0,0,0,688,689,6,50,-1,0,689,
        706,5,125,0,0,690,691,5,79,0,0,691,692,3,98,49,0,692,693,5,80,0,
        0,693,706,1,0,0,0,694,695,5,125,0,0,695,696,5,106,0,0,696,706,5,
        127,0,0,697,698,3,102,51,0,698,699,5,125,0,0,699,706,1,0,0,0,700,
        701,5,79,0,0,701,702,3,102,51,0,702,703,3,98,49,0,703,704,5,80,0,
        0,704,706,1,0,0,0,705,688,1,0,0,0,705,690,1,0,0,0,705,694,1,0,0,
        0,705,697,1,0,0,0,705,700,1,0,0,0,706,752,1,0,0,0,707,708,10,9,0,
        0,708,710,5,81,0,0,709,711,3,114,57,0,710,709,1,0,0,0,710,711,1,
        0,0,0,711,713,1,0,0,0,712,714,3,40,20,0,713,712,1,0,0,0,713,714,
        1,0,0,0,714,715,1,0,0,0,715,751,5,82,0,0,716,717,10,8,0,0,717,718,
        5,81,0,0,718,720,5,60,0,0,719,721,3,114,57,0,720,719,1,0,0,0,720,
        721,1,0,0,0,721,722,1,0,0,0,722,723,3,40,20,0,723,724,5,82,0,0,724,
        751,1,0,0,0,725,726,10,7,0,0,726,727,5,81,0,0,727,728,3,114,57,0,
        728,729,5,60,0,0,729,730,3,40,20,0,730,731,5,82,0,0,731,751,1,0,
        0,0,732,733,10,6,0,0,733,735,5,81,0,0,734,736,3,114,57,0,735,734,
        1,0,0,0,735,736,1,0,0,0,736,737,1,0,0,0,737,738,5,95,0,0,738,751,
        5,82,0,0,739,740,10,5,0,0,740,741,5,79,0,0,741,742,3,116,58,0,742,
        743,5,80,0,0,743,751,1,0,0,0,744,745,10,4,0,0,745,747,5,79,0,0,746,
        748,3,122,61,0,747,746,1,0,0,0,747,748,1,0,0,0,748,749,1,0,0,0,749,
        751,5,80,0,0,750,707,1,0,0,0,750,716,1,0,0,0,750,725,1,0,0,0,750,
        732,1,0,0,0,750,739,1,0,0,0,750,744,1,0,0,0,751,754,1,0,0,0,752,
        750,1,0,0,0,752,753,1,0,0,0,753,101,1,0,0,0,754,752,1,0,0,0,755,
        756,7,15,0,0,756,103,1,0,0,0,757,758,7,16,0,0,758,760,5,79,0,0,759,
        761,5,128,0,0,760,759,1,0,0,0,761,762,1,0,0,0,762,760,1,0,0,0,762,
        763,1,0,0,0,763,764,1,0,0,0,764,767,5,80,0,0,765,767,3,106,53,0,
        766,757,1,0,0,0,766,765,1,0,0,0,767,105,1,0,0,0,768,769,5,34,0,0,
        769,770,5,79,0,0,770,771,5,79,0,0,771,772,3,108,54,0,772,773,5,80,
        0,0,773,774,5,80,0,0,774,107,1,0,0,0,775,777,3,110,55,0,776,775,
        1,0,0,0,776,777,1,0,0,0,777,784,1,0,0,0,778,780,5,108,0,0,779,781,
        3,110,55,0,780,779,1,0,0,0,780,781,1,0,0,0,781,783,1,0,0,0,782,778,
        1,0,0,0,783,786,1,0,0,0,784,782,1,0,0,0,784,785,1,0,0,0,785,109,
        1,0,0,0,786,784,1,0,0,0,787,793,8,17,0,0,788,790,5,79,0,0,789,791,
        3,10,5,0,790,789,1,0,0,0,790,791,1,0,0,0,791,792,1,0,0,0,792,794,
        5,80,0,0,793,788,1,0,0,0,793,794,1,0,0,0,794,111,1,0,0,0,795,797,
        7,18,0,0,796,798,3,114,57,0,797,796,1,0,0,0,797,798,1,0,0,0,798,
        800,1,0,0,0,799,795,1,0,0,0,800,801,1,0,0,0,801,799,1,0,0,0,801,
        802,1,0,0,0,802,113,1,0,0,0,803,805,3,92,46,0,804,803,1,0,0,0,805,
        806,1,0,0,0,806,804,1,0,0,0,806,807,1,0,0,0,807,115,1,0,0,0,808,
        811,3,118,59,0,809,810,5,108,0,0,810,812,5,124,0,0,811,809,1,0,0,
        0,811,812,1,0,0,0,812,117,1,0,0,0,813,818,3,120,60,0,814,815,5,108,
        0,0,815,817,3,120,60,0,816,814,1,0,0,0,817,820,1,0,0,0,818,816,1,
        0,0,0,818,819,1,0,0,0,819,119,1,0,0,0,820,818,1,0,0,0,821,822,3,
        52,26,0,822,823,3,98,49,0,823,829,1,0,0,0,824,826,3,54,27,0,825,
        827,3,126,63,0,826,825,1,0,0,0,826,827,1,0,0,0,827,829,1,0,0,0,828,
        821,1,0,0,0,828,824,1,0,0,0,829,121,1,0,0,0,830,835,5,125,0,0,831,
        832,5,108,0,0,832,834,5,125,0,0,833,831,1,0,0,0,834,837,1,0,0,0,
        835,833,1,0,0,0,835,836,1,0,0,0,836,123,1,0,0,0,837,835,1,0,0,0,
        838,840,3,76,38,0,839,841,3,126,63,0,840,839,1,0,0,0,840,841,1,0,
        0,0,841,125,1,0,0,0,842,854,3,112,56,0,843,845,3,112,56,0,844,843,
        1,0,0,0,844,845,1,0,0,0,845,846,1,0,0,0,846,850,3,128,64,0,847,849,
        3,104,52,0,848,847,1,0,0,0,849,852,1,0,0,0,850,848,1,0,0,0,850,851,
        1,0,0,0,851,854,1,0,0,0,852,850,1,0,0,0,853,842,1,0,0,0,853,844,
        1,0,0,0,854,127,1,0,0,0,855,856,6,64,-1,0,856,857,5,79,0,0,857,858,
        3,126,63,0,858,862,5,80,0,0,859,861,3,104,52,0,860,859,1,0,0,0,861,
        864,1,0,0,0,862,860,1,0,0,0,862,863,1,0,0,0,863,902,1,0,0,0,864,
        862,1,0,0,0,865,867,5,81,0,0,866,868,3,114,57,0,867,866,1,0,0,0,
        867,868,1,0,0,0,868,870,1,0,0,0,869,871,3,40,20,0,870,869,1,0,0,
        0,870,871,1,0,0,0,871,872,1,0,0,0,872,902,5,82,0,0,873,874,5,81,
        0,0,874,876,5,60,0,0,875,877,3,114,57,0,876,875,1,0,0,0,876,877,
        1,0,0,0,877,878,1,0,0,0,878,879,3,40,20,0,879,880,5,82,0,0,880,902,
        1,0,0,0,881,882,5,81,0,0,882,883,3,114,57,0,883,884,5,60,0,0,884,
        885,3,40,20,0,885,886,5,82,0,0,886,902,1,0,0,0,887,888,5,81,0,0,
        888,889,5,95,0,0,889,902,5,82,0,0,890,892,5,79,0,0,891,893,3,116,
        58,0,892,891,1,0,0,0,892,893,1,0,0,0,893,894,1,0,0,0,894,898,5,80,
        0,0,895,897,3,104,52,0,896,895,1,0,0,0,897,900,1,0,0,0,898,896,1,
        0,0,0,898,899,1,0,0,0,899,902,1,0,0,0,900,898,1,0,0,0,901,855,1,
        0,0,0,901,865,1,0,0,0,901,873,1,0,0,0,901,881,1,0,0,0,901,887,1,
        0,0,0,901,890,1,0,0,0,902,946,1,0,0,0,903,904,10,5,0,0,904,906,5,
        81,0,0,905,907,3,114,57,0,906,905,1,0,0,0,906,907,1,0,0,0,907,909,
        1,0,0,0,908,910,3,40,20,0,909,908,1,0,0,0,909,910,1,0,0,0,910,911,
        1,0,0,0,911,945,5,82,0,0,912,913,10,4,0,0,913,914,5,81,0,0,914,916,
        5,60,0,0,915,917,3,114,57,0,916,915,1,0,0,0,916,917,1,0,0,0,917,
        918,1,0,0,0,918,919,3,40,20,0,919,920,5,82,0,0,920,945,1,0,0,0,921,
        922,10,3,0,0,922,923,5,81,0,0,923,924,3,114,57,0,924,925,5,60,0,
        0,925,926,3,40,20,0,926,927,5,82,0,0,927,945,1,0,0,0,928,929,10,
        2,0,0,929,930,5,81,0,0,930,931,5,95,0,0,931,945,5,82,0,0,932,933,
        10,1,0,0,933,935,5,79,0,0,934,936,3,116,58,0,935,934,1,0,0,0,935,
        936,1,0,0,0,936,937,1,0,0,0,937,941,5,80,0,0,938,940,3,104,52,0,
        939,938,1,0,0,0,940,943,1,0,0,0,941,939,1,0,0,0,941,942,1,0,0,0,
        942,945,1,0,0,0,943,941,1,0,0,0,944,903,1,0,0,0,944,912,1,0,0,0,
        944,921,1,0,0,0,944,928,1,0,0,0,944,932,1,0,0,0,945,948,1,0,0,0,
        946,944,1,0,0,0,946,947,1,0,0,0,947,129,1,0,0,0,948,946,1,0,0,0,
        949,950,5,125,0,0,950,131,1,0,0,0,951,960,3,40,20,0,952,953,5,83,
        0,0,953,955,3,134,67,0,954,956,5,108,0,0,955,954,1,0,0,0,955,956,
        1,0,0,0,956,957,1,0,0,0,957,958,5,84,0,0,958,960,1,0,0,0,959,951,
        1,0,0,0,959,952,1,0,0,0,960,133,1,0,0,0,961,963,3,136,68,0,962,961,
        1,0,0,0,962,963,1,0,0,0,963,964,1,0,0,0,964,972,3,132,66,0,965,967,
        5,108,0,0,966,968,3,136,68,0,967,966,1,0,0,0,967,968,1,0,0,0,968,
        969,1,0,0,0,969,971,3,132,66,0,970,965,1,0,0,0,971,974,1,0,0,0,972,
        970,1,0,0,0,972,973,1,0,0,0,973,135,1,0,0,0,974,972,1,0,0,0,975,
        976,3,138,69,0,976,977,5,109,0,0,977,137,1,0,0,0,978,980,3,140,70,
        0,979,978,1,0,0,0,980,981,1,0,0,0,981,979,1,0,0,0,981,982,1,0,0,
        0,982,139,1,0,0,0,983,984,5,81,0,0,984,985,3,46,23,0,985,986,5,82,
        0,0,986,990,1,0,0,0,987,988,5,123,0,0,988,990,5,125,0,0,989,983,
        1,0,0,0,989,987,1,0,0,0,990,141,1,0,0,0,991,992,5,77,0,0,992,993,
        5,79,0,0,993,994,3,46,23,0,994,996,5,108,0,0,995,997,5,128,0,0,996,
        995,1,0,0,0,997,998,1,0,0,0,998,996,1,0,0,0,998,999,1,0,0,0,999,
        1000,1,0,0,0,1000,1001,5,80,0,0,1001,1002,5,107,0,0,1002,143,1,0,
        0,0,1003,1041,3,146,73,0,1004,1041,3,148,74,0,1005,1041,3,154,77,
        0,1006,1041,3,156,78,0,1007,1041,3,158,79,0,1008,1041,3,166,83,0,
        1009,1010,7,16,0,0,1010,1011,7,19,0,0,1011,1020,5,79,0,0,1012,1017,
        3,36,18,0,1013,1014,5,108,0,0,1014,1016,3,36,18,0,1015,1013,1,0,
        0,0,1016,1019,1,0,0,0,1017,1015,1,0,0,0,1017,1018,1,0,0,0,1018,1021,
        1,0,0,0,1019,1017,1,0,0,0,1020,1012,1,0,0,0,1020,1021,1,0,0,0,1021,
        1035,1,0,0,0,1022,1031,5,106,0,0,1023,1028,3,36,18,0,1024,1025,5,
        108,0,0,1025,1027,3,36,18,0,1026,1024,1,0,0,0,1027,1030,1,0,0,0,
        1028,1026,1,0,0,0,1028,1029,1,0,0,0,1029,1032,1,0,0,0,1030,1028,
        1,0,0,0,1031,1023,1,0,0,0,1031,1032,1,0,0,0,1032,1034,1,0,0,0,1033,
        1022,1,0,0,0,1034,1037,1,0,0,0,1035,1033,1,0,0,0,1035,1036,1,0,0,
        0,1036,1038,1,0,0,0,1037,1035,1,0,0,0,1038,1039,5,80,0,0,1039,1041,
        5,107,0,0,1040,1003,1,0,0,0,1040,1004,1,0,0,0,1040,1005,1,0,0,0,
        1040,1006,1,0,0,0,1040,1007,1,0,0,0,1040,1008,1,0,0,0,1040,1009,
        1,0,0,0,1041,145,1,0,0,0,1042,1043,5,125,0,0,1043,1045,5,106,0,0,
        1044,1046,3,144,72,0,1045,1044,1,0,0,0,1045,1046,1,0,0,0,1046,1056,
        1,0,0,0,1047,1048,5,37,0,0,1048,1049,3,46,23,0,1049,1050,5,106,0,
        0,1050,1051,3,144,72,0,1051,1056,1,0,0,0,1052,1053,5,41,0,0,1053,
        1054,5,106,0,0,1054,1056,3,144,72,0,1055,1042,1,0,0,0,1055,1047,
        1,0,0,0,1055,1052,1,0,0,0,1056,147,1,0,0,0,1057,1059,5,83,0,0,1058,
        1060,3,150,75,0,1059,1058,1,0,0,0,1059,1060,1,0,0,0,1060,1061,1,
        0,0,0,1061,1062,5,84,0,0,1062,149,1,0,0,0,1063,1065,3,152,76,0,1064,
        1063,1,0,0,0,1065,1066,1,0,0,0,1066,1064,1,0,0,0,1066,1067,1,0,0,
        0,1067,151,1,0,0,0,1068,1071,3,144,72,0,1069,1071,3,48,24,0,1070,
        1068,1,0,0,0,1070,1069,1,0,0,0,1071,153,1,0,0,0,1072,1074,3,44,22,
        0,1073,1072,1,0,0,0,1073,1074,1,0,0,0,1074,1075,1,0,0,0,1075,1076,
        5,107,0,0,1076,155,1,0,0,0,1077,1078,5,50,0,0,1078,1079,5,79,0,0,
        1079,1080,3,44,22,0,1080,1081,5,80,0,0,1081,1084,3,144,72,0,1082,
        1083,5,44,0,0,1083,1085,3,144,72,0,1084,1082,1,0,0,0,1084,1085,1,
        0,0,0,1085,1093,1,0,0,0,1086,1087,5,62,0,0,1087,1088,5,79,0,0,1088,
        1089,3,44,22,0,1089,1090,5,80,0,0,1090,1091,3,144,72,0,1091,1093,
        1,0,0,0,1092,1077,1,0,0,0,1092,1086,1,0,0,0,1093,157,1,0,0,0,1094,
        1095,5,68,0,0,1095,1096,5,79,0,0,1096,1097,3,44,22,0,1097,1098,5,
        80,0,0,1098,1099,3,144,72,0,1099,1115,1,0,0,0,1100,1101,5,42,0,0,
        1101,1102,3,144,72,0,1102,1103,5,68,0,0,1103,1104,5,79,0,0,1104,
        1105,3,44,22,0,1105,1106,5,80,0,0,1106,1107,5,107,0,0,1107,1115,
        1,0,0,0,1108,1109,5,48,0,0,1109,1110,5,79,0,0,1110,1111,3,160,80,
        0,1111,1112,5,80,0,0,1112,1113,3,144,72,0,1113,1115,1,0,0,0,1114,
        1094,1,0,0,0,1114,1100,1,0,0,0,1114,1108,1,0,0,0,1115,159,1,0,0,
        0,1116,1121,3,162,81,0,1117,1119,3,44,22,0,1118,1117,1,0,0,0,1118,
        1119,1,0,0,0,1119,1121,1,0,0,0,1120,1116,1,0,0,0,1120,1118,1,0,0,
        0,1121,1122,1,0,0,0,1122,1124,5,107,0,0,1123,1125,3,164,82,0,1124,
        1123,1,0,0,0,1124,1125,1,0,0,0,1125,1126,1,0,0,0,1126,1128,5,107,
        0,0,1127,1129,3,164,82,0,1128,1127,1,0,0,0,1128,1129,1,0,0,0,1129,
        161,1,0,0,0,1130,1132,3,52,26,0,1131,1133,3,60,30,0,1132,1131,1,
        0,0,0,1132,1133,1,0,0,0,1133,163,1,0,0,0,1134,1139,3,40,20,0,1135,
        1136,5,108,0,0,1136,1138,3,40,20,0,1137,1135,1,0,0,0,1138,1141,1,
        0,0,0,1139,1137,1,0,0,0,1139,1140,1,0,0,0,1140,165,1,0,0,0,1141,
        1139,1,0,0,0,1142,1143,5,49,0,0,1143,1153,5,125,0,0,1144,1153,5,
        40,0,0,1145,1153,5,36,0,0,1146,1148,5,56,0,0,1147,1149,3,44,22,0,
        1148,1147,1,0,0,0,1148,1149,1,0,0,0,1149,1153,1,0,0,0,1150,1151,
        5,49,0,0,1151,1153,3,12,6,0,1152,1142,1,0,0,0,1152,1144,1,0,0,0,
        1152,1145,1,0,0,0,1152,1146,1,0,0,0,1152,1150,1,0,0,0,1153,1154,
        1,0,0,0,1154,1155,5,107,0,0,1155,167,1,0,0,0,1156,1158,3,170,85,
        0,1157,1156,1,0,0,0,1157,1158,1,0,0,0,1158,1159,1,0,0,0,1159,1160,
        5,0,0,1,1160,169,1,0,0,0,1161,1163,3,172,86,0,1162,1161,1,0,0,0,
        1163,1164,1,0,0,0,1164,1162,1,0,0,0,1164,1165,1,0,0,0,1165,171,1,
        0,0,0,1166,1170,3,174,87,0,1167,1170,3,48,24,0,1168,1170,5,107,0,
        0,1169,1166,1,0,0,0,1169,1167,1,0,0,0,1169,1168,1,0,0,0,1170,173,
        1,0,0,0,1171,1174,3,52,26,0,1172,1174,3,50,25,0,1173,1171,1,0,0,
        0,1173,1172,1,0,0,0,1173,1174,1,0,0,0,1174,1175,1,0,0,0,1175,1177,
        3,98,49,0,1176,1178,3,176,88,0,1177,1176,1,0,0,0,1177,1178,1,0,0,
        0,1178,1179,1,0,0,0,1179,1180,3,148,74,0,1180,175,1,0,0,0,1181,1183,
        3,48,24,0,1182,1181,1,0,0,0,1183,1184,1,0,0,0,1184,1182,1,0,0,0,
        1184,1185,1,0,0,0,1185,177,1,0,0,0,143,183,191,211,225,230,237,245,
        249,257,264,266,274,280,294,299,308,315,323,331,339,347,355,363,
        371,379,387,396,404,413,430,435,440,447,453,460,467,474,481,487,
        523,529,533,543,548,555,560,570,577,582,588,590,598,603,607,613,
        617,622,630,634,641,647,668,674,679,685,705,710,713,720,735,747,
        750,752,762,766,776,780,784,790,793,797,801,806,811,818,826,828,
        835,840,844,850,853,862,867,870,876,892,898,901,906,909,916,935,
        941,944,946,955,959,962,967,972,981,989,998,1017,1020,1028,1031,
        1035,1040,1045,1055,1059,1066,1070,1073,1084,1092,1114,1118,1120,
        1124,1128,1132,1139,1148,1152,1157,1164,1169,1173,1177,1184
    ];

    private static __ATN: antlr.ATN;
    public static get _ATN(): antlr.ATN {
        if (!CParser.__ATN) {
            CParser.__ATN = new antlr.ATNDeserializer().deserialize(CParser._serializedATN);
        }

        return CParser.__ATN;
    }


    private static readonly vocabulary = new antlr.Vocabulary(CParser.literalNames, CParser.symbolicNames, []);

    public override get vocabulary(): antlr.Vocabulary {
        return CParser.vocabulary;
    }

    // Written by scripts/parser-tables.ts. ANTLR builds these when the module loads.
    private static __decisionsToDFA: antlr.DFA[];
    private static get decisionsToDFA(): antlr.DFA[] {
        if (!CParser.__decisionsToDFA) {
            CParser.__decisionsToDFA = CParser._ATN.decisionToState.map( (ds: antlr.DecisionState, index: number) => new antlr.DFA(ds, index) );
        }

        return CParser.__decisionsToDFA;
    }
}

export class PrimaryExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Identifier(): antlr.TerminalNode | null {
        return this.getToken(CParser.Identifier, 0);
    }
    public Constant(): antlr.TerminalNode | null {
        return this.getToken(CParser.Constant, 0);
    }
    public StringLiteral(): antlr.TerminalNode[];
    public StringLiteral(i: number): antlr.TerminalNode | null;
    public StringLiteral(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.StringLiteral);
    	} else {
    		return this.getToken(CParser.StringLiteral, i);
    	}
    }
    public LeftParen(): antlr.TerminalNode | null {
        return this.getToken(CParser.LeftParen, 0);
    }
    public expression(): ExpressionContext | null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public RightParen(): antlr.TerminalNode | null {
        return this.getToken(CParser.RightParen, 0);
    }
    public genericSelection(): GenericSelectionContext | null {
        return this.getRuleContext(0, GenericSelectionContext);
    }
    public compoundStatement(): CompoundStatementContext | null {
        return this.getRuleContext(0, CompoundStatementContext);
    }
    public unaryExpression(): UnaryExpressionContext | null {
        return this.getRuleContext(0, UnaryExpressionContext);
    }
    public Comma(): antlr.TerminalNode | null {
        return this.getToken(CParser.Comma, 0);
    }
    public typeName(): TypeNameContext | null {
        return this.getRuleContext(0, TypeNameContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_primaryExpression;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterPrimaryExpression) {
             listener.enterPrimaryExpression(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitPrimaryExpression) {
             listener.exitPrimaryExpression(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitPrimaryExpression) {
            return visitor.visitPrimaryExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class GenericSelectionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Generic(): antlr.TerminalNode {
        return this.getToken(CParser.Generic, 0)!;
    }
    public LeftParen(): antlr.TerminalNode {
        return this.getToken(CParser.LeftParen, 0)!;
    }
    public assignmentExpression(): AssignmentExpressionContext {
        return this.getRuleContext(0, AssignmentExpressionContext)!;
    }
    public Comma(): antlr.TerminalNode {
        return this.getToken(CParser.Comma, 0)!;
    }
    public genericAssocList(): GenericAssocListContext {
        return this.getRuleContext(0, GenericAssocListContext)!;
    }
    public RightParen(): antlr.TerminalNode {
        return this.getToken(CParser.RightParen, 0)!;
    }
    public override get ruleIndex(): number {
        return CParser.RULE_genericSelection;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterGenericSelection) {
             listener.enterGenericSelection(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitGenericSelection) {
             listener.exitGenericSelection(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitGenericSelection) {
            return visitor.visitGenericSelection(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class GenericAssocListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public genericAssociation(): GenericAssociationContext[];
    public genericAssociation(i: number): GenericAssociationContext | null;
    public genericAssociation(i?: number): GenericAssociationContext[] | GenericAssociationContext | null {
        if (i === undefined) {
            return this.getRuleContexts(GenericAssociationContext);
        }

        return this.getRuleContext(i, GenericAssociationContext);
    }
    public Comma(): antlr.TerminalNode[];
    public Comma(i: number): antlr.TerminalNode | null;
    public Comma(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Comma);
    	} else {
    		return this.getToken(CParser.Comma, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_genericAssocList;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterGenericAssocList) {
             listener.enterGenericAssocList(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitGenericAssocList) {
             listener.exitGenericAssocList(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitGenericAssocList) {
            return visitor.visitGenericAssocList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class GenericAssociationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Colon(): antlr.TerminalNode {
        return this.getToken(CParser.Colon, 0)!;
    }
    public assignmentExpression(): AssignmentExpressionContext {
        return this.getRuleContext(0, AssignmentExpressionContext)!;
    }
    public typeName(): TypeNameContext | null {
        return this.getRuleContext(0, TypeNameContext);
    }
    public Default(): antlr.TerminalNode | null {
        return this.getToken(CParser.Default, 0);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_genericAssociation;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterGenericAssociation) {
             listener.enterGenericAssociation(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitGenericAssociation) {
             listener.exitGenericAssociation(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitGenericAssociation) {
            return visitor.visitGenericAssociation(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class PostfixExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public primaryExpression(): PrimaryExpressionContext | null {
        return this.getRuleContext(0, PrimaryExpressionContext);
    }
    public LeftParen(): antlr.TerminalNode[];
    public LeftParen(i: number): antlr.TerminalNode | null;
    public LeftParen(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.LeftParen);
    	} else {
    		return this.getToken(CParser.LeftParen, i);
    	}
    }
    public typeName(): TypeNameContext | null {
        return this.getRuleContext(0, TypeNameContext);
    }
    public RightParen(): antlr.TerminalNode[];
    public RightParen(i: number): antlr.TerminalNode | null;
    public RightParen(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.RightParen);
    	} else {
    		return this.getToken(CParser.RightParen, i);
    	}
    }
    public LeftBrace(): antlr.TerminalNode | null {
        return this.getToken(CParser.LeftBrace, 0);
    }
    public initializerList(): InitializerListContext | null {
        return this.getRuleContext(0, InitializerListContext);
    }
    public RightBrace(): antlr.TerminalNode | null {
        return this.getToken(CParser.RightBrace, 0);
    }
    public LeftBracket(): antlr.TerminalNode[];
    public LeftBracket(i: number): antlr.TerminalNode | null;
    public LeftBracket(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.LeftBracket);
    	} else {
    		return this.getToken(CParser.LeftBracket, i);
    	}
    }
    public expression(): ExpressionContext[];
    public expression(i: number): ExpressionContext | null;
    public expression(i?: number): ExpressionContext[] | ExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ExpressionContext);
        }

        return this.getRuleContext(i, ExpressionContext);
    }
    public RightBracket(): antlr.TerminalNode[];
    public RightBracket(i: number): antlr.TerminalNode | null;
    public RightBracket(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.RightBracket);
    	} else {
    		return this.getToken(CParser.RightBracket, i);
    	}
    }
    public Identifier(): antlr.TerminalNode[];
    public Identifier(i: number): antlr.TerminalNode | null;
    public Identifier(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Identifier);
    	} else {
    		return this.getToken(CParser.Identifier, i);
    	}
    }
    public PlusPlus(): antlr.TerminalNode[];
    public PlusPlus(i: number): antlr.TerminalNode | null;
    public PlusPlus(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.PlusPlus);
    	} else {
    		return this.getToken(CParser.PlusPlus, i);
    	}
    }
    public MinusMinus(): antlr.TerminalNode[];
    public MinusMinus(i: number): antlr.TerminalNode | null;
    public MinusMinus(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.MinusMinus);
    	} else {
    		return this.getToken(CParser.MinusMinus, i);
    	}
    }
    public Dot(): antlr.TerminalNode[];
    public Dot(i: number): antlr.TerminalNode | null;
    public Dot(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Dot);
    	} else {
    		return this.getToken(CParser.Dot, i);
    	}
    }
    public Arrow(): antlr.TerminalNode[];
    public Arrow(i: number): antlr.TerminalNode | null;
    public Arrow(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Arrow);
    	} else {
    		return this.getToken(CParser.Arrow, i);
    	}
    }
    public Comma(): antlr.TerminalNode | null {
        return this.getToken(CParser.Comma, 0);
    }
    public argumentExpressionList(): ArgumentExpressionListContext[];
    public argumentExpressionList(i: number): ArgumentExpressionListContext | null;
    public argumentExpressionList(i?: number): ArgumentExpressionListContext[] | ArgumentExpressionListContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ArgumentExpressionListContext);
        }

        return this.getRuleContext(i, ArgumentExpressionListContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_postfixExpression;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterPostfixExpression) {
             listener.enterPostfixExpression(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitPostfixExpression) {
             listener.exitPostfixExpression(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitPostfixExpression) {
            return visitor.visitPostfixExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ArgumentExpressionListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public assignmentExpression(): AssignmentExpressionContext[];
    public assignmentExpression(i: number): AssignmentExpressionContext | null;
    public assignmentExpression(i?: number): AssignmentExpressionContext[] | AssignmentExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(AssignmentExpressionContext);
        }

        return this.getRuleContext(i, AssignmentExpressionContext);
    }
    public Comma(): antlr.TerminalNode[];
    public Comma(i: number): antlr.TerminalNode | null;
    public Comma(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Comma);
    	} else {
    		return this.getToken(CParser.Comma, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_argumentExpressionList;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterArgumentExpressionList) {
             listener.enterArgumentExpressionList(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitArgumentExpressionList) {
             listener.exitArgumentExpressionList(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitArgumentExpressionList) {
            return visitor.visitArgumentExpressionList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class UnaryExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public postfixExpression(): PostfixExpressionContext | null {
        return this.getRuleContext(0, PostfixExpressionContext);
    }
    public unaryOperator(): UnaryOperatorContext | null {
        return this.getRuleContext(0, UnaryOperatorContext);
    }
    public castExpression(): CastExpressionContext | null {
        return this.getRuleContext(0, CastExpressionContext);
    }
    public LeftParen(): antlr.TerminalNode | null {
        return this.getToken(CParser.LeftParen, 0);
    }
    public typeName(): TypeNameContext | null {
        return this.getRuleContext(0, TypeNameContext);
    }
    public RightParen(): antlr.TerminalNode | null {
        return this.getToken(CParser.RightParen, 0);
    }
    public AndAnd(): antlr.TerminalNode | null {
        return this.getToken(CParser.AndAnd, 0);
    }
    public Identifier(): antlr.TerminalNode | null {
        return this.getToken(CParser.Identifier, 0);
    }
    public Sizeof(): antlr.TerminalNode[];
    public Sizeof(i: number): antlr.TerminalNode | null;
    public Sizeof(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Sizeof);
    	} else {
    		return this.getToken(CParser.Sizeof, i);
    	}
    }
    public Alignof(): antlr.TerminalNode | null {
        return this.getToken(CParser.Alignof, 0);
    }
    public PlusPlus(): antlr.TerminalNode[];
    public PlusPlus(i: number): antlr.TerminalNode | null;
    public PlusPlus(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.PlusPlus);
    	} else {
    		return this.getToken(CParser.PlusPlus, i);
    	}
    }
    public MinusMinus(): antlr.TerminalNode[];
    public MinusMinus(i: number): antlr.TerminalNode | null;
    public MinusMinus(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.MinusMinus);
    	} else {
    		return this.getToken(CParser.MinusMinus, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_unaryExpression;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterUnaryExpression) {
             listener.enterUnaryExpression(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitUnaryExpression) {
             listener.exitUnaryExpression(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitUnaryExpression) {
            return visitor.visitUnaryExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class UnaryOperatorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public And(): antlr.TerminalNode | null {
        return this.getToken(CParser.And, 0);
    }
    public Star(): antlr.TerminalNode | null {
        return this.getToken(CParser.Star, 0);
    }
    public Plus(): antlr.TerminalNode | null {
        return this.getToken(CParser.Plus, 0);
    }
    public Minus(): antlr.TerminalNode | null {
        return this.getToken(CParser.Minus, 0);
    }
    public Tilde(): antlr.TerminalNode | null {
        return this.getToken(CParser.Tilde, 0);
    }
    public Not(): antlr.TerminalNode | null {
        return this.getToken(CParser.Not, 0);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_unaryOperator;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterUnaryOperator) {
             listener.enterUnaryOperator(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitUnaryOperator) {
             listener.exitUnaryOperator(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitUnaryOperator) {
            return visitor.visitUnaryOperator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class CastExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LeftParen(): antlr.TerminalNode | null {
        return this.getToken(CParser.LeftParen, 0);
    }
    public typeName(): TypeNameContext | null {
        return this.getRuleContext(0, TypeNameContext);
    }
    public RightParen(): antlr.TerminalNode | null {
        return this.getToken(CParser.RightParen, 0);
    }
    public castExpression(): CastExpressionContext | null {
        return this.getRuleContext(0, CastExpressionContext);
    }
    public unaryExpression(): UnaryExpressionContext | null {
        return this.getRuleContext(0, UnaryExpressionContext);
    }
    public DigitSequence(): antlr.TerminalNode | null {
        return this.getToken(CParser.DigitSequence, 0);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_castExpression;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterCastExpression) {
             listener.enterCastExpression(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitCastExpression) {
             listener.exitCastExpression(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitCastExpression) {
            return visitor.visitCastExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MultiplicativeExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public castExpression(): CastExpressionContext[];
    public castExpression(i: number): CastExpressionContext | null;
    public castExpression(i?: number): CastExpressionContext[] | CastExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(CastExpressionContext);
        }

        return this.getRuleContext(i, CastExpressionContext);
    }
    public Star(): antlr.TerminalNode[];
    public Star(i: number): antlr.TerminalNode | null;
    public Star(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Star);
    	} else {
    		return this.getToken(CParser.Star, i);
    	}
    }
    public Div(): antlr.TerminalNode[];
    public Div(i: number): antlr.TerminalNode | null;
    public Div(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Div);
    	} else {
    		return this.getToken(CParser.Div, i);
    	}
    }
    public Mod(): antlr.TerminalNode[];
    public Mod(i: number): antlr.TerminalNode | null;
    public Mod(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Mod);
    	} else {
    		return this.getToken(CParser.Mod, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_multiplicativeExpression;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterMultiplicativeExpression) {
             listener.enterMultiplicativeExpression(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitMultiplicativeExpression) {
             listener.exitMultiplicativeExpression(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitMultiplicativeExpression) {
            return visitor.visitMultiplicativeExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AdditiveExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public multiplicativeExpression(): MultiplicativeExpressionContext[];
    public multiplicativeExpression(i: number): MultiplicativeExpressionContext | null;
    public multiplicativeExpression(i?: number): MultiplicativeExpressionContext[] | MultiplicativeExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(MultiplicativeExpressionContext);
        }

        return this.getRuleContext(i, MultiplicativeExpressionContext);
    }
    public Plus(): antlr.TerminalNode[];
    public Plus(i: number): antlr.TerminalNode | null;
    public Plus(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Plus);
    	} else {
    		return this.getToken(CParser.Plus, i);
    	}
    }
    public Minus(): antlr.TerminalNode[];
    public Minus(i: number): antlr.TerminalNode | null;
    public Minus(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Minus);
    	} else {
    		return this.getToken(CParser.Minus, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_additiveExpression;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterAdditiveExpression) {
             listener.enterAdditiveExpression(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitAdditiveExpression) {
             listener.exitAdditiveExpression(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitAdditiveExpression) {
            return visitor.visitAdditiveExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ShiftExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public additiveExpression(): AdditiveExpressionContext[];
    public additiveExpression(i: number): AdditiveExpressionContext | null;
    public additiveExpression(i?: number): AdditiveExpressionContext[] | AdditiveExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(AdditiveExpressionContext);
        }

        return this.getRuleContext(i, AdditiveExpressionContext);
    }
    public LeftShift(): antlr.TerminalNode[];
    public LeftShift(i: number): antlr.TerminalNode | null;
    public LeftShift(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.LeftShift);
    	} else {
    		return this.getToken(CParser.LeftShift, i);
    	}
    }
    public RightShift(): antlr.TerminalNode[];
    public RightShift(i: number): antlr.TerminalNode | null;
    public RightShift(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.RightShift);
    	} else {
    		return this.getToken(CParser.RightShift, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_shiftExpression;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterShiftExpression) {
             listener.enterShiftExpression(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitShiftExpression) {
             listener.exitShiftExpression(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitShiftExpression) {
            return visitor.visitShiftExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class RelationalExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public shiftExpression(): ShiftExpressionContext[];
    public shiftExpression(i: number): ShiftExpressionContext | null;
    public shiftExpression(i?: number): ShiftExpressionContext[] | ShiftExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ShiftExpressionContext);
        }

        return this.getRuleContext(i, ShiftExpressionContext);
    }
    public Less(): antlr.TerminalNode[];
    public Less(i: number): antlr.TerminalNode | null;
    public Less(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Less);
    	} else {
    		return this.getToken(CParser.Less, i);
    	}
    }
    public Greater(): antlr.TerminalNode[];
    public Greater(i: number): antlr.TerminalNode | null;
    public Greater(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Greater);
    	} else {
    		return this.getToken(CParser.Greater, i);
    	}
    }
    public LessEqual(): antlr.TerminalNode[];
    public LessEqual(i: number): antlr.TerminalNode | null;
    public LessEqual(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.LessEqual);
    	} else {
    		return this.getToken(CParser.LessEqual, i);
    	}
    }
    public GreaterEqual(): antlr.TerminalNode[];
    public GreaterEqual(i: number): antlr.TerminalNode | null;
    public GreaterEqual(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.GreaterEqual);
    	} else {
    		return this.getToken(CParser.GreaterEqual, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_relationalExpression;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterRelationalExpression) {
             listener.enterRelationalExpression(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitRelationalExpression) {
             listener.exitRelationalExpression(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitRelationalExpression) {
            return visitor.visitRelationalExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class EqualityExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public relationalExpression(): RelationalExpressionContext[];
    public relationalExpression(i: number): RelationalExpressionContext | null;
    public relationalExpression(i?: number): RelationalExpressionContext[] | RelationalExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(RelationalExpressionContext);
        }

        return this.getRuleContext(i, RelationalExpressionContext);
    }
    public Equal(): antlr.TerminalNode[];
    public Equal(i: number): antlr.TerminalNode | null;
    public Equal(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Equal);
    	} else {
    		return this.getToken(CParser.Equal, i);
    	}
    }
    public NotEqual(): antlr.TerminalNode[];
    public NotEqual(i: number): antlr.TerminalNode | null;
    public NotEqual(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.NotEqual);
    	} else {
    		return this.getToken(CParser.NotEqual, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_equalityExpression;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterEqualityExpression) {
             listener.enterEqualityExpression(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitEqualityExpression) {
             listener.exitEqualityExpression(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitEqualityExpression) {
            return visitor.visitEqualityExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AndExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public equalityExpression(): EqualityExpressionContext[];
    public equalityExpression(i: number): EqualityExpressionContext | null;
    public equalityExpression(i?: number): EqualityExpressionContext[] | EqualityExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(EqualityExpressionContext);
        }

        return this.getRuleContext(i, EqualityExpressionContext);
    }
    public And(): antlr.TerminalNode[];
    public And(i: number): antlr.TerminalNode | null;
    public And(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.And);
    	} else {
    		return this.getToken(CParser.And, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_andExpression;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterAndExpression) {
             listener.enterAndExpression(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitAndExpression) {
             listener.exitAndExpression(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitAndExpression) {
            return visitor.visitAndExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ExclusiveOrExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public andExpression(): AndExpressionContext[];
    public andExpression(i: number): AndExpressionContext | null;
    public andExpression(i?: number): AndExpressionContext[] | AndExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(AndExpressionContext);
        }

        return this.getRuleContext(i, AndExpressionContext);
    }
    public Caret(): antlr.TerminalNode[];
    public Caret(i: number): antlr.TerminalNode | null;
    public Caret(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Caret);
    	} else {
    		return this.getToken(CParser.Caret, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_exclusiveOrExpression;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterExclusiveOrExpression) {
             listener.enterExclusiveOrExpression(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitExclusiveOrExpression) {
             listener.exitExclusiveOrExpression(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitExclusiveOrExpression) {
            return visitor.visitExclusiveOrExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class InclusiveOrExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public exclusiveOrExpression(): ExclusiveOrExpressionContext[];
    public exclusiveOrExpression(i: number): ExclusiveOrExpressionContext | null;
    public exclusiveOrExpression(i?: number): ExclusiveOrExpressionContext[] | ExclusiveOrExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ExclusiveOrExpressionContext);
        }

        return this.getRuleContext(i, ExclusiveOrExpressionContext);
    }
    public Or(): antlr.TerminalNode[];
    public Or(i: number): antlr.TerminalNode | null;
    public Or(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Or);
    	} else {
    		return this.getToken(CParser.Or, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_inclusiveOrExpression;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterInclusiveOrExpression) {
             listener.enterInclusiveOrExpression(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitInclusiveOrExpression) {
             listener.exitInclusiveOrExpression(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitInclusiveOrExpression) {
            return visitor.visitInclusiveOrExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class LogicalAndExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public inclusiveOrExpression(): InclusiveOrExpressionContext[];
    public inclusiveOrExpression(i: number): InclusiveOrExpressionContext | null;
    public inclusiveOrExpression(i?: number): InclusiveOrExpressionContext[] | InclusiveOrExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(InclusiveOrExpressionContext);
        }

        return this.getRuleContext(i, InclusiveOrExpressionContext);
    }
    public AndAnd(): antlr.TerminalNode[];
    public AndAnd(i: number): antlr.TerminalNode | null;
    public AndAnd(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.AndAnd);
    	} else {
    		return this.getToken(CParser.AndAnd, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_logicalAndExpression;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterLogicalAndExpression) {
             listener.enterLogicalAndExpression(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitLogicalAndExpression) {
             listener.exitLogicalAndExpression(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitLogicalAndExpression) {
            return visitor.visitLogicalAndExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class LogicalOrExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public logicalAndExpression(): LogicalAndExpressionContext[];
    public logicalAndExpression(i: number): LogicalAndExpressionContext | null;
    public logicalAndExpression(i?: number): LogicalAndExpressionContext[] | LogicalAndExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(LogicalAndExpressionContext);
        }

        return this.getRuleContext(i, LogicalAndExpressionContext);
    }
    public OrOr(): antlr.TerminalNode[];
    public OrOr(i: number): antlr.TerminalNode | null;
    public OrOr(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.OrOr);
    	} else {
    		return this.getToken(CParser.OrOr, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_logicalOrExpression;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterLogicalOrExpression) {
             listener.enterLogicalOrExpression(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitLogicalOrExpression) {
             listener.exitLogicalOrExpression(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitLogicalOrExpression) {
            return visitor.visitLogicalOrExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ConditionalExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public logicalOrExpression(): LogicalOrExpressionContext {
        return this.getRuleContext(0, LogicalOrExpressionContext)!;
    }
    public Question(): antlr.TerminalNode | null {
        return this.getToken(CParser.Question, 0);
    }
    public expression(): ExpressionContext | null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public Colon(): antlr.TerminalNode | null {
        return this.getToken(CParser.Colon, 0);
    }
    public conditionalExpression(): ConditionalExpressionContext | null {
        return this.getRuleContext(0, ConditionalExpressionContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_conditionalExpression;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterConditionalExpression) {
             listener.enterConditionalExpression(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitConditionalExpression) {
             listener.exitConditionalExpression(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitConditionalExpression) {
            return visitor.visitConditionalExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AssignmentExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public conditionalExpression(): ConditionalExpressionContext | null {
        return this.getRuleContext(0, ConditionalExpressionContext);
    }
    public unaryExpression(): UnaryExpressionContext | null {
        return this.getRuleContext(0, UnaryExpressionContext);
    }
    public assignmentOperator(): AssignmentOperatorContext | null {
        return this.getRuleContext(0, AssignmentOperatorContext);
    }
    public assignmentExpression(): AssignmentExpressionContext | null {
        return this.getRuleContext(0, AssignmentExpressionContext);
    }
    public DigitSequence(): antlr.TerminalNode | null {
        return this.getToken(CParser.DigitSequence, 0);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_assignmentExpression;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterAssignmentExpression) {
             listener.enterAssignmentExpression(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitAssignmentExpression) {
             listener.exitAssignmentExpression(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitAssignmentExpression) {
            return visitor.visitAssignmentExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AssignmentOperatorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Assign(): antlr.TerminalNode | null {
        return this.getToken(CParser.Assign, 0);
    }
    public StarAssign(): antlr.TerminalNode | null {
        return this.getToken(CParser.StarAssign, 0);
    }
    public DivAssign(): antlr.TerminalNode | null {
        return this.getToken(CParser.DivAssign, 0);
    }
    public ModAssign(): antlr.TerminalNode | null {
        return this.getToken(CParser.ModAssign, 0);
    }
    public PlusAssign(): antlr.TerminalNode | null {
        return this.getToken(CParser.PlusAssign, 0);
    }
    public MinusAssign(): antlr.TerminalNode | null {
        return this.getToken(CParser.MinusAssign, 0);
    }
    public LeftShiftAssign(): antlr.TerminalNode | null {
        return this.getToken(CParser.LeftShiftAssign, 0);
    }
    public RightShiftAssign(): antlr.TerminalNode | null {
        return this.getToken(CParser.RightShiftAssign, 0);
    }
    public AndAssign(): antlr.TerminalNode | null {
        return this.getToken(CParser.AndAssign, 0);
    }
    public XorAssign(): antlr.TerminalNode | null {
        return this.getToken(CParser.XorAssign, 0);
    }
    public OrAssign(): antlr.TerminalNode | null {
        return this.getToken(CParser.OrAssign, 0);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_assignmentOperator;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterAssignmentOperator) {
             listener.enterAssignmentOperator(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitAssignmentOperator) {
             listener.exitAssignmentOperator(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitAssignmentOperator) {
            return visitor.visitAssignmentOperator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public assignmentExpression(): AssignmentExpressionContext[];
    public assignmentExpression(i: number): AssignmentExpressionContext | null;
    public assignmentExpression(i?: number): AssignmentExpressionContext[] | AssignmentExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(AssignmentExpressionContext);
        }

        return this.getRuleContext(i, AssignmentExpressionContext);
    }
    public Comma(): antlr.TerminalNode[];
    public Comma(i: number): antlr.TerminalNode | null;
    public Comma(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Comma);
    	} else {
    		return this.getToken(CParser.Comma, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_expression;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterExpression) {
             listener.enterExpression(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitExpression) {
             listener.exitExpression(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitExpression) {
            return visitor.visitExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ConstantExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public conditionalExpression(): ConditionalExpressionContext {
        return this.getRuleContext(0, ConditionalExpressionContext)!;
    }
    public override get ruleIndex(): number {
        return CParser.RULE_constantExpression;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterConstantExpression) {
             listener.enterConstantExpression(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitConstantExpression) {
             listener.exitConstantExpression(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitConstantExpression) {
            return visitor.visitConstantExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public declarationSpecifiers(): DeclarationSpecifiersContext | null {
        return this.getRuleContext(0, DeclarationSpecifiersContext);
    }
    public initDeclaratorList(): InitDeclaratorListContext | null {
        return this.getRuleContext(0, InitDeclaratorListContext);
    }
    public Semi(): antlr.TerminalNode | null {
        return this.getToken(CParser.Semi, 0);
    }
    public implicitIntSpecifiers(): ImplicitIntSpecifiersContext | null {
        return this.getRuleContext(0, ImplicitIntSpecifiersContext);
    }
    public staticAssertDeclaration(): StaticAssertDeclarationContext | null {
        return this.getRuleContext(0, StaticAssertDeclarationContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_declaration;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterDeclaration) {
             listener.enterDeclaration(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitDeclaration) {
             listener.exitDeclaration(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitDeclaration) {
            return visitor.visitDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ImplicitIntSpecifiersContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public nonTypeSpecifier(): NonTypeSpecifierContext[];
    public nonTypeSpecifier(i: number): NonTypeSpecifierContext | null;
    public nonTypeSpecifier(i?: number): NonTypeSpecifierContext[] | NonTypeSpecifierContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NonTypeSpecifierContext);
        }

        return this.getRuleContext(i, NonTypeSpecifierContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_implicitIntSpecifiers;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterImplicitIntSpecifiers) {
             listener.enterImplicitIntSpecifiers(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitImplicitIntSpecifiers) {
             listener.exitImplicitIntSpecifiers(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitImplicitIntSpecifiers) {
            return visitor.visitImplicitIntSpecifiers(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DeclarationSpecifiersContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typeSpecifier(): TypeSpecifierContext {
        return this.getRuleContext(0, TypeSpecifierContext)!;
    }
    public nonTypeSpecifier(): NonTypeSpecifierContext[];
    public nonTypeSpecifier(i: number): NonTypeSpecifierContext | null;
    public nonTypeSpecifier(i?: number): NonTypeSpecifierContext[] | NonTypeSpecifierContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NonTypeSpecifierContext);
        }

        return this.getRuleContext(i, NonTypeSpecifierContext);
    }
    public declarationSpecifier(): DeclarationSpecifierContext[];
    public declarationSpecifier(i: number): DeclarationSpecifierContext | null;
    public declarationSpecifier(i?: number): DeclarationSpecifierContext[] | DeclarationSpecifierContext | null {
        if (i === undefined) {
            return this.getRuleContexts(DeclarationSpecifierContext);
        }

        return this.getRuleContext(i, DeclarationSpecifierContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_declarationSpecifiers;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterDeclarationSpecifiers) {
             listener.enterDeclarationSpecifiers(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitDeclarationSpecifiers) {
             listener.exitDeclarationSpecifiers(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitDeclarationSpecifiers) {
            return visitor.visitDeclarationSpecifiers(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DeclarationSpecifiers2Context extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typeSpecifier(): TypeSpecifierContext {
        return this.getRuleContext(0, TypeSpecifierContext)!;
    }
    public nonTypeSpecifier(): NonTypeSpecifierContext[];
    public nonTypeSpecifier(i: number): NonTypeSpecifierContext | null;
    public nonTypeSpecifier(i?: number): NonTypeSpecifierContext[] | NonTypeSpecifierContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NonTypeSpecifierContext);
        }

        return this.getRuleContext(i, NonTypeSpecifierContext);
    }
    public declarationSpecifier(): DeclarationSpecifierContext[];
    public declarationSpecifier(i: number): DeclarationSpecifierContext | null;
    public declarationSpecifier(i?: number): DeclarationSpecifierContext[] | DeclarationSpecifierContext | null {
        if (i === undefined) {
            return this.getRuleContexts(DeclarationSpecifierContext);
        }

        return this.getRuleContext(i, DeclarationSpecifierContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_declarationSpecifiers2;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterDeclarationSpecifiers2) {
             listener.enterDeclarationSpecifiers2(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitDeclarationSpecifiers2) {
             listener.exitDeclarationSpecifiers2(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitDeclarationSpecifiers2) {
            return visitor.visitDeclarationSpecifiers2(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NonTypeSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public storageClassSpecifier(): StorageClassSpecifierContext | null {
        return this.getRuleContext(0, StorageClassSpecifierContext);
    }
    public typeQualifier(): TypeQualifierContext | null {
        return this.getRuleContext(0, TypeQualifierContext);
    }
    public functionSpecifier(): FunctionSpecifierContext | null {
        return this.getRuleContext(0, FunctionSpecifierContext);
    }
    public alignmentSpecifier(): AlignmentSpecifierContext | null {
        return this.getRuleContext(0, AlignmentSpecifierContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_nonTypeSpecifier;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterNonTypeSpecifier) {
             listener.enterNonTypeSpecifier(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitNonTypeSpecifier) {
             listener.exitNonTypeSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitNonTypeSpecifier) {
            return visitor.visitNonTypeSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DeclarationSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public storageClassSpecifier(): StorageClassSpecifierContext | null {
        return this.getRuleContext(0, StorageClassSpecifierContext);
    }
    public typeSpecifier(): TypeSpecifierContext | null {
        return this.getRuleContext(0, TypeSpecifierContext);
    }
    public typeQualifier(): TypeQualifierContext | null {
        return this.getRuleContext(0, TypeQualifierContext);
    }
    public functionSpecifier(): FunctionSpecifierContext | null {
        return this.getRuleContext(0, FunctionSpecifierContext);
    }
    public alignmentSpecifier(): AlignmentSpecifierContext | null {
        return this.getRuleContext(0, AlignmentSpecifierContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_declarationSpecifier;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterDeclarationSpecifier) {
             listener.enterDeclarationSpecifier(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitDeclarationSpecifier) {
             listener.exitDeclarationSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitDeclarationSpecifier) {
            return visitor.visitDeclarationSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class InitDeclaratorListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public initDeclarator(): InitDeclaratorContext[];
    public initDeclarator(i: number): InitDeclaratorContext | null;
    public initDeclarator(i?: number): InitDeclaratorContext[] | InitDeclaratorContext | null {
        if (i === undefined) {
            return this.getRuleContexts(InitDeclaratorContext);
        }

        return this.getRuleContext(i, InitDeclaratorContext);
    }
    public Comma(): antlr.TerminalNode[];
    public Comma(i: number): antlr.TerminalNode | null;
    public Comma(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Comma);
    	} else {
    		return this.getToken(CParser.Comma, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_initDeclaratorList;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterInitDeclaratorList) {
             listener.enterInitDeclaratorList(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitInitDeclaratorList) {
             listener.exitInitDeclaratorList(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitInitDeclaratorList) {
            return visitor.visitInitDeclaratorList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class InitDeclaratorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public declarator(): DeclaratorContext {
        return this.getRuleContext(0, DeclaratorContext)!;
    }
    public Assign(): antlr.TerminalNode | null {
        return this.getToken(CParser.Assign, 0);
    }
    public initializer(): InitializerContext | null {
        return this.getRuleContext(0, InitializerContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_initDeclarator;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterInitDeclarator) {
             listener.enterInitDeclarator(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitInitDeclarator) {
             listener.exitInitDeclarator(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitInitDeclarator) {
            return visitor.visitInitDeclarator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class StorageClassSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Typedef(): antlr.TerminalNode | null {
        return this.getToken(CParser.Typedef, 0);
    }
    public Extern(): antlr.TerminalNode | null {
        return this.getToken(CParser.Extern, 0);
    }
    public Static(): antlr.TerminalNode | null {
        return this.getToken(CParser.Static, 0);
    }
    public ThreadLocal(): antlr.TerminalNode | null {
        return this.getToken(CParser.ThreadLocal, 0);
    }
    public Auto(): antlr.TerminalNode | null {
        return this.getToken(CParser.Auto, 0);
    }
    public Register(): antlr.TerminalNode | null {
        return this.getToken(CParser.Register, 0);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_storageClassSpecifier;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterStorageClassSpecifier) {
             listener.enterStorageClassSpecifier(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitStorageClassSpecifier) {
             listener.exitStorageClassSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitStorageClassSpecifier) {
            return visitor.visitStorageClassSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TypeSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Void(): antlr.TerminalNode | null {
        return this.getToken(CParser.Void, 0);
    }
    public Char(): antlr.TerminalNode | null {
        return this.getToken(CParser.Char, 0);
    }
    public Short(): antlr.TerminalNode | null {
        return this.getToken(CParser.Short, 0);
    }
    public Int(): antlr.TerminalNode | null {
        return this.getToken(CParser.Int, 0);
    }
    public Long(): antlr.TerminalNode | null {
        return this.getToken(CParser.Long, 0);
    }
    public Float(): antlr.TerminalNode | null {
        return this.getToken(CParser.Float, 0);
    }
    public Double(): antlr.TerminalNode | null {
        return this.getToken(CParser.Double, 0);
    }
    public Signed(): antlr.TerminalNode | null {
        return this.getToken(CParser.Signed, 0);
    }
    public Unsigned(): antlr.TerminalNode | null {
        return this.getToken(CParser.Unsigned, 0);
    }
    public Bool(): antlr.TerminalNode | null {
        return this.getToken(CParser.Bool, 0);
    }
    public Complex(): antlr.TerminalNode | null {
        return this.getToken(CParser.Complex, 0);
    }
    public LeftParen(): antlr.TerminalNode | null {
        return this.getToken(CParser.LeftParen, 0);
    }
    public RightParen(): antlr.TerminalNode | null {
        return this.getToken(CParser.RightParen, 0);
    }
    public atomicTypeSpecifier(): AtomicTypeSpecifierContext | null {
        return this.getRuleContext(0, AtomicTypeSpecifierContext);
    }
    public structOrUnionSpecifier(): StructOrUnionSpecifierContext | null {
        return this.getRuleContext(0, StructOrUnionSpecifierContext);
    }
    public enumSpecifier(): EnumSpecifierContext | null {
        return this.getRuleContext(0, EnumSpecifierContext);
    }
    public typedefName(): TypedefNameContext | null {
        return this.getRuleContext(0, TypedefNameContext);
    }
    public constantExpression(): ConstantExpressionContext | null {
        return this.getRuleContext(0, ConstantExpressionContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_typeSpecifier;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterTypeSpecifier) {
             listener.enterTypeSpecifier(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitTypeSpecifier) {
             listener.exitTypeSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitTypeSpecifier) {
            return visitor.visitTypeSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class StructOrUnionSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public structOrUnion(): StructOrUnionContext {
        return this.getRuleContext(0, StructOrUnionContext)!;
    }
    public LeftBrace(): antlr.TerminalNode | null {
        return this.getToken(CParser.LeftBrace, 0);
    }
    public structDeclarationList(): StructDeclarationListContext | null {
        return this.getRuleContext(0, StructDeclarationListContext);
    }
    public RightBrace(): antlr.TerminalNode | null {
        return this.getToken(CParser.RightBrace, 0);
    }
    public gccAttributeSpecifier(): GccAttributeSpecifierContext[];
    public gccAttributeSpecifier(i: number): GccAttributeSpecifierContext | null;
    public gccAttributeSpecifier(i?: number): GccAttributeSpecifierContext[] | GccAttributeSpecifierContext | null {
        if (i === undefined) {
            return this.getRuleContexts(GccAttributeSpecifierContext);
        }

        return this.getRuleContext(i, GccAttributeSpecifierContext);
    }
    public Identifier(): antlr.TerminalNode | null {
        return this.getToken(CParser.Identifier, 0);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_structOrUnionSpecifier;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterStructOrUnionSpecifier) {
             listener.enterStructOrUnionSpecifier(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitStructOrUnionSpecifier) {
             listener.exitStructOrUnionSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitStructOrUnionSpecifier) {
            return visitor.visitStructOrUnionSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class StructOrUnionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Struct(): antlr.TerminalNode | null {
        return this.getToken(CParser.Struct, 0);
    }
    public Union(): antlr.TerminalNode | null {
        return this.getToken(CParser.Union, 0);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_structOrUnion;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterStructOrUnion) {
             listener.enterStructOrUnion(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitStructOrUnion) {
             listener.exitStructOrUnion(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitStructOrUnion) {
            return visitor.visitStructOrUnion(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class StructDeclarationListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public structDeclaration(): StructDeclarationContext[];
    public structDeclaration(i: number): StructDeclarationContext | null;
    public structDeclaration(i?: number): StructDeclarationContext[] | StructDeclarationContext | null {
        if (i === undefined) {
            return this.getRuleContexts(StructDeclarationContext);
        }

        return this.getRuleContext(i, StructDeclarationContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_structDeclarationList;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterStructDeclarationList) {
             listener.enterStructDeclarationList(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitStructDeclarationList) {
             listener.exitStructDeclarationList(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitStructDeclarationList) {
            return visitor.visitStructDeclarationList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class StructDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public specifierQualifierList(): SpecifierQualifierListContext | null {
        return this.getRuleContext(0, SpecifierQualifierListContext);
    }
    public structDeclaratorList(): StructDeclaratorListContext | null {
        return this.getRuleContext(0, StructDeclaratorListContext);
    }
    public Semi(): antlr.TerminalNode | null {
        return this.getToken(CParser.Semi, 0);
    }
    public gccAttributeSpecifier(): GccAttributeSpecifierContext[];
    public gccAttributeSpecifier(i: number): GccAttributeSpecifierContext | null;
    public gccAttributeSpecifier(i?: number): GccAttributeSpecifierContext[] | GccAttributeSpecifierContext | null {
        if (i === undefined) {
            return this.getRuleContexts(GccAttributeSpecifierContext);
        }

        return this.getRuleContext(i, GccAttributeSpecifierContext);
    }
    public staticAssertDeclaration(): StaticAssertDeclarationContext | null {
        return this.getRuleContext(0, StaticAssertDeclarationContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_structDeclaration;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterStructDeclaration) {
             listener.enterStructDeclaration(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitStructDeclaration) {
             listener.exitStructDeclaration(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitStructDeclaration) {
            return visitor.visitStructDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class SpecifierQualifierListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typeSpecifier(): TypeSpecifierContext[];
    public typeSpecifier(i: number): TypeSpecifierContext | null;
    public typeSpecifier(i?: number): TypeSpecifierContext[] | TypeSpecifierContext | null {
        if (i === undefined) {
            return this.getRuleContexts(TypeSpecifierContext);
        }

        return this.getRuleContext(i, TypeSpecifierContext);
    }
    public typeQualifier(): TypeQualifierContext[];
    public typeQualifier(i: number): TypeQualifierContext | null;
    public typeQualifier(i?: number): TypeQualifierContext[] | TypeQualifierContext | null {
        if (i === undefined) {
            return this.getRuleContexts(TypeQualifierContext);
        }

        return this.getRuleContext(i, TypeQualifierContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_specifierQualifierList;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterSpecifierQualifierList) {
             listener.enterSpecifierQualifierList(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitSpecifierQualifierList) {
             listener.exitSpecifierQualifierList(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitSpecifierQualifierList) {
            return visitor.visitSpecifierQualifierList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class StructDeclaratorListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public structDeclarator(): StructDeclaratorContext[];
    public structDeclarator(i: number): StructDeclaratorContext | null;
    public structDeclarator(i?: number): StructDeclaratorContext[] | StructDeclaratorContext | null {
        if (i === undefined) {
            return this.getRuleContexts(StructDeclaratorContext);
        }

        return this.getRuleContext(i, StructDeclaratorContext);
    }
    public Comma(): antlr.TerminalNode[];
    public Comma(i: number): antlr.TerminalNode | null;
    public Comma(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Comma);
    	} else {
    		return this.getToken(CParser.Comma, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_structDeclaratorList;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterStructDeclaratorList) {
             listener.enterStructDeclaratorList(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitStructDeclaratorList) {
             listener.exitStructDeclaratorList(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitStructDeclaratorList) {
            return visitor.visitStructDeclaratorList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class StructDeclaratorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public declarator(): DeclaratorContext | null {
        return this.getRuleContext(0, DeclaratorContext);
    }
    public Colon(): antlr.TerminalNode | null {
        return this.getToken(CParser.Colon, 0);
    }
    public constantExpression(): ConstantExpressionContext | null {
        return this.getRuleContext(0, ConstantExpressionContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_structDeclarator;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterStructDeclarator) {
             listener.enterStructDeclarator(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitStructDeclarator) {
             listener.exitStructDeclarator(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitStructDeclarator) {
            return visitor.visitStructDeclarator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class EnumSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Enum(): antlr.TerminalNode {
        return this.getToken(CParser.Enum, 0)!;
    }
    public LeftBrace(): antlr.TerminalNode | null {
        return this.getToken(CParser.LeftBrace, 0);
    }
    public enumeratorList(): EnumeratorListContext | null {
        return this.getRuleContext(0, EnumeratorListContext);
    }
    public RightBrace(): antlr.TerminalNode | null {
        return this.getToken(CParser.RightBrace, 0);
    }
    public gccAttributeSpecifier(): GccAttributeSpecifierContext[];
    public gccAttributeSpecifier(i: number): GccAttributeSpecifierContext | null;
    public gccAttributeSpecifier(i?: number): GccAttributeSpecifierContext[] | GccAttributeSpecifierContext | null {
        if (i === undefined) {
            return this.getRuleContexts(GccAttributeSpecifierContext);
        }

        return this.getRuleContext(i, GccAttributeSpecifierContext);
    }
    public Identifier(): antlr.TerminalNode | null {
        return this.getToken(CParser.Identifier, 0);
    }
    public Comma(): antlr.TerminalNode | null {
        return this.getToken(CParser.Comma, 0);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_enumSpecifier;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterEnumSpecifier) {
             listener.enterEnumSpecifier(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitEnumSpecifier) {
             listener.exitEnumSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitEnumSpecifier) {
            return visitor.visitEnumSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class EnumeratorListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public enumerator(): EnumeratorContext[];
    public enumerator(i: number): EnumeratorContext | null;
    public enumerator(i?: number): EnumeratorContext[] | EnumeratorContext | null {
        if (i === undefined) {
            return this.getRuleContexts(EnumeratorContext);
        }

        return this.getRuleContext(i, EnumeratorContext);
    }
    public Comma(): antlr.TerminalNode[];
    public Comma(i: number): antlr.TerminalNode | null;
    public Comma(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Comma);
    	} else {
    		return this.getToken(CParser.Comma, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_enumeratorList;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterEnumeratorList) {
             listener.enterEnumeratorList(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitEnumeratorList) {
             listener.exitEnumeratorList(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitEnumeratorList) {
            return visitor.visitEnumeratorList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class EnumeratorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public enumerationConstant(): EnumerationConstantContext {
        return this.getRuleContext(0, EnumerationConstantContext)!;
    }
    public Assign(): antlr.TerminalNode | null {
        return this.getToken(CParser.Assign, 0);
    }
    public constantExpression(): ConstantExpressionContext | null {
        return this.getRuleContext(0, ConstantExpressionContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_enumerator;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterEnumerator) {
             listener.enterEnumerator(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitEnumerator) {
             listener.exitEnumerator(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitEnumerator) {
            return visitor.visitEnumerator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class EnumerationConstantContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Identifier(): antlr.TerminalNode {
        return this.getToken(CParser.Identifier, 0)!;
    }
    public override get ruleIndex(): number {
        return CParser.RULE_enumerationConstant;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterEnumerationConstant) {
             listener.enterEnumerationConstant(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitEnumerationConstant) {
             listener.exitEnumerationConstant(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitEnumerationConstant) {
            return visitor.visitEnumerationConstant(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AtomicTypeSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Atomic(): antlr.TerminalNode {
        return this.getToken(CParser.Atomic, 0)!;
    }
    public LeftParen(): antlr.TerminalNode {
        return this.getToken(CParser.LeftParen, 0)!;
    }
    public typeName(): TypeNameContext {
        return this.getRuleContext(0, TypeNameContext)!;
    }
    public RightParen(): antlr.TerminalNode {
        return this.getToken(CParser.RightParen, 0)!;
    }
    public override get ruleIndex(): number {
        return CParser.RULE_atomicTypeSpecifier;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterAtomicTypeSpecifier) {
             listener.enterAtomicTypeSpecifier(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitAtomicTypeSpecifier) {
             listener.exitAtomicTypeSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitAtomicTypeSpecifier) {
            return visitor.visitAtomicTypeSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TypeQualifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Const(): antlr.TerminalNode | null {
        return this.getToken(CParser.Const, 0);
    }
    public Restrict(): antlr.TerminalNode | null {
        return this.getToken(CParser.Restrict, 0);
    }
    public Volatile(): antlr.TerminalNode | null {
        return this.getToken(CParser.Volatile, 0);
    }
    public Atomic(): antlr.TerminalNode | null {
        return this.getToken(CParser.Atomic, 0);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_typeQualifier;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterTypeQualifier) {
             listener.enterTypeQualifier(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitTypeQualifier) {
             listener.exitTypeQualifier(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitTypeQualifier) {
            return visitor.visitTypeQualifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FunctionSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Inline(): antlr.TerminalNode | null {
        return this.getToken(CParser.Inline, 0);
    }
    public Noreturn(): antlr.TerminalNode | null {
        return this.getToken(CParser.Noreturn, 0);
    }
    public gccAttributeSpecifier(): GccAttributeSpecifierContext | null {
        return this.getRuleContext(0, GccAttributeSpecifierContext);
    }
    public LeftParen(): antlr.TerminalNode | null {
        return this.getToken(CParser.LeftParen, 0);
    }
    public Identifier(): antlr.TerminalNode | null {
        return this.getToken(CParser.Identifier, 0);
    }
    public RightParen(): antlr.TerminalNode | null {
        return this.getToken(CParser.RightParen, 0);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_functionSpecifier;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterFunctionSpecifier) {
             listener.enterFunctionSpecifier(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitFunctionSpecifier) {
             listener.exitFunctionSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitFunctionSpecifier) {
            return visitor.visitFunctionSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AlignmentSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Alignas(): antlr.TerminalNode {
        return this.getToken(CParser.Alignas, 0)!;
    }
    public LeftParen(): antlr.TerminalNode {
        return this.getToken(CParser.LeftParen, 0)!;
    }
    public RightParen(): antlr.TerminalNode {
        return this.getToken(CParser.RightParen, 0)!;
    }
    public typeName(): TypeNameContext | null {
        return this.getRuleContext(0, TypeNameContext);
    }
    public constantExpression(): ConstantExpressionContext | null {
        return this.getRuleContext(0, ConstantExpressionContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_alignmentSpecifier;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterAlignmentSpecifier) {
             listener.enterAlignmentSpecifier(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitAlignmentSpecifier) {
             listener.exitAlignmentSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitAlignmentSpecifier) {
            return visitor.visitAlignmentSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DeclaratorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public directDeclarator(): DirectDeclaratorContext {
        return this.getRuleContext(0, DirectDeclaratorContext)!;
    }
    public pointer(): PointerContext | null {
        return this.getRuleContext(0, PointerContext);
    }
    public gccDeclaratorExtension(): GccDeclaratorExtensionContext[];
    public gccDeclaratorExtension(i: number): GccDeclaratorExtensionContext | null;
    public gccDeclaratorExtension(i?: number): GccDeclaratorExtensionContext[] | GccDeclaratorExtensionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(GccDeclaratorExtensionContext);
        }

        return this.getRuleContext(i, GccDeclaratorExtensionContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_declarator;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterDeclarator) {
             listener.enterDeclarator(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitDeclarator) {
             listener.exitDeclarator(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitDeclarator) {
            return visitor.visitDeclarator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DirectDeclaratorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Identifier(): antlr.TerminalNode | null {
        return this.getToken(CParser.Identifier, 0);
    }
    public LeftParen(): antlr.TerminalNode | null {
        return this.getToken(CParser.LeftParen, 0);
    }
    public declarator(): DeclaratorContext | null {
        return this.getRuleContext(0, DeclaratorContext);
    }
    public RightParen(): antlr.TerminalNode | null {
        return this.getToken(CParser.RightParen, 0);
    }
    public Colon(): antlr.TerminalNode | null {
        return this.getToken(CParser.Colon, 0);
    }
    public DigitSequence(): antlr.TerminalNode | null {
        return this.getToken(CParser.DigitSequence, 0);
    }
    public vcSpecificModifer(): VcSpecificModiferContext | null {
        return this.getRuleContext(0, VcSpecificModiferContext);
    }
    public directDeclarator(): DirectDeclaratorContext | null {
        return this.getRuleContext(0, DirectDeclaratorContext);
    }
    public LeftBracket(): antlr.TerminalNode | null {
        return this.getToken(CParser.LeftBracket, 0);
    }
    public RightBracket(): antlr.TerminalNode | null {
        return this.getToken(CParser.RightBracket, 0);
    }
    public typeQualifierList(): TypeQualifierListContext | null {
        return this.getRuleContext(0, TypeQualifierListContext);
    }
    public assignmentExpression(): AssignmentExpressionContext | null {
        return this.getRuleContext(0, AssignmentExpressionContext);
    }
    public Static(): antlr.TerminalNode | null {
        return this.getToken(CParser.Static, 0);
    }
    public Star(): antlr.TerminalNode | null {
        return this.getToken(CParser.Star, 0);
    }
    public parameterTypeList(): ParameterTypeListContext | null {
        return this.getRuleContext(0, ParameterTypeListContext);
    }
    public identifierList(): IdentifierListContext | null {
        return this.getRuleContext(0, IdentifierListContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_directDeclarator;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterDirectDeclarator) {
             listener.enterDirectDeclarator(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitDirectDeclarator) {
             listener.exitDirectDeclarator(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitDirectDeclarator) {
            return visitor.visitDirectDeclarator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class VcSpecificModiferContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_vcSpecificModifer;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterVcSpecificModifer) {
             listener.enterVcSpecificModifer(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitVcSpecificModifer) {
             listener.exitVcSpecificModifer(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitVcSpecificModifer) {
            return visitor.visitVcSpecificModifer(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class GccDeclaratorExtensionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LeftParen(): antlr.TerminalNode | null {
        return this.getToken(CParser.LeftParen, 0);
    }
    public RightParen(): antlr.TerminalNode | null {
        return this.getToken(CParser.RightParen, 0);
    }
    public StringLiteral(): antlr.TerminalNode[];
    public StringLiteral(i: number): antlr.TerminalNode | null;
    public StringLiteral(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.StringLiteral);
    	} else {
    		return this.getToken(CParser.StringLiteral, i);
    	}
    }
    public gccAttributeSpecifier(): GccAttributeSpecifierContext | null {
        return this.getRuleContext(0, GccAttributeSpecifierContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_gccDeclaratorExtension;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterGccDeclaratorExtension) {
             listener.enterGccDeclaratorExtension(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitGccDeclaratorExtension) {
             listener.exitGccDeclaratorExtension(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitGccDeclaratorExtension) {
            return visitor.visitGccDeclaratorExtension(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class GccAttributeSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LeftParen(): antlr.TerminalNode[];
    public LeftParen(i: number): antlr.TerminalNode | null;
    public LeftParen(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.LeftParen);
    	} else {
    		return this.getToken(CParser.LeftParen, i);
    	}
    }
    public gccAttributeList(): GccAttributeListContext {
        return this.getRuleContext(0, GccAttributeListContext)!;
    }
    public RightParen(): antlr.TerminalNode[];
    public RightParen(i: number): antlr.TerminalNode | null;
    public RightParen(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.RightParen);
    	} else {
    		return this.getToken(CParser.RightParen, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_gccAttributeSpecifier;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterGccAttributeSpecifier) {
             listener.enterGccAttributeSpecifier(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitGccAttributeSpecifier) {
             listener.exitGccAttributeSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitGccAttributeSpecifier) {
            return visitor.visitGccAttributeSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class GccAttributeListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public gccAttribute(): GccAttributeContext[];
    public gccAttribute(i: number): GccAttributeContext | null;
    public gccAttribute(i?: number): GccAttributeContext[] | GccAttributeContext | null {
        if (i === undefined) {
            return this.getRuleContexts(GccAttributeContext);
        }

        return this.getRuleContext(i, GccAttributeContext);
    }
    public Comma(): antlr.TerminalNode[];
    public Comma(i: number): antlr.TerminalNode | null;
    public Comma(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Comma);
    	} else {
    		return this.getToken(CParser.Comma, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_gccAttributeList;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterGccAttributeList) {
             listener.enterGccAttributeList(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitGccAttributeList) {
             listener.exitGccAttributeList(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitGccAttributeList) {
            return visitor.visitGccAttributeList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class GccAttributeContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Comma(): antlr.TerminalNode | null {
        return this.getToken(CParser.Comma, 0);
    }
    public LeftParen(): antlr.TerminalNode[];
    public LeftParen(i: number): antlr.TerminalNode | null;
    public LeftParen(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.LeftParen);
    	} else {
    		return this.getToken(CParser.LeftParen, i);
    	}
    }
    public RightParen(): antlr.TerminalNode[];
    public RightParen(i: number): antlr.TerminalNode | null;
    public RightParen(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.RightParen);
    	} else {
    		return this.getToken(CParser.RightParen, i);
    	}
    }
    public argumentExpressionList(): ArgumentExpressionListContext | null {
        return this.getRuleContext(0, ArgumentExpressionListContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_gccAttribute;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterGccAttribute) {
             listener.enterGccAttribute(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitGccAttribute) {
             listener.exitGccAttribute(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitGccAttribute) {
            return visitor.visitGccAttribute(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class PointerContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Star(): antlr.TerminalNode[];
    public Star(i: number): antlr.TerminalNode | null;
    public Star(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Star);
    	} else {
    		return this.getToken(CParser.Star, i);
    	}
    }
    public Caret(): antlr.TerminalNode[];
    public Caret(i: number): antlr.TerminalNode | null;
    public Caret(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Caret);
    	} else {
    		return this.getToken(CParser.Caret, i);
    	}
    }
    public typeQualifierList(): TypeQualifierListContext[];
    public typeQualifierList(i: number): TypeQualifierListContext | null;
    public typeQualifierList(i?: number): TypeQualifierListContext[] | TypeQualifierListContext | null {
        if (i === undefined) {
            return this.getRuleContexts(TypeQualifierListContext);
        }

        return this.getRuleContext(i, TypeQualifierListContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_pointer;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterPointer) {
             listener.enterPointer(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitPointer) {
             listener.exitPointer(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitPointer) {
            return visitor.visitPointer(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TypeQualifierListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typeQualifier(): TypeQualifierContext[];
    public typeQualifier(i: number): TypeQualifierContext | null;
    public typeQualifier(i?: number): TypeQualifierContext[] | TypeQualifierContext | null {
        if (i === undefined) {
            return this.getRuleContexts(TypeQualifierContext);
        }

        return this.getRuleContext(i, TypeQualifierContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_typeQualifierList;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterTypeQualifierList) {
             listener.enterTypeQualifierList(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitTypeQualifierList) {
             listener.exitTypeQualifierList(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitTypeQualifierList) {
            return visitor.visitTypeQualifierList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ParameterTypeListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public parameterList(): ParameterListContext {
        return this.getRuleContext(0, ParameterListContext)!;
    }
    public Comma(): antlr.TerminalNode | null {
        return this.getToken(CParser.Comma, 0);
    }
    public Ellipsis(): antlr.TerminalNode | null {
        return this.getToken(CParser.Ellipsis, 0);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_parameterTypeList;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterParameterTypeList) {
             listener.enterParameterTypeList(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitParameterTypeList) {
             listener.exitParameterTypeList(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitParameterTypeList) {
            return visitor.visitParameterTypeList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ParameterListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public parameterDeclaration(): ParameterDeclarationContext[];
    public parameterDeclaration(i: number): ParameterDeclarationContext | null;
    public parameterDeclaration(i?: number): ParameterDeclarationContext[] | ParameterDeclarationContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ParameterDeclarationContext);
        }

        return this.getRuleContext(i, ParameterDeclarationContext);
    }
    public Comma(): antlr.TerminalNode[];
    public Comma(i: number): antlr.TerminalNode | null;
    public Comma(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Comma);
    	} else {
    		return this.getToken(CParser.Comma, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_parameterList;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterParameterList) {
             listener.enterParameterList(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitParameterList) {
             listener.exitParameterList(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitParameterList) {
            return visitor.visitParameterList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ParameterDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public declarationSpecifiers(): DeclarationSpecifiersContext | null {
        return this.getRuleContext(0, DeclarationSpecifiersContext);
    }
    public declarator(): DeclaratorContext | null {
        return this.getRuleContext(0, DeclaratorContext);
    }
    public declarationSpecifiers2(): DeclarationSpecifiers2Context | null {
        return this.getRuleContext(0, DeclarationSpecifiers2Context);
    }
    public abstractDeclarator(): AbstractDeclaratorContext | null {
        return this.getRuleContext(0, AbstractDeclaratorContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_parameterDeclaration;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterParameterDeclaration) {
             listener.enterParameterDeclaration(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitParameterDeclaration) {
             listener.exitParameterDeclaration(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitParameterDeclaration) {
            return visitor.visitParameterDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class IdentifierListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Identifier(): antlr.TerminalNode[];
    public Identifier(i: number): antlr.TerminalNode | null;
    public Identifier(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Identifier);
    	} else {
    		return this.getToken(CParser.Identifier, i);
    	}
    }
    public Comma(): antlr.TerminalNode[];
    public Comma(i: number): antlr.TerminalNode | null;
    public Comma(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Comma);
    	} else {
    		return this.getToken(CParser.Comma, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_identifierList;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterIdentifierList) {
             listener.enterIdentifierList(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitIdentifierList) {
             listener.exitIdentifierList(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitIdentifierList) {
            return visitor.visitIdentifierList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TypeNameContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public specifierQualifierList(): SpecifierQualifierListContext {
        return this.getRuleContext(0, SpecifierQualifierListContext)!;
    }
    public abstractDeclarator(): AbstractDeclaratorContext | null {
        return this.getRuleContext(0, AbstractDeclaratorContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_typeName;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterTypeName) {
             listener.enterTypeName(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitTypeName) {
             listener.exitTypeName(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitTypeName) {
            return visitor.visitTypeName(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AbstractDeclaratorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public pointer(): PointerContext | null {
        return this.getRuleContext(0, PointerContext);
    }
    public directAbstractDeclarator(): DirectAbstractDeclaratorContext | null {
        return this.getRuleContext(0, DirectAbstractDeclaratorContext);
    }
    public gccDeclaratorExtension(): GccDeclaratorExtensionContext[];
    public gccDeclaratorExtension(i: number): GccDeclaratorExtensionContext | null;
    public gccDeclaratorExtension(i?: number): GccDeclaratorExtensionContext[] | GccDeclaratorExtensionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(GccDeclaratorExtensionContext);
        }

        return this.getRuleContext(i, GccDeclaratorExtensionContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_abstractDeclarator;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterAbstractDeclarator) {
             listener.enterAbstractDeclarator(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitAbstractDeclarator) {
             listener.exitAbstractDeclarator(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitAbstractDeclarator) {
            return visitor.visitAbstractDeclarator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DirectAbstractDeclaratorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LeftParen(): antlr.TerminalNode | null {
        return this.getToken(CParser.LeftParen, 0);
    }
    public abstractDeclarator(): AbstractDeclaratorContext | null {
        return this.getRuleContext(0, AbstractDeclaratorContext);
    }
    public RightParen(): antlr.TerminalNode | null {
        return this.getToken(CParser.RightParen, 0);
    }
    public gccDeclaratorExtension(): GccDeclaratorExtensionContext[];
    public gccDeclaratorExtension(i: number): GccDeclaratorExtensionContext | null;
    public gccDeclaratorExtension(i?: number): GccDeclaratorExtensionContext[] | GccDeclaratorExtensionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(GccDeclaratorExtensionContext);
        }

        return this.getRuleContext(i, GccDeclaratorExtensionContext);
    }
    public LeftBracket(): antlr.TerminalNode | null {
        return this.getToken(CParser.LeftBracket, 0);
    }
    public RightBracket(): antlr.TerminalNode | null {
        return this.getToken(CParser.RightBracket, 0);
    }
    public typeQualifierList(): TypeQualifierListContext | null {
        return this.getRuleContext(0, TypeQualifierListContext);
    }
    public assignmentExpression(): AssignmentExpressionContext | null {
        return this.getRuleContext(0, AssignmentExpressionContext);
    }
    public Static(): antlr.TerminalNode | null {
        return this.getToken(CParser.Static, 0);
    }
    public Star(): antlr.TerminalNode | null {
        return this.getToken(CParser.Star, 0);
    }
    public parameterTypeList(): ParameterTypeListContext | null {
        return this.getRuleContext(0, ParameterTypeListContext);
    }
    public directAbstractDeclarator(): DirectAbstractDeclaratorContext | null {
        return this.getRuleContext(0, DirectAbstractDeclaratorContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_directAbstractDeclarator;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterDirectAbstractDeclarator) {
             listener.enterDirectAbstractDeclarator(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitDirectAbstractDeclarator) {
             listener.exitDirectAbstractDeclarator(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitDirectAbstractDeclarator) {
            return visitor.visitDirectAbstractDeclarator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TypedefNameContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Identifier(): antlr.TerminalNode {
        return this.getToken(CParser.Identifier, 0)!;
    }
    public override get ruleIndex(): number {
        return CParser.RULE_typedefName;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterTypedefName) {
             listener.enterTypedefName(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitTypedefName) {
             listener.exitTypedefName(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitTypedefName) {
            return visitor.visitTypedefName(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class InitializerContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public assignmentExpression(): AssignmentExpressionContext | null {
        return this.getRuleContext(0, AssignmentExpressionContext);
    }
    public LeftBrace(): antlr.TerminalNode | null {
        return this.getToken(CParser.LeftBrace, 0);
    }
    public initializerList(): InitializerListContext | null {
        return this.getRuleContext(0, InitializerListContext);
    }
    public RightBrace(): antlr.TerminalNode | null {
        return this.getToken(CParser.RightBrace, 0);
    }
    public Comma(): antlr.TerminalNode | null {
        return this.getToken(CParser.Comma, 0);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_initializer;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterInitializer) {
             listener.enterInitializer(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitInitializer) {
             listener.exitInitializer(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitInitializer) {
            return visitor.visitInitializer(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class InitializerListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public initializer(): InitializerContext[];
    public initializer(i: number): InitializerContext | null;
    public initializer(i?: number): InitializerContext[] | InitializerContext | null {
        if (i === undefined) {
            return this.getRuleContexts(InitializerContext);
        }

        return this.getRuleContext(i, InitializerContext);
    }
    public designation(): DesignationContext[];
    public designation(i: number): DesignationContext | null;
    public designation(i?: number): DesignationContext[] | DesignationContext | null {
        if (i === undefined) {
            return this.getRuleContexts(DesignationContext);
        }

        return this.getRuleContext(i, DesignationContext);
    }
    public Comma(): antlr.TerminalNode[];
    public Comma(i: number): antlr.TerminalNode | null;
    public Comma(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Comma);
    	} else {
    		return this.getToken(CParser.Comma, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_initializerList;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterInitializerList) {
             listener.enterInitializerList(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitInitializerList) {
             listener.exitInitializerList(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitInitializerList) {
            return visitor.visitInitializerList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DesignationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public designatorList(): DesignatorListContext {
        return this.getRuleContext(0, DesignatorListContext)!;
    }
    public Assign(): antlr.TerminalNode {
        return this.getToken(CParser.Assign, 0)!;
    }
    public override get ruleIndex(): number {
        return CParser.RULE_designation;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterDesignation) {
             listener.enterDesignation(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitDesignation) {
             listener.exitDesignation(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitDesignation) {
            return visitor.visitDesignation(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DesignatorListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public designator(): DesignatorContext[];
    public designator(i: number): DesignatorContext | null;
    public designator(i?: number): DesignatorContext[] | DesignatorContext | null {
        if (i === undefined) {
            return this.getRuleContexts(DesignatorContext);
        }

        return this.getRuleContext(i, DesignatorContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_designatorList;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterDesignatorList) {
             listener.enterDesignatorList(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitDesignatorList) {
             listener.exitDesignatorList(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitDesignatorList) {
            return visitor.visitDesignatorList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DesignatorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LeftBracket(): antlr.TerminalNode | null {
        return this.getToken(CParser.LeftBracket, 0);
    }
    public constantExpression(): ConstantExpressionContext | null {
        return this.getRuleContext(0, ConstantExpressionContext);
    }
    public RightBracket(): antlr.TerminalNode | null {
        return this.getToken(CParser.RightBracket, 0);
    }
    public Dot(): antlr.TerminalNode | null {
        return this.getToken(CParser.Dot, 0);
    }
    public Identifier(): antlr.TerminalNode | null {
        return this.getToken(CParser.Identifier, 0);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_designator;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterDesignator) {
             listener.enterDesignator(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitDesignator) {
             listener.exitDesignator(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitDesignator) {
            return visitor.visitDesignator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class StaticAssertDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public StaticAssert(): antlr.TerminalNode {
        return this.getToken(CParser.StaticAssert, 0)!;
    }
    public LeftParen(): antlr.TerminalNode {
        return this.getToken(CParser.LeftParen, 0)!;
    }
    public constantExpression(): ConstantExpressionContext {
        return this.getRuleContext(0, ConstantExpressionContext)!;
    }
    public Comma(): antlr.TerminalNode {
        return this.getToken(CParser.Comma, 0)!;
    }
    public RightParen(): antlr.TerminalNode {
        return this.getToken(CParser.RightParen, 0)!;
    }
    public Semi(): antlr.TerminalNode {
        return this.getToken(CParser.Semi, 0)!;
    }
    public StringLiteral(): antlr.TerminalNode[];
    public StringLiteral(i: number): antlr.TerminalNode | null;
    public StringLiteral(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.StringLiteral);
    	} else {
    		return this.getToken(CParser.StringLiteral, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_staticAssertDeclaration;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterStaticAssertDeclaration) {
             listener.enterStaticAssertDeclaration(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitStaticAssertDeclaration) {
             listener.exitStaticAssertDeclaration(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitStaticAssertDeclaration) {
            return visitor.visitStaticAssertDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class StatementContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public labeledStatement(): LabeledStatementContext | null {
        return this.getRuleContext(0, LabeledStatementContext);
    }
    public compoundStatement(): CompoundStatementContext | null {
        return this.getRuleContext(0, CompoundStatementContext);
    }
    public expressionStatement(): ExpressionStatementContext | null {
        return this.getRuleContext(0, ExpressionStatementContext);
    }
    public selectionStatement(): SelectionStatementContext | null {
        return this.getRuleContext(0, SelectionStatementContext);
    }
    public iterationStatement(): IterationStatementContext | null {
        return this.getRuleContext(0, IterationStatementContext);
    }
    public jumpStatement(): JumpStatementContext | null {
        return this.getRuleContext(0, JumpStatementContext);
    }
    public LeftParen(): antlr.TerminalNode | null {
        return this.getToken(CParser.LeftParen, 0);
    }
    public RightParen(): antlr.TerminalNode | null {
        return this.getToken(CParser.RightParen, 0);
    }
    public Semi(): antlr.TerminalNode | null {
        return this.getToken(CParser.Semi, 0);
    }
    public Volatile(): antlr.TerminalNode | null {
        return this.getToken(CParser.Volatile, 0);
    }
    public logicalOrExpression(): LogicalOrExpressionContext[];
    public logicalOrExpression(i: number): LogicalOrExpressionContext | null;
    public logicalOrExpression(i?: number): LogicalOrExpressionContext[] | LogicalOrExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(LogicalOrExpressionContext);
        }

        return this.getRuleContext(i, LogicalOrExpressionContext);
    }
    public Colon(): antlr.TerminalNode[];
    public Colon(i: number): antlr.TerminalNode | null;
    public Colon(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Colon);
    	} else {
    		return this.getToken(CParser.Colon, i);
    	}
    }
    public Comma(): antlr.TerminalNode[];
    public Comma(i: number): antlr.TerminalNode | null;
    public Comma(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Comma);
    	} else {
    		return this.getToken(CParser.Comma, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_statement;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterStatement) {
             listener.enterStatement(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitStatement) {
             listener.exitStatement(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitStatement) {
            return visitor.visitStatement(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class LabeledStatementContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Identifier(): antlr.TerminalNode | null {
        return this.getToken(CParser.Identifier, 0);
    }
    public Colon(): antlr.TerminalNode {
        return this.getToken(CParser.Colon, 0)!;
    }
    public statement(): StatementContext | null {
        return this.getRuleContext(0, StatementContext);
    }
    public Case(): antlr.TerminalNode | null {
        return this.getToken(CParser.Case, 0);
    }
    public constantExpression(): ConstantExpressionContext | null {
        return this.getRuleContext(0, ConstantExpressionContext);
    }
    public Default(): antlr.TerminalNode | null {
        return this.getToken(CParser.Default, 0);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_labeledStatement;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterLabeledStatement) {
             listener.enterLabeledStatement(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitLabeledStatement) {
             listener.exitLabeledStatement(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitLabeledStatement) {
            return visitor.visitLabeledStatement(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class CompoundStatementContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LeftBrace(): antlr.TerminalNode {
        return this.getToken(CParser.LeftBrace, 0)!;
    }
    public RightBrace(): antlr.TerminalNode {
        return this.getToken(CParser.RightBrace, 0)!;
    }
    public blockItemList(): BlockItemListContext | null {
        return this.getRuleContext(0, BlockItemListContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_compoundStatement;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterCompoundStatement) {
             listener.enterCompoundStatement(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitCompoundStatement) {
             listener.exitCompoundStatement(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitCompoundStatement) {
            return visitor.visitCompoundStatement(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class BlockItemListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public blockItem(): BlockItemContext[];
    public blockItem(i: number): BlockItemContext | null;
    public blockItem(i?: number): BlockItemContext[] | BlockItemContext | null {
        if (i === undefined) {
            return this.getRuleContexts(BlockItemContext);
        }

        return this.getRuleContext(i, BlockItemContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_blockItemList;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterBlockItemList) {
             listener.enterBlockItemList(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitBlockItemList) {
             listener.exitBlockItemList(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitBlockItemList) {
            return visitor.visitBlockItemList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class BlockItemContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public statement(): StatementContext | null {
        return this.getRuleContext(0, StatementContext);
    }
    public declaration(): DeclarationContext | null {
        return this.getRuleContext(0, DeclarationContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_blockItem;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterBlockItem) {
             listener.enterBlockItem(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitBlockItem) {
             listener.exitBlockItem(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitBlockItem) {
            return visitor.visitBlockItem(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ExpressionStatementContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Semi(): antlr.TerminalNode {
        return this.getToken(CParser.Semi, 0)!;
    }
    public expression(): ExpressionContext | null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_expressionStatement;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterExpressionStatement) {
             listener.enterExpressionStatement(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitExpressionStatement) {
             listener.exitExpressionStatement(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitExpressionStatement) {
            return visitor.visitExpressionStatement(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class SelectionStatementContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public If(): antlr.TerminalNode | null {
        return this.getToken(CParser.If, 0);
    }
    public LeftParen(): antlr.TerminalNode {
        return this.getToken(CParser.LeftParen, 0)!;
    }
    public expression(): ExpressionContext {
        return this.getRuleContext(0, ExpressionContext)!;
    }
    public RightParen(): antlr.TerminalNode {
        return this.getToken(CParser.RightParen, 0)!;
    }
    public statement(): StatementContext[];
    public statement(i: number): StatementContext | null;
    public statement(i?: number): StatementContext[] | StatementContext | null {
        if (i === undefined) {
            return this.getRuleContexts(StatementContext);
        }

        return this.getRuleContext(i, StatementContext);
    }
    public Else(): antlr.TerminalNode | null {
        return this.getToken(CParser.Else, 0);
    }
    public Switch(): antlr.TerminalNode | null {
        return this.getToken(CParser.Switch, 0);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_selectionStatement;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterSelectionStatement) {
             listener.enterSelectionStatement(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitSelectionStatement) {
             listener.exitSelectionStatement(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitSelectionStatement) {
            return visitor.visitSelectionStatement(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class IterationStatementContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public While(): antlr.TerminalNode | null {
        return this.getToken(CParser.While, 0);
    }
    public LeftParen(): antlr.TerminalNode {
        return this.getToken(CParser.LeftParen, 0)!;
    }
    public expression(): ExpressionContext | null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public RightParen(): antlr.TerminalNode {
        return this.getToken(CParser.RightParen, 0)!;
    }
    public statement(): StatementContext {
        return this.getRuleContext(0, StatementContext)!;
    }
    public Do(): antlr.TerminalNode | null {
        return this.getToken(CParser.Do, 0);
    }
    public Semi(): antlr.TerminalNode | null {
        return this.getToken(CParser.Semi, 0);
    }
    public For(): antlr.TerminalNode | null {
        return this.getToken(CParser.For, 0);
    }
    public forCondition(): ForConditionContext | null {
        return this.getRuleContext(0, ForConditionContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_iterationStatement;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterIterationStatement) {
             listener.enterIterationStatement(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitIterationStatement) {
             listener.exitIterationStatement(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitIterationStatement) {
            return visitor.visitIterationStatement(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ForConditionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Semi(): antlr.TerminalNode[];
    public Semi(i: number): antlr.TerminalNode | null;
    public Semi(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Semi);
    	} else {
    		return this.getToken(CParser.Semi, i);
    	}
    }
    public forDeclaration(): ForDeclarationContext | null {
        return this.getRuleContext(0, ForDeclarationContext);
    }
    public forExpression(): ForExpressionContext[];
    public forExpression(i: number): ForExpressionContext | null;
    public forExpression(i?: number): ForExpressionContext[] | ForExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ForExpressionContext);
        }

        return this.getRuleContext(i, ForExpressionContext);
    }
    public expression(): ExpressionContext | null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_forCondition;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterForCondition) {
             listener.enterForCondition(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitForCondition) {
             listener.exitForCondition(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitForCondition) {
            return visitor.visitForCondition(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ForDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public declarationSpecifiers(): DeclarationSpecifiersContext {
        return this.getRuleContext(0, DeclarationSpecifiersContext)!;
    }
    public initDeclaratorList(): InitDeclaratorListContext | null {
        return this.getRuleContext(0, InitDeclaratorListContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_forDeclaration;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterForDeclaration) {
             listener.enterForDeclaration(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitForDeclaration) {
             listener.exitForDeclaration(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitForDeclaration) {
            return visitor.visitForDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ForExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public assignmentExpression(): AssignmentExpressionContext[];
    public assignmentExpression(i: number): AssignmentExpressionContext | null;
    public assignmentExpression(i?: number): AssignmentExpressionContext[] | AssignmentExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(AssignmentExpressionContext);
        }

        return this.getRuleContext(i, AssignmentExpressionContext);
    }
    public Comma(): antlr.TerminalNode[];
    public Comma(i: number): antlr.TerminalNode | null;
    public Comma(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.Comma);
    	} else {
    		return this.getToken(CParser.Comma, i);
    	}
    }
    public override get ruleIndex(): number {
        return CParser.RULE_forExpression;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterForExpression) {
             listener.enterForExpression(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitForExpression) {
             listener.exitForExpression(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitForExpression) {
            return visitor.visitForExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class JumpStatementContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Semi(): antlr.TerminalNode {
        return this.getToken(CParser.Semi, 0)!;
    }
    public Goto(): antlr.TerminalNode | null {
        return this.getToken(CParser.Goto, 0);
    }
    public Identifier(): antlr.TerminalNode | null {
        return this.getToken(CParser.Identifier, 0);
    }
    public Continue(): antlr.TerminalNode | null {
        return this.getToken(CParser.Continue, 0);
    }
    public Break(): antlr.TerminalNode | null {
        return this.getToken(CParser.Break, 0);
    }
    public Return(): antlr.TerminalNode | null {
        return this.getToken(CParser.Return, 0);
    }
    public unaryExpression(): UnaryExpressionContext | null {
        return this.getRuleContext(0, UnaryExpressionContext);
    }
    public expression(): ExpressionContext | null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_jumpStatement;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterJumpStatement) {
             listener.enterJumpStatement(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitJumpStatement) {
             listener.exitJumpStatement(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitJumpStatement) {
            return visitor.visitJumpStatement(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class CompilationUnitContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public EOF(): antlr.TerminalNode {
        return this.getToken(CParser.EOF, 0)!;
    }
    public translationUnit(): TranslationUnitContext | null {
        return this.getRuleContext(0, TranslationUnitContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_compilationUnit;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterCompilationUnit) {
             listener.enterCompilationUnit(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitCompilationUnit) {
             listener.exitCompilationUnit(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitCompilationUnit) {
            return visitor.visitCompilationUnit(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TranslationUnitContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public externalDeclaration(): ExternalDeclarationContext[];
    public externalDeclaration(i: number): ExternalDeclarationContext | null;
    public externalDeclaration(i?: number): ExternalDeclarationContext[] | ExternalDeclarationContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ExternalDeclarationContext);
        }

        return this.getRuleContext(i, ExternalDeclarationContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_translationUnit;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterTranslationUnit) {
             listener.enterTranslationUnit(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitTranslationUnit) {
             listener.exitTranslationUnit(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitTranslationUnit) {
            return visitor.visitTranslationUnit(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ExternalDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public functionDefinition(): FunctionDefinitionContext | null {
        return this.getRuleContext(0, FunctionDefinitionContext);
    }
    public declaration(): DeclarationContext | null {
        return this.getRuleContext(0, DeclarationContext);
    }
    public Semi(): antlr.TerminalNode | null {
        return this.getToken(CParser.Semi, 0);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_externalDeclaration;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterExternalDeclaration) {
             listener.enterExternalDeclaration(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitExternalDeclaration) {
             listener.exitExternalDeclaration(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitExternalDeclaration) {
            return visitor.visitExternalDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FunctionDefinitionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public declarator(): DeclaratorContext {
        return this.getRuleContext(0, DeclaratorContext)!;
    }
    public compoundStatement(): CompoundStatementContext {
        return this.getRuleContext(0, CompoundStatementContext)!;
    }
    public declarationSpecifiers(): DeclarationSpecifiersContext | null {
        return this.getRuleContext(0, DeclarationSpecifiersContext);
    }
    public implicitIntSpecifiers(): ImplicitIntSpecifiersContext | null {
        return this.getRuleContext(0, ImplicitIntSpecifiersContext);
    }
    public declarationList(): DeclarationListContext | null {
        return this.getRuleContext(0, DeclarationListContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_functionDefinition;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterFunctionDefinition) {
             listener.enterFunctionDefinition(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitFunctionDefinition) {
             listener.exitFunctionDefinition(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitFunctionDefinition) {
            return visitor.visitFunctionDefinition(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DeclarationListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public declaration(): DeclarationContext[];
    public declaration(i: number): DeclarationContext | null;
    public declaration(i?: number): DeclarationContext[] | DeclarationContext | null {
        if (i === undefined) {
            return this.getRuleContexts(DeclarationContext);
        }

        return this.getRuleContext(i, DeclarationContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_declarationList;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterDeclarationList) {
             listener.enterDeclarationList(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitDeclarationList) {
             listener.exitDeclarationList(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitDeclarationList) {
            return visitor.visitDeclarationList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}
