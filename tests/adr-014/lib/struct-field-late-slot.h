/* Helper (not a test): structs whose members' names
   struct-field-late-slot-macro.h's macros define, one before its struct and
   one after (Devin, #2746) */
#ifndef STRUCT_FIELD_LATE_SLOT_H
#define STRUCT_FIELD_LATE_SLOT_H

#include <stdint.h>

#define EARLY_SLOT early[4]
typedef struct {
    uint8_t EARLY_SLOT;
    uint8_t marker;
} EarlyPacket;

typedef struct {
    uint8_t LATE_SLOT;
    uint8_t marker;
} LatePacket;

#endif
