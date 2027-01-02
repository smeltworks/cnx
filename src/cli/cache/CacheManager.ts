/**
 * CacheManager
 *
 * Manages persistent cache for parsed C/C++ header symbols, read through the
 * port and written by 3.1 Write (#1653).
 * Cache is stored in .cnx/ directory (similar to .git/).
 *
 * Cache structure:
 *   .cnx/
 *     config.json     - Cache metadata (version, timestamps)
 *     cache/
 *       symbols.json  - Cached symbols per file, one JSON object keyed by path
 */

import { join } from "node:path";
import CacheKeyGenerator from "./CacheKeyGenerator";
import JsonCodec from "../../cnx/utils/JsonCodec";
import CachedSymbolReader from "./CachedSymbolReader";
import IStructFieldInfo from "../../cnx/types/symbols/IStructFieldInfo";
import SymbolTable from "../../cnx/PARSE/3-Declare/SymbolTable";
import type IHeaderDeclarationRecord from "../../cnx/PARSE/1-Discover/types/IHeaderDeclarationRecord";
import ICacheConfig from "../types/ICacheConfig";
import ICachedFileEntry from "../types/ICachedFileEntry";
import IStructSymbolState from "../../cnx/types/symbols/IStructSymbolState";
import TJsonSafe from "../../cnx/utils/types/TJsonSafe";
import TJsonValue from "../../cnx/utils/types/TJsonValue";
import IFileSystem from "../../cnx/types/IFileSystem";
import packageJson from "../../../package.json" with { type: "json" };
import Write from "../../cnx/WRITE/1-Write/Write";

/** Current cache format version - increment when serialization format changes */
// Bump when the ENTRY shape changes in a way no fingerprint can see -- the
// TCSymbol/TCppSymbol unions are types, so their keys cannot be enumerated at
// runtime. A struct-state key added, removed or renamed no longer needs a
// bump: STRUCT_STATE_SHAPE below is derived from the keys and invalidates on
// its own. A key whose value changes shape still does, since the keys stay
// the same (32).
// 12: a C declarator's pointer DEPTH is recorded now -- `Dev** out` was
// stored as `Dev*` -- so an entry written before means a different type
// under an unchanged shape, which no fingerprint above can see.
// 13: Issue #1668 -- a C struct/enum specifier is spelled `enum tag` / `foo`,
// not with the keyword run into the tag. Same entry shape, different values.
// Both changes took 12 on their own branches, so an entry either one wrote
// under 12 lacks the other change: the merge takes 13.
// 14: #1760 review -- a C variable's and a typedef's spelling keeps
// `volatile`, so an entry written before reads as non-volatile under an
// unchanged shape: a saturating cast of it would read it three times.
// 15: #1760 review -- a C struct field records its declarator's type
// (`uint8_t*`, `float (*)(void)`), where it recorded its specifiers alone.
// 16: #1653 -- the entries are plain JSON in `symbols.json`, read through the
// port; flat-cache wrote `flatted` to `symbols`, which invalidation removes.
// 17: #1975 review -- a C struct field records whether its struct is a union
// or packs bit-fields, and a bit-field (`uint32_t a : 3`) is recorded where it
// was dropped, so an entry written before sums a union's fields as a size.
// 18: #1975 review 2 -- a struct's layout (union, bit-packed, ...) is
// recorded once on the struct, where it was recorded on each field.
// 19: #1975 review (owner ruling) -- a C/C++ struct field records a
// bit-field's declared width, so an entry written before measures
// `uint32_t a : 3` as its storage type's 32 bits.
// 20: #2103 -- `typedef struct _w {...} w;` records w's tag as it does for a
// forward-declared tag, so an entry written before reads `w` and `_w` as two
// types under an unchanged shape, and E0895 rejects one passed for the other.
// 21: #2116 -- a C++ symbol records its unqualified name, which the
// (owner, member) index reads; an entry written before has none.
// 22: #2473 review -- a C++ parameter records its default argument, which
// decides the overloads a call reaches; an entry written before has none.
// 23: #2473 review -- a C++ `using` alias records the type it names, which
// decides whether a method returning it returns void.
// 24: #2473 review -- a C++ class records its member templates' names, whose
// calls are not judged; an entry written before has none.
// 25: #2473 review -- a member template records the arguments it takes, so
// a call it cannot take is judged; an entry written before has names alone.
// 26: #2510 review -- an enum defined inside a C struct records its
// constants, which C gives file scope; an entry written before has none.
// 27: #2510 review -- a C++ header records its unscoped enums' constants,
// those of an enum inside a class scoped to it; an entry written before has none.
// 28: #2064 -- a C++ header records the declarations of its `extern "C"`
// blocks; an entry written before has none.
// 29: #2510 review -- a C++ class records its bases, whose constants its
// fields read; an entry written before has none.
// 30: #2348 review -- a C pointer variable's type spells its pointee's
// `const`, a function-pointer parameter records that it is one, and a
// function-pointer variable is a variable, not a function, which decide where
// a cstring may land; an entry written before has none of them.
// 31: #2348 review -- a function-pointer parameter list keeps its words
// apart (`char const* text`), where `charconst*text` read the same as a type
// named `charconst`.
// 32: #2736 -- a struct's layouts are kept by struct, then by the header
// declaring it, where one key joined the two (`["Gauge","/g.h"]`), under the
// same struct-state key. A cache written with joined keys passes the reader's
// shape check and cannot be restored.
// 33: #2602 -- a C++ `using` alias in a namespace is named by its path
// (`Vendor::Word`), and a non-pointer C++ `typedef` is collected as a type
// alias where it was a variable (#1213). An entry written before holds the
// bare `Word`, or `byte_t` as a variable, under an unchanged shape, and a
// written `Vendor.Word` or `byte_t` finds no type to read.
// 34: #1213 -- a C++ array or function `typedef` is collected as a type alias,
// with an array typedef's dimensions, as a C header's is, and a function
// typedef in either names its function type (`void (int)`), where a C one
// named its return type. An entry written before holds `Buf` as a variable,
// `Fn` as a function or as `void`, under an unchanged shape.
// 35: #2602 -- a C prototype whose one parameter is an unnamed typedef name,
// `uint8_t scale(uint8_t);`, declares the function `scale`, and
// `typedef uint8_t Fn(uint8_t);` the function type `Fn`; and `int (x);` is a
// variable, not a function. An entry written before holds a variable named
// `uint8_t`, or `x` as a function, under an unchanged shape.
// 36: a header struct records whether its fields are every member it
// declares, which a member a macro writes (`HEADER_FIELDS;`) is not: such a
// struct now has no length, where an entry written before folds its listed
// fields' length, and E0963 reads the fact, which an entry written before
// does not hold.
// 37: a header's typedef records whether it names a function type, read
// from its declarator: `typedef void Notify(void *context);` is one and
// `typedef __typeof__(1) IntLike;` is not, where both were guessed from the
// spelling. An entry written before holds neither under an unchanged shape.
// 38: a C++ class records whether it has an aggregate's shape, which decides
// whether its fields define it, and a field its default member initializer
// (ADR-015); an entry written before holds neither.
// 39: a header struct's member whose struct or union has no name records
// that struct's members, layout and listing under the text naming it, which
// now spells each member's whole declarator; an entry written before holds
// none of them, and names two such structs alike where only a length differs.
// Each of those structs' members is recorded as the header's, though no
// symbol names the struct.
// 40: a variable whose struct type has no name, `extern struct { ... } v;`,
// records that struct's members under the text its type spells; an entry
// written before holds none, and in C++ reads the variable as a class.
// 41: a header's struct state is its own facts (Devin, #2746); an entry
// written before holds every header's declared ahead of it, and replays
// their stale facts into a warm build.
// 42: a C typedef of a pointer to a function in parentheses that only group
// it, `((*Handler))(void *)`, is a pointer, where an entry written before
// records a function type (Devin, #2746)
// 43: a parameter's type spells the qualifiers between its stars, `Dev*
// const*`, and a C++ reference records that what it binds to is const; an
// entry written before holds `Dev**` and neither (Devin, #2746)
// 44: a C++ header's `struct Dev` names `Dev`, where an entry written before
// records `int`, and `typedef struct Dev Dev;` made a handle of it an int
// (Devin, #2746)
// 45: a C++ header's `struct gauge_tag { ... }` names `gauge_tag` as the type
// of the declaration it begins, where it read as C's implicit `int`, so a
// `typedef struct gauge_tag {...} Gauge;` written before made `Gauge` an `int`.
// 46: #2745 -- a C declaration's specifiers hold one type specifier, and a
// typedef name only alone (C11 6.7.2p2), and a header whose own macro writes
// a parameter's type is read expanded; a C++ header's parameters lower as a C
// header's do (`union u*`, `const T`, an array with no name); a C++ header's
// `typedef T* X;` and `using X = T*;` record the pointer they name, its
// pointee's `const` apart (#2541); and a typedef records its own `* const`
// (`isConstPointer`) and keeps a `const` between two of its `*`s. An entry
// written before holds none of these under an unchanged shape.
// 47: an array parameter records that its element is a pointer that is itself
// const (`char *const names[2]`), which its type does not spell; an entry
// written before reads it as an element the callee writes (#1498 review).
// 48: an array parameter's sizes are read as C reads them (`[8]` is 8), as a
// variable's are, so an argument is judged against its shape; an entry
// written before holds each size as text (#1498 review).
// 49: a function typedef's type keeps each parameter's `const` and
// `volatile` (`uint8_t (int32_t, const char*)`), part of the function's type;
// an entry written before holds `uint8_t (int32_t, char*)` (#2774). A C++
// data member's type keeps its leading `const` and `volatile`, as a C struct
// field's does; an entry written before holds `char*` for `const char*` (#2778).
// 50: a function typedef's type holds its parameter list as written, as a
// function pointer typedef's does (`uint8_t (int32_t values[2])`); an entry
// written before holds each parameter rebuilt from its lowered facts, which
// read an array parameter as its element (`uint8_t (int32_t)`) (#2776).
// 51: a C function holds its parameter list as written, which its type is
// read from as a function typedef's is; an entry written before holds none
// (#2786).
// 52: a header parameter that points to a function holds the parameter list
// of the function it points to, as written (`(void)` of `(*make)(void)`); an
// entry written before holds none, so a function given to it is not compared
// with its type (#1498).
// 53: that list and every parameter declarator keep their words apart, so
// `(*h)(uint32_t code)` holds `(uint32_t code)`; an entry written before holds
// the two words joined into one, a type no header declares (#1498).
// 54: `void (*signal(int number))(int)` is a function that takes a number and
// returns a pointer; an entry written before holds a variable of that pointer's
// type in C, and in C++ a function that takes what the returned one takes. An
// old-style definition holds no prototype, and a list the parser could not
// read is null; an entry written before holds the definition's names as
// parameters, and as much of the list as recovery kept. A size in a
// declarator's parameter list (`(*hook)(uint8_t address[6])`) is none of the
// declarator's, and a compiler's attribute hides no declaration, anywhere in a
// C++ header and before a tag or a member in a C one; an entry written before
// makes `hook` an array of 6, and lacks what such an attribute hid. What is
// recorded as a function and is a variable (C++'s `(*hook)(void)`, C's
// `counts[2] PLACED`) says so; an entry written before makes it a function.
// A C function that returns a `const char*` says it is const; an entry written
// before says `char*`, and a pointer to such a function took no such function.
// 55: a typedef of a pointer to a struct with no tag, or of an array of it,
// is no struct: the struct's members are recorded under the text that spells
// it, or under the typedef that names it (`Dev` of `*DevPtr, Dev`), whose name
// the declaration's other typedefs then hold. An entry written before holds
// them as the fields of a struct `Registers`, and types `uart[1]` as a
// subscript of a struct (#1609). Each typedef a declaration lists has its marks
// too (a handle, a pointer, the struct's tag), where only the first did. A C++
// header's typedefs of a class with no name are read the same way.
// 56: a typedef of an array of pointers (`const char *names_t[2]`) holds its
// sizes, and a C++ header's is held at all; an entry written before holds the
// pointer alone, or no typedef (#1609).
// 57: the constants of an enum that a C++ class with no name defines are held
// as its own; an entry written before holds none (#1609).
// 58: a C++ parameter that is a `T&&` says so, which tells it from a `T&` of
// the same type; an entry written before records both alike (#2768).
// 59: a struct holds the fields of its unnamed struct or union member, where
// the member stands; an entry written before holds none of them, so an
// initializer writes them after every other field and a read of one has no
// type (#2766). A C++ class that declares a named type inside itself holds no
// unnamed member; an entry written before says it does, and is not held to
// E0965 or E0966 (#2913).
// 60: a typedef or alias that GCC's `mode` attribute types holds no type; an
// entry written before holds the type its specifiers spell, which makes every
// `<stdint.h>` width of avr-libc one `unsigned int`.
// 60: a C header holds the declarations behind one whose type is `typeof` of a
// type name; an entry written before holds none of them. A type specifier
// with an operand in brackets keeps the operand's words apart, where an entry
// written before joins the words of `_Atomic(unsigned int)` into one.
// 60: a C header keeps the declarations behind one the parser cannot read,
// and behind the `}` of an `extern "C"` block; an entry written before holds
// none of them.
// 60: a C++ header's declaration that holds GNU's `__typeof__` is held, and so
// is what stands behind a class with such a member; an entry written before
// holds neither. A template argument's words are held apart
// (`vector<unsigned long>`); an entry written before holds them as one word.
const CACHE_VERSION = 60;

const TRANSPILER_VERSION = packageJson.version;

/**
 * Fingerprint of the struct-state shape, derived from the serializer itself.
 *
 * Issue #1225 review: `TJsonSafe<Required<IStructSymbolState>>` forces the
 * writer to persist a new field, but nothing forced already-written entries to
 * be discarded -- that was CACHE_VERSION, bumped by hand, so the compile error
 * told the next person to write the field without mentioning a second step.
 * Deriving it closes the loop for exactly the change that needs it.
 *
 * Not sorted. `Object.keys` returns string keys in insertion order, which for
 * an object literal is the order written in `serializeStructState` -- already
 * deterministic. Sorting would need a comparator to satisfy SonarCloud S2871,
 * and the obvious one, `localeCompare`, makes a cache fingerprint depend on the
 * reader's locale. Reordering that literal changes the fingerprint and
 * invalidates once, which costs a re-parse and nothing else.
 */
const STRUCT_STATE_SHAPE = SymbolTable.structStateKeys().join(",");

/**
 * Manages symbol cache for faster incremental builds
 */
class CacheManager {
  private readonly cacheDir: string;
  private readonly cacheSubdir: string;
  private readonly configPath: string;
  private readonly fs: IFileSystem;

  /** Cached entries by file path; null until `initialize` */
  private cache: Map<string, unknown> | null = null;

  /** Where the entries persist */
  private readonly symbolsPath: string;

  /** Whether the cache has been modified and needs flushing */
  private dirty = false;

  constructor(projectRoot: string, fs: IFileSystem) {
    this.fs = fs;
    this.cacheDir = join(projectRoot, ".cnx");
    this.cacheSubdir = join(this.cacheDir, "cache");
    this.configPath = join(this.cacheDir, "config.json");
    this.symbolsPath = join(this.cacheSubdir, "symbols.json");
  }

  /**
   * Initialize the cache directory and load existing cache
   */
  initialize(): void {
    // Create .cnx directory structure
    Write.directory(this.fs, this.cacheDir);
    Write.directory(this.fs, this.cacheSubdir);

    // The entries on disk are trusted only when a config this run can read
    // says this build wrote them (#1754 review)
    const config = this.readConfig();
    if (config === null || this.shouldInvalidateCache(config)) {
      // Remove the file flat-cache wrote before #1653, if one is left
      const legacyCacheFile = join(this.cacheSubdir, "symbols");
      if (this.fs.exists(legacyCacheFile)) {
        try {
          Write.remove(this.fs, legacyCacheFile);
        } catch {
          // Ignore if we can't delete
        }
      }
      // Start fresh. The old entries leave disk before the new config is
      // written: this run flushes only if it parses something, and a run that
      // reads the new config must not find them (#1754 review)
      this.cache = new Map();
      if (this.fs.exists(this.symbolsPath)) {
        this.writeEntries(this.cache);
      }
      this.saveConfig();
      return;
    }

    this.cache = this.readEntries();

    // Issue #1225: drop anything written in an older entry shape
    this.discardOutdatedEntries();
  }

  /**
   * Check if a file's cache is valid (not modified since cached)
   */
  isValid(filePath: string): boolean {
    if (!this.cache) return false;

    const entry = this.cache.get(filePath);
    if (!entry) {
      return false;
    }

    return CacheKeyGenerator.isValid(
      filePath,
      (entry as ICachedFileEntry).cacheKey,
      this.fs,
    );
  }

  /**
   * Get cached symbols and struct fields for a file.
   *
   * Issue #1225: `symbols` comes back as the JSON the file holds; callers run
   * it through `CachedSymbolReader` to validate and revive it.
   */
  getSymbols(filePath: string): {
    symbols: TJsonValue[];
    structFields: Map<string, Map<string, IStructFieldInfo>>;
    enumBitWidth: Map<string, number>;
    undefinedMacros: string[] | undefined;
    structState: TJsonSafe<Required<IStructSymbolState>>;
  } | null {
    if (!this.cache) return null;

    const entry = this.cache.get(filePath);
    if (!entry) {
      return null;
    }
    const cachedEntry = entry as ICachedFileEntry;

    // Issue #1225: entries come off disk, so the type annotation above is a
    // claim rather than a guarantee. Struct state is validated the same way
    // symbols are -- an entry whose struct state is the wrong shape, or is
    // merely missing a key, reads as a miss rather than throwing out of the
    // transpile or restoring a silently empty Set.
    const structState = CachedSymbolReader.readStructState(
      cachedEntry.structState,
    );
    if (structState === null) {
      return null;
    }

    const symbols = cachedEntry.symbols;

    // Convert struct fields from plain objects to Maps
    const structFields = new Map<string, Map<string, IStructFieldInfo>>();
    for (const [structName, fields] of Object.entries(
      cachedEntry.structFields,
    )) {
      const fieldMap = new Map<string, IStructFieldInfo>();
      for (const [fieldName, fieldInfo] of Object.entries(fields)) {
        fieldMap.set(fieldName, fieldInfo);
      }
      structFields.set(structName, fieldMap);
    }

    // Issue #208: Convert enum bit widths from plain object to Map
    const enumBitWidth = new Map<string, number>();
    if (cachedEntry.enumBitWidth) {
      for (const [enumName, width] of Object.entries(
        cachedEntry.enumBitWidth,
      )) {
        enumBitWidth.set(enumName, width);
      }
    }

    return {
      symbols,
      structFields,
      enumBitWidth,
      undefinedMacros: cachedEntry.undefinedMacros,
      structState,
    };
  }

  /**
   * Store symbols and struct fields for a file.
   *
   * Issue #1225: `structState` is required rather than optional. An entry that
   * cannot carry the struct state is exactly the half-written entry this bug
   * was made of, so the type refuses to express one.
   */
  setSymbols(
    filePath: string,
    symbols: TJsonValue[],
    structFields: Map<string, Map<string, IStructFieldInfo>>,
    options: {
      structState: TJsonSafe<Required<IStructSymbolState>>;
      enumBitWidth?: Map<string, number>;
      undefinedMacros?: readonly string[];
      reader?: string;
    },
  ): void {
    if (!this.cache) return;

    // Generate cache key for current file state
    let cacheKey: string;
    try {
      cacheKey = CacheKeyGenerator.generate(filePath, this.fs);
    } catch {
      // If we can't stat the file, don't cache it
      return;
    }

    // Convert struct fields from Maps to plain objects
    const serializedFields: Record<
      string,
      Record<string, IStructFieldInfo>
    > = {};
    for (const [structName, fields] of structFields) {
      serializedFields[structName] = {};
      for (const [fieldName, fieldInfo] of fields) {
        serializedFields[structName][fieldName] = fieldInfo;
      }
    }

    // Issue #208: Convert enum bit widths from Map to plain object
    const serializedEnumBitWidth: Record<string, number> = {};
    if (options.enumBitWidth) {
      for (const [enumName, width] of options.enumBitWidth) {
        serializedEnumBitWidth[enumName] = width;
      }
    }

    // Create entry
    const entry: ICachedFileEntry = {
      filePath,
      cacheKey,
      symbols,
      structFields: serializedFields,
      enumBitWidth: serializedEnumBitWidth,
      undefinedMacros: options.undefinedMacros && [...options.undefinedMacros],
      structState: options.structState,
      reader: options.reader,
    };

    this.cache.set(filePath, entry);
    this.dirty = true;
  }

  /** #1991: cache what 1.3 declared for the header at `filePath` */
  setHeaderDeclarations(
    filePath: string,
    record: IHeaderDeclarationRecord,
    reader: string,
  ): void {
    this.setSymbols(
      filePath,
      record.symbols.map((symbol) => JsonCodec.encode(symbol)),
      record.structFields,
      {
        structState: record.structState,
        enumBitWidth: record.enumBitWidth,
        undefinedMacros: record.undefinedMacros,
        reader,
      },
    );
  }

  /**
   * #1991: what an earlier run recorded for the header at `filePath`, or null
   * on a miss. Validated (#1225), so an entry of the wrong shape is a miss,
   * and so is one another compiler read (#1713: `reader`).
   */
  headerDeclarations(
    filePath: string,
    reader: string,
  ): IHeaderDeclarationRecord | null {
    if (!this.isValid(filePath)) {
      return null;
    }
    const recorded = this.cache?.get(filePath) as ICachedFileEntry | undefined;
    if (recorded?.reader !== reader) {
      return null;
    }
    const entry = this.getSymbols(filePath);
    // #2494 review: an entry written before headers recorded their `#undef`s
    // would restore none, so it is a miss
    if (!entry || !Array.isArray(entry.undefinedMacros)) {
      return null;
    }
    const symbols = CachedSymbolReader.read(entry.symbols);
    return symbols === null
      ? null
      : { ...entry, undefinedMacros: entry.undefinedMacros, symbols };
  }

  /**
   * Flush cache to disk if modified
   */
  flush(): void {
    if (!this.dirty || !this.cache) {
      return;
    }

    this.writeEntries(this.cache);
    this.dirty = false;
  }

  /** Replace what `symbols.json` holds with `entries`, as `readEntries` reads it */
  private writeEntries(entries: Map<string, unknown>): void {
    Write.file(
      this.fs,
      this.symbolsPath,
      JSON.stringify(Object.fromEntries(entries)),
    );
  }

  /**
   * The entries `symbols.json` holds, or none when there is no file or it does
   * not parse as an object: a cache that cannot be read is re-derived, never
   * trusted.
   */
  private readEntries(): Map<string, unknown> {
    if (!this.fs.exists(this.symbolsPath)) {
      return new Map();
    }
    try {
      const parsed: unknown = JSON.parse(this.fs.readFile(this.symbolsPath));
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return new Map(Object.entries(parsed));
      }
    } catch {
      // Unreadable: fall through to an empty cache
    }
    return new Map();
  }

  /** The config on disk, or null when there is none or it does not parse */
  private readConfig(): ICacheConfig | null {
    if (!this.fs.exists(this.configPath)) {
      return null;
    }
    try {
      return JSON.parse(this.fs.readFile(this.configPath)) as ICacheConfig;
    } catch {
      return null;
    }
  }

  /** Write the config that says this build wrote the entries beside it */
  private saveConfig(): void {
    const config: ICacheConfig = {
      version: CACHE_VERSION,
      created: Date.now(),
      transpilerVersion: TRANSPILER_VERSION,
      structStateShape: STRUCT_STATE_SHAPE,
    };
    Write.file(this.fs, this.configPath, JSON.stringify(config, null, 2));
  }

  /**
   * Check if cache should be invalidated based on version
   */
  private shouldInvalidateCache(config: ICacheConfig): boolean {
    // Invalidate if cache version changed
    if (config.version !== CACHE_VERSION) {
      return true;
    }

    // Invalidate if transpiler version changed
    if (config.transpilerVersion !== TRANSPILER_VERSION) {
      return true;
    }

    // Issue #1225: struct state gained or lost a field, so every stored entry
    // describes a shape this build does not have.
    if (config.structStateShape !== STRUCT_STATE_SHAPE) {
      return true;
    }

    return false;
  }

  /**
   * Drop cache entries written in an older entry shape.
   *
   * Issue #1225: this used to rebuild a pre-`cacheKey` entry from whatever
   * fields it happened to have, which produced an entry missing struct state
   * and typed symbols -- a half-written cache of exactly the kind this issue
   * is about. Re-parsing the file costs milliseconds; trusting a partial entry
   * costs a wrong header.
   */
  private discardOutdatedEntries(): void {
    if (!this.cache) return;

    // Deleting from a Map while iterating it is defined: an entry removed
    // before it is reached is not visited, and the current one may go.
    for (const [key, value] of this.cache) {
      // Anything but an object carrying a string cacheKey is outdated,
      // including null: the file is plain JSON and can hold anything (#1826).
      if (
        value !== null &&
        typeof value === "object" &&
        typeof (value as Record<string, unknown>).cacheKey === "string"
      ) {
        continue;
      }

      this.cache.delete(key);
      this.dirty = true;
    }
  }
}

export default CacheManager;
