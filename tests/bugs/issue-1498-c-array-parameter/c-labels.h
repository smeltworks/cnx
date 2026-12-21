#ifndef C_LABELS_H
#define C_LABELS_H
#include <stdint.h>
#include <string.h>
/* C may access as many bytes through a `char` array parameter as its size */
static inline uint32_t c_label_length(const char name[16]) {
    return (uint32_t) strlen(name);
}
static inline void c_fill_name(char name[8]) {
    name[0] = 'Z';
}
#endif
