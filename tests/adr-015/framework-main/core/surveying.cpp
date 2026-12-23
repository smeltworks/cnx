// An explicit call of an operator function is an operand, so in
// `theodolite.operator()() * sight()` the `*` multiplies, and sight() is a
// call, not a declarator of another sight(); then the entry calls stake()
unsigned int sight(void);
void stake(void);

struct Theodolite {
    unsigned int operator()() const { return 2; }
};

static Theodolite theodolite;
static unsigned int bearing;

void surveyingEntry(void)
{
    bearing = theodolite.operator()() * sight();
    stake();
}
