import { describe, expect, it } from "vitest";

import CompilationTokens from "../CompilationTokens";
import FrameworkClasses from "../FrameworkClasses";
import type IFrameworkClassReading from "../types/IFrameworkClassReading";

/** The program's functions in these tests */
const NAMES = new Set(["setup", "loop"]);

/** `code`, read as C++, its tokens spaced, each name kept apart in brackets */
function marked(code: string): string {
  const tokens = CompilationTokens.of(code, "unit.cpp", false);
  const { apart } = FrameworkClasses.read(
    tokens,
    (index) =>
      tokens.isName(index) &&
      NAMES.has(tokens.text(index)) &&
      !tokens.namesMember(index),
  );
  return [...tokens]
    .map((token, index) => (apart.has(index) ? `[${token.text}]` : token.text))
    .join(" ");
}

describe("FrameworkClasses: what a class's scope keeps apart", () => {
  it.each([
    [
      "a member function whose type's template arguments hold a comparison in parentheses",
      "struct Board { Rows<(1 < 2)> setup(); };",
      "struct Board { Rows < ( 1 < 2 ) > [setup] ( ) ; } ;",
    ],
    [
      "a member function whose type's template arguments hold a `>` in parentheses",
      "struct Board { Rows<(2 > 1)> setup(); };",
      "struct Board { Rows < ( 2 > 1 ) > [setup] ( ) ; } ;",
    ],
    [
      "a member function after a member function template whose requires-clause is in parentheses",
      "struct Board { template <class T> requires (sizeof(T) > 1) void config(T) {} void setup(); };",
      "struct Board { template < class T > requires ( sizeof ( T ) > 1 ) void config ( T ) { } void [setup] ( ) ; } ;",
    ],
    [
      "a member function after a function-try-block's definition whose declarator is unread",
      "struct Board { template <class T> void config(T); template <> void config<int>(int) try { } catch (...) { } void setup(); };",
      "struct Board { template < class T > void config ( T ) ; template < > void config < int > ( int ) try { } catch ( . . . ) { } void [setup] ( ) ; } ;",
    ],
    [
      "a member function after a member function template whose requires-clause holds a requires-expression",
      "struct Board { template <class T> requires requires (T pin) { pin.check(); } void config(T) {} void setup(); };",
      "struct Board { template < class T > requires requires ( T pin ) { pin . check ( ) ; } void config ( T ) { } void [setup] ( ) ; } ;",
    ],
    [
      "a call of a member in a member function's definition whose declarator is unread",
      "struct Board { void setup(); template <class T> void config(T); template <> void config<int>(int) { setup(); } };",
      "struct Board { void [setup] ( ) ; template < class T > void config ( T ) ; template < > void config < int > ( int ) { [setup] ( ) ; } } ;",
    ],
    [
      "a member function template whose type a name gives, after a requires-clause a qualified concept's name gives",
      "struct Board { template <class T> requires std::integral<T> T setup(T); };",
      "struct Board { template < class T > requires std :: integral < T > T [setup] ( T ) ; } ;",
    ],
    [
      "a member function template after a requires-clause whose concept's arguments a comma parts",
      "struct Board { template <class T> requires Same<T, int> void setup(T); };",
      "struct Board { template < class T > requires Same < T , int > void [setup] ( T ) ; } ;",
    ],
    [
      "a member function template after a requires-clause in parentheses",
      "struct Board { template <class T> requires (sizeof(T) > 1) void setup(T); };",
      "struct Board { template < class T > requires ( sizeof ( T ) > 1 ) void [setup] ( T ) ; } ;",
    ],
    [
      "a member function whose name parentheses group",
      "struct Board { void (setup)(void); };",
      "struct Board { void ( [setup] ) ( void ) ; } ;",
    ],
    [
      "a static member function whose name parentheses group",
      "struct Board { static int (setup)(void); };",
      "struct Board { static int ( [setup] ) ( void ) ; } ;",
    ],
    [
      "a member function the comma operator's declarator comes before",
      "struct Board { Board operator,(Board other), setup(); };",
      "struct Board { Board operator , ( Board other ) , [setup] ( ) ; } ;",
    ],
    [
      "a data member a nested class's body comes before",
      "struct Board { struct Pins { int count; } setup; };",
      "struct Board { struct Pins { int count ; } [setup] ; } ;",
    ],
    [
      "a data member a scoped enumeration's body comes before",
      "struct Board { enum class Mode { off } setup; };",
      "struct Board { enum class Mode { off } [setup] ; } ;",
    ],
    [
      "a data member after another's braced initializer",
      "struct Board { int pins {1}, setup {2}; };",
      "struct Board { int pins { 1 } , [setup] { 2 } ; } ;",
    ],
    [
      "a member function",
      "struct Board { void setup(); };",
      "struct Board { void [setup] ( ) ; } ;",
    ],
    [
      "a data member and its default initializer",
      "struct Board { int setup = 0; };",
      "struct Board { int [setup] = 0 ; } ;",
    ],
    [
      "a member function and a parameter named alike",
      "class Module { public: virtual bool setup(Request &setup) = 0; };",
      "class Module { public : virtual bool [setup] ( Request & [setup] ) = 0 ; } ;",
    ],
    [
      "a member a using-declaration brings in from a base the compilation does not name, and its call",
      "template <class T> struct Device : T { using T::setup; void run() { setup(); } };",
      "template < class T > struct Device : T { using T :: [setup] ; void run ( ) { [setup] ( ) ; } } ;",
    ],
    [
      "a static member function's parameter",
      "struct Board { static void attach(int setup); };",
      "struct Board { static void attach ( int [setup] ) ; } ;",
    ],
    [
      "a pointer to a function, and its parameter",
      "struct Board { void (*setup)(int loop); };",
      "struct Board { void ( * [setup] ) ( int [loop] ) ; } ;",
    ],
    [
      "a member of a structure a typedef names",
      "typedef struct { int loop; } Settings;",
      "typedef struct { int [loop] ; } Settings ;",
    ],
    [
      "a final class's member",
      "class Board final { void setup(); };",
      "class Board final { void [setup] ( ) ; } ;",
    ],
    [
      "a member of a class with a base",
      "class Board : public Base { void setup(); };",
      "class Board : public Base { void [setup] ( ) ; } ;",
    ],
    [
      "a member of a class in a namespace",
      "namespace arduino { class Board { void setup(); }; }",
      "namespace arduino { class Board { void [setup] ( ) ; } ; }",
    ],
    [
      "a member of a class in a nested namespace",
      "namespace arduino::usb { class Board { void setup(); }; }",
      "namespace arduino :: usb { class Board { void [setup] ( ) ; } ; }",
    ],
    [
      "a member of a nested class defined outside its class",
      "struct Outer { struct Inner; }; struct Outer::Inner { void setup(); };",
      "struct Outer { struct Inner ; } ; struct Outer :: Inner { void [setup] ( ) ; } ;",
    ],
    [
      "a member of a nested class that has no name",
      "struct Board { struct { int setup; } state; };",
      "struct Board { struct { int [setup] ; } state ; } ;",
    ],
    [
      "a member of a class with attributes",
      "struct [[nodiscard]] alignas(8) __attribute__((packed)) Board { int setup; };",
      "struct [ [ nodiscard ] ] alignas ( 8 ) __attribute__ ( ( packed ) ) Board { int [setup] ; } ;",
    ],
    [
      "a member of a template",
      "template <class T> struct Box { void setup(T value); };",
      "template < class T > struct Box { void [setup] ( T value ) ; } ;",
    ],
    [
      "a member of a specialization",
      "template <> struct Box<int> { void setup(); };",
      "template < > struct Box < int > { void [setup] ( ) ; } ;",
    ],
    [
      "an anonymous union's members, which are the class's",
      "struct Board { union { int setup; float loop; }; };",
      "struct Board { union { int [setup] ; float [loop] ; } ; } ;",
    ],
    [
      "an unscoped enumeration's enumerators in a class",
      "struct Board { enum Mode { setup, loop }; };",
      "struct Board { enum Mode { [setup] , [loop] } ; } ;",
    ],
    [
      "a nested class's name",
      "struct Board { struct setup { }; };",
      "struct Board { struct [setup] { } ; } ;",
    ],
    [
      "a scoped enumeration's enumerators",
      "enum class Mode : unsigned char { setup, loop };",
      "enum class Mode : unsigned char { [setup] , [loop] } ;",
    ],
    [
      "a name a scoped enumeration qualifies",
      "enum class Mode { setup }; Mode m = Mode::setup;",
      "enum class Mode { [setup] } ; Mode m = Mode :: [setup] ;",
    ],
    [
      "a name a class qualifies",
      "struct Board { static int setup(); }; int x = Board::setup();",
      "struct Board { static int [setup] ( ) ; } ; int x = Board :: [setup] ( ) ;",
    ],
    [
      "a name a template's class qualifies",
      "template <class T> struct Box { static T setup(); }; int x = Box<int>::template setup();",
      "template < class T > struct Box { static T [setup] ( ) ; } ; int x = Box < int > :: template [setup] ( ) ;",
    ],
    [
      "a member after an operator function's definition",
      "struct Board { int operator()() { return 0; } int setup; };",
      "struct Board { int operator ( ) ( ) { return 0 ; } int [setup] ; } ;",
    ],
    [
      "an operator function's parameter",
      "struct Board { bool operator==(const Board &setup) const; };",
      "struct Board { bool operator = = ( const Board & [setup] ) const ; } ;",
    ],
    [
      "an operator function's parameter past its attributes",
      "struct Board { Board operator+ [[deprecated, nodiscard]] (Board setup) const { return setup; } };",
      "struct Board { Board operator + [ [ deprecated , nodiscard ] ] ( Board [setup] ) const { return [setup] ; } } ;",
    ],
    [
      "an operator function's parameter past an attribute's argument",
      'struct Board { Board operator+ [[deprecated("old")]] (Board setup) const { return setup; } };',
      'struct Board { Board operator + [ [ deprecated ( "old" ) ] ] ( Board [setup] ) const { return [setup] ; } } ;',
    ],
    [
      "a conversion function's use of a member",
      "struct Board { int setup; operator bool() const { return setup; } };",
      "struct Board { int [setup] ; operator bool ( ) const { return [setup] ; } } ;",
    ],
  ])("keeps apart %s", (_what, code, expected) => {
    expect(marked(code)).toBe(expected);
  });
});

describe("FrameworkClasses: what a member function's body keeps apart", () => {
  it.each([
    [
      "a local in a destructor's body after a member function's definition whose declarator is unread",
      "struct Board { template <class T> void config(T); template <> void config<int>(int) {} ~Board() { void (*setup)(void) = 0; setup(); } };",
      "struct Board { template < class T > void config ( T ) ; template < > void config < int > ( int ) { } ~ Board ( ) { void ( * [setup] ) ( void ) = 0 ; [setup] ( ) ; } } ;",
    ],
    [
      "a call of a member",
      "struct Board { void setup(); void run() { setup(); } };",
      "struct Board { void [setup] ( ) ; void run ( ) { [setup] ( ) ; } } ;",
    ],
    [
      "a call of a member declared after it",
      "struct Board { void run() { setup(); } void setup(); };",
      "struct Board { void run ( ) { [setup] ( ) ; } void [setup] ( ) ; } ;",
    ],
    [
      "a member a constructor initializes",
      "struct Board { Board() : loop(0) {} int loop; };",
      "struct Board { Board ( ) : [loop] ( 0 ) { } int [loop] ; } ;",
    ],
    [
      "a constructor's parameter in its definition in its class, and the parameter's call in its body",
      "struct Board { Board(Hook loop) { loop(); } };",
      "struct Board { Board ( Hook [loop] ) { [loop] ( ) ; } } ;",
    ],
    [
      "a local",
      "struct Board { void run() { int setup = 0; setup++; } };",
      "struct Board { void run ( ) { int [setup] = 0 ; [setup] + + ; } } ;",
    ],
    [
      "a call of a member after a block whose local has its name",
      "struct Board { void setup(); void run() { { int setup = 0; } setup(); } };",
      "struct Board { void [setup] ( ) ; void run ( ) { { int [setup] = 0 ; } [setup] ( ) ; } } ;",
    ],
    [
      "a parameter",
      "struct Board { void run(Hook setup) { setup(); } };",
      "struct Board { void run ( Hook [setup] ) { [setup] ( ) ; } } ;",
    ],
    [
      "a default argument that calls a member",
      "struct Board { static int loop(); void go(int mode = loop()); };",
      "struct Board { static int [loop] ( ) ; void go ( int mode = [loop] ( ) ) ; } ;",
    ],
    [
      "a call of a base's member",
      "struct Base { void setup(); }; struct Board : Base { void run() { setup(); } };",
      "struct Base { void [setup] ( ) ; } ; struct Board : Base { void run ( ) { [setup] ( ) ; } } ;",
    ],
    [
      "a call of the member of one of several bases",
      "struct A { }; struct B { void setup(); }; struct Board : public A, private B { void run() { setup(); } };",
      "struct A { } ; struct B { void [setup] ( ) ; } ; struct Board : public A , private B { void run ( ) { [setup] ( ) ; } } ;",
    ],
    [
      "a call of a base's base's member",
      "struct A { void setup(); }; struct B : A { }; struct C : B { void run() { setup(); } };",
      "struct A { void [setup] ( ) ; } ; struct B : A { } ; struct C : B { void run ( ) { [setup] ( ) ; } } ;",
    ],
    [
      "a call of the member of a base a namespace qualifies",
      "namespace vendor { struct Base { void setup(); }; } struct Board : vendor::Base { void run() { setup(); } };",
      "namespace vendor { struct Base { void [setup] ( ) ; } ; } struct Board : vendor :: Base { void run ( ) { [setup] ( ) ; } } ;",
    ],
    [
      "a call of the member of a base an attribute comes before",
      'struct Base { void setup(); }; struct Board : [[deprecated("old")]] Base { void run() { setup(); } };',
      'struct Base { void [setup] ( ) ; } ; struct Board : [ [ deprecated ( "old" ) ] ] Base { void run ( ) { [setup] ( ) ; } } ;',
    ],
    [
      "a call of the member of a base after a base a template's arguments give",
      "template <class T> struct Rack { }; struct Base { void setup(); }; struct Board : Rack<int>, Base { void run() { setup(); } };",
      "template < class T > struct Rack { } ; struct Base { void [setup] ( ) ; } ; struct Board : Rack < int > , Base { void run ( ) { [setup] ( ) ; } } ;",
    ],
    [
      "a call of the member of a base a typedef names in parentheses",
      "struct Base { void setup(); }; typedef Base (Alias); struct Board : Base { void run() { setup(); } };",
      "struct Base { void [setup] ( ) ; } ; typedef Base ( Alias ) ; struct Board : Base { void run ( ) { [setup] ( ) ; } } ;",
    ],
    [
      "a call of the member of a base a typedef names by its own name",
      "typedef struct Base { void setup(); } Base; struct Board : Base { void run() { setup(); } };",
      "typedef struct Base { void [setup] ( ) ; } Base ; struct Board : Base { void run ( ) { [setup] ( ) ; } } ;",
    ],
    [
      "a call of a member in a member function whose nested class declares the name again",
      "struct Board { void loop(int ticks); void run() { loop(1); } struct Inner { void go() { using ::loop; loop(); } }; };",
      "struct Board { void [loop] ( int ticks ) ; void run ( ) { [loop] ( 1 ) ; } struct Inner { void go ( ) { using :: loop ; loop ( ) ; } } ; } ;",
    ],
    [
      "a call of a member in a member function past its local class, which declares the name again in its own",
      "struct Board { void loop(int ticks); void run() { struct Local { void go() { using ::loop; loop(); } }; loop(1); } };",
      "struct Board { void [loop] ( int ticks ) ; void run ( ) { struct Local { void go ( ) { using :: loop ; loop ( ) ; } } ; [loop] ( 1 ) ; } } ;",
    ],
    [
      "a nested class's call of the enclosing class's member",
      "struct Outer { void setup(); struct Inner { void run() { setup(); } }; };",
      "struct Outer { void [setup] ( ) ; struct Inner { void run ( ) { [setup] ( ) ; } } ; } ;",
    ],
    [
      "a local class's call of the enclosing class's member",
      "struct Outer { void a() { struct Local { void run() { setup(); } }; } void setup(); };",
      "struct Outer { void a ( ) { struct Local { void run ( ) { [setup] ( ) ; } } ; } void [setup] ( ) ; } ;",
    ],
    [
      "a use of an anonymous union's member",
      "struct Board { union { int setup; }; void run() { setup = 1; } };",
      "struct Board { union { int [setup] ; } ; void run ( ) { [setup] = 1 ; } } ;",
    ],
    [
      "a use of an enumerator of the class's",
      "struct Board { enum { setup }; int run() { return setup; } };",
      "struct Board { enum { [setup] } ; int run ( ) { return [setup] ; } } ;",
    ],
    [
      "a call of a member after `&&`",
      "struct Board { bool ready; bool setup(); bool readyToRun() { return ready && setup(); } };",
      "struct Board { bool ready ; bool [setup] ( ) ; bool readyToRun ( ) { return ready && [setup] ( ) ; } } ;",
    ],
    [
      "a call of a member after `*`",
      "struct Board { int scale; int setup(); int gained() { return scale * setup(); } };",
      "struct Board { int scale ; int [setup] ( ) ; int gained ( ) { return scale * [setup] ( ) ; } } ;",
    ],
    [
      "a call of a member after `&&` in a condition",
      "struct Board { bool armed; bool setup(); void fire() { if (armed && setup()) { } } };",
      "struct Board { bool armed ; bool [setup] ( ) ; void fire ( ) { if ( armed && [setup] ( ) ) { } } } ;",
    ],
  ])("keeps apart %s", (_what, code, expected) => {
    expect(marked(code)).toBe(expected);
  });
});

describe("FrameworkClasses: what a member function's definition outside its class keeps apart", () => {
  it.each([
    [
      "its name",
      "struct Board { void setup(); }; void Board::setup() { }",
      "struct Board { void [setup] ( ) ; } ; void Board :: [setup] ( ) { }",
    ],
    [
      "a call of a member in a member function template's definition after a requires-clause in parentheses",
      "struct Board { template <class T> requires (sizeof(T) > 1) void run(T); void setup(); }; template <class T> requires (sizeof(T) > 1) void Board::run(T) { setup(); }",
      "struct Board { template < class T > requires ( sizeof ( T ) > 1 ) void run ( T ) ; void [setup] ( ) ; } ; template < class T > requires ( sizeof ( T ) > 1 ) void Board :: run ( T ) { [setup] ( ) ; }",
    ],
    [
      "a call of a member whose declaration's parentheses group its name",
      "struct Board { void (setup)(void); void run(); }; void Board::run() { setup(); }",
      "struct Board { void ( [setup] ) ( void ) ; void run ( ) ; } ; void Board :: run ( ) { [setup] ( ) ; }",
    ],
    [
      "its parameter, a member's call, and a local",
      "struct Board { void setup(int pin); void run(Hook loop); }; void Board::run(Hook loop) { setup(1); Hook setup2; loop(); }",
      "struct Board { void [setup] ( int pin ) ; void run ( Hook [loop] ) ; } ; void Board :: run ( Hook [loop] ) { [setup] ( 1 ) ; Hook setup2 ; [loop] ( ) ; }",
    ],
    [
      "a constructor's call of a member",
      "class Timer { public: Timer(int *instance); void setup(int *instance); }; Timer::Timer(int *instance) { setup(instance); }",
      "class Timer { public : Timer ( int * instance ) ; void [setup] ( int * instance ) ; } ; Timer :: Timer ( int * instance ) { [setup] ( instance ) ; }",
    ],
    [
      "a destructor's call of a member",
      "struct Board { ~Board(); void setup(); }; Board::~Board() { setup(); }",
      "struct Board { ~ Board ( ) ; void [setup] ( ) ; } ; Board :: ~ Board ( ) { [setup] ( ) ; }",
    ],
    [
      "a call of a member in a definition past its attribute",
      "struct Board { void loop(); void begin(); }; void Board::begin [[gnu::cold]] () { loop(); }",
      "struct Board { void [loop] ( ) ; void begin ( ) ; } ; void Board :: begin [ [ gnu :: cold ] ] ( ) { [loop] ( ) ; }",
    ],
    [
      "a template's member",
      "template <class T> struct Box { void setup(T value); }; template <class T> void Box<T>::setup(T value) { }",
      "template < class T > struct Box { void [setup] ( T value ) ; } ; template < class T > void Box < T > :: [setup] ( T value ) { }",
    ],
    [
      "a member of a class in a namespace, defined in its namespace",
      "namespace arduino { class Usb { bool setup(Request &setup); }; bool Usb::setup(Request &setup) { return node->setup(setup); } }",
      "namespace arduino { class Usb { bool [setup] ( Request & [setup] ) ; } ; bool Usb :: [setup] ( Request & [setup] ) { return node -> setup ( [setup] ) ; } }",
    ],
    [
      "a member of a class in a namespace, defined after using it",
      "namespace arduino { class Usb { bool setup(Request &setup); }; } using namespace arduino; bool Usb::setup(Request &setup) { return true; }",
      "namespace arduino { class Usb { bool [setup] ( Request & [setup] ) ; } ; } using namespace arduino ; bool Usb :: [setup] ( Request & [setup] ) { return true ; }",
    ],
    [
      "a member defined in a linkage block",
      'struct Board { void setup(); }; extern "C++" { void Board::setup() { } }',
      'struct Board { void [setup] ( ) ; } ; extern "C++" { void Board :: [setup] ( ) { } }',
    ],
    [
      "a call of a member in a definition in a linkage block",
      'struct Board { void setup(); void run(); }; extern "C++" { void Board::run() { setup(); } }',
      'struct Board { void [setup] ( ) ; void run ( ) ; } ; extern "C++" { void Board :: run ( ) { [setup] ( ) ; } }',
    ],
    [
      "a call of a member in a definition after a GNU attribute",
      "struct Board { void setup(); void run(); }; __attribute__((cold)) void Board::run() { setup(); }",
      "struct Board { void [setup] ( ) ; void run ( ) ; } ; __attribute__ ( ( cold ) ) void Board :: run ( ) { [setup] ( ) ; }",
    ],
    [
      "a call of a member in a definition after an attribute with an argument",
      'struct Board { void setup(); void run(); }; [[gnu::section(".boot")]] void Board::run() { setup(); }',
      'struct Board { void [setup] ( ) ; void run ( ) ; } ; [ [ gnu :: section ( ".boot" ) ] ] void Board :: run ( ) { [setup] ( ) ; }',
    ],
    [
      "a call of a member in a definition whose return type's decltype calls a function",
      "int make(int); struct Board { void setup(); int run(); }; decltype(make(1)) Board::run() { setup(); return 0; }",
      "int make ( int ) ; struct Board { void [setup] ( ) ; int run ( ) ; } ; decltype ( make ( 1 ) ) Board :: run ( ) { [setup] ( ) ; return 0 ; }",
    ],
    [
      "a call of a member in a definition that returns a pointer to a function",
      "struct Board { void setup(); void (*handler(int pin))(int); }; void (*Board::handler(int pin))(int) { setup(); return nullptr; }",
      "struct Board { void [setup] ( ) ; void ( * handler ( int pin ) ) ( int ) ; } ; void ( * Board :: handler ( int pin ) ) ( int ) { [setup] ( ) ; return nullptr ; }",
    ],
    [
      "a call of a member in an operator function that compares",
      "struct Board { void setup(); bool operator<(const Board &other) const; }; bool Board::operator<(const Board &other) const { setup(); return true; }",
      "struct Board { void [setup] ( ) ; bool operator < ( const Board & other ) const ; } ; bool Board :: operator < ( const Board & other ) const { [setup] ( ) ; return true ; }",
    ],
    [
      "a call of a member in a definition whose return type closes two templates' arguments at once",
      "template <class T> struct Row { }; struct Board { void setup(); Row<Row<int>> rows(); }; Row<Row<int>> Board::rows() { setup(); return {}; }",
      "template < class T > struct Row { } ; struct Board { void [setup] ( ) ; Row < Row < int > > rows ( ) ; } ; Row < Row < int > > Board :: rows ( ) { [setup] ( ) ; return { } ; }",
    ],
    [
      "no member of a class a parameter's type in parentheses is nested in",
      "struct Frame { void setup(); struct Rail { Rail(int gauge); }; }; struct Board { void run(Frame::Rail rail); }; void Board::run(Frame::Rail(rail)) { setup(); }",
      "struct Frame { void [setup] ( ) ; struct Rail { Rail ( int gauge ) ; } ; } ; struct Board { void run ( Frame :: Rail rail ) ; } ; void Board :: run ( Frame :: Rail ( rail ) ) { setup ( ) ; }",
    ],
    [
      "no member of a class whose member the return type's decltype calls",
      "struct Outer { static int make(int pin); void setup(); }; struct Board { int run(); }; decltype(Outer::make(1)) Board::run() { setup(); return 0; }",
      "struct Outer { static int make ( int pin ) ; void [setup] ( ) ; } ; struct Board { int run ( ) ; } ; decltype ( Outer :: make ( 1 ) ) Board :: run ( ) { setup ( ) ; return 0 ; }",
    ],
    [
      "no member of a class whose member a template's argument in the return type calls",
      "struct Outer { static constexpr int size(int pin) { return pin; } void setup(); }; template <int N> struct Rows { }; struct Board { Rows<1> get(); }; Rows<Outer::size(1)> Board::get() { setup(); return {}; }",
      "struct Outer { static constexpr int size ( int pin ) { return pin ; } void [setup] ( ) ; } ; template < int N > struct Rows { } ; struct Board { Rows < 1 > get ( ) ; } ; Rows < Outer :: size ( 1 ) > Board :: get ( ) { setup ( ) ; return { } ; }",
    ],
    [
      "no member of a class a constructor's base is nested in, for a class not read here",
      "struct Outer { void setup(); struct Board { Board(int pin); }; }; Box::Box() : Outer::Board(1) { setup(); }",
      "struct Outer { void [setup] ( ) ; struct Board { Board ( int pin ) ; } ; } ; Box :: Box ( ) : Outer :: Board ( 1 ) { setup ( ) ; }",
    ],
    [
      "no member of a class a constructor's base is nested in, defined outside its class",
      "struct Outer { void setup(); struct Board { Board(int pin); }; }; struct Box : Outer::Board { Box(); }; Box::Box() : Outer::Board(1) { setup(); }",
      "struct Outer { void [setup] ( ) ; struct Board { Board ( int pin ) ; } ; } ; struct Box : Outer :: Board { Box ( ) ; } ; Box :: Box ( ) : Outer :: Board ( 1 ) { setup ( ) ; }",
    ],
    [
      "no member of a class a constructor's base is nested in, in a class's body",
      "struct Outer { void setup(); struct Board { Board(int pin); }; }; struct Box : Outer::Board { Box() : Outer::Board(1) { setup(); } };",
      "struct Outer { void [setup] ( ) ; struct Board { Board ( int pin ) ; } ; } ; struct Box : Outer :: Board { Box ( ) : Outer :: Board ( 1 ) { setup ( ) ; } } ;",
    ],
    [
      "an operator function's use of a member",
      "struct Board { int setup; bool operator==(const Board &other) const; }; bool Board::operator==(const Board &other) const { return setup == other.setup; }",
      "struct Board { int [setup] ; bool operator = = ( const Board & other ) const ; } ; bool Board :: operator = = ( const Board & other ) const { return [setup] = = other . setup ; }",
    ],
    [
      "the call operator's parameter",
      "struct Board { void operator()(int loop); }; void Board::operator()(int loop) { loop++; }",
      "struct Board { void operator ( ) ( int [loop] ) ; } ; void Board :: operator ( ) ( int [loop] ) { [loop] + + ; }",
    ],
    [
      "its parameter after a using-declaration names an operator",
      "namespace units { struct Hertz { }; Hertz operator+(Hertz, Hertz); } using units::operator+; struct Board { void run(int loop); }; void Board::run(int loop) { loop++; }",
      "namespace units { struct Hertz { } ; Hertz operator + ( Hertz , Hertz ) ; } using units :: operator + ; struct Board { void run ( int [loop] ) ; } ; void Board :: run ( int [loop] ) { [loop] + + ; }",
    ],
    [
      "a call of a member in a definition whose declarator is in parentheses with its parameter list",
      "struct Board { void setup(); void run(); }; void (Board::run()) { setup(); }",
      "struct Board { void [setup] ( ) ; void run ( ) ; } ; void ( Board :: run ( ) ) { [setup] ( ) ; }",
    ],
    [
      "a call of a member in a definition whose name is in parentheses",
      "struct Board { void setup(); void run(); }; void (Board::run)() { setup(); }",
      "struct Board { void [setup] ( ) ; void run ( ) ; } ; void ( Board :: run ) ( ) { [setup] ( ) ; }",
    ],
    [
      "a call of a member in a definition whose name is in parentheses twice",
      "struct Board { void setup(); void run(); }; void ((Board::run))() { setup(); }",
      "struct Board { void [setup] ( ) ; void run ( ) ; } ; void ( ( Board :: run ) ) ( ) { [setup] ( ) ; }",
    ],
    [
      "a call of a member in a definition whose name is in parentheses after its class's name",
      "struct Board { void setup(); Board make(); }; Board (Board::make)() { setup(); return {}; }",
      "struct Board { void [setup] ( ) ; Board make ( ) ; } ; Board ( Board :: make ) ( ) { [setup] ( ) ; return { } ; }",
    ],
    [
      "a call of a member in a definition whose name is in parentheses after a decltype's operand",
      "struct Board { void setup(); int count(); }; decltype(0) (Board::count)() { setup(); return 0; }",
      "struct Board { void [setup] ( ) ; int count ( ) ; } ; decltype ( 0 ) ( Board :: count ) ( ) { [setup] ( ) ; return 0 ; }",
    ],
    [
      "a call of a member in a definition whose name is in parentheses in a pointer's to the function it returns",
      "struct Board { void setup(); void (*handler(int pin))(int); }; void (*(Board::handler)(int pin))(int) { setup(); return nullptr; }",
      "struct Board { void [setup] ( ) ; void ( * handler ( int pin ) ) ( int ) ; } ; void ( * ( Board :: handler ) ( int pin ) ) ( int ) { [setup] ( ) ; return nullptr ; }",
    ],
    [
      "a call of a member in a definition whose name is in parentheses with a GNU attribute",
      "struct Board { void setup(); void run(); }; void (__attribute__((cold)) Board::run)() { setup(); }",
      "struct Board { void [setup] ( ) ; void run ( ) ; } ; void ( __attribute__ ( ( cold ) ) Board :: run ) ( ) { [setup] ( ) ; }",
    ],
    [
      "a call of a member in a definition whose name is in parentheses with an attribute after it",
      "struct Board { void setup(); void run(); }; void (Board::run [[gnu::cold]])() { setup(); }",
      "struct Board { void [setup] ( ) ; void run ( ) ; } ; void ( Board :: run [ [ gnu :: cold ] ] ) ( ) { [setup] ( ) ; }",
    ],
    [
      "a call of a member in a definition after a comparison no `>` closes",
      "constexpr int limit = 4; constexpr bool fewer = limit < 2; struct Board { void setup(); void run(); }; void Board::run() { setup(); }",
      "constexpr int limit = 4 ; constexpr bool fewer = limit < 2 ; struct Board { void [setup] ( ) ; void run ( ) ; } ; void Board :: run ( ) { [setup] ( ) ; }",
    ],
    [
      "a call of a member in a definition between a comparison and a later `>`",
      "constexpr int limit = 4; constexpr bool fewer = limit < 2; struct Board { void setup(); void run(); }; void Board::run() { setup(); } constexpr bool more = limit > 2;",
      "constexpr int limit = 4 ; constexpr bool fewer = limit < 2 ; struct Board { void [setup] ( ) ; void run ( ) ; } ; void Board :: run ( ) { [setup] ( ) ; } constexpr bool more = limit > 2 ;",
    ],
    [
      "a call of a member in a definition whose parameter has a braced default argument",
      "struct Board { void setup(); void run(Pins pins); }; void Board::run(Pins pins = {1}) { setup(); }",
      "struct Board { void [setup] ( ) ; void run ( Pins pins ) ; } ; void Board :: run ( Pins pins = { 1 } ) { [setup] ( ) ; }",
    ],
    [
      "a call of a member in a constructor's definition past braced member initializers",
      "struct Board { Board(); void setup(); int rail; int gauge; }; Board::Board() : rail{4}, gauge{2} { setup(); }",
      "struct Board { Board ( ) ; void [setup] ( ) ; int rail ; int gauge ; } ; Board :: Board ( ) : rail { 4 } , gauge { 2 } { [setup] ( ) ; }",
    ],
    [
      "a call of a member in a function-try-block's handler",
      "struct Board { void setup(); void run(); }; void Board::run() try { } catch (...) { setup(); }",
      "struct Board { void [setup] ( ) ; void run ( ) ; } ; void Board :: run ( ) try { } catch ( . . . ) { [setup] ( ) ; }",
    ],
    [
      "a call of a member in a definition after a namespace's body",
      "namespace pins { int count; } struct Board { void setup(); void run(); }; void Board::run() { setup(); }",
      "namespace pins { int count ; } struct Board { void [setup] ( ) ; void run ( ) ; } ; void Board :: run ( ) { [setup] ( ) ; }",
    ],
    [
      "a call of a member in a definition right after a namespace's body",
      "namespace pins { struct Board { void setup(); void run(); }; } void pins::Board::run() { setup(); }",
      "namespace pins { struct Board { void [setup] ( ) ; void run ( ) ; } ; } void pins :: Board :: run ( ) { [setup] ( ) ; }",
    ],
    [
      "a call of a member in a definition in an unnamed namespace whose head has an attribute",
      'namespace __attribute__((visibility("hidden"))) { struct Board { void setup(); void run(); }; void Board::run() { setup(); } }',
      'namespace __attribute__ ( ( visibility ( "hidden" ) ) ) { struct Board { void [setup] ( ) ; void run ( ) ; } ; void Board :: run ( ) { [setup] ( ) ; } }',
    ],
    [
      "a call of a member in a definition after a linkage block",
      'extern "C" { void tick(void); } struct Board { void setup(); void run(); }; void Board::run() { setup(); }',
      'extern "C" { void tick ( void ) ; } struct Board { void [setup] ( ) ; void run ( ) ; } ; void Board :: run ( ) { [setup] ( ) ; }',
    ],
    [
      "a call of a member in a definition after a function's definition",
      "struct Board { void setup(); void run(); }; void tick() { } void Board::run() { setup(); }",
      "struct Board { void [setup] ( ) ; void run ( ) ; } ; void tick ( ) { } void Board :: run ( ) { [setup] ( ) ; }",
    ],
    [
      "a call of a member in a definition after a function's definition whose body ends a statement",
      "struct Board { void setup(); void run(); }; void tick() { int pins = 0; } void Board::run() { setup(); }",
      "struct Board { void [setup] ( ) ; void run ( ) ; } ; void tick ( ) { int pins = 0 ; } void Board :: run ( ) { [setup] ( ) ; }",
    ],
    [
      "a call of a member in a definition after a function-try-block's definition",
      "struct Board { void setup(); void run(); }; void tick() try { } catch (...) { } void Board::run() { setup(); }",
      "struct Board { void [setup] ( ) ; void run ( ) ; } ; void tick ( ) try { } catch ( . . . ) { } void Board :: run ( ) { [setup] ( ) ; }",
    ],
    [
      "a call of a member in a definition after its linkage",
      'struct Board { void setup(); void run(); }; extern "C++" void Board::run() { setup(); }',
      'struct Board { void [setup] ( ) ; void run ( ) ; } ; extern "C++" void Board :: run ( ) { [setup] ( ) ; }',
    ],
    [
      "a call of a member in a definition after its linkage, after a function's definition",
      'struct Board { void setup(); void run(); }; void tick() { } extern "C++" void Board::run() { setup(); }',
      'struct Board { void [setup] ( ) ; void run ( ) ; } ; void tick ( ) { } extern "C++" void Board :: run ( ) { [setup] ( ) ; }',
    ],
    [
      "a call of a member in a definition after an explicit specialization's, whose declarator is unread",
      "struct Board { void setup(); void run(); }; template <class T> void config(T) {} template <> void config<int>(int) {} void Board::run() { setup(); }",
      "struct Board { void [setup] ( ) ; void run ( ) ; } ; template < class T > void config ( T ) { } template < > void config < int > ( int ) { } void Board :: run ( ) { [setup] ( ) ; }",
    ],
    [
      "a call of a member in a definition after a template's whose requires-clause is in parentheses",
      "struct Board { void setup(); void run(); }; template <class T> requires (sizeof(T) > 1) void config(T) {} void Board::run() { setup(); }",
      "struct Board { void [setup] ( ) ; void run ( ) ; } ; template < class T > requires ( sizeof ( T ) > 1 ) void config ( T ) { } void Board :: run ( ) { [setup] ( ) ; }",
    ],
    [
      "a call of a member in a definition after a function-try-block's whose declarator is unread",
      "struct Board { void setup(); void run(); }; template <class T> void config(T) {} template <> void config<int>(int) try { } catch (...) { } void Board::run() { setup(); }",
      "struct Board { void [setup] ( ) ; void run ( ) ; } ; template < class T > void config ( T ) { } template < > void config < int > ( int ) try { } catch ( . . . ) { } void Board :: run ( ) { [setup] ( ) ; }",
    ],
    [
      "a call of a member in a definition whose head starts with an attribute, after an explicit specialization's",
      "struct Board { void setup(); void run(); }; template <class T> void config(T) {} template <> void config<int>(int) {} [[gnu::cold]] void Board::run() { setup(); }",
      "struct Board { void [setup] ( ) ; void run ( ) ; } ; template < class T > void config ( T ) { } template < > void config < int > ( int ) { } [ [ gnu :: cold ] ] void Board :: run ( ) { [setup] ( ) ; }",
    ],
    [
      "a call of a member in a definition whose return type the global scope qualifies, after an explicit specialization's",
      "struct Pin { }; struct Board { void setup(); Pin run(); }; template <class T> void config(T) {} template <> void config<int>(int) {} ::Pin Board::run() { setup(); return {}; }",
      "struct Pin { } ; struct Board { void [setup] ( ) ; Pin run ( ) ; } ; template < class T > void config ( T ) { } template < > void config < int > ( int ) { } :: Pin Board :: run ( ) { [setup] ( ) ; return { } ; }",
    ],
    [
      "a call of a member in a constructor's definition past its braced member initializer, after an explicit specialization's",
      "struct Board { Board(); void setup(); int pins; }; template <class T> void config(T) {} template <> void config<int>(int) {} Board::Board() : pins{1} { setup(); }",
      "struct Board { Board ( ) ; void [setup] ( ) ; int pins ; } ; template < class T > void config ( T ) { } template < > void config < int > ( int ) { } Board :: Board ( ) : pins { 1 } { [setup] ( ) ; }",
    ],
    [
      "a call of a member in a constructor's definition whose member initializers have braces",
      "struct Board { Board(); void setup(); int pins; int leds; }; Board::Board() : pins{1}, leds{2} { setup(); }",
      "struct Board { Board ( ) ; void [setup] ( ) ; int pins ; int leds ; } ; Board :: Board ( ) : pins { 1 } , leds { 2 } { [setup] ( ) ; }",
    ],
    [
      "a call of a member in a definition whose default argument has braces",
      "struct Board { void setup(); void run(int pin); }; void Board::run(int pin = {}) { setup(); }",
      "struct Board { void [setup] ( ) ; void run ( int pin ) ; } ; void Board :: run ( int pin = { } ) { [setup] ( ) ; }",
    ],
    [
      "a call of a member in a definition whose type's template arguments hold a comparison in parentheses",
      "struct Board { void setup(); Rows<(1 < 2)> run(); }; Rows<(1 < 2)> Board::run() { setup(); return {}; }",
      "struct Board { void [setup] ( ) ; Rows < ( 1 < 2 ) > run ( ) ; } ; Rows < ( 1 < 2 ) > Board :: run ( ) { [setup] ( ) ; return { } ; }",
    ],
    [
      "a call of a member in a definition whose type's template arguments hold a `>` in parentheses",
      "struct Board { void setup(); Rows<(2 > 1)> run(); }; Rows<(2 > 1)> Board::run() { setup(); return {}; }",
      "struct Board { void [setup] ( ) ; Rows < ( 2 > 1 ) > run ( ) ; } ; Rows < ( 2 > 1 ) > Board :: run ( ) { [setup] ( ) ; return { } ; }",
    ],
    [
      "a call of a member in a definition after a requires-expression in its template's head",
      "template <class T> struct Board { void setup(); void run(T); }; template <class T> requires requires (T t) { t.x; } void Board<T>::run(T) { setup(); }",
      "template < class T > struct Board { void [setup] ( ) ; void run ( T ) ; } ; template < class T > requires requires ( T t ) { t . x ; } void Board < T > :: run ( T ) { [setup] ( ) ; }",
    ],
  ])("keeps apart %s", (_what, code, expected) => {
    expect(marked(code)).toBe(expected);
  });
});

describe("FrameworkClasses: what a member function's definition outside its class leaves to the reader", () => {
  it.each([
    [
      "a call in a function's definition after a member function's",
      "struct Board { void setup(); void run(); }; void Board::run() { } void tick() { setup(); }",
      "struct Board { void [setup] ( ) ; void run ( ) ; } ; void Board :: run ( ) { } void tick ( ) { setup ( ) ; }",
    ],
    [
      "a call in a lambda's body at namespace scope",
      "struct Board { void setup(); }; auto hook = []() { setup(); };",
      "struct Board { void [setup] ( ) ; } ; auto hook = [ ] ( ) { setup ( ) ; } ;",
    ],
    [
      "a call in a member function's definition in parentheses, of a function its class has no member by",
      "struct Board { void run(); }; void (Board::run)() { setup(); }",
      "struct Board { void run ( ) ; } ; void ( Board :: run ) ( ) { setup ( ) ; }",
    ],
  ])("keeps nothing apart in %s", (_what, code, expected) => {
    expect(marked(code)).toBe(expected);
  });
});

describe("FrameworkClasses: what it leaves to the reader", () => {
  it.each([
    [
      "a friend, which a call's arguments may find",
      "struct Board { friend void setup(Board &board); };",
    ],
    [
      "a friend's parameter",
      "struct Board { friend void attach(int setup); };",
    ],
    [
      "a member function's call of a friend, which is no member",
      "struct Board { friend void setup(); void run() { setup(); } };",
    ],
    [
      "a member function's call of a friend whose name parentheses group, which is no member",
      "struct Board { friend void (setup)(void); void run() { setup(); } };",
    ],
    [
      "a member function's call of a function a static assertion's condition calls",
      "struct Gate { static constexpr bool setup(int) { return true; } }; struct Board { static_assert(Gate::setup(1)); void run() { setup(); } };",
      "struct Gate { static constexpr bool [setup] ( int ) { return true ; } } ; struct Board { static_assert ( Gate :: [setup] ( 1 ) ) ; void run ( ) { setup ( ) ; } } ;",
    ],
    [
      "a call in a member function template's definition whose requires-clause calls another class's member",
      "struct Traits { static constexpr bool check(int) { return true; } void setup(); }; struct Board { template <class T> requires (Traits::check(1)) void run(T); }; template <class T> requires (Traits::check(1)) void Board::run(T) { setup(); }",
      "struct Traits { static constexpr bool check ( int ) { return true ; } void [setup] ( ) ; } ; struct Board { template < class T > requires ( Traits :: check ( 1 ) ) void run ( T ) ; } ; template < class T > requires ( Traits :: check ( 1 ) ) void Board :: run ( T ) { setup ( ) ; }",
    ],
    [
      "a member function's call of a function a conditional explicit's condition calls",
      "struct Gate { static constexpr bool setup(int) { return true; } }; struct Board { explicit(Gate::setup(1)) Board(int) { } void run() { setup(); } };",
      "struct Gate { static constexpr bool [setup] ( int ) { return true ; } } ; struct Board { explicit ( Gate :: [setup] ( 1 ) ) Board ( int ) { } void run ( ) { setup ( ) ; } } ;",
    ],
    [
      "a friend's body",
      "struct Board { void setup(); friend void attach(Board &b) { setup(); } };",
      "struct Board { void [setup] ( ) ; friend void attach ( Board & b ) { setup ( ) ; } } ;",
    ],
    [
      "a member function's call of a function at file scope",
      "struct Board { void run() { setup(); } };",
    ],
    [
      "a call of the function at file scope by its qualified name",
      "struct Board { void setup(); void run() { ::setup(); } };",
      "struct Board { void [setup] ( ) ; void run ( ) { :: setup ( ) ; } } ;",
    ],
    [
      "a call a namespace qualifies",
      "namespace vendor { void setup(); } struct Board { void setup(); void run() { vendor::setup(); } };",
      "namespace vendor { void setup ( ) ; } struct Board { void [setup] ( ) ; void run ( ) { vendor :: setup ( ) ; } } ;",
    ],
    [
      "a name both a class and a namespace have",
      "namespace a { struct Board { static void setup(); }; } namespace Board { void setup(); } void f() { Board::setup(); }",
      "namespace a { struct Board { static void [setup] ( ) ; } ; } namespace Board { void setup ( ) ; } void f ( ) { Board :: setup ( ) ; }",
    ],
    [
      "a call in a template whose base its arguments give",
      "template <class T> struct Base { void setup(); }; template <class T> struct Board : Base<T> { void run() { setup(); } };",
      "template < class T > struct Base { void [setup] ( ) ; } ; template < class T > struct Board : Base < T > { void run ( ) { setup ( ) ; } } ;",
    ],
    [
      "a call in a class whose base the compilation does not define",
      "struct Board : Unknown { void run() { setup(); } };",
    ],
    [
      "a call in a class whose base decltype gives",
      "struct Board : decltype(x) { void run() { setup(); } };",
    ],
    [
      "a call of a member a nested class has",
      "struct Outer { struct Inner { void setup(); }; void run() { setup(); } };",
      "struct Outer { struct Inner { void [setup] ( ) ; } ; void run ( ) { setup ( ) ; } } ;",
    ],
    [
      "a call of a local class's name in another member function, though the body that declares the class keeps its name apart",
      "struct Outer { void a() { struct setup { }; } void b() { setup(); } };",
      "struct Outer { void a ( ) { struct [setup] { } ; } void b ( ) { setup ( ) ; } } ;",
    ],
    [
      "a default argument that calls no member",
      "struct Board { void go(int mode = setup()); };",
    ],
    [
      "a default member initializer that calls no member",
      "struct Board { int mode = setup(); };",
    ],
    [
      "a call in a function's body after a class's qualified call",
      "struct Board { static bool check(int x); }; void run(int x) { if (Board::check(x)) { setup(); } }",
    ],
    [
      "a member function of a class two classes name, where one has no such member",
      "namespace a { struct Board { void setup(); void run(); }; } namespace b { struct Board { void run(); }; } void a::Board::run() { setup(); }",
      "namespace a { struct Board { void [setup] ( ) ; void run ( ) ; } ; } namespace b { struct Board { void run ( ) ; } ; } void a :: Board :: run ( ) { setup ( ) ; }",
    ],
    [
      "an anonymous union's member at file scope",
      "static union { int setup; };",
    ],
    [
      "an anonymous union's member in a body",
      "void go() { union { int setup; }; setup = 1; }",
    ],
    ["an unscoped enumerator at file scope", "enum Mode { setup };"],
    [
      "a name an enumeration declared without its body qualifies",
      "enum class Mode : int; int x = Mode::setup;",
      "enum class Mode : int ; int x = Mode :: [setup] ;",
    ],
    [
      "a class at file scope that a function shares a name with",
      "struct setup { int mode; };",
    ],
    [
      "a name a template's parameter qualifies",
      "template <class T> void run() { T::setup(); }",
    ],
    [
      "a call in the initializer of a static member defined outside its class",
      "struct Board { static int setup; static int loop(); }; int Board::setup(loop());",
      "struct Board { static int [setup] ; static int [loop] ( ) ; } ; int Board :: [setup] ( loop ( ) ) ;",
    ],
    [
      "a member function's call after a using-declaration of the function at file scope",
      "struct Board { void loop(int ticks); void run() { using ::loop; loop(); } };",
      "struct Board { void [loop] ( int ticks ) ; void run ( ) { using :: loop ; loop ( ) ; } } ;",
    ],
    [
      "a member function's call after a declaration of a function in its body",
      "struct Board { void loop(int ticks); void run() { void loop(void); loop(); } };",
      "struct Board { void [loop] ( int ticks ) ; void run ( ) { void loop ( void ) ; loop ( ) ; } } ;",
    ],
    [
      "a member function's call after a declaration in its body of a function that returns a pointer",
      "struct Board { bool setup(); void fire() { Board *setup(); setup(); } };",
      "struct Board { bool [setup] ( ) ; void fire ( ) { Board * setup ( ) ; setup ( ) ; } } ;",
    ],
    [
      "a member function's call after a declaration in its body of a function that returns a reference",
      "struct Board { bool setup(); void fire() { Board &&setup(); setup(); } };",
      "struct Board { bool [setup] ( ) ; void fire ( ) { Board && setup ( ) ; setup ( ) ; } } ;",
    ],
    [
      "a member function's call after a declaration in its body of a function past its attribute",
      "struct Board { bool setup(); void fire() { void setup [[deprecated]] (); setup(); } };",
      "struct Board { bool [setup] ( ) ; void fire ( ) { void setup [ [ deprecated ] ] ( ) ; setup ( ) ; } } ;",
    ],
    [
      "a lambda's call in a file-scope initializer, after a pointer to a member operator",
      "struct Board { void operator()(); void loop(int ticks); }; auto handler = subscribe(&Board::operator(), []() { loop(); });",
      "struct Board { void operator ( ) ( ) ; void [loop] ( int ticks ) ; } ; auto handler = subscribe ( & Board :: operator ( ) , [ ] ( ) { loop ( ) ; } ) ;",
    ],
    [
      "a member function's call after a declaration of a function in parentheses",
      "struct Board { void loop(int ticks); void run() { void ((loop))(void); loop(); } };",
      "struct Board { void [loop] ( int ticks ) ; void run ( ) { void ( ( loop ) ) ( void ) ; loop ( ) ; } } ;",
    ],
    [
      "a member function's call after a declaration of a function in parentheses with an attribute after its name",
      "struct Board { void loop(int ticks); void run() { void (loop [[deprecated]])(void); loop(); } };",
      "struct Board { void [loop] ( int ticks ) ; void run ( ) { void ( loop [ [ deprecated ] ] ) ( void ) ; loop ( ) ; } } ;",
    ],
    [
      "a member function's call after a declaration of a function in parentheses with a GNU attribute",
      "struct Board { void loop(int ticks); void run() { void (__attribute__((cold)) loop)(void); loop(); } };",
      "struct Board { void [loop] ( int ticks ) ; void run ( ) { void ( __attribute__ ( ( cold ) ) loop ) ( void ) ; loop ( ) ; } } ;",
    ],
    [
      "a call after a using-declaration in a member function defined outside its class",
      "struct Board { void loop(int ticks); void run(); }; void Board::run() { using ::loop; loop(); }",
      "struct Board { void [loop] ( int ticks ) ; void run ( ) ; } ; void Board :: run ( ) { using :: loop ; loop ( ) ; }",
    ],
    [
      "a name in a data member's initializer among a template's arguments",
      "struct Board { Hook hook = make<0, loop, 1>(); };",
    ],
    [
      "a call in a class whose base is a type's alias",
      "namespace vendor { struct Base { void loop(int ticks); }; } struct Empty { }; using Base = Empty; struct Board : Base { void run() { loop(); } };",
      "namespace vendor { struct Base { void [loop] ( int ticks ) ; } ; } struct Empty { } ; using Base = Empty ; struct Board : Base { void run ( ) { loop ( ) ; } } ;",
    ],
    [
      "a call in a class whose base is an alias with an attribute",
      "struct Base { void loop(int ticks); }; namespace other { using Base [[deprecated]] = int; } struct Board : Base { void run() { loop(); } };",
      "struct Base { void [loop] ( int ticks ) ; } ; namespace other { using Base [ [ deprecated ] ] = int ; } struct Board : Base { void run ( ) { loop ( ) ; } } ;",
    ],
    [
      "a call in a class whose base a typedef names",
      "namespace vendor { struct Base { void loop(int ticks); }; } struct Empty { }; typedef Empty Base; struct Board : Base { void run() { loop(); } };",
      "namespace vendor { struct Base { void [loop] ( int ticks ) ; } ; } struct Empty { } ; typedef Empty Base ; struct Board : Base { void run ( ) { loop ( ) ; } } ;",
    ],
    [
      "a call in a member function a typedef's name qualifies, though a class elsewhere has that name",
      "struct Real { void setup(int pin); }; typedef Real Alias; namespace vendor { struct Alias { void loop(); }; } void Alias::setup(int pin) { loop(); }",
      "struct Real { void [setup] ( int pin ) ; } ; typedef Real Alias ; namespace vendor { struct Alias { void [loop] ( ) ; } ; } void Alias :: [setup] ( int pin ) { loop ( ) ; }",
    ],
    [
      "a call in a template whose base is its parameter",
      "struct Base { void loop(int ticks); }; template <class Base> struct Board : Base { void run() { loop(); } };",
      "struct Base { void [loop] ( int ticks ) ; } ; template < class Base > struct Board : Base { void run ( ) { loop ( ) ; } } ;",
    ],
    [
      "a call in a template whose base its parameter qualifies",
      "struct Inner { void loop(int ticks); }; template <class T> struct Board : T::Inner { void run() { loop(); } };",
      "struct Inner { void [loop] ( int ticks ) ; } ; template < class T > struct Board : T :: Inner { void run ( ) { loop ( ) ; } } ;",
    ],
    [
      "a member function's call of a name only a scoped enumeration in its class gives",
      "struct Board { enum class Mode { setup }; void run() { setup(); } };",
      "struct Board { enum class Mode { [setup] } ; void run ( ) { setup ( ) ; } } ;",
    ],
    [
      "an object after an opaque scoped enumeration's declaration, which has no enumerators",
      "enum class Mode : int; int pins, setup;",
    ],
    [
      "a call after a local whose type is a class's",
      "struct Board { int pins; }; void run() { Board board; setup(); }",
    ],
    [
      "a call in a class whose base a template's arguments qualify",
      "struct Inner { void loop(int ticks); }; struct Board : Pick<int>::Inner { void run() { loop(); } };",
      "struct Inner { void [loop] ( int ticks ) ; } ; struct Board : Pick < int > :: Inner { void run ( ) { loop ( ) ; } } ;",
    ],
  ])("leaves %s", (_what, code, expected?: string) => {
    expect(marked(code)).toBe(expected ?? CompilationTokensSpaced(code));
  });

  it("reads bases that name each other to an end", () => {
    expect(
      marked(
        "struct A : B { void setup(); }; struct B : A { void run() { setup(); } };",
      ),
    ).toBe(
      "struct A : B { void [setup] ( ) ; } ; struct B : A { void run ( ) { [setup] ( ) ; } } ;",
    );
  });
});

/** `code`'s tokens, spaced, none kept apart */
function CompilationTokensSpaced(code: string): string {
  return [...CompilationTokens.of(code, "unit.cpp", false)]
    .map((token) => token.text)
    .join(" ");
}

describe("FrameworkClasses: the names it proves name no array", () => {
  /** `code`, read as C++, as its classes' reader reads it */
  function readingOf(code: string): IFrameworkClassReading {
    const tokens = CompilationTokens.of(code, "unit.cpp", false);
    return FrameworkClasses.read(tokens, () => false);
  }

  /** `names`, in order */
  function inOrder(names: ReadonlySet<string>): string[] {
    return [...names].sort((first, second) => first.localeCompare(second));
  }

  /** The names `code`, read as C++, proves name no array where a use at file scope spells one alone, in order */
  function provenNoArray(code: string): string[] {
    return inOrder(readingOf(code).namesProvenNoArray);
  }

  it.each([
    [
      "a typedef of a fundamental type",
      "typedef unsigned int count_t;",
      ["count_t"],
    ],
    [
      "a typedef of a fundamental type, before an attribute after its name",
      "typedef unsigned int count_t __attribute__((aligned(4)));",
      ["count_t"],
    ],
    [
      "a typedef of a name proven to name no array",
      "typedef unsigned int base_t; typedef base_t count_t;",
      ["base_t", "count_t"],
    ],
    [
      "an alias of a fundamental type",
      "using count_t = unsigned int;",
      ["count_t"],
    ],
    ["a class whose body it has", "struct Board { int pin; };", ["Board"]],
    ["an enumeration", "enum Shade { LIGHT };", ["Shade"]],
    [
      "a typedef of an unnamed enumeration's body, as cnx generates one",
      "typedef enum { LIGHT } Shade;",
      ["Shade"],
    ],
    [
      "a typedef of an unnamed structure's body, as a C library's header has one",
      "typedef struct { int pin; } Board;",
      ["Board"],
    ],
    [
      "each of a typedef's declarators, a pointer after a value",
      "typedef int count_t, *pointer_t;",
      ["count_t", "pointer_t"],
    ],
    [
      "a typedef of a pointer to a function, as a callback's is",
      "typedef void (*Notify)(int);",
      ["Notify"],
    ],
    [
      "an alias of a pointer to a function",
      "using Notify = void (*)(int);",
      ["Notify"],
    ],
    [
      "a later name a typedef gives the type before the first",
      "typedef unsigned int Alternate, Count;",
      ["Alternate", "Count"],
    ],
    [
      "a class, but not a typedef of a template's parameter in it, which may be any type",
      "template <class T> struct Box { typedef T item_t; };",
      ["Box"],
    ],
    ["no typedef of an array", "typedef unsigned int Pins[4];", []],
    ["no alias of an array", "using Pins = unsigned int[4];", []],
    [
      "no typedef of an array's typedef",
      "typedef unsigned int Pins[4]; typedef Pins Row;",
      [],
    ],
    [
      "no typedef of a type the compilation does not name, as `__builtin_va_list` is an array on some targets",
      "typedef __builtin_va_list list_t;",
      [],
    ],
    ["a typedef of a pointer", "typedef char *text_t;", ["text_t"]],
    [
      "a typedef whose specifiers come before its word",
      "unsigned int typedef count_t;",
      ["count_t"],
    ],
    [
      "a typedef whose class's key and qualified name come before its word, though another namespace gives the name an array",
      "namespace vendor { struct Item { int pin; }; } namespace other { using Item = unsigned int[4]; } struct vendor::Item typedef Alias;",
      ["Alias", "Item"],
    ],
    [
      "a typedef after a word that marks a GNU extension, as a C library's header has one",
      "__extension__ typedef unsigned long long count_t;",
      ["count_t"],
    ],
    [
      "no typedef of an array whose specifiers come before its word, though a class elsewhere has its name",
      "namespace shop { struct Pins { int pin; }; } unsigned int typedef Pins[4];",
      [],
    ],
    ["a typedef of a function", "typedef void handler_t(int);", ["handler_t"]],
    ["no typedef of an array of pointers", "typedef int *Pointers[4];", []],
    [
      "no typedef whose declarator is not read here, though a class elsewhere has its name",
      "namespace shop { struct Pins { int pin; }; } typedef unsigned int (Pins)[4];",
      [],
    ],
    [
      "no name given two types, one an array",
      "namespace one { typedef int Pins; } namespace two { typedef int Pins[4]; }",
      [],
    ],
    [
      "no names whose types are spelled by each other",
      "typedef count_t base_t; typedef base_t count_t;",
      [],
    ],
    [
      "no alias of an alias template's instance, which may be an array",
      "template <class T, int N> using Row = T[N]; using Pins = Row<int, 4>;",
      [],
    ],
    [
      "no alias of a type's operand, which may be an array",
      "int wired[4]; using Pins = decltype(wired);",
      [],
    ],
  ])("proves %s", (_what, code, expected) => {
    expect(provenNoArray(code)).toEqual(expected);
  });

  it.each([
    [
      "a type at file scope, though a namespace gives its name an array",
      "typedef unsigned int count_t; namespace vendor { using count_t = unsigned int[4]; }",
      ["count_t"],
      [],
    ],
    [
      "no type a using-directive may bring to file scope, by its namespace's name",
      "typedef unsigned int count_t; namespace vendor { using count_t = unsigned int[4]; } using namespace vendor;",
      [],
      [],
    ],
    [
      "no type a using-directive may bring to file scope, by the name of a namespace around its own",
      "typedef unsigned int count_t; namespace outer { namespace vendor { typedef unsigned int count_t[4]; } } using namespace outer;",
      [],
      [],
    ],
    [
      "no type a using-directive may bring to file scope, by a qualified name",
      "typedef unsigned int count_t; namespace outer { namespace vendor { typedef unsigned int count_t[4]; } } using namespace outer::vendor;",
      [],
      [],
    ],
    [
      "no type a using-directive may bring to file scope, by a name the global scope's :: qualifies",
      "typedef unsigned int count_t; namespace vendor { using count_t = unsigned int[4]; } using namespace ::vendor;",
      [],
      [],
    ],
    [
      "no type a using-declaration of its name may bring to file scope",
      "typedef unsigned int count_t; namespace vendor { using count_t = unsigned int[4]; } namespace user { using vendor::count_t; }",
      [],
      [],
    ],
    [
      "a type a using-declaration by `::` alone names at file scope, which brings no namespace's",
      "typedef unsigned int count_t; namespace vendor { using count_t = unsigned int[4]; } namespace std { using ::count_t; }",
      ["count_t"],
      [],
    ],
    [
      "no type a namespace hides, where an alias may let a using-directive name any namespace",
      "typedef unsigned int count_t; namespace vendor { using count_t = unsigned int[4]; } namespace v = vendor;",
      [],
      [],
    ],
    [
      "no type an inline namespace gives, which is at file scope",
      "typedef unsigned int count_t; inline namespace v1 { typedef unsigned int count_t[4]; }",
      [],
      [],
    ],
    [
      "no type an unnamed namespace gives, which is at file scope",
      "namespace { typedef unsigned int count_t[4]; } typedef unsigned int count_t;",
      [],
      [],
    ],
    [
      "a type a linkage block gives, which is at file scope",
      'extern "C" { typedef unsigned int count_t; }',
      ["count_t"],
      ["count_t"],
    ],
    [
      "a type at file scope, though an inline namespace in a named one gives its name an array",
      "typedef unsigned int count_t; namespace vendor::inline v1 { typedef unsigned int count_t[4]; }",
      ["count_t"],
      [],
    ],
    [
      "no type an inline namespace gives in a definition that reopens it without the word",
      "typedef unsigned int count_t; inline namespace abi {} namespace abi { typedef unsigned int count_t[4]; }",
      [],
      [],
    ],
    [
      "no type an inline namespace gives in a definition that reopens it by the names of the inline ones around it",
      "typedef unsigned int count_t; inline namespace v1 { inline namespace v2 { inline namespace abi {} } } namespace v1::v2::abi { typedef unsigned int count_t[4]; }",
      [],
      [],
    ],
    [
      "a type at file scope, though a namespace that is not inline gives its name an array in a definition that reopens it",
      "typedef unsigned int count_t; namespace abi {} namespace abi { typedef unsigned int count_t[4]; }",
      ["count_t"],
      [],
    ],
    [
      "no type an inline namespace gives whose head names it first, though another name follows",
      "typedef unsigned int count_t; inline namespace vendor {} namespace vendor::inline v1 { typedef unsigned int count_t[4]; }",
      [],
      [],
    ],
    [
      "no type an inline namespace gives in a definition at file scope that reopens it, though another inline namespace holds it",
      "typedef unsigned int count_t; inline namespace v1 { inline namespace abi {} } namespace abi { typedef unsigned int count_t[4]; }",
      [],
      [],
    ],
    [
      "no type an inline namespace gives in a definition at file scope that reopens it, though an inline unnamed namespace holds it",
      "typedef unsigned int count_t; inline namespace { inline namespace abi {} } namespace abi { typedef unsigned int count_t[4]; }",
      [],
      [],
    ],
    [
      "a type at file scope, though an inline namespace holds a namespace that is not inline, which a definition at file scope reopens",
      "typedef unsigned int count_t; inline namespace v1 { namespace abi {} } namespace abi { typedef unsigned int count_t[4]; }",
      ["count_t"],
      [],
    ],
    [
      "a type at file scope, though a named namespace holds an inline one by the name a definition at file scope gives",
      "typedef unsigned int count_t; namespace vendor { inline namespace abi {} } namespace abi { typedef unsigned int count_t[4]; }",
      ["count_t"],
      [],
    ],
    [
      "a type at file scope, though a namespace in an inline one has the name an inline namespace in another namespace has",
      "typedef unsigned int count_t; namespace vendor { inline namespace abi {} } inline namespace other { namespace abi { typedef unsigned int count_t[4]; } }",
      ["count_t"],
      [],
    ],
    [
      "a type at file scope, though an unnamed namespace holds an inline one by the name a definition at file scope gives",
      "typedef unsigned int count_t; namespace { inline namespace abi {} } namespace abi { typedef unsigned int count_t[4]; }",
      ["count_t"],
      [],
    ],
    [
      "no type an inline namespace defined in a linkage block gives, in a definition that reopens it outside the block",
      'typedef unsigned int count_t; extern "C++" { inline namespace abi {} } namespace abi { typedef unsigned int count_t[4]; }',
      [],
      [],
    ],
    [
      "no type an unnamed namespace in an inline one gives, which is at file scope",
      "typedef unsigned int count_t; inline namespace v1 { namespace { typedef unsigned int count_t[4]; } }",
      [],
      [],
    ],
    [
      "no type an inline namespace whose head has attributes gives, in a definition that reopens it",
      'typedef unsigned int count_t; inline namespace [[deprecated]] abi __attribute__((visibility("default"))) {} namespace abi { typedef unsigned int count_t[4]; }',
      [],
      [],
    ],
    [
      "a type at file scope, though a namespace whose head has attributes gives its name an array",
      'typedef unsigned int count_t; namespace [[deprecated]] vendor __attribute__((visibility("default"))) { typedef unsigned int count_t[4]; }',
      ["count_t"],
      [],
    ],
    [
      "a type at file scope, though a using-declaration brings a name a namespace has",
      "typedef unsigned int count_t; namespace vendor { using count_t = unsigned int[4]; } namespace user { using shop::vendor; }",
      ["count_t"],
      [],
    ],
    [
      "no typedef at file scope after a class's body, though a class elsewhere has its name",
      "namespace shop { struct Pins { int pin; }; } struct Box { int pin; }; typedef unsigned int Pins[4];",
      ["Box"],
      ["Box"],
    ],
    [
      "a type at file scope, though a class gives a member its name",
      "typedef unsigned int count_t; struct Box { typedef unsigned int count_t[4]; };",
      ["Box", "count_t"],
      ["Box"],
    ],
    [
      "a type at file scope, though a template gives a parameter its name",
      "typedef unsigned int count_t; template <class count_t> struct Box {};",
      ["Box", "count_t"],
      ["Box"],
    ],
    [
      "a typedef at file scope of the type a use there finds, though a namespace gives its name an array",
      "namespace vendor { typedef unsigned int base_t[4]; } typedef unsigned int base_t; typedef base_t count_t;",
      ["base_t", "count_t"],
      ["count_t"],
    ],
    [
      "no typedef in a namespace of a name another namespace gives an array, a use in a namespace finding any",
      "typedef unsigned int base_t; namespace other { typedef unsigned int base_t[4]; } namespace vendor { typedef base_t count_t; } using namespace vendor;",
      ["base_t"],
      [],
    ],
    [
      "a type after a template's explicit instantiation, which opens no parameters",
      "template <class T> struct Box {}; template struct Box<int>; typedef unsigned int count_t;",
      ["Box", "count_t"],
      ["Box", "count_t"],
    ],
    [
      "no typedef at file scope of a qualified name, a qualifier finding a type in any scope",
      "typedef unsigned int count_t; namespace vendor { typedef unsigned int count_t[4]; } typedef vendor::count_t level_t;",
      ["count_t"],
      [],
    ],
  ])(
    "proves where a use at file scope spells a name alone, and where a qualifier qualifies one, %s",
    (_what, code, alone, qualified) => {
      const reading = readingOf(code);
      expect({
        alone: inOrder(reading.namesProvenNoArray),
        qualified: inOrder(reading.qualifiedNamesProvenNoArray),
      }).toEqual({ alone, qualified });
    },
  );
});
