/**
 * Starter Pygame code that is already Pygbag-compatible:
 *   - an `async def main()` loop
 *   - `await asyncio.sleep(0)` once per frame (yields to the browser)
 *   - `asyncio.run(main())` at the end
 *
 * Desktop pygame with a blocking `while True:` and no `await` will freeze in
 * the browser — this template shows the required shape.
 */
export const STARTER_CODE = `import asyncio
import pygame

async def main():
    pygame.init()
    screen = pygame.display.set_mode((640, 480))
    pygame.display.set_caption("Meu Jogo")
    clock = pygame.time.Clock()

    x, y = 320, 240
    vx, vy = 4, 3
    radius = 24

    running = True
    while running:
        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                running = False

        x += vx
        y += vy
        if x - radius < 0 or x + radius > 640:
            vx = -vx
        if y - radius < 0 or y + radius > 480:
            vy = -vy

        screen.fill((15, 15, 30))
        pygame.draw.circle(screen, (255, 140, 0), (x, y), radius)
        pygame.display.flip()

        await asyncio.sleep(0)  # required: yield to the browser each frame
        clock.tick(60)

asyncio.run(main())
`;
