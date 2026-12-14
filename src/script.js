import { inject } from '@vercel/analytics';
inject();

window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());

gtag('config', 'G-WNXN37MNTZ');

/**
 * Publications carousel
 */
const publicationsViewport = document.querySelector('.publications_viewport');
const publicationsTrack = document.querySelector('.publications_track');
const publicationPages = [...document.querySelectorAll('.publications_page')];
const publicationDots = [...document.querySelectorAll('.publications_dot')];
const publicationsPrev = document.querySelector('.publications_prev');
const publicationsNext = document.querySelector('.publications_next');

if (publicationsViewport && publicationsTrack && publicationPages.length) {
  let currentPublicationPage = 0;
  let touchStartX = 0;

  const showPublicationPage = (pageIndex) => {
    currentPublicationPage = Math.max(0, Math.min(pageIndex, publicationPages.length - 1));
    publicationsTrack.style.transform = `translateX(-${currentPublicationPage * 100}%)`;

    publicationPages.forEach((page, index) => {
      page.setAttribute('aria-hidden', String(index !== currentPublicationPage));
    });

    publicationDots.forEach((dot, index) => {
      const isActive = index === currentPublicationPage;
      dot.classList.toggle('is-active', isActive);
      if (isActive) {
        dot.setAttribute('aria-current', 'true');
      } else {
        dot.removeAttribute('aria-current');
      }
    });

    publicationsPrev.disabled = currentPublicationPage === 0;
    publicationsNext.disabled = currentPublicationPage === publicationPages.length - 1;
  };

  publicationDots.forEach((dot, index) => {
    dot.addEventListener('click', () => showPublicationPage(index));
  });

  publicationsPrev.addEventListener('click', () => showPublicationPage(currentPublicationPage - 1));
  publicationsNext.addEventListener('click', () => showPublicationPage(currentPublicationPage + 1));

  publicationsViewport.addEventListener('touchstart', (event) => {
    touchStartX = event.changedTouches[0].clientX;
  }, { passive: true });

  publicationsViewport.addEventListener('touchend', (event) => {
    const distance = event.changedTouches[0].clientX - touchStartX;
    if (Math.abs(distance) > 50) {
      showPublicationPage(currentPublicationPage + (distance < 0 ? 1 : -1));
    }
  }, { passive: true });

  requestAnimationFrame(() => showPublicationPage(0));
}

/**
 * About language toggle
 */
const aboutLangButton = document.querySelector('.about_lang');
const aboutTexts = [...document.querySelectorAll('[data-about-lang]')];
const aboutTitle = document.querySelector('#about-title');

if (aboutLangButton && aboutTexts.length && aboutTitle) {
  aboutLangButton.addEventListener('click', () => {
    const showKorean = aboutLangButton.getAttribute('aria-pressed') !== 'true';
    aboutLangButton.setAttribute('aria-pressed', String(showKorean));
    aboutLangButton.textContent = showKorean ? 'English' : '한국어';
    aboutTitle.textContent = showKorean ? '정 지인' : 'Ji-In Jung';
    aboutTitle.lang = showKorean ? 'ko' : 'en';
    aboutTexts.forEach((text) => {
      text.hidden = (text.dataset.aboutLang === 'ko') !== showKorean;
    });
  });
}

/**
 * Reveal the classified mineral map only after it has loaded.
 */
const heroScroll = document.querySelector('.hero_scroll');
const upcomingSection = document.getElementById('upcoming');

if (heroScroll && upcomingSection) {
  heroScroll.addEventListener('click', (event) => {
    event.preventDefault();
    upcomingSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (history.replaceState) {
      history.replaceState(null, '', '#upcoming');
    } else {
      location.hash = 'upcoming';
    }
  });
}

const heroMineralMap = document.querySelector('.hero_img_overlay');

if (heroMineralMap) {
  const revealMineralMap = () => {
    requestAnimationFrame(() => heroMineralMap.classList.add('is-ready'));
  };

  if (heroMineralMap.complete && heroMineralMap.naturalWidth) {
    revealMineralMap();
  } else {
    heroMineralMap.addEventListener('load', revealMineralMap, { once: true });
  }
}


/**
 * Contact form → Formspree
 */
const contactForm = document.querySelector('.contact_form');

if (contactForm) {
  const status = contactForm.querySelector('.contact_status');
  const submitButton = contactForm.querySelector('button[type="submit"]');

  contactForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!status || !submitButton) return;

    status.textContent = '';
    status.classList.remove('is-success', 'is-error');
    submitButton.disabled = true;

    try {
      const response = await fetch(contactForm.action, {
        method: 'POST',
        body: new FormData(contactForm),
        headers: { Accept: 'application/json' },
      });

      if (!response.ok) {
        throw new Error('Formspree request failed');
      }

      contactForm.reset();
      status.textContent = 'Thanks — your message was sent.';
      status.classList.add('is-success');
    } catch (error) {
      status.textContent = 'Could not send. Please try again.';
      status.classList.add('is-error');
    } finally {
      submitButton.disabled = false;
    }
  });
}
