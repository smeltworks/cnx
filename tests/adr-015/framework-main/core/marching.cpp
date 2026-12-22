// Column::march()'s definition puts its name in parentheses, as
// `void (Column::march)(void)`, which C++ reads as `void Column::march(void)`:
// its call of wheel() is Column's own wheel(), not the program's, and then it
// calls the program's halt()
void wheel(void);
void halt(void);

struct Column {
    void wheel(void) {}
    void march(void);
};

void (Column::march)(void)
{
    wheel();
    halt();
}
