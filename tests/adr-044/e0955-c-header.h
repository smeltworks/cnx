#ifndef E0955_C_HEADER_H
#define E0955_C_HEADER_H

#include <stdbool.h>
#include <stdint.h>

/* Header types that are not integers, or that cnx does not read as one */
typedef uint8_t *byte_pointer_t;
typedef struct {
    int32_t a;
} pair_t;
typedef float real_t;
typedef bool flag_t;
typedef char plain_char_t;
#define VENDOR_INT unsigned short
typedef VENDOR_INT vendor_count_t;
#define VENDOR_BYTE unsigned char

#endif
