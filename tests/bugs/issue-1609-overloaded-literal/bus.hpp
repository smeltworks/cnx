#ifndef ISSUE_1609_BUS_HPP
#define ISSUE_1609_BUS_HPP

#include <stdint.h>

/* As Arduino's TwoWire: each overload answers which one a call reached */
class Bus {
  public:
    int begin(uint8_t address) { return 100 + address; }
    int begin(int address) { return 200 + address; }

    /* CONTROL: an overload takes the suffixed literal exactly */
    int speed(unsigned int hertz) { return hertz == 9U ? 300 : 0; }
    int speed(int divider) { return 400 + divider; }

    /* CONTROL: one function, whose parameter the literal is written for */
    int open(uint8_t port) { return 500 + port; }
};

inline int pick(uint8_t value) { return 600 + value; }
inline int pick(int value) { return 700 + value; }

#endif
