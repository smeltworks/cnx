// Plate declares the comma operator and then the program's etch() its friends
// in one declaration, and its member function ink() calls etch(); the entry
// calls ink() before incise(), and then etch() again and again
void incise(void);
void etch(void);

struct Plate {
    friend void operator,(Plate fore, Plate aft), etch(void);
    void ink(void) { etch(); }
};

void operator,(Plate, Plate) {}

int engravingEntry(void)
{
    Plate plate;
    plate.ink();
    incise();
    for (;;) {
        etch();
    }
    return 0;
}
