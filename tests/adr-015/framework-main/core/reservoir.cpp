// The entry's condition makes a Valve from notches and then calls impound():
// no `;` ends a condition, so it declares nothing, and its comma is an
// operator's, after which the call runs; spill() then runs again and again
struct Valve {
    Valve(int notches) { (void)notches; }
};

bool impound(void);
void spill(void);

int reservoirEntry(void)
{
    int notches = 3;
    if (Valve(notches), impound()) {
        for (;;) {
            spill();
        }
    }
    return 0;
}
