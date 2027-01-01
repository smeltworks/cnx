#ifndef CALLBACK_OVERLOADS_UNPICKED_HPP
#define CALLBACK_OVERLOADS_UNPICKED_HPP
#include <stdint.h>
/* A namespace is C++ syntax, so cnx reads this header as C++, and reads no
   function type from it */
namespace overloads_unpicked {
const uint64_t FIRST = 1U;
}
uint64_t overloads_unpicked_cpp_shared(void);
uint64_t overloads_unpicked_cpp_shared(int which);
uint64_t overloads_unpicked_cpp_single(void);
/* A pointer to a function, which cnx reads no function type of either */
typedef uint64_t (*overloads_unpicked_cpp_hook_t)(void);
extern overloads_unpicked_cpp_hook_t overloads_unpicked_cpp_hook;
#endif
