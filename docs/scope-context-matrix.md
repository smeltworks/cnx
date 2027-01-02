<!-- GENERATED FILE - DO NOT EDIT.
     Source: the fixture corpus under tests/ plus each ADR's MATRIX-SEVERITY table.
     Regenerate: npm run coverage:matrix -->

# Scope-Context Test Matrix

Which structural contexts and file relationships each ADR's fixtures actually
exercise. Occupancy is derived from the fixture corpus; the obligation for each
cell is declared by the ADR that owns it.

| Legend        | Meaning                                          |
| ------------- | ------------------------------------------------ |
| `ok`          | a fixture occupies this cell                     |
| `**MISSING**` | the ADR declared `error` and nothing occupies it |
| `warn`        | the ADR declared `warn` and nothing occupies it  |
| `-`           | no obligation declared (`off`)                   |

## ADR-001

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | warn        | warn       |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-004

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `adr-004/register-expression-address-mmio.test.cnx`
- `adr-004/register-imported-bitmap-member.test.cnx`
- `adr-004/register-imported-expression-mmio.test.cnx`
- `adr-004/register-imported-rw.test.cnx`
- `adr-004/register-imported-wo-mmio.test.cnx`
- `bugs/issue-1514-cross-file-bitmap-register/cross-file-bitmap-register-out-of-closure-error.test.cnx`
- `bugs/issue-1514-cross-file-bitmap-register/cross-file-bitmap-register.test.cnx`
- `bugs/issue-2258-register-enum-member/register-enum-member.test.cnx`

## ADR-004 E0870

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-004 E0871

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-004 E0872

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-004 E0925

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-006

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `bugs/issue-1203-non-addressable-mut-argument/c-pointer-parenthesized.test.cnx`
- `bugs/issue-1203-non-addressable-mut-argument/parenthesized-chain-value.test.cnx`
- `bugs/issue-1203-non-addressable-mut-argument/parenthesized-mut-argument.test.cnx`
- `bugs/issue-1639-one-passing-decision/every-shape.test.cnx`

## ADR-006 E0915

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-007

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `adr-007/subscript-length-one-spellings.test.cnx`
- `bugs/issue-1114-struct-field-subscript-depth/field-c-header-error.test.cnx`

## ADR-007 E0854

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-007 E0856

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-007 E0857

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | warn   | warn       | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | warn   | warn       | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-007 E0858

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-007 E0859

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-007 E0860

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-007 E0861

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-007 E0888

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-007 E0890

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-007 E0920

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-007 E0925

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-010

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | ok     | ok         | warn        | warn       |
| top-level function | -         | ok     | ok         | ok          | warn       |
| scope member       | -         | ok     | ok         | warn        | warn       |
| scope method       | -         | ok     | ok         | ok          | warn       |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `adr-015/framework-main-other-driver/other-driver-error.test.cnx`
- `adr-015/framework-main-unreadable/unreadable-error.test.cnx`
- `bugs/issue-1133-guard-collision-diagnostic/guard-collision.test.cnx`
- `bugs/issue-1833-miscased-cnx-extension/miscased-include-error.test.cnx`
- `include/cnx-alternative-error-angle.test.cnx`
- `include/cnx-alternative-error-hpp.test.cnx`
- `include/cnx-alternative-error-quoted.test.cnx`
- `include/compile-database-compiler-fails/compiler-fails-error.test.cnx`
- `include/compile-database-compiler-outside/compiler-outside-error.test.cnx`
- `include/compile-database-configured-missing/configured-missing-error.test.cnx`
- `include/compile-database-configured/configured-database.test.cnx`
- `include/compile-database-counterpart/counterpart.test.cnx`
- `include/compile-database-missing-header/missing-header-error.test.cnx`
- `include/compile-database-no-command/no-command-error.test.cnx`
- `include/compile-database-trailing-comma/trailing-comma-error.test.cnx`
- `include/compile-database-unknown-option/unknown-option-error.test.cnx`
- `include/cpp-syntax-undeclared.test.cnx`
- `include/cpp-transitive-undeclared.test.cnx`
- `include/cpp-undeclared-system-first.test.cnx`
- `include/cpp-undeclared.test.cnx`
- `include/empty-cnx-include-angle-error.test.cnx`
- `include/empty-cnx-include-error.test.cnx`
- `include/empty-cnx-include-relayed-error.test.cnx`
- `include/missing-cnx-angle-include-error.test.cnx`
- `include/missing-cnx-include-error.test.cnx`
- `include/missing-header-error.test.cnx`
- `include/missing-header-no-target-error.test.cnx`
- `include/self-include-public-scope.test.cnx`
- `include/stdlib-through-header.test.cnx`
- `include/template-typed-export.test.cnx`
- `preprocessor/include-impl-file-error.test.cnx`

## ADR-010 E0381

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-010 E0422

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-010 E0503

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-010 E0504

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-010 E0506

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-010 E0509

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-010 E0518

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-010 E0520

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-010 E0972

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-010 E0973

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-010 E0974

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-010 E0975

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-013

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `bugs/issue-1545-auto-const-one-rule/auto-const-one-rule.test.cnx`
- `bugs/issue-1545-auto-const-one-rule/callback-shapes.test.cnx`
- `bugs/issue-1545-auto-const-one-rule/cross-file-callback-const.test.cnx`

## ADR-013 E0432

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-013 E0433

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | warn        | warn       |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-013 E0900

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | -           | -          |
| top-level function | ok        | ok     | ok         | -           | -          |
| scope member       | ok        | ok     | ok         | -           | -          |
| scope method       | ok        | ok     | ok         | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-014

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | warn        | warn       |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `adr-014/struct-field-header-macro-name.test.cnx`
- `adr-014/struct-inferred-every-position.test.cnx`
- `adr-014/struct-init-scope-shadow.test.cnx`
- `adr-014/struct-literal-argument-by-value-callback.test.cnx`
- `adr-014/struct-literal-argument-included.test.cnx`
- `adr-014/struct-literal-argument-transpile.test.cnx`
- `adr-014/struct-literal-argument.test.cnx`
- `adr-014/struct-literal-for-header.test.cnx`
- `adr-014/struct-literal-positions.test.cnx`
- `adr-014/struct-written-type-direct-error.test.cnx`
- `adr-014/struct-written-type-transitive-error.test.cnx`
- `adr-014/whole-array-field-direct-error.test.cnx`
- `adr-014/whole-array-field-transitive-error.test.cnx`
- `bugs/issue-1782-whole-array-assignment/list-assignment.test.cnx`
- `bugs/issue-1782-whole-array-assignment/non-list-error.test.cnx`
- `bugs/issue-1782-whole-array-assignment/transitive-error.test.cnx`
- `bugs/issue-2157-array-parameter-list/list-argument.test.cnx`
- `bugs/issue-2157-array-parameter-list/non-array-argument-error.test.cnx`
- `bugs/issue-2157-array-parameter-list/ternary-argument.test.cnx`
- `bugs/issue-2157-array-parameter-list/transitive-argument-error.test.cnx`
- `bugs/issue-2194-array-argument-shape/shape-error.test.cnx`
- `bugs/issue-2196-macro-fill-all/fill-error.test.cnx`
- `bugs/issue-2209-array-argument-element/element-error.test.cnx`

## ADR-014 E0357

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | warn        | warn       |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | ok        | -      | -          | warn        | warn       |

## ADR-014 E0358

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-014 E0508

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | ok     | ok         | warn        | warn       |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | ok     | ok         | warn        | warn       |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-014 E0866

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-014 E0868

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-014 E0963

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-014 E0964

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | warn        | warn       |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | ok        | -      | -          | warn        | warn       |

## ADR-014 E0965

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | ok     | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-015

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `adr-015/bits-and-characters/bits-and-characters.test.cnx`
- `adr-015/callback-call-defines.test.cnx`
- `adr-015/callback-handover-created.test.cnx`
- `adr-015/callback-handover.test.cnx`
- `adr-015/cpp-aggregate-written.test.cnx`
- `adr-015/cpp-union-member-defines.test.cnx`
- `adr-015/framework-main-own-output-cpp/own-output-defines.test.cnx`
- `adr-015/framework-main-own-output/own-output-defines.test.cnx`
- `adr-015/framework-main/argument-defines.test.cnx`
- `adr-015/framework-main/attributed-member-name-defines.test.cnx`
- `adr-015/framework-main/body-value-use-other-file-defines.test.cnx`
- `adr-015/framework-main/c-comma-call-defines.test.cnx`
- `adr-015/framework-main/c-cplusplus-word-variable-condition-defines.test.cnx`
- `adr-015/framework-main/c-grouped-function-declaration-defines.test.cnx`
- `adr-015/framework-main/c-header-names-defines.test.cnx`
- `adr-015/framework-main/c-hidden-type-and-operators-defines.test.cnx`
- `adr-015/framework-main/c-local-structure-tag-defines.test.cnx`
- `adr-015/framework-main/c-member-defines.test.cnx`
- `adr-015/framework-main/c-prototype-defines.test.cnx`
- `adr-015/framework-main/c-sizeof-comparison-before-greater-defines.test.cnx`
- `adr-015/framework-main/c-sizeof-comparison-before-group-defines.test.cnx`
- `adr-015/framework-main/c-sizeof-comparison-defines.test.cnx`
- `adr-015/framework-main/c-static-defines.test.cnx`
- `adr-015/framework-main/c-tag-defines.test.cnx`
- `adr-015/framework-main/c-unprototyped-call-arity-other-file-defines.test.cnx`
- `adr-015/framework-main/c-variadic-declaration-defines.test.cnx`
- `adr-015/framework-main/comma-call-defines.test.cnx`
- `adr-015/framework-main/comparison-before-member-defines.test.cnx`
- `adr-015/framework-main/condition-cast-comma-defines.test.cnx`
- `adr-015/framework-main/condition-defines.test.cnx`
- `adr-015/framework-main/condition-keyword-pointer-local-defines.test.cnx`
- `adr-015/framework-main/conditional-explicit-parameter-defines.test.cnx`
- `adr-015/framework-main/conditional-explicit-qualified-call-defines.test.cnx`
- `adr-015/framework-main/const-alias-template-redeclaration-defines.test.cnx`
- `adr-015/framework-main/const-callback-redeclaration-defines.test.cnx`
- `adr-015/framework-main/const-later-declarator-redeclaration-defines.test.cnx`
- `adr-015/framework-main/const-namespace-alias-redeclaration-defines.test.cnx`
- `adr-015/framework-main/const-redeclaration-defines.test.cnx`
- `adr-015/framework-main/const-reopened-namespace-alias-redeclaration-defines.test.cnx`
- `adr-015/framework-main/decltype-local-in-block-defines.test.cnx`
- `adr-015/framework-main/deep-uncredited-defines.test.cnx`
- `adr-015/framework-main/else-operand-defines.test.cnx`
- `adr-015/framework-main/extended-character-variable-condition-defines.test.cnx`
- `adr-015/framework-main/generated-file-defines.test.cnx`
- `adr-015/framework-main/grouped-member-definition-defines.test.cnx`
- `adr-015/framework-main/jump-defines.test.cnx`
- `adr-015/framework-main/later-declarator-initializer-defines.test.cnx`
- `adr-015/framework-main/later-declarator-locals-defines.test.cnx`
- `adr-015/framework-main/member-definition-after-body-defines.test.cnx`
- `adr-015/framework-main/member-names-defines.test.cnx`
- `adr-015/framework-main/operator-address-comparison-defines.test.cnx`
- `adr-015/framework-main/operator-call-operand-defines.test.cnx`
- `adr-015/framework-main/operator-comma-member-defines.test.cnx`
- `adr-015/framework-main/operator-equality-address-defines.test.cnx`
- `adr-015/framework-main/parameters-define.test.cnx`
- `adr-015/framework-main/parenthesized-function-declaration-defines.test.cnx`
- `adr-015/framework-main/parenthesized-member-declaration-defines.test.cnx`
- `adr-015/framework-main/parenthesized-member-name-defines.test.cnx`
- `adr-015/framework-main/parenthesized-typedef-base-defines.test.cnx`
- `adr-015/framework-main/qualified-global-defines.test.cnx`
- `adr-015/framework-main/qualified-value-member-call-defines.test.cnx`
- `adr-015/framework-main/requires-clause-before-member-defines.test.cnx`
- `adr-015/framework-main/requires-clause-in-class-defines.test.cnx`
- `adr-015/framework-main/requires-clause-member-template-defines.test.cnx`
- `adr-015/framework-main/setup-defines.test.cnx`
- `adr-015/framework-main/sizeof-call-defines.test.cnx`
- `adr-015/framework-main/sizeof-comparison-after-greater-defines.test.cnx`
- `adr-015/framework-main/sizeof-comparison-defines.test.cnx`
- `adr-015/framework-main/sizeof-operator-template-call-defines.test.cnx`
- `adr-015/framework-main/sizeof-subscript-defines.test.cnx`
- `adr-015/framework-main/sizeof-template-defines.test.cnx`
- `adr-015/framework-main/specialization-before-member-defines.test.cnx`
- `adr-015/framework-main/specialization-in-class-defines.test.cnx`
- `adr-015/framework-main/static-assertion-member-defines.test.cnx`
- `adr-015/framework-main/task-defines.test.cnx`
- `adr-015/framework-main/template-argument-comparison-defines.test.cnx`
- `adr-015/framework-main/variable-and-call-condition-defines.test.cnx`
- `adr-015/struct-written-field-by-field.test.cnx`
- `adr-015/union-member-defines.test.cnx`
- `bugs/issue-name-shared-with-function/handed-over.test.cnx`

## ADR-015 E0381

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | ok          | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-015 E0433

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-015 E0965

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-015 E0966

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | warn        | warn       |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | ok        | -      | -          | warn        | warn       |

## ADR-016

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | ok        | -      | -          | ok          | ok         |
| scope method       | ok        | -      | -          | ok          | ok         |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `bugs/issue-1306-nested-scope-diagnostic/cross-file-nested.test.cnx`
- `bugs/issue-2380-same-level-names/enum-beside-scope-error.test.cnx`
- `bugs/issue-2380-same-level-names/function-beside-scope-error.test.cnx`
- `bugs/issue-2380-same-level-names/struct-beside-scope-error.test.cnx`
- `bugs/issue-2380-same-level-names/variable-beside-scope-error.test.cnx`
- `scope/nested-scope-error.test.cnx`

## ADR-016 E0381

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-016 E0425

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | warn        | warn       |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | ok        | -      | -          | warn        | ok         |
| for header         | -         | -      | -          | -           | -          |

## ADR-016 E0430

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-016 E0431

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | ok          | warn       |
| top-level function | ok        | -      | -          | ok          | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | ok        | -      | -          | warn        | warn       |

## ADR-016 E0435

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-016 E0436

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-016 E0437

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-017

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `adr-017/bare-enum-struct-literal-argument.test.cnx`
- `adr-017/enum-flow-sites.test.cnx`
- `bugs/issue-1531-declaration-rejections/cross-file-enum.test.cnx`
- `bugs/issue-1669-enum-member-values/binary-values.test.cnx`
- `bugs/issue-1669-enum-member-values/cross-file-const.test.cnx`
- `bugs/issue-1669-enum-member-values/decimal-values.test.cnx`
- `bugs/issue-1669-enum-member-values/earlier-members.test.cnx`
- `bugs/issue-1669-enum-member-values/hex-values.test.cnx`
- `bugs/issue-1669-enum-member-values/value-call.test.cnx`
- `bugs/issue-1669-enum-member-values/value-header-macro.test.cnx`
- `bugs/issue-1669-enum-member-values/value-i32-range.test.cnx`
- `bugs/issue-1669-enum-member-values/value-negative-hex.test.cnx`
- `bugs/issue-1669-enum-member-values/value-overflow.test.cnx`
- `bugs/issue-1669-enum-member-values/value-self-later.test.cnx`
- `bugs/issue-1669-enum-member-values/value-variable.test.cnx`
- `bugs/issue-1971-enum-field-zero-enumerator/enum-field-defaults.test.cnx`
- `bugs/issue-assignment-target-not-a-variable/enum-imported.test.cnx`
- `bugs/issue-name-shared-with-enum-member/header-constant.test.cnx`
- `enum/enum-error-negative.test.cnx`

## ADR-017 E0424

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-017 E0428

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-017 E0434

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-017 E0894

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-017 E0909

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-017 E0910

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-017 E0911

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-017 E0925

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-017 E0981

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-022

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | warn        | warn       |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-022 E0701

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-022 E0702

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-022 E0710

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | warn        | warn       |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | ok        | -      | -          | warn        | warn       |

## ADR-023 E0603

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | warn        | warn       |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | ok        | -      | -          | warn        | warn       |

## ADR-024

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `adr-024/c-parameter-cpp-error.test.cnx`
- `adr-024/c-parameter-int-avr-error.test.cnx`
- `adr-024/cpp-namespace-alias-arithmetic.test.cnx`
- `adr-024/cpp-typedef-arithmetic.test.cnx`
- `adr-024/macro-argument-error.test.cnx`
- `adr-024/struct-array-copy-error.test.cnx`
- `adr-024/struct-conversion-class.test.cnx`
- `adr-024/untyped-argument-error.test.cnx`
- `adr-024/untyped-argument-macro-error.test.cnx`
- `adr-024/untyped-argument-template-execution.test.cnx`
- `bugs/issue-1268-qualified-zero-const/float-cast-bit-width.test.cnx`
- `bugs/issue-1268-qualified-zero-const/float-cast-const-dimension.test.cnx`
- `bugs/issue-1268-qualified-zero-const/float-cast-dimension.test.cnx`
- `bugs/issue-1268-qualified-zero-const/float-cast-enum.test.cnx`
- `bugs/issue-1268-qualified-zero-const/float-cast-imported.test.cnx`
- `bugs/issue-1498-category-conversion/literal-category-rejected.test.cnx`
- `bugs/issue-1498-function-value-into-number/array-into-struct-control.test.cnx`
- `bugs/issue-1618-conversion-positions/c-source-positions-rejected.test.cnx`
- `bugs/issue-1668-c-integers/subscript-cpp.test.cnx`
- `bugs/issue-1668-c-integers/subscript.test.cnx`
- `bugs/issue-1668-c-integers/unknown-width.test.cnx`
- `bugs/issue-1668-c-integers/width.test.cnx`
- `bugs/issue-1668-suffixed-literals/width.test.cnx`
- `bugs/issue-1688-float-macro/char-macro-controls.test.cnx`
- `bugs/issue-1688-float-macro/macro-controls.test.cnx`
- `bugs/issue-1688-float-macro/per-file-macros.test.cnx`
- `bugs/issue-1688-float-macro/unreadable-macro-cast.test.cnx`
- `bugs/issue-1806-memory-length-u32/memory-length-imported-direct-narrowing-error.test.cnx`
- `bugs/issue-1806-memory-length-u32/memory-length-imported-transitive-narrowing-error.test.cnx`
- `bugs/issue-2372-category-conversion/integer-macro-bool-arithmetic-error.test.cnx`
- `bugs/issue-2372-category-conversion/integer-macro-bool-error.test.cnx`
- `bugs/issue-2499-char-literal-integer-operand/char-literal-cast-control.test.cnx`
- `bugs/issue-2618-field-read-arithmetic/field-read-narrowing-error.test.cnx`
- `bugs/issue-2714-field-arithmetic-sign/field-arithmetic-sign-error.test.cnx`
- `bugs/issue-2721-typedef-declaration-range/string-error.test.cnx`

## ADR-024 E0807

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-024 E0810

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-024 E0811

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-024 E0812

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-024 E0854

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-024 E0866

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-024 E0868

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | -      | -          | warn        | warn       |

## ADR-024 E0869

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-024 E0873

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-024 E0891

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-024 E0896

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-024 E0900

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-024 E0910

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-024 E0914

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | warn      | warn   | warn       | warn        | warn       |
| top-level function | warn      | warn   | warn       | warn        | warn       |
| scope member       | warn      | warn   | warn       | warn        | warn       |
| scope method       | warn      | warn   | warn       | warn        | warn       |
| for header         | warn      | warn   | warn       | warn        | warn       |

## ADR-024 E0945

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | warn      | warn   | warn       | warn        | warn       |
| top-level function | ok        | warn   | warn       | warn        | warn       |
| scope member       | warn      | warn   | warn       | warn        | warn       |
| scope method       | warn      | warn   | warn       | warn        | warn       |
| for header         | warn      | warn   | warn       | warn        | warn       |

## ADR-024 E0959

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | warn      | warn   | warn       | warn        | warn       |
| top-level function | ok        | ok     | warn       | warn        | warn       |
| scope member       | warn      | warn   | warn       | warn        | warn       |
| scope method       | warn      | warn   | warn       | warn        | warn       |
| for header         | warn      | warn   | warn       | warn        | warn       |

## ADR-024 E0963

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | ok     | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-024 E0965

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | ok     | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-024 E0969

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | ok     | ok         | warn        | warn       |
| top-level function | -         | ok     | ok         | warn        | warn       |
| scope member       | -         | ok     | ok         | warn        | warn       |
| scope method       | -         | ok     | ok         | warn        | warn       |
| for header         | -         | ok     | ok         | warn        | warn       |

## ADR-024 E0970

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | ok     | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-024 E0971

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-024 E0978

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | warn   | warn       | warn        | warn       |
| top-level function | ok        | warn   | ok         | warn        | warn       |
| scope member       | ok        | warn   | warn       | warn        | warn       |
| scope method       | warn      | warn   | warn       | warn        | warn       |
| for header         | warn      | warn   | warn       | warn        | warn       |

## ADR-024 passed-type

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | ok     | ok         | warn        | warn       |
| for header         | -         | ok     | ok         | warn        | warn       |

## ADR-025

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `bugs/issue-2052-scope-enum-case-label/scope-enum-case-label.test.cnx`

## ADR-025 E0424

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-025 E0711

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-025 E0712

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-025 E0713

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-025 E0714

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-025 E0717

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-025 E0960

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-025 E0961

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-026 E0703

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | warn        | warn       |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | ok        | -      | -          | warn        | warn       |

## ADR-029

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | ok          | ok         |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `adr-029/callback-assign.test.cnx`
- `adr-029/callback-basic.test.cnx`
- `adr-029/callback-c-landings.test.cnx`
- `adr-029/callback-multi-param.test.cnx`
- `adr-029/callback-param-types.test.cnx`
- `adr-029/callback-return-types.test.cnx`
- `adr-029/callback-same-number-avr.test.cnx`
- `adr-029/callback-same-number-compared.test.cnx`
- `adr-029/callback-same-number-header-type.test.cnx`
- `adr-029/callback-struct-member.test.cnx`
- `adr-029/struct-initializer-declaration-order.test.cnx`
- `bugs/issue-1275-callback-scope-member-call/scope-member-call.test.cnx`
- `bugs/issue-1283-adr029-init-at-declaration/callback-array-field.test.cnx`
- `bugs/issue-1283-adr029-init-at-declaration/every-position.test.cnx`
- `bugs/issue-1283-adr029-init-at-declaration/macro-sized-callback-array.test.cnx`
- `bugs/issue-1283-adr029-init-at-declaration/nested-struct-field.test.cnx`
- `bugs/issue-1491-cross-file-function-as-type/cross-file-callback.test.cnx`
- `bugs/issue-1491-cross-file-function-as-type/cross-file-string-param.test.cnx`
- `bugs/issue-1491-duplicate-typedef/two-consumers.test.cnx`
- `bugs/issue-1498-function-pointer-typedef-alias/alias-call.test.cnx`
- `bugs/issue-1544-cross-file-callback/cross-file-callback.test.cnx`
- `bugs/issue-1552-cross-file-typedef-const/cross-file-typedef-const.test.cnx`
- `bugs/issue-1562-fn-type-variable-header/cross-file-fn-type-variable.test.cnx`
- `bugs/issue-1562-fn-type-variable-header/fn-type-variable.test.cnx`
- `bugs/issue-1566-struct-init-all-fields/struct-init-all-fields.test.cnx`
- `bugs/issue-1568-init-designated-position/init-designated-position.test.cnx`
- `bugs/issue-1601-callback-global-reference/function-type-callback.test.cnx`
- `bugs/issue-1601-callback-global-reference/global-callback.test.cnx`
- `bugs/issue-1601-callback-global-reference/included-callback.test.cnx`
- `bugs/issue-1601-callback-global-reference/local-hides-function.test.cnx`
- `bugs/issue-1601-callback-global-reference/scope-sibling-callback.test.cnx`
- `bugs/issue-1609-wired-parameter-position/wired-position-error.test.cnx`
- `bugs/issue-2065-function-pointer-field/field-call.test.cnx`
- `bugs/issue-2065-function-pointer-field/value-rejected.test.cnx`
- `bugs/issue-2157-array-parameter-list/chained-call.test.cnx`
- `bugs/issue-2543-function-pointer-variable/variable-call.test.cnx`
- `bugs/issue-2543-function-pointer-variable/variable-rejected.test.cnx`
- `bugs/issue-2544-function-into-c-typedef-variable/assigned.test.cnx`
- `bugs/issue-2781-c-function-into-c-typedef/c-function.test.cnx`
- `bugs/issue-2781-c-function-into-c-typedef/cpp-overloads.test.cnx`
- `bugs/issue-2886-callback-parameter-spellings/function-type-pointer.test.cnx`
- `bugs/issue-2886-callback-parameter-spellings/function-type.test.cnx`
- `bugs/issue-2886-callback-parameter-spellings/held-pointer-typedef.test.cnx`
- `bugs/issue-2886-callback-parameter-spellings/pointer-typedef.test.cnx`
- `bugs/issue-2886-callback-parameter-spellings/raw-pointer.test.cnx`
- `bugs/issue-2886-callback-parameter-spellings/typedef-callback.test.cnx`
- `bugs/issue-header-callee-array-parameter/called.test.cnx`
- `bugs/issue-header-callee-array-parameter/cpp-header-member.test.cnx`
- `bugs/issue-header-callee-array-parameter/passed.test.cnx`
- `bugs/issue-header-member-array-of-functions/called-imported.test.cnx`
- `bugs/issue-header-member-array-of-functions/called.test.cnx`

## ADR-029 E0359

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | warn      | warn   | warn       | warn        | warn       |
| top-level function | warn      | warn   | warn       | warn        | warn       |
| scope member       | warn      | warn   | warn       | warn        | warn       |
| scope method       | warn      | warn   | warn       | warn        | warn       |
| for header         | warn      | warn   | warn       | warn        | warn       |

## ADR-029 E0422

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-029 E0879

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | ok          | ok         |
| top-level function | ok        | ok     | ok         | ok          | ok         |
| scope member       | ok        | ok     | ok         | ok          | ok         |
| scope method       | ok        | ok     | ok         | ok          | ok         |
| for header         | ok        | ok     | ok         | ok          | ok         |

## ADR-029 E0880

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | ok          | ok         |
| top-level function | ok        | ok     | ok         | ok          | ok         |
| scope member       | ok        | ok     | ok         | ok          | ok         |
| scope method       | ok        | ok     | ok         | ok          | ok         |
| for header         | ok        | ok     | ok         | ok          | ok         |

## ADR-029 E0927

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | -          | -           | -          |
| for header         | ok        | ok     | -          | -           | -          |

## ADR-029 E0978

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | ok          | ok         |
| top-level function | ok        | ok     | ok         | ok          | ok         |
| scope member       | ok        | ok     | ok         | ok          | ok         |
| scope method       | ok        | ok     | ok         | ok          | ok         |
| for header         | ok        | ok     | ok         | ok          | ok         |

## ADR-029 compared-function

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | ok          | ok         |
| top-level function | ok        | ok     | ok         | ok          | ok         |
| scope member       | ok        | ok     | ok         | ok          | ok         |
| scope method       | ok        | ok     | ok         | ok          | ok         |
| for header         | ok        | ok     | ok         | ok          | ok         |

## ADR-029 forwarded-function

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | ok          | ok         |
| top-level function | ok        | ok     | ok         | ok          | ok         |
| scope member       | ok        | ok     | ok         | ok          | ok         |
| scope method       | ok        | ok     | ok         | ok          | ok         |
| for header         | ok        | ok     | ok         | ok          | ok         |

## ADR-029 picked-overload

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | ok          | ok         |
| top-level function | ok        | ok     | ok         | ok          | ok         |
| scope member       | ok        | ok     | ok         | ok          | ok         |
| scope method       | ok        | ok     | ok         | ok          | ok         |
| for header         | ok        | ok     | ok         | ok          | ok         |

## ADR-030

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | warn   | warn       | warn        | warn       |
| top-level function | -         | ok     | warn       | warn        | warn       |
| scope member       | -         | ok     | warn       | warn        | warn       |
| scope method       | -         | ok     | warn       | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `bugs/issue-1312-undefined-type-position/transitive-type-resolves.test.cnx`
- `bugs/issue-1353-undeclared-value-position/declared-value-resolves.test.cnx`
- `bugs/issue-1353-undeclared-value-position/macro-direct-include-control.test.cnx`
- `bugs/issue-1458-qualified-define-before-use/this-forward.test.cnx`
- `bugs/issue-1582-undeclared-write-target/shadowed-write-resolves.test.cnx`
- `bugs/issue-1643-self-referential-initializer/member-above-global-array.test.cnx`
- `bugs/issue-1643-self-referential-initializer/member-above-global-private.test.cnx`
- `bugs/issue-1643-self-referential-initializer/member-above-global.test.cnx`
- `bugs/issue-1643-self-referential-initializer/outer-bare-name.test.cnx`
- `bugs/issue-1643-self-referential-initializer/shadow-enclosing-local.test.cnx`
- `bugs/issue-1865-member-of-the-includer/included-member.test.cnx`
- `bugs/issue-1865-member-of-the-includer/includer-member.test.cnx`
- `bugs/issue-1866-scope-member-is-not-external/included-member-from-reopened-scope.test.cnx`
- `bugs/issue-1866-scope-member-is-not-external/later-member-bare-call.test.cnx`
- `bugs/issue-1953-block-shadow-rename-ends/block-shadow-constructor-reads-outer.test.cnx`
- `bugs/issue-2019-header-unclosed-name/declared-elsewhere.test.cnx`
- `bugs/issue-2275-names-of-an-un-included-file/included.test.cnx`
- `bugs/issue-2275-scope-parts-one-home/constructor-argument-below.test.cnx`
- `bugs/issue-2275-scope-parts-one-home/function-below-its-caller.test.cnx`
- `bugs/issue-2275-scope-parts-one-home/function-called-from-every-part.test.cnx`
- `bugs/issue-2275-scope-parts-one-home/private-type-in-later-public-signature.test.cnx`
- `bugs/issue-2275-scope-parts-one-home/register-keeps-its-place.test.cnx`
- `bugs/issue-2275-scope-parts-one-home/struct-holds-itself.test.cnx`
- `bugs/issue-2275-scope-parts-one-home/type-below-its-declaration.test.cnx`
- `bugs/issue-2275-scope-parts-one-home/variable-below-its-declaration-across-parts.test.cnx`
- `bugs/issue-2275-scope-parts-one-home/variable-below-its-declaration.test.cnx`

## ADR-030 E0422

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | warn        | warn       |
| top-level function | ok        | -      | -          | ok          | ok         |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | ok        | -      | -          | ok          | ok         |
| for header         | ok        | -      | -          | warn        | warn       |

## ADR-030 E0423

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | -      | -          | ok          | warn       |
| for header         | ok        | -      | -          | warn        | warn       |

## ADR-030 E0426

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | ok          | warn       |
| top-level function | ok        | -      | -          | ok          | warn       |
| scope member       | ok        | -      | -          | ok          | warn       |
| scope method       | ok        | -      | -          | ok          | warn       |
| for header         | ok        | -      | -          | warn        | warn       |

## ADR-030 E0427

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | ok          | warn       |
| top-level function | ok        | -      | -          | ok          | ok         |
| scope member       | ok        | -      | -          | ok          | warn       |
| scope method       | ok        | -      | -          | ok          | ok         |
| for header         | ok        | -      | -          | warn        | warn       |

## ADR-030 E0433

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-030 E0435

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-030 E0436

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-030 E0982

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-034

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | warn       | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | warn       | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `adr-034/enum-typed-fields/enum-field-arithmetic.test.cnx`
- `adr-034/enum-typed-fields/enum-field-atomic-compound-exclusive.test.cnx`
- `adr-034/enum-typed-fields/enum-field-atomic-compound-masked.test.cnx`
- `adr-034/enum-typed-fields/enum-field-compound-clamp.test.cnx`
- `adr-034/enum-typed-fields/enum-field-const-path.test.cnx`
- `adr-034/enum-typed-fields/enum-field-foreign-copy.test.cnx`
- `adr-034/enum-typed-fields/enum-field-known-fields.test.cnx`
- `adr-034/enum-typed-fields/enum-field-negated-hex-literal.test.cnx`
- `adr-034/enum-typed-fields/enum-field-not-enum-error.test.cnx`
- `adr-034/enum-typed-fields/enum-field-register-copy.test.cnx`
- `adr-034/enum-typed-fields/enum-field-saturate.test.cnx`
- `adr-034/enum-typed-fields/enum-field-static-field-unknown-error.test.cnx`
- `adr-034/enum-typed-fields/enum-field-static-folded.test.cnx`
- `adr-034/enum-typed-fields/enum-field-too-wide-error.test.cnx`
- `adr-034/enum-typed-fields/enum-field-whole-clamp.test.cnx`
- `adr-034/enum-typed-fields/enum-field-whole-width.test.cnx`
- `adr-034/enum-typed-fields/enum-field-wide-carry.test.cnx`
- `adr-034/width-by-including-file-cpp/width-by-including-file-cpp.test.cnx`
- `adr-034/width-by-including-file/width-by-including-file.test.cnx`
- `bitmap/bitmap-atomic-compound-operand.test.cnx`
- `bitmap/bitmap-chain-operand-fit.test.cnx`
- `bitmap/bitmap-complement-masked.test.cnx`
- `bitmap/bitmap-compound-operand-masked.test.cnx`
- `bitmap/bitmap-compound-operand-precedence.test.cnx`
- `bitmap/bitmap-error-bits.test.cnx`
- `bitmap/bitmap-macro-operand-clamp.test.cnx`
- `bitmap/bitmap-macro-operand-unknown-width.test.cnx`
- `bitmap/bitmap-macro-operand-width-avr-error.test.cnx`
- `bitmap/bitmap-macro-operand-width-avr.test.cnx`
- `bitmap/bitmap-macro-operand-width.test.cnx`
- `bitmap/bitmap-operand-destination.test.cnx`
- `bitmap/bitmap-operation-computed-type.test.cnx`
- `bitmap/bitmap-operation-constant-operands.test.cnx`
- `bitmap/bitmap-operation-float-operand.test.cnx`
- `bitmap/bitmap-saturate.test.cnx`
- `bitmap/bitmap-static-computed-type.test.cnx`
- `bitmap/bitmap-static-conditional-arm.test.cnx`
- `bitmap/bitmap-static-macro-arm.test.cnx`
- `bitmap/bitmap-static-operation-unknown-error.test.cnx`
- `bitmap/bitmap-static-operation-width.test.cnx`
- `bitmap/bitmap-whole-width.test.cnx`
- `bitmap/bitmap16-operation-unsigned.test.cnx`
- `bugs/issue-1498-category-conversion/literal-category-rejected.test.cnx`
- `bugs/issue-1514-cross-file-bitmap-register/cross-file-bitmap-register.test.cnx`
- `bugs/issue-1531-declaration-rejections/cross-file-bitmap.test.cnx`
- `bugs/issue-2251-bitmap-field-bit-index/field-bit-index-register.test.cnx`
- `bugs/issue-2584-duplicate-bitmap-field/cross-file-duplicate-field.test.cnx`
- `bugs/issue-2584-duplicate-bitmap-field/duplicate-field-width.test.cnx`
- `bugs/issue-2584-duplicate-bitmap-field/duplicate-field.test.cnx`
- `bugs/issue-2618-field-read-arithmetic/field-read-narrowing-error.test.cnx`
- `bugs/issue-2618-field-read-arithmetic/register-field-arithmetic.test.cnx`
- `bugs/issue-2714-field-arithmetic-sign/field-arithmetic-sign-error.test.cnx`

## ADR-034 E0428

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | -           | -          |
| top-level function | ok        | ok     | ok         | -           | -          |
| scope member       | ok        | ok     | ok         | -           | -          |
| scope method       | ok        | ok     | ok         | -           | -          |
| for header         | ok        | ok     | ok         | -           | -          |

## ADR-034 E0800

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-034 E0802

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-034 E0857

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-034 E0867

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-034 E0868

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-034 E0869

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-034 E0872

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-034 E0873

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-034 E0881

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-034 E0882

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-034 E0883

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-034 E0891

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-034 E0893

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-034 E0909

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | warn       | warn        | warn       |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | warn      | warn   | warn       | warn        | warn       |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-034 E0910

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-034 E0921

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-034 E0925

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-034 E0944

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | warn      | warn   | warn       | warn        | warn       |
| top-level function | ok        | ok     | warn       | warn        | warn       |
| scope member       | warn      | warn   | warn       | warn        | warn       |
| scope method       | warn      | warn   | warn       | warn        | warn       |
| for header         | warn      | warn   | warn       | warn        | warn       |

## ADR-034 E0945

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-034 E0946

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | warn      | warn   | warn       | warn        | warn       |
| top-level function | ok        | ok     | warn       | warn        | warn       |
| scope member       | warn      | warn   | warn       | warn        | warn       |
| scope method       | warn      | warn   | warn       | warn        | warn       |
| for header         | warn      | warn   | warn       | warn        | warn       |

## ADR-034 E0950

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-034 E0951

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-034 E0953

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-034 E0957

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | warn      | warn   | warn       | warn        | warn       |
| top-level function | warn      | warn   | warn       | warn        | warn       |
| scope member       | warn      | warn   | warn       | warn        | warn       |
| scope method       | warn      | warn   | warn       | warn        | warn       |
| for header         | warn      | warn   | warn       | warn        | warn       |

## ADR-034 E0958

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | warn      | warn   | warn       | warn        | warn       |
| top-level function | warn      | warn   | warn       | warn        | warn       |
| scope member       | warn      | warn   | warn       | warn        | warn       |
| scope method       | warn      | warn   | warn       | warn        | warn       |
| for header         | warn      | warn   | warn       | warn        | warn       |

## ADR-034 E0959

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-034 argument-written-whole

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | warn   | warn       | warn        | warn       |

## ADR-034 enum-field-constant

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | warn      | warn   | warn       | warn        | warn       |

## ADR-034 field-bounds-constant

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | warn      | warn   | warn       | warn        | warn       |
| top-level function | warn      | warn   | warn       | warn        | warn       |
| scope member       | warn      | warn   | warn       | warn        | warn       |
| scope method       | warn      | warn   | warn       | warn        | warn       |
| for header         | warn      | warn   | warn       | warn        | warn       |

## ADR-034 whole-bitmap-operator

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | warn      | warn   | warn       | warn        | warn       |
| top-level function | warn      | warn   | warn       | warn        | warn       |
| scope member       | warn      | warn   | warn       | warn        | warn       |
| scope method       | warn      | warn   | warn       | warn        | warn       |
| for header         | warn      | warn   | warn       | warn        | warn       |

## ADR-035

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `adr-034/header-array-field-fill.test.cnx`
- `adr-034/header-array-field-short-error.test.cnx`
- `adr-034/header-char-array-string-error.test.cnx`
- `adr-034/header-char-array-string.test.cnx`
- `adr-035/array-count-included-error.test.cnx`
- `adr-035/array-count-transitive-error.test.cnx`
- `adr-035/array-typedef-value-error.test.cnx`
- `adr-035/array-typedef-values.test.cnx`
- `adr-035/inferred-size-render.test.cnx`
- `bugs/issue-1209-string-array-return/array-copy.test.cnx`
- `bugs/issue-1209-string-array-return/array-return.test.cnx`
- `bugs/issue-1209-string-array-return/callback-return.test.cnx`
- `bugs/issue-1209-string-array-return/cross-file.test.cnx`
- `bugs/issue-1209-string-array-return/grid-return.test.cnx`
- `bugs/issue-1209-string-array-return/lazy-buffer-call.test.cnx`
- `bugs/issue-1209-string-array-return/macro-size-copy-error.test.cnx`
- `bugs/issue-1209-string-array-return/macro-size-return.test.cnx`
- `bugs/issue-1209-string-array-return/return-alias.test.cnx`
- `bugs/issue-1209-string-array-return/return-transitive-error.test.cnx`
- `bugs/issue-1209-string-array-return/whole-value-ternary.test.cnx`
- `bugs/issue-2110-nested-fill-all/nested-fill.test.cnx`
- `bugs/issue-2196-macro-fill-all/fill-declaration-error.test.cnx`
- `bugs/issue-2196-macro-fill-all/fill-error.test.cnx`
- `bugs/issue-2491-array-typedef-copy/reproduction.test.cnx`
- `bugs/issue-2491-array-typedef-copy/typedef-copy-transitive.test.cnx`
- `bugs/issue-2491-array-typedef-copy/typedef-copy.test.cnx`
- `bugs/issue-2602-bitmap-zero-fill/bitmap-fill-error.test.cnx`
- `bugs/issue-2602-bitmap-zero-fill/bitmap-zero-fill.test.cnx`
- `bugs/issue-array-typedef-return/callback-return.test.cnx`
- `bugs/issue-array-typedef-return/scope-return.test.cnx`
- `bugs/issue-array-typedef-return/typedef-return.test.cnx`
- `bugs/issue-element-copy-index/assignment-copy.test.cnx`
- `bugs/issue-element-copy-index/declaration-copy.test.cnx`
- `bugs/issue-element-copy-index/declaration-string-copy.test.cnx`
- `bugs/issue-element-copy-index/return-copy.test.cnx`
- `bugs/issue-element-copy-index/ternary-arm-copy.test.cnx`
- `bugs/issue-header-callee-array-parameter/held-value-error.test.cnx`
- `bugs/issue-header-callee-array-parameter/no-pointer-error.test.cnx`
- `bugs/issue-header-callee-array-parameter/number-error.test.cnx`
- `bugs/issue-header-callee-array-parameter/pointer-passed.test.cnx`

## ADR-035 E0862

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-035 E0864

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-035 E0866

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-035 E0876

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | warn        | warn       |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-035 E0892

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | ok          | warn       |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-036

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `bugs/issue-1768-variable-dimension/header-variable.test.cnx`

## ADR-036 E0854

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-036 E0874

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | warn        | warn       |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-036 E0875

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-036 E0909

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-036 E0910

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-036 E0913

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | warn      | warn   | warn       | warn        | warn       |
| top-level function | warn      | warn   | warn       | warn        | warn       |
| scope member       | warn      | warn   | warn       | warn        | warn       |
| scope method       | warn      | warn   | warn       | warn        | warn       |
| for header         | warn      | warn   | warn       | warn        | warn       |

## ADR-036 E0917

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-037

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `adr-037/conditional-compilation.test.cnx`
- `adr-037/define-comment-error.test.cnx`
- `adr-037/define-every-rejected-form-error.test.cnx`
- `adr-037/flag-define-comment.test.cnx`
- `adr-037/flag-define-valid.test.cnx`
- `adr-037/function-macro-error.test.cnx`
- `adr-037/nested-ifdef.test.cnx`
- `adr-037/value-define-error.test.cnx`

## ADR-037 E0501

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-037 E0502

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-040 E0979

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | warn   | warn       | warn        | warn       |
| top-level function | -         | ok     | warn       | warn        | warn       |
| scope member       | -         | warn   | warn       | warn        | warn       |
| scope method       | -         | warn   | warn       | warn        | warn       |
| for header         | -         | warn   | warn       | warn        | warn       |

## ADR-040 E0980

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | ok     | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-043

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `adr-037/define-nested-comment-error.test.cnx`

## ADR-043 E0983

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | ok          | ok         |
| top-level function | ok        | -      | -          | ok          | ok         |
| scope member       | ok        | -      | -          | ok          | ok         |
| scope method       | ok        | -      | -          | ok          | ok         |
| for header         | ok        | -      | -          | ok          | ok         |

## ADR-044

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | warn       | warn        | warn       |
| top-level function | ok        | ok     | ok         | ok          | ok         |
| scope member       | ok        | ok     | warn       | warn        | warn       |
| scope method       | ok        | warn   | warn       | ok          | warn       |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `adr-044/bounded-define-before-use-storage.test.cnx`
- `adr-044/bounded-static-macro.test.cnx`
- `adr-044/bounded-unreadable-size-error.test.cnx`
- `adr-044/negative-divisor-signed-execution.test.cnx`
- `bugs/issue-1669-enum-member-values/value-overflow.test.cnx`
- `bugs/issue-2409-header-arithmetic/header-arithmetic.test.cnx`

## ADR-044 E0381

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | -           | -          |
| top-level function | ok        | ok     | ok         | -           | -          |
| scope member       | ok        | ok     | ok         | -           | -          |
| scope method       | ok        | ok     | ok         | -           | -          |
| for header         | ok        | ok     | ok         | -           | -          |

## ADR-044 E0868

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | -           | -          |
| top-level function | ok        | ok     | ok         | -           | -          |
| scope member       | ok        | ok     | ok         | -           | -          |
| scope method       | ok        | ok     | ok         | -           | -          |
| for header         | ok        | ok     | ok         | -           | -          |

## ADR-044 E0909

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-044 E0910

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-044 E0912

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | warn        | warn       |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | ok        | -      | -          | warn        | warn       |

## ADR-044 E0954

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-044 E0955

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-044 E0956

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | warn      | warn   | warn       | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | warn      | warn   | warn       | warn        | warn       |
| for header         | warn      | warn   | warn       | warn        | warn       |

## ADR-044 bounded-constant

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | warn   | warn       | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | warn   | warn       | warn        | warn       |
| scope method       | ok        | warn   | warn       | warn        | warn       |
| for header         | warn      | warn   | warn       | warn        | warn       |

## ADR-044 bounded-define-before-use

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-044 bounded-literal-step

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | warn   | warn       | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-044 negative-divisor

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-045

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `bugs/issue-1209-string-array-return/callback-return.test.cnx`
- `bugs/issue-1209-string-array-return/cross-file.test.cnx`
- `bugs/issue-1209-string-array-return/lazy-buffer-call.test.cnx`
- `bugs/issue-1373-string-comparison-chain/c-string-control.test.cnx`
- `bugs/issue-1373-string-comparison-chain/chain-control.test.cnx`
- `bugs/issue-1498-function-value-into-number/string-character.test.cnx`
- `bugs/issue-1956-string-literal-ordering/c-string-ordering.test.cnx`
- `bugs/issue-1956-string-literal-ordering/literal-equality-control.test.cnx`
- `bugs/issue-1956-string-literal-ordering/literal-ordering.test.cnx`
- `bugs/issue-2017-integer-string-comparison/string-literal-control.test.cnx`

## ADR-045 E0427

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-045 E0807

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-045 E0862

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | warn        | warn       |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-045 E0863

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | warn        | warn       |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-045 E0864

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | -      | -          | warn        | warn       |

## ADR-045 E0865

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-045 E0866

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-045 E0887

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-045 E0892

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-045 E0896

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-045 E0914

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-045 E0922

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | warn      | warn   | warn       | warn        | warn       |
| top-level function | warn      | warn   | warn       | warn        | warn       |
| scope member       | warn      | warn   | warn       | warn        | warn       |
| scope method       | warn      | warn   | warn       | warn        | warn       |
| for header         | warn      | warn   | warn       | warn        | warn       |

## ADR-045 E0923

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | warn      | warn   | warn       | warn        | warn       |
| top-level function | warn      | warn   | warn       | warn        | warn       |
| scope member       | warn      | warn   | warn       | warn        | warn       |
| scope method       | warn      | warn   | warn       | warn        | warn       |
| for header         | warn      | warn   | warn       | warn        | warn       |

## ADR-045 E0928

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | warn      | warn   | warn       | warn        | warn       |
| top-level function | warn      | warn   | warn       | warn        | warn       |
| scope member       | warn      | warn   | warn       | warn        | warn       |
| scope method       | warn      | warn   | warn       | warn        | warn       |
| for header         | warn      | warn   | warn       | warn        | warn       |

## ADR-045 E0929

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | warn   | warn       | warn        | warn       |
| top-level function | ok        | warn   | warn       | warn        | warn       |
| scope member       | ok        | warn   | warn       | warn        | warn       |
| scope method       | ok        | warn   | warn       | warn        | warn       |
| for header         | ok        | warn   | warn       | warn        | warn       |

## ADR-045 E0945

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-045 E0947

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | warn        | warn       |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | -         | -      | -          | warn        | warn       |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | ok        | -      | -          | warn        | warn       |

## ADR-045 E0948

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | warn        | warn       |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | ok        | -      | -          | warn        | warn       |

## ADR-045 E0978

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-045 string-copy

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | ok          | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-046

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `bugs/issue-cpp-pointer-noexcept/called.test.cnx`
- `bugs/issue-cpp-pointer-noexcept/unchecked-error.test.cnx`
- `null-check/c-prefix-without-value.test.cnx`
- `null-check/e0906-without-value-error.test.cnx`
- `null-check/e0908-digit-after-prefix-error.test.cnx`

## ADR-046 E0381

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-046 E0908

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-046 E0969

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | ok     | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | ok     | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-046 E0979

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | ok     | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-046 E0980

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | ok     | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-049

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | ok          | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-049 E0510

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-049 E0511

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-049 E0512

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-049 E0513

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-049 E0514

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-049 E0515

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-049 E0862

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-049 E0898

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-049 E0899

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | ok        | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-050 E0853

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-050 E0916

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | warn      | -      | -          | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | warn      | -      | -          | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-051

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `bugs/issue-1175-constant-dimensions/enum-zero-divisor.test.cnx`
- `bugs/issue-1268-qualified-zero-const/length-property-divisor-imported.test.cnx`
- `bugs/issue-1268-qualified-zero-const/typed-cast-divisor.test.cnx`

## ADR-051 E0426

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-051 E0800

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-051 E0802

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-051 E0884

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | warn        | warn       |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | ok        | -      | -          | warn        | warn       |

## ADR-051 E0885

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-051 E0915

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-057

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `adr-057/local-shadows-scope.test.cnx`
- `adr-057/scope-variable-does-not-capture-type.test.cnx`
- `adr-057/shadowing-all-levels.test.cnx`
- `bugs/issue-1472-global-qualifier-register-capture/global-vs-scoped-bitmap.test.cnx`
- `bugs/issue-1650-strlen-cache-scope-member/strlen-cache-array-element.test.cnx`
- `bugs/issue-1724-sibling-scope-type-not-included/motor-uses-ext-alone.test.cnx`
- `bugs/issue-1740-reopened-scope-this-call/this-call-across-files.test.cnx`
- `bugs/issue-2004-initialization-binds-through-1-4/for-variable-read.test.cnx`

## ADR-057 E0381

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-057 E0422

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-057 E0425

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-057 E0426

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | ok          | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-057 E0428

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | ok          | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-057 E0708

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-057 E0927

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-057 binds-global

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | warn   | warn       | warn        | warn       |
| top-level function | ok        | ok     | ok         | ok          | ok         |
| scope member       | ok        | warn   | warn       | ok          | warn       |
| scope method       | ok        | warn   | ok         | ok          | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-057 binds-local

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | -      | warn       | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-057 binds-scope

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | ok          | ok         |
| for header         | -         | -      | -          | -           | -          |

## ADR-058

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `adr-058/kinds-contexts.test.cnx`
- `adr-058/kinds-header-early-macro.test.cnx`
- `adr-058/kinds-header-late-macro.test.cnx`
- `adr-058/kinds-header.test.cnx`
- `adr-058/kinds-memory-dimension-error.test.cnx`
- `adr-058/kinds-memory-dimension.test.cnx`
- `adr-058/kinds-memory-row.test.cnx`
- `adr-058/kinds-type-row.test.cnx`
- `adr-058/kinds-value-row.test.cnx`
- `adr-058/length-property-enum-and-bitmap.test.cnx`
- `adr-058/length-property-struct.test.cnx`
- `adr-058/slice-length-byte-length.test.cnx`
- `bugs/issue-1268-qualified-zero-const/length-property-divisor-imported.test.cnx`
- `bugs/issue-1806-memory-length-u32/memory-length-char-count-constant.test.cnx`
- `bugs/issue-1975-type-length-across-includes/type-length-across-includes.test.cnx`

## ADR-058 E0800

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-058 E0867

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-058 E0886

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-058 E0897

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-058 E0909

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-058 E0927

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-058 E0977

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-063 E0976

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-064

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `bugs/issue-2254-volatile-not-inlined/volatile-read-not-inlined.test.cnx`

## ADR-064 E0909

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-068

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `adr-068/for-header-string-copy.test.cnx`
- `adr-068/forever-basic.test.cnx`

## ADR-068 E0705

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-068 E0707

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-068 E0715

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-070

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `bugs/issue-name-shared-with-function/dropped.test.cnx`

## ADR-070 E0708

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-071

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `adr-071/c-callback-mut-match.test.cnx`
- `adr-071/callback-initializer-wiring.test.cnx`
- `adr-071/const-keyword-imported-error.test.cnx`
- `adr-071/cpp-callback-references.test.cnx`
- `adr-071/cpp-callee-split-headers.test.cnx`
- `adr-071/cpp-constructed-member.test.cnx`
- `adr-071/cpp-method-receiver.test.cnx`
- `adr-071/cpp-opaque-handle-global.test.cnx`
- `adr-071/isr-callback-typedef.test.cnx`
- `adr-071/mut-scalar-parameters.test.cnx`
- `adr-071/mut-signature-follows-declaration.test.cnx`
- `adr-071/opaque-handle-copy.test.cnx`
- `adr-071/read-only-by-default.test.cnx`
- `bugs/issue-2117-address-of/scanf-out-parameter.test.cnx`
- `bugs/issue-2238-qualified-mut-argument/header-volatile-error.test.cnx`
- `bugs/issue-2473-chained-callback-mut-argument/cpp-defaulted-writer-runs.test.cnx`
- `bugs/issue-2473-chained-callback-mut-argument/cpp-defaulted-writer.test.cnx`
- `bugs/issue-2474-header-name-own-include/helper-order.test.cnx`
- `bugs/issue-2474-header-name-own-include/own-include-error.test.cnx`
- `bugs/issue-2474-header-name-own-include/own-include.test.cnx`

## ADR-071 E0879

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | ok          | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-071 E0895

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-071 E0896

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-071 E0898

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | warn        | warn       |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-071 E0899

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | ok        | -      | -          | warn        | warn       |

## ADR-071 E0900

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | ok     | ok         | warn        | warn       |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | ok        | ok     | ok         | warn        | warn       |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | ok        | ok     | ok         | warn        | warn       |

## ADR-071 E0915

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | ok          | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-071 E0930

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | warn   | warn       | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | warn   | warn       | warn        | warn       |
| for header         | warn      | warn   | warn       | warn        | warn       |

## ADR-072

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

Linked fixtures with no derivable context:

- `adr-072/cross-file-register-instance.test.cnx`
- `adr-072/register-address-operator-grouping.test.cnx`
- `adr-072/register-isr-member.test.cnx`
- `adr-072/register-keyword-member.test.cnx`
- `adr-072/register-layout-generated-names.test.cnx`
- `adr-072/register-misaligned-error.test.cnx`
- `adr-072/register-offset-group.test.cnx`
- `adr-072/register-offset-not-constant-error.test.cnx`
- `adr-072/register-overlap-error.test.cnx`
- `adr-072/register-parameter-group-read.test.cnx`
- `adr-072/register-parameter-layout.test.cnx`
- `adr-072/register-parameter.test.cnx`
- `adr-072/register-scoped-layout.test.cnx`
- `adr-072/register-types-and-instances.test.cnx`
- `adr-072/register-unaligned-declaration.test.cnx`
- `adr-072/register-vendor-type-name.test.cnx`
- `adr-072/register-w0c-enum-field.test.cnx`
- `adr-072/register-w0c.test.cnx`
- `adr-072/reserved-member-names.test.cnx`

## ADR-072 E0427

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | -           | -          |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-072 E0869

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-072 E0872

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | ok     | ok         | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | ok     | ok         | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-072 E0897

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-072 E0915

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-072 E0931

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | warn        | warn       |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-072 E0932

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | warn      | -      | -          | warn        | warn       |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | warn      | -      | -          | warn        | warn       |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-072 E0934

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-072 E0935

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | warn        | warn       |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-072 E0936

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | warn        | warn       |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | ok        | -      | -          | -           | -          |

## ADR-072 E0937

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | ok        | -      | -          | warn        | warn       |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | ok        | -      | -          | warn        | warn       |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-072 E0938

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | warn      | -      | -          | warn        | warn       |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | warn      | -      | -          | warn        | warn       |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-072 E0939

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | warn      | -      | -          | warn        | warn       |
| top-level function | -         | -      | -          | -           | -          |
| scope member       | warn      | -      | -          | warn        | warn       |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-072 E0940

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | warn        | warn       |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | -      | -          | warn        | warn       |
| for header         | -         | -      | -          | -           | -          |

## ADR-072 E0941

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-072 E0942

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | -         | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## ADR-072 E0943

| Context            | same file | direct | transitive | from 1 away | thru chain |
| ------------------ | --------- | ------ | ---------- | ----------- | ---------- |
| global variable    | -         | -      | -          | -           | -          |
| top-level function | ok        | -      | -          | -           | -          |
| scope member       | -         | -      | -          | -           | -          |
| scope method       | ok        | -      | -          | -           | -          |
| for header         | -         | -      | -          | -           | -          |

## Positions

Which part of its statement each code's diagnostics land in, for a code whose
ADR declares a position table.

### ADR-024 E0810

| Position                  | Severity | Fixtures |
| ------------------------- | -------- | -------- |
| declaration initializer   | warn     | ok (26)  |
| assignment                | warn     | warn     |
| array element assignment  | warn     | warn     |
| struct field assignment   | warn     | warn     |
| compound assignment       | warn     | ok (3)   |
| return statement          | warn     | ok (5)   |
| call argument             | warn     | warn     |
| array element initializer | warn     | warn     |
| struct field initializer  | warn     | warn     |
| ternary branch            | warn     | ok (4)   |
| cast operand              | warn     | warn     |
| range write               | warn     | warn     |

### ADR-024 E0868

| Position                  | Severity | Fixtures |
| ------------------------- | -------- | -------- |
| declaration initializer   | error    | ok (15)  |
| assignment                | error    | ok (3)   |
| array element assignment  | error    | ok (3)   |
| struct field assignment   | error    | ok (3)   |
| compound assignment       | error    | ok (3)   |
| return statement          | error    | ok (3)   |
| call argument             | error    | ok (11)  |
| array element initializer | error    | ok (2)   |
| struct field initializer  | error    | ok (7)   |
| ternary branch            | error    | ok (4)   |
| cast operand              | warn     | warn     |
| range write               | warn     | warn     |

### ADR-024 E0869

| Position                  | Severity | Fixtures |
| ------------------------- | -------- | -------- |
| declaration initializer   | error    | ok (23)  |
| assignment                | error    | ok (3)   |
| array element assignment  | error    | ok (1)   |
| struct field assignment   | error    | ok (3)   |
| compound assignment       | error    | ok (4)   |
| return statement          | error    | ok (7)   |
| call argument             | error    | ok (8)   |
| array element initializer | error    | ok (5)   |
| struct field initializer  | error    | ok (6)   |
| ternary branch            | error    | ok (5)   |
| cast operand              | warn     | ok (5)   |
| range write               | warn     | warn     |

### ADR-024 E0959

| Position                  | Severity | Fixtures |
| ------------------------- | -------- | -------- |
| declaration initializer   | warn     | ok (4)   |
| assignment                | warn     | ok (1)   |
| array element assignment  | warn     | warn     |
| struct field assignment   | warn     | warn     |
| compound assignment       | warn     | ok (3)   |
| return statement          | warn     | ok (1)   |
| call argument             | warn     | ok (1)   |
| array element initializer | warn     | ok (1)   |
| struct field initializer  | warn     | ok (1)   |
| ternary branch            | warn     | warn     |
| cast operand              | warn     | ok (1)   |
| range write               | warn     | warn     |
