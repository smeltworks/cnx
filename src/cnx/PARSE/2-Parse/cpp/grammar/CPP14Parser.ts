// Generated from grammar/CPP14Parser.g4 by ANTLR 4.13.1

import * as antlr from "antlr4ng";
import { Token } from "antlr4ng";

import { CPP14ParserListener } from "./CPP14ParserListener.js";
import { CPP14ParserVisitor } from "./CPP14ParserVisitor.js";

// for running tests with parameters, TODO: discuss strategy for typed parameters in CI
// eslint-disable-next-line no-unused-vars
type int = number;


export class CPP14Parser extends antlr.Parser {
    public static readonly IntegerLiteral = 1;
    public static readonly CharacterLiteral = 2;
    public static readonly FloatingLiteral = 3;
    public static readonly StringLiteral = 4;
    public static readonly BooleanLiteral = 5;
    public static readonly PointerLiteral = 6;
    public static readonly UserDefinedLiteral = 7;
    public static readonly MultiLineMacro = 8;
    public static readonly Directive = 9;
    public static readonly Alignas = 10;
    public static readonly Alignof = 11;
    public static readonly Asm = 12;
    public static readonly Auto = 13;
    public static readonly Bool = 14;
    public static readonly Break = 15;
    public static readonly Case = 16;
    public static readonly Catch = 17;
    public static readonly Char = 18;
    public static readonly Char16 = 19;
    public static readonly Char32 = 20;
    public static readonly Class = 21;
    public static readonly Const = 22;
    public static readonly Constexpr = 23;
    public static readonly Const_cast = 24;
    public static readonly Continue = 25;
    public static readonly Decltype = 26;
    public static readonly Typeof = 27;
    public static readonly Default = 28;
    public static readonly Delete = 29;
    public static readonly Do = 30;
    public static readonly Double = 31;
    public static readonly Dynamic_cast = 32;
    public static readonly Else = 33;
    public static readonly Enum = 34;
    public static readonly Explicit = 35;
    public static readonly Export = 36;
    public static readonly Extern = 37;
    public static readonly False_ = 38;
    public static readonly Final = 39;
    public static readonly Float = 40;
    public static readonly For = 41;
    public static readonly Friend = 42;
    public static readonly Goto = 43;
    public static readonly If = 44;
    public static readonly Inline = 45;
    public static readonly Int = 46;
    public static readonly Long = 47;
    public static readonly Mutable = 48;
    public static readonly Namespace = 49;
    public static readonly New = 50;
    public static readonly Noexcept = 51;
    public static readonly Nullptr = 52;
    public static readonly Operator = 53;
    public static readonly Override = 54;
    public static readonly Private = 55;
    public static readonly Protected = 56;
    public static readonly Public = 57;
    public static readonly Register = 58;
    public static readonly Reinterpret_cast = 59;
    public static readonly Return = 60;
    public static readonly Short = 61;
    public static readonly Signed = 62;
    public static readonly Sizeof = 63;
    public static readonly Static = 64;
    public static readonly Static_assert = 65;
    public static readonly Static_cast = 66;
    public static readonly Struct = 67;
    public static readonly Switch = 68;
    public static readonly Template = 69;
    public static readonly This = 70;
    public static readonly Thread_local = 71;
    public static readonly Throw = 72;
    public static readonly True_ = 73;
    public static readonly Try = 74;
    public static readonly Typedef = 75;
    public static readonly Typeid_ = 76;
    public static readonly Typename_ = 77;
    public static readonly Union = 78;
    public static readonly Unsigned = 79;
    public static readonly Using = 80;
    public static readonly Virtual = 81;
    public static readonly Void = 82;
    public static readonly Volatile = 83;
    public static readonly Wchar = 84;
    public static readonly While = 85;
    public static readonly LeftParen = 86;
    public static readonly RightParen = 87;
    public static readonly LeftBracket = 88;
    public static readonly RightBracket = 89;
    public static readonly LeftBrace = 90;
    public static readonly RightBrace = 91;
    public static readonly Plus = 92;
    public static readonly Minus = 93;
    public static readonly Star = 94;
    public static readonly Div = 95;
    public static readonly Mod = 96;
    public static readonly Caret = 97;
    public static readonly And = 98;
    public static readonly Or = 99;
    public static readonly Tilde = 100;
    public static readonly Not = 101;
    public static readonly Assign = 102;
    public static readonly Less = 103;
    public static readonly Greater = 104;
    public static readonly PlusAssign = 105;
    public static readonly MinusAssign = 106;
    public static readonly StarAssign = 107;
    public static readonly DivAssign = 108;
    public static readonly ModAssign = 109;
    public static readonly XorAssign = 110;
    public static readonly AndAssign = 111;
    public static readonly OrAssign = 112;
    public static readonly LeftShiftAssign = 113;
    public static readonly RightShiftAssign = 114;
    public static readonly Equal = 115;
    public static readonly NotEqual = 116;
    public static readonly LessEqual = 117;
    public static readonly GreaterEqual = 118;
    public static readonly AndAnd = 119;
    public static readonly OrOr = 120;
    public static readonly PlusPlus = 121;
    public static readonly MinusMinus = 122;
    public static readonly Comma = 123;
    public static readonly ArrowStar = 124;
    public static readonly Arrow = 125;
    public static readonly Question = 126;
    public static readonly Colon = 127;
    public static readonly Doublecolon = 128;
    public static readonly Semi = 129;
    public static readonly Dot = 130;
    public static readonly DotStar = 131;
    public static readonly Ellipsis = 132;
    public static readonly Identifier = 133;
    public static readonly DecimalLiteral = 134;
    public static readonly OctalLiteral = 135;
    public static readonly HexadecimalLiteral = 136;
    public static readonly BinaryLiteral = 137;
    public static readonly Integersuffix = 138;
    public static readonly UserDefinedIntegerLiteral = 139;
    public static readonly UserDefinedFloatingLiteral = 140;
    public static readonly UserDefinedStringLiteral = 141;
    public static readonly UserDefinedCharacterLiteral = 142;
    public static readonly Whitespace = 143;
    public static readonly Newline = 144;
    public static readonly BlockComment = 145;
    public static readonly LineComment = 146;
    public static readonly RULE_translationUnit = 0;
    public static readonly RULE_primaryExpression = 1;
    public static readonly RULE_idExpression = 2;
    public static readonly RULE_unqualifiedId = 3;
    public static readonly RULE_qualifiedId = 4;
    public static readonly RULE_nestedNameSpecifier = 5;
    public static readonly RULE_lambdaExpression = 6;
    public static readonly RULE_lambdaIntroducer = 7;
    public static readonly RULE_lambdaCapture = 8;
    public static readonly RULE_captureDefault = 9;
    public static readonly RULE_captureList = 10;
    public static readonly RULE_capture = 11;
    public static readonly RULE_simpleCapture = 12;
    public static readonly RULE_initcapture = 13;
    public static readonly RULE_lambdaDeclarator = 14;
    public static readonly RULE_postfixExpression = 15;
    public static readonly RULE_typeIdOfTheTypeId = 16;
    public static readonly RULE_expressionList = 17;
    public static readonly RULE_pseudoDestructorName = 18;
    public static readonly RULE_unaryExpression = 19;
    public static readonly RULE_unaryOperator = 20;
    public static readonly RULE_newExpression_ = 21;
    public static readonly RULE_newPlacement = 22;
    public static readonly RULE_newTypeId = 23;
    public static readonly RULE_newDeclarator_ = 24;
    public static readonly RULE_noPointerNewDeclarator = 25;
    public static readonly RULE_newInitializer_ = 26;
    public static readonly RULE_deleteExpression = 27;
    public static readonly RULE_noExceptExpression = 28;
    public static readonly RULE_castExpression = 29;
    public static readonly RULE_pointerMemberExpression = 30;
    public static readonly RULE_multiplicativeExpression = 31;
    public static readonly RULE_additiveExpression = 32;
    public static readonly RULE_shiftExpression = 33;
    public static readonly RULE_shiftOperator = 34;
    public static readonly RULE_relationalExpression = 35;
    public static readonly RULE_equalityExpression = 36;
    public static readonly RULE_andExpression = 37;
    public static readonly RULE_exclusiveOrExpression = 38;
    public static readonly RULE_inclusiveOrExpression = 39;
    public static readonly RULE_logicalAndExpression = 40;
    public static readonly RULE_logicalOrExpression = 41;
    public static readonly RULE_conditionalExpression = 42;
    public static readonly RULE_assignmentExpression = 43;
    public static readonly RULE_assignmentOperator = 44;
    public static readonly RULE_expression = 45;
    public static readonly RULE_constantExpression = 46;
    public static readonly RULE_statement = 47;
    public static readonly RULE_labeledStatement = 48;
    public static readonly RULE_expressionStatement = 49;
    public static readonly RULE_compoundStatement = 50;
    public static readonly RULE_statementSeq = 51;
    public static readonly RULE_selectionStatement = 52;
    public static readonly RULE_condition = 53;
    public static readonly RULE_iterationStatement = 54;
    public static readonly RULE_forInitStatement = 55;
    public static readonly RULE_forRangeDeclaration = 56;
    public static readonly RULE_forRangeInitializer = 57;
    public static readonly RULE_jumpStatement = 58;
    public static readonly RULE_declarationStatement = 59;
    public static readonly RULE_declarationseq = 60;
    public static readonly RULE_declaration = 61;
    public static readonly RULE_blockDeclaration = 62;
    public static readonly RULE_aliasDeclaration = 63;
    public static readonly RULE_simpleDeclaration = 64;
    public static readonly RULE_staticAssertDeclaration = 65;
    public static readonly RULE_emptyDeclaration_ = 66;
    public static readonly RULE_attributeDeclaration = 67;
    public static readonly RULE_declSpecifier = 68;
    public static readonly RULE_declSpecifierSeq = 69;
    public static readonly RULE_storageClassSpecifier = 70;
    public static readonly RULE_functionSpecifier = 71;
    public static readonly RULE_typedefName = 72;
    public static readonly RULE_typeSpecifier = 73;
    public static readonly RULE_trailingTypeSpecifier = 74;
    public static readonly RULE_typeSpecifierSeq = 75;
    public static readonly RULE_trailingTypeSpecifierSeq = 76;
    public static readonly RULE_simpleTypeLengthModifier = 77;
    public static readonly RULE_simpleTypeSignednessModifier = 78;
    public static readonly RULE_simpleTypeSpecifier = 79;
    public static readonly RULE_theTypeName = 80;
    public static readonly RULE_decltypeSpecifier = 81;
    public static readonly RULE_typeofSpecifier = 82;
    public static readonly RULE_elaboratedTypeSpecifier = 83;
    public static readonly RULE_enumName = 84;
    public static readonly RULE_enumSpecifier = 85;
    public static readonly RULE_enumHead = 86;
    public static readonly RULE_opaqueEnumDeclaration = 87;
    public static readonly RULE_enumkey = 88;
    public static readonly RULE_enumbase = 89;
    public static readonly RULE_enumeratorList = 90;
    public static readonly RULE_enumeratorDefinition = 91;
    public static readonly RULE_enumerator = 92;
    public static readonly RULE_namespaceName = 93;
    public static readonly RULE_originalNamespaceName = 94;
    public static readonly RULE_namespaceDefinition = 95;
    public static readonly RULE_namespaceAlias = 96;
    public static readonly RULE_namespaceAliasDefinition = 97;
    public static readonly RULE_qualifiednamespacespecifier = 98;
    public static readonly RULE_usingDeclaration = 99;
    public static readonly RULE_usingDirective = 100;
    public static readonly RULE_asmDefinition = 101;
    public static readonly RULE_linkageSpecification = 102;
    public static readonly RULE_attributeSpecifierSeq = 103;
    public static readonly RULE_attributeSpecifier = 104;
    public static readonly RULE_alignmentspecifier = 105;
    public static readonly RULE_attributeList = 106;
    public static readonly RULE_attribute = 107;
    public static readonly RULE_attributeNamespace = 108;
    public static readonly RULE_attributeArgumentClause = 109;
    public static readonly RULE_balancedTokenSeq = 110;
    public static readonly RULE_balancedtoken = 111;
    public static readonly RULE_initDeclaratorList = 112;
    public static readonly RULE_initDeclarator = 113;
    public static readonly RULE_declarator = 114;
    public static readonly RULE_pointerDeclarator = 115;
    public static readonly RULE_noPointerDeclarator = 116;
    public static readonly RULE_parametersAndQualifiers = 117;
    public static readonly RULE_trailingReturnType = 118;
    public static readonly RULE_pointerOperator = 119;
    public static readonly RULE_cvqualifierseq = 120;
    public static readonly RULE_cvQualifier = 121;
    public static readonly RULE_refqualifier = 122;
    public static readonly RULE_declaratorid = 123;
    public static readonly RULE_theTypeId = 124;
    public static readonly RULE_abstractDeclarator = 125;
    public static readonly RULE_pointerAbstractDeclarator = 126;
    public static readonly RULE_noPointerAbstractDeclarator = 127;
    public static readonly RULE_abstractPackDeclarator = 128;
    public static readonly RULE_noPointerAbstractPackDeclarator = 129;
    public static readonly RULE_parameterDeclarationClause = 130;
    public static readonly RULE_parameterDeclarationList = 131;
    public static readonly RULE_parameterDeclaration = 132;
    public static readonly RULE_parameterDeclSpecifierSeq = 133;
    public static readonly RULE_parameterLeadingSpecifier = 134;
    public static readonly RULE_functionDefinition = 135;
    public static readonly RULE_functionBody = 136;
    public static readonly RULE_initializer = 137;
    public static readonly RULE_braceOrEqualInitializer = 138;
    public static readonly RULE_initializerClause = 139;
    public static readonly RULE_initializerList = 140;
    public static readonly RULE_bracedInitList = 141;
    public static readonly RULE_className = 142;
    public static readonly RULE_classSpecifier = 143;
    public static readonly RULE_classHead = 144;
    public static readonly RULE_classHeadName = 145;
    public static readonly RULE_classVirtSpecifier = 146;
    public static readonly RULE_classKey = 147;
    public static readonly RULE_memberSpecification = 148;
    public static readonly RULE_memberdeclaration = 149;
    public static readonly RULE_memberDeclaratorList = 150;
    public static readonly RULE_memberDeclarator = 151;
    public static readonly RULE_virtualSpecifierSeq = 152;
    public static readonly RULE_virtualSpecifier = 153;
    public static readonly RULE_pureSpecifier = 154;
    public static readonly RULE_baseClause = 155;
    public static readonly RULE_baseSpecifierList = 156;
    public static readonly RULE_baseSpecifier = 157;
    public static readonly RULE_classOrDeclType = 158;
    public static readonly RULE_baseTypeSpecifier = 159;
    public static readonly RULE_accessSpecifier = 160;
    public static readonly RULE_conversionFunctionId = 161;
    public static readonly RULE_conversionTypeId = 162;
    public static readonly RULE_conversionDeclarator = 163;
    public static readonly RULE_constructorInitializer = 164;
    public static readonly RULE_memInitializerList = 165;
    public static readonly RULE_memInitializer = 166;
    public static readonly RULE_meminitializerid = 167;
    public static readonly RULE_operatorFunctionId = 168;
    public static readonly RULE_literalOperatorId = 169;
    public static readonly RULE_templateDeclaration = 170;
    public static readonly RULE_templateparameterList = 171;
    public static readonly RULE_templateParameter = 172;
    public static readonly RULE_typeParameter = 173;
    public static readonly RULE_simpleTemplateId = 174;
    public static readonly RULE_templateId = 175;
    public static readonly RULE_templateName = 176;
    public static readonly RULE_templateArgumentList = 177;
    public static readonly RULE_templateArgument = 178;
    public static readonly RULE_typeNameSpecifier = 179;
    public static readonly RULE_explicitInstantiation = 180;
    public static readonly RULE_explicitSpecialization = 181;
    public static readonly RULE_tryBlock = 182;
    public static readonly RULE_functionTryBlock = 183;
    public static readonly RULE_handlerSeq = 184;
    public static readonly RULE_handler = 185;
    public static readonly RULE_exceptionDeclaration = 186;
    public static readonly RULE_throwExpression = 187;
    public static readonly RULE_exceptionSpecification = 188;
    public static readonly RULE_dynamicExceptionSpecification = 189;
    public static readonly RULE_typeIdList = 190;
    public static readonly RULE_noeExceptSpecification = 191;
    public static readonly RULE_theOperator = 192;
    public static readonly RULE_literal = 193;

    public static readonly literalNames = [
        null, null, null, null, null, null, null, null, null, null, "'alignas'", 
        "'alignof'", "'asm'", "'auto'", "'bool'", "'break'", "'case'", "'catch'", 
        "'char'", "'char16_t'", "'char32_t'", "'class'", "'const'", "'constexpr'", 
        "'const_cast'", "'continue'", "'decltype'", null, "'default'", "'delete'", 
        "'do'", "'double'", "'dynamic_cast'", "'else'", "'enum'", "'explicit'", 
        "'export'", "'extern'", "'false'", "'final'", "'float'", "'for'", 
        "'friend'", "'goto'", "'if'", "'inline'", "'int'", "'long'", "'mutable'", 
        "'namespace'", "'new'", "'noexcept'", "'nullptr'", "'operator'", 
        "'override'", "'private'", "'protected'", "'public'", "'register'", 
        "'reinterpret_cast'", "'return'", "'short'", "'signed'", "'sizeof'", 
        "'static'", "'static_assert'", "'static_cast'", "'struct'", "'switch'", 
        "'template'", "'this'", "'thread_local'", "'throw'", "'true'", "'try'", 
        "'typedef'", "'typeid'", "'typename'", "'union'", "'unsigned'", 
        "'using'", "'virtual'", "'void'", "'volatile'", "'wchar_t'", "'while'", 
        "'('", "')'", "'['", "']'", "'{'", "'}'", "'+'", "'-'", "'*'", "'/'", 
        "'%'", "'^'", "'&'", "'|'", "'~'", null, "'='", "'<'", "'>'", "'+='", 
        "'-='", "'*='", "'/='", "'%='", "'^='", "'&='", "'|='", "'<<='", 
        "'>>='", "'=='", "'!='", "'<='", "'>='", null, null, "'++'", "'--'", 
        "','", "'->*'", "'->'", "'?'", "':'", "'::'", "';'", "'.'", "'.*'", 
        "'...'"
    ];

    public static readonly symbolicNames = [
        null, "IntegerLiteral", "CharacterLiteral", "FloatingLiteral", "StringLiteral", 
        "BooleanLiteral", "PointerLiteral", "UserDefinedLiteral", "MultiLineMacro", 
        "Directive", "Alignas", "Alignof", "Asm", "Auto", "Bool", "Break", 
        "Case", "Catch", "Char", "Char16", "Char32", "Class", "Const", "Constexpr", 
        "Const_cast", "Continue", "Decltype", "Typeof", "Default", "Delete", 
        "Do", "Double", "Dynamic_cast", "Else", "Enum", "Explicit", "Export", 
        "Extern", "False_", "Final", "Float", "For", "Friend", "Goto", "If", 
        "Inline", "Int", "Long", "Mutable", "Namespace", "New", "Noexcept", 
        "Nullptr", "Operator", "Override", "Private", "Protected", "Public", 
        "Register", "Reinterpret_cast", "Return", "Short", "Signed", "Sizeof", 
        "Static", "Static_assert", "Static_cast", "Struct", "Switch", "Template", 
        "This", "Thread_local", "Throw", "True_", "Try", "Typedef", "Typeid_", 
        "Typename_", "Union", "Unsigned", "Using", "Virtual", "Void", "Volatile", 
        "Wchar", "While", "LeftParen", "RightParen", "LeftBracket", "RightBracket", 
        "LeftBrace", "RightBrace", "Plus", "Minus", "Star", "Div", "Mod", 
        "Caret", "And", "Or", "Tilde", "Not", "Assign", "Less", "Greater", 
        "PlusAssign", "MinusAssign", "StarAssign", "DivAssign", "ModAssign", 
        "XorAssign", "AndAssign", "OrAssign", "LeftShiftAssign", "RightShiftAssign", 
        "Equal", "NotEqual", "LessEqual", "GreaterEqual", "AndAnd", "OrOr", 
        "PlusPlus", "MinusMinus", "Comma", "ArrowStar", "Arrow", "Question", 
        "Colon", "Doublecolon", "Semi", "Dot", "DotStar", "Ellipsis", "Identifier", 
        "DecimalLiteral", "OctalLiteral", "HexadecimalLiteral", "BinaryLiteral", 
        "Integersuffix", "UserDefinedIntegerLiteral", "UserDefinedFloatingLiteral", 
        "UserDefinedStringLiteral", "UserDefinedCharacterLiteral", "Whitespace", 
        "Newline", "BlockComment", "LineComment"
    ];
    public static readonly ruleNames = [
        "translationUnit", "primaryExpression", "idExpression", "unqualifiedId", 
        "qualifiedId", "nestedNameSpecifier", "lambdaExpression", "lambdaIntroducer", 
        "lambdaCapture", "captureDefault", "captureList", "capture", "simpleCapture", 
        "initcapture", "lambdaDeclarator", "postfixExpression", "typeIdOfTheTypeId", 
        "expressionList", "pseudoDestructorName", "unaryExpression", "unaryOperator", 
        "newExpression_", "newPlacement", "newTypeId", "newDeclarator_", 
        "noPointerNewDeclarator", "newInitializer_", "deleteExpression", 
        "noExceptExpression", "castExpression", "pointerMemberExpression", 
        "multiplicativeExpression", "additiveExpression", "shiftExpression", 
        "shiftOperator", "relationalExpression", "equalityExpression", "andExpression", 
        "exclusiveOrExpression", "inclusiveOrExpression", "logicalAndExpression", 
        "logicalOrExpression", "conditionalExpression", "assignmentExpression", 
        "assignmentOperator", "expression", "constantExpression", "statement", 
        "labeledStatement", "expressionStatement", "compoundStatement", 
        "statementSeq", "selectionStatement", "condition", "iterationStatement", 
        "forInitStatement", "forRangeDeclaration", "forRangeInitializer", 
        "jumpStatement", "declarationStatement", "declarationseq", "declaration", 
        "blockDeclaration", "aliasDeclaration", "simpleDeclaration", "staticAssertDeclaration", 
        "emptyDeclaration_", "attributeDeclaration", "declSpecifier", "declSpecifierSeq", 
        "storageClassSpecifier", "functionSpecifier", "typedefName", "typeSpecifier", 
        "trailingTypeSpecifier", "typeSpecifierSeq", "trailingTypeSpecifierSeq", 
        "simpleTypeLengthModifier", "simpleTypeSignednessModifier", "simpleTypeSpecifier", 
        "theTypeName", "decltypeSpecifier", "typeofSpecifier", "elaboratedTypeSpecifier", 
        "enumName", "enumSpecifier", "enumHead", "opaqueEnumDeclaration", 
        "enumkey", "enumbase", "enumeratorList", "enumeratorDefinition", 
        "enumerator", "namespaceName", "originalNamespaceName", "namespaceDefinition", 
        "namespaceAlias", "namespaceAliasDefinition", "qualifiednamespacespecifier", 
        "usingDeclaration", "usingDirective", "asmDefinition", "linkageSpecification", 
        "attributeSpecifierSeq", "attributeSpecifier", "alignmentspecifier", 
        "attributeList", "attribute", "attributeNamespace", "attributeArgumentClause", 
        "balancedTokenSeq", "balancedtoken", "initDeclaratorList", "initDeclarator", 
        "declarator", "pointerDeclarator", "noPointerDeclarator", "parametersAndQualifiers", 
        "trailingReturnType", "pointerOperator", "cvqualifierseq", "cvQualifier", 
        "refqualifier", "declaratorid", "theTypeId", "abstractDeclarator", 
        "pointerAbstractDeclarator", "noPointerAbstractDeclarator", "abstractPackDeclarator", 
        "noPointerAbstractPackDeclarator", "parameterDeclarationClause", 
        "parameterDeclarationList", "parameterDeclaration", "parameterDeclSpecifierSeq", 
        "parameterLeadingSpecifier", "functionDefinition", "functionBody", 
        "initializer", "braceOrEqualInitializer", "initializerClause", "initializerList", 
        "bracedInitList", "className", "classSpecifier", "classHead", "classHeadName", 
        "classVirtSpecifier", "classKey", "memberSpecification", "memberdeclaration", 
        "memberDeclaratorList", "memberDeclarator", "virtualSpecifierSeq", 
        "virtualSpecifier", "pureSpecifier", "baseClause", "baseSpecifierList", 
        "baseSpecifier", "classOrDeclType", "baseTypeSpecifier", "accessSpecifier", 
        "conversionFunctionId", "conversionTypeId", "conversionDeclarator", 
        "constructorInitializer", "memInitializerList", "memInitializer", 
        "meminitializerid", "operatorFunctionId", "literalOperatorId", "templateDeclaration", 
        "templateparameterList", "templateParameter", "typeParameter", "simpleTemplateId", 
        "templateId", "templateName", "templateArgumentList", "templateArgument", 
        "typeNameSpecifier", "explicitInstantiation", "explicitSpecialization", 
        "tryBlock", "functionTryBlock", "handlerSeq", "handler", "exceptionDeclaration", 
        "throwExpression", "exceptionSpecification", "dynamicExceptionSpecification", 
        "typeIdList", "noeExceptSpecification", "theOperator", "literal",
    ];

    public get grammarFileName(): string { return "CPP14Parser.g4"; }
    public get literalNames(): (string | null)[] { return CPP14Parser.literalNames; }
    public get symbolicNames(): (string | null)[] { return CPP14Parser.symbolicNames; }
    public get ruleNames(): string[] { return CPP14Parser.ruleNames; }
    public get serializedATN(): number[] { return CPP14Parser._serializedATN; }

    protected createFailedPredicateException(predicate?: string, message?: string): antlr.FailedPredicateException {
        return new antlr.FailedPredicateException(this, predicate, message);
    }

    public constructor(input: antlr.TokenStream) {
        super(input);
        this.interpreter = new antlr.ParserATNSimulator(this, CPP14Parser._ATN, CPP14Parser.decisionsToDFA, new antlr.PredictionContextCache());
    }
    public translationUnit(): TranslationUnitContext {
        let localContext = new TranslationUnitContext(this.context, this.state);
        this.enterRule(localContext, 0, CPP14Parser.RULE_translationUnit);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 389;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 10)) & ~0x1F) === 0 && ((1 << (_la - 10)) & 1260601117) !== 0) || ((((_la - 42)) & ~0x1F) === 0 && ((1 << (_la - 42)) & 718866681) !== 0) || ((((_la - 75)) & ~0x1F) === 0 && ((1 << (_la - 75)) & 42478589) !== 0) || ((((_la - 119)) & ~0x1F) === 0 && ((1 << (_la - 119)) & 26113) !== 0)) {
                {
                this.state = 388;
                this.declarationseq();
                }
            }

            this.state = 391;
            this.match(CPP14Parser.EOF);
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
    public primaryExpression(): PrimaryExpressionContext {
        let localContext = new PrimaryExpressionContext(this.context, this.state);
        this.enterRule(localContext, 2, CPP14Parser.RULE_primaryExpression);
        try {
            let alternative: number;
            this.state = 405;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.IntegerLiteral:
            case CPP14Parser.CharacterLiteral:
            case CPP14Parser.FloatingLiteral:
            case CPP14Parser.StringLiteral:
            case CPP14Parser.BooleanLiteral:
            case CPP14Parser.PointerLiteral:
            case CPP14Parser.UserDefinedLiteral:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 394;
                this.errorHandler.sync(this);
                alternative = 1;
                do {
                    switch (alternative) {
                    case 1:
                        {
                        {
                        this.state = 393;
                        this.literal();
                        }
                        }
                        break;
                    default:
                        throw new antlr.NoViableAltException(this);
                    }
                    this.state = 396;
                    this.errorHandler.sync(this);
                    alternative = this.interpreter.adaptivePredict(this.tokenStream, 1, this.context);
                } while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER);
                }
                break;
            case CPP14Parser.This:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 398;
                this.match(CPP14Parser.This);
                }
                break;
            case CPP14Parser.LeftParen:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 399;
                this.match(CPP14Parser.LeftParen);
                this.state = 400;
                this.expression();
                this.state = 401;
                this.match(CPP14Parser.RightParen);
                }
                break;
            case CPP14Parser.Decltype:
            case CPP14Parser.Operator:
            case CPP14Parser.Tilde:
            case CPP14Parser.Doublecolon:
            case CPP14Parser.Identifier:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 403;
                this.idExpression();
                }
                break;
            case CPP14Parser.LeftBracket:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 404;
                this.lambdaExpression();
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
    public idExpression(): IdExpressionContext {
        let localContext = new IdExpressionContext(this.context, this.state);
        this.enterRule(localContext, 4, CPP14Parser.RULE_idExpression);
        try {
            this.state = 409;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 3, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 407;
                this.unqualifiedId();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 408;
                this.qualifiedId();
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
    public unqualifiedId(): UnqualifiedIdContext {
        let localContext = new UnqualifiedIdContext(this.context, this.state);
        this.enterRule(localContext, 6, CPP14Parser.RULE_unqualifiedId);
        try {
            this.state = 421;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 5, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 411;
                this.match(CPP14Parser.Identifier);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 412;
                this.operatorFunctionId();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 413;
                this.conversionFunctionId();
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 414;
                this.literalOperatorId();
                }
                break;
            case 5:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 415;
                this.match(CPP14Parser.Tilde);
                this.state = 418;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case CPP14Parser.Identifier:
                    {
                    this.state = 416;
                    this.className();
                    }
                    break;
                case CPP14Parser.Decltype:
                    {
                    this.state = 417;
                    this.decltypeSpecifier();
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                }
                break;
            case 6:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 420;
                this.templateId();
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
    public qualifiedId(): QualifiedIdContext {
        let localContext = new QualifiedIdContext(this.context, this.state);
        this.enterRule(localContext, 8, CPP14Parser.RULE_qualifiedId);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 423;
            this.nestedNameSpecifier(0);
            this.state = 425;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 69) {
                {
                this.state = 424;
                this.match(CPP14Parser.Template);
                }
            }

            this.state = 427;
            this.unqualifiedId();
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

    public nestedNameSpecifier(): NestedNameSpecifierContext;
    public nestedNameSpecifier(_p: number): NestedNameSpecifierContext;
    public nestedNameSpecifier(_p?: number): NestedNameSpecifierContext {
        if (_p === undefined) {
            _p = 0;
        }

        let parentContext = this.context;
        let parentState = this.state;
        let localContext = new NestedNameSpecifierContext(this.context, parentState);
        let previousContext = localContext;
        let _startState = 10;
        this.enterRecursionRule(localContext, 10, CPP14Parser.RULE_nestedNameSpecifier, _p);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            {
            this.state = 433;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 7, this.context) ) {
            case 1:
                {
                this.state = 430;
                this.theTypeName();
                }
                break;
            case 2:
                {
                this.state = 431;
                this.namespaceName();
                }
                break;
            case 3:
                {
                this.state = 432;
                this.decltypeSpecifier();
                }
                break;
            }
            this.state = 435;
            this.match(CPP14Parser.Doublecolon);
            }
            this.context!.stop = this.tokenStream.LT(-1);
            this.state = 448;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 10, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    if (this.parseListeners != null) {
                        this.triggerExitRuleEvent();
                    }
                    previousContext = localContext;
                    {
                    {
                    localContext = new NestedNameSpecifierContext(parentContext, parentState);
                    this.pushNewRecursionContext(localContext, _startState, CPP14Parser.RULE_nestedNameSpecifier);
                    this.state = 437;
                    if (!(this.precpred(this.context, 1))) {
                        throw this.createFailedPredicateException("this.precpred(this.context, 1)");
                    }
                    this.state = 443;
                    this.errorHandler.sync(this);
                    switch (this.interpreter.adaptivePredict(this.tokenStream, 9, this.context) ) {
                    case 1:
                        {
                        this.state = 438;
                        this.match(CPP14Parser.Identifier);
                        }
                        break;
                    case 2:
                        {
                        this.state = 440;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        if (_la === 69) {
                            {
                            this.state = 439;
                            this.match(CPP14Parser.Template);
                            }
                        }

                        this.state = 442;
                        this.simpleTemplateId();
                        }
                        break;
                    }
                    this.state = 445;
                    this.match(CPP14Parser.Doublecolon);
                    }
                    }
                }
                this.state = 450;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 10, this.context);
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
    public lambdaExpression(): LambdaExpressionContext {
        let localContext = new LambdaExpressionContext(this.context, this.state);
        this.enterRule(localContext, 12, CPP14Parser.RULE_lambdaExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 451;
            this.lambdaIntroducer();
            this.state = 453;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 86) {
                {
                this.state = 452;
                this.lambdaDeclarator();
                }
            }

            this.state = 455;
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
    public lambdaIntroducer(): LambdaIntroducerContext {
        let localContext = new LambdaIntroducerContext(this.context, this.state);
        this.enterRule(localContext, 14, CPP14Parser.RULE_lambdaIntroducer);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 457;
            this.match(CPP14Parser.LeftBracket);
            this.state = 459;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 70 || _la === 98 || _la === 102 || _la === 133) {
                {
                this.state = 458;
                this.lambdaCapture();
                }
            }

            this.state = 461;
            this.match(CPP14Parser.RightBracket);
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
    public lambdaCapture(): LambdaCaptureContext {
        let localContext = new LambdaCaptureContext(this.context, this.state);
        this.enterRule(localContext, 16, CPP14Parser.RULE_lambdaCapture);
        let _la: number;
        try {
            this.state = 469;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 14, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 463;
                this.captureList();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 464;
                this.captureDefault();
                this.state = 467;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 123) {
                    {
                    this.state = 465;
                    this.match(CPP14Parser.Comma);
                    this.state = 466;
                    this.captureList();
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
    public captureDefault(): CaptureDefaultContext {
        let localContext = new CaptureDefaultContext(this.context, this.state);
        this.enterRule(localContext, 18, CPP14Parser.RULE_captureDefault);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 471;
            _la = this.tokenStream.LA(1);
            if(!(_la === 98 || _la === 102)) {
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
    public captureList(): CaptureListContext {
        let localContext = new CaptureListContext(this.context, this.state);
        this.enterRule(localContext, 20, CPP14Parser.RULE_captureList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 473;
            this.capture();
            this.state = 478;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 123) {
                {
                {
                this.state = 474;
                this.match(CPP14Parser.Comma);
                this.state = 475;
                this.capture();
                }
                }
                this.state = 480;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 482;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 132) {
                {
                this.state = 481;
                this.match(CPP14Parser.Ellipsis);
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
    public capture(): CaptureContext {
        let localContext = new CaptureContext(this.context, this.state);
        this.enterRule(localContext, 22, CPP14Parser.RULE_capture);
        try {
            this.state = 486;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 17, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 484;
                this.simpleCapture();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 485;
                this.initcapture();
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
    public simpleCapture(): SimpleCaptureContext {
        let localContext = new SimpleCaptureContext(this.context, this.state);
        this.enterRule(localContext, 24, CPP14Parser.RULE_simpleCapture);
        let _la: number;
        try {
            this.state = 493;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.And:
            case CPP14Parser.Identifier:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 489;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 98) {
                    {
                    this.state = 488;
                    this.match(CPP14Parser.And);
                    }
                }

                this.state = 491;
                this.match(CPP14Parser.Identifier);
                }
                break;
            case CPP14Parser.This:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 492;
                this.match(CPP14Parser.This);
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
    public initcapture(): InitcaptureContext {
        let localContext = new InitcaptureContext(this.context, this.state);
        this.enterRule(localContext, 26, CPP14Parser.RULE_initcapture);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 496;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 98) {
                {
                this.state = 495;
                this.match(CPP14Parser.And);
                }
            }

            this.state = 498;
            this.match(CPP14Parser.Identifier);
            this.state = 499;
            this.initializer();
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
    public lambdaDeclarator(): LambdaDeclaratorContext {
        let localContext = new LambdaDeclaratorContext(this.context, this.state);
        this.enterRule(localContext, 28, CPP14Parser.RULE_lambdaDeclarator);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 501;
            this.match(CPP14Parser.LeftParen);
            this.state = 503;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 2365350912) !== 0) || ((((_la - 34)) & ~0x1F) === 0 && ((1 << (_la - 34)) & 1493203275) !== 0) || ((((_la - 67)) & ~0x1F) === 0 && ((1 << (_la - 67)) & 2350353) !== 0) || _la === 128 || _la === 133) {
                {
                this.state = 502;
                this.parameterDeclarationClause();
                }
            }

            this.state = 505;
            this.match(CPP14Parser.RightParen);
            this.state = 507;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 48) {
                {
                this.state = 506;
                this.match(CPP14Parser.Mutable);
                }
            }

            this.state = 510;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 51 || _la === 72) {
                {
                this.state = 509;
                this.exceptionSpecification();
                }
            }

            this.state = 513;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 10 || _la === 88) {
                {
                this.state = 512;
                this.attributeSpecifierSeq();
                }
            }

            this.state = 516;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 125) {
                {
                this.state = 515;
                this.trailingReturnType();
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

    public postfixExpression(): PostfixExpressionContext;
    public postfixExpression(_p: number): PostfixExpressionContext;
    public postfixExpression(_p?: number): PostfixExpressionContext {
        if (_p === undefined) {
            _p = 0;
        }

        let parentContext = this.context;
        let parentState = this.state;
        let localContext = new PostfixExpressionContext(this.context, parentState);
        let previousContext = localContext;
        let _startState = 30;
        this.enterRecursionRule(localContext, 30, CPP14Parser.RULE_postfixExpression, _p);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 548;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 30, this.context) ) {
            case 1:
                {
                this.state = 519;
                this.primaryExpression();
                }
                break;
            case 2:
                {
                this.state = 522;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case CPP14Parser.Auto:
                case CPP14Parser.Bool:
                case CPP14Parser.Char:
                case CPP14Parser.Char16:
                case CPP14Parser.Char32:
                case CPP14Parser.Decltype:
                case CPP14Parser.Typeof:
                case CPP14Parser.Double:
                case CPP14Parser.Float:
                case CPP14Parser.Int:
                case CPP14Parser.Long:
                case CPP14Parser.Short:
                case CPP14Parser.Signed:
                case CPP14Parser.Unsigned:
                case CPP14Parser.Void:
                case CPP14Parser.Wchar:
                case CPP14Parser.Doublecolon:
                case CPP14Parser.Identifier:
                    {
                    this.state = 520;
                    this.simpleTypeSpecifier();
                    }
                    break;
                case CPP14Parser.Typename_:
                    {
                    this.state = 521;
                    this.typeNameSpecifier();
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                this.state = 530;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case CPP14Parser.LeftParen:
                    {
                    this.state = 524;
                    this.match(CPP14Parser.LeftParen);
                    this.state = 526;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if (((((_la - 1)) & ~0x1F) === 0 && ((1 << (_la - 1)) & 3599643775) !== 0) || ((((_la - 40)) & ~0x1F) === 0 && ((1 << (_la - 40)) & 1156066497) !== 0) || ((((_la - 72)) & ~0x1F) === 0 && ((1 << (_la - 72)) & 1014322353) !== 0) || ((((_la - 121)) & ~0x1F) === 0 && ((1 << (_la - 121)) & 4227) !== 0)) {
                        {
                        this.state = 525;
                        this.expressionList();
                        }
                    }

                    this.state = 528;
                    this.match(CPP14Parser.RightParen);
                    }
                    break;
                case CPP14Parser.LeftBrace:
                    {
                    this.state = 529;
                    this.bracedInitList();
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                }
                break;
            case 3:
                {
                this.state = 532;
                _la = this.tokenStream.LA(1);
                if(!(_la === 24 || _la === 32 || _la === 59 || _la === 66)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 533;
                this.match(CPP14Parser.Less);
                this.state = 534;
                this.theTypeId();
                this.state = 535;
                this.match(CPP14Parser.Greater);
                this.state = 536;
                this.match(CPP14Parser.LeftParen);
                this.state = 537;
                this.expression();
                this.state = 538;
                this.match(CPP14Parser.RightParen);
                }
                break;
            case 4:
                {
                this.state = 540;
                this.typeIdOfTheTypeId();
                this.state = 541;
                this.match(CPP14Parser.LeftParen);
                this.state = 544;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 29, this.context) ) {
                case 1:
                    {
                    this.state = 542;
                    this.expression();
                    }
                    break;
                case 2:
                    {
                    this.state = 543;
                    this.theTypeId();
                    }
                    break;
                }
                this.state = 546;
                this.match(CPP14Parser.RightParen);
                }
                break;
            }
            this.context!.stop = this.tokenStream.LT(-1);
            this.state = 577;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 36, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    if (this.parseListeners != null) {
                        this.triggerExitRuleEvent();
                    }
                    previousContext = localContext;
                    {
                    this.state = 575;
                    this.errorHandler.sync(this);
                    switch (this.interpreter.adaptivePredict(this.tokenStream, 35, this.context) ) {
                    case 1:
                        {
                        localContext = new PostfixExpressionContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CPP14Parser.RULE_postfixExpression);
                        this.state = 550;
                        if (!(this.precpred(this.context, 7))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 7)");
                        }
                        this.state = 551;
                        this.match(CPP14Parser.LeftBracket);
                        this.state = 554;
                        this.errorHandler.sync(this);
                        switch (this.tokenStream.LA(1)) {
                        case CPP14Parser.IntegerLiteral:
                        case CPP14Parser.CharacterLiteral:
                        case CPP14Parser.FloatingLiteral:
                        case CPP14Parser.StringLiteral:
                        case CPP14Parser.BooleanLiteral:
                        case CPP14Parser.PointerLiteral:
                        case CPP14Parser.UserDefinedLiteral:
                        case CPP14Parser.Alignof:
                        case CPP14Parser.Auto:
                        case CPP14Parser.Bool:
                        case CPP14Parser.Char:
                        case CPP14Parser.Char16:
                        case CPP14Parser.Char32:
                        case CPP14Parser.Const_cast:
                        case CPP14Parser.Decltype:
                        case CPP14Parser.Typeof:
                        case CPP14Parser.Delete:
                        case CPP14Parser.Double:
                        case CPP14Parser.Dynamic_cast:
                        case CPP14Parser.Float:
                        case CPP14Parser.Int:
                        case CPP14Parser.Long:
                        case CPP14Parser.New:
                        case CPP14Parser.Noexcept:
                        case CPP14Parser.Operator:
                        case CPP14Parser.Reinterpret_cast:
                        case CPP14Parser.Short:
                        case CPP14Parser.Signed:
                        case CPP14Parser.Sizeof:
                        case CPP14Parser.Static_cast:
                        case CPP14Parser.This:
                        case CPP14Parser.Throw:
                        case CPP14Parser.Typeid_:
                        case CPP14Parser.Typename_:
                        case CPP14Parser.Unsigned:
                        case CPP14Parser.Void:
                        case CPP14Parser.Wchar:
                        case CPP14Parser.LeftParen:
                        case CPP14Parser.LeftBracket:
                        case CPP14Parser.Plus:
                        case CPP14Parser.Minus:
                        case CPP14Parser.Star:
                        case CPP14Parser.And:
                        case CPP14Parser.Or:
                        case CPP14Parser.Tilde:
                        case CPP14Parser.Not:
                        case CPP14Parser.PlusPlus:
                        case CPP14Parser.MinusMinus:
                        case CPP14Parser.Doublecolon:
                        case CPP14Parser.Identifier:
                            {
                            this.state = 552;
                            this.expression();
                            }
                            break;
                        case CPP14Parser.LeftBrace:
                            {
                            this.state = 553;
                            this.bracedInitList();
                            }
                            break;
                        default:
                            throw new antlr.NoViableAltException(this);
                        }
                        this.state = 556;
                        this.match(CPP14Parser.RightBracket);
                        }
                        break;
                    case 2:
                        {
                        localContext = new PostfixExpressionContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CPP14Parser.RULE_postfixExpression);
                        this.state = 558;
                        if (!(this.precpred(this.context, 6))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 6)");
                        }
                        this.state = 559;
                        this.match(CPP14Parser.LeftParen);
                        this.state = 561;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        if (((((_la - 1)) & ~0x1F) === 0 && ((1 << (_la - 1)) & 3599643775) !== 0) || ((((_la - 40)) & ~0x1F) === 0 && ((1 << (_la - 40)) & 1156066497) !== 0) || ((((_la - 72)) & ~0x1F) === 0 && ((1 << (_la - 72)) & 1014322353) !== 0) || ((((_la - 121)) & ~0x1F) === 0 && ((1 << (_la - 121)) & 4227) !== 0)) {
                            {
                            this.state = 560;
                            this.expressionList();
                            }
                        }

                        this.state = 563;
                        this.match(CPP14Parser.RightParen);
                        }
                        break;
                    case 3:
                        {
                        localContext = new PostfixExpressionContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CPP14Parser.RULE_postfixExpression);
                        this.state = 564;
                        if (!(this.precpred(this.context, 4))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 4)");
                        }
                        this.state = 565;
                        _la = this.tokenStream.LA(1);
                        if(!(_la === 125 || _la === 130)) {
                        this.errorHandler.recoverInline(this);
                        }
                        else {
                            this.errorHandler.reportMatch(this);
                            this.consume();
                        }
                        this.state = 571;
                        this.errorHandler.sync(this);
                        switch (this.interpreter.adaptivePredict(this.tokenStream, 34, this.context) ) {
                        case 1:
                            {
                            this.state = 567;
                            this.errorHandler.sync(this);
                            _la = this.tokenStream.LA(1);
                            if (_la === 69) {
                                {
                                this.state = 566;
                                this.match(CPP14Parser.Template);
                                }
                            }

                            this.state = 569;
                            this.idExpression();
                            }
                            break;
                        case 2:
                            {
                            this.state = 570;
                            this.pseudoDestructorName();
                            }
                            break;
                        }
                        }
                        break;
                    case 4:
                        {
                        localContext = new PostfixExpressionContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, CPP14Parser.RULE_postfixExpression);
                        this.state = 573;
                        if (!(this.precpred(this.context, 3))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 3)");
                        }
                        this.state = 574;
                        _la = this.tokenStream.LA(1);
                        if(!(_la === 121 || _la === 122)) {
                        this.errorHandler.recoverInline(this);
                        }
                        else {
                            this.errorHandler.reportMatch(this);
                            this.consume();
                        }
                        }
                        break;
                    }
                    }
                }
                this.state = 579;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 36, this.context);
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
    public typeIdOfTheTypeId(): TypeIdOfTheTypeIdContext {
        let localContext = new TypeIdOfTheTypeIdContext(this.context, this.state);
        this.enterRule(localContext, 32, CPP14Parser.RULE_typeIdOfTheTypeId);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 580;
            this.match(CPP14Parser.Typeid_);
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
    public expressionList(): ExpressionListContext {
        let localContext = new ExpressionListContext(this.context, this.state);
        this.enterRule(localContext, 34, CPP14Parser.RULE_expressionList);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 582;
            this.initializerList();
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
    public pseudoDestructorName(): PseudoDestructorNameContext {
        let localContext = new PseudoDestructorNameContext(this.context, this.state);
        this.enterRule(localContext, 36, CPP14Parser.RULE_pseudoDestructorName);
        let _la: number;
        try {
            this.state = 603;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 39, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 585;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 37, this.context) ) {
                case 1:
                    {
                    this.state = 584;
                    this.nestedNameSpecifier(0);
                    }
                    break;
                }
                this.state = 590;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 133) {
                    {
                    this.state = 587;
                    this.theTypeName();
                    this.state = 588;
                    this.match(CPP14Parser.Doublecolon);
                    }
                }

                this.state = 592;
                this.match(CPP14Parser.Tilde);
                this.state = 593;
                this.theTypeName();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 594;
                this.nestedNameSpecifier(0);
                this.state = 595;
                this.match(CPP14Parser.Template);
                this.state = 596;
                this.simpleTemplateId();
                this.state = 597;
                this.match(CPP14Parser.Doublecolon);
                this.state = 598;
                this.match(CPP14Parser.Tilde);
                this.state = 599;
                this.theTypeName();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 601;
                this.match(CPP14Parser.Tilde);
                this.state = 602;
                this.decltypeSpecifier();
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
    public unaryExpression(): UnaryExpressionContext {
        let localContext = new UnaryExpressionContext(this.context, this.state);
        this.enterRule(localContext, 38, CPP14Parser.RULE_unaryExpression);
        try {
            this.state = 632;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 42, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 605;
                this.postfixExpression(0);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 610;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case CPP14Parser.PlusPlus:
                    {
                    this.state = 606;
                    this.match(CPP14Parser.PlusPlus);
                    }
                    break;
                case CPP14Parser.MinusMinus:
                    {
                    this.state = 607;
                    this.match(CPP14Parser.MinusMinus);
                    }
                    break;
                case CPP14Parser.Plus:
                case CPP14Parser.Minus:
                case CPP14Parser.Star:
                case CPP14Parser.And:
                case CPP14Parser.Or:
                case CPP14Parser.Tilde:
                case CPP14Parser.Not:
                    {
                    this.state = 608;
                    this.unaryOperator();
                    }
                    break;
                case CPP14Parser.Sizeof:
                    {
                    this.state = 609;
                    this.match(CPP14Parser.Sizeof);
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                this.state = 612;
                this.unaryExpression();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 613;
                this.match(CPP14Parser.Sizeof);
                this.state = 622;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case CPP14Parser.LeftParen:
                    {
                    this.state = 614;
                    this.match(CPP14Parser.LeftParen);
                    this.state = 615;
                    this.theTypeId();
                    this.state = 616;
                    this.match(CPP14Parser.RightParen);
                    }
                    break;
                case CPP14Parser.Ellipsis:
                    {
                    this.state = 618;
                    this.match(CPP14Parser.Ellipsis);
                    this.state = 619;
                    this.match(CPP14Parser.LeftParen);
                    this.state = 620;
                    this.match(CPP14Parser.Identifier);
                    this.state = 621;
                    this.match(CPP14Parser.RightParen);
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 624;
                this.match(CPP14Parser.Alignof);
                this.state = 625;
                this.match(CPP14Parser.LeftParen);
                this.state = 626;
                this.theTypeId();
                this.state = 627;
                this.match(CPP14Parser.RightParen);
                }
                break;
            case 5:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 629;
                this.noExceptExpression();
                }
                break;
            case 6:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 630;
                this.newExpression_();
                }
                break;
            case 7:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 631;
                this.deleteExpression();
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
    public unaryOperator(): UnaryOperatorContext {
        let localContext = new UnaryOperatorContext(this.context, this.state);
        this.enterRule(localContext, 40, CPP14Parser.RULE_unaryOperator);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 634;
            _la = this.tokenStream.LA(1);
            if(!(((((_la - 92)) & ~0x1F) === 0 && ((1 << (_la - 92)) & 967) !== 0))) {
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
    public newExpression_(): NewExpression_Context {
        let localContext = new NewExpression_Context(this.context, this.state);
        this.enterRule(localContext, 42, CPP14Parser.RULE_newExpression_);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 637;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 128) {
                {
                this.state = 636;
                this.match(CPP14Parser.Doublecolon);
                }
            }

            this.state = 639;
            this.match(CPP14Parser.New);
            this.state = 641;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 44, this.context) ) {
            case 1:
                {
                this.state = 640;
                this.newPlacement();
                }
                break;
            }
            this.state = 648;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.Auto:
            case CPP14Parser.Bool:
            case CPP14Parser.Char:
            case CPP14Parser.Char16:
            case CPP14Parser.Char32:
            case CPP14Parser.Class:
            case CPP14Parser.Const:
            case CPP14Parser.Decltype:
            case CPP14Parser.Typeof:
            case CPP14Parser.Double:
            case CPP14Parser.Enum:
            case CPP14Parser.Float:
            case CPP14Parser.Int:
            case CPP14Parser.Long:
            case CPP14Parser.Short:
            case CPP14Parser.Signed:
            case CPP14Parser.Struct:
            case CPP14Parser.Typename_:
            case CPP14Parser.Union:
            case CPP14Parser.Unsigned:
            case CPP14Parser.Void:
            case CPP14Parser.Volatile:
            case CPP14Parser.Wchar:
            case CPP14Parser.Doublecolon:
            case CPP14Parser.Identifier:
                {
                this.state = 643;
                this.newTypeId();
                }
                break;
            case CPP14Parser.LeftParen:
                {
                this.state = 644;
                this.match(CPP14Parser.LeftParen);
                this.state = 645;
                this.theTypeId();
                this.state = 646;
                this.match(CPP14Parser.RightParen);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
            this.state = 651;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 86 || _la === 90) {
                {
                this.state = 650;
                this.newInitializer_();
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
    public newPlacement(): NewPlacementContext {
        let localContext = new NewPlacementContext(this.context, this.state);
        this.enterRule(localContext, 44, CPP14Parser.RULE_newPlacement);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 653;
            this.match(CPP14Parser.LeftParen);
            this.state = 654;
            this.expressionList();
            this.state = 655;
            this.match(CPP14Parser.RightParen);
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
    public newTypeId(): NewTypeIdContext {
        let localContext = new NewTypeIdContext(this.context, this.state);
        this.enterRule(localContext, 46, CPP14Parser.RULE_newTypeId);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 657;
            this.typeSpecifierSeq();
            this.state = 659;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 47, this.context) ) {
            case 1:
                {
                this.state = 658;
                this.newDeclarator_();
                }
                break;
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
    public newDeclarator_(): NewDeclarator_Context {
        let localContext = new NewDeclarator_Context(this.context, this.state);
        this.enterRule(localContext, 48, CPP14Parser.RULE_newDeclarator_);
        try {
            this.state = 666;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.Decltype:
            case CPP14Parser.Star:
            case CPP14Parser.And:
            case CPP14Parser.AndAnd:
            case CPP14Parser.Doublecolon:
            case CPP14Parser.Identifier:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 661;
                this.pointerOperator();
                this.state = 663;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 48, this.context) ) {
                case 1:
                    {
                    this.state = 662;
                    this.newDeclarator_();
                    }
                    break;
                }
                }
                break;
            case CPP14Parser.LeftBracket:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 665;
                this.noPointerNewDeclarator(0);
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

    public noPointerNewDeclarator(): NoPointerNewDeclaratorContext;
    public noPointerNewDeclarator(_p: number): NoPointerNewDeclaratorContext;
    public noPointerNewDeclarator(_p?: number): NoPointerNewDeclaratorContext {
        if (_p === undefined) {
            _p = 0;
        }

        let parentContext = this.context;
        let parentState = this.state;
        let localContext = new NoPointerNewDeclaratorContext(this.context, parentState);
        let previousContext = localContext;
        let _startState = 50;
        this.enterRecursionRule(localContext, 50, CPP14Parser.RULE_noPointerNewDeclarator, _p);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            {
            this.state = 669;
            this.match(CPP14Parser.LeftBracket);
            this.state = 670;
            this.expression();
            this.state = 671;
            this.match(CPP14Parser.RightBracket);
            this.state = 673;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 50, this.context) ) {
            case 1:
                {
                this.state = 672;
                this.attributeSpecifierSeq();
                }
                break;
            }
            }
            this.context!.stop = this.tokenStream.LT(-1);
            this.state = 684;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 52, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    if (this.parseListeners != null) {
                        this.triggerExitRuleEvent();
                    }
                    previousContext = localContext;
                    {
                    {
                    localContext = new NoPointerNewDeclaratorContext(parentContext, parentState);
                    this.pushNewRecursionContext(localContext, _startState, CPP14Parser.RULE_noPointerNewDeclarator);
                    this.state = 675;
                    if (!(this.precpred(this.context, 1))) {
                        throw this.createFailedPredicateException("this.precpred(this.context, 1)");
                    }
                    this.state = 676;
                    this.match(CPP14Parser.LeftBracket);
                    this.state = 677;
                    this.constantExpression();
                    this.state = 678;
                    this.match(CPP14Parser.RightBracket);
                    this.state = 680;
                    this.errorHandler.sync(this);
                    switch (this.interpreter.adaptivePredict(this.tokenStream, 51, this.context) ) {
                    case 1:
                        {
                        this.state = 679;
                        this.attributeSpecifierSeq();
                        }
                        break;
                    }
                    }
                    }
                }
                this.state = 686;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 52, this.context);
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
    public newInitializer_(): NewInitializer_Context {
        let localContext = new NewInitializer_Context(this.context, this.state);
        this.enterRule(localContext, 52, CPP14Parser.RULE_newInitializer_);
        let _la: number;
        try {
            this.state = 693;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.LeftParen:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 687;
                this.match(CPP14Parser.LeftParen);
                this.state = 689;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 1)) & ~0x1F) === 0 && ((1 << (_la - 1)) & 3599643775) !== 0) || ((((_la - 40)) & ~0x1F) === 0 && ((1 << (_la - 40)) & 1156066497) !== 0) || ((((_la - 72)) & ~0x1F) === 0 && ((1 << (_la - 72)) & 1014322353) !== 0) || ((((_la - 121)) & ~0x1F) === 0 && ((1 << (_la - 121)) & 4227) !== 0)) {
                    {
                    this.state = 688;
                    this.expressionList();
                    }
                }

                this.state = 691;
                this.match(CPP14Parser.RightParen);
                }
                break;
            case CPP14Parser.LeftBrace:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 692;
                this.bracedInitList();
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
    public deleteExpression(): DeleteExpressionContext {
        let localContext = new DeleteExpressionContext(this.context, this.state);
        this.enterRule(localContext, 54, CPP14Parser.RULE_deleteExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 696;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 128) {
                {
                this.state = 695;
                this.match(CPP14Parser.Doublecolon);
                }
            }

            this.state = 698;
            this.match(CPP14Parser.Delete);
            this.state = 701;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 56, this.context) ) {
            case 1:
                {
                this.state = 699;
                this.match(CPP14Parser.LeftBracket);
                this.state = 700;
                this.match(CPP14Parser.RightBracket);
                }
                break;
            }
            this.state = 703;
            this.castExpression();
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
    public noExceptExpression(): NoExceptExpressionContext {
        let localContext = new NoExceptExpressionContext(this.context, this.state);
        this.enterRule(localContext, 56, CPP14Parser.RULE_noExceptExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 705;
            this.match(CPP14Parser.Noexcept);
            this.state = 706;
            this.match(CPP14Parser.LeftParen);
            this.state = 707;
            this.expression();
            this.state = 708;
            this.match(CPP14Parser.RightParen);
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
        this.enterRule(localContext, 58, CPP14Parser.RULE_castExpression);
        try {
            this.state = 716;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 57, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 710;
                this.unaryExpression();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 711;
                this.match(CPP14Parser.LeftParen);
                this.state = 712;
                this.theTypeId();
                this.state = 713;
                this.match(CPP14Parser.RightParen);
                this.state = 714;
                this.castExpression();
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
    public pointerMemberExpression(): PointerMemberExpressionContext {
        let localContext = new PointerMemberExpressionContext(this.context, this.state);
        this.enterRule(localContext, 60, CPP14Parser.RULE_pointerMemberExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 718;
            this.castExpression();
            this.state = 723;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 124 || _la === 131) {
                {
                {
                this.state = 719;
                _la = this.tokenStream.LA(1);
                if(!(_la === 124 || _la === 131)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 720;
                this.castExpression();
                }
                }
                this.state = 725;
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
    public multiplicativeExpression(): MultiplicativeExpressionContext {
        let localContext = new MultiplicativeExpressionContext(this.context, this.state);
        this.enterRule(localContext, 62, CPP14Parser.RULE_multiplicativeExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 726;
            this.pointerMemberExpression();
            this.state = 731;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (((((_la - 94)) & ~0x1F) === 0 && ((1 << (_la - 94)) & 7) !== 0)) {
                {
                {
                this.state = 727;
                _la = this.tokenStream.LA(1);
                if(!(((((_la - 94)) & ~0x1F) === 0 && ((1 << (_la - 94)) & 7) !== 0))) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 728;
                this.pointerMemberExpression();
                }
                }
                this.state = 733;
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
        this.enterRule(localContext, 64, CPP14Parser.RULE_additiveExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 734;
            this.multiplicativeExpression();
            this.state = 739;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 92 || _la === 93) {
                {
                {
                this.state = 735;
                _la = this.tokenStream.LA(1);
                if(!(_la === 92 || _la === 93)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 736;
                this.multiplicativeExpression();
                }
                }
                this.state = 741;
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
        this.enterRule(localContext, 66, CPP14Parser.RULE_shiftExpression);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 742;
            this.additiveExpression();
            this.state = 748;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 61, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 743;
                    this.shiftOperator();
                    this.state = 744;
                    this.additiveExpression();
                    }
                    }
                }
                this.state = 750;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 61, this.context);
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
    public shiftOperator(): ShiftOperatorContext {
        let localContext = new ShiftOperatorContext(this.context, this.state);
        this.enterRule(localContext, 68, CPP14Parser.RULE_shiftOperator);
        try {
            this.state = 755;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.Greater:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 751;
                this.match(CPP14Parser.Greater);
                this.state = 752;
                this.match(CPP14Parser.Greater);
                }
                break;
            case CPP14Parser.Less:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 753;
                this.match(CPP14Parser.Less);
                this.state = 754;
                this.match(CPP14Parser.Less);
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
    public relationalExpression(): RelationalExpressionContext {
        let localContext = new RelationalExpressionContext(this.context, this.state);
        this.enterRule(localContext, 70, CPP14Parser.RULE_relationalExpression);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 757;
            this.shiftExpression();
            this.state = 762;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 63, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 758;
                    _la = this.tokenStream.LA(1);
                    if(!(((((_la - 103)) & ~0x1F) === 0 && ((1 << (_la - 103)) & 49155) !== 0))) {
                    this.errorHandler.recoverInline(this);
                    }
                    else {
                        this.errorHandler.reportMatch(this);
                        this.consume();
                    }
                    this.state = 759;
                    this.shiftExpression();
                    }
                    }
                }
                this.state = 764;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 63, this.context);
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
        this.enterRule(localContext, 72, CPP14Parser.RULE_equalityExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 765;
            this.relationalExpression();
            this.state = 770;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 115 || _la === 116) {
                {
                {
                this.state = 766;
                _la = this.tokenStream.LA(1);
                if(!(_la === 115 || _la === 116)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 767;
                this.relationalExpression();
                }
                }
                this.state = 772;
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
        this.enterRule(localContext, 74, CPP14Parser.RULE_andExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 773;
            this.equalityExpression();
            this.state = 778;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 98) {
                {
                {
                this.state = 774;
                this.match(CPP14Parser.And);
                this.state = 775;
                this.equalityExpression();
                }
                }
                this.state = 780;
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
        this.enterRule(localContext, 76, CPP14Parser.RULE_exclusiveOrExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 781;
            this.andExpression();
            this.state = 786;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 97) {
                {
                {
                this.state = 782;
                this.match(CPP14Parser.Caret);
                this.state = 783;
                this.andExpression();
                }
                }
                this.state = 788;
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
        this.enterRule(localContext, 78, CPP14Parser.RULE_inclusiveOrExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 789;
            this.exclusiveOrExpression();
            this.state = 794;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 99) {
                {
                {
                this.state = 790;
                this.match(CPP14Parser.Or);
                this.state = 791;
                this.exclusiveOrExpression();
                }
                }
                this.state = 796;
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
        this.enterRule(localContext, 80, CPP14Parser.RULE_logicalAndExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 797;
            this.inclusiveOrExpression();
            this.state = 802;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 119) {
                {
                {
                this.state = 798;
                this.match(CPP14Parser.AndAnd);
                this.state = 799;
                this.inclusiveOrExpression();
                }
                }
                this.state = 804;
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
        this.enterRule(localContext, 82, CPP14Parser.RULE_logicalOrExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 805;
            this.logicalAndExpression();
            this.state = 810;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 120) {
                {
                {
                this.state = 806;
                this.match(CPP14Parser.OrOr);
                this.state = 807;
                this.logicalAndExpression();
                }
                }
                this.state = 812;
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
        this.enterRule(localContext, 84, CPP14Parser.RULE_conditionalExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 813;
            this.logicalOrExpression();
            this.state = 819;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 126) {
                {
                this.state = 814;
                this.match(CPP14Parser.Question);
                this.state = 815;
                this.expression();
                this.state = 816;
                this.match(CPP14Parser.Colon);
                this.state = 817;
                this.assignmentExpression();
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
        this.enterRule(localContext, 86, CPP14Parser.RULE_assignmentExpression);
        try {
            this.state = 827;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 71, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 821;
                this.conditionalExpression();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 822;
                this.logicalOrExpression();
                this.state = 823;
                this.assignmentOperator();
                this.state = 824;
                this.initializerClause();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 826;
                this.throwExpression();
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
        this.enterRule(localContext, 88, CPP14Parser.RULE_assignmentOperator);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 829;
            _la = this.tokenStream.LA(1);
            if(!(((((_la - 102)) & ~0x1F) === 0 && ((1 << (_la - 102)) & 8185) !== 0))) {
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
        this.enterRule(localContext, 90, CPP14Parser.RULE_expression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 831;
            this.assignmentExpression();
            this.state = 836;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 123) {
                {
                {
                this.state = 832;
                this.match(CPP14Parser.Comma);
                this.state = 833;
                this.assignmentExpression();
                }
                }
                this.state = 838;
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
        this.enterRule(localContext, 92, CPP14Parser.RULE_constantExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 839;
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
    public statement(): StatementContext {
        let localContext = new StatementContext(this.context, this.state);
        this.enterRule(localContext, 94, CPP14Parser.RULE_statement);
        try {
            this.state = 854;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 75, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 841;
                this.labeledStatement();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 842;
                this.declarationStatement();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 844;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 73, this.context) ) {
                case 1:
                    {
                    this.state = 843;
                    this.attributeSpecifierSeq();
                    }
                    break;
                }
                this.state = 852;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case CPP14Parser.IntegerLiteral:
                case CPP14Parser.CharacterLiteral:
                case CPP14Parser.FloatingLiteral:
                case CPP14Parser.StringLiteral:
                case CPP14Parser.BooleanLiteral:
                case CPP14Parser.PointerLiteral:
                case CPP14Parser.UserDefinedLiteral:
                case CPP14Parser.Alignof:
                case CPP14Parser.Auto:
                case CPP14Parser.Bool:
                case CPP14Parser.Char:
                case CPP14Parser.Char16:
                case CPP14Parser.Char32:
                case CPP14Parser.Const_cast:
                case CPP14Parser.Decltype:
                case CPP14Parser.Typeof:
                case CPP14Parser.Delete:
                case CPP14Parser.Double:
                case CPP14Parser.Dynamic_cast:
                case CPP14Parser.Float:
                case CPP14Parser.Int:
                case CPP14Parser.Long:
                case CPP14Parser.New:
                case CPP14Parser.Noexcept:
                case CPP14Parser.Operator:
                case CPP14Parser.Reinterpret_cast:
                case CPP14Parser.Short:
                case CPP14Parser.Signed:
                case CPP14Parser.Sizeof:
                case CPP14Parser.Static_cast:
                case CPP14Parser.This:
                case CPP14Parser.Throw:
                case CPP14Parser.Typeid_:
                case CPP14Parser.Typename_:
                case CPP14Parser.Unsigned:
                case CPP14Parser.Void:
                case CPP14Parser.Wchar:
                case CPP14Parser.LeftParen:
                case CPP14Parser.LeftBracket:
                case CPP14Parser.Plus:
                case CPP14Parser.Minus:
                case CPP14Parser.Star:
                case CPP14Parser.And:
                case CPP14Parser.Or:
                case CPP14Parser.Tilde:
                case CPP14Parser.Not:
                case CPP14Parser.PlusPlus:
                case CPP14Parser.MinusMinus:
                case CPP14Parser.Doublecolon:
                case CPP14Parser.Semi:
                case CPP14Parser.Identifier:
                    {
                    this.state = 846;
                    this.expressionStatement();
                    }
                    break;
                case CPP14Parser.LeftBrace:
                    {
                    this.state = 847;
                    this.compoundStatement();
                    }
                    break;
                case CPP14Parser.If:
                case CPP14Parser.Switch:
                    {
                    this.state = 848;
                    this.selectionStatement();
                    }
                    break;
                case CPP14Parser.Do:
                case CPP14Parser.For:
                case CPP14Parser.While:
                    {
                    this.state = 849;
                    this.iterationStatement();
                    }
                    break;
                case CPP14Parser.Break:
                case CPP14Parser.Continue:
                case CPP14Parser.Goto:
                case CPP14Parser.Return:
                    {
                    this.state = 850;
                    this.jumpStatement();
                    }
                    break;
                case CPP14Parser.Try:
                    {
                    this.state = 851;
                    this.tryBlock();
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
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
    public labeledStatement(): LabeledStatementContext {
        let localContext = new LabeledStatementContext(this.context, this.state);
        this.enterRule(localContext, 96, CPP14Parser.RULE_labeledStatement);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 857;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 10 || _la === 88) {
                {
                this.state = 856;
                this.attributeSpecifierSeq();
                }
            }

            this.state = 863;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.Identifier:
                {
                this.state = 859;
                this.match(CPP14Parser.Identifier);
                }
                break;
            case CPP14Parser.Case:
                {
                this.state = 860;
                this.match(CPP14Parser.Case);
                this.state = 861;
                this.constantExpression();
                }
                break;
            case CPP14Parser.Default:
                {
                this.state = 862;
                this.match(CPP14Parser.Default);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
            this.state = 865;
            this.match(CPP14Parser.Colon);
            this.state = 866;
            this.statement();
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
        this.enterRule(localContext, 98, CPP14Parser.RULE_expressionStatement);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 869;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 1)) & ~0x1F) === 0 && ((1 << (_la - 1)) & 3599643775) !== 0) || ((((_la - 40)) & ~0x1F) === 0 && ((1 << (_la - 40)) & 1156066497) !== 0) || ((((_la - 72)) & ~0x1F) === 0 && ((1 << (_la - 72)) & 1014060209) !== 0) || ((((_la - 121)) & ~0x1F) === 0 && ((1 << (_la - 121)) & 4227) !== 0)) {
                {
                this.state = 868;
                this.expression();
                }
            }

            this.state = 871;
            this.match(CPP14Parser.Semi);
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
        this.enterRule(localContext, 100, CPP14Parser.RULE_compoundStatement);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 873;
            this.match(CPP14Parser.LeftBrace);
            this.state = 875;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4294835454) !== 0) || ((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 4231003949) !== 0) || ((((_la - 64)) & ~0x1F) === 0 && ((1 << (_la - 64)) & 1971322335) !== 0) || ((((_la - 98)) & ~0x1F) === 0 && ((1 << (_la - 98)) & 3248488463) !== 0) || _la === 132 || _la === 133) {
                {
                this.state = 874;
                this.statementSeq();
                }
            }

            this.state = 877;
            this.match(CPP14Parser.RightBrace);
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
    public statementSeq(): StatementSeqContext {
        let localContext = new StatementSeqContext(this.context, this.state);
        this.enterRule(localContext, 102, CPP14Parser.RULE_statementSeq);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 880;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 879;
                this.statement();
                }
                }
                this.state = 882;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4294835454) !== 0) || ((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 4231003949) !== 0) || ((((_la - 64)) & ~0x1F) === 0 && ((1 << (_la - 64)) & 1971322335) !== 0) || ((((_la - 98)) & ~0x1F) === 0 && ((1 << (_la - 98)) & 3248488463) !== 0) || _la === 132 || _la === 133);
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
        this.enterRule(localContext, 104, CPP14Parser.RULE_selectionStatement);
        try {
            this.state = 899;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.If:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 884;
                this.match(CPP14Parser.If);
                this.state = 885;
                this.match(CPP14Parser.LeftParen);
                this.state = 886;
                this.condition();
                this.state = 887;
                this.match(CPP14Parser.RightParen);
                this.state = 888;
                this.statement();
                this.state = 891;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 81, this.context) ) {
                case 1:
                    {
                    this.state = 889;
                    this.match(CPP14Parser.Else);
                    this.state = 890;
                    this.statement();
                    }
                    break;
                }
                }
                break;
            case CPP14Parser.Switch:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 893;
                this.match(CPP14Parser.Switch);
                this.state = 894;
                this.match(CPP14Parser.LeftParen);
                this.state = 895;
                this.condition();
                this.state = 896;
                this.match(CPP14Parser.RightParen);
                this.state = 897;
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
    public condition(): ConditionContext {
        let localContext = new ConditionContext(this.context, this.state);
        this.enterRule(localContext, 106, CPP14Parser.RULE_condition);
        let _la: number;
        try {
            this.state = 912;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 85, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 901;
                this.expression();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 903;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 10 || _la === 88) {
                    {
                    this.state = 902;
                    this.attributeSpecifierSeq();
                    }
                }

                this.state = 905;
                this.declSpecifierSeq();
                this.state = 906;
                this.declarator();
                this.state = 910;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case CPP14Parser.Assign:
                    {
                    this.state = 907;
                    this.match(CPP14Parser.Assign);
                    this.state = 908;
                    this.initializerClause();
                    }
                    break;
                case CPP14Parser.LeftBrace:
                    {
                    this.state = 909;
                    this.bracedInitList();
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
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
    public iterationStatement(): IterationStatementContext {
        let localContext = new IterationStatementContext(this.context, this.state);
        this.enterRule(localContext, 108, CPP14Parser.RULE_iterationStatement);
        let _la: number;
        try {
            this.state = 947;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.While:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 914;
                this.match(CPP14Parser.While);
                this.state = 915;
                this.match(CPP14Parser.LeftParen);
                this.state = 916;
                this.condition();
                this.state = 917;
                this.match(CPP14Parser.RightParen);
                this.state = 918;
                this.statement();
                }
                break;
            case CPP14Parser.Do:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 920;
                this.match(CPP14Parser.Do);
                this.state = 921;
                this.statement();
                this.state = 922;
                this.match(CPP14Parser.While);
                this.state = 923;
                this.match(CPP14Parser.LeftParen);
                this.state = 924;
                this.expression();
                this.state = 925;
                this.match(CPP14Parser.RightParen);
                this.state = 926;
                this.match(CPP14Parser.Semi);
                }
                break;
            case CPP14Parser.For:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 928;
                this.match(CPP14Parser.For);
                this.state = 929;
                this.match(CPP14Parser.LeftParen);
                this.state = 942;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 88, this.context) ) {
                case 1:
                    {
                    this.state = 930;
                    this.forInitStatement();
                    this.state = 932;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 2919001342) !== 0) || ((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 3962430765) !== 0) || ((((_la - 64)) & ~0x1F) === 0 && ((1 << (_la - 64)) & 1902049741) !== 0) || ((((_la - 98)) & ~0x1F) === 0 && ((1 << (_la - 98)) & 1098907663) !== 0) || _la === 133) {
                        {
                        this.state = 931;
                        this.condition();
                        }
                    }

                    this.state = 934;
                    this.match(CPP14Parser.Semi);
                    this.state = 936;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if (((((_la - 1)) & ~0x1F) === 0 && ((1 << (_la - 1)) & 3599643775) !== 0) || ((((_la - 40)) & ~0x1F) === 0 && ((1 << (_la - 40)) & 1156066497) !== 0) || ((((_la - 72)) & ~0x1F) === 0 && ((1 << (_la - 72)) & 1014060209) !== 0) || ((((_la - 121)) & ~0x1F) === 0 && ((1 << (_la - 121)) & 4227) !== 0)) {
                        {
                        this.state = 935;
                        this.expression();
                        }
                    }

                    }
                    break;
                case 2:
                    {
                    this.state = 938;
                    this.forRangeDeclaration();
                    this.state = 939;
                    this.match(CPP14Parser.Colon);
                    this.state = 940;
                    this.forRangeInitializer();
                    }
                    break;
                }
                this.state = 944;
                this.match(CPP14Parser.RightParen);
                this.state = 945;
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
    public forInitStatement(): ForInitStatementContext {
        let localContext = new ForInitStatementContext(this.context, this.state);
        this.enterRule(localContext, 110, CPP14Parser.RULE_forInitStatement);
        try {
            this.state = 951;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 90, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 949;
                this.expressionStatement();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 950;
                this.simpleDeclaration();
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
    public forRangeDeclaration(): ForRangeDeclarationContext {
        let localContext = new ForRangeDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 112, CPP14Parser.RULE_forRangeDeclaration);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 954;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 10 || _la === 88) {
                {
                this.state = 953;
                this.attributeSpecifierSeq();
                }
            }

            this.state = 956;
            this.declSpecifierSeq();
            this.state = 957;
            this.declarator();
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
    public forRangeInitializer(): ForRangeInitializerContext {
        let localContext = new ForRangeInitializerContext(this.context, this.state);
        this.enterRule(localContext, 114, CPP14Parser.RULE_forRangeInitializer);
        try {
            this.state = 961;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.IntegerLiteral:
            case CPP14Parser.CharacterLiteral:
            case CPP14Parser.FloatingLiteral:
            case CPP14Parser.StringLiteral:
            case CPP14Parser.BooleanLiteral:
            case CPP14Parser.PointerLiteral:
            case CPP14Parser.UserDefinedLiteral:
            case CPP14Parser.Alignof:
            case CPP14Parser.Auto:
            case CPP14Parser.Bool:
            case CPP14Parser.Char:
            case CPP14Parser.Char16:
            case CPP14Parser.Char32:
            case CPP14Parser.Const_cast:
            case CPP14Parser.Decltype:
            case CPP14Parser.Typeof:
            case CPP14Parser.Delete:
            case CPP14Parser.Double:
            case CPP14Parser.Dynamic_cast:
            case CPP14Parser.Float:
            case CPP14Parser.Int:
            case CPP14Parser.Long:
            case CPP14Parser.New:
            case CPP14Parser.Noexcept:
            case CPP14Parser.Operator:
            case CPP14Parser.Reinterpret_cast:
            case CPP14Parser.Short:
            case CPP14Parser.Signed:
            case CPP14Parser.Sizeof:
            case CPP14Parser.Static_cast:
            case CPP14Parser.This:
            case CPP14Parser.Throw:
            case CPP14Parser.Typeid_:
            case CPP14Parser.Typename_:
            case CPP14Parser.Unsigned:
            case CPP14Parser.Void:
            case CPP14Parser.Wchar:
            case CPP14Parser.LeftParen:
            case CPP14Parser.LeftBracket:
            case CPP14Parser.Plus:
            case CPP14Parser.Minus:
            case CPP14Parser.Star:
            case CPP14Parser.And:
            case CPP14Parser.Or:
            case CPP14Parser.Tilde:
            case CPP14Parser.Not:
            case CPP14Parser.PlusPlus:
            case CPP14Parser.MinusMinus:
            case CPP14Parser.Doublecolon:
            case CPP14Parser.Identifier:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 959;
                this.expression();
                }
                break;
            case CPP14Parser.LeftBrace:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 960;
                this.bracedInitList();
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
    public jumpStatement(): JumpStatementContext {
        let localContext = new JumpStatementContext(this.context, this.state);
        this.enterRule(localContext, 116, CPP14Parser.RULE_jumpStatement);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 972;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.Break:
                {
                this.state = 963;
                this.match(CPP14Parser.Break);
                }
                break;
            case CPP14Parser.Continue:
                {
                this.state = 964;
                this.match(CPP14Parser.Continue);
                }
                break;
            case CPP14Parser.Return:
                {
                this.state = 965;
                this.match(CPP14Parser.Return);
                this.state = 968;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case CPP14Parser.IntegerLiteral:
                case CPP14Parser.CharacterLiteral:
                case CPP14Parser.FloatingLiteral:
                case CPP14Parser.StringLiteral:
                case CPP14Parser.BooleanLiteral:
                case CPP14Parser.PointerLiteral:
                case CPP14Parser.UserDefinedLiteral:
                case CPP14Parser.Alignof:
                case CPP14Parser.Auto:
                case CPP14Parser.Bool:
                case CPP14Parser.Char:
                case CPP14Parser.Char16:
                case CPP14Parser.Char32:
                case CPP14Parser.Const_cast:
                case CPP14Parser.Decltype:
                case CPP14Parser.Typeof:
                case CPP14Parser.Delete:
                case CPP14Parser.Double:
                case CPP14Parser.Dynamic_cast:
                case CPP14Parser.Float:
                case CPP14Parser.Int:
                case CPP14Parser.Long:
                case CPP14Parser.New:
                case CPP14Parser.Noexcept:
                case CPP14Parser.Operator:
                case CPP14Parser.Reinterpret_cast:
                case CPP14Parser.Short:
                case CPP14Parser.Signed:
                case CPP14Parser.Sizeof:
                case CPP14Parser.Static_cast:
                case CPP14Parser.This:
                case CPP14Parser.Throw:
                case CPP14Parser.Typeid_:
                case CPP14Parser.Typename_:
                case CPP14Parser.Unsigned:
                case CPP14Parser.Void:
                case CPP14Parser.Wchar:
                case CPP14Parser.LeftParen:
                case CPP14Parser.LeftBracket:
                case CPP14Parser.Plus:
                case CPP14Parser.Minus:
                case CPP14Parser.Star:
                case CPP14Parser.And:
                case CPP14Parser.Or:
                case CPP14Parser.Tilde:
                case CPP14Parser.Not:
                case CPP14Parser.PlusPlus:
                case CPP14Parser.MinusMinus:
                case CPP14Parser.Doublecolon:
                case CPP14Parser.Identifier:
                    {
                    this.state = 966;
                    this.expression();
                    }
                    break;
                case CPP14Parser.LeftBrace:
                    {
                    this.state = 967;
                    this.bracedInitList();
                    }
                    break;
                case CPP14Parser.Semi:
                    break;
                default:
                    break;
                }
                }
                break;
            case CPP14Parser.Goto:
                {
                this.state = 970;
                this.match(CPP14Parser.Goto);
                this.state = 971;
                this.match(CPP14Parser.Identifier);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
            this.state = 974;
            this.match(CPP14Parser.Semi);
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
    public declarationStatement(): DeclarationStatementContext {
        let localContext = new DeclarationStatementContext(this.context, this.state);
        this.enterRule(localContext, 118, CPP14Parser.RULE_declarationStatement);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 976;
            this.blockDeclaration();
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
    public declarationseq(): DeclarationseqContext {
        let localContext = new DeclarationseqContext(this.context, this.state);
        this.enterRule(localContext, 120, CPP14Parser.RULE_declarationseq);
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
                this.declaration();
                }
                }
                this.state = 981;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (((((_la - 10)) & ~0x1F) === 0 && ((1 << (_la - 10)) & 1260601117) !== 0) || ((((_la - 42)) & ~0x1F) === 0 && ((1 << (_la - 42)) & 718866681) !== 0) || ((((_la - 75)) & ~0x1F) === 0 && ((1 << (_la - 75)) & 42478589) !== 0) || ((((_la - 119)) & ~0x1F) === 0 && ((1 << (_la - 119)) & 26113) !== 0));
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
        this.enterRule(localContext, 122, CPP14Parser.RULE_declaration);
        try {
            this.state = 992;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 96, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 983;
                this.blockDeclaration();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 984;
                this.functionDefinition();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 985;
                this.templateDeclaration();
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 986;
                this.explicitInstantiation();
                }
                break;
            case 5:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 987;
                this.explicitSpecialization();
                }
                break;
            case 6:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 988;
                this.linkageSpecification();
                }
                break;
            case 7:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 989;
                this.namespaceDefinition();
                }
                break;
            case 8:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 990;
                this.emptyDeclaration_();
                }
                break;
            case 9:
                this.enterOuterAlt(localContext, 9);
                {
                this.state = 991;
                this.attributeDeclaration();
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
    public blockDeclaration(): BlockDeclarationContext {
        let localContext = new BlockDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 124, CPP14Parser.RULE_blockDeclaration);
        try {
            this.state = 1002;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 97, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 994;
                this.simpleDeclaration();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 995;
                this.asmDefinition();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 996;
                this.namespaceAliasDefinition();
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 997;
                this.usingDeclaration();
                }
                break;
            case 5:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 998;
                this.usingDirective();
                }
                break;
            case 6:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 999;
                this.staticAssertDeclaration();
                }
                break;
            case 7:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 1000;
                this.aliasDeclaration();
                }
                break;
            case 8:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 1001;
                this.opaqueEnumDeclaration();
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
    public aliasDeclaration(): AliasDeclarationContext {
        let localContext = new AliasDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 126, CPP14Parser.RULE_aliasDeclaration);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1004;
            this.match(CPP14Parser.Using);
            this.state = 1005;
            this.match(CPP14Parser.Identifier);
            this.state = 1007;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 10 || _la === 88) {
                {
                this.state = 1006;
                this.attributeSpecifierSeq();
                }
            }

            this.state = 1009;
            this.match(CPP14Parser.Assign);
            this.state = 1010;
            this.theTypeId();
            this.state = 1011;
            this.match(CPP14Parser.Semi);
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
    public simpleDeclaration(): SimpleDeclarationContext {
        let localContext = new SimpleDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 128, CPP14Parser.RULE_simpleDeclaration);
        let _la: number;
        try {
            this.state = 1027;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.Auto:
            case CPP14Parser.Bool:
            case CPP14Parser.Char:
            case CPP14Parser.Char16:
            case CPP14Parser.Char32:
            case CPP14Parser.Class:
            case CPP14Parser.Const:
            case CPP14Parser.Constexpr:
            case CPP14Parser.Decltype:
            case CPP14Parser.Typeof:
            case CPP14Parser.Double:
            case CPP14Parser.Enum:
            case CPP14Parser.Explicit:
            case CPP14Parser.Extern:
            case CPP14Parser.Float:
            case CPP14Parser.Friend:
            case CPP14Parser.Inline:
            case CPP14Parser.Int:
            case CPP14Parser.Long:
            case CPP14Parser.Mutable:
            case CPP14Parser.Operator:
            case CPP14Parser.Register:
            case CPP14Parser.Short:
            case CPP14Parser.Signed:
            case CPP14Parser.Static:
            case CPP14Parser.Struct:
            case CPP14Parser.Thread_local:
            case CPP14Parser.Typedef:
            case CPP14Parser.Typename_:
            case CPP14Parser.Union:
            case CPP14Parser.Unsigned:
            case CPP14Parser.Virtual:
            case CPP14Parser.Void:
            case CPP14Parser.Volatile:
            case CPP14Parser.Wchar:
            case CPP14Parser.LeftParen:
            case CPP14Parser.Star:
            case CPP14Parser.And:
            case CPP14Parser.Tilde:
            case CPP14Parser.AndAnd:
            case CPP14Parser.Doublecolon:
            case CPP14Parser.Semi:
            case CPP14Parser.Ellipsis:
            case CPP14Parser.Identifier:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1014;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 99, this.context) ) {
                case 1:
                    {
                    this.state = 1013;
                    this.declSpecifierSeq();
                    }
                    break;
                }
                this.state = 1017;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 26 || _la === 53 || ((((_la - 86)) & ~0x1F) === 0 && ((1 << (_la - 86)) & 20737) !== 0) || ((((_la - 119)) & ~0x1F) === 0 && ((1 << (_la - 119)) & 25089) !== 0)) {
                    {
                    this.state = 1016;
                    this.initDeclaratorList();
                    }
                }

                this.state = 1019;
                this.match(CPP14Parser.Semi);
                }
                break;
            case CPP14Parser.Alignas:
            case CPP14Parser.LeftBracket:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1020;
                this.attributeSpecifierSeq();
                this.state = 1022;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 101, this.context) ) {
                case 1:
                    {
                    this.state = 1021;
                    this.declSpecifierSeq();
                    }
                    break;
                }
                this.state = 1024;
                this.initDeclaratorList();
                this.state = 1025;
                this.match(CPP14Parser.Semi);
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
        this.enterRule(localContext, 130, CPP14Parser.RULE_staticAssertDeclaration);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1029;
            this.match(CPP14Parser.Static_assert);
            this.state = 1030;
            this.match(CPP14Parser.LeftParen);
            this.state = 1031;
            this.constantExpression();
            this.state = 1032;
            this.match(CPP14Parser.Comma);
            this.state = 1033;
            this.match(CPP14Parser.StringLiteral);
            this.state = 1034;
            this.match(CPP14Parser.RightParen);
            this.state = 1035;
            this.match(CPP14Parser.Semi);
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
    public emptyDeclaration_(): EmptyDeclaration_Context {
        let localContext = new EmptyDeclaration_Context(this.context, this.state);
        this.enterRule(localContext, 132, CPP14Parser.RULE_emptyDeclaration_);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1037;
            this.match(CPP14Parser.Semi);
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
    public attributeDeclaration(): AttributeDeclarationContext {
        let localContext = new AttributeDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 134, CPP14Parser.RULE_attributeDeclaration);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1039;
            this.attributeSpecifierSeq();
            this.state = 1040;
            this.match(CPP14Parser.Semi);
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
    public declSpecifier(): DeclSpecifierContext {
        let localContext = new DeclSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 136, CPP14Parser.RULE_declSpecifier);
        try {
            this.state = 1048;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.Extern:
            case CPP14Parser.Mutable:
            case CPP14Parser.Register:
            case CPP14Parser.Static:
            case CPP14Parser.Thread_local:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1042;
                this.storageClassSpecifier();
                }
                break;
            case CPP14Parser.Auto:
            case CPP14Parser.Bool:
            case CPP14Parser.Char:
            case CPP14Parser.Char16:
            case CPP14Parser.Char32:
            case CPP14Parser.Class:
            case CPP14Parser.Const:
            case CPP14Parser.Decltype:
            case CPP14Parser.Typeof:
            case CPP14Parser.Double:
            case CPP14Parser.Enum:
            case CPP14Parser.Float:
            case CPP14Parser.Int:
            case CPP14Parser.Long:
            case CPP14Parser.Short:
            case CPP14Parser.Signed:
            case CPP14Parser.Struct:
            case CPP14Parser.Typename_:
            case CPP14Parser.Union:
            case CPP14Parser.Unsigned:
            case CPP14Parser.Void:
            case CPP14Parser.Volatile:
            case CPP14Parser.Wchar:
            case CPP14Parser.Doublecolon:
            case CPP14Parser.Identifier:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1043;
                this.typeSpecifier();
                }
                break;
            case CPP14Parser.Explicit:
            case CPP14Parser.Inline:
            case CPP14Parser.Virtual:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 1044;
                this.functionSpecifier();
                }
                break;
            case CPP14Parser.Friend:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 1045;
                this.match(CPP14Parser.Friend);
                }
                break;
            case CPP14Parser.Typedef:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 1046;
                this.match(CPP14Parser.Typedef);
                }
                break;
            case CPP14Parser.Constexpr:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 1047;
                this.match(CPP14Parser.Constexpr);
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
    public declSpecifierSeq(): DeclSpecifierSeqContext {
        let localContext = new DeclSpecifierSeqContext(this.context, this.state);
        this.enterRule(localContext, 138, CPP14Parser.RULE_declSpecifierSeq);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1051;
            this.errorHandler.sync(this);
            alternative = 1 + 1;
            do {
                switch (alternative) {
                case 1 + 1:
                    {
                    {
                    this.state = 1050;
                    this.declSpecifier();
                    }
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                this.state = 1053;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 104, this.context);
            } while (alternative !== 1 && alternative !== antlr.ATN.INVALID_ALT_NUMBER);
            this.state = 1056;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 105, this.context) ) {
            case 1:
                {
                this.state = 1055;
                this.attributeSpecifierSeq();
                }
                break;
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
        this.enterRule(localContext, 140, CPP14Parser.RULE_storageClassSpecifier);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1058;
            _la = this.tokenStream.LA(1);
            if(!(((((_la - 37)) & ~0x1F) === 0 && ((1 << (_la - 37)) & 136316929) !== 0) || _la === 71)) {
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
        this.enterRule(localContext, 142, CPP14Parser.RULE_functionSpecifier);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1060;
            _la = this.tokenStream.LA(1);
            if(!(_la === 35 || _la === 45 || _la === 81)) {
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
    public typedefName(): TypedefNameContext {
        let localContext = new TypedefNameContext(this.context, this.state);
        this.enterRule(localContext, 144, CPP14Parser.RULE_typedefName);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1062;
            this.match(CPP14Parser.Identifier);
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
        this.enterRule(localContext, 146, CPP14Parser.RULE_typeSpecifier);
        try {
            this.state = 1067;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 106, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1064;
                this.trailingTypeSpecifier();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1065;
                this.classSpecifier();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 1066;
                this.enumSpecifier();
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
    public trailingTypeSpecifier(): TrailingTypeSpecifierContext {
        let localContext = new TrailingTypeSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 148, CPP14Parser.RULE_trailingTypeSpecifier);
        try {
            this.state = 1073;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.Auto:
            case CPP14Parser.Bool:
            case CPP14Parser.Char:
            case CPP14Parser.Char16:
            case CPP14Parser.Char32:
            case CPP14Parser.Decltype:
            case CPP14Parser.Typeof:
            case CPP14Parser.Double:
            case CPP14Parser.Float:
            case CPP14Parser.Int:
            case CPP14Parser.Long:
            case CPP14Parser.Short:
            case CPP14Parser.Signed:
            case CPP14Parser.Unsigned:
            case CPP14Parser.Void:
            case CPP14Parser.Wchar:
            case CPP14Parser.Doublecolon:
            case CPP14Parser.Identifier:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1069;
                this.simpleTypeSpecifier();
                }
                break;
            case CPP14Parser.Class:
            case CPP14Parser.Enum:
            case CPP14Parser.Struct:
            case CPP14Parser.Union:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1070;
                this.elaboratedTypeSpecifier();
                }
                break;
            case CPP14Parser.Typename_:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 1071;
                this.typeNameSpecifier();
                }
                break;
            case CPP14Parser.Const:
            case CPP14Parser.Volatile:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 1072;
                this.cvQualifier();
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
    public typeSpecifierSeq(): TypeSpecifierSeqContext {
        let localContext = new TypeSpecifierSeqContext(this.context, this.state);
        this.enterRule(localContext, 150, CPP14Parser.RULE_typeSpecifierSeq);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1076;
            this.errorHandler.sync(this);
            alternative = 1;
            do {
                switch (alternative) {
                case 1:
                    {
                    {
                    this.state = 1075;
                    this.typeSpecifier();
                    }
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                this.state = 1078;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 108, this.context);
            } while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER);
            this.state = 1081;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 109, this.context) ) {
            case 1:
                {
                this.state = 1080;
                this.attributeSpecifierSeq();
                }
                break;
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
    public trailingTypeSpecifierSeq(): TrailingTypeSpecifierSeqContext {
        let localContext = new TrailingTypeSpecifierSeqContext(this.context, this.state);
        this.enterRule(localContext, 152, CPP14Parser.RULE_trailingTypeSpecifierSeq);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1084;
            this.errorHandler.sync(this);
            alternative = 1;
            do {
                switch (alternative) {
                case 1:
                    {
                    {
                    this.state = 1083;
                    this.trailingTypeSpecifier();
                    }
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                this.state = 1086;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 110, this.context);
            } while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER);
            this.state = 1089;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 111, this.context) ) {
            case 1:
                {
                this.state = 1088;
                this.attributeSpecifierSeq();
                }
                break;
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
    public simpleTypeLengthModifier(): SimpleTypeLengthModifierContext {
        let localContext = new SimpleTypeLengthModifierContext(this.context, this.state);
        this.enterRule(localContext, 154, CPP14Parser.RULE_simpleTypeLengthModifier);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1091;
            _la = this.tokenStream.LA(1);
            if(!(_la === 47 || _la === 61)) {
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
    public simpleTypeSignednessModifier(): SimpleTypeSignednessModifierContext {
        let localContext = new SimpleTypeSignednessModifierContext(this.context, this.state);
        this.enterRule(localContext, 156, CPP14Parser.RULE_simpleTypeSignednessModifier);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1093;
            _la = this.tokenStream.LA(1);
            if(!(_la === 62 || _la === 79)) {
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
    public simpleTypeSpecifier(): SimpleTypeSpecifierContext {
        let localContext = new SimpleTypeSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 158, CPP14Parser.RULE_simpleTypeSpecifier);
        try {
            this.state = 1120;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 113, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1096;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 112, this.context) ) {
                case 1:
                    {
                    this.state = 1095;
                    this.nestedNameSpecifier(0);
                    }
                    break;
                }
                this.state = 1098;
                this.theTypeName();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1099;
                this.nestedNameSpecifier(0);
                this.state = 1100;
                this.match(CPP14Parser.Template);
                this.state = 1101;
                this.simpleTemplateId();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 1103;
                this.match(CPP14Parser.Char);
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 1104;
                this.match(CPP14Parser.Char16);
                }
                break;
            case 5:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 1105;
                this.match(CPP14Parser.Char32);
                }
                break;
            case 6:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 1106;
                this.match(CPP14Parser.Wchar);
                }
                break;
            case 7:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 1107;
                this.match(CPP14Parser.Bool);
                }
                break;
            case 8:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 1108;
                this.match(CPP14Parser.Short);
                }
                break;
            case 9:
                this.enterOuterAlt(localContext, 9);
                {
                this.state = 1109;
                this.match(CPP14Parser.Int);
                }
                break;
            case 10:
                this.enterOuterAlt(localContext, 10);
                {
                this.state = 1110;
                this.match(CPP14Parser.Long);
                }
                break;
            case 11:
                this.enterOuterAlt(localContext, 11);
                {
                this.state = 1111;
                this.match(CPP14Parser.Float);
                }
                break;
            case 12:
                this.enterOuterAlt(localContext, 12);
                {
                this.state = 1112;
                this.match(CPP14Parser.Signed);
                }
                break;
            case 13:
                this.enterOuterAlt(localContext, 13);
                {
                this.state = 1113;
                this.match(CPP14Parser.Unsigned);
                }
                break;
            case 14:
                this.enterOuterAlt(localContext, 14);
                {
                this.state = 1114;
                this.match(CPP14Parser.Float);
                }
                break;
            case 15:
                this.enterOuterAlt(localContext, 15);
                {
                this.state = 1115;
                this.match(CPP14Parser.Double);
                }
                break;
            case 16:
                this.enterOuterAlt(localContext, 16);
                {
                this.state = 1116;
                this.match(CPP14Parser.Void);
                }
                break;
            case 17:
                this.enterOuterAlt(localContext, 17);
                {
                this.state = 1117;
                this.match(CPP14Parser.Auto);
                }
                break;
            case 18:
                this.enterOuterAlt(localContext, 18);
                {
                this.state = 1118;
                this.decltypeSpecifier();
                }
                break;
            case 19:
                this.enterOuterAlt(localContext, 19);
                {
                this.state = 1119;
                this.typeofSpecifier();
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
    public theTypeName(): TheTypeNameContext {
        let localContext = new TheTypeNameContext(this.context, this.state);
        this.enterRule(localContext, 160, CPP14Parser.RULE_theTypeName);
        try {
            this.state = 1126;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 114, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1122;
                this.className();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1123;
                this.enumName();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 1124;
                this.typedefName();
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 1125;
                this.simpleTemplateId();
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
    public decltypeSpecifier(): DecltypeSpecifierContext {
        let localContext = new DecltypeSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 162, CPP14Parser.RULE_decltypeSpecifier);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1128;
            this.match(CPP14Parser.Decltype);
            this.state = 1129;
            this.match(CPP14Parser.LeftParen);
            this.state = 1132;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 115, this.context) ) {
            case 1:
                {
                this.state = 1130;
                this.expression();
                }
                break;
            case 2:
                {
                this.state = 1131;
                this.match(CPP14Parser.Auto);
                }
                break;
            }
            this.state = 1134;
            this.match(CPP14Parser.RightParen);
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
    public typeofSpecifier(): TypeofSpecifierContext {
        let localContext = new TypeofSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 164, CPP14Parser.RULE_typeofSpecifier);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1136;
            this.match(CPP14Parser.Typeof);
            this.state = 1137;
            this.match(CPP14Parser.LeftParen);
            this.state = 1140;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 116, this.context) ) {
            case 1:
                {
                this.state = 1138;
                this.theTypeId();
                }
                break;
            case 2:
                {
                this.state = 1139;
                this.expression();
                }
                break;
            }
            this.state = 1142;
            this.match(CPP14Parser.RightParen);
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
    public elaboratedTypeSpecifier(): ElaboratedTypeSpecifierContext {
        let localContext = new ElaboratedTypeSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 166, CPP14Parser.RULE_elaboratedTypeSpecifier);
        let _la: number;
        try {
            this.state = 1169;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.Class:
            case CPP14Parser.Struct:
            case CPP14Parser.Union:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1146;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case CPP14Parser.Class:
                case CPP14Parser.Struct:
                    {
                    this.state = 1144;
                    this.classKey();
                    }
                    break;
                case CPP14Parser.Union:
                    {
                    this.state = 1145;
                    this.match(CPP14Parser.Union);
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                this.state = 1162;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 121, this.context) ) {
                case 1:
                    {
                    this.state = 1149;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if (_la === 10 || _la === 88) {
                        {
                        this.state = 1148;
                        this.attributeSpecifierSeq();
                        }
                    }

                    this.state = 1152;
                    this.errorHandler.sync(this);
                    switch (this.interpreter.adaptivePredict(this.tokenStream, 119, this.context) ) {
                    case 1:
                        {
                        this.state = 1151;
                        this.nestedNameSpecifier(0);
                        }
                        break;
                    }
                    this.state = 1154;
                    this.match(CPP14Parser.Identifier);
                    }
                    break;
                case 2:
                    {
                    this.state = 1155;
                    this.simpleTemplateId();
                    }
                    break;
                case 3:
                    {
                    this.state = 1156;
                    this.nestedNameSpecifier(0);
                    this.state = 1158;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if (_la === 69) {
                        {
                        this.state = 1157;
                        this.match(CPP14Parser.Template);
                        }
                    }

                    this.state = 1160;
                    this.simpleTemplateId();
                    }
                    break;
                }
                }
                break;
            case CPP14Parser.Enum:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1164;
                this.match(CPP14Parser.Enum);
                this.state = 1166;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 122, this.context) ) {
                case 1:
                    {
                    this.state = 1165;
                    this.nestedNameSpecifier(0);
                    }
                    break;
                }
                this.state = 1168;
                this.match(CPP14Parser.Identifier);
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
    public enumName(): EnumNameContext {
        let localContext = new EnumNameContext(this.context, this.state);
        this.enterRule(localContext, 168, CPP14Parser.RULE_enumName);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1171;
            this.match(CPP14Parser.Identifier);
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
        this.enterRule(localContext, 170, CPP14Parser.RULE_enumSpecifier);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1173;
            this.enumHead();
            this.state = 1174;
            this.match(CPP14Parser.LeftBrace);
            this.state = 1179;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 133) {
                {
                this.state = 1175;
                this.enumeratorList();
                this.state = 1177;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 123) {
                    {
                    this.state = 1176;
                    this.match(CPP14Parser.Comma);
                    }
                }

                }
            }

            this.state = 1181;
            this.match(CPP14Parser.RightBrace);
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
    public enumHead(): EnumHeadContext {
        let localContext = new EnumHeadContext(this.context, this.state);
        this.enterRule(localContext, 172, CPP14Parser.RULE_enumHead);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1183;
            this.enumkey();
            this.state = 1185;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 10 || _la === 88) {
                {
                this.state = 1184;
                this.attributeSpecifierSeq();
                }
            }

            this.state = 1191;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 26 || _la === 128 || _la === 133) {
                {
                this.state = 1188;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 127, this.context) ) {
                case 1:
                    {
                    this.state = 1187;
                    this.nestedNameSpecifier(0);
                    }
                    break;
                }
                this.state = 1190;
                this.match(CPP14Parser.Identifier);
                }
            }

            this.state = 1194;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 127) {
                {
                this.state = 1193;
                this.enumbase();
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
    public opaqueEnumDeclaration(): OpaqueEnumDeclarationContext {
        let localContext = new OpaqueEnumDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 174, CPP14Parser.RULE_opaqueEnumDeclaration);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1196;
            this.enumkey();
            this.state = 1198;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 10 || _la === 88) {
                {
                this.state = 1197;
                this.attributeSpecifierSeq();
                }
            }

            this.state = 1200;
            this.match(CPP14Parser.Identifier);
            this.state = 1202;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 127) {
                {
                this.state = 1201;
                this.enumbase();
                }
            }

            this.state = 1204;
            this.match(CPP14Parser.Semi);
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
    public enumkey(): EnumkeyContext {
        let localContext = new EnumkeyContext(this.context, this.state);
        this.enterRule(localContext, 176, CPP14Parser.RULE_enumkey);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1206;
            this.match(CPP14Parser.Enum);
            this.state = 1208;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 21 || _la === 67) {
                {
                this.state = 1207;
                _la = this.tokenStream.LA(1);
                if(!(_la === 21 || _la === 67)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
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
    public enumbase(): EnumbaseContext {
        let localContext = new EnumbaseContext(this.context, this.state);
        this.enterRule(localContext, 178, CPP14Parser.RULE_enumbase);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1210;
            this.match(CPP14Parser.Colon);
            this.state = 1211;
            this.typeSpecifierSeq();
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
        this.enterRule(localContext, 180, CPP14Parser.RULE_enumeratorList);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1213;
            this.enumeratorDefinition();
            this.state = 1218;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 133, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 1214;
                    this.match(CPP14Parser.Comma);
                    this.state = 1215;
                    this.enumeratorDefinition();
                    }
                    }
                }
                this.state = 1220;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 133, this.context);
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
    public enumeratorDefinition(): EnumeratorDefinitionContext {
        let localContext = new EnumeratorDefinitionContext(this.context, this.state);
        this.enterRule(localContext, 182, CPP14Parser.RULE_enumeratorDefinition);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1221;
            this.enumerator();
            this.state = 1224;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 102) {
                {
                this.state = 1222;
                this.match(CPP14Parser.Assign);
                this.state = 1223;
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
    public enumerator(): EnumeratorContext {
        let localContext = new EnumeratorContext(this.context, this.state);
        this.enterRule(localContext, 184, CPP14Parser.RULE_enumerator);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1226;
            this.match(CPP14Parser.Identifier);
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
    public namespaceName(): NamespaceNameContext {
        let localContext = new NamespaceNameContext(this.context, this.state);
        this.enterRule(localContext, 186, CPP14Parser.RULE_namespaceName);
        try {
            this.state = 1230;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 135, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1228;
                this.originalNamespaceName();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1229;
                this.namespaceAlias();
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
    public originalNamespaceName(): OriginalNamespaceNameContext {
        let localContext = new OriginalNamespaceNameContext(this.context, this.state);
        this.enterRule(localContext, 188, CPP14Parser.RULE_originalNamespaceName);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1232;
            this.match(CPP14Parser.Identifier);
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
    public namespaceDefinition(): NamespaceDefinitionContext {
        let localContext = new NamespaceDefinitionContext(this.context, this.state);
        this.enterRule(localContext, 190, CPP14Parser.RULE_namespaceDefinition);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1235;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 45) {
                {
                this.state = 1234;
                this.match(CPP14Parser.Inline);
                }
            }

            this.state = 1237;
            this.match(CPP14Parser.Namespace);
            this.state = 1240;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 137, this.context) ) {
            case 1:
                {
                this.state = 1238;
                this.match(CPP14Parser.Identifier);
                }
                break;
            case 2:
                {
                this.state = 1239;
                this.originalNamespaceName();
                }
                break;
            }
            this.state = 1242;
            this.match(CPP14Parser.LeftBrace);
            this.state = 1244;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 10)) & ~0x1F) === 0 && ((1 << (_la - 10)) & 1260601117) !== 0) || ((((_la - 42)) & ~0x1F) === 0 && ((1 << (_la - 42)) & 718866681) !== 0) || ((((_la - 75)) & ~0x1F) === 0 && ((1 << (_la - 75)) & 42478589) !== 0) || ((((_la - 119)) & ~0x1F) === 0 && ((1 << (_la - 119)) & 26113) !== 0)) {
                {
                this.state = 1243;
                localContext._namespaceBody = this.declarationseq();
                }
            }

            this.state = 1246;
            this.match(CPP14Parser.RightBrace);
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
    public namespaceAlias(): NamespaceAliasContext {
        let localContext = new NamespaceAliasContext(this.context, this.state);
        this.enterRule(localContext, 192, CPP14Parser.RULE_namespaceAlias);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1248;
            this.match(CPP14Parser.Identifier);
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
    public namespaceAliasDefinition(): NamespaceAliasDefinitionContext {
        let localContext = new NamespaceAliasDefinitionContext(this.context, this.state);
        this.enterRule(localContext, 194, CPP14Parser.RULE_namespaceAliasDefinition);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1250;
            this.match(CPP14Parser.Namespace);
            this.state = 1251;
            this.match(CPP14Parser.Identifier);
            this.state = 1252;
            this.match(CPP14Parser.Assign);
            this.state = 1253;
            this.qualifiednamespacespecifier();
            this.state = 1254;
            this.match(CPP14Parser.Semi);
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
    public qualifiednamespacespecifier(): QualifiednamespacespecifierContext {
        let localContext = new QualifiednamespacespecifierContext(this.context, this.state);
        this.enterRule(localContext, 196, CPP14Parser.RULE_qualifiednamespacespecifier);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1257;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 139, this.context) ) {
            case 1:
                {
                this.state = 1256;
                this.nestedNameSpecifier(0);
                }
                break;
            }
            this.state = 1259;
            this.namespaceName();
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
    public usingDeclaration(): UsingDeclarationContext {
        let localContext = new UsingDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 198, CPP14Parser.RULE_usingDeclaration);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1261;
            this.match(CPP14Parser.Using);
            this.state = 1267;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 141, this.context) ) {
            case 1:
                {
                this.state = 1263;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 77) {
                    {
                    this.state = 1262;
                    this.match(CPP14Parser.Typename_);
                    }
                }

                this.state = 1265;
                this.nestedNameSpecifier(0);
                }
                break;
            case 2:
                {
                this.state = 1266;
                this.match(CPP14Parser.Doublecolon);
                }
                break;
            }
            this.state = 1269;
            this.unqualifiedId();
            this.state = 1270;
            this.match(CPP14Parser.Semi);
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
    public usingDirective(): UsingDirectiveContext {
        let localContext = new UsingDirectiveContext(this.context, this.state);
        this.enterRule(localContext, 200, CPP14Parser.RULE_usingDirective);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1273;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 10 || _la === 88) {
                {
                this.state = 1272;
                this.attributeSpecifierSeq();
                }
            }

            this.state = 1275;
            this.match(CPP14Parser.Using);
            this.state = 1276;
            this.match(CPP14Parser.Namespace);
            this.state = 1278;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 143, this.context) ) {
            case 1:
                {
                this.state = 1277;
                this.nestedNameSpecifier(0);
                }
                break;
            }
            this.state = 1280;
            this.namespaceName();
            this.state = 1281;
            this.match(CPP14Parser.Semi);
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
    public asmDefinition(): AsmDefinitionContext {
        let localContext = new AsmDefinitionContext(this.context, this.state);
        this.enterRule(localContext, 202, CPP14Parser.RULE_asmDefinition);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1283;
            this.match(CPP14Parser.Asm);
            this.state = 1284;
            this.match(CPP14Parser.LeftParen);
            this.state = 1285;
            this.match(CPP14Parser.StringLiteral);
            this.state = 1286;
            this.match(CPP14Parser.RightParen);
            this.state = 1287;
            this.match(CPP14Parser.Semi);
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
    public linkageSpecification(): LinkageSpecificationContext {
        let localContext = new LinkageSpecificationContext(this.context, this.state);
        this.enterRule(localContext, 204, CPP14Parser.RULE_linkageSpecification);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1289;
            this.match(CPP14Parser.Extern);
            this.state = 1290;
            this.match(CPP14Parser.StringLiteral);
            this.state = 1297;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.LeftBrace:
                {
                this.state = 1291;
                this.match(CPP14Parser.LeftBrace);
                this.state = 1293;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 10)) & ~0x1F) === 0 && ((1 << (_la - 10)) & 1260601117) !== 0) || ((((_la - 42)) & ~0x1F) === 0 && ((1 << (_la - 42)) & 718866681) !== 0) || ((((_la - 75)) & ~0x1F) === 0 && ((1 << (_la - 75)) & 42478589) !== 0) || ((((_la - 119)) & ~0x1F) === 0 && ((1 << (_la - 119)) & 26113) !== 0)) {
                    {
                    this.state = 1292;
                    this.declarationseq();
                    }
                }

                this.state = 1295;
                this.match(CPP14Parser.RightBrace);
                }
                break;
            case CPP14Parser.Alignas:
            case CPP14Parser.Asm:
            case CPP14Parser.Auto:
            case CPP14Parser.Bool:
            case CPP14Parser.Char:
            case CPP14Parser.Char16:
            case CPP14Parser.Char32:
            case CPP14Parser.Class:
            case CPP14Parser.Const:
            case CPP14Parser.Constexpr:
            case CPP14Parser.Decltype:
            case CPP14Parser.Typeof:
            case CPP14Parser.Double:
            case CPP14Parser.Enum:
            case CPP14Parser.Explicit:
            case CPP14Parser.Extern:
            case CPP14Parser.Float:
            case CPP14Parser.Friend:
            case CPP14Parser.Inline:
            case CPP14Parser.Int:
            case CPP14Parser.Long:
            case CPP14Parser.Mutable:
            case CPP14Parser.Namespace:
            case CPP14Parser.Operator:
            case CPP14Parser.Register:
            case CPP14Parser.Short:
            case CPP14Parser.Signed:
            case CPP14Parser.Static:
            case CPP14Parser.Static_assert:
            case CPP14Parser.Struct:
            case CPP14Parser.Template:
            case CPP14Parser.Thread_local:
            case CPP14Parser.Typedef:
            case CPP14Parser.Typename_:
            case CPP14Parser.Union:
            case CPP14Parser.Unsigned:
            case CPP14Parser.Using:
            case CPP14Parser.Virtual:
            case CPP14Parser.Void:
            case CPP14Parser.Volatile:
            case CPP14Parser.Wchar:
            case CPP14Parser.LeftParen:
            case CPP14Parser.LeftBracket:
            case CPP14Parser.Star:
            case CPP14Parser.And:
            case CPP14Parser.Tilde:
            case CPP14Parser.AndAnd:
            case CPP14Parser.Doublecolon:
            case CPP14Parser.Semi:
            case CPP14Parser.Ellipsis:
            case CPP14Parser.Identifier:
                {
                this.state = 1296;
                this.declaration();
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
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext {
        let localContext = new AttributeSpecifierSeqContext(this.context, this.state);
        this.enterRule(localContext, 206, CPP14Parser.RULE_attributeSpecifierSeq);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1300;
            this.errorHandler.sync(this);
            alternative = 1;
            do {
                switch (alternative) {
                case 1:
                    {
                    {
                    this.state = 1299;
                    this.attributeSpecifier();
                    }
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                this.state = 1302;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 146, this.context);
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
    public attributeSpecifier(): AttributeSpecifierContext {
        let localContext = new AttributeSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 208, CPP14Parser.RULE_attributeSpecifier);
        let _la: number;
        try {
            this.state = 1312;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.LeftBracket:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1304;
                this.match(CPP14Parser.LeftBracket);
                this.state = 1305;
                this.match(CPP14Parser.LeftBracket);
                this.state = 1307;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 133) {
                    {
                    this.state = 1306;
                    this.attributeList();
                    }
                }

                this.state = 1309;
                this.match(CPP14Parser.RightBracket);
                this.state = 1310;
                this.match(CPP14Parser.RightBracket);
                }
                break;
            case CPP14Parser.Alignas:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1311;
                this.alignmentspecifier();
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
    public alignmentspecifier(): AlignmentspecifierContext {
        let localContext = new AlignmentspecifierContext(this.context, this.state);
        this.enterRule(localContext, 210, CPP14Parser.RULE_alignmentspecifier);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1314;
            this.match(CPP14Parser.Alignas);
            this.state = 1315;
            this.match(CPP14Parser.LeftParen);
            this.state = 1318;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 149, this.context) ) {
            case 1:
                {
                this.state = 1316;
                this.theTypeId();
                }
                break;
            case 2:
                {
                this.state = 1317;
                this.constantExpression();
                }
                break;
            }
            this.state = 1321;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 132) {
                {
                this.state = 1320;
                this.match(CPP14Parser.Ellipsis);
                }
            }

            this.state = 1323;
            this.match(CPP14Parser.RightParen);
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
    public attributeList(): AttributeListContext {
        let localContext = new AttributeListContext(this.context, this.state);
        this.enterRule(localContext, 212, CPP14Parser.RULE_attributeList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1325;
            this.attribute();
            this.state = 1330;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 123) {
                {
                {
                this.state = 1326;
                this.match(CPP14Parser.Comma);
                this.state = 1327;
                this.attribute();
                }
                }
                this.state = 1332;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 1334;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 132) {
                {
                this.state = 1333;
                this.match(CPP14Parser.Ellipsis);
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
    public attribute(): AttributeContext {
        let localContext = new AttributeContext(this.context, this.state);
        this.enterRule(localContext, 214, CPP14Parser.RULE_attribute);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1339;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 153, this.context) ) {
            case 1:
                {
                this.state = 1336;
                this.attributeNamespace();
                this.state = 1337;
                this.match(CPP14Parser.Doublecolon);
                }
                break;
            }
            this.state = 1341;
            this.match(CPP14Parser.Identifier);
            this.state = 1343;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 86) {
                {
                this.state = 1342;
                this.attributeArgumentClause();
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
    public attributeNamespace(): AttributeNamespaceContext {
        let localContext = new AttributeNamespaceContext(this.context, this.state);
        this.enterRule(localContext, 216, CPP14Parser.RULE_attributeNamespace);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1345;
            this.match(CPP14Parser.Identifier);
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
    public attributeArgumentClause(): AttributeArgumentClauseContext {
        let localContext = new AttributeArgumentClauseContext(this.context, this.state);
        this.enterRule(localContext, 218, CPP14Parser.RULE_attributeArgumentClause);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1347;
            this.match(CPP14Parser.LeftParen);
            this.state = 1349;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4294967294) !== 0) || ((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 4294967295) !== 0) || ((((_la - 64)) & ~0x1F) === 0 && ((1 << (_la - 64)) & 4118806527) !== 0) || ((((_la - 96)) & ~0x1F) === 0 && ((1 << (_la - 96)) & 4294967295) !== 0) || ((((_la - 128)) & ~0x1F) === 0 && ((1 << (_la - 128)) & 524287) !== 0)) {
                {
                this.state = 1348;
                this.balancedTokenSeq();
                }
            }

            this.state = 1351;
            this.match(CPP14Parser.RightParen);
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
    public balancedTokenSeq(): BalancedTokenSeqContext {
        let localContext = new BalancedTokenSeqContext(this.context, this.state);
        this.enterRule(localContext, 220, CPP14Parser.RULE_balancedTokenSeq);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1354;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 1353;
                this.balancedtoken();
                }
                }
                this.state = 1356;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4294967294) !== 0) || ((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 4294967295) !== 0) || ((((_la - 64)) & ~0x1F) === 0 && ((1 << (_la - 64)) & 4118806527) !== 0) || ((((_la - 96)) & ~0x1F) === 0 && ((1 << (_la - 96)) & 4294967295) !== 0) || ((((_la - 128)) & ~0x1F) === 0 && ((1 << (_la - 128)) & 524287) !== 0));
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
    public balancedtoken(): BalancedtokenContext {
        let localContext = new BalancedtokenContext(this.context, this.state);
        this.enterRule(localContext, 222, CPP14Parser.RULE_balancedtoken);
        let _la: number;
        try {
            let alternative: number;
            this.state = 1375;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.LeftParen:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1358;
                this.match(CPP14Parser.LeftParen);
                this.state = 1359;
                this.balancedTokenSeq();
                this.state = 1360;
                this.match(CPP14Parser.RightParen);
                }
                break;
            case CPP14Parser.LeftBracket:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1362;
                this.match(CPP14Parser.LeftBracket);
                this.state = 1363;
                this.balancedTokenSeq();
                this.state = 1364;
                this.match(CPP14Parser.RightBracket);
                }
                break;
            case CPP14Parser.LeftBrace:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 1366;
                this.match(CPP14Parser.LeftBrace);
                this.state = 1367;
                this.balancedTokenSeq();
                this.state = 1368;
                this.match(CPP14Parser.RightBrace);
                }
                break;
            case CPP14Parser.IntegerLiteral:
            case CPP14Parser.CharacterLiteral:
            case CPP14Parser.FloatingLiteral:
            case CPP14Parser.StringLiteral:
            case CPP14Parser.BooleanLiteral:
            case CPP14Parser.PointerLiteral:
            case CPP14Parser.UserDefinedLiteral:
            case CPP14Parser.MultiLineMacro:
            case CPP14Parser.Directive:
            case CPP14Parser.Alignas:
            case CPP14Parser.Alignof:
            case CPP14Parser.Asm:
            case CPP14Parser.Auto:
            case CPP14Parser.Bool:
            case CPP14Parser.Break:
            case CPP14Parser.Case:
            case CPP14Parser.Catch:
            case CPP14Parser.Char:
            case CPP14Parser.Char16:
            case CPP14Parser.Char32:
            case CPP14Parser.Class:
            case CPP14Parser.Const:
            case CPP14Parser.Constexpr:
            case CPP14Parser.Const_cast:
            case CPP14Parser.Continue:
            case CPP14Parser.Decltype:
            case CPP14Parser.Typeof:
            case CPP14Parser.Default:
            case CPP14Parser.Delete:
            case CPP14Parser.Do:
            case CPP14Parser.Double:
            case CPP14Parser.Dynamic_cast:
            case CPP14Parser.Else:
            case CPP14Parser.Enum:
            case CPP14Parser.Explicit:
            case CPP14Parser.Export:
            case CPP14Parser.Extern:
            case CPP14Parser.False_:
            case CPP14Parser.Final:
            case CPP14Parser.Float:
            case CPP14Parser.For:
            case CPP14Parser.Friend:
            case CPP14Parser.Goto:
            case CPP14Parser.If:
            case CPP14Parser.Inline:
            case CPP14Parser.Int:
            case CPP14Parser.Long:
            case CPP14Parser.Mutable:
            case CPP14Parser.Namespace:
            case CPP14Parser.New:
            case CPP14Parser.Noexcept:
            case CPP14Parser.Nullptr:
            case CPP14Parser.Operator:
            case CPP14Parser.Override:
            case CPP14Parser.Private:
            case CPP14Parser.Protected:
            case CPP14Parser.Public:
            case CPP14Parser.Register:
            case CPP14Parser.Reinterpret_cast:
            case CPP14Parser.Return:
            case CPP14Parser.Short:
            case CPP14Parser.Signed:
            case CPP14Parser.Sizeof:
            case CPP14Parser.Static:
            case CPP14Parser.Static_assert:
            case CPP14Parser.Static_cast:
            case CPP14Parser.Struct:
            case CPP14Parser.Switch:
            case CPP14Parser.Template:
            case CPP14Parser.This:
            case CPP14Parser.Thread_local:
            case CPP14Parser.Throw:
            case CPP14Parser.True_:
            case CPP14Parser.Try:
            case CPP14Parser.Typedef:
            case CPP14Parser.Typeid_:
            case CPP14Parser.Typename_:
            case CPP14Parser.Union:
            case CPP14Parser.Unsigned:
            case CPP14Parser.Using:
            case CPP14Parser.Virtual:
            case CPP14Parser.Void:
            case CPP14Parser.Volatile:
            case CPP14Parser.Wchar:
            case CPP14Parser.While:
            case CPP14Parser.Plus:
            case CPP14Parser.Minus:
            case CPP14Parser.Star:
            case CPP14Parser.Div:
            case CPP14Parser.Mod:
            case CPP14Parser.Caret:
            case CPP14Parser.And:
            case CPP14Parser.Or:
            case CPP14Parser.Tilde:
            case CPP14Parser.Not:
            case CPP14Parser.Assign:
            case CPP14Parser.Less:
            case CPP14Parser.Greater:
            case CPP14Parser.PlusAssign:
            case CPP14Parser.MinusAssign:
            case CPP14Parser.StarAssign:
            case CPP14Parser.DivAssign:
            case CPP14Parser.ModAssign:
            case CPP14Parser.XorAssign:
            case CPP14Parser.AndAssign:
            case CPP14Parser.OrAssign:
            case CPP14Parser.LeftShiftAssign:
            case CPP14Parser.RightShiftAssign:
            case CPP14Parser.Equal:
            case CPP14Parser.NotEqual:
            case CPP14Parser.LessEqual:
            case CPP14Parser.GreaterEqual:
            case CPP14Parser.AndAnd:
            case CPP14Parser.OrOr:
            case CPP14Parser.PlusPlus:
            case CPP14Parser.MinusMinus:
            case CPP14Parser.Comma:
            case CPP14Parser.ArrowStar:
            case CPP14Parser.Arrow:
            case CPP14Parser.Question:
            case CPP14Parser.Colon:
            case CPP14Parser.Doublecolon:
            case CPP14Parser.Semi:
            case CPP14Parser.Dot:
            case CPP14Parser.DotStar:
            case CPP14Parser.Ellipsis:
            case CPP14Parser.Identifier:
            case CPP14Parser.DecimalLiteral:
            case CPP14Parser.OctalLiteral:
            case CPP14Parser.HexadecimalLiteral:
            case CPP14Parser.BinaryLiteral:
            case CPP14Parser.Integersuffix:
            case CPP14Parser.UserDefinedIntegerLiteral:
            case CPP14Parser.UserDefinedFloatingLiteral:
            case CPP14Parser.UserDefinedStringLiteral:
            case CPP14Parser.UserDefinedCharacterLiteral:
            case CPP14Parser.Whitespace:
            case CPP14Parser.Newline:
            case CPP14Parser.BlockComment:
            case CPP14Parser.LineComment:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 1371;
                this.errorHandler.sync(this);
                alternative = 1;
                do {
                    switch (alternative) {
                    case 1:
                        {
                        {
                        this.state = 1370;
                        _la = this.tokenStream.LA(1);
                        if(_la<=0 || ((((_la - 86)) & ~0x1F) === 0 && ((1 << (_la - 86)) & 63) !== 0)) {
                        this.errorHandler.recoverInline(this);
                        }
                        else {
                            this.errorHandler.reportMatch(this);
                            this.consume();
                        }
                        }
                        }
                        break;
                    default:
                        throw new antlr.NoViableAltException(this);
                    }
                    this.state = 1373;
                    this.errorHandler.sync(this);
                    alternative = this.interpreter.adaptivePredict(this.tokenStream, 157, this.context);
                } while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER);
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
    public initDeclaratorList(): InitDeclaratorListContext {
        let localContext = new InitDeclaratorListContext(this.context, this.state);
        this.enterRule(localContext, 224, CPP14Parser.RULE_initDeclaratorList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1377;
            this.initDeclarator();
            this.state = 1382;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 123) {
                {
                {
                this.state = 1378;
                this.match(CPP14Parser.Comma);
                this.state = 1379;
                this.initDeclarator();
                }
                }
                this.state = 1384;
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
        this.enterRule(localContext, 226, CPP14Parser.RULE_initDeclarator);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1385;
            this.declarator();
            this.state = 1387;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 86)) & ~0x1F) === 0 && ((1 << (_la - 86)) & 65553) !== 0)) {
                {
                this.state = 1386;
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
    public declarator(): DeclaratorContext {
        let localContext = new DeclaratorContext(this.context, this.state);
        this.enterRule(localContext, 228, CPP14Parser.RULE_declarator);
        try {
            this.state = 1394;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 161, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1389;
                this.pointerDeclarator();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1390;
                this.noPointerDeclarator(0);
                this.state = 1391;
                this.parametersAndQualifiers();
                this.state = 1392;
                this.trailingReturnType();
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
    public pointerDeclarator(): PointerDeclaratorContext {
        let localContext = new PointerDeclaratorContext(this.context, this.state);
        this.enterRule(localContext, 230, CPP14Parser.RULE_pointerDeclarator);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1402;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 163, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 1396;
                    this.pointerOperator();
                    this.state = 1398;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if (_la === 22) {
                        {
                        this.state = 1397;
                        this.match(CPP14Parser.Const);
                        }
                    }

                    }
                    }
                }
                this.state = 1404;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 163, this.context);
            }
            this.state = 1405;
            this.noPointerDeclarator(0);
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

    public noPointerDeclarator(): NoPointerDeclaratorContext;
    public noPointerDeclarator(_p: number): NoPointerDeclaratorContext;
    public noPointerDeclarator(_p?: number): NoPointerDeclaratorContext {
        if (_p === undefined) {
            _p = 0;
        }

        let parentContext = this.context;
        let parentState = this.state;
        let localContext = new NoPointerDeclaratorContext(this.context, parentState);
        let previousContext = localContext;
        let _startState = 232;
        this.enterRecursionRule(localContext, 232, CPP14Parser.RULE_noPointerDeclarator, _p);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1416;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.Decltype:
            case CPP14Parser.Operator:
            case CPP14Parser.Tilde:
            case CPP14Parser.Doublecolon:
            case CPP14Parser.Ellipsis:
            case CPP14Parser.Identifier:
                {
                this.state = 1408;
                this.declaratorid();
                this.state = 1410;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 164, this.context) ) {
                case 1:
                    {
                    this.state = 1409;
                    this.attributeSpecifierSeq();
                    }
                    break;
                }
                }
                break;
            case CPP14Parser.LeftParen:
                {
                this.state = 1412;
                this.match(CPP14Parser.LeftParen);
                this.state = 1413;
                this.pointerDeclarator();
                this.state = 1414;
                this.match(CPP14Parser.RightParen);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
            this.context!.stop = this.tokenStream.LT(-1);
            this.state = 1432;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 169, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    if (this.parseListeners != null) {
                        this.triggerExitRuleEvent();
                    }
                    previousContext = localContext;
                    {
                    {
                    localContext = new NoPointerDeclaratorContext(parentContext, parentState);
                    this.pushNewRecursionContext(localContext, _startState, CPP14Parser.RULE_noPointerDeclarator);
                    this.state = 1418;
                    if (!(this.precpred(this.context, 2))) {
                        throw this.createFailedPredicateException("this.precpred(this.context, 2)");
                    }
                    this.state = 1428;
                    this.errorHandler.sync(this);
                    switch (this.tokenStream.LA(1)) {
                    case CPP14Parser.LeftParen:
                        {
                        this.state = 1419;
                        this.parametersAndQualifiers();
                        }
                        break;
                    case CPP14Parser.LeftBracket:
                        {
                        this.state = 1420;
                        this.match(CPP14Parser.LeftBracket);
                        this.state = 1422;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        if (((((_la - 1)) & ~0x1F) === 0 && ((1 << (_la - 1)) & 3599643775) !== 0) || ((((_la - 40)) & ~0x1F) === 0 && ((1 << (_la - 40)) & 1156066497) !== 0) || ((((_la - 76)) & ~0x1F) === 0 && ((1 << (_la - 76)) & 63378763) !== 0) || ((((_la - 121)) & ~0x1F) === 0 && ((1 << (_la - 121)) & 4227) !== 0)) {
                            {
                            this.state = 1421;
                            this.constantExpression();
                            }
                        }

                        this.state = 1424;
                        this.match(CPP14Parser.RightBracket);
                        this.state = 1426;
                        this.errorHandler.sync(this);
                        switch (this.interpreter.adaptivePredict(this.tokenStream, 167, this.context) ) {
                        case 1:
                            {
                            this.state = 1425;
                            this.attributeSpecifierSeq();
                            }
                            break;
                        }
                        }
                        break;
                    default:
                        throw new antlr.NoViableAltException(this);
                    }
                    }
                    }
                }
                this.state = 1434;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 169, this.context);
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
    public parametersAndQualifiers(): ParametersAndQualifiersContext {
        let localContext = new ParametersAndQualifiersContext(this.context, this.state);
        this.enterRule(localContext, 234, CPP14Parser.RULE_parametersAndQualifiers);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1435;
            this.match(CPP14Parser.LeftParen);
            this.state = 1437;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 2365350912) !== 0) || ((((_la - 34)) & ~0x1F) === 0 && ((1 << (_la - 34)) & 1493203275) !== 0) || ((((_la - 67)) & ~0x1F) === 0 && ((1 << (_la - 67)) & 2350353) !== 0) || _la === 128 || _la === 133) {
                {
                this.state = 1436;
                this.parameterDeclarationClause();
                }
            }

            this.state = 1439;
            this.match(CPP14Parser.RightParen);
            this.state = 1441;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 171, this.context) ) {
            case 1:
                {
                this.state = 1440;
                this.cvqualifierseq();
                }
                break;
            }
            this.state = 1444;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 172, this.context) ) {
            case 1:
                {
                this.state = 1443;
                this.refqualifier();
                }
                break;
            }
            this.state = 1447;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 173, this.context) ) {
            case 1:
                {
                this.state = 1446;
                this.exceptionSpecification();
                }
                break;
            }
            this.state = 1450;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 174, this.context) ) {
            case 1:
                {
                this.state = 1449;
                this.attributeSpecifierSeq();
                }
                break;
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
    public trailingReturnType(): TrailingReturnTypeContext {
        let localContext = new TrailingReturnTypeContext(this.context, this.state);
        this.enterRule(localContext, 236, CPP14Parser.RULE_trailingReturnType);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1452;
            this.match(CPP14Parser.Arrow);
            this.state = 1453;
            this.trailingTypeSpecifierSeq();
            this.state = 1455;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 175, this.context) ) {
            case 1:
                {
                this.state = 1454;
                this.abstractDeclarator();
                }
                break;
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
    public pointerOperator(): PointerOperatorContext {
        let localContext = new PointerOperatorContext(this.context, this.state);
        this.enterRule(localContext, 238, CPP14Parser.RULE_pointerOperator);
        let _la: number;
        try {
            this.state = 1471;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.And:
            case CPP14Parser.AndAnd:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1457;
                _la = this.tokenStream.LA(1);
                if(!(_la === 98 || _la === 119)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 1459;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 176, this.context) ) {
                case 1:
                    {
                    this.state = 1458;
                    this.attributeSpecifierSeq();
                    }
                    break;
                }
                }
                break;
            case CPP14Parser.Decltype:
            case CPP14Parser.Star:
            case CPP14Parser.Doublecolon:
            case CPP14Parser.Identifier:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1462;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 26 || _la === 128 || _la === 133) {
                    {
                    this.state = 1461;
                    this.nestedNameSpecifier(0);
                    }
                }

                this.state = 1464;
                this.match(CPP14Parser.Star);
                this.state = 1466;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 178, this.context) ) {
                case 1:
                    {
                    this.state = 1465;
                    this.attributeSpecifierSeq();
                    }
                    break;
                }
                this.state = 1469;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 179, this.context) ) {
                case 1:
                    {
                    this.state = 1468;
                    this.cvqualifierseq();
                    }
                    break;
                }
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
    public cvqualifierseq(): CvqualifierseqContext {
        let localContext = new CvqualifierseqContext(this.context, this.state);
        this.enterRule(localContext, 240, CPP14Parser.RULE_cvqualifierseq);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1474;
            this.errorHandler.sync(this);
            alternative = 1;
            do {
                switch (alternative) {
                case 1:
                    {
                    {
                    this.state = 1473;
                    this.cvQualifier();
                    }
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                this.state = 1476;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 181, this.context);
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
    public cvQualifier(): CvQualifierContext {
        let localContext = new CvQualifierContext(this.context, this.state);
        this.enterRule(localContext, 242, CPP14Parser.RULE_cvQualifier);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1478;
            _la = this.tokenStream.LA(1);
            if(!(_la === 22 || _la === 83)) {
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
    public refqualifier(): RefqualifierContext {
        let localContext = new RefqualifierContext(this.context, this.state);
        this.enterRule(localContext, 244, CPP14Parser.RULE_refqualifier);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1480;
            _la = this.tokenStream.LA(1);
            if(!(_la === 98 || _la === 119)) {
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
    public declaratorid(): DeclaratoridContext {
        let localContext = new DeclaratoridContext(this.context, this.state);
        this.enterRule(localContext, 246, CPP14Parser.RULE_declaratorid);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1483;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 132) {
                {
                this.state = 1482;
                this.match(CPP14Parser.Ellipsis);
                }
            }

            this.state = 1485;
            this.idExpression();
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
    public theTypeId(): TheTypeIdContext {
        let localContext = new TheTypeIdContext(this.context, this.state);
        this.enterRule(localContext, 248, CPP14Parser.RULE_theTypeId);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1487;
            this.typeSpecifierSeq();
            this.state = 1489;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 183, this.context) ) {
            case 1:
                {
                this.state = 1488;
                this.abstractDeclarator();
                }
                break;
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
        this.enterRule(localContext, 250, CPP14Parser.RULE_abstractDeclarator);
        try {
            this.state = 1499;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 185, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1491;
                this.pointerAbstractDeclarator();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1493;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 184, this.context) ) {
                case 1:
                    {
                    this.state = 1492;
                    this.noPointerAbstractDeclarator();
                    }
                    break;
                }
                this.state = 1495;
                this.parametersAndQualifiers();
                this.state = 1496;
                this.trailingReturnType();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 1498;
                this.abstractPackDeclarator();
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
    public pointerAbstractDeclarator(): PointerAbstractDeclaratorContext {
        let localContext = new PointerAbstractDeclaratorContext(this.context, this.state);
        this.enterRule(localContext, 252, CPP14Parser.RULE_pointerAbstractDeclarator);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1504;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 186, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 1501;
                    this.pointerOperator();
                    }
                    }
                }
                this.state = 1506;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 186, this.context);
            }
            this.state = 1509;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.LeftParen:
            case CPP14Parser.LeftBracket:
                {
                this.state = 1507;
                this.noPointerAbstractDeclarator();
                }
                break;
            case CPP14Parser.Decltype:
            case CPP14Parser.Star:
            case CPP14Parser.And:
            case CPP14Parser.AndAnd:
            case CPP14Parser.Doublecolon:
            case CPP14Parser.Identifier:
                {
                this.state = 1508;
                this.pointerOperator();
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
    public noPointerAbstractDeclarator(): NoPointerAbstractDeclaratorContext {
        let localContext = new NoPointerAbstractDeclaratorContext(this.context, this.state);
        this.enterRule(localContext, 254, CPP14Parser.RULE_noPointerAbstractDeclarator);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1524;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 190, this.context) ) {
            case 1:
                {
                this.state = 1511;
                this.parametersAndQualifiers();
                }
                break;
            case 2:
                {
                this.state = 1512;
                this.match(CPP14Parser.LeftBracket);
                this.state = 1514;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 1)) & ~0x1F) === 0 && ((1 << (_la - 1)) & 3599643775) !== 0) || ((((_la - 40)) & ~0x1F) === 0 && ((1 << (_la - 40)) & 1156066497) !== 0) || ((((_la - 76)) & ~0x1F) === 0 && ((1 << (_la - 76)) & 63378763) !== 0) || ((((_la - 121)) & ~0x1F) === 0 && ((1 << (_la - 121)) & 4227) !== 0)) {
                    {
                    this.state = 1513;
                    this.constantExpression();
                    }
                }

                this.state = 1516;
                this.match(CPP14Parser.RightBracket);
                this.state = 1518;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 189, this.context) ) {
                case 1:
                    {
                    this.state = 1517;
                    this.attributeSpecifierSeq();
                    }
                    break;
                }
                }
                break;
            case 3:
                {
                this.state = 1520;
                this.match(CPP14Parser.LeftParen);
                this.state = 1521;
                this.pointerAbstractDeclarator();
                this.state = 1522;
                this.match(CPP14Parser.RightParen);
                }
                break;
            }
            this.state = 1537;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 194, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    this.state = 1535;
                    this.errorHandler.sync(this);
                    switch (this.tokenStream.LA(1)) {
                    case CPP14Parser.LeftParen:
                        {
                        this.state = 1526;
                        this.parametersAndQualifiers();
                        }
                        break;
                    case CPP14Parser.LeftBracket:
                        {
                        this.state = 1527;
                        this.match(CPP14Parser.LeftBracket);
                        this.state = 1529;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        if (((((_la - 1)) & ~0x1F) === 0 && ((1 << (_la - 1)) & 3599643775) !== 0) || ((((_la - 40)) & ~0x1F) === 0 && ((1 << (_la - 40)) & 1156066497) !== 0) || ((((_la - 76)) & ~0x1F) === 0 && ((1 << (_la - 76)) & 63378763) !== 0) || ((((_la - 121)) & ~0x1F) === 0 && ((1 << (_la - 121)) & 4227) !== 0)) {
                            {
                            this.state = 1528;
                            this.constantExpression();
                            }
                        }

                        this.state = 1531;
                        this.match(CPP14Parser.RightBracket);
                        this.state = 1533;
                        this.errorHandler.sync(this);
                        switch (this.interpreter.adaptivePredict(this.tokenStream, 192, this.context) ) {
                        case 1:
                            {
                            this.state = 1532;
                            this.attributeSpecifierSeq();
                            }
                            break;
                        }
                        }
                        break;
                    default:
                        throw new antlr.NoViableAltException(this);
                    }
                    }
                }
                this.state = 1539;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 194, this.context);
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
    public abstractPackDeclarator(): AbstractPackDeclaratorContext {
        let localContext = new AbstractPackDeclaratorContext(this.context, this.state);
        this.enterRule(localContext, 256, CPP14Parser.RULE_abstractPackDeclarator);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1543;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 26 || ((((_la - 94)) & ~0x1F) === 0 && ((1 << (_la - 94)) & 33554449) !== 0) || _la === 128 || _la === 133) {
                {
                {
                this.state = 1540;
                this.pointerOperator();
                }
                }
                this.state = 1545;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 1546;
            this.noPointerAbstractPackDeclarator();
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
    public noPointerAbstractPackDeclarator(): NoPointerAbstractPackDeclaratorContext {
        let localContext = new NoPointerAbstractPackDeclaratorContext(this.context, this.state);
        this.enterRule(localContext, 258, CPP14Parser.RULE_noPointerAbstractPackDeclarator);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1548;
            this.match(CPP14Parser.Ellipsis);
            this.state = 1560;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 199, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    this.state = 1558;
                    this.errorHandler.sync(this);
                    switch (this.tokenStream.LA(1)) {
                    case CPP14Parser.LeftParen:
                        {
                        this.state = 1549;
                        this.parametersAndQualifiers();
                        }
                        break;
                    case CPP14Parser.LeftBracket:
                        {
                        this.state = 1550;
                        this.match(CPP14Parser.LeftBracket);
                        this.state = 1552;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        if (((((_la - 1)) & ~0x1F) === 0 && ((1 << (_la - 1)) & 3599643775) !== 0) || ((((_la - 40)) & ~0x1F) === 0 && ((1 << (_la - 40)) & 1156066497) !== 0) || ((((_la - 76)) & ~0x1F) === 0 && ((1 << (_la - 76)) & 63378763) !== 0) || ((((_la - 121)) & ~0x1F) === 0 && ((1 << (_la - 121)) & 4227) !== 0)) {
                            {
                            this.state = 1551;
                            this.constantExpression();
                            }
                        }

                        this.state = 1554;
                        this.match(CPP14Parser.RightBracket);
                        this.state = 1556;
                        this.errorHandler.sync(this);
                        switch (this.interpreter.adaptivePredict(this.tokenStream, 197, this.context) ) {
                        case 1:
                            {
                            this.state = 1555;
                            this.attributeSpecifierSeq();
                            }
                            break;
                        }
                        }
                        break;
                    default:
                        throw new antlr.NoViableAltException(this);
                    }
                    }
                }
                this.state = 1562;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 199, this.context);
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
    public parameterDeclarationClause(): ParameterDeclarationClauseContext {
        let localContext = new ParameterDeclarationClauseContext(this.context, this.state);
        this.enterRule(localContext, 260, CPP14Parser.RULE_parameterDeclarationClause);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1563;
            this.parameterDeclarationList();
            this.state = 1568;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 123 || _la === 132) {
                {
                this.state = 1565;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 123) {
                    {
                    this.state = 1564;
                    this.match(CPP14Parser.Comma);
                    }
                }

                this.state = 1567;
                this.match(CPP14Parser.Ellipsis);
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
    public parameterDeclarationList(): ParameterDeclarationListContext {
        let localContext = new ParameterDeclarationListContext(this.context, this.state);
        this.enterRule(localContext, 262, CPP14Parser.RULE_parameterDeclarationList);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1570;
            this.parameterDeclaration();
            this.state = 1575;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 202, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 1571;
                    this.match(CPP14Parser.Comma);
                    this.state = 1572;
                    this.parameterDeclaration();
                    }
                    }
                }
                this.state = 1577;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 202, this.context);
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
        this.enterRule(localContext, 264, CPP14Parser.RULE_parameterDeclaration);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1579;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 10 || _la === 88) {
                {
                this.state = 1578;
                this.attributeSpecifierSeq();
                }
            }

            this.state = 1581;
            this.parameterDeclSpecifierSeq();
            this.state = 1586;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 205, this.context) ) {
            case 1:
                {
                this.state = 1582;
                this.declarator();
                }
                break;
            case 2:
                {
                this.state = 1584;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 204, this.context) ) {
                case 1:
                    {
                    this.state = 1583;
                    this.abstractDeclarator();
                    }
                    break;
                }
                }
                break;
            }
            this.state = 1590;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 102) {
                {
                this.state = 1588;
                this.match(CPP14Parser.Assign);
                this.state = 1589;
                this.initializerClause();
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
    public parameterDeclSpecifierSeq(): ParameterDeclSpecifierSeqContext {
        let localContext = new ParameterDeclSpecifierSeqContext(this.context, this.state);
        this.enterRule(localContext, 266, CPP14Parser.RULE_parameterDeclSpecifierSeq);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1595;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 207, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 1592;
                    this.parameterLeadingSpecifier();
                    }
                    }
                }
                this.state = 1597;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 207, this.context);
            }
            this.state = 1598;
            this.declSpecifier();
            this.state = 1602;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 208, this.context);
            while (alternative !== 1 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1 + 1) {
                    {
                    {
                    this.state = 1599;
                    this.declSpecifier();
                    }
                    }
                }
                this.state = 1604;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 208, this.context);
            }
            this.state = 1606;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 209, this.context) ) {
            case 1:
                {
                this.state = 1605;
                this.attributeSpecifierSeq();
                }
                break;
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
    public parameterLeadingSpecifier(): ParameterLeadingSpecifierContext {
        let localContext = new ParameterLeadingSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 268, CPP14Parser.RULE_parameterLeadingSpecifier);
        try {
            this.state = 1610;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.Const:
            case CPP14Parser.Volatile:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1608;
                this.cvQualifier();
                }
                break;
            case CPP14Parser.Extern:
            case CPP14Parser.Mutable:
            case CPP14Parser.Register:
            case CPP14Parser.Static:
            case CPP14Parser.Thread_local:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1609;
                this.storageClassSpecifier();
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
    public functionDefinition(): FunctionDefinitionContext {
        let localContext = new FunctionDefinitionContext(this.context, this.state);
        this.enterRule(localContext, 270, CPP14Parser.RULE_functionDefinition);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1613;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 10 || _la === 88) {
                {
                this.state = 1612;
                this.attributeSpecifierSeq();
                }
            }

            this.state = 1616;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 212, this.context) ) {
            case 1:
                {
                this.state = 1615;
                this.declSpecifierSeq();
                }
                break;
            }
            this.state = 1618;
            this.declarator();
            this.state = 1620;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 39 || _la === 54) {
                {
                this.state = 1619;
                this.virtualSpecifierSeq();
                }
            }

            this.state = 1622;
            this.functionBody();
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
    public functionBody(): FunctionBodyContext {
        let localContext = new FunctionBodyContext(this.context, this.state);
        this.enterRule(localContext, 272, CPP14Parser.RULE_functionBody);
        let _la: number;
        try {
            this.state = 1632;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.LeftBrace:
            case CPP14Parser.Colon:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1625;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 127) {
                    {
                    this.state = 1624;
                    this.constructorInitializer();
                    }
                }

                this.state = 1627;
                this.compoundStatement();
                }
                break;
            case CPP14Parser.Try:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1628;
                this.functionTryBlock();
                }
                break;
            case CPP14Parser.Assign:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 1629;
                this.match(CPP14Parser.Assign);
                this.state = 1630;
                _la = this.tokenStream.LA(1);
                if(!(_la === 28 || _la === 29)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 1631;
                this.match(CPP14Parser.Semi);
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
    public initializer(): InitializerContext {
        let localContext = new InitializerContext(this.context, this.state);
        this.enterRule(localContext, 274, CPP14Parser.RULE_initializer);
        try {
            this.state = 1639;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.LeftBrace:
            case CPP14Parser.Assign:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1634;
                this.braceOrEqualInitializer();
                }
                break;
            case CPP14Parser.LeftParen:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1635;
                this.match(CPP14Parser.LeftParen);
                this.state = 1636;
                this.expressionList();
                this.state = 1637;
                this.match(CPP14Parser.RightParen);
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
    public braceOrEqualInitializer(): BraceOrEqualInitializerContext {
        let localContext = new BraceOrEqualInitializerContext(this.context, this.state);
        this.enterRule(localContext, 276, CPP14Parser.RULE_braceOrEqualInitializer);
        try {
            this.state = 1644;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.Assign:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1641;
                this.match(CPP14Parser.Assign);
                this.state = 1642;
                this.initializerClause();
                }
                break;
            case CPP14Parser.LeftBrace:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1643;
                this.bracedInitList();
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
    public initializerClause(): InitializerClauseContext {
        let localContext = new InitializerClauseContext(this.context, this.state);
        this.enterRule(localContext, 278, CPP14Parser.RULE_initializerClause);
        try {
            this.state = 1648;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.IntegerLiteral:
            case CPP14Parser.CharacterLiteral:
            case CPP14Parser.FloatingLiteral:
            case CPP14Parser.StringLiteral:
            case CPP14Parser.BooleanLiteral:
            case CPP14Parser.PointerLiteral:
            case CPP14Parser.UserDefinedLiteral:
            case CPP14Parser.Alignof:
            case CPP14Parser.Auto:
            case CPP14Parser.Bool:
            case CPP14Parser.Char:
            case CPP14Parser.Char16:
            case CPP14Parser.Char32:
            case CPP14Parser.Const_cast:
            case CPP14Parser.Decltype:
            case CPP14Parser.Typeof:
            case CPP14Parser.Delete:
            case CPP14Parser.Double:
            case CPP14Parser.Dynamic_cast:
            case CPP14Parser.Float:
            case CPP14Parser.Int:
            case CPP14Parser.Long:
            case CPP14Parser.New:
            case CPP14Parser.Noexcept:
            case CPP14Parser.Operator:
            case CPP14Parser.Reinterpret_cast:
            case CPP14Parser.Short:
            case CPP14Parser.Signed:
            case CPP14Parser.Sizeof:
            case CPP14Parser.Static_cast:
            case CPP14Parser.This:
            case CPP14Parser.Throw:
            case CPP14Parser.Typeid_:
            case CPP14Parser.Typename_:
            case CPP14Parser.Unsigned:
            case CPP14Parser.Void:
            case CPP14Parser.Wchar:
            case CPP14Parser.LeftParen:
            case CPP14Parser.LeftBracket:
            case CPP14Parser.Plus:
            case CPP14Parser.Minus:
            case CPP14Parser.Star:
            case CPP14Parser.And:
            case CPP14Parser.Or:
            case CPP14Parser.Tilde:
            case CPP14Parser.Not:
            case CPP14Parser.PlusPlus:
            case CPP14Parser.MinusMinus:
            case CPP14Parser.Doublecolon:
            case CPP14Parser.Identifier:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1646;
                this.assignmentExpression();
                }
                break;
            case CPP14Parser.LeftBrace:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1647;
                this.bracedInitList();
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
        this.enterRule(localContext, 280, CPP14Parser.RULE_initializerList);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1650;
            this.initializerClause();
            this.state = 1652;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 132) {
                {
                this.state = 1651;
                this.match(CPP14Parser.Ellipsis);
                }
            }

            this.state = 1661;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 221, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 1654;
                    this.match(CPP14Parser.Comma);
                    this.state = 1655;
                    this.initializerClause();
                    this.state = 1657;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if (_la === 132) {
                        {
                        this.state = 1656;
                        this.match(CPP14Parser.Ellipsis);
                        }
                    }

                    }
                    }
                }
                this.state = 1663;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 221, this.context);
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
    public bracedInitList(): BracedInitListContext {
        let localContext = new BracedInitListContext(this.context, this.state);
        this.enterRule(localContext, 282, CPP14Parser.RULE_bracedInitList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1664;
            this.match(CPP14Parser.LeftBrace);
            this.state = 1669;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 1)) & ~0x1F) === 0 && ((1 << (_la - 1)) & 3599643775) !== 0) || ((((_la - 40)) & ~0x1F) === 0 && ((1 << (_la - 40)) & 1156066497) !== 0) || ((((_la - 72)) & ~0x1F) === 0 && ((1 << (_la - 72)) & 1014322353) !== 0) || ((((_la - 121)) & ~0x1F) === 0 && ((1 << (_la - 121)) & 4227) !== 0)) {
                {
                this.state = 1665;
                this.initializerList();
                this.state = 1667;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 123) {
                    {
                    this.state = 1666;
                    this.match(CPP14Parser.Comma);
                    }
                }

                }
            }

            this.state = 1671;
            this.match(CPP14Parser.RightBrace);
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
    public className(): ClassNameContext {
        let localContext = new ClassNameContext(this.context, this.state);
        this.enterRule(localContext, 284, CPP14Parser.RULE_className);
        try {
            this.state = 1675;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 224, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1673;
                this.match(CPP14Parser.Identifier);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1674;
                this.simpleTemplateId();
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
    public classSpecifier(): ClassSpecifierContext {
        let localContext = new ClassSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 286, CPP14Parser.RULE_classSpecifier);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1677;
            this.classHead();
            this.state = 1678;
            this.match(CPP14Parser.LeftBrace);
            this.state = 1680;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 10)) & ~0x1F) === 0 && ((1 << (_la - 10)) & 1260601113) !== 0) || ((((_la - 42)) & ~0x1F) === 0 && ((1 << (_la - 42)) & 718923897) !== 0) || ((((_la - 75)) & ~0x1F) === 0 && ((1 << (_la - 75)) & 42478589) !== 0) || ((((_la - 119)) & ~0x1F) === 0 && ((1 << (_la - 119)) & 26369) !== 0)) {
                {
                this.state = 1679;
                this.memberSpecification();
                }
            }

            this.state = 1682;
            this.match(CPP14Parser.RightBrace);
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
    public classHead(): ClassHeadContext {
        let localContext = new ClassHeadContext(this.context, this.state);
        this.enterRule(localContext, 288, CPP14Parser.RULE_classHead);
        let _la: number;
        try {
            this.state = 1707;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.Class:
            case CPP14Parser.Struct:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1684;
                this.classKey();
                this.state = 1686;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 10 || _la === 88) {
                    {
                    this.state = 1685;
                    this.attributeSpecifierSeq();
                    }
                }

                this.state = 1692;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 26 || _la === 128 || _la === 133) {
                    {
                    this.state = 1688;
                    this.classHeadName();
                    this.state = 1690;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if (_la === 39) {
                        {
                        this.state = 1689;
                        this.classVirtSpecifier();
                        }
                    }

                    }
                }

                this.state = 1695;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 127) {
                    {
                    this.state = 1694;
                    this.baseClause();
                    }
                }

                }
                break;
            case CPP14Parser.Union:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1697;
                this.match(CPP14Parser.Union);
                this.state = 1699;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 10 || _la === 88) {
                    {
                    this.state = 1698;
                    this.attributeSpecifierSeq();
                    }
                }

                this.state = 1705;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 26 || _la === 128 || _la === 133) {
                    {
                    this.state = 1701;
                    this.classHeadName();
                    this.state = 1703;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if (_la === 39) {
                        {
                        this.state = 1702;
                        this.classVirtSpecifier();
                        }
                    }

                    }
                }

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
    public classHeadName(): ClassHeadNameContext {
        let localContext = new ClassHeadNameContext(this.context, this.state);
        this.enterRule(localContext, 290, CPP14Parser.RULE_classHeadName);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1710;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 234, this.context) ) {
            case 1:
                {
                this.state = 1709;
                this.nestedNameSpecifier(0);
                }
                break;
            }
            this.state = 1712;
            this.className();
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
    public classVirtSpecifier(): ClassVirtSpecifierContext {
        let localContext = new ClassVirtSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 292, CPP14Parser.RULE_classVirtSpecifier);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1714;
            this.match(CPP14Parser.Final);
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
    public classKey(): ClassKeyContext {
        let localContext = new ClassKeyContext(this.context, this.state);
        this.enterRule(localContext, 294, CPP14Parser.RULE_classKey);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1716;
            _la = this.tokenStream.LA(1);
            if(!(_la === 21 || _la === 67)) {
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
    public memberSpecification(): MemberSpecificationContext {
        let localContext = new MemberSpecificationContext(this.context, this.state);
        this.enterRule(localContext, 296, CPP14Parser.RULE_memberSpecification);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1722;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                this.state = 1722;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case CPP14Parser.Alignas:
                case CPP14Parser.Auto:
                case CPP14Parser.Bool:
                case CPP14Parser.Char:
                case CPP14Parser.Char16:
                case CPP14Parser.Char32:
                case CPP14Parser.Class:
                case CPP14Parser.Const:
                case CPP14Parser.Constexpr:
                case CPP14Parser.Decltype:
                case CPP14Parser.Typeof:
                case CPP14Parser.Double:
                case CPP14Parser.Enum:
                case CPP14Parser.Explicit:
                case CPP14Parser.Extern:
                case CPP14Parser.Float:
                case CPP14Parser.Friend:
                case CPP14Parser.Inline:
                case CPP14Parser.Int:
                case CPP14Parser.Long:
                case CPP14Parser.Mutable:
                case CPP14Parser.Operator:
                case CPP14Parser.Register:
                case CPP14Parser.Short:
                case CPP14Parser.Signed:
                case CPP14Parser.Static:
                case CPP14Parser.Static_assert:
                case CPP14Parser.Struct:
                case CPP14Parser.Template:
                case CPP14Parser.Thread_local:
                case CPP14Parser.Typedef:
                case CPP14Parser.Typename_:
                case CPP14Parser.Union:
                case CPP14Parser.Unsigned:
                case CPP14Parser.Using:
                case CPP14Parser.Virtual:
                case CPP14Parser.Void:
                case CPP14Parser.Volatile:
                case CPP14Parser.Wchar:
                case CPP14Parser.LeftParen:
                case CPP14Parser.LeftBracket:
                case CPP14Parser.Star:
                case CPP14Parser.And:
                case CPP14Parser.Tilde:
                case CPP14Parser.AndAnd:
                case CPP14Parser.Colon:
                case CPP14Parser.Doublecolon:
                case CPP14Parser.Semi:
                case CPP14Parser.Ellipsis:
                case CPP14Parser.Identifier:
                    {
                    this.state = 1718;
                    this.memberdeclaration();
                    }
                    break;
                case CPP14Parser.Private:
                case CPP14Parser.Protected:
                case CPP14Parser.Public:
                    {
                    this.state = 1719;
                    this.accessSpecifier();
                    this.state = 1720;
                    this.match(CPP14Parser.Colon);
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                }
                this.state = 1724;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (((((_la - 10)) & ~0x1F) === 0 && ((1 << (_la - 10)) & 1260601113) !== 0) || ((((_la - 42)) & ~0x1F) === 0 && ((1 << (_la - 42)) & 718923897) !== 0) || ((((_la - 75)) & ~0x1F) === 0 && ((1 << (_la - 75)) & 42478589) !== 0) || ((((_la - 119)) & ~0x1F) === 0 && ((1 << (_la - 119)) & 26369) !== 0));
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
    public memberdeclaration(): MemberdeclarationContext {
        let localContext = new MemberdeclarationContext(this.context, this.state);
        this.enterRule(localContext, 298, CPP14Parser.RULE_memberdeclaration);
        let _la: number;
        try {
            this.state = 1742;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 240, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1727;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 237, this.context) ) {
                case 1:
                    {
                    this.state = 1726;
                    this.attributeSpecifierSeq();
                    }
                    break;
                }
                this.state = 1730;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 238, this.context) ) {
                case 1:
                    {
                    this.state = 1729;
                    this.declSpecifierSeq();
                    }
                    break;
                }
                this.state = 1733;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 10 || _la === 26 || _la === 53 || ((((_la - 86)) & ~0x1F) === 0 && ((1 << (_la - 86)) & 20741) !== 0) || ((((_la - 119)) & ~0x1F) === 0 && ((1 << (_la - 119)) & 25345) !== 0)) {
                    {
                    this.state = 1732;
                    this.memberDeclaratorList();
                    }
                }

                this.state = 1735;
                this.match(CPP14Parser.Semi);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1736;
                this.functionDefinition();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 1737;
                this.usingDeclaration();
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 1738;
                this.staticAssertDeclaration();
                }
                break;
            case 5:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 1739;
                this.templateDeclaration();
                }
                break;
            case 6:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 1740;
                this.aliasDeclaration();
                }
                break;
            case 7:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 1741;
                this.emptyDeclaration_();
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
    public memberDeclaratorList(): MemberDeclaratorListContext {
        let localContext = new MemberDeclaratorListContext(this.context, this.state);
        this.enterRule(localContext, 300, CPP14Parser.RULE_memberDeclaratorList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1744;
            this.memberDeclarator();
            this.state = 1749;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 123) {
                {
                {
                this.state = 1745;
                this.match(CPP14Parser.Comma);
                this.state = 1746;
                this.memberDeclarator();
                }
                }
                this.state = 1751;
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
    public memberDeclarator(): MemberDeclaratorContext {
        let localContext = new MemberDeclaratorContext(this.context, this.state);
        this.enterRule(localContext, 302, CPP14Parser.RULE_memberDeclarator);
        let _la: number;
        try {
            this.state = 1769;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 246, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1752;
                this.declarator();
                this.state = 1759;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 243, this.context) ) {
                case 1:
                    {
                    this.state = 1753;
                    this.virtualSpecifierSeq();
                    this.state = 1755;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if (_la === 102) {
                        {
                        this.state = 1754;
                        this.pureSpecifier();
                        }
                    }

                    }
                    break;
                case 2:
                    {
                    this.state = 1757;
                    this.pureSpecifier();
                    }
                    break;
                case 3:
                    {
                    this.state = 1758;
                    this.braceOrEqualInitializer();
                    }
                    break;
                }
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1762;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 133) {
                    {
                    this.state = 1761;
                    this.match(CPP14Parser.Identifier);
                    }
                }

                this.state = 1765;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 10 || _la === 88) {
                    {
                    this.state = 1764;
                    this.attributeSpecifierSeq();
                    }
                }

                this.state = 1767;
                this.match(CPP14Parser.Colon);
                this.state = 1768;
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
    public virtualSpecifierSeq(): VirtualSpecifierSeqContext {
        let localContext = new VirtualSpecifierSeqContext(this.context, this.state);
        this.enterRule(localContext, 304, CPP14Parser.RULE_virtualSpecifierSeq);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1772;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 1771;
                this.virtualSpecifier();
                }
                }
                this.state = 1774;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 39 || _la === 54);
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
    public virtualSpecifier(): VirtualSpecifierContext {
        let localContext = new VirtualSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 306, CPP14Parser.RULE_virtualSpecifier);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1776;
            _la = this.tokenStream.LA(1);
            if(!(_la === 39 || _la === 54)) {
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
    public pureSpecifier(): PureSpecifierContext {
        let localContext = new PureSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 308, CPP14Parser.RULE_pureSpecifier);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1778;
            this.match(CPP14Parser.Assign);
            this.state = 1779;
            this.match(CPP14Parser.IntegerLiteral);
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
    public baseClause(): BaseClauseContext {
        let localContext = new BaseClauseContext(this.context, this.state);
        this.enterRule(localContext, 310, CPP14Parser.RULE_baseClause);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1781;
            this.match(CPP14Parser.Colon);
            this.state = 1782;
            this.baseSpecifierList();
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
    public baseSpecifierList(): BaseSpecifierListContext {
        let localContext = new BaseSpecifierListContext(this.context, this.state);
        this.enterRule(localContext, 312, CPP14Parser.RULE_baseSpecifierList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1784;
            this.baseSpecifier();
            this.state = 1786;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 132) {
                {
                this.state = 1785;
                this.match(CPP14Parser.Ellipsis);
                }
            }

            this.state = 1795;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 123) {
                {
                {
                this.state = 1788;
                this.match(CPP14Parser.Comma);
                this.state = 1789;
                this.baseSpecifier();
                this.state = 1791;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 132) {
                    {
                    this.state = 1790;
                    this.match(CPP14Parser.Ellipsis);
                    }
                }

                }
                }
                this.state = 1797;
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
    public baseSpecifier(): BaseSpecifierContext {
        let localContext = new BaseSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 314, CPP14Parser.RULE_baseSpecifier);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1799;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 10 || _la === 88) {
                {
                this.state = 1798;
                this.attributeSpecifierSeq();
                }
            }

            this.state = 1813;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.Decltype:
            case CPP14Parser.Doublecolon:
            case CPP14Parser.Identifier:
                {
                this.state = 1801;
                this.baseTypeSpecifier();
                }
                break;
            case CPP14Parser.Virtual:
                {
                this.state = 1802;
                this.match(CPP14Parser.Virtual);
                this.state = 1804;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 55)) & ~0x1F) === 0 && ((1 << (_la - 55)) & 7) !== 0)) {
                    {
                    this.state = 1803;
                    this.accessSpecifier();
                    }
                }

                this.state = 1806;
                this.baseTypeSpecifier();
                }
                break;
            case CPP14Parser.Private:
            case CPP14Parser.Protected:
            case CPP14Parser.Public:
                {
                this.state = 1807;
                this.accessSpecifier();
                this.state = 1809;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 81) {
                    {
                    this.state = 1808;
                    this.match(CPP14Parser.Virtual);
                    }
                }

                this.state = 1811;
                this.baseTypeSpecifier();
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
    public classOrDeclType(): ClassOrDeclTypeContext {
        let localContext = new ClassOrDeclTypeContext(this.context, this.state);
        this.enterRule(localContext, 316, CPP14Parser.RULE_classOrDeclType);
        try {
            this.state = 1820;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 256, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1816;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 255, this.context) ) {
                case 1:
                    {
                    this.state = 1815;
                    this.nestedNameSpecifier(0);
                    }
                    break;
                }
                this.state = 1818;
                this.className();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1819;
                this.decltypeSpecifier();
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
    public baseTypeSpecifier(): BaseTypeSpecifierContext {
        let localContext = new BaseTypeSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 318, CPP14Parser.RULE_baseTypeSpecifier);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1822;
            this.classOrDeclType();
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
    public accessSpecifier(): AccessSpecifierContext {
        let localContext = new AccessSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 320, CPP14Parser.RULE_accessSpecifier);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1824;
            _la = this.tokenStream.LA(1);
            if(!(((((_la - 55)) & ~0x1F) === 0 && ((1 << (_la - 55)) & 7) !== 0))) {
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
    public conversionFunctionId(): ConversionFunctionIdContext {
        let localContext = new ConversionFunctionIdContext(this.context, this.state);
        this.enterRule(localContext, 322, CPP14Parser.RULE_conversionFunctionId);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1826;
            this.match(CPP14Parser.Operator);
            this.state = 1827;
            this.conversionTypeId();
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
    public conversionTypeId(): ConversionTypeIdContext {
        let localContext = new ConversionTypeIdContext(this.context, this.state);
        this.enterRule(localContext, 324, CPP14Parser.RULE_conversionTypeId);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1829;
            this.typeSpecifierSeq();
            this.state = 1831;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 257, this.context) ) {
            case 1:
                {
                this.state = 1830;
                this.conversionDeclarator();
                }
                break;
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
    public conversionDeclarator(): ConversionDeclaratorContext {
        let localContext = new ConversionDeclaratorContext(this.context, this.state);
        this.enterRule(localContext, 326, CPP14Parser.RULE_conversionDeclarator);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1833;
            this.pointerOperator();
            this.state = 1835;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 258, this.context) ) {
            case 1:
                {
                this.state = 1834;
                this.conversionDeclarator();
                }
                break;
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
    public constructorInitializer(): ConstructorInitializerContext {
        let localContext = new ConstructorInitializerContext(this.context, this.state);
        this.enterRule(localContext, 328, CPP14Parser.RULE_constructorInitializer);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1837;
            this.match(CPP14Parser.Colon);
            this.state = 1838;
            this.memInitializerList();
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
    public memInitializerList(): MemInitializerListContext {
        let localContext = new MemInitializerListContext(this.context, this.state);
        this.enterRule(localContext, 330, CPP14Parser.RULE_memInitializerList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1840;
            this.memInitializer();
            this.state = 1842;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 132) {
                {
                this.state = 1841;
                this.match(CPP14Parser.Ellipsis);
                }
            }

            this.state = 1851;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 123) {
                {
                {
                this.state = 1844;
                this.match(CPP14Parser.Comma);
                this.state = 1845;
                this.memInitializer();
                this.state = 1847;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 132) {
                    {
                    this.state = 1846;
                    this.match(CPP14Parser.Ellipsis);
                    }
                }

                }
                }
                this.state = 1853;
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
    public memInitializer(): MemInitializerContext {
        let localContext = new MemInitializerContext(this.context, this.state);
        this.enterRule(localContext, 332, CPP14Parser.RULE_memInitializer);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1854;
            this.meminitializerid();
            this.state = 1861;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.LeftParen:
                {
                this.state = 1855;
                this.match(CPP14Parser.LeftParen);
                this.state = 1857;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 1)) & ~0x1F) === 0 && ((1 << (_la - 1)) & 3599643775) !== 0) || ((((_la - 40)) & ~0x1F) === 0 && ((1 << (_la - 40)) & 1156066497) !== 0) || ((((_la - 72)) & ~0x1F) === 0 && ((1 << (_la - 72)) & 1014322353) !== 0) || ((((_la - 121)) & ~0x1F) === 0 && ((1 << (_la - 121)) & 4227) !== 0)) {
                    {
                    this.state = 1856;
                    this.expressionList();
                    }
                }

                this.state = 1859;
                this.match(CPP14Parser.RightParen);
                }
                break;
            case CPP14Parser.LeftBrace:
                {
                this.state = 1860;
                this.bracedInitList();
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
    public meminitializerid(): MeminitializeridContext {
        let localContext = new MeminitializeridContext(this.context, this.state);
        this.enterRule(localContext, 334, CPP14Parser.RULE_meminitializerid);
        try {
            this.state = 1865;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 264, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1863;
                this.classOrDeclType();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1864;
                this.match(CPP14Parser.Identifier);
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
    public operatorFunctionId(): OperatorFunctionIdContext {
        let localContext = new OperatorFunctionIdContext(this.context, this.state);
        this.enterRule(localContext, 336, CPP14Parser.RULE_operatorFunctionId);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1867;
            this.match(CPP14Parser.Operator);
            this.state = 1868;
            this.theOperator();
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
    public literalOperatorId(): LiteralOperatorIdContext {
        let localContext = new LiteralOperatorIdContext(this.context, this.state);
        this.enterRule(localContext, 338, CPP14Parser.RULE_literalOperatorId);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1870;
            this.match(CPP14Parser.Operator);
            this.state = 1874;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.StringLiteral:
                {
                this.state = 1871;
                this.match(CPP14Parser.StringLiteral);
                this.state = 1872;
                this.match(CPP14Parser.Identifier);
                }
                break;
            case CPP14Parser.UserDefinedStringLiteral:
                {
                this.state = 1873;
                this.match(CPP14Parser.UserDefinedStringLiteral);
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
    public templateDeclaration(): TemplateDeclarationContext {
        let localContext = new TemplateDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 340, CPP14Parser.RULE_templateDeclaration);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1876;
            this.match(CPP14Parser.Template);
            this.state = 1877;
            this.match(CPP14Parser.Less);
            this.state = 1878;
            this.templateparameterList();
            this.state = 1879;
            this.match(CPP14Parser.Greater);
            this.state = 1880;
            this.declaration();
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
    public templateparameterList(): TemplateparameterListContext {
        let localContext = new TemplateparameterListContext(this.context, this.state);
        this.enterRule(localContext, 342, CPP14Parser.RULE_templateparameterList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1882;
            this.templateParameter();
            this.state = 1887;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 123) {
                {
                {
                this.state = 1883;
                this.match(CPP14Parser.Comma);
                this.state = 1884;
                this.templateParameter();
                }
                }
                this.state = 1889;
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
    public templateParameter(): TemplateParameterContext {
        let localContext = new TemplateParameterContext(this.context, this.state);
        this.enterRule(localContext, 344, CPP14Parser.RULE_templateParameter);
        try {
            this.state = 1892;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 267, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1890;
                this.typeParameter();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1891;
                this.parameterDeclaration();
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
    public typeParameter(): TypeParameterContext {
        let localContext = new TypeParameterContext(this.context, this.state);
        this.enterRule(localContext, 346, CPP14Parser.RULE_typeParameter);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1903;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.Class:
            case CPP14Parser.Template:
                {
                this.state = 1899;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 69) {
                    {
                    this.state = 1894;
                    this.match(CPP14Parser.Template);
                    this.state = 1895;
                    this.match(CPP14Parser.Less);
                    this.state = 1896;
                    this.templateparameterList();
                    this.state = 1897;
                    this.match(CPP14Parser.Greater);
                    }
                }

                this.state = 1901;
                this.match(CPP14Parser.Class);
                }
                break;
            case CPP14Parser.Typename_:
                {
                this.state = 1902;
                this.match(CPP14Parser.Typename_);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
            this.state = 1916;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 273, this.context) ) {
            case 1:
                {
                this.state = 1906;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 132) {
                    {
                    this.state = 1905;
                    this.match(CPP14Parser.Ellipsis);
                    }
                }

                this.state = 1909;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 133) {
                    {
                    this.state = 1908;
                    this.match(CPP14Parser.Identifier);
                    }
                }

                }
                break;
            case 2:
                {
                this.state = 1912;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 133) {
                    {
                    this.state = 1911;
                    this.match(CPP14Parser.Identifier);
                    }
                }

                this.state = 1914;
                this.match(CPP14Parser.Assign);
                this.state = 1915;
                this.theTypeId();
                }
                break;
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
    public simpleTemplateId(): SimpleTemplateIdContext {
        let localContext = new SimpleTemplateIdContext(this.context, this.state);
        this.enterRule(localContext, 348, CPP14Parser.RULE_simpleTemplateId);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1918;
            this.templateName();
            this.state = 1919;
            this.match(CPP14Parser.Less);
            this.state = 1921;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 2910611710) !== 0) || ((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 3895247109) !== 0) || ((((_la - 66)) & ~0x1F) === 0 && ((1 << (_la - 66)) & 475479059) !== 0) || ((((_la - 98)) & ~0x1F) === 0 && ((1 << (_la - 98)) & 1098907663) !== 0) || _la === 133) {
                {
                this.state = 1920;
                this.templateArgumentList();
                }
            }

            this.state = 1923;
            this.match(CPP14Parser.Greater);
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
    public templateId(): TemplateIdContext {
        let localContext = new TemplateIdContext(this.context, this.state);
        this.enterRule(localContext, 350, CPP14Parser.RULE_templateId);
        let _la: number;
        try {
            this.state = 1936;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.Identifier:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1925;
                this.simpleTemplateId();
                }
                break;
            case CPP14Parser.Operator:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1928;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 275, this.context) ) {
                case 1:
                    {
                    this.state = 1926;
                    this.operatorFunctionId();
                    }
                    break;
                case 2:
                    {
                    this.state = 1927;
                    this.literalOperatorId();
                    }
                    break;
                }
                this.state = 1930;
                this.match(CPP14Parser.Less);
                this.state = 1932;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 2910611710) !== 0) || ((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 3895247109) !== 0) || ((((_la - 66)) & ~0x1F) === 0 && ((1 << (_la - 66)) & 475479059) !== 0) || ((((_la - 98)) & ~0x1F) === 0 && ((1 << (_la - 98)) & 1098907663) !== 0) || _la === 133) {
                    {
                    this.state = 1931;
                    this.templateArgumentList();
                    }
                }

                this.state = 1934;
                this.match(CPP14Parser.Greater);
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
    public templateName(): TemplateNameContext {
        let localContext = new TemplateNameContext(this.context, this.state);
        this.enterRule(localContext, 352, CPP14Parser.RULE_templateName);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1938;
            this.match(CPP14Parser.Identifier);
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
    public templateArgumentList(): TemplateArgumentListContext {
        let localContext = new TemplateArgumentListContext(this.context, this.state);
        this.enterRule(localContext, 354, CPP14Parser.RULE_templateArgumentList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1940;
            this.templateArgument();
            this.state = 1942;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 132) {
                {
                this.state = 1941;
                this.match(CPP14Parser.Ellipsis);
                }
            }

            this.state = 1951;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 123) {
                {
                {
                this.state = 1944;
                this.match(CPP14Parser.Comma);
                this.state = 1945;
                this.templateArgument();
                this.state = 1947;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 132) {
                    {
                    this.state = 1946;
                    this.match(CPP14Parser.Ellipsis);
                    }
                }

                }
                }
                this.state = 1953;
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
    public templateArgument(): TemplateArgumentContext {
        let localContext = new TemplateArgumentContext(this.context, this.state);
        this.enterRule(localContext, 356, CPP14Parser.RULE_templateArgument);
        try {
            this.state = 1957;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 281, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1954;
                this.theTypeId();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1955;
                this.constantExpression();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 1956;
                this.idExpression();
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
    public typeNameSpecifier(): TypeNameSpecifierContext {
        let localContext = new TypeNameSpecifierContext(this.context, this.state);
        this.enterRule(localContext, 358, CPP14Parser.RULE_typeNameSpecifier);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1959;
            this.match(CPP14Parser.Typename_);
            this.state = 1960;
            this.nestedNameSpecifier(0);
            this.state = 1966;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 283, this.context) ) {
            case 1:
                {
                this.state = 1961;
                this.match(CPP14Parser.Identifier);
                }
                break;
            case 2:
                {
                this.state = 1963;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 69) {
                    {
                    this.state = 1962;
                    this.match(CPP14Parser.Template);
                    }
                }

                this.state = 1965;
                this.simpleTemplateId();
                }
                break;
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
    public explicitInstantiation(): ExplicitInstantiationContext {
        let localContext = new ExplicitInstantiationContext(this.context, this.state);
        this.enterRule(localContext, 360, CPP14Parser.RULE_explicitInstantiation);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1969;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 37) {
                {
                this.state = 1968;
                this.match(CPP14Parser.Extern);
                }
            }

            this.state = 1971;
            this.match(CPP14Parser.Template);
            this.state = 1972;
            this.declaration();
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
    public explicitSpecialization(): ExplicitSpecializationContext {
        let localContext = new ExplicitSpecializationContext(this.context, this.state);
        this.enterRule(localContext, 362, CPP14Parser.RULE_explicitSpecialization);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1974;
            this.match(CPP14Parser.Template);
            this.state = 1975;
            this.match(CPP14Parser.Less);
            this.state = 1976;
            this.match(CPP14Parser.Greater);
            this.state = 1977;
            this.declaration();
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
    public tryBlock(): TryBlockContext {
        let localContext = new TryBlockContext(this.context, this.state);
        this.enterRule(localContext, 364, CPP14Parser.RULE_tryBlock);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1979;
            this.match(CPP14Parser.Try);
            this.state = 1980;
            this.compoundStatement();
            this.state = 1981;
            this.handlerSeq();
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
    public functionTryBlock(): FunctionTryBlockContext {
        let localContext = new FunctionTryBlockContext(this.context, this.state);
        this.enterRule(localContext, 366, CPP14Parser.RULE_functionTryBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1983;
            this.match(CPP14Parser.Try);
            this.state = 1985;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 127) {
                {
                this.state = 1984;
                this.constructorInitializer();
                }
            }

            this.state = 1987;
            this.compoundStatement();
            this.state = 1988;
            this.handlerSeq();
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
    public handlerSeq(): HandlerSeqContext {
        let localContext = new HandlerSeqContext(this.context, this.state);
        this.enterRule(localContext, 368, CPP14Parser.RULE_handlerSeq);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1991;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 1990;
                this.handler();
                }
                }
                this.state = 1993;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 17);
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
    public handler(): HandlerContext {
        let localContext = new HandlerContext(this.context, this.state);
        this.enterRule(localContext, 370, CPP14Parser.RULE_handler);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1995;
            this.match(CPP14Parser.Catch);
            this.state = 1996;
            this.match(CPP14Parser.LeftParen);
            this.state = 1997;
            this.exceptionDeclaration();
            this.state = 1998;
            this.match(CPP14Parser.RightParen);
            this.state = 1999;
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
    public exceptionDeclaration(): ExceptionDeclarationContext {
        let localContext = new ExceptionDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 372, CPP14Parser.RULE_exceptionDeclaration);
        let _la: number;
        try {
            this.state = 2010;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.Alignas:
            case CPP14Parser.Auto:
            case CPP14Parser.Bool:
            case CPP14Parser.Char:
            case CPP14Parser.Char16:
            case CPP14Parser.Char32:
            case CPP14Parser.Class:
            case CPP14Parser.Const:
            case CPP14Parser.Decltype:
            case CPP14Parser.Typeof:
            case CPP14Parser.Double:
            case CPP14Parser.Enum:
            case CPP14Parser.Float:
            case CPP14Parser.Int:
            case CPP14Parser.Long:
            case CPP14Parser.Short:
            case CPP14Parser.Signed:
            case CPP14Parser.Struct:
            case CPP14Parser.Typename_:
            case CPP14Parser.Union:
            case CPP14Parser.Unsigned:
            case CPP14Parser.Void:
            case CPP14Parser.Volatile:
            case CPP14Parser.Wchar:
            case CPP14Parser.LeftBracket:
            case CPP14Parser.Doublecolon:
            case CPP14Parser.Identifier:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 2002;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 10 || _la === 88) {
                    {
                    this.state = 2001;
                    this.attributeSpecifierSeq();
                    }
                }

                this.state = 2004;
                this.typeSpecifierSeq();
                this.state = 2007;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 288, this.context) ) {
                case 1:
                    {
                    this.state = 2005;
                    this.declarator();
                    }
                    break;
                case 2:
                    {
                    this.state = 2006;
                    this.abstractDeclarator();
                    }
                    break;
                }
                }
                break;
            case CPP14Parser.Ellipsis:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 2009;
                this.match(CPP14Parser.Ellipsis);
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
    public throwExpression(): ThrowExpressionContext {
        let localContext = new ThrowExpressionContext(this.context, this.state);
        this.enterRule(localContext, 374, CPP14Parser.RULE_throwExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 2012;
            this.match(CPP14Parser.Throw);
            this.state = 2014;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 1)) & ~0x1F) === 0 && ((1 << (_la - 1)) & 3599643775) !== 0) || ((((_la - 40)) & ~0x1F) === 0 && ((1 << (_la - 40)) & 1156066497) !== 0) || ((((_la - 72)) & ~0x1F) === 0 && ((1 << (_la - 72)) & 1014060209) !== 0) || ((((_la - 121)) & ~0x1F) === 0 && ((1 << (_la - 121)) & 4227) !== 0)) {
                {
                this.state = 2013;
                this.assignmentExpression();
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
    public exceptionSpecification(): ExceptionSpecificationContext {
        let localContext = new ExceptionSpecificationContext(this.context, this.state);
        this.enterRule(localContext, 376, CPP14Parser.RULE_exceptionSpecification);
        try {
            this.state = 2018;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case CPP14Parser.Throw:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 2016;
                this.dynamicExceptionSpecification();
                }
                break;
            case CPP14Parser.Noexcept:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 2017;
                this.noeExceptSpecification();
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
    public dynamicExceptionSpecification(): DynamicExceptionSpecificationContext {
        let localContext = new DynamicExceptionSpecificationContext(this.context, this.state);
        this.enterRule(localContext, 378, CPP14Parser.RULE_dynamicExceptionSpecification);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 2020;
            this.match(CPP14Parser.Throw);
            this.state = 2021;
            this.match(CPP14Parser.LeftParen);
            this.state = 2023;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 2356961280) !== 0) || ((((_la - 34)) & ~0x1F) === 0 && ((1 << (_la - 34)) & 402665537) !== 0) || ((((_la - 67)) & ~0x1F) === 0 && ((1 << (_la - 67)) & 236545) !== 0) || _la === 128 || _la === 133) {
                {
                this.state = 2022;
                this.typeIdList();
                }
            }

            this.state = 2025;
            this.match(CPP14Parser.RightParen);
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
    public typeIdList(): TypeIdListContext {
        let localContext = new TypeIdListContext(this.context, this.state);
        this.enterRule(localContext, 380, CPP14Parser.RULE_typeIdList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 2027;
            this.theTypeId();
            this.state = 2029;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 132) {
                {
                this.state = 2028;
                this.match(CPP14Parser.Ellipsis);
                }
            }

            this.state = 2038;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 123) {
                {
                {
                this.state = 2031;
                this.match(CPP14Parser.Comma);
                this.state = 2032;
                this.theTypeId();
                this.state = 2034;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 132) {
                    {
                    this.state = 2033;
                    this.match(CPP14Parser.Ellipsis);
                    }
                }

                }
                }
                this.state = 2040;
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
    public noeExceptSpecification(): NoeExceptSpecificationContext {
        let localContext = new NoeExceptSpecificationContext(this.context, this.state);
        this.enterRule(localContext, 382, CPP14Parser.RULE_noeExceptSpecification);
        try {
            this.state = 2047;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 296, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 2041;
                this.match(CPP14Parser.Noexcept);
                this.state = 2042;
                this.match(CPP14Parser.LeftParen);
                this.state = 2043;
                this.constantExpression();
                this.state = 2044;
                this.match(CPP14Parser.RightParen);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 2046;
                this.match(CPP14Parser.Noexcept);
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
    public theOperator(): TheOperatorContext {
        let localContext = new TheOperatorContext(this.context, this.state);
        this.enterRule(localContext, 384, CPP14Parser.RULE_theOperator);
        try {
            this.state = 2100;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 299, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 2049;
                this.match(CPP14Parser.New);
                this.state = 2052;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 297, this.context) ) {
                case 1:
                    {
                    this.state = 2050;
                    this.match(CPP14Parser.LeftBracket);
                    this.state = 2051;
                    this.match(CPP14Parser.RightBracket);
                    }
                    break;
                }
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 2054;
                this.match(CPP14Parser.Delete);
                this.state = 2057;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 298, this.context) ) {
                case 1:
                    {
                    this.state = 2055;
                    this.match(CPP14Parser.LeftBracket);
                    this.state = 2056;
                    this.match(CPP14Parser.RightBracket);
                    }
                    break;
                }
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 2059;
                this.match(CPP14Parser.Plus);
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 2060;
                this.match(CPP14Parser.Minus);
                }
                break;
            case 5:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 2061;
                this.match(CPP14Parser.Star);
                }
                break;
            case 6:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 2062;
                this.match(CPP14Parser.Div);
                }
                break;
            case 7:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 2063;
                this.match(CPP14Parser.Mod);
                }
                break;
            case 8:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 2064;
                this.match(CPP14Parser.Caret);
                }
                break;
            case 9:
                this.enterOuterAlt(localContext, 9);
                {
                this.state = 2065;
                this.match(CPP14Parser.And);
                }
                break;
            case 10:
                this.enterOuterAlt(localContext, 10);
                {
                this.state = 2066;
                this.match(CPP14Parser.Or);
                }
                break;
            case 11:
                this.enterOuterAlt(localContext, 11);
                {
                this.state = 2067;
                this.match(CPP14Parser.Tilde);
                }
                break;
            case 12:
                this.enterOuterAlt(localContext, 12);
                {
                this.state = 2068;
                this.match(CPP14Parser.Not);
                }
                break;
            case 13:
                this.enterOuterAlt(localContext, 13);
                {
                this.state = 2069;
                this.match(CPP14Parser.Assign);
                }
                break;
            case 14:
                this.enterOuterAlt(localContext, 14);
                {
                this.state = 2070;
                this.match(CPP14Parser.Greater);
                }
                break;
            case 15:
                this.enterOuterAlt(localContext, 15);
                {
                this.state = 2071;
                this.match(CPP14Parser.Less);
                }
                break;
            case 16:
                this.enterOuterAlt(localContext, 16);
                {
                this.state = 2072;
                this.match(CPP14Parser.GreaterEqual);
                }
                break;
            case 17:
                this.enterOuterAlt(localContext, 17);
                {
                this.state = 2073;
                this.match(CPP14Parser.PlusAssign);
                }
                break;
            case 18:
                this.enterOuterAlt(localContext, 18);
                {
                this.state = 2074;
                this.match(CPP14Parser.MinusAssign);
                }
                break;
            case 19:
                this.enterOuterAlt(localContext, 19);
                {
                this.state = 2075;
                this.match(CPP14Parser.StarAssign);
                }
                break;
            case 20:
                this.enterOuterAlt(localContext, 20);
                {
                this.state = 2076;
                this.match(CPP14Parser.ModAssign);
                }
                break;
            case 21:
                this.enterOuterAlt(localContext, 21);
                {
                this.state = 2077;
                this.match(CPP14Parser.XorAssign);
                }
                break;
            case 22:
                this.enterOuterAlt(localContext, 22);
                {
                this.state = 2078;
                this.match(CPP14Parser.AndAssign);
                }
                break;
            case 23:
                this.enterOuterAlt(localContext, 23);
                {
                this.state = 2079;
                this.match(CPP14Parser.OrAssign);
                }
                break;
            case 24:
                this.enterOuterAlt(localContext, 24);
                {
                this.state = 2080;
                this.match(CPP14Parser.Less);
                this.state = 2081;
                this.match(CPP14Parser.Less);
                }
                break;
            case 25:
                this.enterOuterAlt(localContext, 25);
                {
                this.state = 2082;
                this.match(CPP14Parser.Greater);
                this.state = 2083;
                this.match(CPP14Parser.Greater);
                }
                break;
            case 26:
                this.enterOuterAlt(localContext, 26);
                {
                this.state = 2084;
                this.match(CPP14Parser.RightShiftAssign);
                }
                break;
            case 27:
                this.enterOuterAlt(localContext, 27);
                {
                this.state = 2085;
                this.match(CPP14Parser.LeftShiftAssign);
                }
                break;
            case 28:
                this.enterOuterAlt(localContext, 28);
                {
                this.state = 2086;
                this.match(CPP14Parser.Equal);
                }
                break;
            case 29:
                this.enterOuterAlt(localContext, 29);
                {
                this.state = 2087;
                this.match(CPP14Parser.NotEqual);
                }
                break;
            case 30:
                this.enterOuterAlt(localContext, 30);
                {
                this.state = 2088;
                this.match(CPP14Parser.LessEqual);
                }
                break;
            case 31:
                this.enterOuterAlt(localContext, 31);
                {
                this.state = 2089;
                this.match(CPP14Parser.AndAnd);
                }
                break;
            case 32:
                this.enterOuterAlt(localContext, 32);
                {
                this.state = 2090;
                this.match(CPP14Parser.OrOr);
                }
                break;
            case 33:
                this.enterOuterAlt(localContext, 33);
                {
                this.state = 2091;
                this.match(CPP14Parser.PlusPlus);
                }
                break;
            case 34:
                this.enterOuterAlt(localContext, 34);
                {
                this.state = 2092;
                this.match(CPP14Parser.MinusMinus);
                }
                break;
            case 35:
                this.enterOuterAlt(localContext, 35);
                {
                this.state = 2093;
                this.match(CPP14Parser.Comma);
                }
                break;
            case 36:
                this.enterOuterAlt(localContext, 36);
                {
                this.state = 2094;
                this.match(CPP14Parser.ArrowStar);
                }
                break;
            case 37:
                this.enterOuterAlt(localContext, 37);
                {
                this.state = 2095;
                this.match(CPP14Parser.Arrow);
                }
                break;
            case 38:
                this.enterOuterAlt(localContext, 38);
                {
                this.state = 2096;
                this.match(CPP14Parser.LeftParen);
                this.state = 2097;
                this.match(CPP14Parser.RightParen);
                }
                break;
            case 39:
                this.enterOuterAlt(localContext, 39);
                {
                this.state = 2098;
                this.match(CPP14Parser.LeftBracket);
                this.state = 2099;
                this.match(CPP14Parser.RightBracket);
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
    public literal(): LiteralContext {
        let localContext = new LiteralContext(this.context, this.state);
        this.enterRule(localContext, 386, CPP14Parser.RULE_literal);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 2102;
            _la = this.tokenStream.LA(1);
            if(!((((_la) & ~0x1F) === 0 && ((1 << _la) & 254) !== 0))) {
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

    public override sempred(localContext: antlr.ParserRuleContext | null, ruleIndex: number, predIndex: number): boolean {
        switch (ruleIndex) {
        case 5:
            return this.nestedNameSpecifier_sempred(localContext as NestedNameSpecifierContext, predIndex);
        case 15:
            return this.postfixExpression_sempred(localContext as PostfixExpressionContext, predIndex);
        case 25:
            return this.noPointerNewDeclarator_sempred(localContext as NoPointerNewDeclaratorContext, predIndex);
        case 116:
            return this.noPointerDeclarator_sempred(localContext as NoPointerDeclaratorContext, predIndex);
        }
        return true;
    }
    private nestedNameSpecifier_sempred(localContext: NestedNameSpecifierContext | null, predIndex: number): boolean {
        switch (predIndex) {
        case 0:
            return this.precpred(this.context, 1);
        }
        return true;
    }
    private postfixExpression_sempred(localContext: PostfixExpressionContext | null, predIndex: number): boolean {
        switch (predIndex) {
        case 1:
            return this.precpred(this.context, 7);
        case 2:
            return this.precpred(this.context, 6);
        case 3:
            return this.precpred(this.context, 4);
        case 4:
            return this.precpred(this.context, 3);
        }
        return true;
    }
    private noPointerNewDeclarator_sempred(localContext: NoPointerNewDeclaratorContext | null, predIndex: number): boolean {
        switch (predIndex) {
        case 5:
            return this.precpred(this.context, 1);
        }
        return true;
    }
    private noPointerDeclarator_sempred(localContext: NoPointerDeclaratorContext | null, predIndex: number): boolean {
        switch (predIndex) {
        case 6:
            return this.precpred(this.context, 2);
        }
        return true;
    }

    public static readonly _serializedATN: number[] = [
        4,1,146,2105,2,0,7,0,2,1,7,1,2,2,7,2,2,3,7,3,2,4,7,4,2,5,7,5,2,6,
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
        91,2,92,7,92,2,93,7,93,2,94,7,94,2,95,7,95,2,96,7,96,2,97,7,97,2,
        98,7,98,2,99,7,99,2,100,7,100,2,101,7,101,2,102,7,102,2,103,7,103,
        2,104,7,104,2,105,7,105,2,106,7,106,2,107,7,107,2,108,7,108,2,109,
        7,109,2,110,7,110,2,111,7,111,2,112,7,112,2,113,7,113,2,114,7,114,
        2,115,7,115,2,116,7,116,2,117,7,117,2,118,7,118,2,119,7,119,2,120,
        7,120,2,121,7,121,2,122,7,122,2,123,7,123,2,124,7,124,2,125,7,125,
        2,126,7,126,2,127,7,127,2,128,7,128,2,129,7,129,2,130,7,130,2,131,
        7,131,2,132,7,132,2,133,7,133,2,134,7,134,2,135,7,135,2,136,7,136,
        2,137,7,137,2,138,7,138,2,139,7,139,2,140,7,140,2,141,7,141,2,142,
        7,142,2,143,7,143,2,144,7,144,2,145,7,145,2,146,7,146,2,147,7,147,
        2,148,7,148,2,149,7,149,2,150,7,150,2,151,7,151,2,152,7,152,2,153,
        7,153,2,154,7,154,2,155,7,155,2,156,7,156,2,157,7,157,2,158,7,158,
        2,159,7,159,2,160,7,160,2,161,7,161,2,162,7,162,2,163,7,163,2,164,
        7,164,2,165,7,165,2,166,7,166,2,167,7,167,2,168,7,168,2,169,7,169,
        2,170,7,170,2,171,7,171,2,172,7,172,2,173,7,173,2,174,7,174,2,175,
        7,175,2,176,7,176,2,177,7,177,2,178,7,178,2,179,7,179,2,180,7,180,
        2,181,7,181,2,182,7,182,2,183,7,183,2,184,7,184,2,185,7,185,2,186,
        7,186,2,187,7,187,2,188,7,188,2,189,7,189,2,190,7,190,2,191,7,191,
        2,192,7,192,2,193,7,193,1,0,3,0,390,8,0,1,0,1,0,1,1,4,1,395,8,1,
        11,1,12,1,396,1,1,1,1,1,1,1,1,1,1,1,1,1,1,3,1,406,8,1,1,2,1,2,3,
        2,410,8,2,1,3,1,3,1,3,1,3,1,3,1,3,1,3,3,3,419,8,3,1,3,3,3,422,8,
        3,1,4,1,4,3,4,426,8,4,1,4,1,4,1,5,1,5,1,5,1,5,3,5,434,8,5,1,5,1,
        5,1,5,1,5,1,5,3,5,441,8,5,1,5,3,5,444,8,5,1,5,5,5,447,8,5,10,5,12,
        5,450,9,5,1,6,1,6,3,6,454,8,6,1,6,1,6,1,7,1,7,3,7,460,8,7,1,7,1,
        7,1,8,1,8,1,8,1,8,3,8,468,8,8,3,8,470,8,8,1,9,1,9,1,10,1,10,1,10,
        5,10,477,8,10,10,10,12,10,480,9,10,1,10,3,10,483,8,10,1,11,1,11,
        3,11,487,8,11,1,12,3,12,490,8,12,1,12,1,12,3,12,494,8,12,1,13,3,
        13,497,8,13,1,13,1,13,1,13,1,14,1,14,3,14,504,8,14,1,14,1,14,3,14,
        508,8,14,1,14,3,14,511,8,14,1,14,3,14,514,8,14,1,14,3,14,517,8,14,
        1,15,1,15,1,15,1,15,3,15,523,8,15,1,15,1,15,3,15,527,8,15,1,15,1,
        15,3,15,531,8,15,1,15,1,15,1,15,1,15,1,15,1,15,1,15,1,15,1,15,1,
        15,1,15,1,15,3,15,545,8,15,1,15,1,15,3,15,549,8,15,1,15,1,15,1,15,
        1,15,3,15,555,8,15,1,15,1,15,1,15,1,15,1,15,3,15,562,8,15,1,15,1,
        15,1,15,1,15,3,15,568,8,15,1,15,1,15,3,15,572,8,15,1,15,1,15,5,15,
        576,8,15,10,15,12,15,579,9,15,1,16,1,16,1,17,1,17,1,18,3,18,586,
        8,18,1,18,1,18,1,18,3,18,591,8,18,1,18,1,18,1,18,1,18,1,18,1,18,
        1,18,1,18,1,18,1,18,1,18,3,18,604,8,18,1,19,1,19,1,19,1,19,1,19,
        3,19,611,8,19,1,19,1,19,1,19,1,19,1,19,1,19,1,19,1,19,1,19,1,19,
        3,19,623,8,19,1,19,1,19,1,19,1,19,1,19,1,19,1,19,1,19,3,19,633,8,
        19,1,20,1,20,1,21,3,21,638,8,21,1,21,1,21,3,21,642,8,21,1,21,1,21,
        1,21,1,21,1,21,3,21,649,8,21,1,21,3,21,652,8,21,1,22,1,22,1,22,1,
        22,1,23,1,23,3,23,660,8,23,1,24,1,24,3,24,664,8,24,1,24,3,24,667,
        8,24,1,25,1,25,1,25,1,25,1,25,3,25,674,8,25,1,25,1,25,1,25,1,25,
        1,25,3,25,681,8,25,5,25,683,8,25,10,25,12,25,686,9,25,1,26,1,26,
        3,26,690,8,26,1,26,1,26,3,26,694,8,26,1,27,3,27,697,8,27,1,27,1,
        27,1,27,3,27,702,8,27,1,27,1,27,1,28,1,28,1,28,1,28,1,28,1,29,1,
        29,1,29,1,29,1,29,1,29,3,29,717,8,29,1,30,1,30,1,30,5,30,722,8,30,
        10,30,12,30,725,9,30,1,31,1,31,1,31,5,31,730,8,31,10,31,12,31,733,
        9,31,1,32,1,32,1,32,5,32,738,8,32,10,32,12,32,741,9,32,1,33,1,33,
        1,33,1,33,5,33,747,8,33,10,33,12,33,750,9,33,1,34,1,34,1,34,1,34,
        3,34,756,8,34,1,35,1,35,1,35,5,35,761,8,35,10,35,12,35,764,9,35,
        1,36,1,36,1,36,5,36,769,8,36,10,36,12,36,772,9,36,1,37,1,37,1,37,
        5,37,777,8,37,10,37,12,37,780,9,37,1,38,1,38,1,38,5,38,785,8,38,
        10,38,12,38,788,9,38,1,39,1,39,1,39,5,39,793,8,39,10,39,12,39,796,
        9,39,1,40,1,40,1,40,5,40,801,8,40,10,40,12,40,804,9,40,1,41,1,41,
        1,41,5,41,809,8,41,10,41,12,41,812,9,41,1,42,1,42,1,42,1,42,1,42,
        1,42,3,42,820,8,42,1,43,1,43,1,43,1,43,1,43,1,43,3,43,828,8,43,1,
        44,1,44,1,45,1,45,1,45,5,45,835,8,45,10,45,12,45,838,9,45,1,46,1,
        46,1,47,1,47,1,47,3,47,845,8,47,1,47,1,47,1,47,1,47,1,47,1,47,3,
        47,853,8,47,3,47,855,8,47,1,48,3,48,858,8,48,1,48,1,48,1,48,1,48,
        3,48,864,8,48,1,48,1,48,1,48,1,49,3,49,870,8,49,1,49,1,49,1,50,1,
        50,3,50,876,8,50,1,50,1,50,1,51,4,51,881,8,51,11,51,12,51,882,1,
        52,1,52,1,52,1,52,1,52,1,52,1,52,3,52,892,8,52,1,52,1,52,1,52,1,
        52,1,52,1,52,3,52,900,8,52,1,53,1,53,3,53,904,8,53,1,53,1,53,1,53,
        1,53,1,53,3,53,911,8,53,3,53,913,8,53,1,54,1,54,1,54,1,54,1,54,1,
        54,1,54,1,54,1,54,1,54,1,54,1,54,1,54,1,54,1,54,1,54,1,54,1,54,3,
        54,933,8,54,1,54,1,54,3,54,937,8,54,1,54,1,54,1,54,1,54,3,54,943,
        8,54,1,54,1,54,1,54,3,54,948,8,54,1,55,1,55,3,55,952,8,55,1,56,3,
        56,955,8,56,1,56,1,56,1,56,1,57,1,57,3,57,962,8,57,1,58,1,58,1,58,
        1,58,1,58,3,58,969,8,58,1,58,1,58,3,58,973,8,58,1,58,1,58,1,59,1,
        59,1,60,4,60,980,8,60,11,60,12,60,981,1,61,1,61,1,61,1,61,1,61,1,
        61,1,61,1,61,1,61,3,61,993,8,61,1,62,1,62,1,62,1,62,1,62,1,62,1,
        62,1,62,3,62,1003,8,62,1,63,1,63,1,63,3,63,1008,8,63,1,63,1,63,1,
        63,1,63,1,64,3,64,1015,8,64,1,64,3,64,1018,8,64,1,64,1,64,1,64,3,
        64,1023,8,64,1,64,1,64,1,64,3,64,1028,8,64,1,65,1,65,1,65,1,65,1,
        65,1,65,1,65,1,65,1,66,1,66,1,67,1,67,1,67,1,68,1,68,1,68,1,68,1,
        68,1,68,3,68,1049,8,68,1,69,4,69,1052,8,69,11,69,12,69,1053,1,69,
        3,69,1057,8,69,1,70,1,70,1,71,1,71,1,72,1,72,1,73,1,73,1,73,3,73,
        1068,8,73,1,74,1,74,1,74,1,74,3,74,1074,8,74,1,75,4,75,1077,8,75,
        11,75,12,75,1078,1,75,3,75,1082,8,75,1,76,4,76,1085,8,76,11,76,12,
        76,1086,1,76,3,76,1090,8,76,1,77,1,77,1,78,1,78,1,79,3,79,1097,8,
        79,1,79,1,79,1,79,1,79,1,79,1,79,1,79,1,79,1,79,1,79,1,79,1,79,1,
        79,1,79,1,79,1,79,1,79,1,79,1,79,1,79,1,79,1,79,3,79,1121,8,79,1,
        80,1,80,1,80,1,80,3,80,1127,8,80,1,81,1,81,1,81,1,81,3,81,1133,8,
        81,1,81,1,81,1,82,1,82,1,82,1,82,3,82,1141,8,82,1,82,1,82,1,83,1,
        83,3,83,1147,8,83,1,83,3,83,1150,8,83,1,83,3,83,1153,8,83,1,83,1,
        83,1,83,1,83,3,83,1159,8,83,1,83,1,83,3,83,1163,8,83,1,83,1,83,3,
        83,1167,8,83,1,83,3,83,1170,8,83,1,84,1,84,1,85,1,85,1,85,1,85,3,
        85,1178,8,85,3,85,1180,8,85,1,85,1,85,1,86,1,86,3,86,1186,8,86,1,
        86,3,86,1189,8,86,1,86,3,86,1192,8,86,1,86,3,86,1195,8,86,1,87,1,
        87,3,87,1199,8,87,1,87,1,87,3,87,1203,8,87,1,87,1,87,1,88,1,88,3,
        88,1209,8,88,1,89,1,89,1,89,1,90,1,90,1,90,5,90,1217,8,90,10,90,
        12,90,1220,9,90,1,91,1,91,1,91,3,91,1225,8,91,1,92,1,92,1,93,1,93,
        3,93,1231,8,93,1,94,1,94,1,95,3,95,1236,8,95,1,95,1,95,1,95,3,95,
        1241,8,95,1,95,1,95,3,95,1245,8,95,1,95,1,95,1,96,1,96,1,97,1,97,
        1,97,1,97,1,97,1,97,1,98,3,98,1258,8,98,1,98,1,98,1,99,1,99,3,99,
        1264,8,99,1,99,1,99,3,99,1268,8,99,1,99,1,99,1,99,1,100,3,100,1274,
        8,100,1,100,1,100,1,100,3,100,1279,8,100,1,100,1,100,1,100,1,101,
        1,101,1,101,1,101,1,101,1,101,1,102,1,102,1,102,1,102,3,102,1294,
        8,102,1,102,1,102,3,102,1298,8,102,1,103,4,103,1301,8,103,11,103,
        12,103,1302,1,104,1,104,1,104,3,104,1308,8,104,1,104,1,104,1,104,
        3,104,1313,8,104,1,105,1,105,1,105,1,105,3,105,1319,8,105,1,105,
        3,105,1322,8,105,1,105,1,105,1,106,1,106,1,106,5,106,1329,8,106,
        10,106,12,106,1332,9,106,1,106,3,106,1335,8,106,1,107,1,107,1,107,
        3,107,1340,8,107,1,107,1,107,3,107,1344,8,107,1,108,1,108,1,109,
        1,109,3,109,1350,8,109,1,109,1,109,1,110,4,110,1355,8,110,11,110,
        12,110,1356,1,111,1,111,1,111,1,111,1,111,1,111,1,111,1,111,1,111,
        1,111,1,111,1,111,1,111,4,111,1372,8,111,11,111,12,111,1373,3,111,
        1376,8,111,1,112,1,112,1,112,5,112,1381,8,112,10,112,12,112,1384,
        9,112,1,113,1,113,3,113,1388,8,113,1,114,1,114,1,114,1,114,1,114,
        3,114,1395,8,114,1,115,1,115,3,115,1399,8,115,5,115,1401,8,115,10,
        115,12,115,1404,9,115,1,115,1,115,1,116,1,116,1,116,3,116,1411,8,
        116,1,116,1,116,1,116,1,116,3,116,1417,8,116,1,116,1,116,1,116,1,
        116,3,116,1423,8,116,1,116,1,116,3,116,1427,8,116,3,116,1429,8,116,
        5,116,1431,8,116,10,116,12,116,1434,9,116,1,117,1,117,3,117,1438,
        8,117,1,117,1,117,3,117,1442,8,117,1,117,3,117,1445,8,117,1,117,
        3,117,1448,8,117,1,117,3,117,1451,8,117,1,118,1,118,1,118,3,118,
        1456,8,118,1,119,1,119,3,119,1460,8,119,1,119,3,119,1463,8,119,1,
        119,1,119,3,119,1467,8,119,1,119,3,119,1470,8,119,3,119,1472,8,119,
        1,120,4,120,1475,8,120,11,120,12,120,1476,1,121,1,121,1,122,1,122,
        1,123,3,123,1484,8,123,1,123,1,123,1,124,1,124,3,124,1490,8,124,
        1,125,1,125,3,125,1494,8,125,1,125,1,125,1,125,1,125,3,125,1500,
        8,125,1,126,5,126,1503,8,126,10,126,12,126,1506,9,126,1,126,1,126,
        3,126,1510,8,126,1,127,1,127,1,127,3,127,1515,8,127,1,127,1,127,
        3,127,1519,8,127,1,127,1,127,1,127,1,127,3,127,1525,8,127,1,127,
        1,127,1,127,3,127,1530,8,127,1,127,1,127,3,127,1534,8,127,5,127,
        1536,8,127,10,127,12,127,1539,9,127,1,128,5,128,1542,8,128,10,128,
        12,128,1545,9,128,1,128,1,128,1,129,1,129,1,129,1,129,3,129,1553,
        8,129,1,129,1,129,3,129,1557,8,129,5,129,1559,8,129,10,129,12,129,
        1562,9,129,1,130,1,130,3,130,1566,8,130,1,130,3,130,1569,8,130,1,
        131,1,131,1,131,5,131,1574,8,131,10,131,12,131,1577,9,131,1,132,
        3,132,1580,8,132,1,132,1,132,1,132,3,132,1585,8,132,3,132,1587,8,
        132,1,132,1,132,3,132,1591,8,132,1,133,5,133,1594,8,133,10,133,12,
        133,1597,9,133,1,133,1,133,5,133,1601,8,133,10,133,12,133,1604,9,
        133,1,133,3,133,1607,8,133,1,134,1,134,3,134,1611,8,134,1,135,3,
        135,1614,8,135,1,135,3,135,1617,8,135,1,135,1,135,3,135,1621,8,135,
        1,135,1,135,1,136,3,136,1626,8,136,1,136,1,136,1,136,1,136,1,136,
        3,136,1633,8,136,1,137,1,137,1,137,1,137,1,137,3,137,1640,8,137,
        1,138,1,138,1,138,3,138,1645,8,138,1,139,1,139,3,139,1649,8,139,
        1,140,1,140,3,140,1653,8,140,1,140,1,140,1,140,3,140,1658,8,140,
        5,140,1660,8,140,10,140,12,140,1663,9,140,1,141,1,141,1,141,3,141,
        1668,8,141,3,141,1670,8,141,1,141,1,141,1,142,1,142,3,142,1676,8,
        142,1,143,1,143,1,143,3,143,1681,8,143,1,143,1,143,1,144,1,144,3,
        144,1687,8,144,1,144,1,144,3,144,1691,8,144,3,144,1693,8,144,1,144,
        3,144,1696,8,144,1,144,1,144,3,144,1700,8,144,1,144,1,144,3,144,
        1704,8,144,3,144,1706,8,144,3,144,1708,8,144,1,145,3,145,1711,8,
        145,1,145,1,145,1,146,1,146,1,147,1,147,1,148,1,148,1,148,1,148,
        4,148,1723,8,148,11,148,12,148,1724,1,149,3,149,1728,8,149,1,149,
        3,149,1731,8,149,1,149,3,149,1734,8,149,1,149,1,149,1,149,1,149,
        1,149,1,149,1,149,3,149,1743,8,149,1,150,1,150,1,150,5,150,1748,
        8,150,10,150,12,150,1751,9,150,1,151,1,151,1,151,3,151,1756,8,151,
        1,151,1,151,3,151,1760,8,151,1,151,3,151,1763,8,151,1,151,3,151,
        1766,8,151,1,151,1,151,3,151,1770,8,151,1,152,4,152,1773,8,152,11,
        152,12,152,1774,1,153,1,153,1,154,1,154,1,154,1,155,1,155,1,155,
        1,156,1,156,3,156,1787,8,156,1,156,1,156,1,156,3,156,1792,8,156,
        5,156,1794,8,156,10,156,12,156,1797,9,156,1,157,3,157,1800,8,157,
        1,157,1,157,1,157,3,157,1805,8,157,1,157,1,157,1,157,3,157,1810,
        8,157,1,157,1,157,3,157,1814,8,157,1,158,3,158,1817,8,158,1,158,
        1,158,3,158,1821,8,158,1,159,1,159,1,160,1,160,1,161,1,161,1,161,
        1,162,1,162,3,162,1832,8,162,1,163,1,163,3,163,1836,8,163,1,164,
        1,164,1,164,1,165,1,165,3,165,1843,8,165,1,165,1,165,1,165,3,165,
        1848,8,165,5,165,1850,8,165,10,165,12,165,1853,9,165,1,166,1,166,
        1,166,3,166,1858,8,166,1,166,1,166,3,166,1862,8,166,1,167,1,167,
        3,167,1866,8,167,1,168,1,168,1,168,1,169,1,169,1,169,1,169,3,169,
        1875,8,169,1,170,1,170,1,170,1,170,1,170,1,170,1,171,1,171,1,171,
        5,171,1886,8,171,10,171,12,171,1889,9,171,1,172,1,172,3,172,1893,
        8,172,1,173,1,173,1,173,1,173,1,173,3,173,1900,8,173,1,173,1,173,
        3,173,1904,8,173,1,173,3,173,1907,8,173,1,173,3,173,1910,8,173,1,
        173,3,173,1913,8,173,1,173,1,173,3,173,1917,8,173,1,174,1,174,1,
        174,3,174,1922,8,174,1,174,1,174,1,175,1,175,1,175,3,175,1929,8,
        175,1,175,1,175,3,175,1933,8,175,1,175,1,175,3,175,1937,8,175,1,
        176,1,176,1,177,1,177,3,177,1943,8,177,1,177,1,177,1,177,3,177,1948,
        8,177,5,177,1950,8,177,10,177,12,177,1953,9,177,1,178,1,178,1,178,
        3,178,1958,8,178,1,179,1,179,1,179,1,179,3,179,1964,8,179,1,179,
        3,179,1967,8,179,1,180,3,180,1970,8,180,1,180,1,180,1,180,1,181,
        1,181,1,181,1,181,1,181,1,182,1,182,1,182,1,182,1,183,1,183,3,183,
        1986,8,183,1,183,1,183,1,183,1,184,4,184,1992,8,184,11,184,12,184,
        1993,1,185,1,185,1,185,1,185,1,185,1,185,1,186,3,186,2003,8,186,
        1,186,1,186,1,186,3,186,2008,8,186,1,186,3,186,2011,8,186,1,187,
        1,187,3,187,2015,8,187,1,188,1,188,3,188,2019,8,188,1,189,1,189,
        1,189,3,189,2024,8,189,1,189,1,189,1,190,1,190,3,190,2030,8,190,
        1,190,1,190,1,190,3,190,2035,8,190,5,190,2037,8,190,10,190,12,190,
        2040,9,190,1,191,1,191,1,191,1,191,1,191,1,191,3,191,2048,8,191,
        1,192,1,192,1,192,3,192,2053,8,192,1,192,1,192,1,192,3,192,2058,
        8,192,1,192,1,192,1,192,1,192,1,192,1,192,1,192,1,192,1,192,1,192,
        1,192,1,192,1,192,1,192,1,192,1,192,1,192,1,192,1,192,1,192,1,192,
        1,192,1,192,1,192,1,192,1,192,1,192,1,192,1,192,1,192,1,192,1,192,
        1,192,1,192,1,192,1,192,1,192,1,192,1,192,1,192,1,192,3,192,2101,
        8,192,1,193,1,193,1,193,2,1053,1602,4,10,30,50,232,194,0,2,4,6,8,
        10,12,14,16,18,20,22,24,26,28,30,32,34,36,38,40,42,44,46,48,50,52,
        54,56,58,60,62,64,66,68,70,72,74,76,78,80,82,84,86,88,90,92,94,96,
        98,100,102,104,106,108,110,112,114,116,118,120,122,124,126,128,130,
        132,134,136,138,140,142,144,146,148,150,152,154,156,158,160,162,
        164,166,168,170,172,174,176,178,180,182,184,186,188,190,192,194,
        196,198,200,202,204,206,208,210,212,214,216,218,220,222,224,226,
        228,230,232,234,236,238,240,242,244,246,248,250,252,254,256,258,
        260,262,264,266,268,270,272,274,276,278,280,282,284,286,288,290,
        292,294,296,298,300,302,304,306,308,310,312,314,316,318,320,322,
        324,326,328,330,332,334,336,338,340,342,344,346,348,350,352,354,
        356,358,360,362,364,366,368,370,372,374,376,378,380,382,384,386,
        0,23,2,0,98,98,102,102,4,0,24,24,32,32,59,59,66,66,2,0,125,125,130,
        130,1,0,121,122,2,0,92,94,98,101,2,0,124,124,131,131,1,0,94,96,1,
        0,92,93,2,0,103,104,117,118,1,0,115,116,2,0,102,102,105,114,5,0,
        37,37,48,48,58,58,64,64,71,71,3,0,35,35,45,45,81,81,2,0,47,47,61,
        61,2,0,62,62,79,79,2,0,21,21,67,67,1,0,86,91,2,0,98,98,119,119,2,
        0,22,22,83,83,1,0,28,29,2,0,39,39,54,54,1,0,55,57,1,0,1,7,2335,0,
        389,1,0,0,0,2,405,1,0,0,0,4,409,1,0,0,0,6,421,1,0,0,0,8,423,1,0,
        0,0,10,429,1,0,0,0,12,451,1,0,0,0,14,457,1,0,0,0,16,469,1,0,0,0,
        18,471,1,0,0,0,20,473,1,0,0,0,22,486,1,0,0,0,24,493,1,0,0,0,26,496,
        1,0,0,0,28,501,1,0,0,0,30,548,1,0,0,0,32,580,1,0,0,0,34,582,1,0,
        0,0,36,603,1,0,0,0,38,632,1,0,0,0,40,634,1,0,0,0,42,637,1,0,0,0,
        44,653,1,0,0,0,46,657,1,0,0,0,48,666,1,0,0,0,50,668,1,0,0,0,52,693,
        1,0,0,0,54,696,1,0,0,0,56,705,1,0,0,0,58,716,1,0,0,0,60,718,1,0,
        0,0,62,726,1,0,0,0,64,734,1,0,0,0,66,742,1,0,0,0,68,755,1,0,0,0,
        70,757,1,0,0,0,72,765,1,0,0,0,74,773,1,0,0,0,76,781,1,0,0,0,78,789,
        1,0,0,0,80,797,1,0,0,0,82,805,1,0,0,0,84,813,1,0,0,0,86,827,1,0,
        0,0,88,829,1,0,0,0,90,831,1,0,0,0,92,839,1,0,0,0,94,854,1,0,0,0,
        96,857,1,0,0,0,98,869,1,0,0,0,100,873,1,0,0,0,102,880,1,0,0,0,104,
        899,1,0,0,0,106,912,1,0,0,0,108,947,1,0,0,0,110,951,1,0,0,0,112,
        954,1,0,0,0,114,961,1,0,0,0,116,972,1,0,0,0,118,976,1,0,0,0,120,
        979,1,0,0,0,122,992,1,0,0,0,124,1002,1,0,0,0,126,1004,1,0,0,0,128,
        1027,1,0,0,0,130,1029,1,0,0,0,132,1037,1,0,0,0,134,1039,1,0,0,0,
        136,1048,1,0,0,0,138,1051,1,0,0,0,140,1058,1,0,0,0,142,1060,1,0,
        0,0,144,1062,1,0,0,0,146,1067,1,0,0,0,148,1073,1,0,0,0,150,1076,
        1,0,0,0,152,1084,1,0,0,0,154,1091,1,0,0,0,156,1093,1,0,0,0,158,1120,
        1,0,0,0,160,1126,1,0,0,0,162,1128,1,0,0,0,164,1136,1,0,0,0,166,1169,
        1,0,0,0,168,1171,1,0,0,0,170,1173,1,0,0,0,172,1183,1,0,0,0,174,1196,
        1,0,0,0,176,1206,1,0,0,0,178,1210,1,0,0,0,180,1213,1,0,0,0,182,1221,
        1,0,0,0,184,1226,1,0,0,0,186,1230,1,0,0,0,188,1232,1,0,0,0,190,1235,
        1,0,0,0,192,1248,1,0,0,0,194,1250,1,0,0,0,196,1257,1,0,0,0,198,1261,
        1,0,0,0,200,1273,1,0,0,0,202,1283,1,0,0,0,204,1289,1,0,0,0,206,1300,
        1,0,0,0,208,1312,1,0,0,0,210,1314,1,0,0,0,212,1325,1,0,0,0,214,1339,
        1,0,0,0,216,1345,1,0,0,0,218,1347,1,0,0,0,220,1354,1,0,0,0,222,1375,
        1,0,0,0,224,1377,1,0,0,0,226,1385,1,0,0,0,228,1394,1,0,0,0,230,1402,
        1,0,0,0,232,1416,1,0,0,0,234,1435,1,0,0,0,236,1452,1,0,0,0,238,1471,
        1,0,0,0,240,1474,1,0,0,0,242,1478,1,0,0,0,244,1480,1,0,0,0,246,1483,
        1,0,0,0,248,1487,1,0,0,0,250,1499,1,0,0,0,252,1504,1,0,0,0,254,1524,
        1,0,0,0,256,1543,1,0,0,0,258,1548,1,0,0,0,260,1563,1,0,0,0,262,1570,
        1,0,0,0,264,1579,1,0,0,0,266,1595,1,0,0,0,268,1610,1,0,0,0,270,1613,
        1,0,0,0,272,1632,1,0,0,0,274,1639,1,0,0,0,276,1644,1,0,0,0,278,1648,
        1,0,0,0,280,1650,1,0,0,0,282,1664,1,0,0,0,284,1675,1,0,0,0,286,1677,
        1,0,0,0,288,1707,1,0,0,0,290,1710,1,0,0,0,292,1714,1,0,0,0,294,1716,
        1,0,0,0,296,1722,1,0,0,0,298,1742,1,0,0,0,300,1744,1,0,0,0,302,1769,
        1,0,0,0,304,1772,1,0,0,0,306,1776,1,0,0,0,308,1778,1,0,0,0,310,1781,
        1,0,0,0,312,1784,1,0,0,0,314,1799,1,0,0,0,316,1820,1,0,0,0,318,1822,
        1,0,0,0,320,1824,1,0,0,0,322,1826,1,0,0,0,324,1829,1,0,0,0,326,1833,
        1,0,0,0,328,1837,1,0,0,0,330,1840,1,0,0,0,332,1854,1,0,0,0,334,1865,
        1,0,0,0,336,1867,1,0,0,0,338,1870,1,0,0,0,340,1876,1,0,0,0,342,1882,
        1,0,0,0,344,1892,1,0,0,0,346,1903,1,0,0,0,348,1918,1,0,0,0,350,1936,
        1,0,0,0,352,1938,1,0,0,0,354,1940,1,0,0,0,356,1957,1,0,0,0,358,1959,
        1,0,0,0,360,1969,1,0,0,0,362,1974,1,0,0,0,364,1979,1,0,0,0,366,1983,
        1,0,0,0,368,1991,1,0,0,0,370,1995,1,0,0,0,372,2010,1,0,0,0,374,2012,
        1,0,0,0,376,2018,1,0,0,0,378,2020,1,0,0,0,380,2027,1,0,0,0,382,2047,
        1,0,0,0,384,2100,1,0,0,0,386,2102,1,0,0,0,388,390,3,120,60,0,389,
        388,1,0,0,0,389,390,1,0,0,0,390,391,1,0,0,0,391,392,5,0,0,1,392,
        1,1,0,0,0,393,395,3,386,193,0,394,393,1,0,0,0,395,396,1,0,0,0,396,
        394,1,0,0,0,396,397,1,0,0,0,397,406,1,0,0,0,398,406,5,70,0,0,399,
        400,5,86,0,0,400,401,3,90,45,0,401,402,5,87,0,0,402,406,1,0,0,0,
        403,406,3,4,2,0,404,406,3,12,6,0,405,394,1,0,0,0,405,398,1,0,0,0,
        405,399,1,0,0,0,405,403,1,0,0,0,405,404,1,0,0,0,406,3,1,0,0,0,407,
        410,3,6,3,0,408,410,3,8,4,0,409,407,1,0,0,0,409,408,1,0,0,0,410,
        5,1,0,0,0,411,422,5,133,0,0,412,422,3,336,168,0,413,422,3,322,161,
        0,414,422,3,338,169,0,415,418,5,100,0,0,416,419,3,284,142,0,417,
        419,3,162,81,0,418,416,1,0,0,0,418,417,1,0,0,0,419,422,1,0,0,0,420,
        422,3,350,175,0,421,411,1,0,0,0,421,412,1,0,0,0,421,413,1,0,0,0,
        421,414,1,0,0,0,421,415,1,0,0,0,421,420,1,0,0,0,422,7,1,0,0,0,423,
        425,3,10,5,0,424,426,5,69,0,0,425,424,1,0,0,0,425,426,1,0,0,0,426,
        427,1,0,0,0,427,428,3,6,3,0,428,9,1,0,0,0,429,433,6,5,-1,0,430,434,
        3,160,80,0,431,434,3,186,93,0,432,434,3,162,81,0,433,430,1,0,0,0,
        433,431,1,0,0,0,433,432,1,0,0,0,433,434,1,0,0,0,434,435,1,0,0,0,
        435,436,5,128,0,0,436,448,1,0,0,0,437,443,10,1,0,0,438,444,5,133,
        0,0,439,441,5,69,0,0,440,439,1,0,0,0,440,441,1,0,0,0,441,442,1,0,
        0,0,442,444,3,348,174,0,443,438,1,0,0,0,443,440,1,0,0,0,444,445,
        1,0,0,0,445,447,5,128,0,0,446,437,1,0,0,0,447,450,1,0,0,0,448,446,
        1,0,0,0,448,449,1,0,0,0,449,11,1,0,0,0,450,448,1,0,0,0,451,453,3,
        14,7,0,452,454,3,28,14,0,453,452,1,0,0,0,453,454,1,0,0,0,454,455,
        1,0,0,0,455,456,3,100,50,0,456,13,1,0,0,0,457,459,5,88,0,0,458,460,
        3,16,8,0,459,458,1,0,0,0,459,460,1,0,0,0,460,461,1,0,0,0,461,462,
        5,89,0,0,462,15,1,0,0,0,463,470,3,20,10,0,464,467,3,18,9,0,465,466,
        5,123,0,0,466,468,3,20,10,0,467,465,1,0,0,0,467,468,1,0,0,0,468,
        470,1,0,0,0,469,463,1,0,0,0,469,464,1,0,0,0,470,17,1,0,0,0,471,472,
        7,0,0,0,472,19,1,0,0,0,473,478,3,22,11,0,474,475,5,123,0,0,475,477,
        3,22,11,0,476,474,1,0,0,0,477,480,1,0,0,0,478,476,1,0,0,0,478,479,
        1,0,0,0,479,482,1,0,0,0,480,478,1,0,0,0,481,483,5,132,0,0,482,481,
        1,0,0,0,482,483,1,0,0,0,483,21,1,0,0,0,484,487,3,24,12,0,485,487,
        3,26,13,0,486,484,1,0,0,0,486,485,1,0,0,0,487,23,1,0,0,0,488,490,
        5,98,0,0,489,488,1,0,0,0,489,490,1,0,0,0,490,491,1,0,0,0,491,494,
        5,133,0,0,492,494,5,70,0,0,493,489,1,0,0,0,493,492,1,0,0,0,494,25,
        1,0,0,0,495,497,5,98,0,0,496,495,1,0,0,0,496,497,1,0,0,0,497,498,
        1,0,0,0,498,499,5,133,0,0,499,500,3,274,137,0,500,27,1,0,0,0,501,
        503,5,86,0,0,502,504,3,260,130,0,503,502,1,0,0,0,503,504,1,0,0,0,
        504,505,1,0,0,0,505,507,5,87,0,0,506,508,5,48,0,0,507,506,1,0,0,
        0,507,508,1,0,0,0,508,510,1,0,0,0,509,511,3,376,188,0,510,509,1,
        0,0,0,510,511,1,0,0,0,511,513,1,0,0,0,512,514,3,206,103,0,513,512,
        1,0,0,0,513,514,1,0,0,0,514,516,1,0,0,0,515,517,3,236,118,0,516,
        515,1,0,0,0,516,517,1,0,0,0,517,29,1,0,0,0,518,519,6,15,-1,0,519,
        549,3,2,1,0,520,523,3,158,79,0,521,523,3,358,179,0,522,520,1,0,0,
        0,522,521,1,0,0,0,523,530,1,0,0,0,524,526,5,86,0,0,525,527,3,34,
        17,0,526,525,1,0,0,0,526,527,1,0,0,0,527,528,1,0,0,0,528,531,5,87,
        0,0,529,531,3,282,141,0,530,524,1,0,0,0,530,529,1,0,0,0,531,549,
        1,0,0,0,532,533,7,1,0,0,533,534,5,103,0,0,534,535,3,248,124,0,535,
        536,5,104,0,0,536,537,5,86,0,0,537,538,3,90,45,0,538,539,5,87,0,
        0,539,549,1,0,0,0,540,541,3,32,16,0,541,544,5,86,0,0,542,545,3,90,
        45,0,543,545,3,248,124,0,544,542,1,0,0,0,544,543,1,0,0,0,545,546,
        1,0,0,0,546,547,5,87,0,0,547,549,1,0,0,0,548,518,1,0,0,0,548,522,
        1,0,0,0,548,532,1,0,0,0,548,540,1,0,0,0,549,577,1,0,0,0,550,551,
        10,7,0,0,551,554,5,88,0,0,552,555,3,90,45,0,553,555,3,282,141,0,
        554,552,1,0,0,0,554,553,1,0,0,0,555,556,1,0,0,0,556,557,5,89,0,0,
        557,576,1,0,0,0,558,559,10,6,0,0,559,561,5,86,0,0,560,562,3,34,17,
        0,561,560,1,0,0,0,561,562,1,0,0,0,562,563,1,0,0,0,563,576,5,87,0,
        0,564,565,10,4,0,0,565,571,7,2,0,0,566,568,5,69,0,0,567,566,1,0,
        0,0,567,568,1,0,0,0,568,569,1,0,0,0,569,572,3,4,2,0,570,572,3,36,
        18,0,571,567,1,0,0,0,571,570,1,0,0,0,572,576,1,0,0,0,573,574,10,
        3,0,0,574,576,7,3,0,0,575,550,1,0,0,0,575,558,1,0,0,0,575,564,1,
        0,0,0,575,573,1,0,0,0,576,579,1,0,0,0,577,575,1,0,0,0,577,578,1,
        0,0,0,578,31,1,0,0,0,579,577,1,0,0,0,580,581,5,76,0,0,581,33,1,0,
        0,0,582,583,3,280,140,0,583,35,1,0,0,0,584,586,3,10,5,0,585,584,
        1,0,0,0,585,586,1,0,0,0,586,590,1,0,0,0,587,588,3,160,80,0,588,589,
        5,128,0,0,589,591,1,0,0,0,590,587,1,0,0,0,590,591,1,0,0,0,591,592,
        1,0,0,0,592,593,5,100,0,0,593,604,3,160,80,0,594,595,3,10,5,0,595,
        596,5,69,0,0,596,597,3,348,174,0,597,598,5,128,0,0,598,599,5,100,
        0,0,599,600,3,160,80,0,600,604,1,0,0,0,601,602,5,100,0,0,602,604,
        3,162,81,0,603,585,1,0,0,0,603,594,1,0,0,0,603,601,1,0,0,0,604,37,
        1,0,0,0,605,633,3,30,15,0,606,611,5,121,0,0,607,611,5,122,0,0,608,
        611,3,40,20,0,609,611,5,63,0,0,610,606,1,0,0,0,610,607,1,0,0,0,610,
        608,1,0,0,0,610,609,1,0,0,0,611,612,1,0,0,0,612,633,3,38,19,0,613,
        622,5,63,0,0,614,615,5,86,0,0,615,616,3,248,124,0,616,617,5,87,0,
        0,617,623,1,0,0,0,618,619,5,132,0,0,619,620,5,86,0,0,620,621,5,133,
        0,0,621,623,5,87,0,0,622,614,1,0,0,0,622,618,1,0,0,0,623,633,1,0,
        0,0,624,625,5,11,0,0,625,626,5,86,0,0,626,627,3,248,124,0,627,628,
        5,87,0,0,628,633,1,0,0,0,629,633,3,56,28,0,630,633,3,42,21,0,631,
        633,3,54,27,0,632,605,1,0,0,0,632,610,1,0,0,0,632,613,1,0,0,0,632,
        624,1,0,0,0,632,629,1,0,0,0,632,630,1,0,0,0,632,631,1,0,0,0,633,
        39,1,0,0,0,634,635,7,4,0,0,635,41,1,0,0,0,636,638,5,128,0,0,637,
        636,1,0,0,0,637,638,1,0,0,0,638,639,1,0,0,0,639,641,5,50,0,0,640,
        642,3,44,22,0,641,640,1,0,0,0,641,642,1,0,0,0,642,648,1,0,0,0,643,
        649,3,46,23,0,644,645,5,86,0,0,645,646,3,248,124,0,646,647,5,87,
        0,0,647,649,1,0,0,0,648,643,1,0,0,0,648,644,1,0,0,0,649,651,1,0,
        0,0,650,652,3,52,26,0,651,650,1,0,0,0,651,652,1,0,0,0,652,43,1,0,
        0,0,653,654,5,86,0,0,654,655,3,34,17,0,655,656,5,87,0,0,656,45,1,
        0,0,0,657,659,3,150,75,0,658,660,3,48,24,0,659,658,1,0,0,0,659,660,
        1,0,0,0,660,47,1,0,0,0,661,663,3,238,119,0,662,664,3,48,24,0,663,
        662,1,0,0,0,663,664,1,0,0,0,664,667,1,0,0,0,665,667,3,50,25,0,666,
        661,1,0,0,0,666,665,1,0,0,0,667,49,1,0,0,0,668,669,6,25,-1,0,669,
        670,5,88,0,0,670,671,3,90,45,0,671,673,5,89,0,0,672,674,3,206,103,
        0,673,672,1,0,0,0,673,674,1,0,0,0,674,684,1,0,0,0,675,676,10,1,0,
        0,676,677,5,88,0,0,677,678,3,92,46,0,678,680,5,89,0,0,679,681,3,
        206,103,0,680,679,1,0,0,0,680,681,1,0,0,0,681,683,1,0,0,0,682,675,
        1,0,0,0,683,686,1,0,0,0,684,682,1,0,0,0,684,685,1,0,0,0,685,51,1,
        0,0,0,686,684,1,0,0,0,687,689,5,86,0,0,688,690,3,34,17,0,689,688,
        1,0,0,0,689,690,1,0,0,0,690,691,1,0,0,0,691,694,5,87,0,0,692,694,
        3,282,141,0,693,687,1,0,0,0,693,692,1,0,0,0,694,53,1,0,0,0,695,697,
        5,128,0,0,696,695,1,0,0,0,696,697,1,0,0,0,697,698,1,0,0,0,698,701,
        5,29,0,0,699,700,5,88,0,0,700,702,5,89,0,0,701,699,1,0,0,0,701,702,
        1,0,0,0,702,703,1,0,0,0,703,704,3,58,29,0,704,55,1,0,0,0,705,706,
        5,51,0,0,706,707,5,86,0,0,707,708,3,90,45,0,708,709,5,87,0,0,709,
        57,1,0,0,0,710,717,3,38,19,0,711,712,5,86,0,0,712,713,3,248,124,
        0,713,714,5,87,0,0,714,715,3,58,29,0,715,717,1,0,0,0,716,710,1,0,
        0,0,716,711,1,0,0,0,717,59,1,0,0,0,718,723,3,58,29,0,719,720,7,5,
        0,0,720,722,3,58,29,0,721,719,1,0,0,0,722,725,1,0,0,0,723,721,1,
        0,0,0,723,724,1,0,0,0,724,61,1,0,0,0,725,723,1,0,0,0,726,731,3,60,
        30,0,727,728,7,6,0,0,728,730,3,60,30,0,729,727,1,0,0,0,730,733,1,
        0,0,0,731,729,1,0,0,0,731,732,1,0,0,0,732,63,1,0,0,0,733,731,1,0,
        0,0,734,739,3,62,31,0,735,736,7,7,0,0,736,738,3,62,31,0,737,735,
        1,0,0,0,738,741,1,0,0,0,739,737,1,0,0,0,739,740,1,0,0,0,740,65,1,
        0,0,0,741,739,1,0,0,0,742,748,3,64,32,0,743,744,3,68,34,0,744,745,
        3,64,32,0,745,747,1,0,0,0,746,743,1,0,0,0,747,750,1,0,0,0,748,746,
        1,0,0,0,748,749,1,0,0,0,749,67,1,0,0,0,750,748,1,0,0,0,751,752,5,
        104,0,0,752,756,5,104,0,0,753,754,5,103,0,0,754,756,5,103,0,0,755,
        751,1,0,0,0,755,753,1,0,0,0,756,69,1,0,0,0,757,762,3,66,33,0,758,
        759,7,8,0,0,759,761,3,66,33,0,760,758,1,0,0,0,761,764,1,0,0,0,762,
        760,1,0,0,0,762,763,1,0,0,0,763,71,1,0,0,0,764,762,1,0,0,0,765,770,
        3,70,35,0,766,767,7,9,0,0,767,769,3,70,35,0,768,766,1,0,0,0,769,
        772,1,0,0,0,770,768,1,0,0,0,770,771,1,0,0,0,771,73,1,0,0,0,772,770,
        1,0,0,0,773,778,3,72,36,0,774,775,5,98,0,0,775,777,3,72,36,0,776,
        774,1,0,0,0,777,780,1,0,0,0,778,776,1,0,0,0,778,779,1,0,0,0,779,
        75,1,0,0,0,780,778,1,0,0,0,781,786,3,74,37,0,782,783,5,97,0,0,783,
        785,3,74,37,0,784,782,1,0,0,0,785,788,1,0,0,0,786,784,1,0,0,0,786,
        787,1,0,0,0,787,77,1,0,0,0,788,786,1,0,0,0,789,794,3,76,38,0,790,
        791,5,99,0,0,791,793,3,76,38,0,792,790,1,0,0,0,793,796,1,0,0,0,794,
        792,1,0,0,0,794,795,1,0,0,0,795,79,1,0,0,0,796,794,1,0,0,0,797,802,
        3,78,39,0,798,799,5,119,0,0,799,801,3,78,39,0,800,798,1,0,0,0,801,
        804,1,0,0,0,802,800,1,0,0,0,802,803,1,0,0,0,803,81,1,0,0,0,804,802,
        1,0,0,0,805,810,3,80,40,0,806,807,5,120,0,0,807,809,3,80,40,0,808,
        806,1,0,0,0,809,812,1,0,0,0,810,808,1,0,0,0,810,811,1,0,0,0,811,
        83,1,0,0,0,812,810,1,0,0,0,813,819,3,82,41,0,814,815,5,126,0,0,815,
        816,3,90,45,0,816,817,5,127,0,0,817,818,3,86,43,0,818,820,1,0,0,
        0,819,814,1,0,0,0,819,820,1,0,0,0,820,85,1,0,0,0,821,828,3,84,42,
        0,822,823,3,82,41,0,823,824,3,88,44,0,824,825,3,278,139,0,825,828,
        1,0,0,0,826,828,3,374,187,0,827,821,1,0,0,0,827,822,1,0,0,0,827,
        826,1,0,0,0,828,87,1,0,0,0,829,830,7,10,0,0,830,89,1,0,0,0,831,836,
        3,86,43,0,832,833,5,123,0,0,833,835,3,86,43,0,834,832,1,0,0,0,835,
        838,1,0,0,0,836,834,1,0,0,0,836,837,1,0,0,0,837,91,1,0,0,0,838,836,
        1,0,0,0,839,840,3,84,42,0,840,93,1,0,0,0,841,855,3,96,48,0,842,855,
        3,118,59,0,843,845,3,206,103,0,844,843,1,0,0,0,844,845,1,0,0,0,845,
        852,1,0,0,0,846,853,3,98,49,0,847,853,3,100,50,0,848,853,3,104,52,
        0,849,853,3,108,54,0,850,853,3,116,58,0,851,853,3,364,182,0,852,
        846,1,0,0,0,852,847,1,0,0,0,852,848,1,0,0,0,852,849,1,0,0,0,852,
        850,1,0,0,0,852,851,1,0,0,0,853,855,1,0,0,0,854,841,1,0,0,0,854,
        842,1,0,0,0,854,844,1,0,0,0,855,95,1,0,0,0,856,858,3,206,103,0,857,
        856,1,0,0,0,857,858,1,0,0,0,858,863,1,0,0,0,859,864,5,133,0,0,860,
        861,5,16,0,0,861,864,3,92,46,0,862,864,5,28,0,0,863,859,1,0,0,0,
        863,860,1,0,0,0,863,862,1,0,0,0,864,865,1,0,0,0,865,866,5,127,0,
        0,866,867,3,94,47,0,867,97,1,0,0,0,868,870,3,90,45,0,869,868,1,0,
        0,0,869,870,1,0,0,0,870,871,1,0,0,0,871,872,5,129,0,0,872,99,1,0,
        0,0,873,875,5,90,0,0,874,876,3,102,51,0,875,874,1,0,0,0,875,876,
        1,0,0,0,876,877,1,0,0,0,877,878,5,91,0,0,878,101,1,0,0,0,879,881,
        3,94,47,0,880,879,1,0,0,0,881,882,1,0,0,0,882,880,1,0,0,0,882,883,
        1,0,0,0,883,103,1,0,0,0,884,885,5,44,0,0,885,886,5,86,0,0,886,887,
        3,106,53,0,887,888,5,87,0,0,888,891,3,94,47,0,889,890,5,33,0,0,890,
        892,3,94,47,0,891,889,1,0,0,0,891,892,1,0,0,0,892,900,1,0,0,0,893,
        894,5,68,0,0,894,895,5,86,0,0,895,896,3,106,53,0,896,897,5,87,0,
        0,897,898,3,94,47,0,898,900,1,0,0,0,899,884,1,0,0,0,899,893,1,0,
        0,0,900,105,1,0,0,0,901,913,3,90,45,0,902,904,3,206,103,0,903,902,
        1,0,0,0,903,904,1,0,0,0,904,905,1,0,0,0,905,906,3,138,69,0,906,910,
        3,228,114,0,907,908,5,102,0,0,908,911,3,278,139,0,909,911,3,282,
        141,0,910,907,1,0,0,0,910,909,1,0,0,0,911,913,1,0,0,0,912,901,1,
        0,0,0,912,903,1,0,0,0,913,107,1,0,0,0,914,915,5,85,0,0,915,916,5,
        86,0,0,916,917,3,106,53,0,917,918,5,87,0,0,918,919,3,94,47,0,919,
        948,1,0,0,0,920,921,5,30,0,0,921,922,3,94,47,0,922,923,5,85,0,0,
        923,924,5,86,0,0,924,925,3,90,45,0,925,926,5,87,0,0,926,927,5,129,
        0,0,927,948,1,0,0,0,928,929,5,41,0,0,929,942,5,86,0,0,930,932,3,
        110,55,0,931,933,3,106,53,0,932,931,1,0,0,0,932,933,1,0,0,0,933,
        934,1,0,0,0,934,936,5,129,0,0,935,937,3,90,45,0,936,935,1,0,0,0,
        936,937,1,0,0,0,937,943,1,0,0,0,938,939,3,112,56,0,939,940,5,127,
        0,0,940,941,3,114,57,0,941,943,1,0,0,0,942,930,1,0,0,0,942,938,1,
        0,0,0,943,944,1,0,0,0,944,945,5,87,0,0,945,946,3,94,47,0,946,948,
        1,0,0,0,947,914,1,0,0,0,947,920,1,0,0,0,947,928,1,0,0,0,948,109,
        1,0,0,0,949,952,3,98,49,0,950,952,3,128,64,0,951,949,1,0,0,0,951,
        950,1,0,0,0,952,111,1,0,0,0,953,955,3,206,103,0,954,953,1,0,0,0,
        954,955,1,0,0,0,955,956,1,0,0,0,956,957,3,138,69,0,957,958,3,228,
        114,0,958,113,1,0,0,0,959,962,3,90,45,0,960,962,3,282,141,0,961,
        959,1,0,0,0,961,960,1,0,0,0,962,115,1,0,0,0,963,973,5,15,0,0,964,
        973,5,25,0,0,965,968,5,60,0,0,966,969,3,90,45,0,967,969,3,282,141,
        0,968,966,1,0,0,0,968,967,1,0,0,0,968,969,1,0,0,0,969,973,1,0,0,
        0,970,971,5,43,0,0,971,973,5,133,0,0,972,963,1,0,0,0,972,964,1,0,
        0,0,972,965,1,0,0,0,972,970,1,0,0,0,973,974,1,0,0,0,974,975,5,129,
        0,0,975,117,1,0,0,0,976,977,3,124,62,0,977,119,1,0,0,0,978,980,3,
        122,61,0,979,978,1,0,0,0,980,981,1,0,0,0,981,979,1,0,0,0,981,982,
        1,0,0,0,982,121,1,0,0,0,983,993,3,124,62,0,984,993,3,270,135,0,985,
        993,3,340,170,0,986,993,3,360,180,0,987,993,3,362,181,0,988,993,
        3,204,102,0,989,993,3,190,95,0,990,993,3,132,66,0,991,993,3,134,
        67,0,992,983,1,0,0,0,992,984,1,0,0,0,992,985,1,0,0,0,992,986,1,0,
        0,0,992,987,1,0,0,0,992,988,1,0,0,0,992,989,1,0,0,0,992,990,1,0,
        0,0,992,991,1,0,0,0,993,123,1,0,0,0,994,1003,3,128,64,0,995,1003,
        3,202,101,0,996,1003,3,194,97,0,997,1003,3,198,99,0,998,1003,3,200,
        100,0,999,1003,3,130,65,0,1000,1003,3,126,63,0,1001,1003,3,174,87,
        0,1002,994,1,0,0,0,1002,995,1,0,0,0,1002,996,1,0,0,0,1002,997,1,
        0,0,0,1002,998,1,0,0,0,1002,999,1,0,0,0,1002,1000,1,0,0,0,1002,1001,
        1,0,0,0,1003,125,1,0,0,0,1004,1005,5,80,0,0,1005,1007,5,133,0,0,
        1006,1008,3,206,103,0,1007,1006,1,0,0,0,1007,1008,1,0,0,0,1008,1009,
        1,0,0,0,1009,1010,5,102,0,0,1010,1011,3,248,124,0,1011,1012,5,129,
        0,0,1012,127,1,0,0,0,1013,1015,3,138,69,0,1014,1013,1,0,0,0,1014,
        1015,1,0,0,0,1015,1017,1,0,0,0,1016,1018,3,224,112,0,1017,1016,1,
        0,0,0,1017,1018,1,0,0,0,1018,1019,1,0,0,0,1019,1028,5,129,0,0,1020,
        1022,3,206,103,0,1021,1023,3,138,69,0,1022,1021,1,0,0,0,1022,1023,
        1,0,0,0,1023,1024,1,0,0,0,1024,1025,3,224,112,0,1025,1026,5,129,
        0,0,1026,1028,1,0,0,0,1027,1014,1,0,0,0,1027,1020,1,0,0,0,1028,129,
        1,0,0,0,1029,1030,5,65,0,0,1030,1031,5,86,0,0,1031,1032,3,92,46,
        0,1032,1033,5,123,0,0,1033,1034,5,4,0,0,1034,1035,5,87,0,0,1035,
        1036,5,129,0,0,1036,131,1,0,0,0,1037,1038,5,129,0,0,1038,133,1,0,
        0,0,1039,1040,3,206,103,0,1040,1041,5,129,0,0,1041,135,1,0,0,0,1042,
        1049,3,140,70,0,1043,1049,3,146,73,0,1044,1049,3,142,71,0,1045,1049,
        5,42,0,0,1046,1049,5,75,0,0,1047,1049,5,23,0,0,1048,1042,1,0,0,0,
        1048,1043,1,0,0,0,1048,1044,1,0,0,0,1048,1045,1,0,0,0,1048,1046,
        1,0,0,0,1048,1047,1,0,0,0,1049,137,1,0,0,0,1050,1052,3,136,68,0,
        1051,1050,1,0,0,0,1052,1053,1,0,0,0,1053,1054,1,0,0,0,1053,1051,
        1,0,0,0,1054,1056,1,0,0,0,1055,1057,3,206,103,0,1056,1055,1,0,0,
        0,1056,1057,1,0,0,0,1057,139,1,0,0,0,1058,1059,7,11,0,0,1059,141,
        1,0,0,0,1060,1061,7,12,0,0,1061,143,1,0,0,0,1062,1063,5,133,0,0,
        1063,145,1,0,0,0,1064,1068,3,148,74,0,1065,1068,3,286,143,0,1066,
        1068,3,170,85,0,1067,1064,1,0,0,0,1067,1065,1,0,0,0,1067,1066,1,
        0,0,0,1068,147,1,0,0,0,1069,1074,3,158,79,0,1070,1074,3,166,83,0,
        1071,1074,3,358,179,0,1072,1074,3,242,121,0,1073,1069,1,0,0,0,1073,
        1070,1,0,0,0,1073,1071,1,0,0,0,1073,1072,1,0,0,0,1074,149,1,0,0,
        0,1075,1077,3,146,73,0,1076,1075,1,0,0,0,1077,1078,1,0,0,0,1078,
        1076,1,0,0,0,1078,1079,1,0,0,0,1079,1081,1,0,0,0,1080,1082,3,206,
        103,0,1081,1080,1,0,0,0,1081,1082,1,0,0,0,1082,151,1,0,0,0,1083,
        1085,3,148,74,0,1084,1083,1,0,0,0,1085,1086,1,0,0,0,1086,1084,1,
        0,0,0,1086,1087,1,0,0,0,1087,1089,1,0,0,0,1088,1090,3,206,103,0,
        1089,1088,1,0,0,0,1089,1090,1,0,0,0,1090,153,1,0,0,0,1091,1092,7,
        13,0,0,1092,155,1,0,0,0,1093,1094,7,14,0,0,1094,157,1,0,0,0,1095,
        1097,3,10,5,0,1096,1095,1,0,0,0,1096,1097,1,0,0,0,1097,1098,1,0,
        0,0,1098,1121,3,160,80,0,1099,1100,3,10,5,0,1100,1101,5,69,0,0,1101,
        1102,3,348,174,0,1102,1121,1,0,0,0,1103,1121,5,18,0,0,1104,1121,
        5,19,0,0,1105,1121,5,20,0,0,1106,1121,5,84,0,0,1107,1121,5,14,0,
        0,1108,1121,5,61,0,0,1109,1121,5,46,0,0,1110,1121,5,47,0,0,1111,
        1121,5,40,0,0,1112,1121,5,62,0,0,1113,1121,5,79,0,0,1114,1121,5,
        40,0,0,1115,1121,5,31,0,0,1116,1121,5,82,0,0,1117,1121,5,13,0,0,
        1118,1121,3,162,81,0,1119,1121,3,164,82,0,1120,1096,1,0,0,0,1120,
        1099,1,0,0,0,1120,1103,1,0,0,0,1120,1104,1,0,0,0,1120,1105,1,0,0,
        0,1120,1106,1,0,0,0,1120,1107,1,0,0,0,1120,1108,1,0,0,0,1120,1109,
        1,0,0,0,1120,1110,1,0,0,0,1120,1111,1,0,0,0,1120,1112,1,0,0,0,1120,
        1113,1,0,0,0,1120,1114,1,0,0,0,1120,1115,1,0,0,0,1120,1116,1,0,0,
        0,1120,1117,1,0,0,0,1120,1118,1,0,0,0,1120,1119,1,0,0,0,1121,159,
        1,0,0,0,1122,1127,3,284,142,0,1123,1127,3,168,84,0,1124,1127,3,144,
        72,0,1125,1127,3,348,174,0,1126,1122,1,0,0,0,1126,1123,1,0,0,0,1126,
        1124,1,0,0,0,1126,1125,1,0,0,0,1127,161,1,0,0,0,1128,1129,5,26,0,
        0,1129,1132,5,86,0,0,1130,1133,3,90,45,0,1131,1133,5,13,0,0,1132,
        1130,1,0,0,0,1132,1131,1,0,0,0,1133,1134,1,0,0,0,1134,1135,5,87,
        0,0,1135,163,1,0,0,0,1136,1137,5,27,0,0,1137,1140,5,86,0,0,1138,
        1141,3,248,124,0,1139,1141,3,90,45,0,1140,1138,1,0,0,0,1140,1139,
        1,0,0,0,1141,1142,1,0,0,0,1142,1143,5,87,0,0,1143,165,1,0,0,0,1144,
        1147,3,294,147,0,1145,1147,5,78,0,0,1146,1144,1,0,0,0,1146,1145,
        1,0,0,0,1147,1162,1,0,0,0,1148,1150,3,206,103,0,1149,1148,1,0,0,
        0,1149,1150,1,0,0,0,1150,1152,1,0,0,0,1151,1153,3,10,5,0,1152,1151,
        1,0,0,0,1152,1153,1,0,0,0,1153,1154,1,0,0,0,1154,1163,5,133,0,0,
        1155,1163,3,348,174,0,1156,1158,3,10,5,0,1157,1159,5,69,0,0,1158,
        1157,1,0,0,0,1158,1159,1,0,0,0,1159,1160,1,0,0,0,1160,1161,3,348,
        174,0,1161,1163,1,0,0,0,1162,1149,1,0,0,0,1162,1155,1,0,0,0,1162,
        1156,1,0,0,0,1163,1170,1,0,0,0,1164,1166,5,34,0,0,1165,1167,3,10,
        5,0,1166,1165,1,0,0,0,1166,1167,1,0,0,0,1167,1168,1,0,0,0,1168,1170,
        5,133,0,0,1169,1146,1,0,0,0,1169,1164,1,0,0,0,1170,167,1,0,0,0,1171,
        1172,5,133,0,0,1172,169,1,0,0,0,1173,1174,3,172,86,0,1174,1179,5,
        90,0,0,1175,1177,3,180,90,0,1176,1178,5,123,0,0,1177,1176,1,0,0,
        0,1177,1178,1,0,0,0,1178,1180,1,0,0,0,1179,1175,1,0,0,0,1179,1180,
        1,0,0,0,1180,1181,1,0,0,0,1181,1182,5,91,0,0,1182,171,1,0,0,0,1183,
        1185,3,176,88,0,1184,1186,3,206,103,0,1185,1184,1,0,0,0,1185,1186,
        1,0,0,0,1186,1191,1,0,0,0,1187,1189,3,10,5,0,1188,1187,1,0,0,0,1188,
        1189,1,0,0,0,1189,1190,1,0,0,0,1190,1192,5,133,0,0,1191,1188,1,0,
        0,0,1191,1192,1,0,0,0,1192,1194,1,0,0,0,1193,1195,3,178,89,0,1194,
        1193,1,0,0,0,1194,1195,1,0,0,0,1195,173,1,0,0,0,1196,1198,3,176,
        88,0,1197,1199,3,206,103,0,1198,1197,1,0,0,0,1198,1199,1,0,0,0,1199,
        1200,1,0,0,0,1200,1202,5,133,0,0,1201,1203,3,178,89,0,1202,1201,
        1,0,0,0,1202,1203,1,0,0,0,1203,1204,1,0,0,0,1204,1205,5,129,0,0,
        1205,175,1,0,0,0,1206,1208,5,34,0,0,1207,1209,7,15,0,0,1208,1207,
        1,0,0,0,1208,1209,1,0,0,0,1209,177,1,0,0,0,1210,1211,5,127,0,0,1211,
        1212,3,150,75,0,1212,179,1,0,0,0,1213,1218,3,182,91,0,1214,1215,
        5,123,0,0,1215,1217,3,182,91,0,1216,1214,1,0,0,0,1217,1220,1,0,0,
        0,1218,1216,1,0,0,0,1218,1219,1,0,0,0,1219,181,1,0,0,0,1220,1218,
        1,0,0,0,1221,1224,3,184,92,0,1222,1223,5,102,0,0,1223,1225,3,92,
        46,0,1224,1222,1,0,0,0,1224,1225,1,0,0,0,1225,183,1,0,0,0,1226,1227,
        5,133,0,0,1227,185,1,0,0,0,1228,1231,3,188,94,0,1229,1231,3,192,
        96,0,1230,1228,1,0,0,0,1230,1229,1,0,0,0,1231,187,1,0,0,0,1232,1233,
        5,133,0,0,1233,189,1,0,0,0,1234,1236,5,45,0,0,1235,1234,1,0,0,0,
        1235,1236,1,0,0,0,1236,1237,1,0,0,0,1237,1240,5,49,0,0,1238,1241,
        5,133,0,0,1239,1241,3,188,94,0,1240,1238,1,0,0,0,1240,1239,1,0,0,
        0,1240,1241,1,0,0,0,1241,1242,1,0,0,0,1242,1244,5,90,0,0,1243,1245,
        3,120,60,0,1244,1243,1,0,0,0,1244,1245,1,0,0,0,1245,1246,1,0,0,0,
        1246,1247,5,91,0,0,1247,191,1,0,0,0,1248,1249,5,133,0,0,1249,193,
        1,0,0,0,1250,1251,5,49,0,0,1251,1252,5,133,0,0,1252,1253,5,102,0,
        0,1253,1254,3,196,98,0,1254,1255,5,129,0,0,1255,195,1,0,0,0,1256,
        1258,3,10,5,0,1257,1256,1,0,0,0,1257,1258,1,0,0,0,1258,1259,1,0,
        0,0,1259,1260,3,186,93,0,1260,197,1,0,0,0,1261,1267,5,80,0,0,1262,
        1264,5,77,0,0,1263,1262,1,0,0,0,1263,1264,1,0,0,0,1264,1265,1,0,
        0,0,1265,1268,3,10,5,0,1266,1268,5,128,0,0,1267,1263,1,0,0,0,1267,
        1266,1,0,0,0,1268,1269,1,0,0,0,1269,1270,3,6,3,0,1270,1271,5,129,
        0,0,1271,199,1,0,0,0,1272,1274,3,206,103,0,1273,1272,1,0,0,0,1273,
        1274,1,0,0,0,1274,1275,1,0,0,0,1275,1276,5,80,0,0,1276,1278,5,49,
        0,0,1277,1279,3,10,5,0,1278,1277,1,0,0,0,1278,1279,1,0,0,0,1279,
        1280,1,0,0,0,1280,1281,3,186,93,0,1281,1282,5,129,0,0,1282,201,1,
        0,0,0,1283,1284,5,12,0,0,1284,1285,5,86,0,0,1285,1286,5,4,0,0,1286,
        1287,5,87,0,0,1287,1288,5,129,0,0,1288,203,1,0,0,0,1289,1290,5,37,
        0,0,1290,1297,5,4,0,0,1291,1293,5,90,0,0,1292,1294,3,120,60,0,1293,
        1292,1,0,0,0,1293,1294,1,0,0,0,1294,1295,1,0,0,0,1295,1298,5,91,
        0,0,1296,1298,3,122,61,0,1297,1291,1,0,0,0,1297,1296,1,0,0,0,1298,
        205,1,0,0,0,1299,1301,3,208,104,0,1300,1299,1,0,0,0,1301,1302,1,
        0,0,0,1302,1300,1,0,0,0,1302,1303,1,0,0,0,1303,207,1,0,0,0,1304,
        1305,5,88,0,0,1305,1307,5,88,0,0,1306,1308,3,212,106,0,1307,1306,
        1,0,0,0,1307,1308,1,0,0,0,1308,1309,1,0,0,0,1309,1310,5,89,0,0,1310,
        1313,5,89,0,0,1311,1313,3,210,105,0,1312,1304,1,0,0,0,1312,1311,
        1,0,0,0,1313,209,1,0,0,0,1314,1315,5,10,0,0,1315,1318,5,86,0,0,1316,
        1319,3,248,124,0,1317,1319,3,92,46,0,1318,1316,1,0,0,0,1318,1317,
        1,0,0,0,1319,1321,1,0,0,0,1320,1322,5,132,0,0,1321,1320,1,0,0,0,
        1321,1322,1,0,0,0,1322,1323,1,0,0,0,1323,1324,5,87,0,0,1324,211,
        1,0,0,0,1325,1330,3,214,107,0,1326,1327,5,123,0,0,1327,1329,3,214,
        107,0,1328,1326,1,0,0,0,1329,1332,1,0,0,0,1330,1328,1,0,0,0,1330,
        1331,1,0,0,0,1331,1334,1,0,0,0,1332,1330,1,0,0,0,1333,1335,5,132,
        0,0,1334,1333,1,0,0,0,1334,1335,1,0,0,0,1335,213,1,0,0,0,1336,1337,
        3,216,108,0,1337,1338,5,128,0,0,1338,1340,1,0,0,0,1339,1336,1,0,
        0,0,1339,1340,1,0,0,0,1340,1341,1,0,0,0,1341,1343,5,133,0,0,1342,
        1344,3,218,109,0,1343,1342,1,0,0,0,1343,1344,1,0,0,0,1344,215,1,
        0,0,0,1345,1346,5,133,0,0,1346,217,1,0,0,0,1347,1349,5,86,0,0,1348,
        1350,3,220,110,0,1349,1348,1,0,0,0,1349,1350,1,0,0,0,1350,1351,1,
        0,0,0,1351,1352,5,87,0,0,1352,219,1,0,0,0,1353,1355,3,222,111,0,
        1354,1353,1,0,0,0,1355,1356,1,0,0,0,1356,1354,1,0,0,0,1356,1357,
        1,0,0,0,1357,221,1,0,0,0,1358,1359,5,86,0,0,1359,1360,3,220,110,
        0,1360,1361,5,87,0,0,1361,1376,1,0,0,0,1362,1363,5,88,0,0,1363,1364,
        3,220,110,0,1364,1365,5,89,0,0,1365,1376,1,0,0,0,1366,1367,5,90,
        0,0,1367,1368,3,220,110,0,1368,1369,5,91,0,0,1369,1376,1,0,0,0,1370,
        1372,8,16,0,0,1371,1370,1,0,0,0,1372,1373,1,0,0,0,1373,1371,1,0,
        0,0,1373,1374,1,0,0,0,1374,1376,1,0,0,0,1375,1358,1,0,0,0,1375,1362,
        1,0,0,0,1375,1366,1,0,0,0,1375,1371,1,0,0,0,1376,223,1,0,0,0,1377,
        1382,3,226,113,0,1378,1379,5,123,0,0,1379,1381,3,226,113,0,1380,
        1378,1,0,0,0,1381,1384,1,0,0,0,1382,1380,1,0,0,0,1382,1383,1,0,0,
        0,1383,225,1,0,0,0,1384,1382,1,0,0,0,1385,1387,3,228,114,0,1386,
        1388,3,274,137,0,1387,1386,1,0,0,0,1387,1388,1,0,0,0,1388,227,1,
        0,0,0,1389,1395,3,230,115,0,1390,1391,3,232,116,0,1391,1392,3,234,
        117,0,1392,1393,3,236,118,0,1393,1395,1,0,0,0,1394,1389,1,0,0,0,
        1394,1390,1,0,0,0,1395,229,1,0,0,0,1396,1398,3,238,119,0,1397,1399,
        5,22,0,0,1398,1397,1,0,0,0,1398,1399,1,0,0,0,1399,1401,1,0,0,0,1400,
        1396,1,0,0,0,1401,1404,1,0,0,0,1402,1400,1,0,0,0,1402,1403,1,0,0,
        0,1403,1405,1,0,0,0,1404,1402,1,0,0,0,1405,1406,3,232,116,0,1406,
        231,1,0,0,0,1407,1408,6,116,-1,0,1408,1410,3,246,123,0,1409,1411,
        3,206,103,0,1410,1409,1,0,0,0,1410,1411,1,0,0,0,1411,1417,1,0,0,
        0,1412,1413,5,86,0,0,1413,1414,3,230,115,0,1414,1415,5,87,0,0,1415,
        1417,1,0,0,0,1416,1407,1,0,0,0,1416,1412,1,0,0,0,1417,1432,1,0,0,
        0,1418,1428,10,2,0,0,1419,1429,3,234,117,0,1420,1422,5,88,0,0,1421,
        1423,3,92,46,0,1422,1421,1,0,0,0,1422,1423,1,0,0,0,1423,1424,1,0,
        0,0,1424,1426,5,89,0,0,1425,1427,3,206,103,0,1426,1425,1,0,0,0,1426,
        1427,1,0,0,0,1427,1429,1,0,0,0,1428,1419,1,0,0,0,1428,1420,1,0,0,
        0,1429,1431,1,0,0,0,1430,1418,1,0,0,0,1431,1434,1,0,0,0,1432,1430,
        1,0,0,0,1432,1433,1,0,0,0,1433,233,1,0,0,0,1434,1432,1,0,0,0,1435,
        1437,5,86,0,0,1436,1438,3,260,130,0,1437,1436,1,0,0,0,1437,1438,
        1,0,0,0,1438,1439,1,0,0,0,1439,1441,5,87,0,0,1440,1442,3,240,120,
        0,1441,1440,1,0,0,0,1441,1442,1,0,0,0,1442,1444,1,0,0,0,1443,1445,
        3,244,122,0,1444,1443,1,0,0,0,1444,1445,1,0,0,0,1445,1447,1,0,0,
        0,1446,1448,3,376,188,0,1447,1446,1,0,0,0,1447,1448,1,0,0,0,1448,
        1450,1,0,0,0,1449,1451,3,206,103,0,1450,1449,1,0,0,0,1450,1451,1,
        0,0,0,1451,235,1,0,0,0,1452,1453,5,125,0,0,1453,1455,3,152,76,0,
        1454,1456,3,250,125,0,1455,1454,1,0,0,0,1455,1456,1,0,0,0,1456,237,
        1,0,0,0,1457,1459,7,17,0,0,1458,1460,3,206,103,0,1459,1458,1,0,0,
        0,1459,1460,1,0,0,0,1460,1472,1,0,0,0,1461,1463,3,10,5,0,1462,1461,
        1,0,0,0,1462,1463,1,0,0,0,1463,1464,1,0,0,0,1464,1466,5,94,0,0,1465,
        1467,3,206,103,0,1466,1465,1,0,0,0,1466,1467,1,0,0,0,1467,1469,1,
        0,0,0,1468,1470,3,240,120,0,1469,1468,1,0,0,0,1469,1470,1,0,0,0,
        1470,1472,1,0,0,0,1471,1457,1,0,0,0,1471,1462,1,0,0,0,1472,239,1,
        0,0,0,1473,1475,3,242,121,0,1474,1473,1,0,0,0,1475,1476,1,0,0,0,
        1476,1474,1,0,0,0,1476,1477,1,0,0,0,1477,241,1,0,0,0,1478,1479,7,
        18,0,0,1479,243,1,0,0,0,1480,1481,7,17,0,0,1481,245,1,0,0,0,1482,
        1484,5,132,0,0,1483,1482,1,0,0,0,1483,1484,1,0,0,0,1484,1485,1,0,
        0,0,1485,1486,3,4,2,0,1486,247,1,0,0,0,1487,1489,3,150,75,0,1488,
        1490,3,250,125,0,1489,1488,1,0,0,0,1489,1490,1,0,0,0,1490,249,1,
        0,0,0,1491,1500,3,252,126,0,1492,1494,3,254,127,0,1493,1492,1,0,
        0,0,1493,1494,1,0,0,0,1494,1495,1,0,0,0,1495,1496,3,234,117,0,1496,
        1497,3,236,118,0,1497,1500,1,0,0,0,1498,1500,3,256,128,0,1499,1491,
        1,0,0,0,1499,1493,1,0,0,0,1499,1498,1,0,0,0,1500,251,1,0,0,0,1501,
        1503,3,238,119,0,1502,1501,1,0,0,0,1503,1506,1,0,0,0,1504,1502,1,
        0,0,0,1504,1505,1,0,0,0,1505,1509,1,0,0,0,1506,1504,1,0,0,0,1507,
        1510,3,254,127,0,1508,1510,3,238,119,0,1509,1507,1,0,0,0,1509,1508,
        1,0,0,0,1510,253,1,0,0,0,1511,1525,3,234,117,0,1512,1514,5,88,0,
        0,1513,1515,3,92,46,0,1514,1513,1,0,0,0,1514,1515,1,0,0,0,1515,1516,
        1,0,0,0,1516,1518,5,89,0,0,1517,1519,3,206,103,0,1518,1517,1,0,0,
        0,1518,1519,1,0,0,0,1519,1525,1,0,0,0,1520,1521,5,86,0,0,1521,1522,
        3,252,126,0,1522,1523,5,87,0,0,1523,1525,1,0,0,0,1524,1511,1,0,0,
        0,1524,1512,1,0,0,0,1524,1520,1,0,0,0,1525,1537,1,0,0,0,1526,1536,
        3,234,117,0,1527,1529,5,88,0,0,1528,1530,3,92,46,0,1529,1528,1,0,
        0,0,1529,1530,1,0,0,0,1530,1531,1,0,0,0,1531,1533,5,89,0,0,1532,
        1534,3,206,103,0,1533,1532,1,0,0,0,1533,1534,1,0,0,0,1534,1536,1,
        0,0,0,1535,1526,1,0,0,0,1535,1527,1,0,0,0,1536,1539,1,0,0,0,1537,
        1535,1,0,0,0,1537,1538,1,0,0,0,1538,255,1,0,0,0,1539,1537,1,0,0,
        0,1540,1542,3,238,119,0,1541,1540,1,0,0,0,1542,1545,1,0,0,0,1543,
        1541,1,0,0,0,1543,1544,1,0,0,0,1544,1546,1,0,0,0,1545,1543,1,0,0,
        0,1546,1547,3,258,129,0,1547,257,1,0,0,0,1548,1560,5,132,0,0,1549,
        1559,3,234,117,0,1550,1552,5,88,0,0,1551,1553,3,92,46,0,1552,1551,
        1,0,0,0,1552,1553,1,0,0,0,1553,1554,1,0,0,0,1554,1556,5,89,0,0,1555,
        1557,3,206,103,0,1556,1555,1,0,0,0,1556,1557,1,0,0,0,1557,1559,1,
        0,0,0,1558,1549,1,0,0,0,1558,1550,1,0,0,0,1559,1562,1,0,0,0,1560,
        1558,1,0,0,0,1560,1561,1,0,0,0,1561,259,1,0,0,0,1562,1560,1,0,0,
        0,1563,1568,3,262,131,0,1564,1566,5,123,0,0,1565,1564,1,0,0,0,1565,
        1566,1,0,0,0,1566,1567,1,0,0,0,1567,1569,5,132,0,0,1568,1565,1,0,
        0,0,1568,1569,1,0,0,0,1569,261,1,0,0,0,1570,1575,3,264,132,0,1571,
        1572,5,123,0,0,1572,1574,3,264,132,0,1573,1571,1,0,0,0,1574,1577,
        1,0,0,0,1575,1573,1,0,0,0,1575,1576,1,0,0,0,1576,263,1,0,0,0,1577,
        1575,1,0,0,0,1578,1580,3,206,103,0,1579,1578,1,0,0,0,1579,1580,1,
        0,0,0,1580,1581,1,0,0,0,1581,1586,3,266,133,0,1582,1587,3,228,114,
        0,1583,1585,3,250,125,0,1584,1583,1,0,0,0,1584,1585,1,0,0,0,1585,
        1587,1,0,0,0,1586,1582,1,0,0,0,1586,1584,1,0,0,0,1587,1590,1,0,0,
        0,1588,1589,5,102,0,0,1589,1591,3,278,139,0,1590,1588,1,0,0,0,1590,
        1591,1,0,0,0,1591,265,1,0,0,0,1592,1594,3,268,134,0,1593,1592,1,
        0,0,0,1594,1597,1,0,0,0,1595,1593,1,0,0,0,1595,1596,1,0,0,0,1596,
        1598,1,0,0,0,1597,1595,1,0,0,0,1598,1602,3,136,68,0,1599,1601,3,
        136,68,0,1600,1599,1,0,0,0,1601,1604,1,0,0,0,1602,1603,1,0,0,0,1602,
        1600,1,0,0,0,1603,1606,1,0,0,0,1604,1602,1,0,0,0,1605,1607,3,206,
        103,0,1606,1605,1,0,0,0,1606,1607,1,0,0,0,1607,267,1,0,0,0,1608,
        1611,3,242,121,0,1609,1611,3,140,70,0,1610,1608,1,0,0,0,1610,1609,
        1,0,0,0,1611,269,1,0,0,0,1612,1614,3,206,103,0,1613,1612,1,0,0,0,
        1613,1614,1,0,0,0,1614,1616,1,0,0,0,1615,1617,3,138,69,0,1616,1615,
        1,0,0,0,1616,1617,1,0,0,0,1617,1618,1,0,0,0,1618,1620,3,228,114,
        0,1619,1621,3,304,152,0,1620,1619,1,0,0,0,1620,1621,1,0,0,0,1621,
        1622,1,0,0,0,1622,1623,3,272,136,0,1623,271,1,0,0,0,1624,1626,3,
        328,164,0,1625,1624,1,0,0,0,1625,1626,1,0,0,0,1626,1627,1,0,0,0,
        1627,1633,3,100,50,0,1628,1633,3,366,183,0,1629,1630,5,102,0,0,1630,
        1631,7,19,0,0,1631,1633,5,129,0,0,1632,1625,1,0,0,0,1632,1628,1,
        0,0,0,1632,1629,1,0,0,0,1633,273,1,0,0,0,1634,1640,3,276,138,0,1635,
        1636,5,86,0,0,1636,1637,3,34,17,0,1637,1638,5,87,0,0,1638,1640,1,
        0,0,0,1639,1634,1,0,0,0,1639,1635,1,0,0,0,1640,275,1,0,0,0,1641,
        1642,5,102,0,0,1642,1645,3,278,139,0,1643,1645,3,282,141,0,1644,
        1641,1,0,0,0,1644,1643,1,0,0,0,1645,277,1,0,0,0,1646,1649,3,86,43,
        0,1647,1649,3,282,141,0,1648,1646,1,0,0,0,1648,1647,1,0,0,0,1649,
        279,1,0,0,0,1650,1652,3,278,139,0,1651,1653,5,132,0,0,1652,1651,
        1,0,0,0,1652,1653,1,0,0,0,1653,1661,1,0,0,0,1654,1655,5,123,0,0,
        1655,1657,3,278,139,0,1656,1658,5,132,0,0,1657,1656,1,0,0,0,1657,
        1658,1,0,0,0,1658,1660,1,0,0,0,1659,1654,1,0,0,0,1660,1663,1,0,0,
        0,1661,1659,1,0,0,0,1661,1662,1,0,0,0,1662,281,1,0,0,0,1663,1661,
        1,0,0,0,1664,1669,5,90,0,0,1665,1667,3,280,140,0,1666,1668,5,123,
        0,0,1667,1666,1,0,0,0,1667,1668,1,0,0,0,1668,1670,1,0,0,0,1669,1665,
        1,0,0,0,1669,1670,1,0,0,0,1670,1671,1,0,0,0,1671,1672,5,91,0,0,1672,
        283,1,0,0,0,1673,1676,5,133,0,0,1674,1676,3,348,174,0,1675,1673,
        1,0,0,0,1675,1674,1,0,0,0,1676,285,1,0,0,0,1677,1678,3,288,144,0,
        1678,1680,5,90,0,0,1679,1681,3,296,148,0,1680,1679,1,0,0,0,1680,
        1681,1,0,0,0,1681,1682,1,0,0,0,1682,1683,5,91,0,0,1683,287,1,0,0,
        0,1684,1686,3,294,147,0,1685,1687,3,206,103,0,1686,1685,1,0,0,0,
        1686,1687,1,0,0,0,1687,1692,1,0,0,0,1688,1690,3,290,145,0,1689,1691,
        3,292,146,0,1690,1689,1,0,0,0,1690,1691,1,0,0,0,1691,1693,1,0,0,
        0,1692,1688,1,0,0,0,1692,1693,1,0,0,0,1693,1695,1,0,0,0,1694,1696,
        3,310,155,0,1695,1694,1,0,0,0,1695,1696,1,0,0,0,1696,1708,1,0,0,
        0,1697,1699,5,78,0,0,1698,1700,3,206,103,0,1699,1698,1,0,0,0,1699,
        1700,1,0,0,0,1700,1705,1,0,0,0,1701,1703,3,290,145,0,1702,1704,3,
        292,146,0,1703,1702,1,0,0,0,1703,1704,1,0,0,0,1704,1706,1,0,0,0,
        1705,1701,1,0,0,0,1705,1706,1,0,0,0,1706,1708,1,0,0,0,1707,1684,
        1,0,0,0,1707,1697,1,0,0,0,1708,289,1,0,0,0,1709,1711,3,10,5,0,1710,
        1709,1,0,0,0,1710,1711,1,0,0,0,1711,1712,1,0,0,0,1712,1713,3,284,
        142,0,1713,291,1,0,0,0,1714,1715,5,39,0,0,1715,293,1,0,0,0,1716,
        1717,7,15,0,0,1717,295,1,0,0,0,1718,1723,3,298,149,0,1719,1720,3,
        320,160,0,1720,1721,5,127,0,0,1721,1723,1,0,0,0,1722,1718,1,0,0,
        0,1722,1719,1,0,0,0,1723,1724,1,0,0,0,1724,1722,1,0,0,0,1724,1725,
        1,0,0,0,1725,297,1,0,0,0,1726,1728,3,206,103,0,1727,1726,1,0,0,0,
        1727,1728,1,0,0,0,1728,1730,1,0,0,0,1729,1731,3,138,69,0,1730,1729,
        1,0,0,0,1730,1731,1,0,0,0,1731,1733,1,0,0,0,1732,1734,3,300,150,
        0,1733,1732,1,0,0,0,1733,1734,1,0,0,0,1734,1735,1,0,0,0,1735,1743,
        5,129,0,0,1736,1743,3,270,135,0,1737,1743,3,198,99,0,1738,1743,3,
        130,65,0,1739,1743,3,340,170,0,1740,1743,3,126,63,0,1741,1743,3,
        132,66,0,1742,1727,1,0,0,0,1742,1736,1,0,0,0,1742,1737,1,0,0,0,1742,
        1738,1,0,0,0,1742,1739,1,0,0,0,1742,1740,1,0,0,0,1742,1741,1,0,0,
        0,1743,299,1,0,0,0,1744,1749,3,302,151,0,1745,1746,5,123,0,0,1746,
        1748,3,302,151,0,1747,1745,1,0,0,0,1748,1751,1,0,0,0,1749,1747,1,
        0,0,0,1749,1750,1,0,0,0,1750,301,1,0,0,0,1751,1749,1,0,0,0,1752,
        1759,3,228,114,0,1753,1755,3,304,152,0,1754,1756,3,308,154,0,1755,
        1754,1,0,0,0,1755,1756,1,0,0,0,1756,1760,1,0,0,0,1757,1760,3,308,
        154,0,1758,1760,3,276,138,0,1759,1753,1,0,0,0,1759,1757,1,0,0,0,
        1759,1758,1,0,0,0,1759,1760,1,0,0,0,1760,1770,1,0,0,0,1761,1763,
        5,133,0,0,1762,1761,1,0,0,0,1762,1763,1,0,0,0,1763,1765,1,0,0,0,
        1764,1766,3,206,103,0,1765,1764,1,0,0,0,1765,1766,1,0,0,0,1766,1767,
        1,0,0,0,1767,1768,5,127,0,0,1768,1770,3,92,46,0,1769,1752,1,0,0,
        0,1769,1762,1,0,0,0,1770,303,1,0,0,0,1771,1773,3,306,153,0,1772,
        1771,1,0,0,0,1773,1774,1,0,0,0,1774,1772,1,0,0,0,1774,1775,1,0,0,
        0,1775,305,1,0,0,0,1776,1777,7,20,0,0,1777,307,1,0,0,0,1778,1779,
        5,102,0,0,1779,1780,5,1,0,0,1780,309,1,0,0,0,1781,1782,5,127,0,0,
        1782,1783,3,312,156,0,1783,311,1,0,0,0,1784,1786,3,314,157,0,1785,
        1787,5,132,0,0,1786,1785,1,0,0,0,1786,1787,1,0,0,0,1787,1795,1,0,
        0,0,1788,1789,5,123,0,0,1789,1791,3,314,157,0,1790,1792,5,132,0,
        0,1791,1790,1,0,0,0,1791,1792,1,0,0,0,1792,1794,1,0,0,0,1793,1788,
        1,0,0,0,1794,1797,1,0,0,0,1795,1793,1,0,0,0,1795,1796,1,0,0,0,1796,
        313,1,0,0,0,1797,1795,1,0,0,0,1798,1800,3,206,103,0,1799,1798,1,
        0,0,0,1799,1800,1,0,0,0,1800,1813,1,0,0,0,1801,1814,3,318,159,0,
        1802,1804,5,81,0,0,1803,1805,3,320,160,0,1804,1803,1,0,0,0,1804,
        1805,1,0,0,0,1805,1806,1,0,0,0,1806,1814,3,318,159,0,1807,1809,3,
        320,160,0,1808,1810,5,81,0,0,1809,1808,1,0,0,0,1809,1810,1,0,0,0,
        1810,1811,1,0,0,0,1811,1812,3,318,159,0,1812,1814,1,0,0,0,1813,1801,
        1,0,0,0,1813,1802,1,0,0,0,1813,1807,1,0,0,0,1814,315,1,0,0,0,1815,
        1817,3,10,5,0,1816,1815,1,0,0,0,1816,1817,1,0,0,0,1817,1818,1,0,
        0,0,1818,1821,3,284,142,0,1819,1821,3,162,81,0,1820,1816,1,0,0,0,
        1820,1819,1,0,0,0,1821,317,1,0,0,0,1822,1823,3,316,158,0,1823,319,
        1,0,0,0,1824,1825,7,21,0,0,1825,321,1,0,0,0,1826,1827,5,53,0,0,1827,
        1828,3,324,162,0,1828,323,1,0,0,0,1829,1831,3,150,75,0,1830,1832,
        3,326,163,0,1831,1830,1,0,0,0,1831,1832,1,0,0,0,1832,325,1,0,0,0,
        1833,1835,3,238,119,0,1834,1836,3,326,163,0,1835,1834,1,0,0,0,1835,
        1836,1,0,0,0,1836,327,1,0,0,0,1837,1838,5,127,0,0,1838,1839,3,330,
        165,0,1839,329,1,0,0,0,1840,1842,3,332,166,0,1841,1843,5,132,0,0,
        1842,1841,1,0,0,0,1842,1843,1,0,0,0,1843,1851,1,0,0,0,1844,1845,
        5,123,0,0,1845,1847,3,332,166,0,1846,1848,5,132,0,0,1847,1846,1,
        0,0,0,1847,1848,1,0,0,0,1848,1850,1,0,0,0,1849,1844,1,0,0,0,1850,
        1853,1,0,0,0,1851,1849,1,0,0,0,1851,1852,1,0,0,0,1852,331,1,0,0,
        0,1853,1851,1,0,0,0,1854,1861,3,334,167,0,1855,1857,5,86,0,0,1856,
        1858,3,34,17,0,1857,1856,1,0,0,0,1857,1858,1,0,0,0,1858,1859,1,0,
        0,0,1859,1862,5,87,0,0,1860,1862,3,282,141,0,1861,1855,1,0,0,0,1861,
        1860,1,0,0,0,1862,333,1,0,0,0,1863,1866,3,316,158,0,1864,1866,5,
        133,0,0,1865,1863,1,0,0,0,1865,1864,1,0,0,0,1866,335,1,0,0,0,1867,
        1868,5,53,0,0,1868,1869,3,384,192,0,1869,337,1,0,0,0,1870,1874,5,
        53,0,0,1871,1872,5,4,0,0,1872,1875,5,133,0,0,1873,1875,5,141,0,0,
        1874,1871,1,0,0,0,1874,1873,1,0,0,0,1875,339,1,0,0,0,1876,1877,5,
        69,0,0,1877,1878,5,103,0,0,1878,1879,3,342,171,0,1879,1880,5,104,
        0,0,1880,1881,3,122,61,0,1881,341,1,0,0,0,1882,1887,3,344,172,0,
        1883,1884,5,123,0,0,1884,1886,3,344,172,0,1885,1883,1,0,0,0,1886,
        1889,1,0,0,0,1887,1885,1,0,0,0,1887,1888,1,0,0,0,1888,343,1,0,0,
        0,1889,1887,1,0,0,0,1890,1893,3,346,173,0,1891,1893,3,264,132,0,
        1892,1890,1,0,0,0,1892,1891,1,0,0,0,1893,345,1,0,0,0,1894,1895,5,
        69,0,0,1895,1896,5,103,0,0,1896,1897,3,342,171,0,1897,1898,5,104,
        0,0,1898,1900,1,0,0,0,1899,1894,1,0,0,0,1899,1900,1,0,0,0,1900,1901,
        1,0,0,0,1901,1904,5,21,0,0,1902,1904,5,77,0,0,1903,1899,1,0,0,0,
        1903,1902,1,0,0,0,1904,1916,1,0,0,0,1905,1907,5,132,0,0,1906,1905,
        1,0,0,0,1906,1907,1,0,0,0,1907,1909,1,0,0,0,1908,1910,5,133,0,0,
        1909,1908,1,0,0,0,1909,1910,1,0,0,0,1910,1917,1,0,0,0,1911,1913,
        5,133,0,0,1912,1911,1,0,0,0,1912,1913,1,0,0,0,1913,1914,1,0,0,0,
        1914,1915,5,102,0,0,1915,1917,3,248,124,0,1916,1906,1,0,0,0,1916,
        1912,1,0,0,0,1917,347,1,0,0,0,1918,1919,3,352,176,0,1919,1921,5,
        103,0,0,1920,1922,3,354,177,0,1921,1920,1,0,0,0,1921,1922,1,0,0,
        0,1922,1923,1,0,0,0,1923,1924,5,104,0,0,1924,349,1,0,0,0,1925,1937,
        3,348,174,0,1926,1929,3,336,168,0,1927,1929,3,338,169,0,1928,1926,
        1,0,0,0,1928,1927,1,0,0,0,1929,1930,1,0,0,0,1930,1932,5,103,0,0,
        1931,1933,3,354,177,0,1932,1931,1,0,0,0,1932,1933,1,0,0,0,1933,1934,
        1,0,0,0,1934,1935,5,104,0,0,1935,1937,1,0,0,0,1936,1925,1,0,0,0,
        1936,1928,1,0,0,0,1937,351,1,0,0,0,1938,1939,5,133,0,0,1939,353,
        1,0,0,0,1940,1942,3,356,178,0,1941,1943,5,132,0,0,1942,1941,1,0,
        0,0,1942,1943,1,0,0,0,1943,1951,1,0,0,0,1944,1945,5,123,0,0,1945,
        1947,3,356,178,0,1946,1948,5,132,0,0,1947,1946,1,0,0,0,1947,1948,
        1,0,0,0,1948,1950,1,0,0,0,1949,1944,1,0,0,0,1950,1953,1,0,0,0,1951,
        1949,1,0,0,0,1951,1952,1,0,0,0,1952,355,1,0,0,0,1953,1951,1,0,0,
        0,1954,1958,3,248,124,0,1955,1958,3,92,46,0,1956,1958,3,4,2,0,1957,
        1954,1,0,0,0,1957,1955,1,0,0,0,1957,1956,1,0,0,0,1958,357,1,0,0,
        0,1959,1960,5,77,0,0,1960,1966,3,10,5,0,1961,1967,5,133,0,0,1962,
        1964,5,69,0,0,1963,1962,1,0,0,0,1963,1964,1,0,0,0,1964,1965,1,0,
        0,0,1965,1967,3,348,174,0,1966,1961,1,0,0,0,1966,1963,1,0,0,0,1967,
        359,1,0,0,0,1968,1970,5,37,0,0,1969,1968,1,0,0,0,1969,1970,1,0,0,
        0,1970,1971,1,0,0,0,1971,1972,5,69,0,0,1972,1973,3,122,61,0,1973,
        361,1,0,0,0,1974,1975,5,69,0,0,1975,1976,5,103,0,0,1976,1977,5,104,
        0,0,1977,1978,3,122,61,0,1978,363,1,0,0,0,1979,1980,5,74,0,0,1980,
        1981,3,100,50,0,1981,1982,3,368,184,0,1982,365,1,0,0,0,1983,1985,
        5,74,0,0,1984,1986,3,328,164,0,1985,1984,1,0,0,0,1985,1986,1,0,0,
        0,1986,1987,1,0,0,0,1987,1988,3,100,50,0,1988,1989,3,368,184,0,1989,
        367,1,0,0,0,1990,1992,3,370,185,0,1991,1990,1,0,0,0,1992,1993,1,
        0,0,0,1993,1991,1,0,0,0,1993,1994,1,0,0,0,1994,369,1,0,0,0,1995,
        1996,5,17,0,0,1996,1997,5,86,0,0,1997,1998,3,372,186,0,1998,1999,
        5,87,0,0,1999,2000,3,100,50,0,2000,371,1,0,0,0,2001,2003,3,206,103,
        0,2002,2001,1,0,0,0,2002,2003,1,0,0,0,2003,2004,1,0,0,0,2004,2007,
        3,150,75,0,2005,2008,3,228,114,0,2006,2008,3,250,125,0,2007,2005,
        1,0,0,0,2007,2006,1,0,0,0,2007,2008,1,0,0,0,2008,2011,1,0,0,0,2009,
        2011,5,132,0,0,2010,2002,1,0,0,0,2010,2009,1,0,0,0,2011,373,1,0,
        0,0,2012,2014,5,72,0,0,2013,2015,3,86,43,0,2014,2013,1,0,0,0,2014,
        2015,1,0,0,0,2015,375,1,0,0,0,2016,2019,3,378,189,0,2017,2019,3,
        382,191,0,2018,2016,1,0,0,0,2018,2017,1,0,0,0,2019,377,1,0,0,0,2020,
        2021,5,72,0,0,2021,2023,5,86,0,0,2022,2024,3,380,190,0,2023,2022,
        1,0,0,0,2023,2024,1,0,0,0,2024,2025,1,0,0,0,2025,2026,5,87,0,0,2026,
        379,1,0,0,0,2027,2029,3,248,124,0,2028,2030,5,132,0,0,2029,2028,
        1,0,0,0,2029,2030,1,0,0,0,2030,2038,1,0,0,0,2031,2032,5,123,0,0,
        2032,2034,3,248,124,0,2033,2035,5,132,0,0,2034,2033,1,0,0,0,2034,
        2035,1,0,0,0,2035,2037,1,0,0,0,2036,2031,1,0,0,0,2037,2040,1,0,0,
        0,2038,2036,1,0,0,0,2038,2039,1,0,0,0,2039,381,1,0,0,0,2040,2038,
        1,0,0,0,2041,2042,5,51,0,0,2042,2043,5,86,0,0,2043,2044,3,92,46,
        0,2044,2045,5,87,0,0,2045,2048,1,0,0,0,2046,2048,5,51,0,0,2047,2041,
        1,0,0,0,2047,2046,1,0,0,0,2048,383,1,0,0,0,2049,2052,5,50,0,0,2050,
        2051,5,88,0,0,2051,2053,5,89,0,0,2052,2050,1,0,0,0,2052,2053,1,0,
        0,0,2053,2101,1,0,0,0,2054,2057,5,29,0,0,2055,2056,5,88,0,0,2056,
        2058,5,89,0,0,2057,2055,1,0,0,0,2057,2058,1,0,0,0,2058,2101,1,0,
        0,0,2059,2101,5,92,0,0,2060,2101,5,93,0,0,2061,2101,5,94,0,0,2062,
        2101,5,95,0,0,2063,2101,5,96,0,0,2064,2101,5,97,0,0,2065,2101,5,
        98,0,0,2066,2101,5,99,0,0,2067,2101,5,100,0,0,2068,2101,5,101,0,
        0,2069,2101,5,102,0,0,2070,2101,5,104,0,0,2071,2101,5,103,0,0,2072,
        2101,5,118,0,0,2073,2101,5,105,0,0,2074,2101,5,106,0,0,2075,2101,
        5,107,0,0,2076,2101,5,109,0,0,2077,2101,5,110,0,0,2078,2101,5,111,
        0,0,2079,2101,5,112,0,0,2080,2081,5,103,0,0,2081,2101,5,103,0,0,
        2082,2083,5,104,0,0,2083,2101,5,104,0,0,2084,2101,5,114,0,0,2085,
        2101,5,113,0,0,2086,2101,5,115,0,0,2087,2101,5,116,0,0,2088,2101,
        5,117,0,0,2089,2101,5,119,0,0,2090,2101,5,120,0,0,2091,2101,5,121,
        0,0,2092,2101,5,122,0,0,2093,2101,5,123,0,0,2094,2101,5,124,0,0,
        2095,2101,5,125,0,0,2096,2097,5,86,0,0,2097,2101,5,87,0,0,2098,2099,
        5,88,0,0,2099,2101,5,89,0,0,2100,2049,1,0,0,0,2100,2054,1,0,0,0,
        2100,2059,1,0,0,0,2100,2060,1,0,0,0,2100,2061,1,0,0,0,2100,2062,
        1,0,0,0,2100,2063,1,0,0,0,2100,2064,1,0,0,0,2100,2065,1,0,0,0,2100,
        2066,1,0,0,0,2100,2067,1,0,0,0,2100,2068,1,0,0,0,2100,2069,1,0,0,
        0,2100,2070,1,0,0,0,2100,2071,1,0,0,0,2100,2072,1,0,0,0,2100,2073,
        1,0,0,0,2100,2074,1,0,0,0,2100,2075,1,0,0,0,2100,2076,1,0,0,0,2100,
        2077,1,0,0,0,2100,2078,1,0,0,0,2100,2079,1,0,0,0,2100,2080,1,0,0,
        0,2100,2082,1,0,0,0,2100,2084,1,0,0,0,2100,2085,1,0,0,0,2100,2086,
        1,0,0,0,2100,2087,1,0,0,0,2100,2088,1,0,0,0,2100,2089,1,0,0,0,2100,
        2090,1,0,0,0,2100,2091,1,0,0,0,2100,2092,1,0,0,0,2100,2093,1,0,0,
        0,2100,2094,1,0,0,0,2100,2095,1,0,0,0,2100,2096,1,0,0,0,2100,2098,
        1,0,0,0,2101,385,1,0,0,0,2102,2103,7,22,0,0,2103,387,1,0,0,0,300,
        389,396,405,409,418,421,425,433,440,443,448,453,459,467,469,478,
        482,486,489,493,496,503,507,510,513,516,522,526,530,544,548,554,
        561,567,571,575,577,585,590,603,610,622,632,637,641,648,651,659,
        663,666,673,680,684,689,693,696,701,716,723,731,739,748,755,762,
        770,778,786,794,802,810,819,827,836,844,852,854,857,863,869,875,
        882,891,899,903,910,912,932,936,942,947,951,954,961,968,972,981,
        992,1002,1007,1014,1017,1022,1027,1048,1053,1056,1067,1073,1078,
        1081,1086,1089,1096,1120,1126,1132,1140,1146,1149,1152,1158,1162,
        1166,1169,1177,1179,1185,1188,1191,1194,1198,1202,1208,1218,1224,
        1230,1235,1240,1244,1257,1263,1267,1273,1278,1293,1297,1302,1307,
        1312,1318,1321,1330,1334,1339,1343,1349,1356,1373,1375,1382,1387,
        1394,1398,1402,1410,1416,1422,1426,1428,1432,1437,1441,1444,1447,
        1450,1455,1459,1462,1466,1469,1471,1476,1483,1489,1493,1499,1504,
        1509,1514,1518,1524,1529,1533,1535,1537,1543,1552,1556,1558,1560,
        1565,1568,1575,1579,1584,1586,1590,1595,1602,1606,1610,1613,1616,
        1620,1625,1632,1639,1644,1648,1652,1657,1661,1667,1669,1675,1680,
        1686,1690,1692,1695,1699,1703,1705,1707,1710,1722,1724,1727,1730,
        1733,1742,1749,1755,1759,1762,1765,1769,1774,1786,1791,1795,1799,
        1804,1809,1813,1816,1820,1831,1835,1842,1847,1851,1857,1861,1865,
        1874,1887,1892,1899,1903,1906,1909,1912,1916,1921,1928,1932,1936,
        1942,1947,1951,1957,1963,1966,1969,1985,1993,2002,2007,2010,2014,
        2018,2023,2029,2034,2038,2047,2052,2057,2100
    ];

    private static __ATN: antlr.ATN;
    public static get _ATN(): antlr.ATN {
        if (!CPP14Parser.__ATN) {
            CPP14Parser.__ATN = new antlr.ATNDeserializer().deserialize(CPP14Parser._serializedATN);
        }

        return CPP14Parser.__ATN;
    }


    private static readonly vocabulary = new antlr.Vocabulary(CPP14Parser.literalNames, CPP14Parser.symbolicNames, []);

    public override get vocabulary(): antlr.Vocabulary {
        return CPP14Parser.vocabulary;
    }

    // Written by scripts/parser-tables.ts. ANTLR builds these when the module loads.
    private static __decisionsToDFA: antlr.DFA[];
    private static get decisionsToDFA(): antlr.DFA[] {
        if (!CPP14Parser.__decisionsToDFA) {
            CPP14Parser.__decisionsToDFA = CPP14Parser._ATN.decisionToState.map( (ds: antlr.DecisionState, index: number) => new antlr.DFA(ds, index) );
        }

        return CPP14Parser.__decisionsToDFA;
    }
}

export class TranslationUnitContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public EOF(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.EOF, 0)!;
    }
    public declarationseq(): DeclarationseqContext | null {
        return this.getRuleContext(0, DeclarationseqContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_translationUnit;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterTranslationUnit) {
             listener.enterTranslationUnit(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitTranslationUnit) {
             listener.exitTranslationUnit(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitTranslationUnit) {
            return visitor.visitTranslationUnit(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class PrimaryExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public literal(): LiteralContext[];
    public literal(i: number): LiteralContext | null;
    public literal(i?: number): LiteralContext[] | LiteralContext | null {
        if (i === undefined) {
            return this.getRuleContexts(LiteralContext);
        }

        return this.getRuleContext(i, LiteralContext);
    }
    public This(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.This, 0);
    }
    public LeftParen(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.LeftParen, 0);
    }
    public expression(): ExpressionContext | null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public RightParen(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.RightParen, 0);
    }
    public idExpression(): IdExpressionContext | null {
        return this.getRuleContext(0, IdExpressionContext);
    }
    public lambdaExpression(): LambdaExpressionContext | null {
        return this.getRuleContext(0, LambdaExpressionContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_primaryExpression;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterPrimaryExpression) {
             listener.enterPrimaryExpression(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitPrimaryExpression) {
             listener.exitPrimaryExpression(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitPrimaryExpression) {
            return visitor.visitPrimaryExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class IdExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public unqualifiedId(): UnqualifiedIdContext | null {
        return this.getRuleContext(0, UnqualifiedIdContext);
    }
    public qualifiedId(): QualifiedIdContext | null {
        return this.getRuleContext(0, QualifiedIdContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_idExpression;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterIdExpression) {
             listener.enterIdExpression(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitIdExpression) {
             listener.exitIdExpression(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitIdExpression) {
            return visitor.visitIdExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class UnqualifiedIdContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Identifier(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Identifier, 0);
    }
    public operatorFunctionId(): OperatorFunctionIdContext | null {
        return this.getRuleContext(0, OperatorFunctionIdContext);
    }
    public conversionFunctionId(): ConversionFunctionIdContext | null {
        return this.getRuleContext(0, ConversionFunctionIdContext);
    }
    public literalOperatorId(): LiteralOperatorIdContext | null {
        return this.getRuleContext(0, LiteralOperatorIdContext);
    }
    public Tilde(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Tilde, 0);
    }
    public className(): ClassNameContext | null {
        return this.getRuleContext(0, ClassNameContext);
    }
    public decltypeSpecifier(): DecltypeSpecifierContext | null {
        return this.getRuleContext(0, DecltypeSpecifierContext);
    }
    public templateId(): TemplateIdContext | null {
        return this.getRuleContext(0, TemplateIdContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_unqualifiedId;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterUnqualifiedId) {
             listener.enterUnqualifiedId(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitUnqualifiedId) {
             listener.exitUnqualifiedId(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitUnqualifiedId) {
            return visitor.visitUnqualifiedId(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class QualifiedIdContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public nestedNameSpecifier(): NestedNameSpecifierContext {
        return this.getRuleContext(0, NestedNameSpecifierContext)!;
    }
    public unqualifiedId(): UnqualifiedIdContext {
        return this.getRuleContext(0, UnqualifiedIdContext)!;
    }
    public Template(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Template, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_qualifiedId;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterQualifiedId) {
             listener.enterQualifiedId(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitQualifiedId) {
             listener.exitQualifiedId(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitQualifiedId) {
            return visitor.visitQualifiedId(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NestedNameSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Doublecolon(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Doublecolon, 0)!;
    }
    public theTypeName(): TheTypeNameContext | null {
        return this.getRuleContext(0, TheTypeNameContext);
    }
    public namespaceName(): NamespaceNameContext | null {
        return this.getRuleContext(0, NamespaceNameContext);
    }
    public decltypeSpecifier(): DecltypeSpecifierContext | null {
        return this.getRuleContext(0, DecltypeSpecifierContext);
    }
    public nestedNameSpecifier(): NestedNameSpecifierContext | null {
        return this.getRuleContext(0, NestedNameSpecifierContext);
    }
    public Identifier(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Identifier, 0);
    }
    public simpleTemplateId(): SimpleTemplateIdContext | null {
        return this.getRuleContext(0, SimpleTemplateIdContext);
    }
    public Template(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Template, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_nestedNameSpecifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterNestedNameSpecifier) {
             listener.enterNestedNameSpecifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitNestedNameSpecifier) {
             listener.exitNestedNameSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitNestedNameSpecifier) {
            return visitor.visitNestedNameSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class LambdaExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public lambdaIntroducer(): LambdaIntroducerContext {
        return this.getRuleContext(0, LambdaIntroducerContext)!;
    }
    public compoundStatement(): CompoundStatementContext {
        return this.getRuleContext(0, CompoundStatementContext)!;
    }
    public lambdaDeclarator(): LambdaDeclaratorContext | null {
        return this.getRuleContext(0, LambdaDeclaratorContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_lambdaExpression;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterLambdaExpression) {
             listener.enterLambdaExpression(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitLambdaExpression) {
             listener.exitLambdaExpression(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitLambdaExpression) {
            return visitor.visitLambdaExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class LambdaIntroducerContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LeftBracket(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.LeftBracket, 0)!;
    }
    public RightBracket(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.RightBracket, 0)!;
    }
    public lambdaCapture(): LambdaCaptureContext | null {
        return this.getRuleContext(0, LambdaCaptureContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_lambdaIntroducer;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterLambdaIntroducer) {
             listener.enterLambdaIntroducer(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitLambdaIntroducer) {
             listener.exitLambdaIntroducer(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitLambdaIntroducer) {
            return visitor.visitLambdaIntroducer(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class LambdaCaptureContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public captureList(): CaptureListContext | null {
        return this.getRuleContext(0, CaptureListContext);
    }
    public captureDefault(): CaptureDefaultContext | null {
        return this.getRuleContext(0, CaptureDefaultContext);
    }
    public Comma(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Comma, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_lambdaCapture;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterLambdaCapture) {
             listener.enterLambdaCapture(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitLambdaCapture) {
             listener.exitLambdaCapture(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitLambdaCapture) {
            return visitor.visitLambdaCapture(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class CaptureDefaultContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public And(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.And, 0);
    }
    public Assign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Assign, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_captureDefault;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterCaptureDefault) {
             listener.enterCaptureDefault(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitCaptureDefault) {
             listener.exitCaptureDefault(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitCaptureDefault) {
            return visitor.visitCaptureDefault(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class CaptureListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public capture(): CaptureContext[];
    public capture(i: number): CaptureContext | null;
    public capture(i?: number): CaptureContext[] | CaptureContext | null {
        if (i === undefined) {
            return this.getRuleContexts(CaptureContext);
        }

        return this.getRuleContext(i, CaptureContext);
    }
    public Comma(): antlr.TerminalNode[];
    public Comma(i: number): antlr.TerminalNode | null;
    public Comma(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Comma);
    	} else {
    		return this.getToken(CPP14Parser.Comma, i);
    	}
    }
    public Ellipsis(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Ellipsis, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_captureList;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterCaptureList) {
             listener.enterCaptureList(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitCaptureList) {
             listener.exitCaptureList(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitCaptureList) {
            return visitor.visitCaptureList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class CaptureContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public simpleCapture(): SimpleCaptureContext | null {
        return this.getRuleContext(0, SimpleCaptureContext);
    }
    public initcapture(): InitcaptureContext | null {
        return this.getRuleContext(0, InitcaptureContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_capture;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterCapture) {
             listener.enterCapture(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitCapture) {
             listener.exitCapture(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitCapture) {
            return visitor.visitCapture(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class SimpleCaptureContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Identifier(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Identifier, 0);
    }
    public And(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.And, 0);
    }
    public This(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.This, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_simpleCapture;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterSimpleCapture) {
             listener.enterSimpleCapture(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitSimpleCapture) {
             listener.exitSimpleCapture(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitSimpleCapture) {
            return visitor.visitSimpleCapture(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class InitcaptureContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Identifier(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Identifier, 0)!;
    }
    public initializer(): InitializerContext {
        return this.getRuleContext(0, InitializerContext)!;
    }
    public And(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.And, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_initcapture;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterInitcapture) {
             listener.enterInitcapture(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitInitcapture) {
             listener.exitInitcapture(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitInitcapture) {
            return visitor.visitInitcapture(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class LambdaDeclaratorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LeftParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.LeftParen, 0)!;
    }
    public RightParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.RightParen, 0)!;
    }
    public parameterDeclarationClause(): ParameterDeclarationClauseContext | null {
        return this.getRuleContext(0, ParameterDeclarationClauseContext);
    }
    public Mutable(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Mutable, 0);
    }
    public exceptionSpecification(): ExceptionSpecificationContext | null {
        return this.getRuleContext(0, ExceptionSpecificationContext);
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public trailingReturnType(): TrailingReturnTypeContext | null {
        return this.getRuleContext(0, TrailingReturnTypeContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_lambdaDeclarator;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterLambdaDeclarator) {
             listener.enterLambdaDeclarator(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitLambdaDeclarator) {
             listener.exitLambdaDeclarator(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitLambdaDeclarator) {
            return visitor.visitLambdaDeclarator(this);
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
    public simpleTypeSpecifier(): SimpleTypeSpecifierContext | null {
        return this.getRuleContext(0, SimpleTypeSpecifierContext);
    }
    public typeNameSpecifier(): TypeNameSpecifierContext | null {
        return this.getRuleContext(0, TypeNameSpecifierContext);
    }
    public LeftParen(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.LeftParen, 0);
    }
    public RightParen(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.RightParen, 0);
    }
    public bracedInitList(): BracedInitListContext | null {
        return this.getRuleContext(0, BracedInitListContext);
    }
    public expressionList(): ExpressionListContext | null {
        return this.getRuleContext(0, ExpressionListContext);
    }
    public Less(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Less, 0);
    }
    public theTypeId(): TheTypeIdContext | null {
        return this.getRuleContext(0, TheTypeIdContext);
    }
    public Greater(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Greater, 0);
    }
    public expression(): ExpressionContext | null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public Dynamic_cast(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Dynamic_cast, 0);
    }
    public Static_cast(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Static_cast, 0);
    }
    public Reinterpret_cast(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Reinterpret_cast, 0);
    }
    public Const_cast(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Const_cast, 0);
    }
    public typeIdOfTheTypeId(): TypeIdOfTheTypeIdContext | null {
        return this.getRuleContext(0, TypeIdOfTheTypeIdContext);
    }
    public postfixExpression(): PostfixExpressionContext | null {
        return this.getRuleContext(0, PostfixExpressionContext);
    }
    public LeftBracket(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.LeftBracket, 0);
    }
    public RightBracket(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.RightBracket, 0);
    }
    public Dot(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Dot, 0);
    }
    public Arrow(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Arrow, 0);
    }
    public idExpression(): IdExpressionContext | null {
        return this.getRuleContext(0, IdExpressionContext);
    }
    public pseudoDestructorName(): PseudoDestructorNameContext | null {
        return this.getRuleContext(0, PseudoDestructorNameContext);
    }
    public Template(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Template, 0);
    }
    public PlusPlus(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.PlusPlus, 0);
    }
    public MinusMinus(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.MinusMinus, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_postfixExpression;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterPostfixExpression) {
             listener.enterPostfixExpression(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitPostfixExpression) {
             listener.exitPostfixExpression(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitPostfixExpression) {
            return visitor.visitPostfixExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TypeIdOfTheTypeIdContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Typeid_(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Typeid_, 0)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_typeIdOfTheTypeId;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterTypeIdOfTheTypeId) {
             listener.enterTypeIdOfTheTypeId(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitTypeIdOfTheTypeId) {
             listener.exitTypeIdOfTheTypeId(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitTypeIdOfTheTypeId) {
            return visitor.visitTypeIdOfTheTypeId(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ExpressionListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public initializerList(): InitializerListContext {
        return this.getRuleContext(0, InitializerListContext)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_expressionList;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterExpressionList) {
             listener.enterExpressionList(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitExpressionList) {
             listener.exitExpressionList(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitExpressionList) {
            return visitor.visitExpressionList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class PseudoDestructorNameContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Tilde(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Tilde, 0)!;
    }
    public theTypeName(): TheTypeNameContext[];
    public theTypeName(i: number): TheTypeNameContext | null;
    public theTypeName(i?: number): TheTypeNameContext[] | TheTypeNameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(TheTypeNameContext);
        }

        return this.getRuleContext(i, TheTypeNameContext);
    }
    public nestedNameSpecifier(): NestedNameSpecifierContext | null {
        return this.getRuleContext(0, NestedNameSpecifierContext);
    }
    public Doublecolon(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Doublecolon, 0);
    }
    public Template(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Template, 0);
    }
    public simpleTemplateId(): SimpleTemplateIdContext | null {
        return this.getRuleContext(0, SimpleTemplateIdContext);
    }
    public decltypeSpecifier(): DecltypeSpecifierContext | null {
        return this.getRuleContext(0, DecltypeSpecifierContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_pseudoDestructorName;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterPseudoDestructorName) {
             listener.enterPseudoDestructorName(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitPseudoDestructorName) {
             listener.exitPseudoDestructorName(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitPseudoDestructorName) {
            return visitor.visitPseudoDestructorName(this);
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
    public unaryExpression(): UnaryExpressionContext | null {
        return this.getRuleContext(0, UnaryExpressionContext);
    }
    public PlusPlus(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.PlusPlus, 0);
    }
    public MinusMinus(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.MinusMinus, 0);
    }
    public unaryOperator(): UnaryOperatorContext | null {
        return this.getRuleContext(0, UnaryOperatorContext);
    }
    public Sizeof(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Sizeof, 0);
    }
    public LeftParen(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.LeftParen, 0);
    }
    public theTypeId(): TheTypeIdContext | null {
        return this.getRuleContext(0, TheTypeIdContext);
    }
    public RightParen(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.RightParen, 0);
    }
    public Ellipsis(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Ellipsis, 0);
    }
    public Identifier(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Identifier, 0);
    }
    public Alignof(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Alignof, 0);
    }
    public noExceptExpression(): NoExceptExpressionContext | null {
        return this.getRuleContext(0, NoExceptExpressionContext);
    }
    public newExpression_(): NewExpression_Context | null {
        return this.getRuleContext(0, NewExpression_Context);
    }
    public deleteExpression(): DeleteExpressionContext | null {
        return this.getRuleContext(0, DeleteExpressionContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_unaryExpression;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterUnaryExpression) {
             listener.enterUnaryExpression(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitUnaryExpression) {
             listener.exitUnaryExpression(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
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
    public Or(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Or, 0);
    }
    public Star(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Star, 0);
    }
    public And(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.And, 0);
    }
    public Plus(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Plus, 0);
    }
    public Tilde(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Tilde, 0);
    }
    public Minus(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Minus, 0);
    }
    public Not(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Not, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_unaryOperator;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterUnaryOperator) {
             listener.enterUnaryOperator(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitUnaryOperator) {
             listener.exitUnaryOperator(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitUnaryOperator) {
            return visitor.visitUnaryOperator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NewExpression_Context extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public New(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.New, 0)!;
    }
    public newTypeId(): NewTypeIdContext | null {
        return this.getRuleContext(0, NewTypeIdContext);
    }
    public LeftParen(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.LeftParen, 0);
    }
    public theTypeId(): TheTypeIdContext | null {
        return this.getRuleContext(0, TheTypeIdContext);
    }
    public RightParen(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.RightParen, 0);
    }
    public Doublecolon(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Doublecolon, 0);
    }
    public newPlacement(): NewPlacementContext | null {
        return this.getRuleContext(0, NewPlacementContext);
    }
    public newInitializer_(): NewInitializer_Context | null {
        return this.getRuleContext(0, NewInitializer_Context);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_newExpression_;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterNewExpression_) {
             listener.enterNewExpression_(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitNewExpression_) {
             listener.exitNewExpression_(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitNewExpression_) {
            return visitor.visitNewExpression_(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NewPlacementContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LeftParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.LeftParen, 0)!;
    }
    public expressionList(): ExpressionListContext {
        return this.getRuleContext(0, ExpressionListContext)!;
    }
    public RightParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.RightParen, 0)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_newPlacement;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterNewPlacement) {
             listener.enterNewPlacement(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitNewPlacement) {
             listener.exitNewPlacement(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitNewPlacement) {
            return visitor.visitNewPlacement(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NewTypeIdContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typeSpecifierSeq(): TypeSpecifierSeqContext {
        return this.getRuleContext(0, TypeSpecifierSeqContext)!;
    }
    public newDeclarator_(): NewDeclarator_Context | null {
        return this.getRuleContext(0, NewDeclarator_Context);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_newTypeId;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterNewTypeId) {
             listener.enterNewTypeId(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitNewTypeId) {
             listener.exitNewTypeId(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitNewTypeId) {
            return visitor.visitNewTypeId(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NewDeclarator_Context extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public pointerOperator(): PointerOperatorContext | null {
        return this.getRuleContext(0, PointerOperatorContext);
    }
    public newDeclarator_(): NewDeclarator_Context | null {
        return this.getRuleContext(0, NewDeclarator_Context);
    }
    public noPointerNewDeclarator(): NoPointerNewDeclaratorContext | null {
        return this.getRuleContext(0, NoPointerNewDeclaratorContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_newDeclarator_;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterNewDeclarator_) {
             listener.enterNewDeclarator_(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitNewDeclarator_) {
             listener.exitNewDeclarator_(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitNewDeclarator_) {
            return visitor.visitNewDeclarator_(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NoPointerNewDeclaratorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LeftBracket(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.LeftBracket, 0)!;
    }
    public expression(): ExpressionContext | null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public RightBracket(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.RightBracket, 0)!;
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public noPointerNewDeclarator(): NoPointerNewDeclaratorContext | null {
        return this.getRuleContext(0, NoPointerNewDeclaratorContext);
    }
    public constantExpression(): ConstantExpressionContext | null {
        return this.getRuleContext(0, ConstantExpressionContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_noPointerNewDeclarator;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterNoPointerNewDeclarator) {
             listener.enterNoPointerNewDeclarator(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitNoPointerNewDeclarator) {
             listener.exitNoPointerNewDeclarator(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitNoPointerNewDeclarator) {
            return visitor.visitNoPointerNewDeclarator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NewInitializer_Context extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LeftParen(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.LeftParen, 0);
    }
    public RightParen(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.RightParen, 0);
    }
    public expressionList(): ExpressionListContext | null {
        return this.getRuleContext(0, ExpressionListContext);
    }
    public bracedInitList(): BracedInitListContext | null {
        return this.getRuleContext(0, BracedInitListContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_newInitializer_;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterNewInitializer_) {
             listener.enterNewInitializer_(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitNewInitializer_) {
             listener.exitNewInitializer_(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitNewInitializer_) {
            return visitor.visitNewInitializer_(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DeleteExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Delete(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Delete, 0)!;
    }
    public castExpression(): CastExpressionContext {
        return this.getRuleContext(0, CastExpressionContext)!;
    }
    public Doublecolon(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Doublecolon, 0);
    }
    public LeftBracket(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.LeftBracket, 0);
    }
    public RightBracket(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.RightBracket, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_deleteExpression;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterDeleteExpression) {
             listener.enterDeleteExpression(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitDeleteExpression) {
             listener.exitDeleteExpression(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitDeleteExpression) {
            return visitor.visitDeleteExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NoExceptExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Noexcept(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Noexcept, 0)!;
    }
    public LeftParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.LeftParen, 0)!;
    }
    public expression(): ExpressionContext {
        return this.getRuleContext(0, ExpressionContext)!;
    }
    public RightParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.RightParen, 0)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_noExceptExpression;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterNoExceptExpression) {
             listener.enterNoExceptExpression(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitNoExceptExpression) {
             listener.exitNoExceptExpression(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitNoExceptExpression) {
            return visitor.visitNoExceptExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class CastExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public unaryExpression(): UnaryExpressionContext | null {
        return this.getRuleContext(0, UnaryExpressionContext);
    }
    public LeftParen(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.LeftParen, 0);
    }
    public theTypeId(): TheTypeIdContext | null {
        return this.getRuleContext(0, TheTypeIdContext);
    }
    public RightParen(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.RightParen, 0);
    }
    public castExpression(): CastExpressionContext | null {
        return this.getRuleContext(0, CastExpressionContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_castExpression;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterCastExpression) {
             listener.enterCastExpression(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitCastExpression) {
             listener.exitCastExpression(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitCastExpression) {
            return visitor.visitCastExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class PointerMemberExpressionContext extends antlr.ParserRuleContext {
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
    public DotStar(): antlr.TerminalNode[];
    public DotStar(i: number): antlr.TerminalNode | null;
    public DotStar(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.DotStar);
    	} else {
    		return this.getToken(CPP14Parser.DotStar, i);
    	}
    }
    public ArrowStar(): antlr.TerminalNode[];
    public ArrowStar(i: number): antlr.TerminalNode | null;
    public ArrowStar(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.ArrowStar);
    	} else {
    		return this.getToken(CPP14Parser.ArrowStar, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_pointerMemberExpression;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterPointerMemberExpression) {
             listener.enterPointerMemberExpression(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitPointerMemberExpression) {
             listener.exitPointerMemberExpression(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitPointerMemberExpression) {
            return visitor.visitPointerMemberExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MultiplicativeExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public pointerMemberExpression(): PointerMemberExpressionContext[];
    public pointerMemberExpression(i: number): PointerMemberExpressionContext | null;
    public pointerMemberExpression(i?: number): PointerMemberExpressionContext[] | PointerMemberExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(PointerMemberExpressionContext);
        }

        return this.getRuleContext(i, PointerMemberExpressionContext);
    }
    public Star(): antlr.TerminalNode[];
    public Star(i: number): antlr.TerminalNode | null;
    public Star(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Star);
    	} else {
    		return this.getToken(CPP14Parser.Star, i);
    	}
    }
    public Div(): antlr.TerminalNode[];
    public Div(i: number): antlr.TerminalNode | null;
    public Div(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Div);
    	} else {
    		return this.getToken(CPP14Parser.Div, i);
    	}
    }
    public Mod(): antlr.TerminalNode[];
    public Mod(i: number): antlr.TerminalNode | null;
    public Mod(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Mod);
    	} else {
    		return this.getToken(CPP14Parser.Mod, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_multiplicativeExpression;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterMultiplicativeExpression) {
             listener.enterMultiplicativeExpression(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitMultiplicativeExpression) {
             listener.exitMultiplicativeExpression(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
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
    		return this.getTokens(CPP14Parser.Plus);
    	} else {
    		return this.getToken(CPP14Parser.Plus, i);
    	}
    }
    public Minus(): antlr.TerminalNode[];
    public Minus(i: number): antlr.TerminalNode | null;
    public Minus(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Minus);
    	} else {
    		return this.getToken(CPP14Parser.Minus, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_additiveExpression;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterAdditiveExpression) {
             listener.enterAdditiveExpression(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitAdditiveExpression) {
             listener.exitAdditiveExpression(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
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
    public shiftOperator(): ShiftOperatorContext[];
    public shiftOperator(i: number): ShiftOperatorContext | null;
    public shiftOperator(i?: number): ShiftOperatorContext[] | ShiftOperatorContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ShiftOperatorContext);
        }

        return this.getRuleContext(i, ShiftOperatorContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_shiftExpression;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterShiftExpression) {
             listener.enterShiftExpression(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitShiftExpression) {
             listener.exitShiftExpression(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitShiftExpression) {
            return visitor.visitShiftExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ShiftOperatorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Greater(): antlr.TerminalNode[];
    public Greater(i: number): antlr.TerminalNode | null;
    public Greater(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Greater);
    	} else {
    		return this.getToken(CPP14Parser.Greater, i);
    	}
    }
    public Less(): antlr.TerminalNode[];
    public Less(i: number): antlr.TerminalNode | null;
    public Less(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Less);
    	} else {
    		return this.getToken(CPP14Parser.Less, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_shiftOperator;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterShiftOperator) {
             listener.enterShiftOperator(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitShiftOperator) {
             listener.exitShiftOperator(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitShiftOperator) {
            return visitor.visitShiftOperator(this);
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
    		return this.getTokens(CPP14Parser.Less);
    	} else {
    		return this.getToken(CPP14Parser.Less, i);
    	}
    }
    public Greater(): antlr.TerminalNode[];
    public Greater(i: number): antlr.TerminalNode | null;
    public Greater(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Greater);
    	} else {
    		return this.getToken(CPP14Parser.Greater, i);
    	}
    }
    public LessEqual(): antlr.TerminalNode[];
    public LessEqual(i: number): antlr.TerminalNode | null;
    public LessEqual(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.LessEqual);
    	} else {
    		return this.getToken(CPP14Parser.LessEqual, i);
    	}
    }
    public GreaterEqual(): antlr.TerminalNode[];
    public GreaterEqual(i: number): antlr.TerminalNode | null;
    public GreaterEqual(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.GreaterEqual);
    	} else {
    		return this.getToken(CPP14Parser.GreaterEqual, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_relationalExpression;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterRelationalExpression) {
             listener.enterRelationalExpression(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitRelationalExpression) {
             listener.exitRelationalExpression(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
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
    		return this.getTokens(CPP14Parser.Equal);
    	} else {
    		return this.getToken(CPP14Parser.Equal, i);
    	}
    }
    public NotEqual(): antlr.TerminalNode[];
    public NotEqual(i: number): antlr.TerminalNode | null;
    public NotEqual(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.NotEqual);
    	} else {
    		return this.getToken(CPP14Parser.NotEqual, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_equalityExpression;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterEqualityExpression) {
             listener.enterEqualityExpression(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitEqualityExpression) {
             listener.exitEqualityExpression(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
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
    		return this.getTokens(CPP14Parser.And);
    	} else {
    		return this.getToken(CPP14Parser.And, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_andExpression;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterAndExpression) {
             listener.enterAndExpression(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitAndExpression) {
             listener.exitAndExpression(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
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
    		return this.getTokens(CPP14Parser.Caret);
    	} else {
    		return this.getToken(CPP14Parser.Caret, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_exclusiveOrExpression;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterExclusiveOrExpression) {
             listener.enterExclusiveOrExpression(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitExclusiveOrExpression) {
             listener.exitExclusiveOrExpression(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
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
    		return this.getTokens(CPP14Parser.Or);
    	} else {
    		return this.getToken(CPP14Parser.Or, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_inclusiveOrExpression;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterInclusiveOrExpression) {
             listener.enterInclusiveOrExpression(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitInclusiveOrExpression) {
             listener.exitInclusiveOrExpression(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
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
    		return this.getTokens(CPP14Parser.AndAnd);
    	} else {
    		return this.getToken(CPP14Parser.AndAnd, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_logicalAndExpression;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterLogicalAndExpression) {
             listener.enterLogicalAndExpression(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitLogicalAndExpression) {
             listener.exitLogicalAndExpression(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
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
    		return this.getTokens(CPP14Parser.OrOr);
    	} else {
    		return this.getToken(CPP14Parser.OrOr, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_logicalOrExpression;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterLogicalOrExpression) {
             listener.enterLogicalOrExpression(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitLogicalOrExpression) {
             listener.exitLogicalOrExpression(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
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
        return this.getToken(CPP14Parser.Question, 0);
    }
    public expression(): ExpressionContext | null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public Colon(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Colon, 0);
    }
    public assignmentExpression(): AssignmentExpressionContext | null {
        return this.getRuleContext(0, AssignmentExpressionContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_conditionalExpression;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterConditionalExpression) {
             listener.enterConditionalExpression(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitConditionalExpression) {
             listener.exitConditionalExpression(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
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
    public logicalOrExpression(): LogicalOrExpressionContext | null {
        return this.getRuleContext(0, LogicalOrExpressionContext);
    }
    public assignmentOperator(): AssignmentOperatorContext | null {
        return this.getRuleContext(0, AssignmentOperatorContext);
    }
    public initializerClause(): InitializerClauseContext | null {
        return this.getRuleContext(0, InitializerClauseContext);
    }
    public throwExpression(): ThrowExpressionContext | null {
        return this.getRuleContext(0, ThrowExpressionContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_assignmentExpression;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterAssignmentExpression) {
             listener.enterAssignmentExpression(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitAssignmentExpression) {
             listener.exitAssignmentExpression(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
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
        return this.getToken(CPP14Parser.Assign, 0);
    }
    public StarAssign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.StarAssign, 0);
    }
    public DivAssign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.DivAssign, 0);
    }
    public ModAssign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.ModAssign, 0);
    }
    public PlusAssign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.PlusAssign, 0);
    }
    public MinusAssign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.MinusAssign, 0);
    }
    public RightShiftAssign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.RightShiftAssign, 0);
    }
    public LeftShiftAssign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.LeftShiftAssign, 0);
    }
    public AndAssign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.AndAssign, 0);
    }
    public XorAssign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.XorAssign, 0);
    }
    public OrAssign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.OrAssign, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_assignmentOperator;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterAssignmentOperator) {
             listener.enterAssignmentOperator(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitAssignmentOperator) {
             listener.exitAssignmentOperator(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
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
    		return this.getTokens(CPP14Parser.Comma);
    	} else {
    		return this.getToken(CPP14Parser.Comma, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_expression;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterExpression) {
             listener.enterExpression(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitExpression) {
             listener.exitExpression(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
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
        return CPP14Parser.RULE_constantExpression;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterConstantExpression) {
             listener.enterConstantExpression(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitConstantExpression) {
             listener.exitConstantExpression(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitConstantExpression) {
            return visitor.visitConstantExpression(this);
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
    public declarationStatement(): DeclarationStatementContext | null {
        return this.getRuleContext(0, DeclarationStatementContext);
    }
    public expressionStatement(): ExpressionStatementContext | null {
        return this.getRuleContext(0, ExpressionStatementContext);
    }
    public compoundStatement(): CompoundStatementContext | null {
        return this.getRuleContext(0, CompoundStatementContext);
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
    public tryBlock(): TryBlockContext | null {
        return this.getRuleContext(0, TryBlockContext);
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_statement;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterStatement) {
             listener.enterStatement(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitStatement) {
             listener.exitStatement(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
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
    public Colon(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Colon, 0)!;
    }
    public statement(): StatementContext {
        return this.getRuleContext(0, StatementContext)!;
    }
    public Identifier(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Identifier, 0);
    }
    public Case(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Case, 0);
    }
    public constantExpression(): ConstantExpressionContext | null {
        return this.getRuleContext(0, ConstantExpressionContext);
    }
    public Default(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Default, 0);
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_labeledStatement;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterLabeledStatement) {
             listener.enterLabeledStatement(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitLabeledStatement) {
             listener.exitLabeledStatement(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitLabeledStatement) {
            return visitor.visitLabeledStatement(this);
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
        return this.getToken(CPP14Parser.Semi, 0)!;
    }
    public expression(): ExpressionContext | null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_expressionStatement;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterExpressionStatement) {
             listener.enterExpressionStatement(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitExpressionStatement) {
             listener.exitExpressionStatement(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitExpressionStatement) {
            return visitor.visitExpressionStatement(this);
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
        return this.getToken(CPP14Parser.LeftBrace, 0)!;
    }
    public RightBrace(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.RightBrace, 0)!;
    }
    public statementSeq(): StatementSeqContext | null {
        return this.getRuleContext(0, StatementSeqContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_compoundStatement;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterCompoundStatement) {
             listener.enterCompoundStatement(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitCompoundStatement) {
             listener.exitCompoundStatement(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitCompoundStatement) {
            return visitor.visitCompoundStatement(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class StatementSeqContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public statement(): StatementContext[];
    public statement(i: number): StatementContext | null;
    public statement(i?: number): StatementContext[] | StatementContext | null {
        if (i === undefined) {
            return this.getRuleContexts(StatementContext);
        }

        return this.getRuleContext(i, StatementContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_statementSeq;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterStatementSeq) {
             listener.enterStatementSeq(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitStatementSeq) {
             listener.exitStatementSeq(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitStatementSeq) {
            return visitor.visitStatementSeq(this);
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
        return this.getToken(CPP14Parser.If, 0);
    }
    public LeftParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.LeftParen, 0)!;
    }
    public condition(): ConditionContext {
        return this.getRuleContext(0, ConditionContext)!;
    }
    public RightParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.RightParen, 0)!;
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
        return this.getToken(CPP14Parser.Else, 0);
    }
    public Switch(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Switch, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_selectionStatement;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterSelectionStatement) {
             listener.enterSelectionStatement(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitSelectionStatement) {
             listener.exitSelectionStatement(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitSelectionStatement) {
            return visitor.visitSelectionStatement(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ConditionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public expression(): ExpressionContext | null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public declSpecifierSeq(): DeclSpecifierSeqContext | null {
        return this.getRuleContext(0, DeclSpecifierSeqContext);
    }
    public declarator(): DeclaratorContext | null {
        return this.getRuleContext(0, DeclaratorContext);
    }
    public Assign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Assign, 0);
    }
    public initializerClause(): InitializerClauseContext | null {
        return this.getRuleContext(0, InitializerClauseContext);
    }
    public bracedInitList(): BracedInitListContext | null {
        return this.getRuleContext(0, BracedInitListContext);
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_condition;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterCondition) {
             listener.enterCondition(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitCondition) {
             listener.exitCondition(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitCondition) {
            return visitor.visitCondition(this);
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
        return this.getToken(CPP14Parser.While, 0);
    }
    public LeftParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.LeftParen, 0)!;
    }
    public condition(): ConditionContext | null {
        return this.getRuleContext(0, ConditionContext);
    }
    public RightParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.RightParen, 0)!;
    }
    public statement(): StatementContext {
        return this.getRuleContext(0, StatementContext)!;
    }
    public Do(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Do, 0);
    }
    public expression(): ExpressionContext | null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public Semi(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Semi, 0);
    }
    public For(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.For, 0);
    }
    public forInitStatement(): ForInitStatementContext | null {
        return this.getRuleContext(0, ForInitStatementContext);
    }
    public forRangeDeclaration(): ForRangeDeclarationContext | null {
        return this.getRuleContext(0, ForRangeDeclarationContext);
    }
    public Colon(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Colon, 0);
    }
    public forRangeInitializer(): ForRangeInitializerContext | null {
        return this.getRuleContext(0, ForRangeInitializerContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_iterationStatement;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterIterationStatement) {
             listener.enterIterationStatement(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitIterationStatement) {
             listener.exitIterationStatement(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitIterationStatement) {
            return visitor.visitIterationStatement(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ForInitStatementContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public expressionStatement(): ExpressionStatementContext | null {
        return this.getRuleContext(0, ExpressionStatementContext);
    }
    public simpleDeclaration(): SimpleDeclarationContext | null {
        return this.getRuleContext(0, SimpleDeclarationContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_forInitStatement;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterForInitStatement) {
             listener.enterForInitStatement(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitForInitStatement) {
             listener.exitForInitStatement(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitForInitStatement) {
            return visitor.visitForInitStatement(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ForRangeDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public declSpecifierSeq(): DeclSpecifierSeqContext {
        return this.getRuleContext(0, DeclSpecifierSeqContext)!;
    }
    public declarator(): DeclaratorContext {
        return this.getRuleContext(0, DeclaratorContext)!;
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_forRangeDeclaration;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterForRangeDeclaration) {
             listener.enterForRangeDeclaration(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitForRangeDeclaration) {
             listener.exitForRangeDeclaration(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitForRangeDeclaration) {
            return visitor.visitForRangeDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ForRangeInitializerContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public expression(): ExpressionContext | null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public bracedInitList(): BracedInitListContext | null {
        return this.getRuleContext(0, BracedInitListContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_forRangeInitializer;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterForRangeInitializer) {
             listener.enterForRangeInitializer(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitForRangeInitializer) {
             listener.exitForRangeInitializer(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitForRangeInitializer) {
            return visitor.visitForRangeInitializer(this);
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
        return this.getToken(CPP14Parser.Semi, 0)!;
    }
    public Break(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Break, 0);
    }
    public Continue(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Continue, 0);
    }
    public Return(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Return, 0);
    }
    public Goto(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Goto, 0);
    }
    public Identifier(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Identifier, 0);
    }
    public expression(): ExpressionContext | null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public bracedInitList(): BracedInitListContext | null {
        return this.getRuleContext(0, BracedInitListContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_jumpStatement;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterJumpStatement) {
             listener.enterJumpStatement(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitJumpStatement) {
             listener.exitJumpStatement(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitJumpStatement) {
            return visitor.visitJumpStatement(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DeclarationStatementContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public blockDeclaration(): BlockDeclarationContext {
        return this.getRuleContext(0, BlockDeclarationContext)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_declarationStatement;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterDeclarationStatement) {
             listener.enterDeclarationStatement(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitDeclarationStatement) {
             listener.exitDeclarationStatement(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitDeclarationStatement) {
            return visitor.visitDeclarationStatement(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DeclarationseqContext extends antlr.ParserRuleContext {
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
        return CPP14Parser.RULE_declarationseq;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterDeclarationseq) {
             listener.enterDeclarationseq(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitDeclarationseq) {
             listener.exitDeclarationseq(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitDeclarationseq) {
            return visitor.visitDeclarationseq(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public blockDeclaration(): BlockDeclarationContext | null {
        return this.getRuleContext(0, BlockDeclarationContext);
    }
    public functionDefinition(): FunctionDefinitionContext | null {
        return this.getRuleContext(0, FunctionDefinitionContext);
    }
    public templateDeclaration(): TemplateDeclarationContext | null {
        return this.getRuleContext(0, TemplateDeclarationContext);
    }
    public explicitInstantiation(): ExplicitInstantiationContext | null {
        return this.getRuleContext(0, ExplicitInstantiationContext);
    }
    public explicitSpecialization(): ExplicitSpecializationContext | null {
        return this.getRuleContext(0, ExplicitSpecializationContext);
    }
    public linkageSpecification(): LinkageSpecificationContext | null {
        return this.getRuleContext(0, LinkageSpecificationContext);
    }
    public namespaceDefinition(): NamespaceDefinitionContext | null {
        return this.getRuleContext(0, NamespaceDefinitionContext);
    }
    public emptyDeclaration_(): EmptyDeclaration_Context | null {
        return this.getRuleContext(0, EmptyDeclaration_Context);
    }
    public attributeDeclaration(): AttributeDeclarationContext | null {
        return this.getRuleContext(0, AttributeDeclarationContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_declaration;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterDeclaration) {
             listener.enterDeclaration(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitDeclaration) {
             listener.exitDeclaration(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitDeclaration) {
            return visitor.visitDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class BlockDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public simpleDeclaration(): SimpleDeclarationContext | null {
        return this.getRuleContext(0, SimpleDeclarationContext);
    }
    public asmDefinition(): AsmDefinitionContext | null {
        return this.getRuleContext(0, AsmDefinitionContext);
    }
    public namespaceAliasDefinition(): NamespaceAliasDefinitionContext | null {
        return this.getRuleContext(0, NamespaceAliasDefinitionContext);
    }
    public usingDeclaration(): UsingDeclarationContext | null {
        return this.getRuleContext(0, UsingDeclarationContext);
    }
    public usingDirective(): UsingDirectiveContext | null {
        return this.getRuleContext(0, UsingDirectiveContext);
    }
    public staticAssertDeclaration(): StaticAssertDeclarationContext | null {
        return this.getRuleContext(0, StaticAssertDeclarationContext);
    }
    public aliasDeclaration(): AliasDeclarationContext | null {
        return this.getRuleContext(0, AliasDeclarationContext);
    }
    public opaqueEnumDeclaration(): OpaqueEnumDeclarationContext | null {
        return this.getRuleContext(0, OpaqueEnumDeclarationContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_blockDeclaration;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterBlockDeclaration) {
             listener.enterBlockDeclaration(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitBlockDeclaration) {
             listener.exitBlockDeclaration(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitBlockDeclaration) {
            return visitor.visitBlockDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AliasDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Using(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Using, 0)!;
    }
    public Identifier(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Identifier, 0)!;
    }
    public Assign(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Assign, 0)!;
    }
    public theTypeId(): TheTypeIdContext {
        return this.getRuleContext(0, TheTypeIdContext)!;
    }
    public Semi(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Semi, 0)!;
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_aliasDeclaration;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterAliasDeclaration) {
             listener.enterAliasDeclaration(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitAliasDeclaration) {
             listener.exitAliasDeclaration(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitAliasDeclaration) {
            return visitor.visitAliasDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class SimpleDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Semi(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Semi, 0)!;
    }
    public declSpecifierSeq(): DeclSpecifierSeqContext | null {
        return this.getRuleContext(0, DeclSpecifierSeqContext);
    }
    public initDeclaratorList(): InitDeclaratorListContext | null {
        return this.getRuleContext(0, InitDeclaratorListContext);
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_simpleDeclaration;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterSimpleDeclaration) {
             listener.enterSimpleDeclaration(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitSimpleDeclaration) {
             listener.exitSimpleDeclaration(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitSimpleDeclaration) {
            return visitor.visitSimpleDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class StaticAssertDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Static_assert(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Static_assert, 0)!;
    }
    public LeftParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.LeftParen, 0)!;
    }
    public constantExpression(): ConstantExpressionContext {
        return this.getRuleContext(0, ConstantExpressionContext)!;
    }
    public Comma(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Comma, 0)!;
    }
    public StringLiteral(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.StringLiteral, 0)!;
    }
    public RightParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.RightParen, 0)!;
    }
    public Semi(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Semi, 0)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_staticAssertDeclaration;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterStaticAssertDeclaration) {
             listener.enterStaticAssertDeclaration(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitStaticAssertDeclaration) {
             listener.exitStaticAssertDeclaration(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitStaticAssertDeclaration) {
            return visitor.visitStaticAssertDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class EmptyDeclaration_Context extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Semi(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Semi, 0)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_emptyDeclaration_;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterEmptyDeclaration_) {
             listener.enterEmptyDeclaration_(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitEmptyDeclaration_) {
             listener.exitEmptyDeclaration_(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitEmptyDeclaration_) {
            return visitor.visitEmptyDeclaration_(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AttributeDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext {
        return this.getRuleContext(0, AttributeSpecifierSeqContext)!;
    }
    public Semi(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Semi, 0)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_attributeDeclaration;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterAttributeDeclaration) {
             listener.enterAttributeDeclaration(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitAttributeDeclaration) {
             listener.exitAttributeDeclaration(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitAttributeDeclaration) {
            return visitor.visitAttributeDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DeclSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public storageClassSpecifier(): StorageClassSpecifierContext | null {
        return this.getRuleContext(0, StorageClassSpecifierContext);
    }
    public typeSpecifier(): TypeSpecifierContext | null {
        return this.getRuleContext(0, TypeSpecifierContext);
    }
    public functionSpecifier(): FunctionSpecifierContext | null {
        return this.getRuleContext(0, FunctionSpecifierContext);
    }
    public Friend(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Friend, 0);
    }
    public Typedef(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Typedef, 0);
    }
    public Constexpr(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Constexpr, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_declSpecifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterDeclSpecifier) {
             listener.enterDeclSpecifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitDeclSpecifier) {
             listener.exitDeclSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitDeclSpecifier) {
            return visitor.visitDeclSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DeclSpecifierSeqContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public declSpecifier(): DeclSpecifierContext[];
    public declSpecifier(i: number): DeclSpecifierContext | null;
    public declSpecifier(i?: number): DeclSpecifierContext[] | DeclSpecifierContext | null {
        if (i === undefined) {
            return this.getRuleContexts(DeclSpecifierContext);
        }

        return this.getRuleContext(i, DeclSpecifierContext);
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_declSpecifierSeq;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterDeclSpecifierSeq) {
             listener.enterDeclSpecifierSeq(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitDeclSpecifierSeq) {
             listener.exitDeclSpecifierSeq(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitDeclSpecifierSeq) {
            return visitor.visitDeclSpecifierSeq(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class StorageClassSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Register(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Register, 0);
    }
    public Static(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Static, 0);
    }
    public Thread_local(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Thread_local, 0);
    }
    public Extern(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Extern, 0);
    }
    public Mutable(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Mutable, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_storageClassSpecifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterStorageClassSpecifier) {
             listener.enterStorageClassSpecifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitStorageClassSpecifier) {
             listener.exitStorageClassSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitStorageClassSpecifier) {
            return visitor.visitStorageClassSpecifier(this);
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
        return this.getToken(CPP14Parser.Inline, 0);
    }
    public Virtual(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Virtual, 0);
    }
    public Explicit(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Explicit, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_functionSpecifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterFunctionSpecifier) {
             listener.enterFunctionSpecifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitFunctionSpecifier) {
             listener.exitFunctionSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitFunctionSpecifier) {
            return visitor.visitFunctionSpecifier(this);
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
        return this.getToken(CPP14Parser.Identifier, 0)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_typedefName;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterTypedefName) {
             listener.enterTypedefName(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitTypedefName) {
             listener.exitTypedefName(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitTypedefName) {
            return visitor.visitTypedefName(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TypeSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public trailingTypeSpecifier(): TrailingTypeSpecifierContext | null {
        return this.getRuleContext(0, TrailingTypeSpecifierContext);
    }
    public classSpecifier(): ClassSpecifierContext | null {
        return this.getRuleContext(0, ClassSpecifierContext);
    }
    public enumSpecifier(): EnumSpecifierContext | null {
        return this.getRuleContext(0, EnumSpecifierContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_typeSpecifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterTypeSpecifier) {
             listener.enterTypeSpecifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitTypeSpecifier) {
             listener.exitTypeSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitTypeSpecifier) {
            return visitor.visitTypeSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TrailingTypeSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public simpleTypeSpecifier(): SimpleTypeSpecifierContext | null {
        return this.getRuleContext(0, SimpleTypeSpecifierContext);
    }
    public elaboratedTypeSpecifier(): ElaboratedTypeSpecifierContext | null {
        return this.getRuleContext(0, ElaboratedTypeSpecifierContext);
    }
    public typeNameSpecifier(): TypeNameSpecifierContext | null {
        return this.getRuleContext(0, TypeNameSpecifierContext);
    }
    public cvQualifier(): CvQualifierContext | null {
        return this.getRuleContext(0, CvQualifierContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_trailingTypeSpecifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterTrailingTypeSpecifier) {
             listener.enterTrailingTypeSpecifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitTrailingTypeSpecifier) {
             listener.exitTrailingTypeSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitTrailingTypeSpecifier) {
            return visitor.visitTrailingTypeSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TypeSpecifierSeqContext extends antlr.ParserRuleContext {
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
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_typeSpecifierSeq;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterTypeSpecifierSeq) {
             listener.enterTypeSpecifierSeq(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitTypeSpecifierSeq) {
             listener.exitTypeSpecifierSeq(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitTypeSpecifierSeq) {
            return visitor.visitTypeSpecifierSeq(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TrailingTypeSpecifierSeqContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public trailingTypeSpecifier(): TrailingTypeSpecifierContext[];
    public trailingTypeSpecifier(i: number): TrailingTypeSpecifierContext | null;
    public trailingTypeSpecifier(i?: number): TrailingTypeSpecifierContext[] | TrailingTypeSpecifierContext | null {
        if (i === undefined) {
            return this.getRuleContexts(TrailingTypeSpecifierContext);
        }

        return this.getRuleContext(i, TrailingTypeSpecifierContext);
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_trailingTypeSpecifierSeq;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterTrailingTypeSpecifierSeq) {
             listener.enterTrailingTypeSpecifierSeq(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitTrailingTypeSpecifierSeq) {
             listener.exitTrailingTypeSpecifierSeq(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitTrailingTypeSpecifierSeq) {
            return visitor.visitTrailingTypeSpecifierSeq(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class SimpleTypeLengthModifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Short(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Short, 0);
    }
    public Long(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Long, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_simpleTypeLengthModifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterSimpleTypeLengthModifier) {
             listener.enterSimpleTypeLengthModifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitSimpleTypeLengthModifier) {
             listener.exitSimpleTypeLengthModifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitSimpleTypeLengthModifier) {
            return visitor.visitSimpleTypeLengthModifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class SimpleTypeSignednessModifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Unsigned(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Unsigned, 0);
    }
    public Signed(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Signed, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_simpleTypeSignednessModifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterSimpleTypeSignednessModifier) {
             listener.enterSimpleTypeSignednessModifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitSimpleTypeSignednessModifier) {
             listener.exitSimpleTypeSignednessModifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitSimpleTypeSignednessModifier) {
            return visitor.visitSimpleTypeSignednessModifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class SimpleTypeSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public theTypeName(): TheTypeNameContext | null {
        return this.getRuleContext(0, TheTypeNameContext);
    }
    public nestedNameSpecifier(): NestedNameSpecifierContext | null {
        return this.getRuleContext(0, NestedNameSpecifierContext);
    }
    public Template(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Template, 0);
    }
    public simpleTemplateId(): SimpleTemplateIdContext | null {
        return this.getRuleContext(0, SimpleTemplateIdContext);
    }
    public Char(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Char, 0);
    }
    public Char16(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Char16, 0);
    }
    public Char32(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Char32, 0);
    }
    public Wchar(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Wchar, 0);
    }
    public Bool(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Bool, 0);
    }
    public Short(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Short, 0);
    }
    public Int(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Int, 0);
    }
    public Long(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Long, 0);
    }
    public Float(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Float, 0);
    }
    public Signed(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Signed, 0);
    }
    public Unsigned(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Unsigned, 0);
    }
    public Double(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Double, 0);
    }
    public Void(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Void, 0);
    }
    public Auto(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Auto, 0);
    }
    public decltypeSpecifier(): DecltypeSpecifierContext | null {
        return this.getRuleContext(0, DecltypeSpecifierContext);
    }
    public typeofSpecifier(): TypeofSpecifierContext | null {
        return this.getRuleContext(0, TypeofSpecifierContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_simpleTypeSpecifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterSimpleTypeSpecifier) {
             listener.enterSimpleTypeSpecifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitSimpleTypeSpecifier) {
             listener.exitSimpleTypeSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitSimpleTypeSpecifier) {
            return visitor.visitSimpleTypeSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TheTypeNameContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public className(): ClassNameContext | null {
        return this.getRuleContext(0, ClassNameContext);
    }
    public enumName(): EnumNameContext | null {
        return this.getRuleContext(0, EnumNameContext);
    }
    public typedefName(): TypedefNameContext | null {
        return this.getRuleContext(0, TypedefNameContext);
    }
    public simpleTemplateId(): SimpleTemplateIdContext | null {
        return this.getRuleContext(0, SimpleTemplateIdContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_theTypeName;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterTheTypeName) {
             listener.enterTheTypeName(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitTheTypeName) {
             listener.exitTheTypeName(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitTheTypeName) {
            return visitor.visitTheTypeName(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DecltypeSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Decltype(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Decltype, 0)!;
    }
    public LeftParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.LeftParen, 0)!;
    }
    public RightParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.RightParen, 0)!;
    }
    public expression(): ExpressionContext | null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public Auto(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Auto, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_decltypeSpecifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterDecltypeSpecifier) {
             listener.enterDecltypeSpecifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitDecltypeSpecifier) {
             listener.exitDecltypeSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitDecltypeSpecifier) {
            return visitor.visitDecltypeSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TypeofSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Typeof(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Typeof, 0)!;
    }
    public LeftParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.LeftParen, 0)!;
    }
    public RightParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.RightParen, 0)!;
    }
    public theTypeId(): TheTypeIdContext | null {
        return this.getRuleContext(0, TheTypeIdContext);
    }
    public expression(): ExpressionContext | null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_typeofSpecifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterTypeofSpecifier) {
             listener.enterTypeofSpecifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitTypeofSpecifier) {
             listener.exitTypeofSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitTypeofSpecifier) {
            return visitor.visitTypeofSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ElaboratedTypeSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public classKey(): ClassKeyContext | null {
        return this.getRuleContext(0, ClassKeyContext);
    }
    public Union(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Union, 0);
    }
    public Identifier(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Identifier, 0);
    }
    public simpleTemplateId(): SimpleTemplateIdContext | null {
        return this.getRuleContext(0, SimpleTemplateIdContext);
    }
    public nestedNameSpecifier(): NestedNameSpecifierContext | null {
        return this.getRuleContext(0, NestedNameSpecifierContext);
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public Template(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Template, 0);
    }
    public Enum(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Enum, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_elaboratedTypeSpecifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterElaboratedTypeSpecifier) {
             listener.enterElaboratedTypeSpecifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitElaboratedTypeSpecifier) {
             listener.exitElaboratedTypeSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitElaboratedTypeSpecifier) {
            return visitor.visitElaboratedTypeSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class EnumNameContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Identifier(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Identifier, 0)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_enumName;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterEnumName) {
             listener.enterEnumName(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitEnumName) {
             listener.exitEnumName(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitEnumName) {
            return visitor.visitEnumName(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class EnumSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public enumHead(): EnumHeadContext {
        return this.getRuleContext(0, EnumHeadContext)!;
    }
    public LeftBrace(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.LeftBrace, 0)!;
    }
    public RightBrace(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.RightBrace, 0)!;
    }
    public enumeratorList(): EnumeratorListContext | null {
        return this.getRuleContext(0, EnumeratorListContext);
    }
    public Comma(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Comma, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_enumSpecifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterEnumSpecifier) {
             listener.enterEnumSpecifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitEnumSpecifier) {
             listener.exitEnumSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitEnumSpecifier) {
            return visitor.visitEnumSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class EnumHeadContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public enumkey(): EnumkeyContext {
        return this.getRuleContext(0, EnumkeyContext)!;
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public Identifier(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Identifier, 0);
    }
    public enumbase(): EnumbaseContext | null {
        return this.getRuleContext(0, EnumbaseContext);
    }
    public nestedNameSpecifier(): NestedNameSpecifierContext | null {
        return this.getRuleContext(0, NestedNameSpecifierContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_enumHead;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterEnumHead) {
             listener.enterEnumHead(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitEnumHead) {
             listener.exitEnumHead(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitEnumHead) {
            return visitor.visitEnumHead(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OpaqueEnumDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public enumkey(): EnumkeyContext {
        return this.getRuleContext(0, EnumkeyContext)!;
    }
    public Identifier(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Identifier, 0)!;
    }
    public Semi(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Semi, 0)!;
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public enumbase(): EnumbaseContext | null {
        return this.getRuleContext(0, EnumbaseContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_opaqueEnumDeclaration;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterOpaqueEnumDeclaration) {
             listener.enterOpaqueEnumDeclaration(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitOpaqueEnumDeclaration) {
             listener.exitOpaqueEnumDeclaration(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitOpaqueEnumDeclaration) {
            return visitor.visitOpaqueEnumDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class EnumkeyContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Enum(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Enum, 0)!;
    }
    public Class(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Class, 0);
    }
    public Struct(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Struct, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_enumkey;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterEnumkey) {
             listener.enterEnumkey(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitEnumkey) {
             listener.exitEnumkey(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitEnumkey) {
            return visitor.visitEnumkey(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class EnumbaseContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Colon(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Colon, 0)!;
    }
    public typeSpecifierSeq(): TypeSpecifierSeqContext {
        return this.getRuleContext(0, TypeSpecifierSeqContext)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_enumbase;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterEnumbase) {
             listener.enterEnumbase(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitEnumbase) {
             listener.exitEnumbase(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitEnumbase) {
            return visitor.visitEnumbase(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class EnumeratorListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public enumeratorDefinition(): EnumeratorDefinitionContext[];
    public enumeratorDefinition(i: number): EnumeratorDefinitionContext | null;
    public enumeratorDefinition(i?: number): EnumeratorDefinitionContext[] | EnumeratorDefinitionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(EnumeratorDefinitionContext);
        }

        return this.getRuleContext(i, EnumeratorDefinitionContext);
    }
    public Comma(): antlr.TerminalNode[];
    public Comma(i: number): antlr.TerminalNode | null;
    public Comma(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Comma);
    	} else {
    		return this.getToken(CPP14Parser.Comma, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_enumeratorList;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterEnumeratorList) {
             listener.enterEnumeratorList(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitEnumeratorList) {
             listener.exitEnumeratorList(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitEnumeratorList) {
            return visitor.visitEnumeratorList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class EnumeratorDefinitionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public enumerator(): EnumeratorContext {
        return this.getRuleContext(0, EnumeratorContext)!;
    }
    public Assign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Assign, 0);
    }
    public constantExpression(): ConstantExpressionContext | null {
        return this.getRuleContext(0, ConstantExpressionContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_enumeratorDefinition;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterEnumeratorDefinition) {
             listener.enterEnumeratorDefinition(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitEnumeratorDefinition) {
             listener.exitEnumeratorDefinition(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitEnumeratorDefinition) {
            return visitor.visitEnumeratorDefinition(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class EnumeratorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Identifier(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Identifier, 0)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_enumerator;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterEnumerator) {
             listener.enterEnumerator(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitEnumerator) {
             listener.exitEnumerator(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitEnumerator) {
            return visitor.visitEnumerator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NamespaceNameContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public originalNamespaceName(): OriginalNamespaceNameContext | null {
        return this.getRuleContext(0, OriginalNamespaceNameContext);
    }
    public namespaceAlias(): NamespaceAliasContext | null {
        return this.getRuleContext(0, NamespaceAliasContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_namespaceName;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterNamespaceName) {
             listener.enterNamespaceName(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitNamespaceName) {
             listener.exitNamespaceName(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitNamespaceName) {
            return visitor.visitNamespaceName(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OriginalNamespaceNameContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Identifier(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Identifier, 0)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_originalNamespaceName;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterOriginalNamespaceName) {
             listener.enterOriginalNamespaceName(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitOriginalNamespaceName) {
             listener.exitOriginalNamespaceName(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitOriginalNamespaceName) {
            return visitor.visitOriginalNamespaceName(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NamespaceDefinitionContext extends antlr.ParserRuleContext {
    public _namespaceBody?: DeclarationseqContext;
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Namespace(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Namespace, 0)!;
    }
    public LeftBrace(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.LeftBrace, 0)!;
    }
    public RightBrace(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.RightBrace, 0)!;
    }
    public Inline(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Inline, 0);
    }
    public Identifier(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Identifier, 0);
    }
    public originalNamespaceName(): OriginalNamespaceNameContext | null {
        return this.getRuleContext(0, OriginalNamespaceNameContext);
    }
    public declarationseq(): DeclarationseqContext | null {
        return this.getRuleContext(0, DeclarationseqContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_namespaceDefinition;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterNamespaceDefinition) {
             listener.enterNamespaceDefinition(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitNamespaceDefinition) {
             listener.exitNamespaceDefinition(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitNamespaceDefinition) {
            return visitor.visitNamespaceDefinition(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NamespaceAliasContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Identifier(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Identifier, 0)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_namespaceAlias;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterNamespaceAlias) {
             listener.enterNamespaceAlias(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitNamespaceAlias) {
             listener.exitNamespaceAlias(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitNamespaceAlias) {
            return visitor.visitNamespaceAlias(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NamespaceAliasDefinitionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Namespace(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Namespace, 0)!;
    }
    public Identifier(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Identifier, 0)!;
    }
    public Assign(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Assign, 0)!;
    }
    public qualifiednamespacespecifier(): QualifiednamespacespecifierContext {
        return this.getRuleContext(0, QualifiednamespacespecifierContext)!;
    }
    public Semi(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Semi, 0)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_namespaceAliasDefinition;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterNamespaceAliasDefinition) {
             listener.enterNamespaceAliasDefinition(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitNamespaceAliasDefinition) {
             listener.exitNamespaceAliasDefinition(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitNamespaceAliasDefinition) {
            return visitor.visitNamespaceAliasDefinition(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class QualifiednamespacespecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public namespaceName(): NamespaceNameContext {
        return this.getRuleContext(0, NamespaceNameContext)!;
    }
    public nestedNameSpecifier(): NestedNameSpecifierContext | null {
        return this.getRuleContext(0, NestedNameSpecifierContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_qualifiednamespacespecifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterQualifiednamespacespecifier) {
             listener.enterQualifiednamespacespecifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitQualifiednamespacespecifier) {
             listener.exitQualifiednamespacespecifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitQualifiednamespacespecifier) {
            return visitor.visitQualifiednamespacespecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class UsingDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Using(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Using, 0)!;
    }
    public unqualifiedId(): UnqualifiedIdContext {
        return this.getRuleContext(0, UnqualifiedIdContext)!;
    }
    public Semi(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Semi, 0)!;
    }
    public nestedNameSpecifier(): NestedNameSpecifierContext | null {
        return this.getRuleContext(0, NestedNameSpecifierContext);
    }
    public Doublecolon(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Doublecolon, 0);
    }
    public Typename_(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Typename_, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_usingDeclaration;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterUsingDeclaration) {
             listener.enterUsingDeclaration(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitUsingDeclaration) {
             listener.exitUsingDeclaration(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitUsingDeclaration) {
            return visitor.visitUsingDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class UsingDirectiveContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Using(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Using, 0)!;
    }
    public Namespace(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Namespace, 0)!;
    }
    public namespaceName(): NamespaceNameContext {
        return this.getRuleContext(0, NamespaceNameContext)!;
    }
    public Semi(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Semi, 0)!;
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public nestedNameSpecifier(): NestedNameSpecifierContext | null {
        return this.getRuleContext(0, NestedNameSpecifierContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_usingDirective;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterUsingDirective) {
             listener.enterUsingDirective(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitUsingDirective) {
             listener.exitUsingDirective(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitUsingDirective) {
            return visitor.visitUsingDirective(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AsmDefinitionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Asm(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Asm, 0)!;
    }
    public LeftParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.LeftParen, 0)!;
    }
    public StringLiteral(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.StringLiteral, 0)!;
    }
    public RightParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.RightParen, 0)!;
    }
    public Semi(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Semi, 0)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_asmDefinition;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterAsmDefinition) {
             listener.enterAsmDefinition(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitAsmDefinition) {
             listener.exitAsmDefinition(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitAsmDefinition) {
            return visitor.visitAsmDefinition(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class LinkageSpecificationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Extern(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Extern, 0)!;
    }
    public StringLiteral(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.StringLiteral, 0)!;
    }
    public LeftBrace(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.LeftBrace, 0);
    }
    public RightBrace(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.RightBrace, 0);
    }
    public declaration(): DeclarationContext | null {
        return this.getRuleContext(0, DeclarationContext);
    }
    public declarationseq(): DeclarationseqContext | null {
        return this.getRuleContext(0, DeclarationseqContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_linkageSpecification;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterLinkageSpecification) {
             listener.enterLinkageSpecification(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitLinkageSpecification) {
             listener.exitLinkageSpecification(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitLinkageSpecification) {
            return visitor.visitLinkageSpecification(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AttributeSpecifierSeqContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public attributeSpecifier(): AttributeSpecifierContext[];
    public attributeSpecifier(i: number): AttributeSpecifierContext | null;
    public attributeSpecifier(i?: number): AttributeSpecifierContext[] | AttributeSpecifierContext | null {
        if (i === undefined) {
            return this.getRuleContexts(AttributeSpecifierContext);
        }

        return this.getRuleContext(i, AttributeSpecifierContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_attributeSpecifierSeq;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterAttributeSpecifierSeq) {
             listener.enterAttributeSpecifierSeq(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitAttributeSpecifierSeq) {
             listener.exitAttributeSpecifierSeq(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitAttributeSpecifierSeq) {
            return visitor.visitAttributeSpecifierSeq(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AttributeSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LeftBracket(): antlr.TerminalNode[];
    public LeftBracket(i: number): antlr.TerminalNode | null;
    public LeftBracket(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.LeftBracket);
    	} else {
    		return this.getToken(CPP14Parser.LeftBracket, i);
    	}
    }
    public RightBracket(): antlr.TerminalNode[];
    public RightBracket(i: number): antlr.TerminalNode | null;
    public RightBracket(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.RightBracket);
    	} else {
    		return this.getToken(CPP14Parser.RightBracket, i);
    	}
    }
    public attributeList(): AttributeListContext | null {
        return this.getRuleContext(0, AttributeListContext);
    }
    public alignmentspecifier(): AlignmentspecifierContext | null {
        return this.getRuleContext(0, AlignmentspecifierContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_attributeSpecifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterAttributeSpecifier) {
             listener.enterAttributeSpecifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitAttributeSpecifier) {
             listener.exitAttributeSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitAttributeSpecifier) {
            return visitor.visitAttributeSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AlignmentspecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Alignas(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Alignas, 0)!;
    }
    public LeftParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.LeftParen, 0)!;
    }
    public RightParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.RightParen, 0)!;
    }
    public theTypeId(): TheTypeIdContext | null {
        return this.getRuleContext(0, TheTypeIdContext);
    }
    public constantExpression(): ConstantExpressionContext | null {
        return this.getRuleContext(0, ConstantExpressionContext);
    }
    public Ellipsis(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Ellipsis, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_alignmentspecifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterAlignmentspecifier) {
             listener.enterAlignmentspecifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitAlignmentspecifier) {
             listener.exitAlignmentspecifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitAlignmentspecifier) {
            return visitor.visitAlignmentspecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AttributeListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public attribute(): AttributeContext[];
    public attribute(i: number): AttributeContext | null;
    public attribute(i?: number): AttributeContext[] | AttributeContext | null {
        if (i === undefined) {
            return this.getRuleContexts(AttributeContext);
        }

        return this.getRuleContext(i, AttributeContext);
    }
    public Comma(): antlr.TerminalNode[];
    public Comma(i: number): antlr.TerminalNode | null;
    public Comma(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Comma);
    	} else {
    		return this.getToken(CPP14Parser.Comma, i);
    	}
    }
    public Ellipsis(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Ellipsis, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_attributeList;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterAttributeList) {
             listener.enterAttributeList(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitAttributeList) {
             listener.exitAttributeList(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitAttributeList) {
            return visitor.visitAttributeList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AttributeContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Identifier(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Identifier, 0)!;
    }
    public attributeNamespace(): AttributeNamespaceContext | null {
        return this.getRuleContext(0, AttributeNamespaceContext);
    }
    public Doublecolon(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Doublecolon, 0);
    }
    public attributeArgumentClause(): AttributeArgumentClauseContext | null {
        return this.getRuleContext(0, AttributeArgumentClauseContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_attribute;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterAttribute) {
             listener.enterAttribute(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitAttribute) {
             listener.exitAttribute(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitAttribute) {
            return visitor.visitAttribute(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AttributeNamespaceContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Identifier(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Identifier, 0)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_attributeNamespace;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterAttributeNamespace) {
             listener.enterAttributeNamespace(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitAttributeNamespace) {
             listener.exitAttributeNamespace(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitAttributeNamespace) {
            return visitor.visitAttributeNamespace(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AttributeArgumentClauseContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LeftParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.LeftParen, 0)!;
    }
    public RightParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.RightParen, 0)!;
    }
    public balancedTokenSeq(): BalancedTokenSeqContext | null {
        return this.getRuleContext(0, BalancedTokenSeqContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_attributeArgumentClause;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterAttributeArgumentClause) {
             listener.enterAttributeArgumentClause(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitAttributeArgumentClause) {
             listener.exitAttributeArgumentClause(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitAttributeArgumentClause) {
            return visitor.visitAttributeArgumentClause(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class BalancedTokenSeqContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public balancedtoken(): BalancedtokenContext[];
    public balancedtoken(i: number): BalancedtokenContext | null;
    public balancedtoken(i?: number): BalancedtokenContext[] | BalancedtokenContext | null {
        if (i === undefined) {
            return this.getRuleContexts(BalancedtokenContext);
        }

        return this.getRuleContext(i, BalancedtokenContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_balancedTokenSeq;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterBalancedTokenSeq) {
             listener.enterBalancedTokenSeq(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitBalancedTokenSeq) {
             listener.exitBalancedTokenSeq(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitBalancedTokenSeq) {
            return visitor.visitBalancedTokenSeq(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class BalancedtokenContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LeftParen(): antlr.TerminalNode[];
    public LeftParen(i: number): antlr.TerminalNode | null;
    public LeftParen(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.LeftParen);
    	} else {
    		return this.getToken(CPP14Parser.LeftParen, i);
    	}
    }
    public balancedTokenSeq(): BalancedTokenSeqContext | null {
        return this.getRuleContext(0, BalancedTokenSeqContext);
    }
    public RightParen(): antlr.TerminalNode[];
    public RightParen(i: number): antlr.TerminalNode | null;
    public RightParen(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.RightParen);
    	} else {
    		return this.getToken(CPP14Parser.RightParen, i);
    	}
    }
    public LeftBracket(): antlr.TerminalNode[];
    public LeftBracket(i: number): antlr.TerminalNode | null;
    public LeftBracket(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.LeftBracket);
    	} else {
    		return this.getToken(CPP14Parser.LeftBracket, i);
    	}
    }
    public RightBracket(): antlr.TerminalNode[];
    public RightBracket(i: number): antlr.TerminalNode | null;
    public RightBracket(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.RightBracket);
    	} else {
    		return this.getToken(CPP14Parser.RightBracket, i);
    	}
    }
    public LeftBrace(): antlr.TerminalNode[];
    public LeftBrace(i: number): antlr.TerminalNode | null;
    public LeftBrace(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.LeftBrace);
    	} else {
    		return this.getToken(CPP14Parser.LeftBrace, i);
    	}
    }
    public RightBrace(): antlr.TerminalNode[];
    public RightBrace(i: number): antlr.TerminalNode | null;
    public RightBrace(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.RightBrace);
    	} else {
    		return this.getToken(CPP14Parser.RightBrace, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_balancedtoken;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterBalancedtoken) {
             listener.enterBalancedtoken(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitBalancedtoken) {
             listener.exitBalancedtoken(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitBalancedtoken) {
            return visitor.visitBalancedtoken(this);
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
    		return this.getTokens(CPP14Parser.Comma);
    	} else {
    		return this.getToken(CPP14Parser.Comma, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_initDeclaratorList;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterInitDeclaratorList) {
             listener.enterInitDeclaratorList(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitInitDeclaratorList) {
             listener.exitInitDeclaratorList(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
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
    public initializer(): InitializerContext | null {
        return this.getRuleContext(0, InitializerContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_initDeclarator;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterInitDeclarator) {
             listener.enterInitDeclarator(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitInitDeclarator) {
             listener.exitInitDeclarator(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitInitDeclarator) {
            return visitor.visitInitDeclarator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DeclaratorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public pointerDeclarator(): PointerDeclaratorContext | null {
        return this.getRuleContext(0, PointerDeclaratorContext);
    }
    public noPointerDeclarator(): NoPointerDeclaratorContext | null {
        return this.getRuleContext(0, NoPointerDeclaratorContext);
    }
    public parametersAndQualifiers(): ParametersAndQualifiersContext | null {
        return this.getRuleContext(0, ParametersAndQualifiersContext);
    }
    public trailingReturnType(): TrailingReturnTypeContext | null {
        return this.getRuleContext(0, TrailingReturnTypeContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_declarator;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterDeclarator) {
             listener.enterDeclarator(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitDeclarator) {
             listener.exitDeclarator(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitDeclarator) {
            return visitor.visitDeclarator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class PointerDeclaratorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public noPointerDeclarator(): NoPointerDeclaratorContext {
        return this.getRuleContext(0, NoPointerDeclaratorContext)!;
    }
    public pointerOperator(): PointerOperatorContext[];
    public pointerOperator(i: number): PointerOperatorContext | null;
    public pointerOperator(i?: number): PointerOperatorContext[] | PointerOperatorContext | null {
        if (i === undefined) {
            return this.getRuleContexts(PointerOperatorContext);
        }

        return this.getRuleContext(i, PointerOperatorContext);
    }
    public Const(): antlr.TerminalNode[];
    public Const(i: number): antlr.TerminalNode | null;
    public Const(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Const);
    	} else {
    		return this.getToken(CPP14Parser.Const, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_pointerDeclarator;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterPointerDeclarator) {
             listener.enterPointerDeclarator(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitPointerDeclarator) {
             listener.exitPointerDeclarator(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitPointerDeclarator) {
            return visitor.visitPointerDeclarator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NoPointerDeclaratorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public declaratorid(): DeclaratoridContext | null {
        return this.getRuleContext(0, DeclaratoridContext);
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public LeftParen(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.LeftParen, 0);
    }
    public pointerDeclarator(): PointerDeclaratorContext | null {
        return this.getRuleContext(0, PointerDeclaratorContext);
    }
    public RightParen(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.RightParen, 0);
    }
    public noPointerDeclarator(): NoPointerDeclaratorContext | null {
        return this.getRuleContext(0, NoPointerDeclaratorContext);
    }
    public parametersAndQualifiers(): ParametersAndQualifiersContext | null {
        return this.getRuleContext(0, ParametersAndQualifiersContext);
    }
    public LeftBracket(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.LeftBracket, 0);
    }
    public RightBracket(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.RightBracket, 0);
    }
    public constantExpression(): ConstantExpressionContext | null {
        return this.getRuleContext(0, ConstantExpressionContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_noPointerDeclarator;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterNoPointerDeclarator) {
             listener.enterNoPointerDeclarator(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitNoPointerDeclarator) {
             listener.exitNoPointerDeclarator(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitNoPointerDeclarator) {
            return visitor.visitNoPointerDeclarator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ParametersAndQualifiersContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LeftParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.LeftParen, 0)!;
    }
    public RightParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.RightParen, 0)!;
    }
    public parameterDeclarationClause(): ParameterDeclarationClauseContext | null {
        return this.getRuleContext(0, ParameterDeclarationClauseContext);
    }
    public cvqualifierseq(): CvqualifierseqContext | null {
        return this.getRuleContext(0, CvqualifierseqContext);
    }
    public refqualifier(): RefqualifierContext | null {
        return this.getRuleContext(0, RefqualifierContext);
    }
    public exceptionSpecification(): ExceptionSpecificationContext | null {
        return this.getRuleContext(0, ExceptionSpecificationContext);
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_parametersAndQualifiers;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterParametersAndQualifiers) {
             listener.enterParametersAndQualifiers(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitParametersAndQualifiers) {
             listener.exitParametersAndQualifiers(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitParametersAndQualifiers) {
            return visitor.visitParametersAndQualifiers(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TrailingReturnTypeContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Arrow(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Arrow, 0)!;
    }
    public trailingTypeSpecifierSeq(): TrailingTypeSpecifierSeqContext {
        return this.getRuleContext(0, TrailingTypeSpecifierSeqContext)!;
    }
    public abstractDeclarator(): AbstractDeclaratorContext | null {
        return this.getRuleContext(0, AbstractDeclaratorContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_trailingReturnType;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterTrailingReturnType) {
             listener.enterTrailingReturnType(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitTrailingReturnType) {
             listener.exitTrailingReturnType(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitTrailingReturnType) {
            return visitor.visitTrailingReturnType(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class PointerOperatorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public And(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.And, 0);
    }
    public AndAnd(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.AndAnd, 0);
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public Star(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Star, 0);
    }
    public nestedNameSpecifier(): NestedNameSpecifierContext | null {
        return this.getRuleContext(0, NestedNameSpecifierContext);
    }
    public cvqualifierseq(): CvqualifierseqContext | null {
        return this.getRuleContext(0, CvqualifierseqContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_pointerOperator;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterPointerOperator) {
             listener.enterPointerOperator(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitPointerOperator) {
             listener.exitPointerOperator(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitPointerOperator) {
            return visitor.visitPointerOperator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class CvqualifierseqContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public cvQualifier(): CvQualifierContext[];
    public cvQualifier(i: number): CvQualifierContext | null;
    public cvQualifier(i?: number): CvQualifierContext[] | CvQualifierContext | null {
        if (i === undefined) {
            return this.getRuleContexts(CvQualifierContext);
        }

        return this.getRuleContext(i, CvQualifierContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_cvqualifierseq;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterCvqualifierseq) {
             listener.enterCvqualifierseq(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitCvqualifierseq) {
             listener.exitCvqualifierseq(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitCvqualifierseq) {
            return visitor.visitCvqualifierseq(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class CvQualifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Const(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Const, 0);
    }
    public Volatile(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Volatile, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_cvQualifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterCvQualifier) {
             listener.enterCvQualifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitCvQualifier) {
             listener.exitCvQualifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitCvQualifier) {
            return visitor.visitCvQualifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class RefqualifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public And(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.And, 0);
    }
    public AndAnd(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.AndAnd, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_refqualifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterRefqualifier) {
             listener.enterRefqualifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitRefqualifier) {
             listener.exitRefqualifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitRefqualifier) {
            return visitor.visitRefqualifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DeclaratoridContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public idExpression(): IdExpressionContext {
        return this.getRuleContext(0, IdExpressionContext)!;
    }
    public Ellipsis(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Ellipsis, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_declaratorid;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterDeclaratorid) {
             listener.enterDeclaratorid(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitDeclaratorid) {
             listener.exitDeclaratorid(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitDeclaratorid) {
            return visitor.visitDeclaratorid(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TheTypeIdContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typeSpecifierSeq(): TypeSpecifierSeqContext {
        return this.getRuleContext(0, TypeSpecifierSeqContext)!;
    }
    public abstractDeclarator(): AbstractDeclaratorContext | null {
        return this.getRuleContext(0, AbstractDeclaratorContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_theTypeId;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterTheTypeId) {
             listener.enterTheTypeId(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitTheTypeId) {
             listener.exitTheTypeId(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitTheTypeId) {
            return visitor.visitTheTypeId(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AbstractDeclaratorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public pointerAbstractDeclarator(): PointerAbstractDeclaratorContext | null {
        return this.getRuleContext(0, PointerAbstractDeclaratorContext);
    }
    public parametersAndQualifiers(): ParametersAndQualifiersContext | null {
        return this.getRuleContext(0, ParametersAndQualifiersContext);
    }
    public trailingReturnType(): TrailingReturnTypeContext | null {
        return this.getRuleContext(0, TrailingReturnTypeContext);
    }
    public noPointerAbstractDeclarator(): NoPointerAbstractDeclaratorContext | null {
        return this.getRuleContext(0, NoPointerAbstractDeclaratorContext);
    }
    public abstractPackDeclarator(): AbstractPackDeclaratorContext | null {
        return this.getRuleContext(0, AbstractPackDeclaratorContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_abstractDeclarator;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterAbstractDeclarator) {
             listener.enterAbstractDeclarator(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitAbstractDeclarator) {
             listener.exitAbstractDeclarator(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitAbstractDeclarator) {
            return visitor.visitAbstractDeclarator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class PointerAbstractDeclaratorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public noPointerAbstractDeclarator(): NoPointerAbstractDeclaratorContext | null {
        return this.getRuleContext(0, NoPointerAbstractDeclaratorContext);
    }
    public pointerOperator(): PointerOperatorContext[];
    public pointerOperator(i: number): PointerOperatorContext | null;
    public pointerOperator(i?: number): PointerOperatorContext[] | PointerOperatorContext | null {
        if (i === undefined) {
            return this.getRuleContexts(PointerOperatorContext);
        }

        return this.getRuleContext(i, PointerOperatorContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_pointerAbstractDeclarator;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterPointerAbstractDeclarator) {
             listener.enterPointerAbstractDeclarator(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitPointerAbstractDeclarator) {
             listener.exitPointerAbstractDeclarator(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitPointerAbstractDeclarator) {
            return visitor.visitPointerAbstractDeclarator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NoPointerAbstractDeclaratorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public parametersAndQualifiers(): ParametersAndQualifiersContext[];
    public parametersAndQualifiers(i: number): ParametersAndQualifiersContext | null;
    public parametersAndQualifiers(i?: number): ParametersAndQualifiersContext[] | ParametersAndQualifiersContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ParametersAndQualifiersContext);
        }

        return this.getRuleContext(i, ParametersAndQualifiersContext);
    }
    public LeftBracket(): antlr.TerminalNode[];
    public LeftBracket(i: number): antlr.TerminalNode | null;
    public LeftBracket(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.LeftBracket);
    	} else {
    		return this.getToken(CPP14Parser.LeftBracket, i);
    	}
    }
    public RightBracket(): antlr.TerminalNode[];
    public RightBracket(i: number): antlr.TerminalNode | null;
    public RightBracket(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.RightBracket);
    	} else {
    		return this.getToken(CPP14Parser.RightBracket, i);
    	}
    }
    public LeftParen(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.LeftParen, 0);
    }
    public pointerAbstractDeclarator(): PointerAbstractDeclaratorContext | null {
        return this.getRuleContext(0, PointerAbstractDeclaratorContext);
    }
    public RightParen(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.RightParen, 0);
    }
    public constantExpression(): ConstantExpressionContext[];
    public constantExpression(i: number): ConstantExpressionContext | null;
    public constantExpression(i?: number): ConstantExpressionContext[] | ConstantExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ConstantExpressionContext);
        }

        return this.getRuleContext(i, ConstantExpressionContext);
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext[];
    public attributeSpecifierSeq(i: number): AttributeSpecifierSeqContext | null;
    public attributeSpecifierSeq(i?: number): AttributeSpecifierSeqContext[] | AttributeSpecifierSeqContext | null {
        if (i === undefined) {
            return this.getRuleContexts(AttributeSpecifierSeqContext);
        }

        return this.getRuleContext(i, AttributeSpecifierSeqContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_noPointerAbstractDeclarator;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterNoPointerAbstractDeclarator) {
             listener.enterNoPointerAbstractDeclarator(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitNoPointerAbstractDeclarator) {
             listener.exitNoPointerAbstractDeclarator(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitNoPointerAbstractDeclarator) {
            return visitor.visitNoPointerAbstractDeclarator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AbstractPackDeclaratorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public noPointerAbstractPackDeclarator(): NoPointerAbstractPackDeclaratorContext {
        return this.getRuleContext(0, NoPointerAbstractPackDeclaratorContext)!;
    }
    public pointerOperator(): PointerOperatorContext[];
    public pointerOperator(i: number): PointerOperatorContext | null;
    public pointerOperator(i?: number): PointerOperatorContext[] | PointerOperatorContext | null {
        if (i === undefined) {
            return this.getRuleContexts(PointerOperatorContext);
        }

        return this.getRuleContext(i, PointerOperatorContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_abstractPackDeclarator;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterAbstractPackDeclarator) {
             listener.enterAbstractPackDeclarator(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitAbstractPackDeclarator) {
             listener.exitAbstractPackDeclarator(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitAbstractPackDeclarator) {
            return visitor.visitAbstractPackDeclarator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NoPointerAbstractPackDeclaratorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Ellipsis(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Ellipsis, 0)!;
    }
    public parametersAndQualifiers(): ParametersAndQualifiersContext[];
    public parametersAndQualifiers(i: number): ParametersAndQualifiersContext | null;
    public parametersAndQualifiers(i?: number): ParametersAndQualifiersContext[] | ParametersAndQualifiersContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ParametersAndQualifiersContext);
        }

        return this.getRuleContext(i, ParametersAndQualifiersContext);
    }
    public LeftBracket(): antlr.TerminalNode[];
    public LeftBracket(i: number): antlr.TerminalNode | null;
    public LeftBracket(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.LeftBracket);
    	} else {
    		return this.getToken(CPP14Parser.LeftBracket, i);
    	}
    }
    public RightBracket(): antlr.TerminalNode[];
    public RightBracket(i: number): antlr.TerminalNode | null;
    public RightBracket(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.RightBracket);
    	} else {
    		return this.getToken(CPP14Parser.RightBracket, i);
    	}
    }
    public constantExpression(): ConstantExpressionContext[];
    public constantExpression(i: number): ConstantExpressionContext | null;
    public constantExpression(i?: number): ConstantExpressionContext[] | ConstantExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ConstantExpressionContext);
        }

        return this.getRuleContext(i, ConstantExpressionContext);
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext[];
    public attributeSpecifierSeq(i: number): AttributeSpecifierSeqContext | null;
    public attributeSpecifierSeq(i?: number): AttributeSpecifierSeqContext[] | AttributeSpecifierSeqContext | null {
        if (i === undefined) {
            return this.getRuleContexts(AttributeSpecifierSeqContext);
        }

        return this.getRuleContext(i, AttributeSpecifierSeqContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_noPointerAbstractPackDeclarator;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterNoPointerAbstractPackDeclarator) {
             listener.enterNoPointerAbstractPackDeclarator(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitNoPointerAbstractPackDeclarator) {
             listener.exitNoPointerAbstractPackDeclarator(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitNoPointerAbstractPackDeclarator) {
            return visitor.visitNoPointerAbstractPackDeclarator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ParameterDeclarationClauseContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public parameterDeclarationList(): ParameterDeclarationListContext {
        return this.getRuleContext(0, ParameterDeclarationListContext)!;
    }
    public Ellipsis(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Ellipsis, 0);
    }
    public Comma(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Comma, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_parameterDeclarationClause;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterParameterDeclarationClause) {
             listener.enterParameterDeclarationClause(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitParameterDeclarationClause) {
             listener.exitParameterDeclarationClause(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitParameterDeclarationClause) {
            return visitor.visitParameterDeclarationClause(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ParameterDeclarationListContext extends antlr.ParserRuleContext {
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
    		return this.getTokens(CPP14Parser.Comma);
    	} else {
    		return this.getToken(CPP14Parser.Comma, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_parameterDeclarationList;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterParameterDeclarationList) {
             listener.enterParameterDeclarationList(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitParameterDeclarationList) {
             listener.exitParameterDeclarationList(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitParameterDeclarationList) {
            return visitor.visitParameterDeclarationList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ParameterDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public parameterDeclSpecifierSeq(): ParameterDeclSpecifierSeqContext {
        return this.getRuleContext(0, ParameterDeclSpecifierSeqContext)!;
    }
    public declarator(): DeclaratorContext | null {
        return this.getRuleContext(0, DeclaratorContext);
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public Assign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Assign, 0);
    }
    public initializerClause(): InitializerClauseContext | null {
        return this.getRuleContext(0, InitializerClauseContext);
    }
    public abstractDeclarator(): AbstractDeclaratorContext | null {
        return this.getRuleContext(0, AbstractDeclaratorContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_parameterDeclaration;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterParameterDeclaration) {
             listener.enterParameterDeclaration(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitParameterDeclaration) {
             listener.exitParameterDeclaration(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitParameterDeclaration) {
            return visitor.visitParameterDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ParameterDeclSpecifierSeqContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public declSpecifier(): DeclSpecifierContext[];
    public declSpecifier(i: number): DeclSpecifierContext | null;
    public declSpecifier(i?: number): DeclSpecifierContext[] | DeclSpecifierContext | null {
        if (i === undefined) {
            return this.getRuleContexts(DeclSpecifierContext);
        }

        return this.getRuleContext(i, DeclSpecifierContext);
    }
    public parameterLeadingSpecifier(): ParameterLeadingSpecifierContext[];
    public parameterLeadingSpecifier(i: number): ParameterLeadingSpecifierContext | null;
    public parameterLeadingSpecifier(i?: number): ParameterLeadingSpecifierContext[] | ParameterLeadingSpecifierContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ParameterLeadingSpecifierContext);
        }

        return this.getRuleContext(i, ParameterLeadingSpecifierContext);
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_parameterDeclSpecifierSeq;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterParameterDeclSpecifierSeq) {
             listener.enterParameterDeclSpecifierSeq(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitParameterDeclSpecifierSeq) {
             listener.exitParameterDeclSpecifierSeq(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitParameterDeclSpecifierSeq) {
            return visitor.visitParameterDeclSpecifierSeq(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ParameterLeadingSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public cvQualifier(): CvQualifierContext | null {
        return this.getRuleContext(0, CvQualifierContext);
    }
    public storageClassSpecifier(): StorageClassSpecifierContext | null {
        return this.getRuleContext(0, StorageClassSpecifierContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_parameterLeadingSpecifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterParameterLeadingSpecifier) {
             listener.enterParameterLeadingSpecifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitParameterLeadingSpecifier) {
             listener.exitParameterLeadingSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitParameterLeadingSpecifier) {
            return visitor.visitParameterLeadingSpecifier(this);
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
    public functionBody(): FunctionBodyContext {
        return this.getRuleContext(0, FunctionBodyContext)!;
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public declSpecifierSeq(): DeclSpecifierSeqContext | null {
        return this.getRuleContext(0, DeclSpecifierSeqContext);
    }
    public virtualSpecifierSeq(): VirtualSpecifierSeqContext | null {
        return this.getRuleContext(0, VirtualSpecifierSeqContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_functionDefinition;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterFunctionDefinition) {
             listener.enterFunctionDefinition(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitFunctionDefinition) {
             listener.exitFunctionDefinition(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitFunctionDefinition) {
            return visitor.visitFunctionDefinition(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FunctionBodyContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public compoundStatement(): CompoundStatementContext | null {
        return this.getRuleContext(0, CompoundStatementContext);
    }
    public constructorInitializer(): ConstructorInitializerContext | null {
        return this.getRuleContext(0, ConstructorInitializerContext);
    }
    public functionTryBlock(): FunctionTryBlockContext | null {
        return this.getRuleContext(0, FunctionTryBlockContext);
    }
    public Assign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Assign, 0);
    }
    public Semi(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Semi, 0);
    }
    public Default(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Default, 0);
    }
    public Delete(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Delete, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_functionBody;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterFunctionBody) {
             listener.enterFunctionBody(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitFunctionBody) {
             listener.exitFunctionBody(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitFunctionBody) {
            return visitor.visitFunctionBody(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class InitializerContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public braceOrEqualInitializer(): BraceOrEqualInitializerContext | null {
        return this.getRuleContext(0, BraceOrEqualInitializerContext);
    }
    public LeftParen(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.LeftParen, 0);
    }
    public expressionList(): ExpressionListContext | null {
        return this.getRuleContext(0, ExpressionListContext);
    }
    public RightParen(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.RightParen, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_initializer;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterInitializer) {
             listener.enterInitializer(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitInitializer) {
             listener.exitInitializer(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitInitializer) {
            return visitor.visitInitializer(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class BraceOrEqualInitializerContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Assign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Assign, 0);
    }
    public initializerClause(): InitializerClauseContext | null {
        return this.getRuleContext(0, InitializerClauseContext);
    }
    public bracedInitList(): BracedInitListContext | null {
        return this.getRuleContext(0, BracedInitListContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_braceOrEqualInitializer;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterBraceOrEqualInitializer) {
             listener.enterBraceOrEqualInitializer(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitBraceOrEqualInitializer) {
             listener.exitBraceOrEqualInitializer(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitBraceOrEqualInitializer) {
            return visitor.visitBraceOrEqualInitializer(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class InitializerClauseContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public assignmentExpression(): AssignmentExpressionContext | null {
        return this.getRuleContext(0, AssignmentExpressionContext);
    }
    public bracedInitList(): BracedInitListContext | null {
        return this.getRuleContext(0, BracedInitListContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_initializerClause;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterInitializerClause) {
             listener.enterInitializerClause(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitInitializerClause) {
             listener.exitInitializerClause(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitInitializerClause) {
            return visitor.visitInitializerClause(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class InitializerListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public initializerClause(): InitializerClauseContext[];
    public initializerClause(i: number): InitializerClauseContext | null;
    public initializerClause(i?: number): InitializerClauseContext[] | InitializerClauseContext | null {
        if (i === undefined) {
            return this.getRuleContexts(InitializerClauseContext);
        }

        return this.getRuleContext(i, InitializerClauseContext);
    }
    public Ellipsis(): antlr.TerminalNode[];
    public Ellipsis(i: number): antlr.TerminalNode | null;
    public Ellipsis(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Ellipsis);
    	} else {
    		return this.getToken(CPP14Parser.Ellipsis, i);
    	}
    }
    public Comma(): antlr.TerminalNode[];
    public Comma(i: number): antlr.TerminalNode | null;
    public Comma(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Comma);
    	} else {
    		return this.getToken(CPP14Parser.Comma, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_initializerList;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterInitializerList) {
             listener.enterInitializerList(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitInitializerList) {
             listener.exitInitializerList(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitInitializerList) {
            return visitor.visitInitializerList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class BracedInitListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LeftBrace(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.LeftBrace, 0)!;
    }
    public RightBrace(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.RightBrace, 0)!;
    }
    public initializerList(): InitializerListContext | null {
        return this.getRuleContext(0, InitializerListContext);
    }
    public Comma(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Comma, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_bracedInitList;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterBracedInitList) {
             listener.enterBracedInitList(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitBracedInitList) {
             listener.exitBracedInitList(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitBracedInitList) {
            return visitor.visitBracedInitList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ClassNameContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Identifier(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Identifier, 0);
    }
    public simpleTemplateId(): SimpleTemplateIdContext | null {
        return this.getRuleContext(0, SimpleTemplateIdContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_className;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterClassName) {
             listener.enterClassName(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitClassName) {
             listener.exitClassName(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitClassName) {
            return visitor.visitClassName(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ClassSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public classHead(): ClassHeadContext {
        return this.getRuleContext(0, ClassHeadContext)!;
    }
    public LeftBrace(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.LeftBrace, 0)!;
    }
    public RightBrace(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.RightBrace, 0)!;
    }
    public memberSpecification(): MemberSpecificationContext | null {
        return this.getRuleContext(0, MemberSpecificationContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_classSpecifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterClassSpecifier) {
             listener.enterClassSpecifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitClassSpecifier) {
             listener.exitClassSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitClassSpecifier) {
            return visitor.visitClassSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ClassHeadContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public classKey(): ClassKeyContext | null {
        return this.getRuleContext(0, ClassKeyContext);
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public classHeadName(): ClassHeadNameContext | null {
        return this.getRuleContext(0, ClassHeadNameContext);
    }
    public baseClause(): BaseClauseContext | null {
        return this.getRuleContext(0, BaseClauseContext);
    }
    public classVirtSpecifier(): ClassVirtSpecifierContext | null {
        return this.getRuleContext(0, ClassVirtSpecifierContext);
    }
    public Union(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Union, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_classHead;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterClassHead) {
             listener.enterClassHead(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitClassHead) {
             listener.exitClassHead(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitClassHead) {
            return visitor.visitClassHead(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ClassHeadNameContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public className(): ClassNameContext {
        return this.getRuleContext(0, ClassNameContext)!;
    }
    public nestedNameSpecifier(): NestedNameSpecifierContext | null {
        return this.getRuleContext(0, NestedNameSpecifierContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_classHeadName;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterClassHeadName) {
             listener.enterClassHeadName(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitClassHeadName) {
             listener.exitClassHeadName(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitClassHeadName) {
            return visitor.visitClassHeadName(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ClassVirtSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Final(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Final, 0)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_classVirtSpecifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterClassVirtSpecifier) {
             listener.enterClassVirtSpecifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitClassVirtSpecifier) {
             listener.exitClassVirtSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitClassVirtSpecifier) {
            return visitor.visitClassVirtSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ClassKeyContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Class(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Class, 0);
    }
    public Struct(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Struct, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_classKey;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterClassKey) {
             listener.enterClassKey(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitClassKey) {
             listener.exitClassKey(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitClassKey) {
            return visitor.visitClassKey(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MemberSpecificationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public memberdeclaration(): MemberdeclarationContext[];
    public memberdeclaration(i: number): MemberdeclarationContext | null;
    public memberdeclaration(i?: number): MemberdeclarationContext[] | MemberdeclarationContext | null {
        if (i === undefined) {
            return this.getRuleContexts(MemberdeclarationContext);
        }

        return this.getRuleContext(i, MemberdeclarationContext);
    }
    public accessSpecifier(): AccessSpecifierContext[];
    public accessSpecifier(i: number): AccessSpecifierContext | null;
    public accessSpecifier(i?: number): AccessSpecifierContext[] | AccessSpecifierContext | null {
        if (i === undefined) {
            return this.getRuleContexts(AccessSpecifierContext);
        }

        return this.getRuleContext(i, AccessSpecifierContext);
    }
    public Colon(): antlr.TerminalNode[];
    public Colon(i: number): antlr.TerminalNode | null;
    public Colon(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Colon);
    	} else {
    		return this.getToken(CPP14Parser.Colon, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_memberSpecification;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterMemberSpecification) {
             listener.enterMemberSpecification(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitMemberSpecification) {
             listener.exitMemberSpecification(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitMemberSpecification) {
            return visitor.visitMemberSpecification(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MemberdeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Semi(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Semi, 0);
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public declSpecifierSeq(): DeclSpecifierSeqContext | null {
        return this.getRuleContext(0, DeclSpecifierSeqContext);
    }
    public memberDeclaratorList(): MemberDeclaratorListContext | null {
        return this.getRuleContext(0, MemberDeclaratorListContext);
    }
    public functionDefinition(): FunctionDefinitionContext | null {
        return this.getRuleContext(0, FunctionDefinitionContext);
    }
    public usingDeclaration(): UsingDeclarationContext | null {
        return this.getRuleContext(0, UsingDeclarationContext);
    }
    public staticAssertDeclaration(): StaticAssertDeclarationContext | null {
        return this.getRuleContext(0, StaticAssertDeclarationContext);
    }
    public templateDeclaration(): TemplateDeclarationContext | null {
        return this.getRuleContext(0, TemplateDeclarationContext);
    }
    public aliasDeclaration(): AliasDeclarationContext | null {
        return this.getRuleContext(0, AliasDeclarationContext);
    }
    public emptyDeclaration_(): EmptyDeclaration_Context | null {
        return this.getRuleContext(0, EmptyDeclaration_Context);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_memberdeclaration;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterMemberdeclaration) {
             listener.enterMemberdeclaration(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitMemberdeclaration) {
             listener.exitMemberdeclaration(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitMemberdeclaration) {
            return visitor.visitMemberdeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MemberDeclaratorListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public memberDeclarator(): MemberDeclaratorContext[];
    public memberDeclarator(i: number): MemberDeclaratorContext | null;
    public memberDeclarator(i?: number): MemberDeclaratorContext[] | MemberDeclaratorContext | null {
        if (i === undefined) {
            return this.getRuleContexts(MemberDeclaratorContext);
        }

        return this.getRuleContext(i, MemberDeclaratorContext);
    }
    public Comma(): antlr.TerminalNode[];
    public Comma(i: number): antlr.TerminalNode | null;
    public Comma(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Comma);
    	} else {
    		return this.getToken(CPP14Parser.Comma, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_memberDeclaratorList;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterMemberDeclaratorList) {
             listener.enterMemberDeclaratorList(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitMemberDeclaratorList) {
             listener.exitMemberDeclaratorList(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitMemberDeclaratorList) {
            return visitor.visitMemberDeclaratorList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MemberDeclaratorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public declarator(): DeclaratorContext | null {
        return this.getRuleContext(0, DeclaratorContext);
    }
    public virtualSpecifierSeq(): VirtualSpecifierSeqContext | null {
        return this.getRuleContext(0, VirtualSpecifierSeqContext);
    }
    public pureSpecifier(): PureSpecifierContext | null {
        return this.getRuleContext(0, PureSpecifierContext);
    }
    public braceOrEqualInitializer(): BraceOrEqualInitializerContext | null {
        return this.getRuleContext(0, BraceOrEqualInitializerContext);
    }
    public Colon(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Colon, 0);
    }
    public constantExpression(): ConstantExpressionContext | null {
        return this.getRuleContext(0, ConstantExpressionContext);
    }
    public Identifier(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Identifier, 0);
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_memberDeclarator;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterMemberDeclarator) {
             listener.enterMemberDeclarator(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitMemberDeclarator) {
             listener.exitMemberDeclarator(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitMemberDeclarator) {
            return visitor.visitMemberDeclarator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class VirtualSpecifierSeqContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public virtualSpecifier(): VirtualSpecifierContext[];
    public virtualSpecifier(i: number): VirtualSpecifierContext | null;
    public virtualSpecifier(i?: number): VirtualSpecifierContext[] | VirtualSpecifierContext | null {
        if (i === undefined) {
            return this.getRuleContexts(VirtualSpecifierContext);
        }

        return this.getRuleContext(i, VirtualSpecifierContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_virtualSpecifierSeq;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterVirtualSpecifierSeq) {
             listener.enterVirtualSpecifierSeq(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitVirtualSpecifierSeq) {
             listener.exitVirtualSpecifierSeq(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitVirtualSpecifierSeq) {
            return visitor.visitVirtualSpecifierSeq(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class VirtualSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Override(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Override, 0);
    }
    public Final(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Final, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_virtualSpecifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterVirtualSpecifier) {
             listener.enterVirtualSpecifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitVirtualSpecifier) {
             listener.exitVirtualSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitVirtualSpecifier) {
            return visitor.visitVirtualSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class PureSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Assign(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Assign, 0)!;
    }
    public IntegerLiteral(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.IntegerLiteral, 0)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_pureSpecifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterPureSpecifier) {
             listener.enterPureSpecifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitPureSpecifier) {
             listener.exitPureSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitPureSpecifier) {
            return visitor.visitPureSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class BaseClauseContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Colon(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Colon, 0)!;
    }
    public baseSpecifierList(): BaseSpecifierListContext {
        return this.getRuleContext(0, BaseSpecifierListContext)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_baseClause;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterBaseClause) {
             listener.enterBaseClause(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitBaseClause) {
             listener.exitBaseClause(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitBaseClause) {
            return visitor.visitBaseClause(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class BaseSpecifierListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public baseSpecifier(): BaseSpecifierContext[];
    public baseSpecifier(i: number): BaseSpecifierContext | null;
    public baseSpecifier(i?: number): BaseSpecifierContext[] | BaseSpecifierContext | null {
        if (i === undefined) {
            return this.getRuleContexts(BaseSpecifierContext);
        }

        return this.getRuleContext(i, BaseSpecifierContext);
    }
    public Ellipsis(): antlr.TerminalNode[];
    public Ellipsis(i: number): antlr.TerminalNode | null;
    public Ellipsis(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Ellipsis);
    	} else {
    		return this.getToken(CPP14Parser.Ellipsis, i);
    	}
    }
    public Comma(): antlr.TerminalNode[];
    public Comma(i: number): antlr.TerminalNode | null;
    public Comma(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Comma);
    	} else {
    		return this.getToken(CPP14Parser.Comma, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_baseSpecifierList;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterBaseSpecifierList) {
             listener.enterBaseSpecifierList(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitBaseSpecifierList) {
             listener.exitBaseSpecifierList(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitBaseSpecifierList) {
            return visitor.visitBaseSpecifierList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class BaseSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public baseTypeSpecifier(): BaseTypeSpecifierContext | null {
        return this.getRuleContext(0, BaseTypeSpecifierContext);
    }
    public Virtual(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Virtual, 0);
    }
    public accessSpecifier(): AccessSpecifierContext | null {
        return this.getRuleContext(0, AccessSpecifierContext);
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_baseSpecifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterBaseSpecifier) {
             listener.enterBaseSpecifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitBaseSpecifier) {
             listener.exitBaseSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitBaseSpecifier) {
            return visitor.visitBaseSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ClassOrDeclTypeContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public className(): ClassNameContext | null {
        return this.getRuleContext(0, ClassNameContext);
    }
    public nestedNameSpecifier(): NestedNameSpecifierContext | null {
        return this.getRuleContext(0, NestedNameSpecifierContext);
    }
    public decltypeSpecifier(): DecltypeSpecifierContext | null {
        return this.getRuleContext(0, DecltypeSpecifierContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_classOrDeclType;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterClassOrDeclType) {
             listener.enterClassOrDeclType(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitClassOrDeclType) {
             listener.exitClassOrDeclType(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitClassOrDeclType) {
            return visitor.visitClassOrDeclType(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class BaseTypeSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public classOrDeclType(): ClassOrDeclTypeContext {
        return this.getRuleContext(0, ClassOrDeclTypeContext)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_baseTypeSpecifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterBaseTypeSpecifier) {
             listener.enterBaseTypeSpecifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitBaseTypeSpecifier) {
             listener.exitBaseTypeSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitBaseTypeSpecifier) {
            return visitor.visitBaseTypeSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AccessSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Private(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Private, 0);
    }
    public Protected(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Protected, 0);
    }
    public Public(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Public, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_accessSpecifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterAccessSpecifier) {
             listener.enterAccessSpecifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitAccessSpecifier) {
             listener.exitAccessSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitAccessSpecifier) {
            return visitor.visitAccessSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ConversionFunctionIdContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Operator(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Operator, 0)!;
    }
    public conversionTypeId(): ConversionTypeIdContext {
        return this.getRuleContext(0, ConversionTypeIdContext)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_conversionFunctionId;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterConversionFunctionId) {
             listener.enterConversionFunctionId(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitConversionFunctionId) {
             listener.exitConversionFunctionId(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitConversionFunctionId) {
            return visitor.visitConversionFunctionId(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ConversionTypeIdContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typeSpecifierSeq(): TypeSpecifierSeqContext {
        return this.getRuleContext(0, TypeSpecifierSeqContext)!;
    }
    public conversionDeclarator(): ConversionDeclaratorContext | null {
        return this.getRuleContext(0, ConversionDeclaratorContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_conversionTypeId;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterConversionTypeId) {
             listener.enterConversionTypeId(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitConversionTypeId) {
             listener.exitConversionTypeId(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitConversionTypeId) {
            return visitor.visitConversionTypeId(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ConversionDeclaratorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public pointerOperator(): PointerOperatorContext {
        return this.getRuleContext(0, PointerOperatorContext)!;
    }
    public conversionDeclarator(): ConversionDeclaratorContext | null {
        return this.getRuleContext(0, ConversionDeclaratorContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_conversionDeclarator;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterConversionDeclarator) {
             listener.enterConversionDeclarator(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitConversionDeclarator) {
             listener.exitConversionDeclarator(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitConversionDeclarator) {
            return visitor.visitConversionDeclarator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ConstructorInitializerContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Colon(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Colon, 0)!;
    }
    public memInitializerList(): MemInitializerListContext {
        return this.getRuleContext(0, MemInitializerListContext)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_constructorInitializer;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterConstructorInitializer) {
             listener.enterConstructorInitializer(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitConstructorInitializer) {
             listener.exitConstructorInitializer(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitConstructorInitializer) {
            return visitor.visitConstructorInitializer(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MemInitializerListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public memInitializer(): MemInitializerContext[];
    public memInitializer(i: number): MemInitializerContext | null;
    public memInitializer(i?: number): MemInitializerContext[] | MemInitializerContext | null {
        if (i === undefined) {
            return this.getRuleContexts(MemInitializerContext);
        }

        return this.getRuleContext(i, MemInitializerContext);
    }
    public Ellipsis(): antlr.TerminalNode[];
    public Ellipsis(i: number): antlr.TerminalNode | null;
    public Ellipsis(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Ellipsis);
    	} else {
    		return this.getToken(CPP14Parser.Ellipsis, i);
    	}
    }
    public Comma(): antlr.TerminalNode[];
    public Comma(i: number): antlr.TerminalNode | null;
    public Comma(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Comma);
    	} else {
    		return this.getToken(CPP14Parser.Comma, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_memInitializerList;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterMemInitializerList) {
             listener.enterMemInitializerList(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitMemInitializerList) {
             listener.exitMemInitializerList(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitMemInitializerList) {
            return visitor.visitMemInitializerList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MemInitializerContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public meminitializerid(): MeminitializeridContext {
        return this.getRuleContext(0, MeminitializeridContext)!;
    }
    public LeftParen(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.LeftParen, 0);
    }
    public RightParen(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.RightParen, 0);
    }
    public bracedInitList(): BracedInitListContext | null {
        return this.getRuleContext(0, BracedInitListContext);
    }
    public expressionList(): ExpressionListContext | null {
        return this.getRuleContext(0, ExpressionListContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_memInitializer;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterMemInitializer) {
             listener.enterMemInitializer(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitMemInitializer) {
             listener.exitMemInitializer(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitMemInitializer) {
            return visitor.visitMemInitializer(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MeminitializeridContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public classOrDeclType(): ClassOrDeclTypeContext | null {
        return this.getRuleContext(0, ClassOrDeclTypeContext);
    }
    public Identifier(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Identifier, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_meminitializerid;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterMeminitializerid) {
             listener.enterMeminitializerid(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitMeminitializerid) {
             listener.exitMeminitializerid(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitMeminitializerid) {
            return visitor.visitMeminitializerid(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OperatorFunctionIdContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Operator(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Operator, 0)!;
    }
    public theOperator(): TheOperatorContext {
        return this.getRuleContext(0, TheOperatorContext)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_operatorFunctionId;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterOperatorFunctionId) {
             listener.enterOperatorFunctionId(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitOperatorFunctionId) {
             listener.exitOperatorFunctionId(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitOperatorFunctionId) {
            return visitor.visitOperatorFunctionId(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class LiteralOperatorIdContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Operator(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Operator, 0)!;
    }
    public StringLiteral(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.StringLiteral, 0);
    }
    public Identifier(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Identifier, 0);
    }
    public UserDefinedStringLiteral(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.UserDefinedStringLiteral, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_literalOperatorId;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterLiteralOperatorId) {
             listener.enterLiteralOperatorId(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitLiteralOperatorId) {
             listener.exitLiteralOperatorId(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitLiteralOperatorId) {
            return visitor.visitLiteralOperatorId(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TemplateDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Template(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Template, 0)!;
    }
    public Less(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Less, 0)!;
    }
    public templateparameterList(): TemplateparameterListContext {
        return this.getRuleContext(0, TemplateparameterListContext)!;
    }
    public Greater(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Greater, 0)!;
    }
    public declaration(): DeclarationContext {
        return this.getRuleContext(0, DeclarationContext)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_templateDeclaration;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterTemplateDeclaration) {
             listener.enterTemplateDeclaration(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitTemplateDeclaration) {
             listener.exitTemplateDeclaration(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitTemplateDeclaration) {
            return visitor.visitTemplateDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TemplateparameterListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public templateParameter(): TemplateParameterContext[];
    public templateParameter(i: number): TemplateParameterContext | null;
    public templateParameter(i?: number): TemplateParameterContext[] | TemplateParameterContext | null {
        if (i === undefined) {
            return this.getRuleContexts(TemplateParameterContext);
        }

        return this.getRuleContext(i, TemplateParameterContext);
    }
    public Comma(): antlr.TerminalNode[];
    public Comma(i: number): antlr.TerminalNode | null;
    public Comma(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Comma);
    	} else {
    		return this.getToken(CPP14Parser.Comma, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_templateparameterList;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterTemplateparameterList) {
             listener.enterTemplateparameterList(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitTemplateparameterList) {
             listener.exitTemplateparameterList(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitTemplateparameterList) {
            return visitor.visitTemplateparameterList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TemplateParameterContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typeParameter(): TypeParameterContext | null {
        return this.getRuleContext(0, TypeParameterContext);
    }
    public parameterDeclaration(): ParameterDeclarationContext | null {
        return this.getRuleContext(0, ParameterDeclarationContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_templateParameter;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterTemplateParameter) {
             listener.enterTemplateParameter(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitTemplateParameter) {
             listener.exitTemplateParameter(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitTemplateParameter) {
            return visitor.visitTemplateParameter(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TypeParameterContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Class(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Class, 0);
    }
    public Typename_(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Typename_, 0);
    }
    public Assign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Assign, 0);
    }
    public theTypeId(): TheTypeIdContext | null {
        return this.getRuleContext(0, TheTypeIdContext);
    }
    public Template(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Template, 0);
    }
    public Less(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Less, 0);
    }
    public templateparameterList(): TemplateparameterListContext | null {
        return this.getRuleContext(0, TemplateparameterListContext);
    }
    public Greater(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Greater, 0);
    }
    public Ellipsis(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Ellipsis, 0);
    }
    public Identifier(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Identifier, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_typeParameter;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterTypeParameter) {
             listener.enterTypeParameter(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitTypeParameter) {
             listener.exitTypeParameter(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitTypeParameter) {
            return visitor.visitTypeParameter(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class SimpleTemplateIdContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public templateName(): TemplateNameContext {
        return this.getRuleContext(0, TemplateNameContext)!;
    }
    public Less(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Less, 0)!;
    }
    public Greater(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Greater, 0)!;
    }
    public templateArgumentList(): TemplateArgumentListContext | null {
        return this.getRuleContext(0, TemplateArgumentListContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_simpleTemplateId;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterSimpleTemplateId) {
             listener.enterSimpleTemplateId(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitSimpleTemplateId) {
             listener.exitSimpleTemplateId(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitSimpleTemplateId) {
            return visitor.visitSimpleTemplateId(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TemplateIdContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public simpleTemplateId(): SimpleTemplateIdContext | null {
        return this.getRuleContext(0, SimpleTemplateIdContext);
    }
    public Less(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Less, 0);
    }
    public Greater(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Greater, 0);
    }
    public operatorFunctionId(): OperatorFunctionIdContext | null {
        return this.getRuleContext(0, OperatorFunctionIdContext);
    }
    public literalOperatorId(): LiteralOperatorIdContext | null {
        return this.getRuleContext(0, LiteralOperatorIdContext);
    }
    public templateArgumentList(): TemplateArgumentListContext | null {
        return this.getRuleContext(0, TemplateArgumentListContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_templateId;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterTemplateId) {
             listener.enterTemplateId(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitTemplateId) {
             listener.exitTemplateId(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitTemplateId) {
            return visitor.visitTemplateId(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TemplateNameContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Identifier(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Identifier, 0)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_templateName;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterTemplateName) {
             listener.enterTemplateName(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitTemplateName) {
             listener.exitTemplateName(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitTemplateName) {
            return visitor.visitTemplateName(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TemplateArgumentListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public templateArgument(): TemplateArgumentContext[];
    public templateArgument(i: number): TemplateArgumentContext | null;
    public templateArgument(i?: number): TemplateArgumentContext[] | TemplateArgumentContext | null {
        if (i === undefined) {
            return this.getRuleContexts(TemplateArgumentContext);
        }

        return this.getRuleContext(i, TemplateArgumentContext);
    }
    public Ellipsis(): antlr.TerminalNode[];
    public Ellipsis(i: number): antlr.TerminalNode | null;
    public Ellipsis(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Ellipsis);
    	} else {
    		return this.getToken(CPP14Parser.Ellipsis, i);
    	}
    }
    public Comma(): antlr.TerminalNode[];
    public Comma(i: number): antlr.TerminalNode | null;
    public Comma(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Comma);
    	} else {
    		return this.getToken(CPP14Parser.Comma, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_templateArgumentList;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterTemplateArgumentList) {
             listener.enterTemplateArgumentList(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitTemplateArgumentList) {
             listener.exitTemplateArgumentList(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitTemplateArgumentList) {
            return visitor.visitTemplateArgumentList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TemplateArgumentContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public theTypeId(): TheTypeIdContext | null {
        return this.getRuleContext(0, TheTypeIdContext);
    }
    public constantExpression(): ConstantExpressionContext | null {
        return this.getRuleContext(0, ConstantExpressionContext);
    }
    public idExpression(): IdExpressionContext | null {
        return this.getRuleContext(0, IdExpressionContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_templateArgument;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterTemplateArgument) {
             listener.enterTemplateArgument(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitTemplateArgument) {
             listener.exitTemplateArgument(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitTemplateArgument) {
            return visitor.visitTemplateArgument(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TypeNameSpecifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Typename_(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Typename_, 0)!;
    }
    public nestedNameSpecifier(): NestedNameSpecifierContext {
        return this.getRuleContext(0, NestedNameSpecifierContext)!;
    }
    public Identifier(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Identifier, 0);
    }
    public simpleTemplateId(): SimpleTemplateIdContext | null {
        return this.getRuleContext(0, SimpleTemplateIdContext);
    }
    public Template(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Template, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_typeNameSpecifier;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterTypeNameSpecifier) {
             listener.enterTypeNameSpecifier(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitTypeNameSpecifier) {
             listener.exitTypeNameSpecifier(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitTypeNameSpecifier) {
            return visitor.visitTypeNameSpecifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ExplicitInstantiationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Template(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Template, 0)!;
    }
    public declaration(): DeclarationContext {
        return this.getRuleContext(0, DeclarationContext)!;
    }
    public Extern(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Extern, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_explicitInstantiation;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterExplicitInstantiation) {
             listener.enterExplicitInstantiation(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitExplicitInstantiation) {
             listener.exitExplicitInstantiation(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitExplicitInstantiation) {
            return visitor.visitExplicitInstantiation(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ExplicitSpecializationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Template(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Template, 0)!;
    }
    public Less(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Less, 0)!;
    }
    public Greater(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Greater, 0)!;
    }
    public declaration(): DeclarationContext {
        return this.getRuleContext(0, DeclarationContext)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_explicitSpecialization;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterExplicitSpecialization) {
             listener.enterExplicitSpecialization(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitExplicitSpecialization) {
             listener.exitExplicitSpecialization(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitExplicitSpecialization) {
            return visitor.visitExplicitSpecialization(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TryBlockContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Try(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Try, 0)!;
    }
    public compoundStatement(): CompoundStatementContext {
        return this.getRuleContext(0, CompoundStatementContext)!;
    }
    public handlerSeq(): HandlerSeqContext {
        return this.getRuleContext(0, HandlerSeqContext)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_tryBlock;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterTryBlock) {
             listener.enterTryBlock(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitTryBlock) {
             listener.exitTryBlock(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitTryBlock) {
            return visitor.visitTryBlock(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FunctionTryBlockContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Try(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Try, 0)!;
    }
    public compoundStatement(): CompoundStatementContext {
        return this.getRuleContext(0, CompoundStatementContext)!;
    }
    public handlerSeq(): HandlerSeqContext {
        return this.getRuleContext(0, HandlerSeqContext)!;
    }
    public constructorInitializer(): ConstructorInitializerContext | null {
        return this.getRuleContext(0, ConstructorInitializerContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_functionTryBlock;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterFunctionTryBlock) {
             listener.enterFunctionTryBlock(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitFunctionTryBlock) {
             listener.exitFunctionTryBlock(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitFunctionTryBlock) {
            return visitor.visitFunctionTryBlock(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class HandlerSeqContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public handler(): HandlerContext[];
    public handler(i: number): HandlerContext | null;
    public handler(i?: number): HandlerContext[] | HandlerContext | null {
        if (i === undefined) {
            return this.getRuleContexts(HandlerContext);
        }

        return this.getRuleContext(i, HandlerContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_handlerSeq;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterHandlerSeq) {
             listener.enterHandlerSeq(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitHandlerSeq) {
             listener.exitHandlerSeq(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitHandlerSeq) {
            return visitor.visitHandlerSeq(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class HandlerContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Catch(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Catch, 0)!;
    }
    public LeftParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.LeftParen, 0)!;
    }
    public exceptionDeclaration(): ExceptionDeclarationContext {
        return this.getRuleContext(0, ExceptionDeclarationContext)!;
    }
    public RightParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.RightParen, 0)!;
    }
    public compoundStatement(): CompoundStatementContext {
        return this.getRuleContext(0, CompoundStatementContext)!;
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_handler;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterHandler) {
             listener.enterHandler(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitHandler) {
             listener.exitHandler(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitHandler) {
            return visitor.visitHandler(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ExceptionDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typeSpecifierSeq(): TypeSpecifierSeqContext | null {
        return this.getRuleContext(0, TypeSpecifierSeqContext);
    }
    public attributeSpecifierSeq(): AttributeSpecifierSeqContext | null {
        return this.getRuleContext(0, AttributeSpecifierSeqContext);
    }
    public declarator(): DeclaratorContext | null {
        return this.getRuleContext(0, DeclaratorContext);
    }
    public abstractDeclarator(): AbstractDeclaratorContext | null {
        return this.getRuleContext(0, AbstractDeclaratorContext);
    }
    public Ellipsis(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Ellipsis, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_exceptionDeclaration;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterExceptionDeclaration) {
             listener.enterExceptionDeclaration(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitExceptionDeclaration) {
             listener.exitExceptionDeclaration(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitExceptionDeclaration) {
            return visitor.visitExceptionDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ThrowExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Throw(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Throw, 0)!;
    }
    public assignmentExpression(): AssignmentExpressionContext | null {
        return this.getRuleContext(0, AssignmentExpressionContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_throwExpression;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterThrowExpression) {
             listener.enterThrowExpression(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitThrowExpression) {
             listener.exitThrowExpression(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitThrowExpression) {
            return visitor.visitThrowExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ExceptionSpecificationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public dynamicExceptionSpecification(): DynamicExceptionSpecificationContext | null {
        return this.getRuleContext(0, DynamicExceptionSpecificationContext);
    }
    public noeExceptSpecification(): NoeExceptSpecificationContext | null {
        return this.getRuleContext(0, NoeExceptSpecificationContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_exceptionSpecification;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterExceptionSpecification) {
             listener.enterExceptionSpecification(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitExceptionSpecification) {
             listener.exitExceptionSpecification(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitExceptionSpecification) {
            return visitor.visitExceptionSpecification(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DynamicExceptionSpecificationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Throw(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Throw, 0)!;
    }
    public LeftParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.LeftParen, 0)!;
    }
    public RightParen(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.RightParen, 0)!;
    }
    public typeIdList(): TypeIdListContext | null {
        return this.getRuleContext(0, TypeIdListContext);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_dynamicExceptionSpecification;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterDynamicExceptionSpecification) {
             listener.enterDynamicExceptionSpecification(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitDynamicExceptionSpecification) {
             listener.exitDynamicExceptionSpecification(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitDynamicExceptionSpecification) {
            return visitor.visitDynamicExceptionSpecification(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TypeIdListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public theTypeId(): TheTypeIdContext[];
    public theTypeId(i: number): TheTypeIdContext | null;
    public theTypeId(i?: number): TheTypeIdContext[] | TheTypeIdContext | null {
        if (i === undefined) {
            return this.getRuleContexts(TheTypeIdContext);
        }

        return this.getRuleContext(i, TheTypeIdContext);
    }
    public Ellipsis(): antlr.TerminalNode[];
    public Ellipsis(i: number): antlr.TerminalNode | null;
    public Ellipsis(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Ellipsis);
    	} else {
    		return this.getToken(CPP14Parser.Ellipsis, i);
    	}
    }
    public Comma(): antlr.TerminalNode[];
    public Comma(i: number): antlr.TerminalNode | null;
    public Comma(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Comma);
    	} else {
    		return this.getToken(CPP14Parser.Comma, i);
    	}
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_typeIdList;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterTypeIdList) {
             listener.enterTypeIdList(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitTypeIdList) {
             listener.exitTypeIdList(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitTypeIdList) {
            return visitor.visitTypeIdList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NoeExceptSpecificationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public Noexcept(): antlr.TerminalNode {
        return this.getToken(CPP14Parser.Noexcept, 0)!;
    }
    public LeftParen(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.LeftParen, 0);
    }
    public constantExpression(): ConstantExpressionContext | null {
        return this.getRuleContext(0, ConstantExpressionContext);
    }
    public RightParen(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.RightParen, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_noeExceptSpecification;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterNoeExceptSpecification) {
             listener.enterNoeExceptSpecification(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitNoeExceptSpecification) {
             listener.exitNoeExceptSpecification(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitNoeExceptSpecification) {
            return visitor.visitNoeExceptSpecification(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TheOperatorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public New(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.New, 0);
    }
    public LeftBracket(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.LeftBracket, 0);
    }
    public RightBracket(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.RightBracket, 0);
    }
    public Delete(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Delete, 0);
    }
    public Plus(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Plus, 0);
    }
    public Minus(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Minus, 0);
    }
    public Star(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Star, 0);
    }
    public Div(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Div, 0);
    }
    public Mod(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Mod, 0);
    }
    public Caret(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Caret, 0);
    }
    public And(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.And, 0);
    }
    public Or(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Or, 0);
    }
    public Tilde(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Tilde, 0);
    }
    public Not(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Not, 0);
    }
    public Assign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Assign, 0);
    }
    public Greater(): antlr.TerminalNode[];
    public Greater(i: number): antlr.TerminalNode | null;
    public Greater(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Greater);
    	} else {
    		return this.getToken(CPP14Parser.Greater, i);
    	}
    }
    public Less(): antlr.TerminalNode[];
    public Less(i: number): antlr.TerminalNode | null;
    public Less(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(CPP14Parser.Less);
    	} else {
    		return this.getToken(CPP14Parser.Less, i);
    	}
    }
    public GreaterEqual(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.GreaterEqual, 0);
    }
    public PlusAssign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.PlusAssign, 0);
    }
    public MinusAssign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.MinusAssign, 0);
    }
    public StarAssign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.StarAssign, 0);
    }
    public ModAssign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.ModAssign, 0);
    }
    public XorAssign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.XorAssign, 0);
    }
    public AndAssign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.AndAssign, 0);
    }
    public OrAssign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.OrAssign, 0);
    }
    public RightShiftAssign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.RightShiftAssign, 0);
    }
    public LeftShiftAssign(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.LeftShiftAssign, 0);
    }
    public Equal(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Equal, 0);
    }
    public NotEqual(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.NotEqual, 0);
    }
    public LessEqual(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.LessEqual, 0);
    }
    public AndAnd(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.AndAnd, 0);
    }
    public OrOr(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.OrOr, 0);
    }
    public PlusPlus(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.PlusPlus, 0);
    }
    public MinusMinus(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.MinusMinus, 0);
    }
    public Comma(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Comma, 0);
    }
    public ArrowStar(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.ArrowStar, 0);
    }
    public Arrow(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.Arrow, 0);
    }
    public LeftParen(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.LeftParen, 0);
    }
    public RightParen(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.RightParen, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_theOperator;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterTheOperator) {
             listener.enterTheOperator(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitTheOperator) {
             listener.exitTheOperator(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitTheOperator) {
            return visitor.visitTheOperator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class LiteralContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IntegerLiteral(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.IntegerLiteral, 0);
    }
    public CharacterLiteral(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.CharacterLiteral, 0);
    }
    public FloatingLiteral(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.FloatingLiteral, 0);
    }
    public StringLiteral(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.StringLiteral, 0);
    }
    public BooleanLiteral(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.BooleanLiteral, 0);
    }
    public PointerLiteral(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.PointerLiteral, 0);
    }
    public UserDefinedLiteral(): antlr.TerminalNode | null {
        return this.getToken(CPP14Parser.UserDefinedLiteral, 0);
    }
    public override get ruleIndex(): number {
        return CPP14Parser.RULE_literal;
    }
    public override enterRule(listener: CPP14ParserListener): void {
        if(listener.enterLiteral) {
             listener.enterLiteral(this);
        }
    }
    public override exitRule(listener: CPP14ParserListener): void {
        if(listener.exitLiteral) {
             listener.exitLiteral(this);
        }
    }
    public override accept<Result>(visitor: CPP14ParserVisitor<Result>): Result | null {
        if (visitor.visitLiteral) {
            return visitor.visitLiteral(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}
