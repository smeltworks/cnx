import { describe, expect, it } from "vitest";

import CompilationTokens from "../CompilationTokens";
import FrameworkClasses from "../FrameworkClasses";

/** The program's functions in these tests */
const NAMES = new Set(["setup", "loop"]);

/** `code`, read as C++, its tokens spaced, each name kept apart in brackets */
function marked(code: string): string {
  const tokens = CompilationTokens.of(code, "unit.cpp", false);
  const apart = FrameworkClasses.apartIn(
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
  ])("keeps apart %s", (_what, code, expected) => {
    expect(marked(code)).toBe(expected);
  });
});

describe("FrameworkClasses: what a member function's body keeps apart", () => {
  it.each([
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
      "a local",
      "struct Board { void run() { int setup = 0; setup++; } };",
      "struct Board { void run ( ) { int [setup] = 0 ; [setup] + + ; } } ;",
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
  ])("keeps apart %s", (_what, code, expected) => {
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
      "a call of a local class's name in another member function",
      "struct Outer { void a() { struct setup { }; } void b() { setup(); } };",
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
