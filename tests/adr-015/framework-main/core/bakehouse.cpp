// The entry declares proof() as a function that returns a pointer to
// `Étuve`, a type whose name holds a character outside the basic set, and
// then calls score(): the declaration calls nothing
struct Étuve {
};

void score();

void bakehouseEntry()
{
    Étuve *proof();
    score();
}
