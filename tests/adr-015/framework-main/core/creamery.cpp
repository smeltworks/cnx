// The entry calls whip(), and then loops while `épais && ripen()` holds:
// no declaration gives `épais`, whose name holds a character outside the
// basic set, a type, so the `&&` is an operator, and the condition calls
// ripen()
void whip();
bool ripen();

static bool épais;

void creameryEntry()
{
    whip();
    for (; épais && ripen();) {
    }
}
