const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

if ('IntersectionObserver' in window && Element.prototype.animate && !reducedMotion.matches) {
    const items = [...document.querySelectorAll([
        '.upcoming_card',
        '.publication_card',
        '.about_media',
        '.about_content',
        '.playground_invite',
        '.playground_card',
        '.contact_inner',
    ].join(', '))];
    const animations = new WeakMap();
    const pending = 'card_reveal_pending';

    const showImmediately = (item) => {
        observer.unobserve(item);
        item.classList.remove(pending);
        animations.get(item)?.cancel();
    };

    const observer = new IntersectionObserver((entries) => {
        const entering = entries
            .filter(({ target, intersectionRatio }) =>
                target.classList.contains(pending) && intersectionRatio >= 0.1)
            .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top
                || a.boundingClientRect.left - b.boundingClientRect.left);
        const rows = new Map();

        for (const { target: item, boundingClientRect: { top } } of entering) {
            showImmediately(item);
            if (reducedMotion.matches || item.matches(':focus-within')) continue;

            const grid = item.parentElement;
            const row = rows.get(grid);
            const step = row && Math.abs(row.top - top) < 2 ? row.step + 1 : 0;
            rows.set(grid, { top, step });

            // Independent transforms preserve the Playground tiles' offsets and hover transforms.
            animations.set(item, item.animate(
                [
                    { opacity: 0, translate: '0 16px', scale: 0.985 },
                    { opacity: 1, translate: '0 0', scale: 1 },
                ],
                {
                    duration: 450,
                    delay: Math.min(step, 2) * 55,
                    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                    fill: 'backwards',
                },
            ));
        }
    }, { threshold: 0.1 });

    for (const item of items) {
        const bounds = item.getBoundingClientRect();
        const clip = item.closest('.publications_viewport')?.getBoundingClientRect();
        const isVisible = Math.min(bounds.right, clip?.right ?? innerWidth, innerWidth)
                > Math.max(bounds.left, clip?.left ?? 0, 0)
            && bounds.bottom > 0 && bounds.top < innerHeight;

        // Avoid hiding content that is already on screen on load or on a deep link.
        if (isVisible || item.matches(':focus-within')) continue;
        item.addEventListener('focusin', () => showImmediately(item));
        item.classList.add(pending);
        observer.observe(item);
    }

    reducedMotion.addEventListener?.('change', ({ matches }) => {
        if (matches) items.forEach(showImmediately);
    });
}
