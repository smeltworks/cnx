// Guard::mount()'s definition groups its declarator in parentheses, as `void
// (Guard::mount(void))`, and calls the program's salute(), as Guard declares
// no member by its name, beside an entry that calls salute() and then
// present() again and again
void salute(void);
void present(void);

struct Guard {
    void mount(void);
};

void (Guard::mount(void))
{
    salute();
}

int guardingEntry(void)
{
    salute();
    for (;;) {
        present();
    }
    return 0;
}
