// The entry names center() only as a declarator after another one, in
// `Vessel vessel(1), center(vessel);`, which declares a local that copies
// `vessel` and calls nothing; then it calls trim() again and again
void center(unsigned int weight);
void trim(void);

class Vessel {
public:
    explicit Vessel(unsigned int weight);
    ~Vessel();

private:
    unsigned int weight;
};

int throwingEntry(void)
{
    Vessel vessel(1), center(vessel);
    for (;;) {
        trim();
    }
    return 0;
}
