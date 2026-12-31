#ifndef HEADER_ENUM_SUBSCRIPT_H
#define HEADER_ENUM_SUBSCRIPT_H

#include <stdint.h>

typedef enum {
  TM_OFF,
  TM_ON,
  TM_AUTO
} tmode_t;

enum mode {
  MODE_A,
  MODE_B,
  MODE_C
};

extern enum mode hmode;
extern enum {
  ANON_A,
  ANON_B
} anon_mode;

struct packed {
  enum mode m : 3;
  unsigned n : 4;
};

extern struct packed pk;
extern uint32_t header_count;
extern int32_t header_signed;

#endif
