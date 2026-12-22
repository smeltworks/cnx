// Grove defines its member function template prune() outside the class after a
// requires-clause whose parentheses call a member of Season. Grove::prune()'s
// call of spray() is the program's, as Grove declares no member by that name,
// beside an entry that calls spray() and then pluck() again and again
void spray(void);
void pluck(void);

struct Season {
    static constexpr bool ripe(int) { return true; }
};

struct Grove {
    template <class T> requires (Season::ripe(1)) void prune(T);
};

template <class T> requires (Season::ripe(1)) void Grove::prune(T)
{
    spray();
}

int orchardEntry(void)
{
    spray();
    for (;;) {
        pluck();
    }
    return 0;
}
