// Mat's static assertion calls Batt's own card(), beside an entry that calls
// card() and then roll() again and again
void card(void);
void roll(void);

struct Batt {
    static constexpr bool card(int wisps) { return wisps > 0; }
};

struct Mat {
    static_assert(Batt::card(1), "wisps");
};

int feltingEntry(void)
{
    card();
    for (;;) {
        roll();
    }
    return 0;
}
