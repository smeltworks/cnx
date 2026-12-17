#ifndef HEADER_BIT_FIELD_WIDTH_UNREAD_H
#define HEADER_BIT_FIELD_WIDTH_UNREAD_H

#include <stdint.h>

#define MODE_BITS 3
#define LATE_BITS 3

typedef struct {
    uint32_t mode : MODE_BITS;
    uint32_t sized : sizeof(uint8_t);
    uint32_t late : LATE_BITS;
    uint32_t rest : 10;
} UReg;

/* C read `late` as 3 bits; cnx sees only the final 8 */
#undef LATE_BITS
#define LATE_BITS 8

#endif
