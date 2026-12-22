// Hull::caulk()'s definition puts its name in parentheses after a GNU
// attribute, which GCC reads as `void Hull::caulk(void)` with the attribute:
// its call of tar() is Hull's own tar(), not the program's, and then it calls
// the program's seal()
void tar(void);
void seal(void);

struct Hull {
    void tar(void) {}
    void caulk(void);
};

void (__attribute__((cold)) Hull::caulk)(void)
{
    tar();
    seal();
}
