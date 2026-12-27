// #1609: C++ classes with an operator[] of their own. An Address converts to
// an integer too, as an Arduino IPAddress does, so a bit read of one compiles.
#ifndef ADDRESS_HPP
#define ADDRESS_HPP

#include <stdint.h>

class Address {
public:
  Address() : count(4), octets{10, 20, 30, 40} {}

  operator uint32_t() const { return 0xFFFFFFFFUL; }
  uint8_t operator[](int index) const { return octets[index]; }
  uint8_t &operator[](int index) { return octets[index]; }

  uint32_t count;

private:
  uint8_t octets[4];
};

namespace net {

class Frame {
public:
  Frame() : size(4), bytes{50, 60, 70, 80} {}

  uint8_t operator[](int index) const { return bytes[index]; }
  uint8_t &operator[](int index) { return bytes[index]; }

  uint32_t size;

private:
  uint8_t bytes[4];
};

} // namespace net

static inline Address make_address() { return Address(); }

static inline Address *find_address() {
  static Address held;
  return &held;
}

#endif
