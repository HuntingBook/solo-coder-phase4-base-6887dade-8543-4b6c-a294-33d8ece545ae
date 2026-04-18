/**
 * app.js
 * Shared app-level features: theme, mobile navigation, and KB mobile sidebar.
 */

document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initGlobalEvents();
});

function initTheme() {
    const savedTheme = window.storage ? window.storage.getTheme() : 'light';
    applyTheme(savedTheme);

    const toggleBtn = document.getElementById('theme-toggle');
    if (!toggleBtn) return;

    toggleBtn.addEventListener('click', () => {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const nextTheme = currentTheme === 'light' ? 'dark' : 'light';

        applyTheme(nextTheme);
        if (window.storage) window.storage.setTheme(nextTheme);
    });
}

function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
}

function initGlobalEvents() {
    const menuToggle = document.querySelector('.menu-toggle');
    const mainNav = document.querySelector('.main-nav');
    const kbSidebar = document.querySelector('.kb-sidebar');
    const kbOverlay = document.getElementById('kb-overlay');

    if (menuToggle && mainNav) {
        menuToggle.setAttribute('aria-expanded', 'false');
        menuToggle.addEventListener('click', () => {
            const navOpen = mainNav.classList.toggle('active');
            menuToggle.setAttribute('aria-expanded', String(navOpen));

            if (kbSidebar && window.matchMedia('(max-width: 768px)').matches) {
                toggleKbSidebar(navOpen, kbSidebar, kbOverlay);
            }
        });
    }

    if (kbOverlay && kbSidebar) {
        kbOverlay.addEventListener('click', () => toggleKbSidebar(false, kbSidebar, kbOverlay));
    }

    const kbSidebarToggle = document.getElementById('kb-sidebar-toggle');
    if (kbSidebarToggle && kbSidebar) {
        kbSidebarToggle.addEventListener('click', () => {
            const next = !kbSidebar.classList.contains('active');
            toggleKbSidebar(next, kbSidebar, kbOverlay);
        });
    }

    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return;

        if (mainNav && mainNav.classList.contains('active')) {
            mainNav.classList.remove('active');
            if (menuToggle) menuToggle.setAttribute('aria-expanded', 'false');
        }

        if (kbSidebar && kbSidebar.classList.contains('active')) {
            toggleKbSidebar(false, kbSidebar, kbOverlay);
        }
    });

    console.log('App initialized');
}

function toggleKbSidebar(open, sidebar, overlay) {
    sidebar.classList.toggle('active', open);
    if (overlay) overlay.classList.toggle('active', open);
    document.body.classList.toggle('body-locked', open);
}
