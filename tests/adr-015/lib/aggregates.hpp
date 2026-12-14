/* ADR-015: C++ structs and classes, by what defines them. Agg is an
   aggregate, whose fields define it; each other is defined by its
   construction. */
#ifndef ADR015_AGGREGATES_HPP
#define ADR015_AGGREGATES_HPP
#include <stdint.h>
struct Agg {
    int32_t a;
    int32_t b;
    int32_t size() const { return 2; }
    void reset() { a = 0; b = 0; }
    static const int32_t LIMIT = 4;
};
/* A default member initializer gives its field a value, in either form */
struct Defaults {
    int32_t a;
    int32_t b = 7;
    int32_t c{8};
};
struct Built {
    int32_t a;
    int32_t b;
    Built() : a(0), b(0) {}
};
struct Base {
    int32_t a;
};
struct Derived : Base {
    int32_t b;
};
struct Labelled {
public:
    int32_t a;
private:
    int32_t b;
};
class Hidden {
    int32_t a;
public:
    int32_t b;
};
/* A union's members share one storage, so a write of one defines it */
union Either {
    uint8_t narrow;
    uint16_t wide;
};
struct Holder {
    Either either;
    int32_t n;
};
#endif
