#ifndef CPP_TYPEDEF_HPP
#define CPP_TYPEDEF_HPP

#include <stdint.h>

typedef uint8_t TopByte;

namespace Sensor {
typedef uint16_t Count;
namespace Raw {
typedef uint8_t Level;
}
}

#endif
