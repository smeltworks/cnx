#ifndef CALLBACK_OVERLOADS_PICKED_CPP_HEADER_HPP
#define CALLBACK_OVERLOADS_PICKED_CPP_HEADER_HPP
#include <stdint.h>
/* A namespace is C++ syntax, so cnx reads this header as C++, and reads no
   function type from it: only that two functions share a name */
namespace overloads_cpp_header {
const uint64_t FIRST = 1U;
}
uint64_t overloads_cpp_header_first(void);
uint64_t overloads_cpp_header_first(int which);
/* One function, and one declared twice: neither is an overload set */
uint64_t overloads_cpp_header_single(void);
uint64_t overloads_cpp_header_twice(void);
uint64_t overloads_cpp_header_twice(void);
/* A struct whose field points to a function. cnx reads no type of the
   field, so what lands in it is C++'s to judge */
typedef uint64_t (*overloads_cpp_header_hook_t)(void);
struct overloads_cpp_header_holder_t {
    overloads_cpp_header_hook_t slot;
};
extern overloads_cpp_header_holder_t overloads_cpp_header_holder;
uint64_t overloads_cpp_header_held(void);
#endif
