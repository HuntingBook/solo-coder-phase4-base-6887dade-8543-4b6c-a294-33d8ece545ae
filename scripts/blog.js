/**
 * blog.js
 * Blog feed rendering, search/filter pipeline, favorites widgets, and accessible modal.
 */

const POSTS_PER_PAGE = 6;


document.addEventListener('DOMContentLoaded', () => {
    initBlog();
});

function initBlog() {
    const feedContainer = document.getElementById('blog-feed');
    if (!feedContainer || !window.storage) return;

    const ui = {
        feedContainer,
        categoryList: document.getElementById('category-list'),
        tagList: document.getElementById('tag-list'),
        searchInput: document.getElementById('global-search'),
        favoriteFilter: document.getElementById('blog-filter-favorite'),
        clearFiltersBtn: document.getElementById('blog-clear-filters'),
        favoriteList: document.getElementById('favorite-post-list'),
        modal: document.getElementById('post-modal'),
        modalClose: document.querySelector('.modal-close'),
        modalArticle: document.getElementById('modal-article')
    };

    const state = {
        allPosts: loadPosts(),
        filteredPosts: [],
        filters: {
            query: '',
            category: 'all',
            tag: 'all',
            favoriteOnly: false
        },
        page: 1,
        lastFocused: null,
        isModalOpen: false
    };

    renderTaxonomy(state, ui);
    renderFavoritePostsWidget(state, ui);
    applyFilters(state, ui);
    bindBlogEvents(state, ui);
}

function bindBlogEvents(state, ui) {
    const searchHandler = debounce(event => {
        state.filters.query = event.target.value.trim().toLowerCase();
        state.page = 1;
        applyFilters(state, ui);
    }, 250);

    if (ui.searchInput) {
        ui.searchInput.addEventListener('input', searchHandler);
    }

    if (ui.favoriteFilter) {
        ui.favoriteFilter.addEventListener('change', event => {
            state.filters.favoriteOnly = event.target.checked;
            state.page = 1;
            applyFilters(state, ui);
        });
    }

    if (ui.clearFiltersBtn) {
        ui.clearFiltersBtn.addEventListener('click', () => {
            resetFilters(state, ui);
            applyFilters(state, ui);
        });
    }

    if (ui.categoryList) {
        ui.categoryList.addEventListener('click', event => {
            const link = event.target.closest('[data-category]');
            if (!link) return;

            event.preventDefault();
            state.filters.category = link.dataset.category;
            state.page = 1;
            applyFilters(state, ui);
        });
    }

    if (ui.tagList) {
        ui.tagList.addEventListener('click', event => {
            const button = event.target.closest('[data-tag]');
            if (!button) return;

            const tag = button.dataset.tag;
            state.filters.tag = state.filters.tag === tag ? 'all' : tag;
            state.page = 1;
            applyFilters(state, ui);
        });
    }

    if (ui.favoriteList) {
        ui.favoriteList.addEventListener('click', event => {
            const removeBtn = event.target.closest('.favorite-remove-btn');
            if (removeBtn) {
                event.preventDefault();
                const postId = removeBtn.dataset.id;
                const next = window.storage.toggleFavorite(postId, 'blog');
                setLocalFavoriteState(state, postId, next);
                applyFilters(state, ui);
                renderFavoritePostsWidget(state, ui);
                return;
            }

            const postLink = event.target.closest('[data-favorite-post-id]');
            if (!postLink) return;

            event.preventDefault();
            const post = state.allPosts.find(item => item.id === postLink.dataset.favoritePostId);
            if (post) openModal(post, state, ui);
        });
    }

    ui.feedContainer.addEventListener('click', event => {
        const target = event.target;

        const clearBtn = target.closest('[data-action="clear-filters"]');
        if (clearBtn) {
            event.preventDefault();
            resetFilters(state, ui);
            applyFilters(state, ui);
            return;
        }

        const favoriteBtn = target.closest('.btn-favorite');
        if (favoriteBtn) {
            event.preventDefault();
            const id = favoriteBtn.dataset.id;
            const next = window.storage.toggleFavorite(id, 'blog');
            setLocalFavoriteState(state, id, next);

            favoriteBtn.textContent = next ? '★' : '☆';
            favoriteBtn.classList.toggle('active', next);
            favoriteBtn.setAttribute('aria-pressed', String(next));
            favoriteBtn.setAttribute('aria-label', next ? '取消收藏文章' : '收藏文章');

            applyFilters(state, ui);
            renderFavoritePostsWidget(state, ui);
            return;
        }

        const pageBtn = target.closest('.pagination-btn');
        if (pageBtn) {
            if (pageBtn.disabled || pageBtn.getAttribute('aria-disabled') === 'true') {
                return;
            }
            const page = Number.parseInt(pageBtn.dataset.page, 10);
            if (!Number.isNaN(page)) {
                state.page = page;
                renderFeed(state, ui.feedContainer);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
            return;
        }

        const inlineTagBtn = target.closest('.article-tag-btn');
        if (inlineTagBtn) {
            const tag = inlineTagBtn.dataset.tag;
            state.filters.tag = tag;
            state.page = 1;
            applyFilters(state, ui);
            return;
        }

        const articleLink = target.closest('[data-post-id]');
        if (articleLink) {
            event.preventDefault();
            const post = state.allPosts.find(item => item.id === articleLink.dataset.postId);
            if (post) openModal(post, state, ui);
        }
    });

    if (ui.modalClose) {
        ui.modalClose.addEventListener('click', () => closeModal(state, ui));
    }

    if (ui.modal) {
        ui.modal.addEventListener('click', event => {
            if (event.target === ui.modal) {
                closeModal(state, ui);
            }
        });
    }
}

function loadPosts() {
    return window.storage
        .getPosts()
        .map(post => ({ ...post, dateObj: new Date(post.date) }))
        .sort((a, b) => b.dateObj - a.dateObj);
}

function setLocalFavoriteState(state, postId, favoriteValue) {
    const post = state.allPosts.find(item => item.id === postId);
    if (post) {
        post.isFavorite = Boolean(favoriteValue);
    }
}

function applyFilters(state, ui) {
    const { query, category, tag, favoriteOnly } = state.filters;
    const availableTags = getAvailableTagsByCategory(state);
    if (tag !== 'all' && !availableTags.has(tag)) {
        state.filters.tag = 'all';
    }

    renderTagFilters(state, ui);
    setActiveFilter(ui.categoryList, '[data-category]', state.filters.category, 'category');
    setActiveFilter(ui.tagList, '[data-tag]', state.filters.tag, 'tag');

    state.filteredPosts = state.allPosts.filter(post => {
        const matchCategory = category === 'all' || post.category === category;
        const matchTag = state.filters.tag === 'all' || (post.tags || []).includes(state.filters.tag);
        const matchFavorite = !favoriteOnly || Boolean(post.isFavorite);

        if (!query) return matchCategory && matchTag && matchFavorite;

        const contentText = toPlainText(post.content);
        const haystack = [
            post.title,
            post.excerpt,
            contentText,
            (post.tags || []).join(' ')
        ].join(' ').toLowerCase();

        return matchCategory && matchTag && matchFavorite && haystack.includes(query);
    });

    renderFeed(state, ui.feedContainer);
}

function renderFeed(state, container) {
    const posts = state.filteredPosts;

    if (!posts.length) {
        const hasFilter = state.filters.query || state.filters.category !== 'all' || state.filters.tag !== 'all' || state.filters.favoriteOnly;
        container.innerHTML = `
            <div class="empty-state">
                <p>${hasFilter ? '当前筛选条件下没有文章。' : '未找到相关文章。'}</p>
                ${hasFilter ? '<button type="button" class="btn-outline empty-reset-btn" data-action="clear-filters">清空筛选</button>' : ''}
            </div>
        `;
        return;
    }

    const totalPages = Math.max(1, Math.ceil(posts.length / POSTS_PER_PAGE));
    state.page = Math.min(state.page, totalPages);

    const start = (state.page - 1) * POSTS_PER_PAGE;
    const pageItems = posts.slice(start, start + POSTS_PER_PAGE);

    const cards = pageItems.map(post => {
        const safeTitle = escapeHtml(post.title);
        const safeExcerpt = escapeHtml(post.excerpt);
        const safeCategory = escapeHtml(post.category);
        const isFavorite = Boolean(post.isFavorite);

        return `
            <article class="card article-card fade-in">
                <header>
                    <div class="article-meta article-meta-row">
                        <div class="meta-group">
                            <span class="date">${post.dateObj.toLocaleDateString()}</span>
                            <span class="category">${safeCategory}</span>
                            <span class="read-time">${post.readTime} 分钟阅读</span>
                        </div>
                        <button class="btn-favorite ${isFavorite ? 'active' : ''}" data-id="${post.id}" aria-pressed="${isFavorite}" aria-label="${isFavorite ? '取消收藏文章' : '收藏文章'}" title="收藏">${isFavorite ? '★' : '☆'}</button>
                    </div>
                    <h2><a href="#" data-post-id="${post.id}">${safeTitle}</a></h2>
                </header>
                <div class="article-excerpt">${safeExcerpt}</div>
                <footer class="article-footer">
                    <div class="article-tags">
                        ${(post.tags || [])
                            .map(tagItem => `<button class="tag article-tag-btn" type="button" data-tag="${escapeHtml(tagItem)}">#${escapeHtml(tagItem)}</button>`)
                            .join('')}
                    </div>
                </footer>
            </article>
        `;
    }).join('');

    const pagination = renderPagination(state.page, totalPages);
    container.innerHTML = cards + pagination;
}

function renderPagination(page, totalPages) {
    let html = '<div class="pagination" aria-label="博客分页">';

    const prevDisabled = page <= 1;
    html += `
        <button
            class="pagination-btn pagination-nav ${prevDisabled ? 'is-disabled' : ''}"
            ${prevDisabled ? 'disabled aria-disabled="true"' : `data-page="${page - 1}"`}
            aria-label="上一页"
        >
            <span class="nav-icon" aria-hidden="true">‹</span>
            <span class="nav-text">上一页</span>
        </button>
    `;

    const pageTokens = buildPageTokens(page, totalPages);
    for (const token of pageTokens) {
        if (typeof token !== 'number') {
            html += '<span class="pagination-ellipsis" aria-hidden="true">…</span>';
            continue;
        }
        html += `
            <button class="pagination-btn pagination-page ${token === page ? 'active' : ''}" data-page="${token}" aria-current="${token === page ? 'page' : 'false'}" aria-label="第 ${token} 页">${token}</button>
        `;
    }

    const nextDisabled = page >= totalPages;
    html += `
        <button
            class="pagination-btn pagination-nav ${nextDisabled ? 'is-disabled' : ''}"
            ${nextDisabled ? 'disabled aria-disabled="true"' : `data-page="${page + 1}"`}
            aria-label="下一页"
        >
            <span class="nav-text">下一页</span>
            <span class="nav-icon" aria-hidden="true">›</span>
        </button>
    `;
    html += `<span class="pagination-summary" aria-live="polite" aria-atomic="true">第 ${page} 页 / 共 ${totalPages} 页</span>`;

    html += '</div>';
    return html;
}

function buildPageTokens(currentPage, totalPages) {
    if (totalPages <= 7) {
        return Array.from({ length: totalPages }, (_, idx) => idx + 1);
    }

    const tokens = [1];
    let start = Math.max(2, currentPage - 1);
    let end = Math.min(totalPages - 1, currentPage + 1);

    if (currentPage <= 3) {
        start = 2;
        end = 4;
    } else if (currentPage >= totalPages - 2) {
        start = totalPages - 3;
        end = totalPages - 1;
    }

    if (start > 2) {
        tokens.push('ellipsis');
    }

    for (let page = start; page <= end; page += 1) {
        tokens.push(page);
    }

    if (end < totalPages - 1) {
        tokens.push('ellipsis');
    }

    tokens.push(totalPages);
    return tokens;
}

function renderTaxonomy(state, ui) {
    if (ui.categoryList) {
        const categoryCounts = countBy(state.allPosts, post => post.category || '未分类');
        const categoryItems = Object.entries(categoryCounts)
            .sort((a, b) => b[1] - a[1])
            .map(([name, count]) => `
                <li>
                    <a href="#" data-category="${escapeHtml(name)}">${escapeHtml(name)} <span>${count}</span></a>
                </li>
            `)
            .join('');

        ui.categoryList.innerHTML = `
            <li><a href="#" data-category="all" class="active">全部文章 <span>${state.allPosts.length}</span></a></li>
            ${categoryItems}
        `;
    }

    renderTagFilters(state, ui);
}

function renderTagFilters(state, ui) {
    if (ui.tagList) {
        const scopedPosts = getCategoryScopedPosts(state);
        const tagCounts = countBy(
            scopedPosts.flatMap(post => (post.tags || []).map(tag => ({ tag }))),
            entry => entry.tag
        );

        const tagButtons = Object.entries(tagCounts)
            .sort((a, b) => b[1] - a[1])
            .map(([tagName, count]) => `
                <button type="button" class="tag tag-filter-btn" data-tag="${escapeHtml(tagName)}" title="筛选标签 ${escapeHtml(tagName)}">#${escapeHtml(tagName)} (${count})</button>
            `)
            .join('');

        const allLabel = state.filters.category === 'all'
            ? '#全部标签'
            : `#当前分类(${scopedPosts.length})`;
        ui.tagList.innerHTML = `<button type="button" class="tag tag-filter-btn active" data-tag="all">${allLabel}</button>${tagButtons}`;
    }
}

function getCategoryScopedPosts(state) {
    const category = state.filters.category;
    return state.allPosts.filter(post => category === 'all' || post.category === category);
}

function getAvailableTagsByCategory(state) {
    const scopedPosts = getCategoryScopedPosts(state);
    return new Set(scopedPosts.flatMap(post => post.tags || []));
}

function resetFilters(state, ui) {
    state.filters.query = '';
    state.filters.category = 'all';
    state.filters.tag = 'all';
    state.filters.favoriteOnly = false;
    state.page = 1;

    if (ui.searchInput) ui.searchInput.value = '';
    if (ui.favoriteFilter) ui.favoriteFilter.checked = false;
}

function renderFavoritePostsWidget(state, ui) {
    if (!ui.favoriteList) return;

    const favorites = window.storage.getFavoritePosts().slice(0, 5);

    if (!favorites.length) {
        ui.favoriteList.innerHTML = '<li class="empty-hint">暂无收藏文章</li>';
        return;
    }

    ui.favoriteList.innerHTML = favorites.map(post => `
        <li class="favorite-item-row">
            <a href="#" data-favorite-post-id="${post.id}" class="favorite-item-link">${escapeHtml(post.title)}</a>
            <div class="favorite-item-meta">
                <span>${new Date(post.date).toLocaleDateString()}</span>
                <button type="button" class="favorite-remove-btn" data-id="${post.id}" aria-label="取消收藏文章">移除</button>
            </div>
        </li>
    `).join('');
}

function setActiveFilter(container, selector, activeValue, attrName) {
    if (!container) return;

    container.querySelectorAll(selector).forEach(node => {
        const value = node.dataset[attrName];
        node.classList.toggle('active', value === activeValue);
    });
}

function openModal(post, state, ui) {
    if (!ui.modal || !ui.modalArticle) return;

    const safeTitle = escapeHtml(post.title);
    const safeCategory = escapeHtml(post.category);
    const safeTags = (post.tags || []).map(tag => `<span class="tag">#${escapeHtml(tag)}</span>`).join('');
    const safeContent = sanitizeHtml(post.content);

    ui.modalArticle.innerHTML = `
        <header class="modal-article-header">
            <div class="article-meta">
                <span class="date">${post.dateObj.toLocaleDateString()}</span>
                <span class="category">${safeCategory}</span>
            </div>
            <h1>${safeTitle}</h1>
            <div class="article-tags">${safeTags}</div>
        </header>
        <div class="article-content">${safeContent}</div>
    `;

    state.lastFocused = document.activeElement;
    state.isModalOpen = true;

    ui.modal.classList.add('active');
    ui.modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('body-locked');

    const focusable = ui.modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    if (focusable.length) focusable[0].focus();

    document.addEventListener('keydown', state.modalKeyHandler = event => {
        if (!state.isModalOpen) return;

        if (event.key === 'Escape') {
            closeModal(state, ui);
            return;
        }

        if (event.key === 'Tab') {
            trapFocus(event, ui.modal);
        }
    });
}

function closeModal(state, ui) {
    if (!ui.modal || !state.isModalOpen) return;

    state.isModalOpen = false;
    ui.modal.classList.remove('active');
    ui.modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('body-locked');

    if (state.modalKeyHandler) {
        document.removeEventListener('keydown', state.modalKeyHandler);
    }

    if (state.lastFocused && typeof state.lastFocused.focus === 'function') {
        state.lastFocused.focus();
    }
}

function trapFocus(event, scope) {
    const focusable = Array.from(
        scope.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
    ).filter(node => !node.hasAttribute('disabled'));

    if (!focusable.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
    }
}

function debounce(fn, wait) {
    let timeout = null;
    return function debounced(...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => fn.apply(this, args), wait);
    };
}

function countBy(list, selector) {
    return list.reduce((acc, item) => {
        const key = selector(item);
        acc[key] = (acc[key] || 0) + 1;
        return acc;
    }, {});
}

function toPlainText(html) {
    if (window.sanitizeUtils && window.sanitizeUtils.htmlToText) {
        return window.sanitizeUtils.htmlToText(html);
    }

    const temp = document.createElement('div');
    temp.innerHTML = String(html || '');
    return temp.textContent || '';
}

function sanitizeHtml(html) {
    if (window.sanitizeUtils && window.sanitizeUtils.sanitizeHTML) {
        return window.sanitizeUtils.sanitizeHTML(html);
    }

    return String(html || '');
}

function escapeHtml(text) {
    if (window.sanitizeUtils && window.sanitizeUtils.escapeHTML) {
        return window.sanitizeUtils.escapeHTML(text);
    }

    return String(text || '');
}
