// Squad::parade()'s definition groups its declarator in parentheses, as
// `void (Squad::parade(void))`, which C++ reads as `void Squad::parade(void)`:
// its call of muster() is Squad's own muster(), not the program's, and then
// it calls the program's drill()
void muster(void);
void drill(void);

struct Squad {
    void muster(void) {}
    void parade(void);
};

void (Squad::parade(void))
{
    muster();
    drill();
}
