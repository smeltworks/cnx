// A file-scope initializer hands a pointer to class Bell's call operator,
// and a lambda that calls the program's toll(), to a function that runs the
// lambda at once, before main(). Bell has a member toll() of its own, which
// the lambda's call does not reach. Beside it, an entry calls peal() and
// then toll().
void peal(void);
void toll(void);

class Bell {
public:
    void operator()(void) {}
    void toll(int strikes) { (void)strikes; }
};

template <class Member, class Callback>
int subscribe(Member member, Callback callback)
{
    (void)member;
    callback();
    return 0;
}

int subscribed = subscribe(&Bell::operator(), []() { toll(); });

int belfryEntry(void)
{
    peal();
    for (;;) {
        toll();
    }
    return 0;
}
