// A constructor of the class Wagon names the base it initializes
// Axle::Hub, a class the class Axle nests, and then calls haul(). Axle has
// a member haul() of its own, but Axle is no base of Wagon's, so the call is
// the program's haul(), which runs when the static wagon is built, before
// the entry calls couple() and then haul() again and again
void couple(void);
void haul(void);

struct Axle {
    void haul(void) {}
    struct Hub {
        explicit Hub(int spokes) { (void)spokes; }
    };
};

struct Wagon : Axle::Hub {
    Wagon(void);
};

Wagon::Wagon(void) : Axle::Hub(4)
{
    haul();
}

static Wagon wagon;

int couplingEntry(void)
{
    couple();
    for (;;) {
        haul();
    }
    return 0;
}
