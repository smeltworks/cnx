#ifndef ENUM_FIELD_FOREIGN_SOURCE_H
#define ENUM_FIELD_FOREIGN_SOURCE_H

/* A C function and a C variable of the cnx bitmap Control, each holding 3 in
   its MODE field, which is no member of Mode. The including file declares
   Control before it includes this header. */
static inline Control readControl(void) { return 0x03; }
static Control foreignControl = 0x03;

#endif
