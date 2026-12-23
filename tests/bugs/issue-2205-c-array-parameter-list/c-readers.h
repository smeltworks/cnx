#ifndef C_READERS_H
#define C_READERS_H
#include <stdint.h>
#include <string.h>
/* C passes each list as a pointer to its first element */
static inline uint8_t c_third(const uint8_t buf[4]) {
    return buf[2];
}
static inline uint8_t c_corner(const uint8_t grid[2][2]) {
    return grid[1][1];
}
static inline uint8_t c_initial(const uint8_t text[6]) {
    return text[0];
}
/* A `char` array is the `char*` C reads text through */
static inline uint32_t c_label_length(const char name[8]) {
    return (uint32_t) strlen(name);
}
static inline uint32_t c_total_length(const char *const names[2]) {
    return (uint32_t) (strlen(names[0]) + strlen(names[1]));
}
#endif
