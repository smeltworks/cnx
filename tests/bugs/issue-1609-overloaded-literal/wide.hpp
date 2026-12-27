#ifndef ISSUE_1609_WIDE_HPP
#define ISSUE_1609_WIDE_HPP

#include <stdint.h>

inline uint32_t widest(unsigned long) { return 1U; }
inline uint32_t widest(long) { return 2U; }
inline uint32_t widest(int) { return 3U; }

#endif
