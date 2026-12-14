const videos = [...document.querySelectorAll('video[data-preview-src]')];

if (videos.length && 'IntersectionObserver' in window) {
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const connection = navigator.connection;
    const visible = new Set();
    const failed = new WeakSet();
    const loadTimers = new WeakMap();

    const clearLoadTimer = (video) => {
        window.clearTimeout(loadTimers.get(video));
        loadTimers.delete(video);
    };

    const showPoster = (video) => {
        clearLoadTimer(video);
        video.pause();
        if (video.hasAttribute('src')) {
            video.removeAttribute('src');
            video.load();
        }
    };

    const fallBack = (video) => {
        failed.add(video);
        showPoster(video);
    };

    const syncPlayback = (video) => {
        if (failed.has(video) || motionPreference.matches || connection?.saveData) {
            showPoster(video);
            return;
        }

        if (!visible.has(video) || document.hidden) {
            if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
                showPoster(video);
            } else {
                clearLoadTimer(video);
                video.pause();
            }
            return;
        }

        if (!video.paused) return;
        if (!video.hasAttribute('src')) video.src = video.dataset.previewSrc;
        video.muted = true;
        video.play()?.catch(({ name }) => {
            // A pause or source reset during scrolling can cancel a pending play call.
            if (name !== 'AbortError' && video.hasAttribute('src')) fallBack(video);
        });

        if (video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) {
            clearLoadTimer(video);
            loadTimers.set(video, window.setTimeout(() => fallBack(video), 8000));
        }
    };

    const observer = new IntersectionObserver((entries) => {
        for (const { target: video, intersectionRatio } of entries) {
            if (intersectionRatio >= 0.1) visible.add(video);
            else visible.delete(video);
            syncPlayback(video);
        }
    }, { threshold: 0.1 });

    for (const video of videos) {
        video.addEventListener('playing', () => clearLoadTimer(video));
        video.addEventListener('error', () => {
            if (video.hasAttribute('src')) fallBack(video);
        });
        observer.observe(video);
    }

    const syncAll = () => videos.forEach(syncPlayback);
    document.addEventListener('visibilitychange', syncAll);
    motionPreference.addEventListener?.('change', syncAll);
    connection?.addEventListener?.('change', syncAll);
}
