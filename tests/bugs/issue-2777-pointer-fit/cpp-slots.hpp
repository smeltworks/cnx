#ifndef CPP_SLOTS_HPP
#define CPP_SLOTS_HPP
#include <cstdint>

/* #2777: a C++ header that names its structs through typedefs, as a C one
   does */
typedef struct Widget Widget;
typedef struct Gadget Gadget;

Gadget *gadget_open(void);
int32_t take_gadget(Gadget *gadget);
int32_t take_widget(Widget *widget);

#endif
