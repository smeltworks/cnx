// Quilt declares its member function piece() with its name in parentheses,
// beside an entry that calls piece() and then bind() again and again
void piece(void);
void bind(void);

struct Quilt {
    void (piece)(void);
};

int quiltingEntry(void)
{
    piece();
    for (;;) {
        bind();
    }
    return 0;
}
