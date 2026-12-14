const sections = [...document.querySelectorAll('.section_nav a[href^="#"]')]
    .map(link => ({ link, section: document.getElementById(link.hash.slice(1)) }))
    .filter(({ section }) => section);

if (sections.length) {
    let activeLink = null;
    let pendingFrame = 0;

    const updateCurrentSection = () => {
        pendingFrame = 0;
        const viewportHeight = document.documentElement.clientHeight;
        const readingLine = viewportHeight * 0.45;
        const positions = sections.map(({ link, section }) => ({
            link,
            bounds: section.getBoundingClientRect(),
        }));
        const last = positions[positions.length - 1];
        const scrollingElement = document.scrollingElement;
        const atBottom = scrollingElement.scrollTop + viewportHeight >= scrollingElement.scrollHeight - 2;
        const lastIsVisible = last.bounds.top < viewportHeight && last.bounds.bottom > 0;
        const current = atBottom && lastIsVisible
            ? last
            : positions.find(({ bounds }) => bounds.top <= readingLine && bounds.bottom > readingLine);
        const nextLink = current?.link ?? null;

        if (nextLink === activeLink) return;
        activeLink?.removeAttribute('aria-current');
        nextLink?.setAttribute('aria-current', 'location');
        activeLink = nextLink;
    };

    const queueUpdate = () => {
        if (!pendingFrame) pendingFrame = requestAnimationFrame(updateCurrentSection);
    };

    window.addEventListener('scroll', queueUpdate, { passive: true });
    window.addEventListener('resize', queueUpdate);
    window.addEventListener('hashchange', queueUpdate);
    window.addEventListener('pageshow', queueUpdate);

    if ('ResizeObserver' in window) {
        const resizeObserver = new ResizeObserver(queueUpdate);
        resizeObserver.observe(document.body);
        sections.forEach(({ section }) => resizeObserver.observe(section));
    }

    queueUpdate();
}
