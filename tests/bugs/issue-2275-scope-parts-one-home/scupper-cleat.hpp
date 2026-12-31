#ifndef SCUPPER_CLEAT_HPP
#define SCUPPER_CLEAT_HPP

#include <stdint.h>

/* #2275 helper: a class built from two values. */
class ScupperCleat {
public:
    ScupperCleat(uint32_t turns, uint32_t slack) : total(turns + slack) {}
    uint32_t get() const { return total; }

private:
    uint32_t total;
};

#endif
