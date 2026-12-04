# svd2cnx: import a vendor SVD as cnx register definitions

**Date:** 2026-12-03
**Issues:** implements #2582 (ADR-072 Part 3). Blocked by #2583, #2584, #2586, #2588. Epic #2585.
**Status:** Design

## Intent

A Cortex-M part's peripherals are described by its CMSIS-SVD file: every peripheral,
register, field, access mode and named field value. ADR-072 Part 1 gave cnx the register
model (`register` templates, fixed-address instances, offset groups, `w1c`/`w1s`), but
there is no path from an SVD into it. Writing an STM32H725's register map by hand is
1,187 register entries and 2,580 named-value lists of transcription.

svd2cnx is that path. The first real user is GDH firmware on the STM32H725, generating
from the stm32-rs patched STM32H725 SVD.
The design is for any vendor SVD; the H725 file is the acceptance input.

Vendor SVDs are wrong in places, which is why stm32-rs exists. The cnx way applies to
them as it does to cnx itself: **fix it upstream**. svd2cnx reports what it finds and
hands the developer a fix to send to stm32-rs, so every user of the part, in Rust or
cnx, gets the correction.

## Goals

1. One command turns an SVD into `.cnx` files that transpile, with the vendor's
   register and field names unchanged (Ruling 2 on #2449).
2. Every named field value becomes a compiler-checked enum typing its field (#2583).
3. A register whose fields differ by direction is declared as a read view and a write
   view under its one vendor name (#2586), so a read-only field cannot be written and a
   field's write values are distinct from its read values.
4. A report lists every SVD problem found and every decision the importer made that the
   SVD did not dictate, with a ready-to-send stm32-rs fix where one applies.
5. Output is committed and byte-identical on rerun, so a diff of the generated files is
   a diff of the hardware description.

## Non-goals

- **Applying patches.** svd2cnx reads an SVD that is already patched. Patching is
  stm32-rs's job, done with its own tooling (`make patch` over `devices/*.yaml`).
- **A HAL.** No drivers, clock setup or init sequences, only register definitions.
- **Build-time generation.** The output is committed; a build never runs svd2cnx
  (ADR-072 Part 3 Contract).
- **Non-register SVD content.** Interrupts, CPU block and `addressBlock` usage are not
  emitted.

## Anti-goals (failure even if it "works")

- Output that does not transpile. svd2cnx transpiles its own output before it reports
  success; a failure there is an svd2cnx bug, and the run exits non-zero.
- A silent guess. Anything the SVD does not settle is in the report.
- A second patch collection, or a TypeScript copy of svdtools. One fix lives in one place.
- A rename table, or vendor names reworded (PascalCase, prefix stripping).
- A workaround for a cnx language gap. The four gaps found while designing this
  (#2583, #2584, #2586, #2588) are fixed in the language first.
- Output that compiles but drives the hardware wrong: a read-modify-write that loses a
  flag or re-issues a command is worse than no output.

## Constraints

- **Blocked by** four language cards, all under epic #2585:
  - #2583: enum-typed bitmap fields
  - #2584: duplicate bitmap field names merge silently
  - #2586: same-name offset-group members; one read view plus per-behaviour write views
  - #2588: `w0c` (write-0-to-clear)

  The importer does not ship until all four land.

- Identifiers follow ADR-063: no `__`, no trailing `_`. The H725 file has no register,
  field, cluster or value name that breaks this, or any cnx naming rule (measured).
- A bitmap's widths must add to exactly its size (E0893); a 1-bit field is `bool`
  (assigning `1` is E0945, write `true`).
- Offset groups (`0x08 { ro A CR, wo B CR }`) are the only way two members share an
  address; any other overlap is E0938.
- The cnx way (`.claude/skills/cnx-way/SKILL.md`): one decision, one owner. Each
  mapping rule below is decided once in the resolve stage and read by the emitter.

## Approaches

| #   | Approach                                                                                                                                             | Trade-off                                                                                                                                                                                             | Outcome    |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 1   | **Second bin in `@smeltworks/cnx`.** Input is an already-patched SVD; output is `.cnx` plus the report; self-verifies with the in-process transpiler | Testing a fix locally needs an stm32-rs checkout. Shares cnx's naming and syntax code, so it changes with the language                                                                                | **Chosen** |
| 2   | As 1, plus it applies stm32-rs YAML patches itself                                                                                                   | One tool for the local loop, but svdtools' engine reimplemented in TypeScript and kept in step with the Rust original forever. A fix that works here and fails in stm32-rs is the failure this avoids | Rejected   |
| 3   | A separate repository/package                                                                                                                        | Nothing gained over 1, and a copy of cnx's naming and syntax rules that drifts                                                                                                                        | Rejected   |

Where a fix goes was decided separately: **upstream to stm32-rs**, not a cnx-owned
patch collection.

## Decided design

### Command

```
svd2cnx <file.svd> --out <dir> [--include A,B,…] [--exclude A,B,…] [--split]
```

A second entry in `package.json` `bin`, alongside `cnx`. Arguments follow ADR-072 Part 3's
Contract table. `--include`/`--exclude` take peripheral names as the SVD spells them.

### Stages

ADR-072 names four. svd2cnx adds a fifth:

1. **Read**: parse XML into an SVD model. Apply CMSIS-SVD inheritance: device →
   peripheral → register defaults for `size`, `access` and `resetValue`, and expand
   every `derivedFrom` (peripheral, register, field, `enumeratedValues`).
2. **Resolve**: turn the SVD model into a register model. Every decision below is made
   here and stored on the model.
3. **Emit**: write `.cnx` text from the register model only. No SVD lookups.
4. **Verify**: transpile the emitted files in-process for the SVD's CPU target. A
   diagnostic here is an importer bug.
5. **Report**: write `svd2cnx-report.md` into `--out`.

### Mapping rules (Resolve)

**Peripherals and templates**

- A peripheral is a register template plus one instance per peripheral of that layout.
  `derivedFrom` peripherals are instances of their base's template.
- **Layout merge:** peripherals with identical registers, fields and value lists share
  one template even without `derivedFrom`. `resetValue` is ignored, because cnx emits no
  reset values. Example: GPIOA/B/C/J/K are written out in full in the H725 file and
  differ only in reset value, so they become one `Gpio` template with GPIOA..K as
  instances. Each merge not stated by `derivedFrom` is a report entry.
- **Template name:** `headerStructName` if present. Otherwise the `groupName` in
  PascalCase when every peripheral of that group shares one layout (`GPIO` → `Gpio`).
  Otherwise the first peripheral's name in PascalCase (`TIM1` → `Tim1`, `TIM2` →
  `Tim2`). These are generated type names, not vendor names. Ruling 2 covers register
  and field names, which stay unchanged. The H725 file has no `headerStructName`.
- **Clusters** (13 in the H725 file, e.g. `DMA1` `ST%s` ×8): a cluster is its own
  template, and each element is an instance at peripheral base + cluster offset +
  element × `dimIncrement`. Instance names join the vendor's names with `_`, e.g.
  `DMA1_ST0`. The reason: ADR-072 Part 1 rejects a register type as a member (E0936), and
  a template lets one function serve all eight streams. A cluster template is named
  `<Template><Cluster>` with `%s` removed (`Dma` + `ST` → `DmaSt`). Clusters follow the
  layout-merge rule too: identical clusters share one template across peripherals, e.g.
  RAMECC1's and RAMECC3's `M%s`, and OTG `DIEP0` beside `DIEP%s` when they match.
- **Type-name casing:** a vendor name inside a generated type name is split on `_`, and
  each part keeps its first letter and lowercases the rest (`C1_RSR` → `C1Rsr`,
  `CCMR1_Input` → `Ccmr1Input`). A generated name that collides with another is a
  report entry, and the later one gets a numeric suffix.

**Registers**

- `dim` on a register (32 in the H725 file) expands to one member per element, named by
  substituting `dimIndex`, or `0..dim-1` when absent, into `%s`.
- A register with no fields is a `u8`/`u16`/`u32` member by its `size`.
- `alternateRegister` (29 in the H725 file, e.g. CRC `DR`/`DR16`/`DR8`) becomes an
  offset group at that offset.

**Access and views**: decided per register from its fields, because the H725 file marks
`modifiedWriteValues` only on fields (98 `oneToClear` field marks, 0 on registers).

- Each field has a **direction** (readable, writable, or both, from its `access`,
  inheriting the register's, defaulting to `read-write`) and a **write behaviour**
  (`modifiedWriteValues`: none → plain, `oneToClear` → `w1c`, `oneToSet` → `w1s`,
  `zeroToClear` → `w0c`). Any other `modifiedWriteValues` is a report entry and the field
  is treated as plain.
- **One member** when every writable field shares one behaviour, no field is read-only
  in a writable register, and no field has separate read and write value lists:
  - all writable fields plain → `rw` (or `ro`/`wo` from the register's `access`)
  - all writable fields `oneToClear` → `w1c`; `oneToSet` → `w1s`; `zeroToClear` → `w0c`
  - read-only fields don't count, so ADC `ISR` (9 `oneToClear` flags plus a read-only
    `LDORDY`) is one `w1c` member
- **Views** otherwise (#2586). The register becomes an offset group under the vendor's one
  name:
  - one `ro` **read view**, whose bitmap holds every readable field (read value lists)
  - one **write view per behaviour present**: `wo` for plain fields, plus `w1c`/`w1s`/`w0c`
    as needed. Each write view's bitmap holds only its own fields (write value lists); every
    other bit is a `ReservedN` gap
  - the compiler composes each field write from the group (#2586 rule 3): plain fields
    keep their state through one read of the read view, and special bits get their
    no-effect value. So ADC `CR.ADSTART <- true` cannot re-issue `ADSTP`, and clearing a
    TIM `SR` flag cannot lose one that set mid-write
- **Measured in the H725 file**, counting registers as the file writes them
  (`derivedFrom` peripherals not counted again):
  - 42 registers have read-only fields in a read-write register
  - 19 more split only because of separate read and write value lists
  - 4 mix write behaviours (ADC1/ADC3 `CR` and I2C1 `CR2`: plain + `oneToSet`; RTC `ISR`:
    plain + `zeroToClear`)
  - 49 `zeroToClear` fields in 11 registers (TIM `SR`, WWDG/RNG `SR`, RTC `ISR`); 18
    registers once every timer instance is counted
- **Write lists that only restate the behaviour** are dropped and noted in the report.
  Examples: a `Clear` list on a `w1c` field, or a `Clear` (0) list on a `w0c` field.
  Of the 118 fields with both lists, 46 are this case.
- A **write-only field** (58 fields carry `access = write-only`, e.g. CRC `CR.RESET`, BDMA `IFCR`)
  is a writable field with no readable direction. It appears in its write view only.

**Fields and bitmaps**

- A register with fields gets a `bitmap8`/`16`/`32` of its `size`.
- Field arrays (`dim`, `%s`; 248 in the H725 file) expand to individual fields, names
  substituted as for registers.
- **Gaps** are `Reserved1`, `Reserved2`, … in bit order (owner's ruling; #2584 makes a
  duplicate an error).
- **Bitmap reuse:** registers with identical fields share one bitmap type (ADR-072
  item 9). Name: `<Template><Register>` (`GpioModer`). A shared bitmap takes the name of
  its first use. A register's views are `<Template><Register>Read` plus
  `<Template><Register><Behaviour>`, with `Plain`/`Clear`/`Set`/`ClearOnZero`.

**Named values → enums** (#2583)

- Each `enumeratedValues` list becomes an `enum`, and its field is typed by it:
  `GpioMode MODER0[2]`. Value names are copied unchanged (`Input`, `StartConversion`).
- **Enum type name:** `<Template><ListName>`, where the list name is the SVD's own
  `<name>`, cased as above (`Gpio` + `Mode` → `GpioMode`). A list with no `<name>` (1,051
  in the H725 file, all `derivedFrom`) uses the name of the list it derives from. A list
  with no name and no base is named `<Template><Register><Field>`. Identical lists reuse
  one enum. A field array's elements share one list, so all sixteen `MODERn` are typed
  `GpioMode`.
- **Fill, where the field is read** (#2583 rule 5): every value from 0 to `2^width − 1`
  the list does not name becomes `Reserved<N>`, N being the value (owner's ruling). An
  imported readable enum then covers every pattern the hardware can return, and a read
  never clamps. H725 readable lists needing a fill, by width: 1–4 bits: 166; 5–8 bits:
  14; 16 bits: 1 (SAI `SLOTEN`); 32 bits: 1 (RNG `HTCFG`).
- **Wide readable fields:** a fill is made only for fields of at most 8 bits (at most 256
  names). A wider readable field with a sparse list gets an integer read view and the
  enum on its write view, which needs no fill. It is a report entry. This is my call,
  not the owner's: past a byte, a filled enum is thousands of meaningless names, and an
  integer is the honest type for a read that can return any of 65,536 values.
- **Write-only fields** take the list unfilled; gaps are legal there (#2583 rule 5).
  IWDG `KR.KEY` gets `Unlock`/`Feed`/`Start` and nothing else.
- **`isDefault`** (7 lists, 5 in RCC): the unnamed values all mean the default, so they
  are filled with the default's name and the value, e.g. `Div1_3` for RCC `HPRE`, not
  `Reserved3`.
- A list with a value that cannot fit the field, or two names for one value, is an SVD
  defect. The importer reports it, emits the field untyped, and the run still succeeds.

### Output

- **Default:** one `.cnx` file. **`--split`:** one file per template plus
  `peripherals.cnx`, which includes them (ADR-072 Output Structure).
- **Header:** each file opens with a comment naming the SVD file, its `<name>`/`<version>`,
  and the svd2cnx version, and says it is generated and must not be edited.
- **Deterministic:** emitted in SVD order, with a fixed format. Rerunning on the same
  input gives byte-identical files.
- Emits `#pragma target` for the SVD's `<cpu><name>` (`CM7` → `cortex-m7`). If the CPU
  has no cnx target, the run fails and says so.

### Report (`svd2cnx-report.md`)

Two sections, each entry with the SVD location (`peripheral/register/field`):

1. **SVD defects: fix upstream.** Things the SVD gets wrong or leaves contradictory:
   overlapping fields outside an alternate group, a value list that doesn't fit its
   field, two names for one value, a field past its register's size, missing access. Each
   entry carries the stm32-rs `devices/<part>.yaml` snippet that fixes it (svdtools
   patch format) where the fix is expressible, and links stm32-rs's contribution guide.
2. **Importer decisions: no action needed.** Layout merges not stated by `derivedFrom`,
   `Reserved<N>` fills, read/write views made, dropped `w1c` write lists. These record
   what the output means beyond the SVD's literal text.

Findings never fail the run. A defect the importer cannot represent at all (fields that
overlap with no alternate to explain them) drops that register, reports it, and the run
still succeeds.

### The developer's loop

1. Run `svd2cnx` on the published patched SVD and read the report.
2. Copy a defect's snippet into a local stm32-rs checkout's `devices/<part>.yaml`, then
   run `make patch` to get a new `.svd.patched`.
3. Rerun `svd2cnx` on it and confirm the entry is gone and the output is right.
4. Send the YAML change as a pull request to stm32-rs.

## Testing

- **Golden cases:** `tests/svd2cnx/<case>/` holds an input `.svd`, the expected output
  directory, and the expected report. The first case is #2582's `repro.svd`, with its
  expected output regenerated for enum-typed fields (`GpioMode MODER0[2]`), not
  the issue's untyped `expected.cnx`. Each mapping rule above gets a minimal case, and
  each case fails when its rule is reverted (the cnx way's mutation check).
- **Unit tests** (vitest, `__tests__/`) for Read inheritance and each Resolve decision.
- **H725 acceptance:** with an include list covering at least GPIO, RCC, FDCAN, ADC,
  DMA, USART, TIM, CRC, RTC and IWDG (offset groups, clusters, every view kind, `w0c`,
  filled, sparse and `isDefault` enums), the output transpiles and the C compiles with
  `arm-none-eabi-gcc` and `arm-none-eabi-g++`.
- **Write-composition spot checks:** the generated C for ADC1 `CR.ADSTART <- true`, a TIM
  `SR` flag clear and DMA `FCR.DMDIS <- true` is pinned in the golden output.
- **Determinism:** two runs give byte-identical output.

## Documentation changes

- ADR-072 Part 3:
  - Mapping table: field-level `modifiedWriteValues`, views, enums with `Reserved<N>`,
    gaps as `Reserved1..`.
  - Naming text: remove `ENABLE → Enable` and prefix stripping, which contradict Ruling 2.
  - Add the report and the upstream-to-stm32-rs loop.
- README / learn-cnx: a short "Importing an SVD" section.

## Left to the builder

- **XML parser:** a dependency or a small reader. It must not expand external entities
  or DTDs, and must handle the 3.3 MB H725 file quickly.
- Internal module layout, the report's wording, and the exact svdtools snippet per
  defect kind.
- How the H725 SVD reaches the acceptance test: vendored with its license checked, or
  fetched.
- **Build order:** Read, Resolve and the report don't depend on the blockers and can be
  built first. Enum emission waits on #2583, view emission on #2586, and `w0c` on #2588.
  Acceptance and release wait on all four.
