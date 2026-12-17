/* Helper (not a test): one header that defines a member's macro before its
   struct, and another's after its struct (Devin, #2746) */
#ifndef LATE_MEMBER_ONE_H
#define LATE_MEMBER_ONE_H

#include <stdint.h>

#define EARLY_SLOT early[4]
typedef struct {
    uint8_t EARLY_SLOT;
} EarlyInOne;

typedef struct {
    uint8_t LATE_SLOT;
} LateInOne;
#define LATE_SLOT late[2]

/* A macro whose expansion holds its own name: in force or not, the compiled
   text names SELF_SLOT once */
#define SELF_SLOT SELF_SLOT[4]
typedef struct {
    uint8_t SELF_SLOT;
} SelfInOne;

#endif
