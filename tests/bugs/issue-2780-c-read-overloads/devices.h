#ifndef DEVICES_H
#define DEVICES_H
#include <stdint.h>

/* #2780: nothing here is C++ syntax, so cnx reads it as C; a C++ run
   compiles it as C++, where pick is an overload set */
typedef struct Dev Dev;
typedef struct Widget Widget;

Dev *dev_open(void);
int32_t pick(Widget *widget);
int32_t pick(Dev *dev);

#endif
