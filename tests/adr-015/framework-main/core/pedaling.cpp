// Declares the program's pedal() by Cranks, the array an alias names of
// pointers to member functions of Gear<1>, a template's instance, and again
// with Cranks const, which qualifies its elements: C++ reads the two as
// overloads, either of which a call may reach. Then calls pedal(), and then
// coast() again and again
template <int Teeth>
struct Gear {
    void turn(int strokes) { (void)strokes; }
};

using Cranks = void (Gear<1>::*[4])(int);

void pedal(Cranks cranks);
void pedal(const Cranks cranks);
void coast(void);

int pedalingEntry(void)
{
    static Cranks cranks;
    pedal(cranks);
    for (;;) {
        coast();
    }
    return 0;
}
