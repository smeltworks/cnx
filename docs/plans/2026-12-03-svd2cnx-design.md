# svd2cnx: import a vendor SVD as cnx register definitions

**Date:** 2026-12-03 (revised 2026-12-04 after review on #2589)
**Issues:** implements #2582 (ADR-072 Part 3). Blocked by #2583, #2584, #2586, #2588, #2591,
#2592. Epic #2585.
**Status:** Design
**Decision record:** ADR-072 Part 3, revised in the same pull request as this design.

## Intent

A Cortex-M part's peripherals are described by its CMSIS-SVD file: every peripheral,
register, field, access mode and named field value. ADR-072 gives cnx the register model:
Part 1 adds `register` templates, fixed-address instances and offset groups, and Part 2
adds `w1c`/`w1s` write semantics. There is no path from an SVD into that model. Writing
an STM32H725's register map by hand is 1,187 register entries and 2,580 named-value
lists of transcription.

svd2cnx is that path. The first real user is GDH firmware on the STM32H725, generating
from the stm32-rs patched STM32H725 SVD (pinned below). The design is for any vendor SVD;
the H725 file is the acceptance input.

Vendor SVDs are wrong in places, which is why stm32-rs exists. The cnx way applies to
them as it does to cnx itself: **fix it upstream**. svd2cnx reports what it finds and
hands the developer a fix to send to stm32-rs, so every user of the part, in Rust or
cnx, gets the correction.

## Goals

1. One command turns an SVD into `.cnx` files that transpile, with the vendor's register
   and field names unchanged (Ruling 2 on #2449).
2. Every named field value becomes a compiler-checked enum typing its field (#2583). A
   value the vendor reserves can be read but not written (#2591).
3. Every field's direction and write behaviour is enforced by its declaration:
   - a read-only field cannot be written
   - a field's write values are distinct from its read values
   - a write never re-issues a command or loses a flag (#2586, #2588)
4. A value range the SVD states (`writeConstraint`) is enforced by the compiler (#2592).
5. A report lists every SVD problem found and every decision the importer made that the
   SVD did not dictate, with a ready-to-send stm32-rs fix where one applies.
6. Output is committed and byte-identical on rerun. A diff of the generated files is a
   diff of the hardware description, and a name changes only when the part description
   does.

## Non-goals

- **Applying patches.** svd2cnx reads an SVD that is already patched. Patching is
  stm32-rs's job, done with its own tooling (`make patch` over `devices/*.yaml`).
- **A HAL.** No drivers, clock setup or init sequences, only register definitions.
- **Build-time generation.** The output is committed; a build never runs svd2cnx.
- **Non-register SVD content.** Interrupts, CPU block and `addressBlock` usage are not
  emitted.

## Anti-goals (failure even if it "works")

- Output that does not transpile. svd2cnx transpiles its own output before it reports
  success; a failure there is an svd2cnx bug, and the run exits non-zero.
- A silent guess. Anything the SVD does not settle, and anything the SVD says that the
  output cannot carry, is in the report.
- A second patch collection, or a TypeScript copy of svdtools. One fix lives in one place.
- A rename table, or vendor names reworded (PascalCase, prefix stripping).
- A workaround for a cnx language gap. The six gaps found while designing this are fixed
  in the language first (Constraints).
- Output that compiles but drives the hardware wrong. A read-modify-write that loses a
  flag, toggles a bit, or re-issues a command is worse than no output. So is a
  side effect the importer does not understand, which it treats as unrepresentable.
- A name that depends on SVD order or on which peripherals were selected.

## Constraints

- **Blocked by** six language cards, all under epic #2585:
  - #2583: enum-typed bitmap fields
  - #2584: duplicate bitmap field names merge silently
  - #2586: same-name offset-group members; one read view plus per-behaviour write views,
    with each field write composed from the group
  - #2588: `w0c` (write-0-to-clear)
  - #2591: `Reserved` fields and `Reserved<N>` enum values are unwritable
  - #2592: range-limited fields

  The importer does not ship until all six land. #2593 (toggle, read-side-effect and
  write-once registers) does not block: the importer drops and reports those registers.

- Identifiers follow ADR-063: no `__`, no trailing `_`. The H725 file has no register,
  field, cluster or value name that breaks this, matches a cnx or C/C++ keyword, or is
  spelled `Reserved…` (reproduced in review).
- A bitmap's widths must add to exactly its size (E0893); a 1-bit field is `bool`
  (assigning `1` is E0945, write `true`).
- Offset groups (`0x08 { ro A CR, wo B CR }`) are the only way two members share an
  address; any other overlap is E0938.
- **The cnx way: one decision, one owner.** Resolve makes every decision below once and
  stores it on the register model. Emit and Report read the stored decision; neither
  compares, merges or classifies anything again.
- `.cnx` formatting has one owner, the repository's cnx Prettier plugin (`.prettierrc`,
  enforced by `prettier:check` and the pre-commit hook).

## Approaches

| #   | Approach                                                                                                                                             | Trade-off                                                                                                                                                                                             | Outcome    |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 1   | **Second bin in `@smeltworks/cnx`.** Input is an already-patched SVD; output is `.cnx` plus the report; self-verifies with the in-process transpiler | Testing a fix locally needs an stm32-rs checkout. Shares cnx's naming and syntax code, so it changes with the language                                                                                | **Chosen** |
| 2   | As 1, plus it applies stm32-rs YAML patches itself                                                                                                   | One tool for the local loop, but svdtools' engine reimplemented in TypeScript and kept in step with the Rust original forever. A fix that works here and fails in stm32-rs is the failure this avoids | Rejected   |
| 3   | A separate repository/package                                                                                                                        | Nothing gained over 1, and a copy of cnx's naming and syntax rules that drifts                                                                                                                        | Rejected   |

Where a fix goes was decided separately: **upstream to stm32-rs**, not a cnx-owned patch
collection.

## Decided design

### Command

```
svd2cnx <file.svd> --out <dir> [--include A,B,…] [--exclude A,B,…] [--split] [--target <name>]
```

A second entry in `package.json` `bin`, alongside `cnx`. `--include`/`--exclude` take
peripheral names as the SVD spells them. `--target` names the cnx target when the SVD has
no `<cpu>` or its CPU maps to no cnx target, and overrides the mapping when given.

### Stages

ADR-072 Part 3 names four stages: read, resolve, emit, and "carry the part's own type
definitions through". The fourth is the mapping of the SVD's own types (named value lists
and field layouts) into enums and bitmaps, which Resolve decides and Emit writes.
svd2cnx adds Verify and Report:

1. **Read**: parse XML into an SVD model.
   - Apply CMSIS-SVD inheritance device → peripheral → cluster → register → field for
     `size`, `access`, `resetValue`, `modifiedWriteValues` and `readAction`.
   - Expand every `derivedFrom`: peripheral, cluster, register, field (a dotted path such
     as `ADC1.SQR1.SQ%s`) and `enumeratedValues`.
   - The XML reader expands no external entity and no DTD, and bounds internal entity
     expansion.
2. **Resolve**: turn the **whole** SVD model into a register model, regardless of
   `--include`/`--exclude`. Every decision below is made here and stored on the model,
   including every report finding.
3. **Emit**: select the peripherals `--include`/`--exclude` name, plus every type they
   use, and write `.cnx` from the register model only.
4. **Verify**: transpile the emitted files in-process for the target. A diagnostic here is
   an importer bug.
5. **Report**: write `svd2cnx-report.md` from the findings Resolve stored, for the
   selected peripherals.

Resolving the whole SVD before selecting is what keeps names independent of the
selection: `--include TIM2` and `--include TIM1,TIM2` give TIM2's types the same names.

### Mapping rules (Resolve)

**Peripherals and templates**

- A peripheral is a register template plus one instance per peripheral of that layout.
  `derivedFrom` peripherals are instances of their base's template.
- **Layout merge:** peripherals with identical registers, fields, value lists and access
  share one template even without `derivedFrom`. `resetValue` is ignored, because cnx
  emits no reset values. Example: GPIOA/B/C/J/K are written out in full in the H725 file
  and differ only in reset value, so they become one `Gpio` template with GPIOA..K as
  instances. Each merge not stated by `derivedFrom` is a report finding.
- **Clusters** (13 in the H725 file, e.g. `DMA1` `ST%s` ×8): a cluster is its own
  template, and each element is an instance at peripheral base + cluster offset +
  element × `dimIncrement`, emitted as one folded hex literal. Folding avoids #2578's false
  E0931 on literal arithmetic past `0x7FFFFFFF`, which an SVD with the core block at
  `0xE000xxxx` would hit. Instance names join the vendor's names with `_`, e.g.
  `DMA1_ST0`. The reason for a template: ADR-072 Part 1 rejects a register type as a
  member (E0936), and a template lets one function serve all eight streams. Clusters
  follow the layout-merge rule too: identical clusters share one template across
  peripherals, e.g. RAMECC1's and RAMECC3's `M%s`, and OTG `DIEP0` beside `DIEP%s` when
  they match.

**Names of generated types**

Vendor register, field and value names are copied unchanged (Ruling 2). The names below
are the types the importer creates. They are committed public API, so each is a function
of the part description alone: never of SVD order, never of the selection.

- **Casing:** a vendor name inside a type name is split on `_`, and each part keeps its
  first letter and lowercases the rest (`C1_RSR` → `C1Rsr`, `CCMR1_Input` →
  `Ccmr1Input`).
- **Template:** `headerStructName` if present. Otherwise the `groupName` when every
  peripheral of the group shares one layout (`GPIO` → `Gpio`). Otherwise each layout is
  named after the lowest of its peripherals' names in natural order (`TIM1` → `Tim1`;
  TIM2..5 sharing a layout → `Tim2`). The H725 file has no `headerStructName`.
- **Cluster template:** `<Template><Cluster>` with `%s` removed (`Dma` + `ST` → `DmaSt`).
  A cluster template shared across peripherals takes the lowest such name in natural
  order.
- **Bitmap:** `<Template><Register>` (`GpioModer`). A bitmap shared by several registers
  takes the lowest such name in natural order. A register's views are
  `<Template><Register>Read` plus `<Template><Register><Behaviour>`, with
  `Plain`/`Clear`/`Set`/`ClearOnZero`.
- **Enum:** `<Template><ListName>`, the list name being the SVD's own `<name>`
  (`Gpio` + `Mode` → `GpioMode`). Inside a cluster, the template is the cluster template
  (`DmaSt` + `DMDIS` → `DmaStDmdis`). A list with no `<name>` (1,051 in the H725 file, all
  `derivedFrom`) uses the name of the list it derives from. A list with no name and no
  base is `<Template><Register><Field>`. Identical lists share one enum, so all sixteen
  `MODERn` are typed `GpioMode`.
- **Clashes:** two different types that would get one name are both disambiguated by
  their SVD location, adding the register: for example TIM1's `CCMR1_Output.CC1S`
  `{0: Output}` and `CCMR1_Input.CC1S` `{1: TI1, 2: TI2, 3: TRC}` become
  `Tim1Ccmr1OutputCc1s` and `Tim1Ccmr1InputCc1s`. There are no ordinal suffixes.
  The H725 file has 10 such clashes: `CC1S` in seven TIM layouts, `BKP` in TIM1 and
  `CM` twice in DMA2D. Each is a report finding.

**Registers**

- `dim` on a register (32 in the H725 file) expands to one member per element, named by
  substituting `dimIndex`, or `0..dim-1` when absent, into `%s`.
- A register with no fields is a `u8`/`u16`/`u32` member by its `size`. Its write
  behaviour comes from its own inherited `modifiedWriteValues`, exactly as a field's would.
- `alternateRegister` (29 in the H725 file, e.g. CRC `DR`/`DR16`/`DR8`) becomes an
  offset group at that offset, each member keeping its own access.

**Access, write behaviour and views**

Each field has a **direction** and a **write behaviour**, both taken after inheritance
(Read).

- **Direction** comes from `access`: `read-only`, `write-only` or `read-write`.
- **Write behaviour** comes from `modifiedWriteValues`:
  - none → plain
  - `oneToClear` → `w1c`
  - `oneToSet` → `w1s`
  - `zeroToClear` → `w0c`
- **Unrepresentable** (#2593): any other `modifiedWriteValues` (`oneToToggle`,
  `zeroToToggle`, `toggle`, `zeroToSet`, `clear`, `set`), any `readAction`, and `access`
  `writeOnce`/`read-writeOnce`. Each is a side effect cnx cannot declare, and a plain
  read-modify-write would trigger it. The register is dropped from the output and
  reported, so a program can't reach it until #2593 gives it a mode.
- **A field's access that contradicts its register's** follows the field, because the
  field is the more specific declaration. It is also an SVD defect. The H725 case is
  FDCAN1 `RWD`, a read-only register whose field `WDC` is read-write.

**One member** when every field agrees:

- every writable field has one behaviour
- no field is read-only beside a writable one
- no field keeps separate read and write value lists, after the drop rule below

The member's access is that behaviour (`rw` for plain, or `ro`/`wo` when every field is
read-only or write-only), or `w1c`/`w1s`/`w0c`.

**Views** otherwise (#2586). The register becomes an offset group under the vendor's one
name:

- One `ro` **read view**, whose bitmap holds every readable field, typed by its read
  value lists.
- One **write view per behaviour present**: `wo` for plain fields, plus `w1c`/`w1s`/`w0c`
  as needed. Each write view's bitmap holds only its own fields, typed by their write
  value lists. Every other bit is a `ReservedN` gap.
- The compiler composes each field write from the group (#2586 rule 3):
  - plain fields keep their state through one read of the read view
  - special bits get their no-effect value
- So `ADC1.CR.ADSTART <- true` cannot re-issue `ADSTP`, and clearing a TIM `SR` flag
  cannot lose one that set mid-write.
- A read-only field beside a write-special field splits too, so ADC1 `ISR` (`w1c`), I2C1
  `ISR` (`w1s`, 15 read-only fields including the 7-bit `ADDCODE`) and RNG `SR` (`w0c`)
  each get a read view. Goal 3 holds for every behaviour.

**Write lists that only restate the behaviour** are dropped, and each is a report
finding. Each such list names only the active value:

- `{1: …}` on a `w1c` or `w1s` field
- `{0: …}` on a `w0c` field

The field's access already says that value, and a 1-bit field writes it as `true`
(`w1c`/`w1s`) or `false` (`w0c`). Of 118 fields with both a read and a write list, 115
restate: 46 `w1c`, 20 `w1s`, 49 `w0c`. After the drop, 3 registers split only because of
separate lists: HSEM `R%s`, HSEM `ICR` and LPTIM1 `CR`.

**No-effect values in a direct write:** a field written by a direct store gets no enum
value naming its behaviour's no-effect encoding. That covers a standalone `wo`/`w1c`/`w1s`/
`w0c` member, and a `w1c`/`w1s`/`w0c` write view. The no-effect encoding is 0 for
`wo`/`w1c`/`w1s` and all ones for `w0c`; Part 2 already makes writing it an error
(E0872). H725: DAC `SWTRGR.SWTRIG1` `{0: NoTrigger, 1: Trigger}` in a standalone
write-only register gets `Trigger` only. Each drop is a report finding. A `wo` view beside
a read view keeps the value, because #2586 makes that write a read-modify-write.

**Write constraints** (#2592): a `writeConstraint` `range` narrower than its field becomes
the field's declared range. 36 written fields in the H725 file carry one (ADC
`SQR1.SQ1`…: 5 bits, 0..19), more once field arrays expand. `useEnumeratedValues` is
already the enum. `writeAsRead` makes the field part of no write view, so it keeps its
state through the read. If the register has no read in its write composition, it is
unrepresentable and dropped.

**Measured in the H725 file** (by `2026-12-03-svd2cnx-measure.py`, below):

- 41 plain registers and 3 special ones have read-only fields beside writable fields
- 4 registers mix write behaviours:
  - ADC1/ADC3 `CR` and I2C1 `CR2`: plain + `oneToSet`
  - RTC `ISR`: plain + `zeroToClear`
- 49 `zeroToClear` fields sit in 11 registers (TIM `SR`, WWDG/RNG `SR`, RTC `ISR`)

**Fields and bitmaps**

- A register with fields gets a `bitmap8`/`16`/`32` of its `size`.
- Field arrays (`dim`, `%s`; 248 in the H725 file) expand to individual fields, names
  substituted as for registers.
- **Gaps** are `Reserved1`, `Reserved2`, … in bit order (owner's ruling). #2584 makes a
  duplicate name an error, and #2591 makes a `Reserved…` field unwritable.
- **Bitmap reuse:** registers with identical fields share one bitmap type (ADR-072 item 9),
  named as above.

**Named values → enums** (#2583)

- Each `enumeratedValues` list becomes an `enum`, and its field is typed by it:
  `GpioMode MODER0[2]`. Value names are copied unchanged (`Input`, `StartConversion`).
- **Fill, where the field is read.** This is the single statement of the fill rule;
  #2583's text defers to it.
  - On a readable field of at most 8 bits, every value from 0 to `2^width − 1` that the
    list does not name becomes `Reserved<N>`, N being the value. The `Reserved<N>`
    spelling is the owner's ruling; filling to the full width is this design's.
  - An imported readable enum then covers every pattern the hardware can return. So a
    read never clamps (#2583 rule 6 is for hand-written enums), and #2583 rule 5 holds.
  - #2591 makes each `Reserved<N>` unwritable, so the fill adds no writable encoding.
  - H725 readable lists needing a fill: 173 of 1–4 bits, 14 of 5–8 bits.
- **A sparse list on a readable field wider than 8 bits is an SVD defect.**
  - It does not describe the field's value space: SAI `SLOTR.SLOTEN` (16 bits)
    `{0: Inactive, 1: Active}` describes one bit of a per-slot mask. RNG `HTCR.HTCFG`
    (32 bits) names two of 2^32 configurations.
  - The field stays an integer in both directions. Typing either direction would forbid
    values the hardware honours.
  - The report carries an stm32-rs fix: drop the list, or restate it per bit.
- **Write-only fields** take the list unfilled; gaps are legal there (#2583 rule 5).
  IWDG `KR.KEY` gets `Unlock`/`Feed`/`Start` and nothing else.
- **`isDefault`** (7 lists: 4 in RCC, 2 in DAC, 1 in IWDG1; more RCC fields use them
  through `derivedFrom`): every value the list does not name means the default.
  - The lowest unnamed value takes the default's own name, and each other unnamed value
    is `<Default>_<N>`. For RCC `HPRE`, `Div1` is 0 and `Div1_1`…`Div1_7` follow, so a
    plain `Div1` exists to write.
  - These are not `Reserved<N>`, because they are not reserved: they mean the default.
- A list with a value that cannot fit the field, or two names for one value, is an SVD
  defect. The importer reports it and emits the field untyped. The H725 file has none.

### Output

- **Default:** one `.cnx` file. **`--split`:** one file per template, plus
  `peripherals.cnx`, which includes them. A type shared between templates goes in the file
  of the template with the lowest name, and the files that use it include that one.
- **Header:** each file opens with a comment naming:
  - the SVD by basename, its `<name>`/`<version>` and the sha256 of its bytes
  - the svd2cnx version
  - that the file is generated and must not be edited

  No path appears, so the output is the same in every checkout.

- **Format:** `.cnx` output goes through the repository's cnx Prettier plugin, and the
  report through Prettier's Markdown formatter, before it is written. There is one format
  decision, and a user's own Prettier run cannot churn committed register files.
- **Deterministic:** emitted in SVD order; rerunning on the same input gives
  byte-identical files. Names never depend on order (above).
- **Target:** emits `#pragma target` for `--target`, or for the SVD's `<cpu><name>`
  (`CM7` → `cortex-m7`). With neither, the run fails and says so.

### Report (`svd2cnx-report.md`)

Two sections, each entry with the SVD location (`peripheral/register/field`). Every
entry is a finding Resolve stored. Report formats them and derives none.

1. **SVD defects: fix upstream.**
   - overlapping fields outside an alternate group
   - a value list that doesn't fit its field, or two names for one value
   - a sparse value list on a field wider than 8 bits
   - a field past its register's size
   - a field whose `access` contradicts its register's

   Each entry carries the stm32-rs `devices/<part>.yaml` snippet that fixes it (svdtools
   patch format) where the fix is expressible, and links stm32-rs's contribution guide.

2. **Importer decisions: no action needed.** These record what the output means beyond
   the SVD's literal text:
   - layout merges not stated by `derivedFrom`
   - `Reserved<N>` and `isDefault` fills
   - read/write views made
   - dropped restating write lists and dropped no-effect values
   - name clashes disambiguated
   - `access` assumed `read-write` where nothing in the inheritance chain states it
   - registers dropped as unrepresentable (#2593), with the reason

Findings never fail the run. A register the importer cannot represent is dropped,
reported, and the run still succeeds.

### The developer's loop

1. Run `svd2cnx` on the published patched SVD and read the report.
2. Copy a defect's snippet into a local stm32-rs checkout's `devices/<part>.yaml`, then
   run `make patch` to get a new `.svd.patched`.
3. Rerun `svd2cnx` on it and confirm the entry is gone and the output is right.
4. Send the YAML change as a pull request to stm32-rs.

## Acceptance input

The H725 acceptance input, and every count in this document, is the stm32-rs patched SVD
served at `https://stm32-rs.github.io/stm32-rs/stm32h725.svd.patched`:

| Property        | Value                                                                                                                                                                |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Size            | 3,329,208 bytes                                                                                                                                                      |
| sha256          | `d0aa6e073acd3beef0caeadefc6334a7804cefaf7ddd051d9d77748a6fe33cc3`                                                                                                   |
| `Last-Modified` | 2026-11-23 07:40:34 GMT                                                                                                                                              |
| Source commit   | The latest stm32-rs `master` commit before that time is `76ddea0f5e2c0c069499586762544d52837ad230` (merge of #1292), its likely source. The sha256 is the authority. |

The file is rebuilt from stm32-rs `master`, so the URL alone moves. The acceptance test
reads a copy pinned by that sha256 and fails on a mismatch. A later move to a newer file
is a deliberate change: new hash, new counts.

Every count here comes from `docs/plans/2026-12-03-svd2cnx-measure.py` run on that file,
except where a count says it was reproduced in review. That script counts each element as
written: a `derivedFrom` peripheral, cluster or register is not counted again, but a
counted element's `derivedFrom` fields and lists are resolved first. Counting per
expanded instance gives larger numbers. Review counts on another basis, such as 123
fields with both lists or 54 `zeroToClear` fields, differ for that reason.

## Testing

- **Golden cases:** `tests/svd2cnx/<case>/` holds an input `.svd`, the expected output
  directory and the expected report. `.cspell.json` gets an `ignorePaths` entry for
  `tests/svd2cnx/**/*.svd` and the expected reports.
  - The first case is #2582's `repro.svd`, with its expected output regenerated for
    enum-typed fields (`GpioMode MODER0[2]`), not the issue's untyped `expected.cnx`.
  - A case built from ADR-072 Part 3's own example input pins the register-level
    `modifiedWriteValues` inheritance (`ISR` → `w1c`).
  - Each mapping rule above gets a minimal case, and each defect kind and each
    unrepresentable kind gets a case asserting its report entry. Each case fails when its
    rule is reverted (the cnx way's mutation check).
  - Each case sits beside a **negative control** that must stay unaffected. Examples: a
    `w1c` register with no read-only field next to ADC `ISR`, and a fully named list next
    to a filled one.
- **Contexts:**
  - A `--split` case transpiles and compiles across files.
  - A header-consumer translation unit includes each generated header first, so a
    header that needs `<stdint.h>` fails (#2464) instead of being masked by the `.c`.
- **XML hardening:** cases with an external entity, a DTD and nested entity expansion are
  rejected or left unexpanded.
- **Unit tests** (vitest, `__tests__/`) for Read inheritance and each Resolve decision.
- **H725 acceptance**, on the pinned input:
  - the include list covers at least GPIO, RCC, FDCAN, ADC, DMA, USART, TIM, CRC, RTC,
    IWDG, I2C, DAC and RNG
  - that covers offset groups, clusters, every view kind, `w0c`, filled, sparse,
    write-only and `isDefault` enums, and write constraints
  - the output transpiles, and the C compiles with `arm-none-eabi-gcc` and
    `arm-none-eabi-g++`
- **Write-composition spot checks**, pinned in the golden output:
  - `ADC1.CR.ADSTART <- true`: its `ADSTARTW` list `{1: StartConversion}` restates `w1s`
    and is dropped
  - `TIM2.SR.UIF <- false`: its `UIFW` list `{0: Clear}` restates `w0c` and is dropped
  - `DMA1_ST0.FCR.DMDIS <- DmaStDmdis.Disabled`: its read-write list
    `{0: Enabled, 1: Disabled}` types the field. A list inside a cluster takes the
    cluster template's name (`DmaSt`).

  The first two are also the mutation check for the drop rule: revert it and they stop
  compiling.

- **Determinism:**
  - Two runs give byte-identical output.
  - A run on a reordered copy of a golden SVD gives the same names.
  - `--include` of a subset gives the same names as the full run.

## Documentation changes

- **ADR-072 Part 3 is revised in this pull request**, so the design and the decision
  record are reviewed together: Contract, Stages, the mapping table, naming, clusters,
  alternate registers, the example, the output structure, and the report with the
  upstream loop.
- README / learn-cnx: a short "Importing an SVD" section, with the implementation.

## Left to the builder

- **XML parser:** a dependency or a small reader, meeting Read's entity rules and handling
  the 3.3 MB H725 file quickly.
- Internal module layout, the report's wording, and the exact svdtools snippet per defect
  kind.
- How the pinned copy reaches the acceptance test: vendored after its license is checked,
  or fetched from a cache and verified by sha256.
- **Build order:**
  - Read, Resolve, Report and the measurement-equivalent unit tests don't depend on the
    blockers and can be built first.
  - Enum emission waits on #2583 and #2591, view emission on #2586, `w0c` on #2588, and
    ranges on #2592.
  - Acceptance and release wait on all six.
