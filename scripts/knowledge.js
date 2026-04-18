/**
 * knowledge.js
 * Knowledge base CRUD, filtering, favorites, rich-editor enhancements (Quill.js), records, and dashboard.
 */

console.log('Knowledge Script Loaded');
window.__DEVLOG_KNOWLEDGE_MAIN_LOADED__ = true;

function startApp() {
    console.log('Starting Knowledge Base App...');
    // Ensure dependencies are ready
    if (typeof window.storage === 'undefined') {
        console.warn('Storage not ready, retrying in 50ms...');
        setTimeout(startApp, 50);
        return;
    }
    initKnowledgeBase();
}

if (window.__DEVLOG_KNOWLEDGE_BOOTSTRAPPED__) {
    console.warn('[Knowledge] Bootstrap skipped because app is already initialized.');
} else {
    window.__DEVLOG_KNOWLEDGE_BOOTSTRAPPED__ = true;
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', startApp);
    } else {
        startApp();
    }
}

function initKnowledgeBase() {
    if (!window.storage) return;

    const ui = collectUI();
    if (!ui.listContainer) return;

    function exitCodeBlockAtRange(quillInstance, range) {
        if (!quillInstance) return true;
        const safeRange = range || quillInstance.getSelection(true);
        if (!safeRange) return true;

        try {
            const index = safeRange.index;
            quillInstance.insertText(index, '\n', Quill.sources.USER);
            quillInstance.formatLine(index + 1, 1, 'code-block', false, Quill.sources.USER);
            quillInstance.setSelection(index + 1, 0, Quill.sources.SILENT);
            return false;
        } catch (error) {
            console.error('Exit code block failed:', error);
            return true;
        }
    }

    // Bind events


    // Initialize Quill
    let quill = null;
    if (document.getElementById('editor')) {
        try {
            if (typeof Quill !== 'undefined') {
                quill = new Quill('#editor', {
                    theme: 'snow',
                    placeholder: '在此输入内容...',
                    modules: {
                        toolbar: [
                            [{ 'header': [1, 2, 3, false] }],
                            ['bold', 'italic', 'underline', 'strike'],
                            ['blockquote', 'code-block'],
                            [{ 'list': 'ordered' }, { 'list': 'bullet' }],
                            [{ 'script': 'sub' }, { 'script': 'super' }],
                            [{ 'indent': '-1' }, { 'indent': '+1' }],
                            [{ 'color': [] }, { 'background': [] }],
                            ['link', 'image', 'video', 'formula'],
                            ['clean']
                        ],
                        keyboard: {
                            bindings: {
                                exitCodeBlock: {
                                    key: 'Enter',
                                    format: ['code-block'],
                                    handler: function (range, context) {
                                        const [line] = this.quill.getLine(range.index);
                                        if (line.length() <= 1) {
                                            return exitCodeBlockAtRange(this.quill, range);
                                        }
                                        return true;
                                    }
                                },
                                exitCodeBlockOnEscape: {
                                    key: 27,
                                    collapsed: true,
                                    format: ['code-block'],
                                    handler: function (range) {
                                        return exitCodeBlockAtRange(this.quill, range);
                                    }
                                },
                                exitCodeBlockOnShortEnter: {
                                    key: 13,
                                    shortKey: true,
                                    collapsed: true,
                                    format: ['code-block'],
                                    handler: function (range) {
                                        return exitCodeBlockAtRange(this.quill, range);
                                    }
                                }
                            }
                        }
                    }
                });

                // Fallback hotkey guard to ensure Esc / Ctrl(Cmd)+Enter can always exit code block.
                quill.root.addEventListener('keydown', event => {
                    const isEscape = event.key === 'Escape';
                    const isShortEnter = (event.ctrlKey || event.metaKey) && event.key === 'Enter';
                    if (!isEscape && !isShortEnter) return;

                    const range = quill.getSelection(true);
                    if (!range) return;
                    const format = quill.getFormat(range);
                    if (!format['code-block']) return;

                    event.preventDefault();
                    exitCodeBlockAtRange(quill, range);
                });
            } else {
                console.error('Quill library not loaded. Rich text editing disabled.');
                document.getElementById('editor').innerHTML = '<div style="padding:10px; color:red">编辑器加载失败，请检查网络连接</div>';
            }
        } catch (e) {
            console.error('Quill initialization failed:', e);
        }
    }

    const state = {
        currentItemId: null,
        filters: {
            query: '',
            category: 'all',
            status: 'all',
            favoriteOnly: false
        },
        recentRecordsFilters: {
            last7DaysOnly: true,
            category: 'all'
        },
        editorRuntime: {
            isDirty: false,
            lastSavedContent: '',
            lastSavedSignature: ''
        },
        quill: quill
    };
    const confirmController = createConfirmController(ui);

    // Bind events
    bindEvents(state, ui, confirmController);
    seedEditorFieldDefaults(ui);
    setInitialEditorVisibility(ui);

    // Initial render
    refreshListAndDashboard(state, ui);
    // ... (keep existing debounce logic)

    // ...

    function collectUI() {
        return {
            listContainer: document.getElementById('kb-list'),
            favoriteList: document.getElementById('kb-favorite-list'),
            searchInput: document.getElementById('kb-search'),
            newBtn: document.getElementById('btn-new-item'),
            editorView: document.getElementById('editor-view'),
            emptyState: document.getElementById('empty-state'),
            titleInput: document.getElementById('item-title'),
            categoryInput: document.getElementById('item-category'),
            statusInput: document.getElementById('item-status'),
            progressInput: document.getElementById('item-progress'),
            progressValue: document.getElementById('item-progress-value'),
            tagsInput: document.getElementById('item-tags'),
            editorContainer: document.getElementById('editor-container'),
            saveBtn: document.getElementById('btn-save'),
            deleteBtn: document.getElementById('btn-delete'),
            feedback: document.getElementById('editor-feedback'),
            filterCategory: document.getElementById('kb-filter-category'),
            filterStatus: document.getElementById('kb-filter-status'),
            filterFavorite: document.getElementById('kb-filter-favorite'),
            statsTotal: document.getElementById('kb-total-count'),
            statsUpdated: document.getElementById('kb-last-updated'),
            dashboardTotal: document.getElementById('dashboard-total'),
            dashboardDone: document.getElementById('dashboard-done'),
            dashboardFavorite: document.getElementById('dashboard-favorite'),
            dashboardProgress: document.getElementById('dashboard-progress'),
            progressRing: document.getElementById('chart-progress-ring'),
            progressRingText: document.getElementById('chart-progress-text'),
            categoryBars: document.getElementById('chart-category-bars'),
            weeklyTrend: document.getElementById('chart-weekly-trend'),
            weeklyTrendLabels: document.getElementById('chart-weekly-labels'),
            // ... (keep existing record UI stats)
            recordForm: document.getElementById('record-form'),
            recordDate: document.getElementById('record-date'),
            recordDuration: document.getElementById('record-duration'),
            recordType: document.getElementById('record-type'),
            recordSummary: document.getElementById('record-summary'),
            recordList: document.getElementById('record-list'),
            recordEmpty: document.getElementById('record-empty'),
            saveStatus: document.getElementById('save-status'),
            confirmModal: document.getElementById('kb-confirm-modal'),
            confirmTitle: document.getElementById('kb-confirm-title'),
            confirmMessage: document.getElementById('kb-confirm-message'),
            confirmCancelBtn: document.getElementById('kb-confirm-cancel'),
            confirmOkBtn: document.getElementById('kb-confirm-ok'),
            // Recent records UI
            recentRecordsList: document.getElementById('recent-records-list'),
            recentRecordsEmpty: document.getElementById('recent-records-empty'),
            recentFilterLast7Days: document.getElementById('recent-filter-last-7-days'),
            recentFilterCategory: document.getElementById('recent-filter-category')
        };
    }

    // ... (keep existing debounce logic)
    function bindEvents(state, ui, confirmController) {
        // Toggle Editor / New Item
        if (ui.newBtn) {
            ui.newBtn.addEventListener('click', () => {
                state.currentItemId = null;
                clearEditor(state, ui);
                seedEditorFieldDefaults(ui);
                showEditor(ui, true);

                // Soft guard: prevent future regressions from hiding editor unexpectedly.
                if (ui.editorView && ui.editorView.classList.contains('hidden')) {
                    console.warn('[KB] New-item editor was unexpectedly hidden, forcing visible state.');
                    showEditor(ui, true);
                }

                if (ui.titleInput && typeof ui.titleInput.focus === 'function') {
                    ui.titleInput.focus({ preventScroll: true });
                }

                requestAnimationFrame(() => {
                    if (ui.editorView && ui.editorView.classList.contains('hidden')) {
                        console.warn('[KB] Editor hidden after new-item click, forcing visible state again.');
                        showEditor(ui, true);
                    }
                    if (ui.editorView && typeof ui.editorView.scrollIntoView === 'function') {
                        ui.editorView.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                });

                setFeedback(ui, '已进入新建模式。');
            });
        }

        // Search & Filter
        if (ui.searchInput) {
            ui.searchInput.addEventListener('input', debounce((e) => {
                state.filters.query = e.target.value.trim().toLowerCase();
                refreshListAndDashboard(state, ui);
            }, 300));
        }

        if (ui.filterCategory) {
            ui.filterCategory.addEventListener('change', (e) => {
                state.filters.category = e.target.value;
                refreshListAndDashboard(state, ui);
            });
        }

        if (ui.filterStatus) {
            ui.filterStatus.addEventListener('change', (e) => {
                state.filters.status = e.target.value;
                refreshListAndDashboard(state, ui);
            });
        }

        if (ui.filterFavorite) {
            ui.filterFavorite.addEventListener('change', (e) => {
                state.filters.favoriteOnly = Boolean(e.target.checked);
                refreshListAndDashboard(state, ui);
            });
        }

        // List Selection & Favorite Toggle
        if (ui.listContainer) {
            ui.listContainer.addEventListener('click', (e) => {
                const li = e.target.closest('li');
                const btnFav = e.target.closest('.btn-fav-kb');

                if (btnFav) {
                    e.stopPropagation();
                    const id = btnFav.dataset.id;
                    const item = window.storage.getKnowledgeItems().find(i => i.id === id);
                    if (item) {
                        item.isFavorite = !item.isFavorite;
                        window.storage.saveKnowledgeItem(item);
                        refreshListAndDashboard(state, ui);
                    }
                    return;
                }

                if (li && li.dataset.id) {
                    loadItem(state, ui, li.dataset.id);
                }
            });
        }

        // Editor Actions
        if (ui.saveBtn) {
            ui.saveBtn.addEventListener('click', () => {
                try {
                    const saved = saveCurrentItem(state, ui, { force: true });
                    if (saved) {
                        setFeedback(ui, '条目已保存。');
                    } else if (!state.quill) {
                        setFeedback(ui, '编辑器尚未就绪，暂时无法保存。', true);
                    } else {
                        setFeedback(ui, '当前内容无变化。');
                    }
                } catch (error) {
                    console.error('Save item failed:', error);
                    setFeedback(ui, '保存失败，请稍后重试。', true);
                }
            });
        }

        if (ui.deleteBtn) {
            ui.deleteBtn.addEventListener('click', async () => {
                if (!state.currentItemId) {
                    setFeedback(ui, '当前条目尚未保存，无法删除。', true);
                    return;
                }
                const confirmed = await confirmController.request({
                    title: '删除知识条目',
                    message: '确认删除该条目及其全部学习记录吗？此操作无法撤销。',
                    confirmText: '确认删除',
                    danger: true
                });
                if (!confirmed) return;

                window.storage.deleteKnowledgeItem(state.currentItemId);
                state.currentItemId = null;
                clearEditor(state, ui);
                showEditor(ui, false);
                refreshListAndDashboard(state, ui);
                setFeedback(ui, '条目已删除。');
            });
        }

        // Editor Input Auto-Save Triggers
        const autoSaveInputs = [ui.titleInput, ui.categoryInput, ui.statusInput, ui.progressInput, ui.tagsInput];
        autoSaveInputs.forEach(input => {
            if (!input) return;
            const handleAutoSave = debounce(() => {
                state.editorRuntime.isDirty = true;
                if (input === ui.statusInput || input === ui.progressInput) {
                    applyStatusProgressRule(ui);
                }
                if (canAutoSave(state, ui)) {
                    saveCurrentItem(state, ui);
                }
            }, 1000);
            input.addEventListener('input', handleAutoSave);
            input.addEventListener('change', handleAutoSave);
        });

        // Status/Progress Special Handling
        if (ui.statusInput) {
            ui.statusInput.addEventListener('change', () => {
                applyStatusProgressRule(ui);
                state.editorRuntime.isDirty = true;
                saveCurrentItem(state, ui); // Immediate save on change
            });
        }

        // Quill Text Change
        if (state.quill) {
            state.quill.on('text-change', debounce(() => {
                state.editorRuntime.isDirty = true;
                if (canAutoSave(state, ui)) {
                    saveCurrentItem(state, ui);
                }
            }, 2000));
        }

        // Learning Record
        if (ui.recordForm) {
            ui.recordForm.addEventListener('submit', (e) => {
                e.preventDefault();
                if (!state.currentItemId) {
                    setFeedback(ui, '请先保存知识条目，再添加学习记录。', true);
                    return;
                }
                const date = ui.recordDate.value;
                const duration = parseInt(ui.recordDuration.value, 10);
                const type = ui.recordType.value;
                const summary = ui.recordSummary.value.trim();

                if (!date || !Number.isFinite(duration) || duration <= 0 || !summary) {
                    setFeedback(ui, '请填写完整且有效的学习记录信息。', true);
                    return;
                }

                window.storage.saveLearningRecord({
                    knowledgeId: state.currentItemId,
                    date: dateInputToLocalIso(date),
                    durationMin: duration,
                    noteType: type,
                    summary: summary
                });

                // Reset form but keep date
                ui.recordDuration.value = '30';
                ui.recordSummary.value = '';

                renderRecordList(state, ui);
                refreshListAndDashboard(state, ui); // Update stats
                setFeedback(ui, '学习记录已添加。');
            });
        }

        if (ui.recordList) {
            ui.recordList.addEventListener('click', async (e) => {
                if (e.target.classList.contains('btn-delete-record')) {
                    const id = e.target.dataset.id;
                    const confirmed = await confirmController.request({
                        title: '删除学习记录',
                        message: '确认删除这条学习记录吗？此操作无法撤销。',
                        confirmText: '确认删除',
                        danger: true
                    });
                    if (!confirmed) return;

                    window.storage.deleteLearningRecord(id);
                    renderRecordList(state, ui);
                    refreshListAndDashboard(state, ui);
                }
            });
        }

        // Dashboard Favorites
        if (ui.favoriteList) {
            ui.favoriteList.addEventListener('click', (e) => {
                const link = e.target.closest('.favorite-item-link');
                const removeBtn = e.target.closest('.favorite-remove-btn');

                if (removeBtn) {
                    e.stopPropagation();
                    const id = removeBtn.dataset.id;
                    const item = window.storage.getKnowledgeItems().find(i => i.id === id);
                    if (item) {
                        item.isFavorite = false;
                        window.storage.saveKnowledgeItem(item);
                        refreshListAndDashboard(state, ui);
                    }
                    return;
                }

                if (link) {
                    e.preventDefault();
                    loadItem(state, ui, link.dataset.favoriteKnowledgeId);
                }
            });
        }

        // Recent records filters
        if (ui.recentFilterLast7Days) {
            ui.recentFilterLast7Days.addEventListener('change', (e) => {
                state.recentRecordsFilters.last7DaysOnly = Boolean(e.target.checked);
                renderRecentRecords(state, ui);
            });
        }

        if (ui.recentFilterCategory) {
            ui.recentFilterCategory.addEventListener('change', (e) => {
                state.recentRecordsFilters.category = e.target.value;
                renderRecentRecords(state, ui);
            });
        }
    }

    function refreshListAndDashboard(state, ui) {
        const allItems = window.storage
            .getKnowledgeItems()
            .sort((a, b) => new Date(b.updatedAt || b.updated) - new Date(a.updatedAt || a.updated));
        const allRecords = window.storage.getLearningRecords();
        const recordsTextByKnowledgeId = allRecords.reduce((acc, record) => {
            if (!record.knowledgeId) return acc;
            acc[record.knowledgeId] = `${acc[record.knowledgeId] || ''} ${record.summary || ''}`.trim();
            return acc;
        }, {});

        renderCategoryFilter(allItems, ui, state);
        updateCategoryOptions(allItems, ui);

        const filteredItems = allItems.filter(item =>
            filterKnowledge(item, state.filters, recordsTextByKnowledgeId[item.id] || '')
        );
        renderList(filteredItems, state, ui);
        // ... (rest of refresh logic)
        renderStats(allItems, ui);
        renderFavoriteKnowledgeWidget(ui);
        renderDashboard(allItems, allRecords, ui);
        renderRecentRecords(state, ui);

        if (state.currentItemId) {
            const exists = allItems.some(item => item.id === state.currentItemId);
            if (!exists) {
                state.currentItemId = null;
                clearEditor(state, ui);
                showEditor(ui, false);
            }
        }
    }




    function renderList(items, state, ui) {
        if (!ui.listContainer) return;

        if (!items.length) {
            ui.listContainer.innerHTML = '<li class="kb-empty-item">没有匹配的知识条目</li>';
            return;
        }

        ui.listContainer.innerHTML = items.map(item => {
            const isActive = state.currentItemId === item.id;
            const isFav = Boolean(item.isFavorite);
            // Fix for tags: check existence and length
            const tags = (item.tags && item.tags.length > 0)
                ? ` · ${item.tags.join(', ')}`
                : '';

            return `
            <li data-id="${item.id}" class="${isActive ? 'active' : ''}">
                <div class="kb-item-main">
                    <div class="kb-item-title">${escapeHtml(item.title || '未命名')}</div>
                    <div class="kb-item-meta">${new Date(item.updatedAt || item.updated).toLocaleDateString()} · ${escapeHtml(item.category || '未分类')} · ${statusLabel(item.status)} · ${item.progress}%${escapeHtml(tags)}</div>
                </div>
                <button class="btn-fav-kb ${isFav ? 'active' : ''}" type="button" data-id="${item.id}" aria-pressed="${isFav}" aria-label="${isFav ? '取消收藏知识条目' : '收藏知识条目'}">${isFav ? '★' : '☆'}</button>
            </li>
        `;
        }).join('');
    }

    function renderFavoriteKnowledgeWidget(ui) {
        if (!ui.favoriteList) return;

        const favorites = window.storage.getFavoriteKnowledgeItems().slice(0, 5);

        if (!favorites.length) {
            ui.favoriteList.innerHTML = '<li class="empty-hint">暂无收藏条目</li>';
            return;
        }

        ui.favoriteList.innerHTML = favorites.map(item => `
        <li class="favorite-item-row">
            <a href="#" data-favorite-knowledge-id="${item.id}" class="favorite-item-link">${escapeHtml(item.title || '未命名')}</a>
            <div class="favorite-item-meta">
                <span>${new Date(item.updatedAt || item.updated).toLocaleDateString()}</span>
                <button type="button" class="favorite-remove-btn" data-id="${item.id}" aria-label="取消收藏条目">移除</button>
            </div>
        </li>
    `).join('');
    }

    function renderStats(items, ui) {
        if (ui.statsTotal) ui.statsTotal.textContent = `条目总数: ${items.length}`;

        if (ui.statsUpdated) {
            if (!items.length) {
                ui.statsUpdated.textContent = '最近活动: --';
                return;
            }

            const latest = items
                .map(item => new Date(item.updatedAt || item.updated).getTime())
                .sort((a, b) => b - a)[0];

            ui.statsUpdated.textContent = `最近活动: ${new Date(latest).toLocaleDateString()}`;
        }
    }

    function loadItem(state, ui, itemId) {
        const item = window.storage.getKnowledgeItems().find(entry => entry.id === itemId);
        if (!item) return;

        state.currentItemId = item.id;
        showEditor(ui, true);

        ui.titleInput.value = item.title || '';
        ui.categoryInput.value = item.category || '未分类';
        ui.statusInput.value = item.status || 'todo';
        ui.progressInput.value = String(item.progress || 0);
        ui.progressValue.textContent = `${ui.progressInput.value}%`;
        ui.tagsInput.value = (item.tags || []).join(', ');

        // Load content into Quill
        if (state.quill) {
            // Use sanitizeHtml just in case, though Quill handles safety well usually
            state.quill.clipboard.dangerouslyPasteHTML(sanitizeHtml(item.content || ''));
            state.editorRuntime.lastSavedContent = state.quill.root.innerHTML;
        } else {
            state.editorRuntime.lastSavedContent = '';
        }

        state.editorRuntime.lastSavedSignature = buildPayloadSignature({
            id: state.currentItemId,
            title: item.title || '',
            category: item.category || '未分类',
            status: item.status || 'todo',
            progress: Number(item.progress || 0),
            tags: item.tags || [],
            content: state.editorRuntime.lastSavedContent
        });
        state.editorRuntime.isDirty = false;

        renderRecordList(state, ui);
        refreshListAndDashboard(state, ui);
    }

    function saveCurrentItem(state, ui, options = {}) {
        const payload = collectEditorPayload(state, ui);
        if (!payload) return null;

        const runtime = state.editorRuntime;
        const nextSignature = buildPayloadSignature(payload);
        const unchanged = payload.content === runtime.lastSavedContent && nextSignature === runtime.lastSavedSignature;

        if (!options.force && unchanged) {
            runtime.isDirty = false;
            return null;
        }

        const saved = persistItem(state, payload);
        afterSaveRefreshMeta(state, ui, saved, options);
        return saved;
    }

    function collectEditorPayload(state, ui) {
        if (!state.quill) return null;

        const title = (ui.titleInput.value || '').trim() || '未命名笔记';
        const category = (ui.categoryInput.value || '').trim() || '未分类';
        const status = ui.statusInput.value || 'todo';
        const progress = Number(ui.progressInput.value || 0);
        const normalized = normalizeStatusProgress(status, progress);
        const tags = (ui.tagsInput.value || '')
            .split(',')
            .map(tag => tag.trim())
            .filter(Boolean);

        const content = state.quill.root.innerHTML;

        return {
            id: state.currentItemId,
            title,
            category,
            status: normalized.status,
            progress: normalized.progress,
            tags,
            content
        };
    }

    function persistItem(state, payload) {
        const saved = window.storage.saveKnowledgeItem(payload);
        state.currentItemId = saved.id;
        return saved;
    }

    function afterSaveRefreshMeta(state, ui, saved, options = {}) {
        const runtime = state.editorRuntime;
        runtime.lastSavedContent = saved.content || '';
        // We don't force update editor content here to avoid cursor jumps, unless specific condition met

        runtime.lastSavedSignature = buildPayloadSignature({
            id: saved.id,
            title: saved.title || '',
            category: saved.category || '未分类',
            status: saved.status || 'todo',
            progress: Number(saved.progress || 0),
            tags: saved.tags || [],
            content: runtime.lastSavedContent
        });
        runtime.isDirty = false;

        if (ui.progressValue) {
            ui.progressValue.textContent = `${saved.progress}%`;
        }

        refreshListAndDashboard(state, ui);
        renderRecordList(state, ui);

        if (ui.saveStatus) {
            ui.saveStatus.classList.add('visible');
            setTimeout(() => {
                ui.saveStatus.classList.remove('visible');
            }, 2000);
        }

        if (!options.silent && !ui.saveStatus) {
            // Fallback if no status indicator
            // alert('条目已保存。');
        }
    }

    function buildPayloadSignature(payload) {
        return JSON.stringify({
            id: payload.id || '',
            title: payload.title || '',
            category: payload.category || '',
            status: payload.status || '',
            progress: Number(payload.progress || 0),
            tags: payload.tags || [],
            content: payload.content || ''
        });
    }

    function renderRecordList(state, ui) {
        if (!ui.recordList || !ui.recordEmpty) return;

        if (!state.currentItemId) {
            ui.recordList.innerHTML = '';
            ui.recordEmpty.classList.remove('hidden');
            return;
        }

        const records = window.storage
            .getLearningRecords(state.currentItemId)
            .sort((a, b) => new Date(b.date) - new Date(a.date));

        if (!records.length) {
            ui.recordList.innerHTML = '';
            ui.recordEmpty.classList.remove('hidden');
            return;
        }

        ui.recordEmpty.classList.add('hidden');
        ui.recordList.innerHTML = records.map(record => `
        <li class="record-item">
            <div>
                <div class="record-title">${escapeHtml(record.summary)}</div>
                <div class="record-meta">${new Date(record.date).toLocaleDateString()} · ${record.durationMin} 分钟 · ${record.noteType}</div>
            </div>
            <button type="button" class="btn-outline btn-danger kb-delete-button btn-delete-record" data-id="${record.id}" aria-label="删除学习记录">删除</button>
        </li>
    `).join('');
    }

    function renderDashboard(items, records, ui) {
        const total = items.length;
        const done = items.filter(item => item.status === 'done').length;
        const favorite = items.filter(item => item.isFavorite).length;
        const avgProgress = total ? Math.round(items.reduce((sum, item) => sum + Number(item.progress || 0), 0) / total) : 0;

        if (ui.dashboardTotal) ui.dashboardTotal.textContent = String(total);
        if (ui.dashboardDone) ui.dashboardDone.textContent = String(done);
        if (ui.dashboardFavorite) ui.dashboardFavorite.textContent = String(favorite);
        if (ui.dashboardProgress) ui.dashboardProgress.textContent = `${avgProgress}%`;

        renderProgressRing(avgProgress, ui);
        renderCategoryBars(items, ui);
        renderWeeklyTrend(records, ui);
    }

    function renderProgressRing(percent, ui) {
        if (!ui.progressRing || !ui.progressRingText) return;

        const radius = 52;
        const circumference = 2 * Math.PI * radius;
        const ratio = Math.max(0, Math.min(100, percent)) / 100;

        ui.progressRing.style.strokeDasharray = `${circumference}`;
        ui.progressRing.style.strokeDashoffset = `${circumference * (1 - ratio)}`;
        ui.progressRingText.textContent = `${percent}%`;
    }

    function renderCategoryBars(items, ui) {
        if (!ui.categoryBars) return;

        const map = items.reduce((acc, item) => {
            const key = item.category || '未分类';
            acc[key] = (acc[key] || 0) + 1;
            return acc;
        }, {});

        const entries = Object.entries(map);
        if (!entries.length) {
            ui.categoryBars.innerHTML = '<p class="empty-hint">暂无分类数据</p>';
            return;
        }

        const max = Math.max(...entries.map(entry => entry[1]));
        ui.categoryBars.innerHTML = entries
            .sort((a, b) => b[1] - a[1])
            .map(([name, count]) => {
                const width = max ? Math.round((count / max) * 100) : 0;
                return `
                <div class="category-bar-row">
                    <span class="label">${escapeHtml(name)}</span>
                    <div class="bar-track"><div class="bar-fill" style="width:${width}%"></div></div>
                    <span class="count">${count}</span>
                </div>
            `;
            })
            .join('');
    }

    function renderWeeklyTrend(records, ui) {
        if (!ui.weeklyTrend || !ui.weeklyTrendLabels) return;

        const days = lastSevenDates();
        const totalsByDay = records.reduce((acc, record) => {
            const key = toLocalDateKey(record.date);
            if (!key) return acc;
            acc[key] = (acc[key] || 0) + Number(record.durationMin || 0);
            return acc;
        }, {});

        const totals = days.map(day => {
            const key = toLocalDateKey(day);
            return totalsByDay[key] || 0;
        });

        const width = Math.max(320, Math.floor(ui.weeklyTrend.clientWidth || 320));
        const height = 120;
        const padding = 12;
        const max = Math.max(1, ...totals);

        const points = totals.map((value, index) => {
            const x = padding + (index * ((width - padding * 2) / 6));
            const y = height - padding - ((value / max) * (height - padding * 2));
            return `${x},${y}`;
        }).join(' ');

        ui.weeklyTrend.setAttribute('viewBox', `0 0 ${width} ${height}`);
        ui.weeklyTrend.setAttribute('preserveAspectRatio', 'none');
        ui.weeklyTrend.innerHTML = `
        <polyline class="trend-line" points="${points}"></polyline>
        ${totals.map((value, index) => {
            const x = padding + (index * ((width - padding * 2) / 6));
            const y = height - padding - ((value / max) * (height - padding * 2));
            return `<circle cx="${x}" cy="${y}" r="3" class="trend-point"></circle>`;
        }).join('')}
    `;

        ui.weeklyTrendLabels.innerHTML = days
            .map(day => `<span>${String(day.getMonth() + 1).padStart(2, '0')}/${String(day.getDate()).padStart(2, '0')}</span>`)
            .join('');
    }

    function renderRecentRecords(state, ui) {
        if (!ui.recentRecordsList || !ui.recentRecordsEmpty) return;

        const allItems = window.storage.getKnowledgeItems();
        const allRecords = window.storage.getLearningRecords();

        const itemMap = allItems.reduce((acc, item) => {
            acc[item.id] = item;
            return acc;
        }, {});

        const categories = buildMergedCategories(allItems);
        const currentCategoryCheck = state.recentRecordsFilters.category;

        if (ui.recentFilterCategory) {
            ui.recentFilterCategory.innerHTML = `<option value="all">全部分类</option>` +
                categories.map(cat => {
                    const selected = cat === currentCategoryCheck ? 'selected' : '';
                    return `<option value="${globalEscapeHtml(cat)}" ${selected}>${globalEscapeHtml(cat)}</option>`;
                }).join('');
            ui.recentFilterCategory.value = currentCategoryCheck;
        }

        let filteredRecords = allRecords.slice();

        if (state.recentRecordsFilters.last7DaysOnly) {
            const sevenDaysAgo = new Date();
            sevenDaysAgo.setHours(0, 0, 0, 0);
            sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

            filteredRecords = filteredRecords.filter(record => {
                const recordDate = new Date(record.date);
                return recordDate >= sevenDaysAgo;
            });
        }

        if (state.recentRecordsFilters.category !== 'all') {
            filteredRecords = filteredRecords.filter(record => {
                const item = itemMap[record.knowledgeId];
                return item && item.category === state.recentRecordsFilters.category;
            });
        }

        filteredRecords = filteredRecords
            .filter(record => itemMap[record.knowledgeId])
            .sort((a, b) => new Date(b.date) - new Date(a.date));

        if (!filteredRecords.length) {
            ui.recentRecordsList.innerHTML = '';
            ui.recentRecordsEmpty.classList.remove('hidden');
            return;
        }

        ui.recentRecordsEmpty.classList.add('hidden');
        ui.recentRecordsList.innerHTML = filteredRecords.map(record => {
            const item = itemMap[record.knowledgeId];
            const noteTypeLabel = {
                'text': '文本总结',
                'outline': '结构化提纲',
                'code': '代码片段'
            }[record.noteType] || record.noteType;

            return `
                <li class="recent-record-item" data-record-id="${escapeHtml(record.id)}" data-knowledge-id="${escapeHtml(record.knowledgeId)}">
                    <div class="recent-record-content">
                        <div class="recent-record-title">${escapeHtml(record.summary)}</div>
                        <div class="recent-record-meta">
                            <span class="recent-record-date">${new Date(record.date).toLocaleDateString()}</span>
                            <span class="recent-record-duration">${record.durationMin} 分钟</span>
                            <span class="recent-record-type">${escapeHtml(noteTypeLabel)}</span>
                        </div>
                        <div class="recent-record-knowledge">
                            <span class="recent-record-kb-label">关联知识：</span>
                            <span class="recent-record-kb-title">${escapeHtml(item.title || '未命名')}</span>
                            <span class="recent-record-kb-category">· ${escapeHtml(item.category || '未分类')}</span>
                        </div>
                    </div>
                    <button type="button" class="btn-outline btn-sm btn-jump-kb" data-knowledge-id="${escapeHtml(record.knowledgeId)}" aria-label="跳转到关联知识条目">
                        查看
                    </button>
                </li>
            `;
        }).join('');

        if (ui.recentRecordsList) {
            ui.recentRecordsList.querySelectorAll('.btn-jump-kb').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const knowledgeId = e.currentTarget.dataset.knowledgeId;
                    if (knowledgeId) {
                        loadItem(state, ui, knowledgeId);
                    }
                });
            });
        }
    }

    function seedEditorFieldDefaults(ui) {
        if (ui.recordDate) {
            ui.recordDate.value = formatLocalDateInput(new Date());
        }

        if (ui.progressValue && ui.progressInput) {
            ui.progressValue.textContent = `${ui.progressInput.value || 0}%`;
        }
    }

    function setInitialEditorVisibility(ui) {
        showEditor(ui, false);
    }

    function normalizeStatusProgress(status, progress) {
        const safeProgress = Number.isFinite(progress) ? Math.min(100, Math.max(0, progress)) : 0;
        if (status === 'done') return { status, progress: 100 };
        if (status === 'todo') return { status, progress: 0 };
        return { status, progress: safeProgress };
    }

    function applyStatusProgressRule(ui) {
        if (!ui.statusInput || !ui.progressInput || !ui.progressValue) return;
        const normalized = normalizeStatusProgress(ui.statusInput.value, Number(ui.progressInput.value || 0));
        ui.progressInput.value = String(normalized.progress);
        ui.progressValue.textContent = `${normalized.progress}%`;
    }

    function canAutoSave(state, ui) {
        if (!state.editorRuntime.isDirty) return false;

        const hasInput = [
            ui.titleInput && ui.titleInput.value.trim(),
            state.quill && state.quill.getText().trim().length > 0
        ].some(Boolean);

        return hasInput;
    }

    function showEditor(ui, show) {
        if (!ui.editorView || !ui.emptyState) return;

        ui.editorView.classList.toggle('hidden', !show);
        ui.emptyState.classList.toggle('hidden', show);
    }

    function clearEditor(state, ui) {
        if (ui.titleInput) ui.titleInput.value = '';
        if (ui.categoryInput) ui.categoryInput.value = '未分类';
        if (ui.statusInput) ui.statusInput.value = 'todo';
        if (ui.progressInput) ui.progressInput.value = '0';
        if (ui.progressValue) ui.progressValue.textContent = '0%';
        if (ui.tagsInput) ui.tagsInput.value = '';

        if (state.quill) {
            state.quill.setContents([]);
        }

        if (ui.recordList) ui.recordList.innerHTML = '';
        if (ui.recordEmpty) ui.recordEmpty.classList.remove('hidden');

        state.editorRuntime.isDirty = false;
        state.editorRuntime.lastSavedContent = '';
        state.editorRuntime.lastSavedSignature = '';
    }

    function setFeedback(ui, message, isError = false) {
        if (!ui.feedback) return;

        ui.feedback.textContent = message;
        ui.feedback.classList.toggle('error', isError);

        clearTimeout(setFeedback.timer);
        setFeedback.timer = setTimeout(() => {
            ui.feedback.textContent = '';
            ui.feedback.classList.remove('error');
        }, 2400);
    }

    function statusLabel(status) {
        if (status === 'done') return '已完成';
        if (status === 'doing') return '进行中';
        return '待开始';
    }

    function lastSevenDates() {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const days = [];
        for (let offset = 6; offset >= 0; offset -= 1) {
            const day = new Date(today);
            day.setDate(today.getDate() - offset);
            days.push(day);
        }

        return days;
    }

    function toLocalDateKey(dateLike) {
        const date = new Date(dateLike);
        if (Number.isNaN(date.getTime())) return '';
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    function formatLocalDateInput(dateLike) {
        return toLocalDateKey(dateLike);
    }

    function dateInputToLocalIso(dateInput) {
        const [yearText, monthText, dayText] = String(dateInput || '').split('-');
        const year = Number(yearText);
        const month = Number(monthText);
        const day = Number(dayText);

        if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
            return new Date().toISOString();
        }

        return new Date(year, month - 1, day, 12, 0, 0, 0).toISOString();
    }

    function debounce(fn, wait) {
        let timer = null;
        return function debounced(...args) {
            clearTimeout(timer);
            timer = setTimeout(() => fn.apply(this, args), wait);
        };
    }

    function createConfirmController(ui) {
        const modal = ui.confirmModal;
        const title = ui.confirmTitle;
        const message = ui.confirmMessage;
        const cancelBtn = ui.confirmCancelBtn;
        const okBtn = ui.confirmOkBtn;
        const runtime = {
            resolver: null,
            lastFocused: null,
            keyHandler: null
        };

        function close(result) {
            if (!modal) {
                if (typeof runtime.resolver === 'function') runtime.resolver(Boolean(result));
                runtime.resolver = null;
                return;
            }

            modal.classList.remove('active');
            modal.setAttribute('aria-hidden', 'true');
            document.body.classList.remove('body-locked');

            if (runtime.keyHandler) {
                document.removeEventListener('keydown', runtime.keyHandler, true);
                runtime.keyHandler = null;
            }

            const resolver = runtime.resolver;
            runtime.resolver = null;

            if (runtime.lastFocused && typeof runtime.lastFocused.focus === 'function') {
                runtime.lastFocused.focus({ preventScroll: true });
            }
            runtime.lastFocused = null;

            if (typeof resolver === 'function') {
                resolver(Boolean(result));
            }
        }

        function request(options = {}) {
            if (!modal || !title || !message || !cancelBtn || !okBtn) {
                console.warn('[KB] Confirm modal is missing, reject destructive action by default.');
                return Promise.resolve(false);
            }

            if (runtime.resolver) {
                close(false);
            }

            const dialogTitle = options.title || '确认操作';
            const dialogMessage = options.message || '确认继续当前操作吗？';
            const confirmText = options.confirmText || '确认';
            const danger = Boolean(options.danger);

            title.textContent = dialogTitle;
            message.textContent = dialogMessage;
            okBtn.textContent = confirmText;
            okBtn.classList.toggle('is-danger', danger);

            runtime.lastFocused = document.activeElement;
            modal.classList.add('active');
            modal.setAttribute('aria-hidden', 'false');
            document.body.classList.add('body-locked');

            runtime.keyHandler = event => {
                if (event.key === 'Escape') {
                    event.preventDefault();
                    event.stopPropagation();
                    close(false);
                    return;
                }
                if (event.key === 'Enter') {
                    const activeTag = document.activeElement ? document.activeElement.tagName : '';
                    if (activeTag !== 'TEXTAREA') {
                        event.preventDefault();
                        close(true);
                    }
                }
            };
            document.addEventListener('keydown', runtime.keyHandler, true);

            requestAnimationFrame(() => {
                cancelBtn.focus({ preventScroll: true });
            });

            return new Promise(resolve => {
                runtime.resolver = resolve;
            });
        }

        if (cancelBtn) {
            cancelBtn.addEventListener('click', () => close(false));
        }
        if (okBtn) {
            okBtn.addEventListener('click', () => close(true));
        }
        if (modal) {
            modal.addEventListener('click', event => {
                if (event.target === modal) close(false);
            });
        }

        return { request };
    }

    function sanitizeHtml(html) {
        return String(html || '');
    }

    function escapeHtml(text) {
        return String(text || '')
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    function toPlainText(html) {
        const temp = document.createElement('div');
        temp.innerHTML = String(html || '');
        return temp.textContent || '';
    }

}

function filterKnowledge(item, filters, recordsText) {
    // Status filter
    if (filters.status !== 'all' && item.status !== filters.status) return false;

    // Category filter
    if (filters.category !== 'all' && item.category !== filters.category) return false;

    // Favorite filter
    if (filters.favoriteOnly && !item.isFavorite) return false;

    // Query filter
    if (filters.query) {
        const q = filters.query.toLowerCase();
        const title = (item.title || '').toLowerCase();
        const content = globalToPlainText(item.content || '').toLowerCase();
        const tags = (item.tags || []).join(' ').toLowerCase();
        const records = (recordsText || '').toLowerCase();

        return title.includes(q) || content.includes(q) || tags.includes(q) || records.includes(q);
    }

    return true;
}

const KB_DEFAULT_CATEGORIES = ['未分类', '前端', '后端'];

function buildMergedCategories(items) {
    const dynamic = (items || [])
        .map(item => String(item.category || '').trim())
        .filter(Boolean);

    return Array.from(new Set([...KB_DEFAULT_CATEGORIES, ...dynamic])).sort((a, b) => {
        if (a === '未分类') return -1;
        if (b === '未分类') return 1;
        return a.localeCompare(b, 'zh-CN');
    });
}

function renderCategoryFilter(items, ui, state) {
    if (!ui.filterCategory) return;
    const categories = buildMergedCategories(items);
    const currentCheck = state.filters.category; // current selected

    // Keep "all" option plus dynamic categories
    ui.filterCategory.innerHTML = `<option value="all">全部分类</option>` +
        categories.map(cat => {
            const selected = cat === currentCheck ? 'selected' : '';
            return `<option value="${globalEscapeHtml(cat)}" ${selected}>${globalEscapeHtml(cat)}</option>`;
        }).join('');

    // Ensure UI matches state if "all" or specific category
    ui.filterCategory.value = currentCheck;
}

function updateCategoryOptions(items, ui) {
    if (!ui.categoryInput) return;
    const categories = buildMergedCategories(items);
    const current = String(ui.categoryInput.value || '未分类').trim() || '未分类';
    const selectedValue = categories.includes(current) ? current : '未分类';

    ui.categoryInput.innerHTML = categories
        .map(cat => `<option value="${globalEscapeHtml(cat)}">${globalEscapeHtml(cat)}</option>`)
        .join('');
    ui.categoryInput.value = selectedValue;
}

function globalEscapeHtml(text) {
    return String(text || '')
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function globalToPlainText(html) {
    const temp = document.createElement('div');
    temp.innerHTML = String(html || '');
    return temp.textContent || '';
}
