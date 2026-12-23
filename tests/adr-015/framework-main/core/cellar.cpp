// The entry's loop runs while `sweet && sieve()` holds, after mash(): no
// declaration gives `sweet` a type, so the `&&` is an operator, not the mark
// of a declarator, and the condition calls sieve()
void mash();
bool sieve();

static bool sweet;

void cellarEntry()
{
    mash();
    for (; sweet && sieve();) {
    }
}
