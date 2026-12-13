# Grammar Rule Coverage Report

> Generated: 2026-12-13T02:13:49.593Z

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
| unaryExpression          | 80,026      |
| postfixExpression        | 78,782      |
| primaryExpression        | 78,757      |
| multiplicativeExpression | 77,284      |
| additiveExpression       | 75,401      |
| shiftExpression          | 75,211      |
| bitwiseAndExpression     | 75,124      |
| bitwiseXorExpression     | 75,097      |
| bitwiseOrExpression      | 74,979      |
| relationalExpression     | 73,388      |
| equalityExpression       | 64,319      |
| andExpression            | 64,061      |
| orExpression             | 63,980      |
| expression               | 63,228      |
| ternaryExpression        | 63,228      |
| statement                | 50,990      |
| literal                  | 46,818      |
| type                     | 23,975      |
| primitiveType            | 16,791      |
| postfixOp                | 16,697      |
| block                    | 16,527      |
| memberName               | 14,461      |
| variableDeclaration      | 12,776      |
| returnStatement          | 11,810      |
| assignmentTarget         | 9,604       |
| assignmentOperator       | 9,604       |
| declaration              | 9,374       |
| assignmentStatement      | 8,727       |
| ifStatement              | 8,506       |
| functionDeclaration      | 6,153       |
| postfixTargetOp          | 5,695       |
| mutModifier              | 3,561       |
| argumentList             | 3,381       |
| userType                 | 3,346       |
| program                  | 2,727       |
| scopeMember              | 2,725       |
| parameter                | 2,267       |
| expressionStatement      | 1,979       |
| parameterList            | 1,818       |
| arrayInitializerElement  | 1,741       |
| visibilityModifier       | 1,727       |
| arrayTypeDimension       | 1,702       |
| arrayType                | 1,509       |
| fieldInitializer         | 1,389       |
| includeDirective         | 1,275       |
| structMember             | 1,065       |
| scopeDeclaration         | 927         |
| stringType               | 894         |
| structInitializer        | 853         |
| fieldInitializerList     | 853         |
| bitmapMember             | 851         |
| forStatement             | 849         |
| forInit                  | 837         |
| enumMember               | 802         |
| forUpdate                | 782         |
| arrayInitializer         | 778         |
| forVarDecl               | 742         |
| castExpression           | 648         |
| caseLabel                | 625         |
| structDeclaration        | 620         |
| switchCase               | 567         |
| preprocessorDirective    | 396         |
| pragmaDirective          | 374         |
| qualifiedType            | 363         |
| accessModifier           | 309         |
| enumDeclaration          | 304         |
| registerEntry            | 298         |
| registerMember           | 288         |
| bitmapDeclaration        | 271         |
| bitmapType               | 271         |
| switchStatement          | 214         |
| atomicModifier           | 199         |
| overflowModifier         | 189         |
| defaultCase              | 161         |
| registerDeclaration      | 149         |
| bitmapFieldType          | 132         |
| whileStatement           | 130         |
| scopedType               | 100         |
| forAssignment            | 95          |
| volatileModifier         | 65          |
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
| STRING_LITERAL    | 81,235      |
| BINARY_LITERAL    | 41,005      |
| LBRACKET          | 38,065      |
| LSHIFT            | 22,979      |
| RSHIFT            | 22,979      |
| LPAREN            | 19,875      |
| RPAREN            | 19,870      |
| BITOR_ASSIGN      | 19,009      |
| SEMI              | 12,144      |
| CASE              | 11,810      |
| LBRACE            | 9,431       |
| RBRACE            | 9,431       |
| VOLATILE          | 8,506       |
| ASSIGN            | 7,819       |
| U8                | 7,441       |
| RBRACKET          | 5,732       |
| SUFFIXED_BINARY   | 4,151       |
| PUBLIC            | 3,561       |
| AT                | 2,774       |
| MUT               | 2,688       |
| EQ                | 1,992       |
| DOT               | 1,765       |
| LSHIFT_ASSIGN     | 1,752       |
| REGISTER          | 1,676       |
| LTE               | 1,620       |
| GTE               | 1,489       |
| FLOAT_LITERAL     | 1,465       |
| INCLUDE_DIRECTIVE | 1,275       |
| DEFAULT           | 1,275       |
| I8                | 1,270       |
| BITXOR_ASSIGN     | 1,250       |
| STRUCT            | 1,201       |
| NEQ               | 1,186       |
| F32               | 1,086       |
| ENUM              | 956         |
| PRAGMA_KEY        | 932         |
| C_NULL            | 894         |
| HEX_LITERAL       | 860         |
| WHILE             | 849         |
| I32               | 715         |
| SUFFIXED_DECIMAL  | 659         |
| PRAGMA_VALUE      | 620         |
| PLUS              | 597         |
| FOREVER           | 567         |
| RETURN            | 531         |
| U32               | 395         |
| T\_\_0            | 376         |
| PRAGMA_DIRECTIVE  | 374         |
| U16               | 338         |
| MINUS             | 323         |
| SCOPE             | 304         |
| U64               | 299         |
| RSHIFT_ASSIGN     | 295         |
| INTEGER_LITERAL   | 267         |
| SLASH             | 258         |
| I16               | 258         |
| FOR               | 214         |
| CLAMP             | 201         |
| STRING            | 195         |
| PLUS_ASSIGN       | 180         |
| COLON             | 175         |
| BITMAP24          | 174         |
| IF                | 166         |
| SWITCH            | 161         |
| I64               | 160         |
| THIS              | 149         |
| PERCENT           | 139         |
| TRUE              | 136         |
| NOT               | 118         |
| W1S               | 114         |
| BITXOR            | 112         |
| STAR              | 111         |
| MINUS_ASSIGN      | 92          |
| OR                | 87          |
| STAR_ASSIGN       | 86          |
| W0C               | 79          |
| BITNOT            | 78          |
| GT                | 72          |
| SLASH_ASSIGN      | 70          |
| CONST             | 65          |
| WRAP              | 65          |
| PERCENT_ASSIGN    | 63          |
| LT                | 63          |
| BOOL              | 62          |
| VOID              | 57          |
| BITAND_ASSIGN     | 53          |
| BITOR             | 52          |
| GLOBAL            | 51          |
| SUFFIXED_HEX      | 48          |
| RW                | 46          |
| ATOMIC            | 45          |
| BITMAP32          | 42          |
| ISR_TYPE          | 41          |
| F64               | 41          |
| BITMAP16          | 38          |
| ELSE              | 36          |
| AND               | 30          |
| SIZEOF            | 28          |
| BITAND            | 27          |
| RO                | 26          |
| PRIVATE           | 19          |
| DO                | 18          |
| BARE_NULL         | 18          |
| WO                | 13          |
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
