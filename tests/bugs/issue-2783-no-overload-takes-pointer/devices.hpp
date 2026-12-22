#ifndef DEVICES_HPP
#define DEVICES_HPP
#include <cstdint>

/* #2783: pick is overloaded for a Widget and a Dev, and nothing takes a
   Gadget */
typedef struct Dev Dev;
typedef struct Widget Widget;
typedef struct Gadget Gadget;

Dev *dev_open(void);
Gadget *gadget_open(void);
int32_t pick(Widget *widget);
int32_t pick(Dev *dev);

#endif
