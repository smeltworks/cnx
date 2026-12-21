#ifndef C_NAMES_H
#define C_NAMES_H
#include <stdint.h>
/* Each writes or reads an array of C strings; C reads `T x[2]` as `T *x` */
void fill_names(const char *names[2]);
uint32_t count_names(const char *const names[2]);
void upper_names(char *const names[2]);
#endif
