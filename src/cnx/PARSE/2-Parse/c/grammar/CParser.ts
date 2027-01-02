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
    public static readonly Asm = 125;
    public static readonly Identifier = 126;
    public static readonly Constant = 127;
    public static readonly DigitSequence = 128;
    public static readonly StringLiteral = 129;
    public static readonly MultiLineMacro = 130;
    public static readonly Directive = 131;
    public static readonly AsmBlock = 132;
    public static readonly Whitespace = 133;
    public static readonly Newline = 134;
    public static readonly BlockComment = 135;
    public static readonly LineComment = 136;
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
    public static readonly RULE_assemblyWord = 53;
    public static readonly RULE_assemblyQualifier = 54;
    public static readonly RULE_assemblyStatement = 55;
    public static readonly RULE_assemblyText = 56;
    public static readonly RULE_gccAttributeSpecifier = 57;
    public static readonly RULE_gccAttributeList = 58;
    public static readonly RULE_gccAttribute = 59;
    public static readonly RULE_pointer = 60;
    public static readonly RULE_typeQualifierList = 61;
    public static readonly RULE_parameterTypeList = 62;
    public static readonly RULE_parameterList = 63;
    public static readonly RULE_parameterDeclaration = 64;
    public static readonly RULE_identifierList = 65;
    public static readonly RULE_typeName = 66;
    public static readonly RULE_abstractDeclarator = 67;
    public static readonly RULE_directAbstractDeclarator = 68;
    public static readonly RULE_typedefName = 69;
    public static readonly RULE_initializer = 70;
    public static readonly RULE_initializerList = 71;
    public static readonly RULE_designation = 72;
    public static readonly RULE_designatorList = 73;
    public static readonly RULE_designator = 74;
    public static readonly RULE_staticAssertDeclaration = 75;
    public static readonly RULE_statement = 76;
    public static readonly RULE_labeledStatement = 77;
    public static readonly RULE_compoundStatement = 78;
    public static readonly RULE_blockItemList = 79;
    public static readonly RULE_blockItem = 80;
    public static readonly RULE_expressionStatement = 81;
    public static readonly RULE_selectionStatement = 82;
    public static readonly RULE_iterationStatement = 83;
    public static readonly RULE_forCondition = 84;
    public static readonly RULE_forDeclaration = 85;
    public static readonly RULE_forExpression = 86;
    public static readonly RULE_jumpStatement = 87;
    public static readonly RULE_compilationUnit = 88;
    public static readonly RULE_translationUnit = 89;
    public static readonly RULE_externalDeclaration = 90;
    public static readonly RULE_functionDefinition = 91;
    public static readonly RULE_declarationList = 92;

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
        "'!='", "'->'", "'.'", "'...'", "'asm'"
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
        "Asm", "Identifier", "Constant", "DigitSequence", "StringLiteral", 
        "MultiLineMacro", "Directive", "AsmBlock", "Whitespace", "Newline", 
        "BlockComment", "LineComment"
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
        "gccDeclaratorExtension", "assemblyWord", "assemblyQualifier", "assemblyStatement", 
        "assemblyText", "gccAttributeSpecifier", "gccAttributeList", "gccAttribute", 
        "pointer", "typeQualifierList", "parameterTypeList", "parameterList", 
        "parameterDeclaration", "identifierList", "typeName", "abstractDeclarator", 
        "directAbstractDeclarator", "typedefName", "initializer", "initializerList", 
        "designation", "designatorList", "designator", "staticAssertDeclaration", 
        "statement", "labeledStatement", "compoundStatement", "blockItemList", 
        "blockItem", "expressionStatement", "selectionStatement", "iterationStatement", 
        "forCondition", "forDeclaration", "forExpression", "jumpStatement", 
        "compilationUnit", "translationUnit", "externalDeclaration", "functionDefinition", 
        "declarationList",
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
            this.state = 219;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 2, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 186;
                this.match(CParser.Identifier);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 187;
                this.match(CParser.Constant);
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 189;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                do {
                    {
                    {
                    this.state = 188;
                    this.match(CParser.StringLiteral);
                    }
                    }
                    this.state = 191;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                } while (_la === 129);
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 193;
                this.match(CParser.LeftParen);
                this.state = 194;
                this.expression();
                this.state = 195;
                this.match(CParser.RightParen);
                }
                break;
            case 5:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 197;
                this.genericSelection();
                }
                break;
            case 6:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 199;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 1) {
                    {
                    this.state = 198;
                    this.match(CParser.T__0);
                    }
                }

                this.state = 201;
                this.match(CParser.LeftParen);
                this.state = 202;
                this.compoundStatement();
                this.state = 203;
                this.match(CParser.RightParen);
                }
                break;
            case 7:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 205;
                this.match(CParser.T__1);
                this.state = 206;
                this.match(CParser.LeftParen);
                this.state = 207;
                this.unaryExpression();
                this.state = 208;
                this.match(CParser.Comma);
                this.state = 209;
                this.typeName();
                this.state = 210;
                this.match(CParser.RightParen);
                }
                break;
            case 8:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 212;
                this.match(CParser.T__2);
                this.state = 213;
                this.match(CParser.LeftParen);
                this.state = 214;
                this.typeName();
                this.state = 215;
                this.match(CParser.Comma);
                this.state = 216;
                this.unaryExpression();
                this.state = 217;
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
            this.state = 221;
            this.match(CParser.Generic);
            this.state = 222;
            this.match(CParser.LeftParen);
            this.state = 223;
            this.assignmentExpression();
            this.state = 224;
            this.match(CParser.Comma);
            this.state = 225;
            this.genericAssocList();
            this.state = 226;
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
            this.state = 228;
            this.genericAssociation();
            this.state = 233;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 108) {
                {
                {
                this.state = 229;
                this.match(CParser.Comma);
                this.state = 230;
                this.genericAssociation();
                }
                }
                this.state = 235;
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
            this.state = 238;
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
                this.state = 236;
                this.typeName();
                }
                break;
            case CParser.Default:
                {
                this.state = 237;
                this.match(CParser.Default);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
            this.state = 240;
            this.match(CParser.Colon);
            this.state = 241;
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
            this.state = 257;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 7, this.context) ) {
            case 1:
                {
                this.state = 243;
                this.primaryExpression();
                }
                break;
            case 2:
                {
                this.state = 245;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 1) {
                    {
                    this.state = 244;
                    this.match(CParser.T__0);
                    }
                }

                this.state = 247;
                this.match(CParser.LeftParen);
                this.state = 248;
                this.typeName();
                this.state = 249;
                this.match(CParser.RightParen);
                this.state = 250;
                this.match(CParser.LeftBrace);
                this.state = 251;
                this.initializerList();
                this.state = 253;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 108) {
                    {
                    this.state = 252;
                    this.match(CParser.Comma);
                    }
                }

                this.state = 255;
                this.match(CParser.RightBrace);
                }
                break;
            }
            this.state = 274;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (((((_la - 79)) & ~0x1F) === 0 && ((1 << (_la - 79)) & 40965) !== 0) || _la === 122 || _la === 123) {
                {
                this.state = 272;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case CParser.LeftBracket:
                    {
                    this.state = 259;
                    this.match(CParser.LeftBracket);
                    this.state = 260;
                    this.expression();
                    this.state = 261;
                    this.match(CParser.RightBracket);
                    }
                    break;
                case CParser.LeftParen:
                    {
                    this.state = 263;
                    this.match(CParser.LeftParen);
                    this.state = 265;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 62) !== 0) || ((((_la - 59)) & ~0x1F) === 0 && ((1 << (_la - 59)) & 1083393) !== 0) || ((((_la - 91)) & ~0x1F) === 0 && ((1 << (_la - 91)) & 12959) !== 0) || ((((_la - 126)) & ~0x1F) === 0 && ((1 << (_la - 126)) & 15) !== 0)) {
                        {
                        this.state = 264;
                        this.argumentExpressionList();
                        }
                    }

                    this.state = 267;
                    this.match(CParser.RightParen);
                    }
                    break;
                case CParser.Arrow:
                case CParser.Dot:
                    {
                    this.state = 268;
                    _la = this.tokenStream.LA(1);
                    if(!(_la === 122 || _la === 123)) {
                    this.errorHandler.recoverInline(this);
                    }
                    else {
                        this.errorHandler.reportMatch(this);
                        this.consume();
                    }
                    this.state = 269;
                    this.match(CParser.Identifier);
                    }
                    break;
                case CParser.PlusPlus:
                    {
                    this.state = 270;
                    this.match(CParser.PlusPlus);
                    }
                    break;
                case CParser.MinusMinus:
                    {
                    this.state = 271;
                    this.match(CParser.MinusMinus);
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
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
    public argumentExpressionList(): ArgumentExpressionListContext {
        let localContext = new ArgumentExpressionListContext(this.context, this.state);
        this.enterRule(localContext, 10, CParser.RULE_argumentExpressionList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 277;
            this.assignmentExpression();
            this.state = 282;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 108) {
                {
                {
                this.state = 278;
                this.match(CParser.Comma);
                this.state = 279;
                this.assignmentExpression();
                }
                }
                this.state = 284;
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
            this.state = 288;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 12, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 285;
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
                this.state = 290;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 12, this.context);
            }
            this.state = 302;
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
                this.state = 291;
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
                this.state = 292;
                this.unaryOperator();
                this.state = 293;
                this.castExpression();
                }
                break;
            case CParser.T__3:
            case CParser.T__4:
            case CParser.Sizeof:
            case CParser.Alignof:
                {
                this.state = 295;
                _la = this.tokenStream.LA(1);
                if(!(_la === 4 || _la === 5 || _la === 59 || _la === 70)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 296;
                this.match(CParser.LeftParen);
                this.state = 297;
                this.typeName();
                this.state = 298;
                this.match(CParser.RightParen);
                }
                break;
            case CParser.AndAnd:
                {
                this.state = 300;
                this.match(CParser.AndAnd);
                this.state = 301;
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
            this.state = 304;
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
            this.state = 316;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 15, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 307;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 1) {
                    {
                    this.state = 306;
                    this.match(CParser.T__0);
                    }
                }

                this.state = 309;
                this.match(CParser.LeftParen);
                this.state = 310;
                this.typeName();
                this.state = 311;
                this.match(CParser.RightParen);
                this.state = 312;
                this.castExpression();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 314;
                this.unaryExpression();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 315;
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
            this.state = 318;
            this.castExpression();
            this.state = 323;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (((((_la - 95)) & ~0x1F) === 0 && ((1 << (_la - 95)) & 7) !== 0)) {
                {
                {
                this.state = 319;
                _la = this.tokenStream.LA(1);
                if(!(((((_la - 95)) & ~0x1F) === 0 && ((1 << (_la - 95)) & 7) !== 0))) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 320;
                this.castExpression();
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
    public additiveExpression(): AdditiveExpressionContext {
        let localContext = new AdditiveExpressionContext(this.context, this.state);
        this.enterRule(localContext, 20, CParser.RULE_additiveExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 326;
            this.multiplicativeExpression();
            this.state = 331;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 91 || _la === 93) {
                {
                {
                this.state = 327;
                _la = this.tokenStream.LA(1);
                if(!(_la === 91 || _la === 93)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 328;
                this.multiplicativeExpression();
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
    public shiftExpression(): ShiftExpressionContext {
        let localContext = new ShiftExpressionContext(this.context, this.state);
        this.enterRule(localContext, 22, CParser.RULE_shiftExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 334;
            this.additiveExpression();
            this.state = 339;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 89 || _la === 90) {
                {
                {
                this.state = 335;
                _la = this.tokenStream.LA(1);
                if(!(_la === 89 || _la === 90)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 336;
                this.additiveExpression();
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
    public relationalExpression(): RelationalExpressionContext {
        let localContext = new RelationalExpressionContext(this.context, this.state);
        this.enterRule(localContext, 24, CParser.RULE_relationalExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 342;
            this.shiftExpression();
            this.state = 347;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (((((_la - 85)) & ~0x1F) === 0 && ((1 << (_la - 85)) & 15) !== 0)) {
                {
                {
                this.state = 343;
                _la = this.tokenStream.LA(1);
                if(!(((((_la - 85)) & ~0x1F) === 0 && ((1 << (_la - 85)) & 15) !== 0))) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 344;
                this.shiftExpression();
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
    public equalityExpression(): EqualityExpressionContext {
        let localContext = new EqualityExpressionContext(this.context, this.state);
        this.enterRule(localContext, 26, CParser.RULE_equalityExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 350;
            this.relationalExpression();
            this.state = 355;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 120 || _la === 121) {
                {
                {
                this.state = 351;
                _la = this.tokenStream.LA(1);
                if(!(_la === 120 || _la === 121)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 352;
                this.relationalExpression();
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
    public andExpression(): AndExpressionContext {
        let localContext = new AndExpressionContext(this.context, this.state);
        this.enterRule(localContext, 28, CParser.RULE_andExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 358;
            this.equalityExpression();
            this.state = 363;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 98) {
                {
                {
                this.state = 359;
                this.match(CParser.And);
                this.state = 360;
                this.equalityExpression();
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
    public exclusiveOrExpression(): ExclusiveOrExpressionContext {
        let localContext = new ExclusiveOrExpressionContext(this.context, this.state);
        this.enterRule(localContext, 30, CParser.RULE_exclusiveOrExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 366;
            this.andExpression();
            this.state = 371;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 102) {
                {
                {
                this.state = 367;
                this.match(CParser.Caret);
                this.state = 368;
                this.andExpression();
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
    public inclusiveOrExpression(): InclusiveOrExpressionContext {
        let localContext = new InclusiveOrExpressionContext(this.context, this.state);
        this.enterRule(localContext, 32, CParser.RULE_inclusiveOrExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 374;
            this.exclusiveOrExpression();
            this.state = 379;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 99) {
                {
                {
                this.state = 375;
                this.match(CParser.Or);
                this.state = 376;
                this.exclusiveOrExpression();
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
    public logicalAndExpression(): LogicalAndExpressionContext {
        let localContext = new LogicalAndExpressionContext(this.context, this.state);
        this.enterRule(localContext, 34, CParser.RULE_logicalAndExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 382;
            this.inclusiveOrExpression();
            this.state = 387;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 100) {
                {
                {
                this.state = 383;
                this.match(CParser.AndAnd);
                this.state = 384;
                this.inclusiveOrExpression();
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
    public logicalOrExpression(): LogicalOrExpressionContext {
        let localContext = new LogicalOrExpressionContext(this.context, this.state);
        this.enterRule(localContext, 36, CParser.RULE_logicalOrExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 390;
            this.logicalAndExpression();
            this.state = 395;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 101) {
                {
                {
                this.state = 391;
                this.match(CParser.OrOr);
                this.state = 392;
                this.logicalAndExpression();
                }
                }
                this.state = 397;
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
            this.state = 398;
            this.logicalOrExpression();
            this.state = 404;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 105) {
                {
                this.state = 399;
                this.match(CParser.Question);
                this.state = 400;
                this.expression();
                this.state = 401;
                this.match(CParser.Colon);
                this.state = 402;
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
            this.state = 412;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 27, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 406;
                this.conditionalExpression();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 407;
                this.unaryExpression();
                this.state = 408;
                this.assignmentOperator();
                this.state = 409;
                this.assignmentExpression();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 411;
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
            this.state = 414;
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
            this.state = 416;
            this.assignmentExpression();
            this.state = 421;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 108) {
                {
                {
                this.state = 417;
                this.match(CParser.Comma);
                this.state = 418;
                this.assignmentExpression();
                }
                }
                this.state = 423;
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
            this.state = 424;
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
            this.state = 438;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 29, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 426;
                this.declarationSpecifiers();
                this.state = 427;
                this.initDeclaratorList();
                this.state = 428;
                this.match(CParser.Semi);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 430;
                this.implicitIntSpecifiers();
                this.state = 431;
                this.initDeclaratorList();
                this.state = 432;
                this.match(CParser.Semi);
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 434;
                this.declarationSpecifiers();
                this.state = 435;
                this.match(CParser.Semi);
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 437;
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
            this.state = 441;
            this.errorHandler.sync(this);
            alternative = 1;
            do {
                switch (alternative) {
                case 1:
                    {
                    {
                    this.state = 440;
                    this.nonTypeSpecifier();
                    }
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                this.state = 443;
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
            this.state = 448;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 31, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 445;
                    this.nonTypeSpecifier();
                    }
                    }
                }
                this.state = 450;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 31, this.context);
            }
            this.state = 451;
            this.typeSpecifier();
            this.state = 455;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 32, this.context);
            while (alternative !== 1 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1 + 1) {
                    {
                    {
                    this.state = 452;
                    this.declarationSpecifier();
                    }
                    }
                }
                this.state = 457;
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
            this.state = 461;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 33, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 458;
                    this.nonTypeSpecifier();
                    }
                    }
                }
                this.state = 463;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 33, this.context);
            }
            this.state = 464;
            this.typeSpecifier();
            this.state = 468;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 34, this.context);
            while (alternative !== 1 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1 + 1) {
                    {
                    {
                    this.state = 465;
                    this.declarationSpecifier();
                    }
                    }
                }
                this.state = 470;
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
            this.state = 475;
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
                this.state = 471;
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
                this.state = 472;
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
                this.state = 473;
                this.functionSpecifier();
                }
                break;
            case CParser.Alignas:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 474;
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
            this.state = 482;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 36, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 477;
                this.storageClassSpecifier();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 478;
                this.typeSpecifier();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 479;
                this.typeQualifier();
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 480;
                this.functionSpecifier();
                }
                break;
            case 5:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 481;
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
            this.state = 484;
            this.initDeclarator();
            this.state = 489;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 108) {
                {
                {
                this.state = 485;
                this.match(CParser.Comma);
                this.state = 486;
                this.initDeclarator();
                }
                }
                this.state = 491;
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
            this.state = 492;
            this.declarator();
            this.state = 495;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 109) {
                {
                this.state = 493;
                this.match(CParser.Assign);
                this.state = 494;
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
            this.state = 497;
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
            this.state = 531;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CParser.Void:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 499;
                this.match(CParser.Void);
                }
                break;
            case CParser.Char:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 500;
                this.match(CParser.Char);
                }
                break;
            case CParser.Short:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 501;
                this.match(CParser.Short);
                }
                break;
            case CParser.Int:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 502;
                this.match(CParser.Int);
                }
                break;
            case CParser.Long:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 503;
                this.match(CParser.Long);
                }
                break;
            case CParser.Float:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 504;
                this.match(CParser.Float);
                }
                break;
            case CParser.Double:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 505;
                this.match(CParser.Double);
                }
                break;
            case CParser.Signed:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 506;
                this.match(CParser.Signed);
                }
                break;
            case CParser.T__6:
                this.enterOuterAlt(localContext, 9);
                {
                this.state = 507;
                this.match(CParser.T__6);
                }
                break;
            case CParser.T__7:
                this.enterOuterAlt(localContext, 10);
                {
                this.state = 508;
                this.match(CParser.T__7);
                }
                break;
            case CParser.Unsigned:
                this.enterOuterAlt(localContext, 11);
                {
                this.state = 509;
                this.match(CParser.Unsigned);
                }
                break;
            case CParser.Bool:
                this.enterOuterAlt(localContext, 12);
                {
                this.state = 510;
                this.match(CParser.Bool);
                }
                break;
            case CParser.Complex:
                this.enterOuterAlt(localContext, 13);
                {
                this.state = 511;
                this.match(CParser.Complex);
                }
                break;
            case CParser.T__8:
                this.enterOuterAlt(localContext, 14);
                {
                this.state = 512;
                this.match(CParser.T__8);
                }
                break;
            case CParser.T__9:
                this.enterOuterAlt(localContext, 15);
                {
                this.state = 513;
                this.match(CParser.T__9);
                }
                break;
            case CParser.T__10:
                this.enterOuterAlt(localContext, 16);
                {
                this.state = 514;
                this.match(CParser.T__10);
                }
                break;
            case CParser.T__11:
                this.enterOuterAlt(localContext, 17);
                {
                this.state = 515;
                this.match(CParser.T__11);
                }
                break;
            case CParser.T__12:
                this.enterOuterAlt(localContext, 18);
                {
                this.state = 516;
                this.match(CParser.T__12);
                }
                break;
            case CParser.T__13:
                this.enterOuterAlt(localContext, 19);
                {
                this.state = 517;
                this.match(CParser.T__13);
                }
                break;
            case CParser.T__0:
                this.enterOuterAlt(localContext, 20);
                {
                this.state = 518;
                this.match(CParser.T__0);
                this.state = 519;
                this.match(CParser.LeftParen);
                this.state = 520;
                _la = this.tokenStream.LA(1);
                if(!((((_la) & ~0x1F) === 0 && ((1 << _la) & 3584) !== 0))) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 521;
                this.match(CParser.RightParen);
                }
                break;
            case CParser.Atomic:
                this.enterOuterAlt(localContext, 21);
                {
                this.state = 522;
                this.atomicTypeSpecifier();
                }
                break;
            case CParser.Struct:
            case CParser.Union:
                this.enterOuterAlt(localContext, 22);
                {
                this.state = 523;
                this.structOrUnionSpecifier();
                }
                break;
            case CParser.Enum:
                this.enterOuterAlt(localContext, 23);
                {
                this.state = 524;
                this.enumSpecifier();
                }
                break;
            case CParser.Identifier:
                this.enterOuterAlt(localContext, 24);
                {
                this.state = 525;
                this.typedefName();
                }
                break;
            case CParser.T__14:
            case CParser.T__15:
                this.enterOuterAlt(localContext, 25);
                {
                this.state = 526;
                _la = this.tokenStream.LA(1);
                if(!(_la === 15 || _la === 16)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 527;
                this.match(CParser.LeftParen);
                this.state = 528;
                this.constantExpression();
                this.state = 529;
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
            this.state = 556;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 43, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 533;
                this.structOrUnion();
                this.state = 537;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 34) {
                    {
                    {
                    this.state = 534;
                    this.gccAttributeSpecifier();
                    }
                    }
                    this.state = 539;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                this.state = 541;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 126) {
                    {
                    this.state = 540;
                    this.match(CParser.Identifier);
                    }
                }

                this.state = 543;
                this.match(CParser.LeftBrace);
                this.state = 544;
                this.structDeclarationList();
                this.state = 545;
                this.match(CParser.RightBrace);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 547;
                this.structOrUnion();
                this.state = 551;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 34) {
                    {
                    {
                    this.state = 548;
                    this.gccAttributeSpecifier();
                    }
                    }
                    this.state = 553;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                this.state = 554;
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
            this.state = 558;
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
            this.state = 561;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 560;
                this.structDeclaration();
                }
                }
                this.state = 563;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 8388482) !== 0) || ((((_la - 34)) & ~0x1F) === 0 && ((1 << (_la - 34)) & 3383503409) !== 0) || ((((_la - 66)) & ~0x1F) === 0 && ((1 << (_la - 66)) & 2275) !== 0) || _la === 126);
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
            this.state = 585;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 47, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 568;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 34) {
                    {
                    {
                    this.state = 565;
                    this.gccAttributeSpecifier();
                    }
                    }
                    this.state = 570;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                this.state = 571;
                this.specifierQualifierList();
                this.state = 572;
                this.structDeclaratorList();
                this.state = 573;
                this.match(CParser.Semi);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 578;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 34) {
                    {
                    {
                    this.state = 575;
                    this.gccAttributeSpecifier();
                    }
                    }
                    this.state = 580;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                this.state = 581;
                this.specifierQualifierList();
                this.state = 582;
                this.match(CParser.Semi);
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 584;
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
            this.state = 590;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 48, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 587;
                    this.typeQualifier();
                    }
                    }
                }
                this.state = 592;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 48, this.context);
            }
            this.state = 593;
            this.typeSpecifier();
            this.state = 598;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 50, this.context);
            while (alternative !== 1 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1 + 1) {
                    {
                    this.state = 596;
                    this.errorHandler.sync(this);
                    switch (this.interpreter.adaptivePredict(this.tokenStream, 49, this.context) ) {
                    case 1:
                        {
                        this.state = 594;
                        this.typeSpecifier();
                        }
                        break;
                    case 2:
                        {
                        this.state = 595;
                        this.typeQualifier();
                        }
                        break;
                    }
                    }
                }
                this.state = 600;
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
            this.state = 601;
            this.structDeclarator();
            this.state = 606;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 108) {
                {
                {
                this.state = 602;
                this.match(CParser.Comma);
                this.state = 603;
                this.structDeclarator();
                }
                }
                this.state = 608;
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
            this.state = 615;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 53, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 609;
                this.declarator();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 611;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4194304000) !== 0) || ((((_la - 79)) & ~0x1F) === 0 && ((1 << (_la - 79)) & 8454145) !== 0) || _la === 126) {
                    {
                    this.state = 610;
                    this.declarator();
                    }
                }

                this.state = 613;
                this.match(CParser.Colon);
                this.state = 614;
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
            this.state = 642;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 58, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 617;
                this.match(CParser.Enum);
                this.state = 621;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 34) {
                    {
                    {
                    this.state = 618;
                    this.gccAttributeSpecifier();
                    }
                    }
                    this.state = 623;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                this.state = 625;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 126) {
                    {
                    this.state = 624;
                    this.match(CParser.Identifier);
                    }
                }

                this.state = 627;
                this.match(CParser.LeftBrace);
                this.state = 628;
                this.enumeratorList();
                this.state = 630;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 108) {
                    {
                    this.state = 629;
                    this.match(CParser.Comma);
                    }
                }

                this.state = 632;
                this.match(CParser.RightBrace);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 634;
                this.match(CParser.Enum);
                this.state = 638;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 34) {
                    {
                    {
                    this.state = 635;
                    this.gccAttributeSpecifier();
                    }
                    }
                    this.state = 640;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                this.state = 641;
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
            this.state = 644;
            this.enumerator();
            this.state = 649;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 59, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 645;
                    this.match(CParser.Comma);
                    this.state = 646;
                    this.enumerator();
                    }
                    }
                }
                this.state = 651;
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
            this.state = 652;
            this.enumerationConstant();
            this.state = 655;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 109) {
                {
                this.state = 653;
                this.match(CParser.Assign);
                this.state = 654;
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
            this.state = 657;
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
            this.state = 659;
            this.match(CParser.Atomic);
            this.state = 660;
            this.match(CParser.LeftParen);
            this.state = 661;
            this.typeName();
            this.state = 662;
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
            this.state = 664;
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
            this.state = 676;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CParser.Inline:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 666;
                this.match(CParser.Inline);
                }
                break;
            case CParser.Noreturn:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 667;
                this.match(CParser.Noreturn);
                }
                break;
            case CParser.T__22:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 668;
                this.match(CParser.T__22);
                }
                break;
            case CParser.T__23:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 669;
                this.match(CParser.T__23);
                }
                break;
            case CParser.T__24:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 670;
                this.match(CParser.T__24);
                }
                break;
            case CParser.T__33:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 671;
                this.gccAttributeSpecifier();
                }
                break;
            case CParser.T__25:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 672;
                this.match(CParser.T__25);
                this.state = 673;
                this.match(CParser.LeftParen);
                this.state = 674;
                this.match(CParser.Identifier);
                this.state = 675;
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
            this.state = 678;
            this.match(CParser.Alignas);
            this.state = 679;
            this.match(CParser.LeftParen);
            this.state = 682;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 62, this.context) ) {
            case 1:
                {
                this.state = 680;
                this.typeName();
                }
                break;
            case 2:
                {
                this.state = 681;
                this.constantExpression();
                }
                break;
            }
            this.state = 684;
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
            this.state = 687;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 95 || _la === 102) {
                {
                this.state = 686;
                this.pointer();
                }
            }

            this.state = 689;
            this.directDeclarator(0);
            this.state = 693;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 64, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 690;
                    this.gccDeclaratorExtension();
                    }
                    }
                }
                this.state = 695;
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
            this.state = 713;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 65, this.context) ) {
            case 1:
                {
                this.state = 697;
                this.match(CParser.Identifier);
                }
                break;
            case 2:
                {
                this.state = 698;
                this.match(CParser.LeftParen);
                this.state = 699;
                this.declarator();
                this.state = 700;
                this.match(CParser.RightParen);
                }
                break;
            case 3:
                {
                this.state = 702;
                this.match(CParser.Identifier);
                this.state = 703;
                this.match(CParser.Colon);
                this.state = 704;
                this.match(CParser.DigitSequence);
                }
                break;
            case 4:
                {
                this.state = 705;
                this.vcSpecificModifer();
                this.state = 706;
                this.match(CParser.Identifier);
                }
                break;
            case 5:
                {
                this.state = 708;
                this.match(CParser.LeftParen);
                this.state = 709;
                this.vcSpecificModifer();
                this.state = 710;
                this.declarator();
                this.state = 711;
                this.match(CParser.RightParen);
                }
                break;
            }
            this.context!.stop = this.tokenStream.LT(-1);
            this.state = 760;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 72, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    if (this.parseListeners != null) {
                        this.triggerExitRuleEvent();
                    }
                    previousContext = localContext;
                    {
                    this.state = 758;
                    this.errorHandler.sync(this);
                    switch (this.interpreter.adaptivePredict(this.tokenStream, 71, this.context) ) {
                    case 1:
                        {
                        localContext = new DirectDeclaratorContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CParser.RULE_directDeclarator);
                        this.state = 715;
                        if (!(this.precpred(this.context, 9))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 9)");
                        }
                        this.state = 716;
                        this.match(CParser.LeftBracket);
                        this.state = 718;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        if (((((_la - 17)) & ~0x1F) === 0 && ((1 << (_la - 17)) & 4194367) !== 0) || ((((_la - 55)) & ~0x1F) === 0 && ((1 << (_la - 55)) & 69633) !== 0)) {
                            {
                            this.state = 717;
                            this.typeQualifierList();
                            }
                        }

                        this.state = 721;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 62) !== 0) || ((((_la - 59)) & ~0x1F) === 0 && ((1 << (_la - 59)) & 1083393) !== 0) || ((((_la - 91)) & ~0x1F) === 0 && ((1 << (_la - 91)) & 12959) !== 0) || ((((_la - 126)) & ~0x1F) === 0 && ((1 << (_la - 126)) & 15) !== 0)) {
                            {
                            this.state = 720;
                            this.assignmentExpression();
                            }
                        }

                        this.state = 723;
                        this.match(CParser.RightBracket);
                        }
                        break;
                    case 2:
                        {
                        localContext = new DirectDeclaratorContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CParser.RULE_directDeclarator);
                        this.state = 724;
                        if (!(this.precpred(this.context, 8))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 8)");
                        }
                        this.state = 725;
                        this.match(CParser.LeftBracket);
                        this.state = 726;
                        this.match(CParser.Static);
                        this.state = 728;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        if (((((_la - 17)) & ~0x1F) === 0 && ((1 << (_la - 17)) & 4194367) !== 0) || ((((_la - 55)) & ~0x1F) === 0 && ((1 << (_la - 55)) & 69633) !== 0)) {
                            {
                            this.state = 727;
                            this.typeQualifierList();
                            }
                        }

                        this.state = 730;
                        this.assignmentExpression();
                        this.state = 731;
                        this.match(CParser.RightBracket);
                        }
                        break;
                    case 3:
                        {
                        localContext = new DirectDeclaratorContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CParser.RULE_directDeclarator);
                        this.state = 733;
                        if (!(this.precpred(this.context, 7))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 7)");
                        }
                        this.state = 734;
                        this.match(CParser.LeftBracket);
                        this.state = 735;
                        this.typeQualifierList();
                        this.state = 736;
                        this.match(CParser.Static);
                        this.state = 737;
                        this.assignmentExpression();
                        this.state = 738;
                        this.match(CParser.RightBracket);
                        }
                        break;
                    case 4:
                        {
                        localContext = new DirectDeclaratorContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CParser.RULE_directDeclarator);
                        this.state = 740;
                        if (!(this.precpred(this.context, 6))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 6)");
                        }
                        this.state = 741;
                        this.match(CParser.LeftBracket);
                        this.state = 743;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        if (((((_la - 17)) & ~0x1F) === 0 && ((1 << (_la - 17)) & 4194367) !== 0) || ((((_la - 55)) & ~0x1F) === 0 && ((1 << (_la - 55)) & 69633) !== 0)) {
                            {
                            this.state = 742;
                            this.typeQualifierList();
                            }
                        }

                        this.state = 745;
                        this.match(CParser.Star);
                        this.state = 746;
                        this.match(CParser.RightBracket);
                        }
                        break;
                    case 5:
                        {
                        localContext = new DirectDeclaratorContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CParser.RULE_directDeclarator);
                        this.state = 747;
                        if (!(this.precpred(this.context, 5))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 5)");
                        }
                        this.state = 748;
                        this.match(CParser.LeftParen);
                        this.state = 749;
                        this.parameterTypeList();
                        this.state = 750;
                        this.match(CParser.RightParen);
                        }
                        break;
                    case 6:
                        {
                        localContext = new DirectDeclaratorContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CParser.RULE_directDeclarator);
                        this.state = 752;
                        if (!(this.precpred(this.context, 4))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 4)");
                        }
                        this.state = 753;
                        this.match(CParser.LeftParen);
                        this.state = 755;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        if (_la === 126) {
                            {
                            this.state = 754;
                            this.identifierList();
                            }
                        }

                        this.state = 757;
                        this.match(CParser.RightParen);
                        }
                        break;
                    }
                    }
                }
                this.state = 762;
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
            this.state = 763;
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
        try {
            this.state = 771;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CParser.T__31:
            case CParser.T__32:
            case CParser.Asm:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 765;
                this.assemblyWord();
                this.state = 766;
                this.match(CParser.LeftParen);
                this.state = 767;
                this.assemblyText();
                this.state = 768;
                this.match(CParser.RightParen);
                }
                break;
            case CParser.T__33:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 770;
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
    public assemblyWord(): AssemblyWordContext {
        let localContext = new AssemblyWordContext(this.context, this.state);
        this.enterRule(localContext, 106, CParser.RULE_assemblyWord);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 773;
            _la = this.tokenStream.LA(1);
            if(!(_la === 32 || _la === 33 || _la === 125)) {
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
    public assemblyQualifier(): AssemblyQualifierContext {
        let localContext = new AssemblyQualifierContext(this.context, this.state);
        this.enterRule(localContext, 108, CParser.RULE_assemblyQualifier);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 775;
            _la = this.tokenStream.LA(1);
            if(!((((_la) & ~0x1F) === 0 && ((1 << _la) & 31457280) !== 0) || ((((_la - 49)) & ~0x1F) === 0 && ((1 << (_la - 49)) & 262149) !== 0))) {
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
    public assemblyStatement(): AssemblyStatementContext {
        let localContext = new AssemblyStatementContext(this.context, this.state);
        this.enterRule(localContext, 110, CParser.RULE_assemblyStatement);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 777;
            this.assemblyWord();
            this.state = 781;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 31457280) !== 0) || ((((_la - 49)) & ~0x1F) === 0 && ((1 << (_la - 49)) & 262149) !== 0)) {
                {
                {
                this.state = 778;
                this.assemblyQualifier();
                }
                }
                this.state = 783;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 784;
            this.match(CParser.LeftParen);
            this.state = 785;
            this.assemblyText();
            this.state = 786;
            this.match(CParser.RightParen);
            this.state = 787;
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
    public assemblyText(): AssemblyTextContext {
        let localContext = new AssemblyTextContext(this.context, this.state);
        this.enterRule(localContext, 112, CParser.RULE_assemblyText);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 795;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                this.state = 795;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case CParser.T__0:
                case CParser.T__1:
                case CParser.T__2:
                case CParser.T__3:
                case CParser.T__4:
                case CParser.T__5:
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
                case CParser.T__22:
                case CParser.T__23:
                case CParser.T__24:
                case CParser.T__25:
                case CParser.T__26:
                case CParser.T__27:
                case CParser.T__28:
                case CParser.T__29:
                case CParser.T__30:
                case CParser.T__31:
                case CParser.T__32:
                case CParser.T__33:
                case CParser.Auto:
                case CParser.Break:
                case CParser.Case:
                case CParser.Char:
                case CParser.Const:
                case CParser.Continue:
                case CParser.Default:
                case CParser.Do:
                case CParser.Double:
                case CParser.Else:
                case CParser.Enum:
                case CParser.Extern:
                case CParser.Float:
                case CParser.For:
                case CParser.Goto:
                case CParser.If:
                case CParser.Inline:
                case CParser.Int:
                case CParser.Long:
                case CParser.Register:
                case CParser.Restrict:
                case CParser.Return:
                case CParser.Short:
                case CParser.Signed:
                case CParser.Sizeof:
                case CParser.Static:
                case CParser.Struct:
                case CParser.Switch:
                case CParser.Typedef:
                case CParser.Union:
                case CParser.Unsigned:
                case CParser.Void:
                case CParser.Volatile:
                case CParser.While:
                case CParser.Alignas:
                case CParser.Alignof:
                case CParser.Atomic:
                case CParser.Bool:
                case CParser.Complex:
                case CParser.Generic:
                case CParser.Imaginary:
                case CParser.Noreturn:
                case CParser.StaticAssert:
                case CParser.ThreadLocal:
                case CParser.LeftBracket:
                case CParser.RightBracket:
                case CParser.LeftBrace:
                case CParser.RightBrace:
                case CParser.Less:
                case CParser.LessEqual:
                case CParser.Greater:
                case CParser.GreaterEqual:
                case CParser.LeftShift:
                case CParser.RightShift:
                case CParser.Plus:
                case CParser.PlusPlus:
                case CParser.Minus:
                case CParser.MinusMinus:
                case CParser.Star:
                case CParser.Div:
                case CParser.Mod:
                case CParser.And:
                case CParser.Or:
                case CParser.AndAnd:
                case CParser.OrOr:
                case CParser.Caret:
                case CParser.Not:
                case CParser.Tilde:
                case CParser.Question:
                case CParser.Colon:
                case CParser.Semi:
                case CParser.Comma:
                case CParser.Assign:
                case CParser.StarAssign:
                case CParser.DivAssign:
                case CParser.ModAssign:
                case CParser.PlusAssign:
                case CParser.MinusAssign:
                case CParser.LeftShiftAssign:
                case CParser.RightShiftAssign:
                case CParser.AndAssign:
                case CParser.XorAssign:
                case CParser.OrAssign:
                case CParser.Equal:
                case CParser.NotEqual:
                case CParser.Arrow:
                case CParser.Dot:
                case CParser.Ellipsis:
                case CParser.Asm:
                case CParser.Identifier:
                case CParser.Constant:
                case CParser.DigitSequence:
                case CParser.StringLiteral:
                case CParser.MultiLineMacro:
                case CParser.Directive:
                case CParser.AsmBlock:
                case CParser.Whitespace:
                case CParser.Newline:
                case CParser.BlockComment:
                case CParser.LineComment:
                    {
                    this.state = 789;
                    _la = this.tokenStream.LA(1);
                    if(_la<=0 || _la === 79 || _la === 80) {
                    this.errorHandler.recoverInline(this);
                    }
                    else {
                        this.errorHandler.reportMatch(this);
                        this.consume();
                    }
                    }
                    break;
                case CParser.LeftParen:
                    {
                    this.state = 790;
                    this.match(CParser.LeftParen);
                    this.state = 792;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4294967294) !== 0) || ((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 4294967295) !== 0) || ((((_la - 64)) & ~0x1F) === 0 && ((1 << (_la - 64)) & 4294901759) !== 0) || ((((_la - 96)) & ~0x1F) === 0 && ((1 << (_la - 96)) & 4294967295) !== 0) || ((((_la - 128)) & ~0x1F) === 0 && ((1 << (_la - 128)) & 511) !== 0)) {
                        {
                        this.state = 791;
                        this.assemblyText();
                        }
                    }

                    this.state = 794;
                    this.match(CParser.RightParen);
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                }
                this.state = 797;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4294967294) !== 0) || ((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 4294967295) !== 0) || ((((_la - 64)) & ~0x1F) === 0 && ((1 << (_la - 64)) & 4294901759) !== 0) || ((((_la - 96)) & ~0x1F) === 0 && ((1 << (_la - 96)) & 4294967295) !== 0) || ((((_la - 128)) & ~0x1F) === 0 && ((1 << (_la - 128)) & 511) !== 0));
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
        this.enterRule(localContext, 114, CParser.RULE_gccAttributeSpecifier);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 799;
            this.match(CParser.T__33);
            this.state = 800;
            this.match(CParser.LeftParen);
            this.state = 801;
            this.match(CParser.LeftParen);
            this.state = 802;
            this.gccAttributeList();
            this.state = 803;
            this.match(CParser.RightParen);
            this.state = 804;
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
        this.enterRule(localContext, 116, CParser.RULE_gccAttributeList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 807;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4294967294) !== 0) || ((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 4294967295) !== 0) || ((((_la - 64)) & ~0x1F) === 0 && ((1 << (_la - 64)) & 4294868991) !== 0) || ((((_la - 96)) & ~0x1F) === 0 && ((1 << (_la - 96)) & 4294963199) !== 0) || ((((_la - 128)) & ~0x1F) === 0 && ((1 << (_la - 128)) & 511) !== 0)) {
                {
                this.state = 806;
                this.gccAttribute();
                }
            }

            this.state = 815;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 108) {
                {
                {
                this.state = 809;
                this.match(CParser.Comma);
                this.state = 811;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4294967294) !== 0) || ((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 4294967295) !== 0) || ((((_la - 64)) & ~0x1F) === 0 && ((1 << (_la - 64)) & 4294868991) !== 0) || ((((_la - 96)) & ~0x1F) === 0 && ((1 << (_la - 96)) & 4294963199) !== 0) || ((((_la - 128)) & ~0x1F) === 0 && ((1 << (_la - 128)) & 511) !== 0)) {
                    {
                    this.state = 810;
                    this.gccAttribute();
                    }
                }

                }
                }
                this.state = 817;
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
        this.enterRule(localContext, 118, CParser.RULE_gccAttribute);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 818;
            _la = this.tokenStream.LA(1);
            if(_la<=0 || ((((_la - 79)) & ~0x1F) === 0 && ((1 << (_la - 79)) & 536870915) !== 0)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            this.state = 824;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 79) {
                {
                this.state = 819;
                this.match(CParser.LeftParen);
                this.state = 821;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 62) !== 0) || ((((_la - 59)) & ~0x1F) === 0 && ((1 << (_la - 59)) & 1083393) !== 0) || ((((_la - 91)) & ~0x1F) === 0 && ((1 << (_la - 91)) & 12959) !== 0) || ((((_la - 126)) & ~0x1F) === 0 && ((1 << (_la - 126)) & 15) !== 0)) {
                    {
                    this.state = 820;
                    this.argumentExpressionList();
                    }
                }

                this.state = 823;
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
        this.enterRule(localContext, 120, CParser.RULE_pointer);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 830;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 826;
                _la = this.tokenStream.LA(1);
                if(!(_la === 95 || _la === 102)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 828;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 17)) & ~0x1F) === 0 && ((1 << (_la - 17)) & 4194367) !== 0) || ((((_la - 55)) & ~0x1F) === 0 && ((1 << (_la - 55)) & 69633) !== 0)) {
                    {
                    this.state = 827;
                    this.typeQualifierList();
                    }
                }

                }
                }
                this.state = 832;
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
        this.enterRule(localContext, 122, CParser.RULE_typeQualifierList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 835;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 834;
                this.typeQualifier();
                }
                }
                this.state = 837;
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
        this.enterRule(localContext, 124, CParser.RULE_parameterTypeList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 839;
            this.parameterList();
            this.state = 842;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 108) {
                {
                this.state = 840;
                this.match(CParser.Comma);
                this.state = 841;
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
        this.enterRule(localContext, 126, CParser.RULE_parameterList);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 844;
            this.parameterDeclaration();
            this.state = 849;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 87, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 845;
                    this.match(CParser.Comma);
                    this.state = 846;
                    this.parameterDeclaration();
                    }
                    }
                }
                this.state = 851;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 87, this.context);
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
        this.enterRule(localContext, 128, CParser.RULE_parameterDeclaration);
        let _la: number;
        try {
            this.state = 859;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 89, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 852;
                this.declarationSpecifiers();
                this.state = 853;
                this.declarator();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 855;
                this.declarationSpecifiers2();
                this.state = 857;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 79)) & ~0x1F) === 0 && ((1 << (_la - 79)) & 8454149) !== 0)) {
                    {
                    this.state = 856;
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
        this.enterRule(localContext, 130, CParser.RULE_identifierList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 861;
            this.match(CParser.Identifier);
            this.state = 866;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 108) {
                {
                {
                this.state = 862;
                this.match(CParser.Comma);
                this.state = 863;
                this.match(CParser.Identifier);
                }
                }
                this.state = 868;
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
        this.enterRule(localContext, 132, CParser.RULE_typeName);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 869;
            this.specifierQualifierList();
            this.state = 871;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 79)) & ~0x1F) === 0 && ((1 << (_la - 79)) & 8454149) !== 0)) {
                {
                this.state = 870;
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
        this.enterRule(localContext, 134, CParser.RULE_abstractDeclarator);
        let _la: number;
        try {
            this.state = 884;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 94, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 873;
                this.pointer();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 875;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 95 || _la === 102) {
                    {
                    this.state = 874;
                    this.pointer();
                    }
                }

                this.state = 877;
                this.directAbstractDeclarator(0);
                this.state = 881;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 7) !== 0) || _la === 125) {
                    {
                    {
                    this.state = 878;
                    this.gccDeclaratorExtension();
                    }
                    }
                    this.state = 883;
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
        let _startState = 136;
        this.enterRecursionRule(localContext, 136, CParser.RULE_directAbstractDeclarator, _p);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 932;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 101, this.context) ) {
            case 1:
                {
                this.state = 887;
                this.match(CParser.LeftParen);
                this.state = 888;
                this.abstractDeclarator();
                this.state = 889;
                this.match(CParser.RightParen);
                this.state = 893;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 95, this.context);
                while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                    if (alternative === 1) {
                        {
                        {
                        this.state = 890;
                        this.gccDeclaratorExtension();
                        }
                        }
                    }
                    this.state = 895;
                    this.errorHandler.sync(this);
                    alternative = this.interpreter.adaptivePredict(this.tokenStream, 95, this.context);
                }
                }
                break;
            case 2:
                {
                this.state = 896;
                this.match(CParser.LeftBracket);
                this.state = 898;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 17)) & ~0x1F) === 0 && ((1 << (_la - 17)) & 4194367) !== 0) || ((((_la - 55)) & ~0x1F) === 0 && ((1 << (_la - 55)) & 69633) !== 0)) {
                    {
                    this.state = 897;
                    this.typeQualifierList();
                    }
                }

                this.state = 901;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 62) !== 0) || ((((_la - 59)) & ~0x1F) === 0 && ((1 << (_la - 59)) & 1083393) !== 0) || ((((_la - 91)) & ~0x1F) === 0 && ((1 << (_la - 91)) & 12959) !== 0) || ((((_la - 126)) & ~0x1F) === 0 && ((1 << (_la - 126)) & 15) !== 0)) {
                    {
                    this.state = 900;
                    this.assignmentExpression();
                    }
                }

                this.state = 903;
                this.match(CParser.RightBracket);
                }
                break;
            case 3:
                {
                this.state = 904;
                this.match(CParser.LeftBracket);
                this.state = 905;
                this.match(CParser.Static);
                this.state = 907;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 17)) & ~0x1F) === 0 && ((1 << (_la - 17)) & 4194367) !== 0) || ((((_la - 55)) & ~0x1F) === 0 && ((1 << (_la - 55)) & 69633) !== 0)) {
                    {
                    this.state = 906;
                    this.typeQualifierList();
                    }
                }

                this.state = 909;
                this.assignmentExpression();
                this.state = 910;
                this.match(CParser.RightBracket);
                }
                break;
            case 4:
                {
                this.state = 912;
                this.match(CParser.LeftBracket);
                this.state = 913;
                this.typeQualifierList();
                this.state = 914;
                this.match(CParser.Static);
                this.state = 915;
                this.assignmentExpression();
                this.state = 916;
                this.match(CParser.RightBracket);
                }
                break;
            case 5:
                {
                this.state = 918;
                this.match(CParser.LeftBracket);
                this.state = 919;
                this.match(CParser.Star);
                this.state = 920;
                this.match(CParser.RightBracket);
                }
                break;
            case 6:
                {
                this.state = 921;
                this.match(CParser.LeftParen);
                this.state = 923;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 134217666) !== 0) || ((((_la - 34)) & ~0x1F) === 0 && ((1 << (_la - 34)) & 3988666931) !== 0) || ((((_la - 66)) & ~0x1F) === 0 && ((1 << (_la - 66)) & 5355) !== 0) || _la === 126) {
                    {
                    this.state = 922;
                    this.parameterTypeList();
                    }
                }

                this.state = 925;
                this.match(CParser.RightParen);
                this.state = 929;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 100, this.context);
                while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                    if (alternative === 1) {
                        {
                        {
                        this.state = 926;
                        this.gccDeclaratorExtension();
                        }
                        }
                    }
                    this.state = 931;
                    this.errorHandler.sync(this);
                    alternative = this.interpreter.adaptivePredict(this.tokenStream, 100, this.context);
                }
                }
                break;
            }
            this.context!.stop = this.tokenStream.LT(-1);
            this.state = 977;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 108, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    if (this.parseListeners != null) {
                        this.triggerExitRuleEvent();
                    }
                    previousContext = localContext;
                    {
                    this.state = 975;
                    this.errorHandler.sync(this);
                    switch (this.interpreter.adaptivePredict(this.tokenStream, 107, this.context) ) {
                    case 1:
                        {
                        localContext = new DirectAbstractDeclaratorContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CParser.RULE_directAbstractDeclarator);
                        this.state = 934;
                        if (!(this.precpred(this.context, 5))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 5)");
                        }
                        this.state = 935;
                        this.match(CParser.LeftBracket);
                        this.state = 937;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        if (((((_la - 17)) & ~0x1F) === 0 && ((1 << (_la - 17)) & 4194367) !== 0) || ((((_la - 55)) & ~0x1F) === 0 && ((1 << (_la - 55)) & 69633) !== 0)) {
                            {
                            this.state = 936;
                            this.typeQualifierList();
                            }
                        }

                        this.state = 940;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 62) !== 0) || ((((_la - 59)) & ~0x1F) === 0 && ((1 << (_la - 59)) & 1083393) !== 0) || ((((_la - 91)) & ~0x1F) === 0 && ((1 << (_la - 91)) & 12959) !== 0) || ((((_la - 126)) & ~0x1F) === 0 && ((1 << (_la - 126)) & 15) !== 0)) {
                            {
                            this.state = 939;
                            this.assignmentExpression();
                            }
                        }

                        this.state = 942;
                        this.match(CParser.RightBracket);
                        }
                        break;
                    case 2:
                        {
                        localContext = new DirectAbstractDeclaratorContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CParser.RULE_directAbstractDeclarator);
                        this.state = 943;
                        if (!(this.precpred(this.context, 4))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 4)");
                        }
                        this.state = 944;
                        this.match(CParser.LeftBracket);
                        this.state = 945;
                        this.match(CParser.Static);
                        this.state = 947;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        if (((((_la - 17)) & ~0x1F) === 0 && ((1 << (_la - 17)) & 4194367) !== 0) || ((((_la - 55)) & ~0x1F) === 0 && ((1 << (_la - 55)) & 69633) !== 0)) {
                            {
                            this.state = 946;
                            this.typeQualifierList();
                            }
                        }

                        this.state = 949;
                        this.assignmentExpression();
                        this.state = 950;
                        this.match(CParser.RightBracket);
                        }
                        break;
                    case 3:
                        {
                        localContext = new DirectAbstractDeclaratorContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CParser.RULE_directAbstractDeclarator);
                        this.state = 952;
                        if (!(this.precpred(this.context, 3))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 3)");
                        }
                        this.state = 953;
                        this.match(CParser.LeftBracket);
                        this.state = 954;
                        this.typeQualifierList();
                        this.state = 955;
                        this.match(CParser.Static);
                        this.state = 956;
                        this.assignmentExpression();
                        this.state = 957;
                        this.match(CParser.RightBracket);
                        }
                        break;
                    case 4:
                        {
                        localContext = new DirectAbstractDeclaratorContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CParser.RULE_directAbstractDeclarator);
                        this.state = 959;
                        if (!(this.precpred(this.context, 2))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 2)");
                        }
                        this.state = 960;
                        this.match(CParser.LeftBracket);
                        this.state = 961;
                        this.match(CParser.Star);
                        this.state = 962;
                        this.match(CParser.RightBracket);
                        }
                        break;
                    case 5:
                        {
                        localContext = new DirectAbstractDeclaratorContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CParser.RULE_directAbstractDeclarator);
                        this.state = 963;
                        if (!(this.precpred(this.context, 1))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 1)");
                        }
                        this.state = 964;
                        this.match(CParser.LeftParen);
                        this.state = 966;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 134217666) !== 0) || ((((_la - 34)) & ~0x1F) === 0 && ((1 << (_la - 34)) & 3988666931) !== 0) || ((((_la - 66)) & ~0x1F) === 0 && ((1 << (_la - 66)) & 5355) !== 0) || _la === 126) {
                            {
                            this.state = 965;
                            this.parameterTypeList();
                            }
                        }

                        this.state = 968;
                        this.match(CParser.RightParen);
                        this.state = 972;
                        this.errorHandler.sync(this);
                        alternative = this.interpreter.adaptivePredict(this.tokenStream, 106, this.context);
                        while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                            if (alternative === 1) {
                                {
                                {
                                this.state = 969;
                                this.gccDeclaratorExtension();
                                }
                                }
                            }
                            this.state = 974;
                            this.errorHandler.sync(this);
                            alternative = this.interpreter.adaptivePredict(this.tokenStream, 106, this.context);
                        }
                        }
                        break;
                    }
                    }
                }
                this.state = 979;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 108, this.context);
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
        this.enterRule(localContext, 138, CParser.RULE_typedefName);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 980;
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
        this.enterRule(localContext, 140, CParser.RULE_initializer);
        let _la: number;
        try {
            this.state = 990;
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
                this.state = 982;
                this.assignmentExpression();
                }
                break;
            case CParser.LeftBrace:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 983;
                this.match(CParser.LeftBrace);
                this.state = 984;
                this.initializerList();
                this.state = 986;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 108) {
                    {
                    this.state = 985;
                    this.match(CParser.Comma);
                    }
                }

                this.state = 988;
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
        this.enterRule(localContext, 142, CParser.RULE_initializerList);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 993;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 81 || _la === 123) {
                {
                this.state = 992;
                this.designation();
                }
            }

            this.state = 995;
            this.initializer();
            this.state = 1003;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 113, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 996;
                    this.match(CParser.Comma);
                    this.state = 998;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if (_la === 81 || _la === 123) {
                        {
                        this.state = 997;
                        this.designation();
                        }
                    }

                    this.state = 1000;
                    this.initializer();
                    }
                    }
                }
                this.state = 1005;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 113, this.context);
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
        this.enterRule(localContext, 144, CParser.RULE_designation);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1006;
            this.designatorList();
            this.state = 1007;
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
        this.enterRule(localContext, 146, CParser.RULE_designatorList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1010;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 1009;
                this.designator();
                }
                }
                this.state = 1012;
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
        this.enterRule(localContext, 148, CParser.RULE_designator);
        try {
            this.state = 1020;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CParser.LeftBracket:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1014;
                this.match(CParser.LeftBracket);
                this.state = 1015;
                this.constantExpression();
                this.state = 1016;
                this.match(CParser.RightBracket);
                }
                break;
            case CParser.Dot:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1018;
                this.match(CParser.Dot);
                this.state = 1019;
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
        this.enterRule(localContext, 150, CParser.RULE_staticAssertDeclaration);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1022;
            this.match(CParser.StaticAssert);
            this.state = 1023;
            this.match(CParser.LeftParen);
            this.state = 1024;
            this.constantExpression();
            this.state = 1025;
            this.match(CParser.Comma);
            this.state = 1027;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 1026;
                this.match(CParser.StringLiteral);
                }
                }
                this.state = 1029;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 129);
            this.state = 1031;
            this.match(CParser.RightParen);
            this.state = 1032;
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
        this.enterRule(localContext, 152, CParser.RULE_statement);
        try {
            this.state = 1041;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 117, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1034;
                this.labeledStatement();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1035;
                this.compoundStatement();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 1036;
                this.expressionStatement();
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 1037;
                this.selectionStatement();
                }
                break;
            case 5:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 1038;
                this.iterationStatement();
                }
                break;
            case 6:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 1039;
                this.jumpStatement();
                }
                break;
            case 7:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 1040;
                this.assemblyStatement();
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
        this.enterRule(localContext, 154, CParser.RULE_labeledStatement);
        try {
            this.state = 1056;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CParser.Identifier:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1043;
                this.match(CParser.Identifier);
                this.state = 1044;
                this.match(CParser.Colon);
                this.state = 1046;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 118, this.context) ) {
                case 1:
                    {
                    this.state = 1045;
                    this.statement();
                    }
                    break;
                }
                }
                break;
            case CParser.Case:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1048;
                this.match(CParser.Case);
                this.state = 1049;
                this.constantExpression();
                this.state = 1050;
                this.match(CParser.Colon);
                this.state = 1051;
                this.statement();
                }
                break;
            case CParser.Default:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 1053;
                this.match(CParser.Default);
                this.state = 1054;
                this.match(CParser.Colon);
                this.state = 1055;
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
        this.enterRule(localContext, 156, CParser.RULE_compoundStatement);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1058;
            this.match(CParser.LeftBrace);
            this.state = 1060;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 134217726) !== 0) || ((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 4294963199) !== 0) || ((((_la - 64)) & ~0x1F) === 0 && ((1 << (_la - 64)) & 4161337343) !== 0) || ((((_la - 98)) & ~0x1F) === 0 && ((1 << (_la - 98)) & 4160750181) !== 0)) {
                {
                this.state = 1059;
                this.blockItemList();
                }
            }

            this.state = 1062;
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
        this.enterRule(localContext, 158, CParser.RULE_blockItemList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1065;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 1064;
                this.blockItem();
                }
                }
                this.state = 1067;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 134217726) !== 0) || ((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 4294963199) !== 0) || ((((_la - 64)) & ~0x1F) === 0 && ((1 << (_la - 64)) & 4161337343) !== 0) || ((((_la - 98)) & ~0x1F) === 0 && ((1 << (_la - 98)) & 4160750181) !== 0));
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
        this.enterRule(localContext, 160, CParser.RULE_blockItem);
        try {
            this.state = 1071;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 122, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1069;
                this.statement();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1070;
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
        this.enterRule(localContext, 162, CParser.RULE_expressionStatement);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1074;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 62) !== 0) || ((((_la - 59)) & ~0x1F) === 0 && ((1 << (_la - 59)) & 1083393) !== 0) || ((((_la - 91)) & ~0x1F) === 0 && ((1 << (_la - 91)) & 12959) !== 0) || ((((_la - 126)) & ~0x1F) === 0 && ((1 << (_la - 126)) & 15) !== 0)) {
                {
                this.state = 1073;
                this.expression();
                }
            }

            this.state = 1076;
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
        this.enterRule(localContext, 164, CParser.RULE_selectionStatement);
        try {
            this.state = 1093;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CParser.If:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1078;
                this.match(CParser.If);
                this.state = 1079;
                this.match(CParser.LeftParen);
                this.state = 1080;
                this.expression();
                this.state = 1081;
                this.match(CParser.RightParen);
                this.state = 1082;
                this.statement();
                this.state = 1085;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 124, this.context) ) {
                case 1:
                    {
                    this.state = 1083;
                    this.match(CParser.Else);
                    this.state = 1084;
                    this.statement();
                    }
                    break;
                }
                }
                break;
            case CParser.Switch:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1087;
                this.match(CParser.Switch);
                this.state = 1088;
                this.match(CParser.LeftParen);
                this.state = 1089;
                this.expression();
                this.state = 1090;
                this.match(CParser.RightParen);
                this.state = 1091;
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
        this.enterRule(localContext, 166, CParser.RULE_iterationStatement);
        try {
            this.state = 1115;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CParser.While:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1095;
                this.match(CParser.While);
                this.state = 1096;
                this.match(CParser.LeftParen);
                this.state = 1097;
                this.expression();
                this.state = 1098;
                this.match(CParser.RightParen);
                this.state = 1099;
                this.statement();
                }
                break;
            case CParser.Do:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1101;
                this.match(CParser.Do);
                this.state = 1102;
                this.statement();
                this.state = 1103;
                this.match(CParser.While);
                this.state = 1104;
                this.match(CParser.LeftParen);
                this.state = 1105;
                this.expression();
                this.state = 1106;
                this.match(CParser.RightParen);
                this.state = 1107;
                this.match(CParser.Semi);
                }
                break;
            case CParser.For:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 1109;
                this.match(CParser.For);
                this.state = 1110;
                this.match(CParser.LeftParen);
                this.state = 1111;
                this.forCondition();
                this.state = 1112;
                this.match(CParser.RightParen);
                this.state = 1113;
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
        this.enterRule(localContext, 168, CParser.RULE_forCondition);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1121;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 128, this.context) ) {
            case 1:
                {
                this.state = 1117;
                this.forDeclaration();
                }
                break;
            case 2:
                {
                this.state = 1119;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 62) !== 0) || ((((_la - 59)) & ~0x1F) === 0 && ((1 << (_la - 59)) & 1083393) !== 0) || ((((_la - 91)) & ~0x1F) === 0 && ((1 << (_la - 91)) & 12959) !== 0) || ((((_la - 126)) & ~0x1F) === 0 && ((1 << (_la - 126)) & 15) !== 0)) {
                    {
                    this.state = 1118;
                    this.expression();
                    }
                }

                }
                break;
            }
            this.state = 1123;
            this.match(CParser.Semi);
            this.state = 1125;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 62) !== 0) || ((((_la - 59)) & ~0x1F) === 0 && ((1 << (_la - 59)) & 1083393) !== 0) || ((((_la - 91)) & ~0x1F) === 0 && ((1 << (_la - 91)) & 12959) !== 0) || ((((_la - 126)) & ~0x1F) === 0 && ((1 << (_la - 126)) & 15) !== 0)) {
                {
                this.state = 1124;
                this.forExpression();
                }
            }

            this.state = 1127;
            this.match(CParser.Semi);
            this.state = 1129;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 62) !== 0) || ((((_la - 59)) & ~0x1F) === 0 && ((1 << (_la - 59)) & 1083393) !== 0) || ((((_la - 91)) & ~0x1F) === 0 && ((1 << (_la - 91)) & 12959) !== 0) || ((((_la - 126)) & ~0x1F) === 0 && ((1 << (_la - 126)) & 15) !== 0)) {
                {
                this.state = 1128;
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
        this.enterRule(localContext, 170, CParser.RULE_forDeclaration);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1131;
            this.declarationSpecifiers();
            this.state = 1133;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4194304000) !== 0) || ((((_la - 79)) & ~0x1F) === 0 && ((1 << (_la - 79)) & 8454145) !== 0) || _la === 126) {
                {
                this.state = 1132;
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
        this.enterRule(localContext, 172, CParser.RULE_forExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1135;
            this.assignmentExpression();
            this.state = 1140;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 108) {
                {
                {
                this.state = 1136;
                this.match(CParser.Comma);
                this.state = 1137;
                this.assignmentExpression();
                }
                }
                this.state = 1142;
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
        this.enterRule(localContext, 174, CParser.RULE_jumpStatement);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1153;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 134, this.context) ) {
            case 1:
                {
                this.state = 1143;
                this.match(CParser.Goto);
                this.state = 1144;
                this.match(CParser.Identifier);
                }
                break;
            case 2:
                {
                this.state = 1145;
                this.match(CParser.Continue);
                }
                break;
            case 3:
                {
                this.state = 1146;
                this.match(CParser.Break);
                }
                break;
            case 4:
                {
                this.state = 1147;
                this.match(CParser.Return);
                this.state = 1149;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 62) !== 0) || ((((_la - 59)) & ~0x1F) === 0 && ((1 << (_la - 59)) & 1083393) !== 0) || ((((_la - 91)) & ~0x1F) === 0 && ((1 << (_la - 91)) & 12959) !== 0) || ((((_la - 126)) & ~0x1F) === 0 && ((1 << (_la - 126)) & 15) !== 0)) {
                    {
                    this.state = 1148;
                    this.expression();
                    }
                }

                }
                break;
            case 5:
                {
                this.state = 1151;
                this.match(CParser.Goto);
                this.state = 1152;
                this.unaryExpression();
                }
                break;
            }
            this.state = 1155;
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
        this.enterRule(localContext, 176, CParser.RULE_compilationUnit);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1158;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4294967234) !== 0) || ((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 3069765839) !== 0) || ((((_la - 64)) & ~0x1F) === 0 && ((1 << (_la - 64)) & 2148594607) !== 0) || ((((_la - 102)) & ~0x1F) === 0 && ((1 << (_la - 102)) & 25165857) !== 0)) {
                {
                this.state = 1157;
                this.translationUnit();
                }
            }

            this.state = 1160;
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
        this.enterRule(localContext, 178, CParser.RULE_translationUnit);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1163;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 1162;
                this.externalDeclaration();
                }
                }
                this.state = 1165;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4294967234) !== 0) || ((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 3069765839) !== 0) || ((((_la - 64)) & ~0x1F) === 0 && ((1 << (_la - 64)) & 2148594607) !== 0) || ((((_la - 102)) & ~0x1F) === 0 && ((1 << (_la - 102)) & 25165857) !== 0));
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
        this.enterRule(localContext, 180, CParser.RULE_externalDeclaration);
        try {
            this.state = 1172;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 137, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1167;
                this.functionDefinition();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1168;
                this.declaration();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 1169;
                this.assemblyStatement();
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 1170;
                this.match(CParser.Semi);
                }
                break;
            case 5:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 1171;
                this.match(CParser.RightBrace);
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
        this.enterRule(localContext, 182, CParser.RULE_functionDefinition);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1176;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 138, this.context) ) {
            case 1:
                {
                this.state = 1174;
                this.declarationSpecifiers();
                }
                break;
            case 2:
                {
                this.state = 1175;
                this.implicitIntSpecifiers();
                }
                break;
            }
            this.state = 1178;
            this.declarator();
            this.state = 1180;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 134217666) !== 0) || ((((_la - 34)) & ~0x1F) === 0 && ((1 << (_la - 34)) & 3988666931) !== 0) || ((((_la - 66)) & ~0x1F) === 0 && ((1 << (_la - 66)) & 7403) !== 0) || _la === 126) {
                {
                this.state = 1179;
                this.declarationList();
                }
            }

            this.state = 1182;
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
        this.enterRule(localContext, 184, CParser.RULE_declarationList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1185;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 1184;
                this.declaration();
                }
                }
                this.state = 1187;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 134217666) !== 0) || ((((_la - 34)) & ~0x1F) === 0 && ((1 << (_la - 34)) & 3988666931) !== 0) || ((((_la - 66)) & ~0x1F) === 0 && ((1 << (_la - 66)) & 7403) !== 0) || _la === 126);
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
        case 68:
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
        4,1,136,1190,2,0,7,0,2,1,7,1,2,2,7,2,2,3,7,3,2,4,7,4,2,5,7,5,2,6,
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
        85,7,85,2,86,7,86,2,87,7,87,2,88,7,88,2,89,7,89,2,90,7,90,2,91,7,
        91,2,92,7,92,1,0,1,0,1,0,4,0,190,8,0,11,0,12,0,191,1,0,1,0,1,0,1,
        0,1,0,1,0,3,0,200,8,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,
        0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,3,0,220,8,0,1,1,1,1,1,1,1,1,1,1,1,
        1,1,1,1,2,1,2,1,2,5,2,232,8,2,10,2,12,2,235,9,2,1,3,1,3,3,3,239,
        8,3,1,3,1,3,1,3,1,4,1,4,3,4,246,8,4,1,4,1,4,1,4,1,4,1,4,1,4,3,4,
        254,8,4,1,4,1,4,3,4,258,8,4,1,4,1,4,1,4,1,4,1,4,1,4,3,4,266,8,4,
        1,4,1,4,1,4,1,4,1,4,5,4,273,8,4,10,4,12,4,276,9,4,1,5,1,5,1,5,5,
        5,281,8,5,10,5,12,5,284,9,5,1,6,5,6,287,8,6,10,6,12,6,290,9,6,1,
        6,1,6,1,6,1,6,1,6,1,6,1,6,1,6,1,6,1,6,1,6,3,6,303,8,6,1,7,1,7,1,
        8,3,8,308,8,8,1,8,1,8,1,8,1,8,1,8,1,8,1,8,3,8,317,8,8,1,9,1,9,1,
        9,5,9,322,8,9,10,9,12,9,325,9,9,1,10,1,10,1,10,5,10,330,8,10,10,
        10,12,10,333,9,10,1,11,1,11,1,11,5,11,338,8,11,10,11,12,11,341,9,
        11,1,12,1,12,1,12,5,12,346,8,12,10,12,12,12,349,9,12,1,13,1,13,1,
        13,5,13,354,8,13,10,13,12,13,357,9,13,1,14,1,14,1,14,5,14,362,8,
        14,10,14,12,14,365,9,14,1,15,1,15,1,15,5,15,370,8,15,10,15,12,15,
        373,9,15,1,16,1,16,1,16,5,16,378,8,16,10,16,12,16,381,9,16,1,17,
        1,17,1,17,5,17,386,8,17,10,17,12,17,389,9,17,1,18,1,18,1,18,5,18,
        394,8,18,10,18,12,18,397,9,18,1,19,1,19,1,19,1,19,1,19,1,19,3,19,
        405,8,19,1,20,1,20,1,20,1,20,1,20,1,20,3,20,413,8,20,1,21,1,21,1,
        22,1,22,1,22,5,22,420,8,22,10,22,12,22,423,9,22,1,23,1,23,1,24,1,
        24,1,24,1,24,1,24,1,24,1,24,1,24,1,24,1,24,1,24,1,24,3,24,439,8,
        24,1,25,4,25,442,8,25,11,25,12,25,443,1,26,5,26,447,8,26,10,26,12,
        26,450,9,26,1,26,1,26,5,26,454,8,26,10,26,12,26,457,9,26,1,27,5,
        27,460,8,27,10,27,12,27,463,9,27,1,27,1,27,5,27,467,8,27,10,27,12,
        27,470,9,27,1,28,1,28,1,28,1,28,3,28,476,8,28,1,29,1,29,1,29,1,29,
        1,29,3,29,483,8,29,1,30,1,30,1,30,5,30,488,8,30,10,30,12,30,491,
        9,30,1,31,1,31,1,31,3,31,496,8,31,1,32,1,32,1,33,1,33,1,33,1,33,
        1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,
        1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,
        1,33,1,33,3,33,532,8,33,1,34,1,34,5,34,536,8,34,10,34,12,34,539,
        9,34,1,34,3,34,542,8,34,1,34,1,34,1,34,1,34,1,34,1,34,5,34,550,8,
        34,10,34,12,34,553,9,34,1,34,1,34,3,34,557,8,34,1,35,1,35,1,36,4,
        36,562,8,36,11,36,12,36,563,1,37,5,37,567,8,37,10,37,12,37,570,9,
        37,1,37,1,37,1,37,1,37,1,37,5,37,577,8,37,10,37,12,37,580,9,37,1,
        37,1,37,1,37,1,37,3,37,586,8,37,1,38,5,38,589,8,38,10,38,12,38,592,
        9,38,1,38,1,38,1,38,5,38,597,8,38,10,38,12,38,600,9,38,1,39,1,39,
        1,39,5,39,605,8,39,10,39,12,39,608,9,39,1,40,1,40,3,40,612,8,40,
        1,40,1,40,3,40,616,8,40,1,41,1,41,5,41,620,8,41,10,41,12,41,623,
        9,41,1,41,3,41,626,8,41,1,41,1,41,1,41,3,41,631,8,41,1,41,1,41,1,
        41,1,41,5,41,637,8,41,10,41,12,41,640,9,41,1,41,3,41,643,8,41,1,
        42,1,42,1,42,5,42,648,8,42,10,42,12,42,651,9,42,1,43,1,43,1,43,3,
        43,656,8,43,1,44,1,44,1,45,1,45,1,45,1,45,1,45,1,46,1,46,1,47,1,
        47,1,47,1,47,1,47,1,47,1,47,1,47,1,47,1,47,3,47,677,8,47,1,48,1,
        48,1,48,1,48,3,48,683,8,48,1,48,1,48,1,49,3,49,688,8,49,1,49,1,49,
        5,49,692,8,49,10,49,12,49,695,9,49,1,50,1,50,1,50,1,50,1,50,1,50,
        1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,3,50,714,
        8,50,1,50,1,50,1,50,3,50,719,8,50,1,50,3,50,722,8,50,1,50,1,50,1,
        50,1,50,1,50,3,50,729,8,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,
        50,1,50,1,50,1,50,1,50,1,50,3,50,744,8,50,1,50,1,50,1,50,1,50,1,
        50,1,50,1,50,1,50,1,50,1,50,3,50,756,8,50,1,50,5,50,759,8,50,10,
        50,12,50,762,9,50,1,51,1,51,1,52,1,52,1,52,1,52,1,52,1,52,3,52,772,
        8,52,1,53,1,53,1,54,1,54,1,55,1,55,5,55,780,8,55,10,55,12,55,783,
        9,55,1,55,1,55,1,55,1,55,1,55,1,56,1,56,1,56,3,56,793,8,56,1,56,
        4,56,796,8,56,11,56,12,56,797,1,57,1,57,1,57,1,57,1,57,1,57,1,57,
        1,58,3,58,808,8,58,1,58,1,58,3,58,812,8,58,5,58,814,8,58,10,58,12,
        58,817,9,58,1,59,1,59,1,59,3,59,822,8,59,1,59,3,59,825,8,59,1,60,
        1,60,3,60,829,8,60,4,60,831,8,60,11,60,12,60,832,1,61,4,61,836,8,
        61,11,61,12,61,837,1,62,1,62,1,62,3,62,843,8,62,1,63,1,63,1,63,5,
        63,848,8,63,10,63,12,63,851,9,63,1,64,1,64,1,64,1,64,1,64,3,64,858,
        8,64,3,64,860,8,64,1,65,1,65,1,65,5,65,865,8,65,10,65,12,65,868,
        9,65,1,66,1,66,3,66,872,8,66,1,67,1,67,3,67,876,8,67,1,67,1,67,5,
        67,880,8,67,10,67,12,67,883,9,67,3,67,885,8,67,1,68,1,68,1,68,1,
        68,1,68,5,68,892,8,68,10,68,12,68,895,9,68,1,68,1,68,3,68,899,8,
        68,1,68,3,68,902,8,68,1,68,1,68,1,68,1,68,3,68,908,8,68,1,68,1,68,
        1,68,1,68,1,68,1,68,1,68,1,68,1,68,1,68,1,68,1,68,1,68,1,68,3,68,
        924,8,68,1,68,1,68,5,68,928,8,68,10,68,12,68,931,9,68,3,68,933,8,
        68,1,68,1,68,1,68,3,68,938,8,68,1,68,3,68,941,8,68,1,68,1,68,1,68,
        1,68,1,68,3,68,948,8,68,1,68,1,68,1,68,1,68,1,68,1,68,1,68,1,68,
        1,68,1,68,1,68,1,68,1,68,1,68,1,68,1,68,1,68,3,68,967,8,68,1,68,
        1,68,5,68,971,8,68,10,68,12,68,974,9,68,5,68,976,8,68,10,68,12,68,
        979,9,68,1,69,1,69,1,70,1,70,1,70,1,70,3,70,987,8,70,1,70,1,70,3,
        70,991,8,70,1,71,3,71,994,8,71,1,71,1,71,1,71,3,71,999,8,71,1,71,
        5,71,1002,8,71,10,71,12,71,1005,9,71,1,72,1,72,1,72,1,73,4,73,1011,
        8,73,11,73,12,73,1012,1,74,1,74,1,74,1,74,1,74,1,74,3,74,1021,8,
        74,1,75,1,75,1,75,1,75,1,75,4,75,1028,8,75,11,75,12,75,1029,1,75,
        1,75,1,75,1,76,1,76,1,76,1,76,1,76,1,76,1,76,3,76,1042,8,76,1,77,
        1,77,1,77,3,77,1047,8,77,1,77,1,77,1,77,1,77,1,77,1,77,1,77,1,77,
        3,77,1057,8,77,1,78,1,78,3,78,1061,8,78,1,78,1,78,1,79,4,79,1066,
        8,79,11,79,12,79,1067,1,80,1,80,3,80,1072,8,80,1,81,3,81,1075,8,
        81,1,81,1,81,1,82,1,82,1,82,1,82,1,82,1,82,1,82,3,82,1086,8,82,1,
        82,1,82,1,82,1,82,1,82,1,82,3,82,1094,8,82,1,83,1,83,1,83,1,83,1,
        83,1,83,1,83,1,83,1,83,1,83,1,83,1,83,1,83,1,83,1,83,1,83,1,83,1,
        83,1,83,1,83,3,83,1116,8,83,1,84,1,84,3,84,1120,8,84,3,84,1122,8,
        84,1,84,1,84,3,84,1126,8,84,1,84,1,84,3,84,1130,8,84,1,85,1,85,3,
        85,1134,8,85,1,86,1,86,1,86,5,86,1139,8,86,10,86,12,86,1142,9,86,
        1,87,1,87,1,87,1,87,1,87,1,87,3,87,1150,8,87,1,87,1,87,3,87,1154,
        8,87,1,87,1,87,1,88,3,88,1159,8,88,1,88,1,88,1,89,4,89,1164,8,89,
        11,89,12,89,1165,1,90,1,90,1,90,1,90,1,90,3,90,1173,8,90,1,91,1,
        91,3,91,1177,8,91,1,91,1,91,3,91,1181,8,91,1,91,1,91,1,92,4,92,1186,
        8,92,11,92,12,92,1187,1,92,3,455,468,598,2,100,136,93,0,2,4,6,8,
        10,12,14,16,18,20,22,24,26,28,30,32,34,36,38,40,42,44,46,48,50,52,
        54,56,58,60,62,64,66,68,70,72,74,76,78,80,82,84,86,88,90,92,94,96,
        98,100,102,104,106,108,110,112,114,116,118,120,122,124,126,128,130,
        132,134,136,138,140,142,144,146,148,150,152,154,156,158,160,162,
        164,166,168,170,172,174,176,178,180,182,184,0,21,1,0,122,123,3,0,
        59,59,92,92,94,94,3,0,4,5,59,59,70,70,5,0,91,91,93,93,95,95,98,98,
        103,104,1,0,95,97,2,0,91,91,93,93,1,0,89,90,1,0,85,88,1,0,120,121,
        1,0,109,119,7,0,6,6,35,35,46,46,54,54,60,60,63,63,78,78,1,0,9,11,
        1,0,15,16,2,0,61,61,64,64,5,0,17,22,39,39,55,55,67,67,71,71,2,0,
        25,25,27,31,2,0,32,33,125,125,4,0,21,24,49,49,51,51,67,67,1,0,79,
        80,2,0,79,80,108,108,2,0,95,95,102,102,1314,0,219,1,0,0,0,2,221,
        1,0,0,0,4,228,1,0,0,0,6,238,1,0,0,0,8,257,1,0,0,0,10,277,1,0,0,0,
        12,288,1,0,0,0,14,304,1,0,0,0,16,316,1,0,0,0,18,318,1,0,0,0,20,326,
        1,0,0,0,22,334,1,0,0,0,24,342,1,0,0,0,26,350,1,0,0,0,28,358,1,0,
        0,0,30,366,1,0,0,0,32,374,1,0,0,0,34,382,1,0,0,0,36,390,1,0,0,0,
        38,398,1,0,0,0,40,412,1,0,0,0,42,414,1,0,0,0,44,416,1,0,0,0,46,424,
        1,0,0,0,48,438,1,0,0,0,50,441,1,0,0,0,52,448,1,0,0,0,54,461,1,0,
        0,0,56,475,1,0,0,0,58,482,1,0,0,0,60,484,1,0,0,0,62,492,1,0,0,0,
        64,497,1,0,0,0,66,531,1,0,0,0,68,556,1,0,0,0,70,558,1,0,0,0,72,561,
        1,0,0,0,74,585,1,0,0,0,76,590,1,0,0,0,78,601,1,0,0,0,80,615,1,0,
        0,0,82,642,1,0,0,0,84,644,1,0,0,0,86,652,1,0,0,0,88,657,1,0,0,0,
        90,659,1,0,0,0,92,664,1,0,0,0,94,676,1,0,0,0,96,678,1,0,0,0,98,687,
        1,0,0,0,100,713,1,0,0,0,102,763,1,0,0,0,104,771,1,0,0,0,106,773,
        1,0,0,0,108,775,1,0,0,0,110,777,1,0,0,0,112,795,1,0,0,0,114,799,
        1,0,0,0,116,807,1,0,0,0,118,818,1,0,0,0,120,830,1,0,0,0,122,835,
        1,0,0,0,124,839,1,0,0,0,126,844,1,0,0,0,128,859,1,0,0,0,130,861,
        1,0,0,0,132,869,1,0,0,0,134,884,1,0,0,0,136,932,1,0,0,0,138,980,
        1,0,0,0,140,990,1,0,0,0,142,993,1,0,0,0,144,1006,1,0,0,0,146,1010,
        1,0,0,0,148,1020,1,0,0,0,150,1022,1,0,0,0,152,1041,1,0,0,0,154,1056,
        1,0,0,0,156,1058,1,0,0,0,158,1065,1,0,0,0,160,1071,1,0,0,0,162,1074,
        1,0,0,0,164,1093,1,0,0,0,166,1115,1,0,0,0,168,1121,1,0,0,0,170,1131,
        1,0,0,0,172,1135,1,0,0,0,174,1153,1,0,0,0,176,1158,1,0,0,0,178,1163,
        1,0,0,0,180,1172,1,0,0,0,182,1176,1,0,0,0,184,1185,1,0,0,0,186,220,
        5,126,0,0,187,220,5,127,0,0,188,190,5,129,0,0,189,188,1,0,0,0,190,
        191,1,0,0,0,191,189,1,0,0,0,191,192,1,0,0,0,192,220,1,0,0,0,193,
        194,5,79,0,0,194,195,3,44,22,0,195,196,5,80,0,0,196,220,1,0,0,0,
        197,220,3,2,1,0,198,200,5,1,0,0,199,198,1,0,0,0,199,200,1,0,0,0,
        200,201,1,0,0,0,201,202,5,79,0,0,202,203,3,156,78,0,203,204,5,80,
        0,0,204,220,1,0,0,0,205,206,5,2,0,0,206,207,5,79,0,0,207,208,3,12,
        6,0,208,209,5,108,0,0,209,210,3,132,66,0,210,211,5,80,0,0,211,220,
        1,0,0,0,212,213,5,3,0,0,213,214,5,79,0,0,214,215,3,132,66,0,215,
        216,5,108,0,0,216,217,3,12,6,0,217,218,5,80,0,0,218,220,1,0,0,0,
        219,186,1,0,0,0,219,187,1,0,0,0,219,189,1,0,0,0,219,193,1,0,0,0,
        219,197,1,0,0,0,219,199,1,0,0,0,219,205,1,0,0,0,219,212,1,0,0,0,
        220,1,1,0,0,0,221,222,5,74,0,0,222,223,5,79,0,0,223,224,3,40,20,
        0,224,225,5,108,0,0,225,226,3,4,2,0,226,227,5,80,0,0,227,3,1,0,0,
        0,228,233,3,6,3,0,229,230,5,108,0,0,230,232,3,6,3,0,231,229,1,0,
        0,0,232,235,1,0,0,0,233,231,1,0,0,0,233,234,1,0,0,0,234,5,1,0,0,
        0,235,233,1,0,0,0,236,239,3,132,66,0,237,239,5,41,0,0,238,236,1,
        0,0,0,238,237,1,0,0,0,239,240,1,0,0,0,240,241,5,106,0,0,241,242,
        3,40,20,0,242,7,1,0,0,0,243,258,3,0,0,0,244,246,5,1,0,0,245,244,
        1,0,0,0,245,246,1,0,0,0,246,247,1,0,0,0,247,248,5,79,0,0,248,249,
        3,132,66,0,249,250,5,80,0,0,250,251,5,83,0,0,251,253,3,142,71,0,
        252,254,5,108,0,0,253,252,1,0,0,0,253,254,1,0,0,0,254,255,1,0,0,
        0,255,256,5,84,0,0,256,258,1,0,0,0,257,243,1,0,0,0,257,245,1,0,0,
        0,258,274,1,0,0,0,259,260,5,81,0,0,260,261,3,44,22,0,261,262,5,82,
        0,0,262,273,1,0,0,0,263,265,5,79,0,0,264,266,3,10,5,0,265,264,1,
        0,0,0,265,266,1,0,0,0,266,267,1,0,0,0,267,273,5,80,0,0,268,269,7,
        0,0,0,269,273,5,126,0,0,270,273,5,92,0,0,271,273,5,94,0,0,272,259,
        1,0,0,0,272,263,1,0,0,0,272,268,1,0,0,0,272,270,1,0,0,0,272,271,
        1,0,0,0,273,276,1,0,0,0,274,272,1,0,0,0,274,275,1,0,0,0,275,9,1,
        0,0,0,276,274,1,0,0,0,277,282,3,40,20,0,278,279,5,108,0,0,279,281,
        3,40,20,0,280,278,1,0,0,0,281,284,1,0,0,0,282,280,1,0,0,0,282,283,
        1,0,0,0,283,11,1,0,0,0,284,282,1,0,0,0,285,287,7,1,0,0,286,285,1,
        0,0,0,287,290,1,0,0,0,288,286,1,0,0,0,288,289,1,0,0,0,289,302,1,
        0,0,0,290,288,1,0,0,0,291,303,3,8,4,0,292,293,3,14,7,0,293,294,3,
        16,8,0,294,303,1,0,0,0,295,296,7,2,0,0,296,297,5,79,0,0,297,298,
        3,132,66,0,298,299,5,80,0,0,299,303,1,0,0,0,300,301,5,100,0,0,301,
        303,5,126,0,0,302,291,1,0,0,0,302,292,1,0,0,0,302,295,1,0,0,0,302,
        300,1,0,0,0,303,13,1,0,0,0,304,305,7,3,0,0,305,15,1,0,0,0,306,308,
        5,1,0,0,307,306,1,0,0,0,307,308,1,0,0,0,308,309,1,0,0,0,309,310,
        5,79,0,0,310,311,3,132,66,0,311,312,5,80,0,0,312,313,3,16,8,0,313,
        317,1,0,0,0,314,317,3,12,6,0,315,317,5,128,0,0,316,307,1,0,0,0,316,
        314,1,0,0,0,316,315,1,0,0,0,317,17,1,0,0,0,318,323,3,16,8,0,319,
        320,7,4,0,0,320,322,3,16,8,0,321,319,1,0,0,0,322,325,1,0,0,0,323,
        321,1,0,0,0,323,324,1,0,0,0,324,19,1,0,0,0,325,323,1,0,0,0,326,331,
        3,18,9,0,327,328,7,5,0,0,328,330,3,18,9,0,329,327,1,0,0,0,330,333,
        1,0,0,0,331,329,1,0,0,0,331,332,1,0,0,0,332,21,1,0,0,0,333,331,1,
        0,0,0,334,339,3,20,10,0,335,336,7,6,0,0,336,338,3,20,10,0,337,335,
        1,0,0,0,338,341,1,0,0,0,339,337,1,0,0,0,339,340,1,0,0,0,340,23,1,
        0,0,0,341,339,1,0,0,0,342,347,3,22,11,0,343,344,7,7,0,0,344,346,
        3,22,11,0,345,343,1,0,0,0,346,349,1,0,0,0,347,345,1,0,0,0,347,348,
        1,0,0,0,348,25,1,0,0,0,349,347,1,0,0,0,350,355,3,24,12,0,351,352,
        7,8,0,0,352,354,3,24,12,0,353,351,1,0,0,0,354,357,1,0,0,0,355,353,
        1,0,0,0,355,356,1,0,0,0,356,27,1,0,0,0,357,355,1,0,0,0,358,363,3,
        26,13,0,359,360,5,98,0,0,360,362,3,26,13,0,361,359,1,0,0,0,362,365,
        1,0,0,0,363,361,1,0,0,0,363,364,1,0,0,0,364,29,1,0,0,0,365,363,1,
        0,0,0,366,371,3,28,14,0,367,368,5,102,0,0,368,370,3,28,14,0,369,
        367,1,0,0,0,370,373,1,0,0,0,371,369,1,0,0,0,371,372,1,0,0,0,372,
        31,1,0,0,0,373,371,1,0,0,0,374,379,3,30,15,0,375,376,5,99,0,0,376,
        378,3,30,15,0,377,375,1,0,0,0,378,381,1,0,0,0,379,377,1,0,0,0,379,
        380,1,0,0,0,380,33,1,0,0,0,381,379,1,0,0,0,382,387,3,32,16,0,383,
        384,5,100,0,0,384,386,3,32,16,0,385,383,1,0,0,0,386,389,1,0,0,0,
        387,385,1,0,0,0,387,388,1,0,0,0,388,35,1,0,0,0,389,387,1,0,0,0,390,
        395,3,34,17,0,391,392,5,101,0,0,392,394,3,34,17,0,393,391,1,0,0,
        0,394,397,1,0,0,0,395,393,1,0,0,0,395,396,1,0,0,0,396,37,1,0,0,0,
        397,395,1,0,0,0,398,404,3,36,18,0,399,400,5,105,0,0,400,401,3,44,
        22,0,401,402,5,106,0,0,402,403,3,38,19,0,403,405,1,0,0,0,404,399,
        1,0,0,0,404,405,1,0,0,0,405,39,1,0,0,0,406,413,3,38,19,0,407,408,
        3,12,6,0,408,409,3,42,21,0,409,410,3,40,20,0,410,413,1,0,0,0,411,
        413,5,128,0,0,412,406,1,0,0,0,412,407,1,0,0,0,412,411,1,0,0,0,413,
        41,1,0,0,0,414,415,7,9,0,0,415,43,1,0,0,0,416,421,3,40,20,0,417,
        418,5,108,0,0,418,420,3,40,20,0,419,417,1,0,0,0,420,423,1,0,0,0,
        421,419,1,0,0,0,421,422,1,0,0,0,422,45,1,0,0,0,423,421,1,0,0,0,424,
        425,3,38,19,0,425,47,1,0,0,0,426,427,3,52,26,0,427,428,3,60,30,0,
        428,429,5,107,0,0,429,439,1,0,0,0,430,431,3,50,25,0,431,432,3,60,
        30,0,432,433,5,107,0,0,433,439,1,0,0,0,434,435,3,52,26,0,435,436,
        5,107,0,0,436,439,1,0,0,0,437,439,3,150,75,0,438,426,1,0,0,0,438,
        430,1,0,0,0,438,434,1,0,0,0,438,437,1,0,0,0,439,49,1,0,0,0,440,442,
        3,56,28,0,441,440,1,0,0,0,442,443,1,0,0,0,443,441,1,0,0,0,443,444,
        1,0,0,0,444,51,1,0,0,0,445,447,3,56,28,0,446,445,1,0,0,0,447,450,
        1,0,0,0,448,446,1,0,0,0,448,449,1,0,0,0,449,451,1,0,0,0,450,448,
        1,0,0,0,451,455,3,66,33,0,452,454,3,58,29,0,453,452,1,0,0,0,454,
        457,1,0,0,0,455,456,1,0,0,0,455,453,1,0,0,0,456,53,1,0,0,0,457,455,
        1,0,0,0,458,460,3,56,28,0,459,458,1,0,0,0,460,463,1,0,0,0,461,459,
        1,0,0,0,461,462,1,0,0,0,462,464,1,0,0,0,463,461,1,0,0,0,464,468,
        3,66,33,0,465,467,3,58,29,0,466,465,1,0,0,0,467,470,1,0,0,0,468,
        469,1,0,0,0,468,466,1,0,0,0,469,55,1,0,0,0,470,468,1,0,0,0,471,476,
        3,64,32,0,472,476,3,92,46,0,473,476,3,94,47,0,474,476,3,96,48,0,
        475,471,1,0,0,0,475,472,1,0,0,0,475,473,1,0,0,0,475,474,1,0,0,0,
        476,57,1,0,0,0,477,483,3,64,32,0,478,483,3,66,33,0,479,483,3,92,
        46,0,480,483,3,94,47,0,481,483,3,96,48,0,482,477,1,0,0,0,482,478,
        1,0,0,0,482,479,1,0,0,0,482,480,1,0,0,0,482,481,1,0,0,0,483,59,1,
        0,0,0,484,489,3,62,31,0,485,486,5,108,0,0,486,488,3,62,31,0,487,
        485,1,0,0,0,488,491,1,0,0,0,489,487,1,0,0,0,489,490,1,0,0,0,490,
        61,1,0,0,0,491,489,1,0,0,0,492,495,3,98,49,0,493,494,5,109,0,0,494,
        496,3,140,70,0,495,493,1,0,0,0,495,496,1,0,0,0,496,63,1,0,0,0,497,
        498,7,10,0,0,498,65,1,0,0,0,499,532,5,66,0,0,500,532,5,38,0,0,501,
        532,5,57,0,0,502,532,5,52,0,0,503,532,5,53,0,0,504,532,5,47,0,0,
        505,532,5,43,0,0,506,532,5,58,0,0,507,532,5,7,0,0,508,532,5,8,0,
        0,509,532,5,65,0,0,510,532,5,72,0,0,511,532,5,73,0,0,512,532,5,9,
        0,0,513,532,5,10,0,0,514,532,5,11,0,0,515,532,5,12,0,0,516,532,5,
        13,0,0,517,532,5,14,0,0,518,519,5,1,0,0,519,520,5,79,0,0,520,521,
        7,11,0,0,521,532,5,80,0,0,522,532,3,90,45,0,523,532,3,68,34,0,524,
        532,3,82,41,0,525,532,3,138,69,0,526,527,7,12,0,0,527,528,5,79,0,
        0,528,529,3,46,23,0,529,530,5,80,0,0,530,532,1,0,0,0,531,499,1,0,
        0,0,531,500,1,0,0,0,531,501,1,0,0,0,531,502,1,0,0,0,531,503,1,0,
        0,0,531,504,1,0,0,0,531,505,1,0,0,0,531,506,1,0,0,0,531,507,1,0,
        0,0,531,508,1,0,0,0,531,509,1,0,0,0,531,510,1,0,0,0,531,511,1,0,
        0,0,531,512,1,0,0,0,531,513,1,0,0,0,531,514,1,0,0,0,531,515,1,0,
        0,0,531,516,1,0,0,0,531,517,1,0,0,0,531,518,1,0,0,0,531,522,1,0,
        0,0,531,523,1,0,0,0,531,524,1,0,0,0,531,525,1,0,0,0,531,526,1,0,
        0,0,532,67,1,0,0,0,533,537,3,70,35,0,534,536,3,114,57,0,535,534,
        1,0,0,0,536,539,1,0,0,0,537,535,1,0,0,0,537,538,1,0,0,0,538,541,
        1,0,0,0,539,537,1,0,0,0,540,542,5,126,0,0,541,540,1,0,0,0,541,542,
        1,0,0,0,542,543,1,0,0,0,543,544,5,83,0,0,544,545,3,72,36,0,545,546,
        5,84,0,0,546,557,1,0,0,0,547,551,3,70,35,0,548,550,3,114,57,0,549,
        548,1,0,0,0,550,553,1,0,0,0,551,549,1,0,0,0,551,552,1,0,0,0,552,
        554,1,0,0,0,553,551,1,0,0,0,554,555,5,126,0,0,555,557,1,0,0,0,556,
        533,1,0,0,0,556,547,1,0,0,0,557,69,1,0,0,0,558,559,7,13,0,0,559,
        71,1,0,0,0,560,562,3,74,37,0,561,560,1,0,0,0,562,563,1,0,0,0,563,
        561,1,0,0,0,563,564,1,0,0,0,564,73,1,0,0,0,565,567,3,114,57,0,566,
        565,1,0,0,0,567,570,1,0,0,0,568,566,1,0,0,0,568,569,1,0,0,0,569,
        571,1,0,0,0,570,568,1,0,0,0,571,572,3,76,38,0,572,573,3,78,39,0,
        573,574,5,107,0,0,574,586,1,0,0,0,575,577,3,114,57,0,576,575,1,0,
        0,0,577,580,1,0,0,0,578,576,1,0,0,0,578,579,1,0,0,0,579,581,1,0,
        0,0,580,578,1,0,0,0,581,582,3,76,38,0,582,583,5,107,0,0,583,586,
        1,0,0,0,584,586,3,150,75,0,585,568,1,0,0,0,585,578,1,0,0,0,585,584,
        1,0,0,0,586,75,1,0,0,0,587,589,3,92,46,0,588,587,1,0,0,0,589,592,
        1,0,0,0,590,588,1,0,0,0,590,591,1,0,0,0,591,593,1,0,0,0,592,590,
        1,0,0,0,593,598,3,66,33,0,594,597,3,66,33,0,595,597,3,92,46,0,596,
        594,1,0,0,0,596,595,1,0,0,0,597,600,1,0,0,0,598,599,1,0,0,0,598,
        596,1,0,0,0,599,77,1,0,0,0,600,598,1,0,0,0,601,606,3,80,40,0,602,
        603,5,108,0,0,603,605,3,80,40,0,604,602,1,0,0,0,605,608,1,0,0,0,
        606,604,1,0,0,0,606,607,1,0,0,0,607,79,1,0,0,0,608,606,1,0,0,0,609,
        616,3,98,49,0,610,612,3,98,49,0,611,610,1,0,0,0,611,612,1,0,0,0,
        612,613,1,0,0,0,613,614,5,106,0,0,614,616,3,46,23,0,615,609,1,0,
        0,0,615,611,1,0,0,0,616,81,1,0,0,0,617,621,5,45,0,0,618,620,3,114,
        57,0,619,618,1,0,0,0,620,623,1,0,0,0,621,619,1,0,0,0,621,622,1,0,
        0,0,622,625,1,0,0,0,623,621,1,0,0,0,624,626,5,126,0,0,625,624,1,
        0,0,0,625,626,1,0,0,0,626,627,1,0,0,0,627,628,5,83,0,0,628,630,3,
        84,42,0,629,631,5,108,0,0,630,629,1,0,0,0,630,631,1,0,0,0,631,632,
        1,0,0,0,632,633,5,84,0,0,633,643,1,0,0,0,634,638,5,45,0,0,635,637,
        3,114,57,0,636,635,1,0,0,0,637,640,1,0,0,0,638,636,1,0,0,0,638,639,
        1,0,0,0,639,641,1,0,0,0,640,638,1,0,0,0,641,643,5,126,0,0,642,617,
        1,0,0,0,642,634,1,0,0,0,643,83,1,0,0,0,644,649,3,86,43,0,645,646,
        5,108,0,0,646,648,3,86,43,0,647,645,1,0,0,0,648,651,1,0,0,0,649,
        647,1,0,0,0,649,650,1,0,0,0,650,85,1,0,0,0,651,649,1,0,0,0,652,655,
        3,88,44,0,653,654,5,109,0,0,654,656,3,46,23,0,655,653,1,0,0,0,655,
        656,1,0,0,0,656,87,1,0,0,0,657,658,5,126,0,0,658,89,1,0,0,0,659,
        660,5,71,0,0,660,661,5,79,0,0,661,662,3,132,66,0,662,663,5,80,0,
        0,663,91,1,0,0,0,664,665,7,14,0,0,665,93,1,0,0,0,666,677,5,51,0,
        0,667,677,5,76,0,0,668,677,5,23,0,0,669,677,5,24,0,0,670,677,5,25,
        0,0,671,677,3,114,57,0,672,673,5,26,0,0,673,674,5,79,0,0,674,675,
        5,126,0,0,675,677,5,80,0,0,676,666,1,0,0,0,676,667,1,0,0,0,676,668,
        1,0,0,0,676,669,1,0,0,0,676,670,1,0,0,0,676,671,1,0,0,0,676,672,
        1,0,0,0,677,95,1,0,0,0,678,679,5,69,0,0,679,682,5,79,0,0,680,683,
        3,132,66,0,681,683,3,46,23,0,682,680,1,0,0,0,682,681,1,0,0,0,683,
        684,1,0,0,0,684,685,5,80,0,0,685,97,1,0,0,0,686,688,3,120,60,0,687,
        686,1,0,0,0,687,688,1,0,0,0,688,689,1,0,0,0,689,693,3,100,50,0,690,
        692,3,104,52,0,691,690,1,0,0,0,692,695,1,0,0,0,693,691,1,0,0,0,693,
        694,1,0,0,0,694,99,1,0,0,0,695,693,1,0,0,0,696,697,6,50,-1,0,697,
        714,5,126,0,0,698,699,5,79,0,0,699,700,3,98,49,0,700,701,5,80,0,
        0,701,714,1,0,0,0,702,703,5,126,0,0,703,704,5,106,0,0,704,714,5,
        128,0,0,705,706,3,102,51,0,706,707,5,126,0,0,707,714,1,0,0,0,708,
        709,5,79,0,0,709,710,3,102,51,0,710,711,3,98,49,0,711,712,5,80,0,
        0,712,714,1,0,0,0,713,696,1,0,0,0,713,698,1,0,0,0,713,702,1,0,0,
        0,713,705,1,0,0,0,713,708,1,0,0,0,714,760,1,0,0,0,715,716,10,9,0,
        0,716,718,5,81,0,0,717,719,3,122,61,0,718,717,1,0,0,0,718,719,1,
        0,0,0,719,721,1,0,0,0,720,722,3,40,20,0,721,720,1,0,0,0,721,722,
        1,0,0,0,722,723,1,0,0,0,723,759,5,82,0,0,724,725,10,8,0,0,725,726,
        5,81,0,0,726,728,5,60,0,0,727,729,3,122,61,0,728,727,1,0,0,0,728,
        729,1,0,0,0,729,730,1,0,0,0,730,731,3,40,20,0,731,732,5,82,0,0,732,
        759,1,0,0,0,733,734,10,7,0,0,734,735,5,81,0,0,735,736,3,122,61,0,
        736,737,5,60,0,0,737,738,3,40,20,0,738,739,5,82,0,0,739,759,1,0,
        0,0,740,741,10,6,0,0,741,743,5,81,0,0,742,744,3,122,61,0,743,742,
        1,0,0,0,743,744,1,0,0,0,744,745,1,0,0,0,745,746,5,95,0,0,746,759,
        5,82,0,0,747,748,10,5,0,0,748,749,5,79,0,0,749,750,3,124,62,0,750,
        751,5,80,0,0,751,759,1,0,0,0,752,753,10,4,0,0,753,755,5,79,0,0,754,
        756,3,130,65,0,755,754,1,0,0,0,755,756,1,0,0,0,756,757,1,0,0,0,757,
        759,5,80,0,0,758,715,1,0,0,0,758,724,1,0,0,0,758,733,1,0,0,0,758,
        740,1,0,0,0,758,747,1,0,0,0,758,752,1,0,0,0,759,762,1,0,0,0,760,
        758,1,0,0,0,760,761,1,0,0,0,761,101,1,0,0,0,762,760,1,0,0,0,763,
        764,7,15,0,0,764,103,1,0,0,0,765,766,3,106,53,0,766,767,5,79,0,0,
        767,768,3,112,56,0,768,769,5,80,0,0,769,772,1,0,0,0,770,772,3,114,
        57,0,771,765,1,0,0,0,771,770,1,0,0,0,772,105,1,0,0,0,773,774,7,16,
        0,0,774,107,1,0,0,0,775,776,7,17,0,0,776,109,1,0,0,0,777,781,3,106,
        53,0,778,780,3,108,54,0,779,778,1,0,0,0,780,783,1,0,0,0,781,779,
        1,0,0,0,781,782,1,0,0,0,782,784,1,0,0,0,783,781,1,0,0,0,784,785,
        5,79,0,0,785,786,3,112,56,0,786,787,5,80,0,0,787,788,5,107,0,0,788,
        111,1,0,0,0,789,796,8,18,0,0,790,792,5,79,0,0,791,793,3,112,56,0,
        792,791,1,0,0,0,792,793,1,0,0,0,793,794,1,0,0,0,794,796,5,80,0,0,
        795,789,1,0,0,0,795,790,1,0,0,0,796,797,1,0,0,0,797,795,1,0,0,0,
        797,798,1,0,0,0,798,113,1,0,0,0,799,800,5,34,0,0,800,801,5,79,0,
        0,801,802,5,79,0,0,802,803,3,116,58,0,803,804,5,80,0,0,804,805,5,
        80,0,0,805,115,1,0,0,0,806,808,3,118,59,0,807,806,1,0,0,0,807,808,
        1,0,0,0,808,815,1,0,0,0,809,811,5,108,0,0,810,812,3,118,59,0,811,
        810,1,0,0,0,811,812,1,0,0,0,812,814,1,0,0,0,813,809,1,0,0,0,814,
        817,1,0,0,0,815,813,1,0,0,0,815,816,1,0,0,0,816,117,1,0,0,0,817,
        815,1,0,0,0,818,824,8,19,0,0,819,821,5,79,0,0,820,822,3,10,5,0,821,
        820,1,0,0,0,821,822,1,0,0,0,822,823,1,0,0,0,823,825,5,80,0,0,824,
        819,1,0,0,0,824,825,1,0,0,0,825,119,1,0,0,0,826,828,7,20,0,0,827,
        829,3,122,61,0,828,827,1,0,0,0,828,829,1,0,0,0,829,831,1,0,0,0,830,
        826,1,0,0,0,831,832,1,0,0,0,832,830,1,0,0,0,832,833,1,0,0,0,833,
        121,1,0,0,0,834,836,3,92,46,0,835,834,1,0,0,0,836,837,1,0,0,0,837,
        835,1,0,0,0,837,838,1,0,0,0,838,123,1,0,0,0,839,842,3,126,63,0,840,
        841,5,108,0,0,841,843,5,124,0,0,842,840,1,0,0,0,842,843,1,0,0,0,
        843,125,1,0,0,0,844,849,3,128,64,0,845,846,5,108,0,0,846,848,3,128,
        64,0,847,845,1,0,0,0,848,851,1,0,0,0,849,847,1,0,0,0,849,850,1,0,
        0,0,850,127,1,0,0,0,851,849,1,0,0,0,852,853,3,52,26,0,853,854,3,
        98,49,0,854,860,1,0,0,0,855,857,3,54,27,0,856,858,3,134,67,0,857,
        856,1,0,0,0,857,858,1,0,0,0,858,860,1,0,0,0,859,852,1,0,0,0,859,
        855,1,0,0,0,860,129,1,0,0,0,861,866,5,126,0,0,862,863,5,108,0,0,
        863,865,5,126,0,0,864,862,1,0,0,0,865,868,1,0,0,0,866,864,1,0,0,
        0,866,867,1,0,0,0,867,131,1,0,0,0,868,866,1,0,0,0,869,871,3,76,38,
        0,870,872,3,134,67,0,871,870,1,0,0,0,871,872,1,0,0,0,872,133,1,0,
        0,0,873,885,3,120,60,0,874,876,3,120,60,0,875,874,1,0,0,0,875,876,
        1,0,0,0,876,877,1,0,0,0,877,881,3,136,68,0,878,880,3,104,52,0,879,
        878,1,0,0,0,880,883,1,0,0,0,881,879,1,0,0,0,881,882,1,0,0,0,882,
        885,1,0,0,0,883,881,1,0,0,0,884,873,1,0,0,0,884,875,1,0,0,0,885,
        135,1,0,0,0,886,887,6,68,-1,0,887,888,5,79,0,0,888,889,3,134,67,
        0,889,893,5,80,0,0,890,892,3,104,52,0,891,890,1,0,0,0,892,895,1,
        0,0,0,893,891,1,0,0,0,893,894,1,0,0,0,894,933,1,0,0,0,895,893,1,
        0,0,0,896,898,5,81,0,0,897,899,3,122,61,0,898,897,1,0,0,0,898,899,
        1,0,0,0,899,901,1,0,0,0,900,902,3,40,20,0,901,900,1,0,0,0,901,902,
        1,0,0,0,902,903,1,0,0,0,903,933,5,82,0,0,904,905,5,81,0,0,905,907,
        5,60,0,0,906,908,3,122,61,0,907,906,1,0,0,0,907,908,1,0,0,0,908,
        909,1,0,0,0,909,910,3,40,20,0,910,911,5,82,0,0,911,933,1,0,0,0,912,
        913,5,81,0,0,913,914,3,122,61,0,914,915,5,60,0,0,915,916,3,40,20,
        0,916,917,5,82,0,0,917,933,1,0,0,0,918,919,5,81,0,0,919,920,5,95,
        0,0,920,933,5,82,0,0,921,923,5,79,0,0,922,924,3,124,62,0,923,922,
        1,0,0,0,923,924,1,0,0,0,924,925,1,0,0,0,925,929,5,80,0,0,926,928,
        3,104,52,0,927,926,1,0,0,0,928,931,1,0,0,0,929,927,1,0,0,0,929,930,
        1,0,0,0,930,933,1,0,0,0,931,929,1,0,0,0,932,886,1,0,0,0,932,896,
        1,0,0,0,932,904,1,0,0,0,932,912,1,0,0,0,932,918,1,0,0,0,932,921,
        1,0,0,0,933,977,1,0,0,0,934,935,10,5,0,0,935,937,5,81,0,0,936,938,
        3,122,61,0,937,936,1,0,0,0,937,938,1,0,0,0,938,940,1,0,0,0,939,941,
        3,40,20,0,940,939,1,0,0,0,940,941,1,0,0,0,941,942,1,0,0,0,942,976,
        5,82,0,0,943,944,10,4,0,0,944,945,5,81,0,0,945,947,5,60,0,0,946,
        948,3,122,61,0,947,946,1,0,0,0,947,948,1,0,0,0,948,949,1,0,0,0,949,
        950,3,40,20,0,950,951,5,82,0,0,951,976,1,0,0,0,952,953,10,3,0,0,
        953,954,5,81,0,0,954,955,3,122,61,0,955,956,5,60,0,0,956,957,3,40,
        20,0,957,958,5,82,0,0,958,976,1,0,0,0,959,960,10,2,0,0,960,961,5,
        81,0,0,961,962,5,95,0,0,962,976,5,82,0,0,963,964,10,1,0,0,964,966,
        5,79,0,0,965,967,3,124,62,0,966,965,1,0,0,0,966,967,1,0,0,0,967,
        968,1,0,0,0,968,972,5,80,0,0,969,971,3,104,52,0,970,969,1,0,0,0,
        971,974,1,0,0,0,972,970,1,0,0,0,972,973,1,0,0,0,973,976,1,0,0,0,
        974,972,1,0,0,0,975,934,1,0,0,0,975,943,1,0,0,0,975,952,1,0,0,0,
        975,959,1,0,0,0,975,963,1,0,0,0,976,979,1,0,0,0,977,975,1,0,0,0,
        977,978,1,0,0,0,978,137,1,0,0,0,979,977,1,0,0,0,980,981,5,126,0,
        0,981,139,1,0,0,0,982,991,3,40,20,0,983,984,5,83,0,0,984,986,3,142,
        71,0,985,987,5,108,0,0,986,985,1,0,0,0,986,987,1,0,0,0,987,988,1,
        0,0,0,988,989,5,84,0,0,989,991,1,0,0,0,990,982,1,0,0,0,990,983,1,
        0,0,0,991,141,1,0,0,0,992,994,3,144,72,0,993,992,1,0,0,0,993,994,
        1,0,0,0,994,995,1,0,0,0,995,1003,3,140,70,0,996,998,5,108,0,0,997,
        999,3,144,72,0,998,997,1,0,0,0,998,999,1,0,0,0,999,1000,1,0,0,0,
        1000,1002,3,140,70,0,1001,996,1,0,0,0,1002,1005,1,0,0,0,1003,1001,
        1,0,0,0,1003,1004,1,0,0,0,1004,143,1,0,0,0,1005,1003,1,0,0,0,1006,
        1007,3,146,73,0,1007,1008,5,109,0,0,1008,145,1,0,0,0,1009,1011,3,
        148,74,0,1010,1009,1,0,0,0,1011,1012,1,0,0,0,1012,1010,1,0,0,0,1012,
        1013,1,0,0,0,1013,147,1,0,0,0,1014,1015,5,81,0,0,1015,1016,3,46,
        23,0,1016,1017,5,82,0,0,1017,1021,1,0,0,0,1018,1019,5,123,0,0,1019,
        1021,5,126,0,0,1020,1014,1,0,0,0,1020,1018,1,0,0,0,1021,149,1,0,
        0,0,1022,1023,5,77,0,0,1023,1024,5,79,0,0,1024,1025,3,46,23,0,1025,
        1027,5,108,0,0,1026,1028,5,129,0,0,1027,1026,1,0,0,0,1028,1029,1,
        0,0,0,1029,1027,1,0,0,0,1029,1030,1,0,0,0,1030,1031,1,0,0,0,1031,
        1032,5,80,0,0,1032,1033,5,107,0,0,1033,151,1,0,0,0,1034,1042,3,154,
        77,0,1035,1042,3,156,78,0,1036,1042,3,162,81,0,1037,1042,3,164,82,
        0,1038,1042,3,166,83,0,1039,1042,3,174,87,0,1040,1042,3,110,55,0,
        1041,1034,1,0,0,0,1041,1035,1,0,0,0,1041,1036,1,0,0,0,1041,1037,
        1,0,0,0,1041,1038,1,0,0,0,1041,1039,1,0,0,0,1041,1040,1,0,0,0,1042,
        153,1,0,0,0,1043,1044,5,126,0,0,1044,1046,5,106,0,0,1045,1047,3,
        152,76,0,1046,1045,1,0,0,0,1046,1047,1,0,0,0,1047,1057,1,0,0,0,1048,
        1049,5,37,0,0,1049,1050,3,46,23,0,1050,1051,5,106,0,0,1051,1052,
        3,152,76,0,1052,1057,1,0,0,0,1053,1054,5,41,0,0,1054,1055,5,106,
        0,0,1055,1057,3,152,76,0,1056,1043,1,0,0,0,1056,1048,1,0,0,0,1056,
        1053,1,0,0,0,1057,155,1,0,0,0,1058,1060,5,83,0,0,1059,1061,3,158,
        79,0,1060,1059,1,0,0,0,1060,1061,1,0,0,0,1061,1062,1,0,0,0,1062,
        1063,5,84,0,0,1063,157,1,0,0,0,1064,1066,3,160,80,0,1065,1064,1,
        0,0,0,1066,1067,1,0,0,0,1067,1065,1,0,0,0,1067,1068,1,0,0,0,1068,
        159,1,0,0,0,1069,1072,3,152,76,0,1070,1072,3,48,24,0,1071,1069,1,
        0,0,0,1071,1070,1,0,0,0,1072,161,1,0,0,0,1073,1075,3,44,22,0,1074,
        1073,1,0,0,0,1074,1075,1,0,0,0,1075,1076,1,0,0,0,1076,1077,5,107,
        0,0,1077,163,1,0,0,0,1078,1079,5,50,0,0,1079,1080,5,79,0,0,1080,
        1081,3,44,22,0,1081,1082,5,80,0,0,1082,1085,3,152,76,0,1083,1084,
        5,44,0,0,1084,1086,3,152,76,0,1085,1083,1,0,0,0,1085,1086,1,0,0,
        0,1086,1094,1,0,0,0,1087,1088,5,62,0,0,1088,1089,5,79,0,0,1089,1090,
        3,44,22,0,1090,1091,5,80,0,0,1091,1092,3,152,76,0,1092,1094,1,0,
        0,0,1093,1078,1,0,0,0,1093,1087,1,0,0,0,1094,165,1,0,0,0,1095,1096,
        5,68,0,0,1096,1097,5,79,0,0,1097,1098,3,44,22,0,1098,1099,5,80,0,
        0,1099,1100,3,152,76,0,1100,1116,1,0,0,0,1101,1102,5,42,0,0,1102,
        1103,3,152,76,0,1103,1104,5,68,0,0,1104,1105,5,79,0,0,1105,1106,
        3,44,22,0,1106,1107,5,80,0,0,1107,1108,5,107,0,0,1108,1116,1,0,0,
        0,1109,1110,5,48,0,0,1110,1111,5,79,0,0,1111,1112,3,168,84,0,1112,
        1113,5,80,0,0,1113,1114,3,152,76,0,1114,1116,1,0,0,0,1115,1095,1,
        0,0,0,1115,1101,1,0,0,0,1115,1109,1,0,0,0,1116,167,1,0,0,0,1117,
        1122,3,170,85,0,1118,1120,3,44,22,0,1119,1118,1,0,0,0,1119,1120,
        1,0,0,0,1120,1122,1,0,0,0,1121,1117,1,0,0,0,1121,1119,1,0,0,0,1122,
        1123,1,0,0,0,1123,1125,5,107,0,0,1124,1126,3,172,86,0,1125,1124,
        1,0,0,0,1125,1126,1,0,0,0,1126,1127,1,0,0,0,1127,1129,5,107,0,0,
        1128,1130,3,172,86,0,1129,1128,1,0,0,0,1129,1130,1,0,0,0,1130,169,
        1,0,0,0,1131,1133,3,52,26,0,1132,1134,3,60,30,0,1133,1132,1,0,0,
        0,1133,1134,1,0,0,0,1134,171,1,0,0,0,1135,1140,3,40,20,0,1136,1137,
        5,108,0,0,1137,1139,3,40,20,0,1138,1136,1,0,0,0,1139,1142,1,0,0,
        0,1140,1138,1,0,0,0,1140,1141,1,0,0,0,1141,173,1,0,0,0,1142,1140,
        1,0,0,0,1143,1144,5,49,0,0,1144,1154,5,126,0,0,1145,1154,5,40,0,
        0,1146,1154,5,36,0,0,1147,1149,5,56,0,0,1148,1150,3,44,22,0,1149,
        1148,1,0,0,0,1149,1150,1,0,0,0,1150,1154,1,0,0,0,1151,1152,5,49,
        0,0,1152,1154,3,12,6,0,1153,1143,1,0,0,0,1153,1145,1,0,0,0,1153,
        1146,1,0,0,0,1153,1147,1,0,0,0,1153,1151,1,0,0,0,1154,1155,1,0,0,
        0,1155,1156,5,107,0,0,1156,175,1,0,0,0,1157,1159,3,178,89,0,1158,
        1157,1,0,0,0,1158,1159,1,0,0,0,1159,1160,1,0,0,0,1160,1161,5,0,0,
        1,1161,177,1,0,0,0,1162,1164,3,180,90,0,1163,1162,1,0,0,0,1164,1165,
        1,0,0,0,1165,1163,1,0,0,0,1165,1166,1,0,0,0,1166,179,1,0,0,0,1167,
        1173,3,182,91,0,1168,1173,3,48,24,0,1169,1173,3,110,55,0,1170,1173,
        5,107,0,0,1171,1173,5,84,0,0,1172,1167,1,0,0,0,1172,1168,1,0,0,0,
        1172,1169,1,0,0,0,1172,1170,1,0,0,0,1172,1171,1,0,0,0,1173,181,1,
        0,0,0,1174,1177,3,52,26,0,1175,1177,3,50,25,0,1176,1174,1,0,0,0,
        1176,1175,1,0,0,0,1176,1177,1,0,0,0,1177,1178,1,0,0,0,1178,1180,
        3,98,49,0,1179,1181,3,184,92,0,1180,1179,1,0,0,0,1180,1181,1,0,0,
        0,1181,1182,1,0,0,0,1182,1183,3,156,78,0,1183,183,1,0,0,0,1184,1186,
        3,48,24,0,1185,1184,1,0,0,0,1186,1187,1,0,0,0,1187,1185,1,0,0,0,
        1187,1188,1,0,0,0,1188,185,1,0,0,0,141,191,199,219,233,238,245,253,
        257,265,272,274,282,288,302,307,316,323,331,339,347,355,363,371,
        379,387,395,404,412,421,438,443,448,455,461,468,475,482,489,495,
        531,537,541,551,556,563,568,578,585,590,596,598,606,611,615,621,
        625,630,638,642,649,655,676,682,687,693,713,718,721,728,743,755,
        758,760,771,781,792,795,797,807,811,815,821,824,828,832,837,842,
        849,857,859,866,871,875,881,884,893,898,901,907,923,929,932,937,
        940,947,966,972,975,977,986,990,993,998,1003,1012,1020,1029,1041,
        1046,1056,1060,1067,1071,1074,1085,1093,1115,1119,1121,1125,1129,
        1133,1140,1149,1153,1158,1165,1172,1176,1180,1187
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
    public assemblyWord(): AssemblyWordContext | null {
        return this.getRuleContext(0, AssemblyWordContext);
    }
    public LeftParen(): antlr.TerminalNode | null {
        return this.getToken(CParser.LeftParen, 0);
    }
    public assemblyText(): AssemblyTextContext | null {
        return this.getRuleContext(0, AssemblyTextContext);
    }
    public RightParen(): antlr.TerminalNode | null {
        return this.getToken(CParser.RightParen, 0);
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


export class AssemblyWordContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Asm(): antlr.TerminalNode {
        return this.getToken(CParser.Asm, 0)!;
    }
    public override get ruleIndex(): number {
        return CParser.RULE_assemblyWord;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterAssemblyWord) {
             listener.enterAssemblyWord(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitAssemblyWord) {
             listener.exitAssemblyWord(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitAssemblyWord) {
            return visitor.visitAssemblyWord(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AssemblyQualifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Volatile(): antlr.TerminalNode | null {
        return this.getToken(CParser.Volatile, 0);
    }
    public Inline(): antlr.TerminalNode | null {
        return this.getToken(CParser.Inline, 0);
    }
    public Goto(): antlr.TerminalNode | null {
        return this.getToken(CParser.Goto, 0);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_assemblyQualifier;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterAssemblyQualifier) {
             listener.enterAssemblyQualifier(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitAssemblyQualifier) {
             listener.exitAssemblyQualifier(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitAssemblyQualifier) {
            return visitor.visitAssemblyQualifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AssemblyStatementContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public assemblyWord(): AssemblyWordContext {
        return this.getRuleContext(0, AssemblyWordContext)!;
    }
    public LeftParen(): antlr.TerminalNode {
        return this.getToken(CParser.LeftParen, 0)!;
    }
    public assemblyText(): AssemblyTextContext {
        return this.getRuleContext(0, AssemblyTextContext)!;
    }
    public RightParen(): antlr.TerminalNode {
        return this.getToken(CParser.RightParen, 0)!;
    }
    public Semi(): antlr.TerminalNode {
        return this.getToken(CParser.Semi, 0)!;
    }
    public assemblyQualifier(): AssemblyQualifierContext[];
    public assemblyQualifier(i: number): AssemblyQualifierContext | null;
    public assemblyQualifier(i?: number): AssemblyQualifierContext[] | AssemblyQualifierContext | null {
        if (i === undefined) {
            return this.getRuleContexts(AssemblyQualifierContext);
        }

        return this.getRuleContext(i, AssemblyQualifierContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_assemblyStatement;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterAssemblyStatement) {
             listener.enterAssemblyStatement(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitAssemblyStatement) {
             listener.exitAssemblyStatement(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitAssemblyStatement) {
            return visitor.visitAssemblyStatement(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AssemblyTextContext extends antlr.ParserRuleContext {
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
    public RightParen(): antlr.TerminalNode[];
    public RightParen(i: number): antlr.TerminalNode | null;
    public RightParen(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CParser.RightParen);
    	} else {
    		return this.getToken(CParser.RightParen, i);
    	}
    }
    public assemblyText(): AssemblyTextContext[];
    public assemblyText(i: number): AssemblyTextContext | null;
    public assemblyText(i?: number): AssemblyTextContext[] | AssemblyTextContext | null {
        if (i === undefined) {
            return this.getRuleContexts(AssemblyTextContext);
        }

        return this.getRuleContext(i, AssemblyTextContext);
    }
    public override get ruleIndex(): number {
        return CParser.RULE_assemblyText;
    }
    public override enterRule(listener: CListener): void {
        if(listener.enterAssemblyText) {
             listener.enterAssemblyText(this);
        }
    }
    public override exitRule(listener: CListener): void {
        if(listener.exitAssemblyText) {
             listener.exitAssemblyText(this);
        }
    }
    public override accept<Result>(visitor: CVisitor<Result>): Result | null {
        if (visitor.visitAssemblyText) {
            return visitor.visitAssemblyText(this);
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
    public assemblyStatement(): AssemblyStatementContext | null {
        return this.getRuleContext(0, AssemblyStatementContext);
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
    public assemblyStatement(): AssemblyStatementContext | null {
        return this.getRuleContext(0, AssemblyStatementContext);
    }
    public Semi(): antlr.TerminalNode | null {
        return this.getToken(CParser.Semi, 0);
    }
    public RightBrace(): antlr.TerminalNode | null {
        return this.getToken(CParser.RightBrace, 0);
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
