#ifndef TAKE_OVERLOADS_H
#define TAKE_OVERLOADS_H
#include <stdint.h>
/* Overloads, which only C++ compiles: cnx reads the header as C, since
   nothing in it is C++ syntax, and a C++ run takes each parameter list as an
   overload (#2780) */
typedef uint8_t (*Callback)(int32_t code, const char *text);
uint8_t picked(char *text);
uint8_t picked(int32_t code, const char *text);
uint8_t none(char *text);
uint8_t none(int32_t code, char *text);
void take_callback(Callback callback);
#endif
