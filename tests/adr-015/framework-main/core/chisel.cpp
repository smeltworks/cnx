// A member function of class Chisel, whose base is a typedef of a class
// with no member carve(), calls the program's carve(), though a class in a
// namespace has the typedef's name and such a member, beside an entry that
// calls carve() and then polish()
void carve(void);
void polish(void);

namespace workshop {
struct Blade {
    void carve(int depth) { (void)depth; }
};
} // namespace workshop

struct Plain {
};
typedef Plain Blade;

class Chisel : public Blade {
public:
    void chip(void) { carve(); }
};

int chiselEntry(void)
{
    carve();
    for (;;) {
        polish();
    }
    return 0;
}
