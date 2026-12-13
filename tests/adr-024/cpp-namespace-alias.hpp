#ifndef CPP_NAMESPACE_ALIAS_HPP
#define CPP_NAMESPACE_ALIAS_HPP

#include <stdint.h>

namespace Vendor {
using Word = uint16_t;
namespace Inner {
using Byte = uint8_t;
}
}

#endif
