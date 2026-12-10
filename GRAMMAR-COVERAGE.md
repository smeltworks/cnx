# Grammar Rule Coverage Report

> Generated: 2026-12-04T09:53:50.315Z

## Summary

| Category     | Total | Covered | Percentage |
| ------------ | ----- | ------- | ---------- |
| Parser Rules | 95    | 95      | 100.0%     |
| Lexer Rules  | 122   | 115     | 94.3%      |
| **Combined** | 217   | 210     | **96.8%**  |

## Parser Rules

### Covered Parser Rules

| Rule                     | Visit Count |
| ------------------------ | ----------- |
| unaryExpression          | 74,924      |
| postfixExpression        | 73,728      |
| primaryExpression        | 73,703      |
| multiplicativeExpression | 72,352      |
| additiveExpression       | 70,666      |
| shiftExpression          | 70,536      |
| bitwiseAndExpression     | 70,491      |
| bitwiseXorExpression     | 70,467      |
| bitwiseOrExpression      | 70,426      |
| relationalExpression     | 68,853      |
| equalityExpression       | 60,371      |
| andExpression            | 60,113      |
| orExpression             | 60,034      |
| expression               | 59,390      |
| ternaryExpression        | 59,390      |
| statement                | 47,899      |
| literal                  | 43,955      |
| type                     | 22,533      |
| primitiveType            | 16,058      |
| postfixOp                | 15,769      |
| block                    | 15,712      |
| memberName               | 13,214      |
| variableDeclaration      | 11,887      |
| returnStatement          | 11,123      |
| assignmentTarget         | 8,877       |
| assignmentOperator       | 8,877       |
| declaration              | 8,560       |
| assignmentStatement      | 8,014       |
| ifStatement              | 7,981       |
| functionDeclaration      | 5,876       |
| postfixTargetOp          | 5,307       |
| mutModifier              | 3,357       |
| argumentList             | 3,097       |
| scopeMember              | 2,689       |
| userType                 | 2,667       |
| program                  | 2,600       |
| parameter                | 2,069       |
| expressionStatement      | 1,953       |
| visibilityModifier       | 1,711       |
| parameterList            | 1,670       |
| arrayTypeDimension       | 1,641       |
| arrayInitializerElement  | 1,630       |
| arrayType                | 1,450       |
| fieldInitializer         | 1,320       |
| includeDirective         | 1,157       |
| structMember             | 1,040       |
| scopeDeclaration         | 907         |
| stringType               | 893         |
| forStatement             | 838         |
| forInit                  | 826         |
| structInitializer        | 799         |
| fieldInitializerList     | 799         |
| forUpdate                | 771         |
| forVarDecl               | 734         |
| arrayInitializer         | 721         |
| castExpression           | 633         |
| caseLabel                | 624         |
| structDeclaration        | 598         |
| enumMember               | 593         |
| switchCase               | 566         |
| bitmapMember             | 509         |
| qualifiedType            | 359         |
| preprocessorDirective    | 336         |
| pragmaDirective          | 314         |
| accessModifier           | 279         |
| registerEntry            | 269         |
| registerMember           | 260         |
| enumDeclaration          | 231         |
| switchStatement          | 213         |
| overflowModifier         | 188         |
| atomicModifier           | 186         |
| defaultCase              | 160         |
| registerDeclaration      | 138         |
| whileStatement           | 130         |
| bitmapDeclaration        | 121         |
| bitmapType               | 121         |
| scopedType               | 100         |
| forAssignment            | 92          |
| volatileModifier         | 64          |
| criticalStatement        | 63          |
| constructorArgumentList  | 61          |
| bitmapFieldType          | 47          |
| arrayDimension           | 45          |
| globalType               | 44          |
| doWhileStatement         | 36          |
| templateArgument         | 28          |
| constModifier            | 19          |
| registerGroupMember      | 19          |
| foreverStatement         | 18          |
| sizeofExpression         | 18          |
| defineDirective          | 15          |
| templateType             | 15          |
| templateArgumentList     | 15          |
| registerGroup            | 9           |
| conditionalDirective     | 7           |

### ✅ All Parser Rules Covered

## Lexer Rules (Token Types)

### Covered Lexer Rules

| Rule              | Match Count |
| ----------------- | ----------- |
| STRING_LITERAL    | 74,763      |
| BINARY_LITERAL    | 38,868      |
| LBRACKET          | 35,703      |
| LSHIFT            | 21,625      |
| RSHIFT            | 21,625      |
| LPAREN            | 18,728      |
| RPAREN            | 18,723      |
| BITOR_ASSIGN      | 17,599      |
| SEMI              | 11,353      |
| CASE              | 11,123      |
| LBRACE            | 8,811       |
| RBRACE            | 8,811       |
| VOLATILE          | 7,981       |
| ASSIGN            | 7,345       |
| U8                | 7,153       |
| RBRACKET          | 5,121       |
| SUFFIXED_BINARY   | 3,829       |
| PUBLIC            | 3,357       |
| MUT               | 2,577       |
| EQ                | 1,986       |
| AT                | 1,943       |
| LSHIFT_ASSIGN     | 1,667       |
| REGISTER          | 1,660       |
| DOT               | 1,642       |
| LTE               | 1,447       |
| GTE               | 1,440       |
| FLOAT_LITERAL     | 1,411       |
| I8                | 1,253       |
| STRUCT            | 1,199       |
| DEFAULT           | 1,186       |
| NEQ               | 1,172       |
| INCLUDE_DIRECTIVE | 1,157       |
| BITXOR_ASSIGN     | 1,137       |
| F32               | 1,051       |
| ENUM              | 951         |
| PRAGMA_KEY        | 912         |
| C_NULL            | 893         |
| HEX_LITERAL       | 841         |
| WHILE             | 838         |
| I32               | 707         |
| SUFFIXED_DECIMAL  | 620         |
| PRAGMA_VALUE      | 598         |
| FOREVER           | 566         |
| PLUS              | 521         |
| RETURN            | 494         |
| U32               | 390         |
| U16               | 332         |
| T\_\_0            | 322         |
| PRAGMA_DIRECTIVE  | 314         |
| U64               | 299         |
| RSHIFT_ASSIGN     | 285         |
| MINUS             | 284         |
| INTEGER_LITERAL   | 266         |
| SLASH             | 258         |
| I16               | 250         |
| SCOPE             | 231         |
| FOR               | 213         |
| CLAMP             | 188         |
| COLON             | 172         |
| BITMAP24          | 166         |
| PLUS_ASSIGN       | 166         |
| IF                | 166         |
| SWITCH            | 160         |
| I64               | 155         |
| THIS              | 138         |
| PERCENT           | 137         |
| TRUE              | 132         |
| W1S               | 113         |
| STAR              | 103         |
| STRING            | 91          |
| MINUS_ASSIGN      | 84          |
| W1C               | 79          |
| BITXOR            | 79          |
| STAR_ASSIGN       | 73          |
| GT                | 72          |
| WRAP              | 65          |
| CONST             | 64          |
| LT                | 63          |
| VOID              | 57          |
| BOOL              | 55          |
| SLASH_ASSIGN      | 53          |
| GLOBAL            | 51          |
| BITNOT            | 51          |
| BITAND_ASSIGN     | 49          |
| SUFFIXED_HEX      | 48          |
| PERCENT_ASSIGN    | 47          |
| OR                | 45          |
| ATOMIC            | 45          |
| RW                | 43          |
| F64               | 41          |
| NOT               | 41          |
| BITMAP32          | 39          |
| ISR_TYPE          | 39          |
| ELSE              | 36          |
| AND               | 30          |
| BITOR             | 29          |
| BITAND            | 24          |
| RO                | 23          |
| PRIVATE           | 19          |
| DO                | 18          |
| BARE_NULL         | 18          |
| SIZEOF            | 14          |
| BITMAP16          | 13          |
| DEFINE_FLAG       | 10          |
| CRITICAL          | 9           |
| WO                | 8           |
| SUFFIXED_FLOAT    | 7           |
| FALSE             | 4           |
| ENDIF_DIRECTIVE   | 3           |
| DEFINE_WITH_VALUE | 3           |
| BITMAP8           | 3           |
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
