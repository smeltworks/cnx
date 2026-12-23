// Lehr defines its member function template marver() outside the class after a
// requires-clause whose parentheses call a member of Crucible, which has a
// member gather() of its own. Lehr::marver()'s call of gather() is the
// program's, as Lehr declares no member by that name, beside an entry that
// calls gather() and then blow() again and again
void gather(void);
void blow(void);

struct Crucible {
    static constexpr bool hot(int) { return true; }
    void gather(void);
};

struct Lehr {
    template <class T> requires (Crucible::hot(1)) void marver(T);
};

template <class T> requires (Crucible::hot(1)) void Lehr::marver(T)
{
    gather();
}

int glassblowingEntry(void)
{
    gather();
    for (;;) {
        blow();
    }
    return 0;
}
