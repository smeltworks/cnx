// #1609: members a C++ class has that cnx lists no type for: a base class's,
// one whose type `auto` leaves to the compiler, and a member template's.
#ifndef COUNTER_HPP
#define COUNTER_HPP

#include <stdint.h>

class Base {
public:
  Base() : step(3) {}

  uint32_t inherited() const { return 7; }

  uint32_t step;
};

class Counter : public Base {
public:
  Counter() : count(5) {}

  uint32_t listed() const { return count; }
  auto deduced() const { return static_cast<uint32_t>(count + 1); }
  template <typename T> T same(T value) const { return value; }

  uint32_t count;
};

// No data of its own, so cnx lists no field of it either
class Plain : public Base {
public:
  uint32_t listed() const { return 9; }
};

#endif
