# Grammar Rule Coverage Report

> Generated: 2026-12-10T19:27:09.893Z

## Summary

| Category     | Total | Covered | Percentage |
| ------------ | ----- | ------- | ---------- |
| Parser Rules | 95    | 95      | 100.0%     |
| Lexer Rules  | 123   | 116     | 94.3%      |
| **Combined** | 218   | 211     | **96.8%**  |

## Parser Rules

### Covered Parser Rules

| Rule                     | Visit Count |
| ------------------------ | ----------- |
| unaryExpression          | 78,126      |
| postfixExpression        | 76,886      |
| primaryExpression        | 76,861      |
| multiplicativeExpression | 75,406      |
| additiveExpression       | 73,589      |
| shiftExpression          | 73,408      |
| bitwiseAndExpression     | 73,332      |
| bitwiseXorExpression     | 73,305      |
| bitwiseOrExpression      | 73,208      |
| relationalExpression     | 71,623      |
| equalityExpression       | 62,806      |
| andExpression            | 62,548      |
| orExpression             | 62,469      |
| expression               | 61,761      |
| ternaryExpression        | 61,761      |
| statement                | 49,767      |
| literal                  | 45,752      |
| type                     | 23,494      |
| primitiveType            | 16,487      |
| block                    | 16,219      |
| postfixOp                | 16,161      |
| memberName               | 13,890      |
| variableDeclaration      | 12,416      |
| returnStatement          | 11,549      |
| assignmentTarget         | 9,375       |
| assignmentOperator       | 9,375       |
| declaration              | 9,158       |
| assignmentStatement      | 8,498       |
| ifStatement              | 8,275       |
| functionDeclaration      | 6,076       |
| postfixTargetOp          | 5,563       |
| mutModifier              | 3,524       |
| argumentList             | 3,311       |
| userType                 | 3,207       |
| scopeMember              | 2,723       |
| program                  | 2,681       |
| parameter                | 2,245       |
| expressionStatement      | 1,969       |
| parameterList            | 1,799       |
| visibilityModifier       | 1,726       |
| arrayTypeDimension       | 1,659       |
| arrayInitializerElement  | 1,655       |
| arrayType                | 1,468       |
| fieldInitializer         | 1,337       |
| includeDirective         | 1,182       |
| structMember             | 1,057       |
| scopeDeclaration         | 925         |
| stringType               | 893         |
| forStatement             | 849         |
| forInit                  | 837         |
| structInitializer        | 816         |
| fieldInitializerList     | 816         |
| bitmapMember             | 809         |
| forUpdate                | 782         |
| enumMember               | 776         |
| forVarDecl               | 742         |
| arrayInitializer         | 734         |
| castExpression           | 638         |
| caseLabel                | 625         |
| structDeclaration        | 613         |
| switchCase               | 567         |
| preprocessorDirective    | 388         |
| pragmaDirective          | 366         |
| qualifiedType            | 363         |
| accessModifier           | 305         |
| enumDeclaration          | 295         |
| registerEntry            | 294         |
| registerMember           | 284         |
| bitmapDeclaration        | 251         |
| bitmapType               | 251         |
| switchStatement          | 214         |
| atomicModifier           | 199         |
| overflowModifier         | 189         |
| defaultCase              | 161         |
| registerDeclaration      | 145         |
| whileStatement           | 130         |
| bitmapFieldType          | 124         |
| scopedType               | 100         |
| forAssignment            | 95          |
| volatileModifier         | 64          |
| criticalStatement        | 63          |
| constructorArgumentList  | 61          |
| arrayDimension           | 45          |
| globalType               | 44          |
| doWhileStatement         | 36          |
| templateArgument         | 28          |
| registerGroupMember      | 21          |
| constModifier            | 19          |
| foreverStatement         | 18          |
| sizeofExpression         | 18          |
| defineDirective          | 15          |
| templateType             | 15          |
| templateArgumentList     | 15          |
| registerGroup            | 10          |
| conditionalDirective     | 7           |

### ✅ All Parser Rules Covered

## Lexer Rules (Token Types)

### Covered Lexer Rules

| Rule              | Match Count |
| ----------------- | ----------- |
| STRING_LITERAL    | 79,074      |
| BINARY_LITERAL    | 40,099      |
| LBRACKET          | 37,197      |
| LSHIFT            | 22,468      |
| RSHIFT            | 22,468      |
| LPAREN            | 19,488      |
| RPAREN            | 19,483      |
| BITOR_ASSIGN      | 18,476      |
| SEMI              | 11,679      |
| CASE              | 11,549      |
| LBRACE            | 9,225       |
| RBRACE            | 9,225       |
| VOLATILE          | 8,275       |
| ASSIGN            | 7,642       |
| U8                | 7,332       |
| RBRACKET          | 5,601       |
| SUFFIXED_BINARY   | 3,986       |
| PUBLIC            | 3,524       |
| AT                | 2,700       |
| MUT               | 2,643       |
| EQ                | 1,991       |
| LSHIFT_ASSIGN     | 1,729       |
| DOT               | 1,691       |
| REGISTER          | 1,675       |
| LTE               | 1,564       |
| GTE               | 1,476       |
| FLOAT_LITERAL     | 1,411       |
| I8                | 1,262       |
| DEFAULT           | 1,226       |
| STRUCT            | 1,201       |
| INCLUDE_DIRECTIVE | 1,182       |
| NEQ               | 1,179       |
| BITXOR_ASSIGN     | 1,175       |
| F32               | 1,076       |
| ENUM              | 956         |
| PRAGMA_KEY        | 930         |
| C_NULL            | 893         |
| HEX_LITERAL       | 857         |
| WHILE             | 849         |
| I32               | 711         |
| SUFFIXED_DECIMAL  | 655         |
| PRAGMA_VALUE      | 613         |
| PLUS              | 576         |
| FOREVER           | 567         |
| RETURN            | 516         |
| U32               | 395         |
| PRAGMA_DIRECTIVE  | 366         |
| T\_\_0            | 354         |
| U16               | 338         |
| MINUS             | 321         |
| U64               | 299         |
| RSHIFT_ASSIGN     | 295         |
| SCOPE             | 295         |
| INTEGER_LITERAL   | 266         |
| SLASH             | 258         |
| I16               | 254         |
| FOR               | 214         |
| CLAMP             | 201         |
| STRING            | 189         |
| PLUS_ASSIGN       | 179         |
| COLON             | 175         |
| BITMAP24          | 172         |
| IF                | 166         |
| SWITCH            | 161         |
| I64               | 160         |
| THIS              | 145         |
| PERCENT           | 137         |
| TRUE              | 132         |
| W1S               | 114         |
| STAR              | 111         |
| BITXOR            | 103         |
| NOT               | 97          |
| MINUS_ASSIGN      | 92          |
| STAR_ASSIGN       | 86          |
| W0C               | 79          |
| BITNOT            | 78          |
| OR                | 76          |
| GT                | 72          |
| SLASH_ASSIGN      | 70          |
| WRAP              | 65          |
| CONST             | 64          |
| PERCENT_ASSIGN    | 63          |
| LT                | 63          |
| BOOL              | 62          |
| VOID              | 57          |
| BITAND_ASSIGN     | 53          |
| GLOBAL            | 51          |
| BITOR             | 51          |
| SUFFIXED_HEX      | 48          |
| RW                | 46          |
| ATOMIC            | 45          |
| BITMAP32          | 42          |
| ISR_TYPE          | 41          |
| F64               | 41          |
| ELSE              | 36          |
| AND               | 30          |
| BITMAP16          | 27          |
| BITAND            | 27          |
| RO                | 26          |
| SIZEOF            | 25          |
| PRIVATE           | 19          |
| DO                | 18          |
| BARE_NULL         | 18          |
| WO                | 11          |
| BITMAP8           | 10          |
| DEFINE_FLAG       | 10          |
| CRITICAL          | 9           |
| W1C               | 8           |
| SUFFIXED_FLOAT    | 7           |
| FALSE             | 4           |
| ENDIF_DIRECTIVE   | 3           |
| DEFINE_WITH_VALUE | 3           |
| IFDEF_DIRECTIVE   | 2           |
| DEFINE_FUNCTION   | 2           |
| IFNDEF_DIRECTIVE  | 1           |
| ELSE_DIRECTIVE    | 1           |

### Never Matched Lexer Rules

These token types were never matched during test runs. Some may be expected (comments, whitespace) while others may indicate missing test coverage.

- [ ] `COMMA`
- [ ] `CHAR_LITERAL`
- [ ] `IDENTIFIER`
- [ ] `DOC_COMMENT`
- [ ] `LINE_COMMENT`
- [ ] `BLOCK_COMMENT`
- [ ] `WS`
