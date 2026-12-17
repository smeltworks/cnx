// A call through an object names a member, not the program's function
struct Board {
    void start(void);
};
static Board board;
void run(void);

void boardEntry(void)
{
    board.start();
    run();
}
