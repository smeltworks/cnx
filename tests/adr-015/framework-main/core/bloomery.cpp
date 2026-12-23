// The entry compares an allocation function's address, as
// `tapper == &Ladle::operator new && (blast(), true)` does: the name ends
// at its word `new`, so `&&` makes an operation, and its right operand,
// which calls blast(), runs only where the comparison holds; then the
// entry calls skim()
#include <cstddef>

void blast(void);
void skim(void);

struct Ladle {
    static void *operator new(std::size_t size);
};

static void *(*tapper)(std::size_t);
static bool tapped;

void bloomeryEntry(void)
{
    tapped = tapper == &Ladle::operator new && (blast(), true);
    skim();
}
