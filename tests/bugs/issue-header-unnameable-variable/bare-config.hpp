// No include guard, on purpose: a header that includes this one and is
// included beside it defines Bare::Config twice.
#include <stdint.h>

namespace Bare {
struct Config {
    uint32_t rate;
};
}
