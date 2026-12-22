// Declares the program's solder() by pins_t, the array the namespace abi
// names. abi is inline, though the definition that names pins_t reopens it
// without the word, so a use at file scope finds pins_t. It declares
// solder() again with pins_t const, which qualifies its elements: C++ reads
// the two as overloads, either of which a call may reach. The class the
// namespace shop names alike is no type a use at file scope finds. Then
// calls solder(), and then probe() again and again
inline namespace abi {
}

namespace abi {
using pins_t = unsigned int[4];
}

namespace shop {
struct pins_t {
    unsigned int pin;
};
}

void solder(pins_t pins);
void solder(const pins_t pins);
void probe(void);

int solderingEntry(void)
{
    static unsigned int pins[4];
    solder(pins);
    for (;;) {
        probe();
    }
    return 0;
}
