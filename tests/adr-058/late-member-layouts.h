/* Helper (not a test): structs whose members' names another header's
   macros define, included after it or before it (Devin, #2746) */
#ifndef LATE_MEMBER_LAYOUTS_H
#define LATE_MEMBER_LAYOUTS_H

#include <stdint.h>

typedef struct {
    uint8_t PACKET_SLOT;
} LatePacket;

typedef struct {
    uint8_t PACKET_TAG;
    uint8_t pad;
} LateTagged;

#endif
