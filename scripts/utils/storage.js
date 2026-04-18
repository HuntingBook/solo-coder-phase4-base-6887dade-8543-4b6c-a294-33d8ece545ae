const KEYS = {
    SCHEMA_VERSION: 'devlog_schema_version',
    BLOG_POSTS: 'devlog_posts',
    KNOWLEDGE_ITEMS: 'devlog_knowledge',
    LEARNING_RECORDS: 'devlog_learning_records',
    SETTINGS: 'devlog_settings'
};

const SCHEMA_VERSION = '1.1.0';

class StorageManager {
    constructor() {
        this.memoryStore = {};
        this.isLocalStorageAvailable = this._checkLocalStorage();
        this.init();
    }

    _checkLocalStorage() {
        try {
            const testKey = '__test__';
            localStorage.setItem(testKey, testKey);
            localStorage.removeItem(testKey);
            return true;
        } catch (error) {
            console.warn('LocalStorage unavailable, falling back to memory store.', error);
            return false;
        }
    }

    _get(key) {
        if (this.isLocalStorageAvailable) {
            try {
                const item = localStorage.getItem(key);
                return item ? JSON.parse(item) : null;
            } catch (error) {
                console.error(`Failed to read key: ${key}`, error);
                return null;
            }
        }

        return this.memoryStore[key] ? JSON.parse(this.memoryStore[key]) : null;
    }

    _set(key, data) {
        const serialized = JSON.stringify(data);

        if (this.isLocalStorageAvailable) {
            try {
                localStorage.setItem(key, serialized);
            } catch (error) {
                console.error(`Failed to write key: ${key}`, error);
            }
        }

        this.memoryStore[key] = serialized;
    }

    _generateId() {
        if (typeof crypto !== 'undefined' && crypto.randomUUID) {
            return crypto.randomUUID();
        }

        return `${Date.now()}-${Math.floor(Math.random() * 1000000)}`;
    }

    _normalizeTags(tags) {
        if (!Array.isArray(tags)) return [];

        const seen = new Set();
        return tags
            .map(tag => String(tag).trim())
            .filter(Boolean)
            .filter(tag => {
                const key = tag.toLowerCase();
                if (seen.has(key)) return false;
                seen.add(key);
                return true;
            });
    }

    _normalizePost(post) {
        const now = new Date().toISOString();
        return {
            id: String(post.id || this._generateId()),
            title: String(post.title || '未命名文章'),
            excerpt: String(post.excerpt || ''),
            content: String(post.content || ''),
            category: String(post.category || '未分类'),
            tags: this._normalizeTags(post.tags || []),
            date: post.date || post.publishedAt || now,
            readTime: Number.isFinite(post.readTime) ? post.readTime : 1,
            isFavorite: Boolean(post.isFavorite)
        };
    }

    _normalizeKnowledgeItem(item) {
        const now = new Date().toISOString();
        const createdAt = item.createdAt || item.created || now;
        const updatedAt = item.updatedAt || item.updated || now;

        const normalizedProgress = Number(item.progress);
        let progress = Number.isFinite(normalizedProgress)
            ? Math.min(100, Math.max(0, normalizedProgress))
            : 0;

        const allowedStatus = ['todo', 'doing', 'done'];
        const status = allowedStatus.includes(item.status) ? item.status : 'todo';

        // Keep status/progress consistent across reads and writes.
        if (status === 'done') {
            progress = 100;
        } else if (status === 'todo') {
            progress = 0;
        }

        return {
            id: String(item.id || this._generateId()),
            title: String(item.title || '未命名笔记'),
            content: String(item.content || ''),
            category: String(item.category || '未分类'),
            tags: this._normalizeTags(item.tags || []),
            progress,
            status,
            isFavorite: Boolean(item.isFavorite),
            createdAt,
            updatedAt,
            // Backward-compatible aliases
            created: createdAt,
            updated: updatedAt
        };
    }

    _normalizeLearningRecord(record) {
        const now = new Date().toISOString();
        const noteType = ['text', 'outline', 'code'].includes(record.noteType) ? record.noteType : 'text';
        const duration = Number(record.durationMin);

        return {
            id: String(record.id || this._generateId()),
            knowledgeId: String(record.knowledgeId || ''),
            date: record.date || now,
            summary: String(record.summary || ''),
            noteType,
            durationMin: Number.isFinite(duration) && duration >= 0 ? duration : 0,
            createdAt: record.createdAt || now
        };
    }

    init() {
        if (!Array.isArray(this._get(KEYS.BLOG_POSTS))) {
            this._set(KEYS.BLOG_POSTS, []);
            this.seedData();
        }

        if (!Array.isArray(this._get(KEYS.KNOWLEDGE_ITEMS))) {
            this._set(KEYS.KNOWLEDGE_ITEMS, []);
        }

        if (!Array.isArray(this._get(KEYS.LEARNING_RECORDS))) {
            this._set(KEYS.LEARNING_RECORDS, []);
        }

        if (!this._get(KEYS.SETTINGS)) {
            this._set(KEYS.SETTINGS, { theme: 'light' });
        }

        this.runMigrationsIfNeeded();
    }

    runMigrationsIfNeeded() {
        const currentVersion = this._get(KEYS.SCHEMA_VERSION);
        if (currentVersion === SCHEMA_VERSION) return;

        const posts = (this._get(KEYS.BLOG_POSTS) || []).map(post => this._normalizePost(post));
        const knowledgeItems = (this._get(KEYS.KNOWLEDGE_ITEMS) || []).map(item =>
            this._normalizeKnowledgeItem(item)
        );
        const records = (this._get(KEYS.LEARNING_RECORDS) || []).map(record =>
            this._normalizeLearningRecord(record)
        );

        this._set(KEYS.BLOG_POSTS, posts);
        this._set(KEYS.KNOWLEDGE_ITEMS, knowledgeItems);
        this._set(KEYS.LEARNING_RECORDS, records.filter(record => record.knowledgeId));
        this._set(KEYS.SCHEMA_VERSION, SCHEMA_VERSION);
    }

    // Blog methods
    getPosts() {
        const posts = (this._get(KEYS.BLOG_POSTS) || []).map(post => this._normalizePost(post));
        this._set(KEYS.BLOG_POSTS, posts);
        return posts;
    }

    savePosts(posts) {
        const normalized = (posts || []).map(post => this._normalizePost(post));
        this._set(KEYS.BLOG_POSTS, normalized);
        return normalized;
    }

    getPostById(id) {
        return this.getPosts().find(post => post.id === id) || null;
    }

    getFavoritePosts() {
        return this.getPosts()
            .filter(post => Boolean(post.isFavorite))
            .sort((a, b) => new Date(b.date) - new Date(a.date));
    }

    // Knowledge methods
    getKnowledgeItems() {
        const items = (this._get(KEYS.KNOWLEDGE_ITEMS) || []).map(item => this._normalizeKnowledgeItem(item));
        this._set(KEYS.KNOWLEDGE_ITEMS, items);
        return items;
    }

    getFavoriteKnowledgeItems() {
        return this.getKnowledgeItems()
            .filter(item => Boolean(item.isFavorite))
            .sort((a, b) => new Date(b.updatedAt || b.updated) - new Date(a.updatedAt || a.updated));
    }

    saveKnowledgeItem(item) {
        const items = this.getKnowledgeItems();
        const now = new Date().toISOString();
        const incoming = this._normalizeKnowledgeItem(item || {});
        const index = items.findIndex(existing => existing.id === incoming.id);

        let storedItem;

        if (index > -1) {
            storedItem = this._normalizeKnowledgeItem({
                ...items[index],
                ...incoming,
                createdAt: items[index].createdAt || items[index].created || now,
                created: items[index].createdAt || items[index].created || now,
                updatedAt: now,
                updated: now
            });
            items[index] = storedItem;
        } else {
            storedItem = this._normalizeKnowledgeItem({
                ...incoming,
                id: incoming.id || this._generateId(),
                createdAt: now,
                updatedAt: now,
                created: now,
                updated: now
            });
            items.push(storedItem);
        }

        this._set(KEYS.KNOWLEDGE_ITEMS, items);
        return storedItem;
    }

    deleteKnowledgeItem(id) {
        const items = this.getKnowledgeItems().filter(item => item.id !== id);
        this._set(KEYS.KNOWLEDGE_ITEMS, items);

        const records = this.getLearningRecords().filter(record => record.knowledgeId !== id);
        this._set(KEYS.LEARNING_RECORDS, records);
    }

    // Learning record methods
    getLearningRecords(knowledgeId = null) {
        const records = (this._get(KEYS.LEARNING_RECORDS) || []).map(record =>
            this._normalizeLearningRecord(record)
        );
        this._set(KEYS.LEARNING_RECORDS, records);

        if (!knowledgeId) return records;
        return records.filter(record => record.knowledgeId === knowledgeId);
    }

    saveLearningRecord(record) {
        const records = this.getLearningRecords();
        const normalized = this._normalizeLearningRecord(record || {});
        const index = records.findIndex(item => item.id === normalized.id);

        if (index > -1) {
            records[index] = { ...records[index], ...normalized };
        } else {
            records.push(normalized);
        }

        this._set(KEYS.LEARNING_RECORDS, records);
        return normalized;
    }

    deleteLearningRecord(id) {
        const records = this.getLearningRecords().filter(record => record.id !== id);
        this._set(KEYS.LEARNING_RECORDS, records);
    }

    // Shared methods
    toggleFavorite(id, type) {
        const key = type === 'blog' ? KEYS.BLOG_POSTS : KEYS.KNOWLEDGE_ITEMS;
        const items = this._get(key) || [];
        const index = items.findIndex(item => item.id === id);

        if (index < 0) return false;

        items[index].isFavorite = !items[index].isFavorite;
        if (key === KEYS.KNOWLEDGE_ITEMS) {
            items[index].updatedAt = new Date().toISOString();
            items[index].updated = items[index].updatedAt;
        }

        this._set(key, items);
        return Boolean(items[index].isFavorite);
    }

    getSettings() {
        return this._get(KEYS.SETTINGS) || { theme: 'light' };
    }

    setSettings(settings) {
        const current = this.getSettings();
        const merged = { ...current, ...settings };
        this._set(KEYS.SETTINGS, merged);
        return merged;
    }

    getTheme() {
        return this.getSettings().theme || 'light';
    }

    setTheme(theme) {
        return this.setSettings({ theme });
    }

    seedData() {
        const now = Date.now();
        const mockPosts = [
            {
                id: '1',
                title: '欢迎来到我的 DevLog',
                excerpt: '这是使用原生 JS 构建的个人博客的第一个条目。',
                content: '<p>欢迎！这个平台用于记录学习过程、沉淀技术心得与复盘结果。</p><p>目标是简洁、稳定、可扩展。</p>',
                tags: ['常规', '更新'],
                category: '个人',
                date: new Date(now).toISOString(),
                readTime: 2,
                isFavorite: false
            },
            {
                id: '2',
                title: '深入理解 CSS 变量',
                excerpt: 'CSS 自定义属性是主题化和设计系统落地的关键能力。',
                content: '<p>通过 CSS 变量可以在不重写组件样式的前提下快速切换主题。</p><p>这也是本项目深浅色模式的基础。</p>',
                tags: ['CSS', '前端'],
                category: '前端',
                date: new Date(now - 86400000).toISOString(),
                readTime: 4,
                isFavorite: false
            },
            {
                id: '3',
                title: 'JavaScript 防抖与节流实践',
                excerpt: '高频输入和滚动场景下，防抖与节流是性能优化常规手段。',
                content: '<p>防抖适合输入框搜索，节流适合滚动和拖拽。</p><p>关键是根据交互目标选择策略。</p>',
                tags: ['JavaScript', '性能'],
                category: '前端',
                date: new Date(now - 2 * 86400000).toISOString(),
                readTime: 5,
                isFavorite: false
            },
            {
                id: '4',
                title: 'REST API 版本管理策略',
                excerpt: '接口版本管理能降低客户端升级风险，是后端演进的重要基础。',
                content: '<p>常见方式包括路径版本号、Header 版本号和兼容字段扩展。</p>',
                tags: ['后端', 'API'],
                category: '后端',
                date: new Date(now - 3 * 86400000).toISOString(),
                readTime: 6,
                isFavorite: false
            },
            {
                id: '5',
                title: 'Node.js 日志分层规范',
                excerpt: '结构化日志与分级输出可以显著提升线上问题排查效率。',
                content: '<p>建议统一日志字段，按 traceId 串联请求链路。</p>',
                tags: ['Node.js', '可观测性'],
                category: '后端',
                date: new Date(now - 4 * 86400000).toISOString(),
                readTime: 4,
                isFavorite: false
            },
            {
                id: '6',
                title: '前端可访问性自查清单',
                excerpt: '从语义标签到键盘操作，可访问性不是附加项而是基础质量。',
                content: '<p>优先检查语义化结构、焦点顺序、aria 语义和颜色对比度。</p>',
                tags: ['前端', 'a11y'],
                category: '前端',
                date: new Date(now - 5 * 86400000).toISOString(),
                readTime: 3,
                isFavorite: false
            },
            {
                id: '7',
                title: '本地存储版本迁移设计',
                excerpt: '前端本地存储也需要 schema 版本与迁移机制，避免历史数据损坏。',
                content: '<p>通过 schema version + migration，可平滑升级老数据结构。</p>',
                tags: ['架构', '本地存储'],
                category: '工程',
                date: new Date(now - 6 * 86400000).toISOString(),
                readTime: 5,
                isFavorite: false
            },
            {
                id: '8',
                title: '知识库产品化迭代复盘',
                excerpt: '从功能堆叠到可用性优先，稳定体验是长期价值的基础。',
                content: '<p>减少高风险交互，提升确定性反馈，优先保证核心路径可达。</p>',
                tags: ['复盘', '产品'],
                category: '个人',
                date: new Date(now - 7 * 86400000).toISOString(),
                readTime: 4,
                isFavorite: false
            }
        ];

        this._set(KEYS.BLOG_POSTS, mockPosts.map(post => this._normalizePost(post)));
    }
}

window.StorageManager = StorageManager;

try {
    window.storage = new StorageManager();
    console.log('StorageManager initialized successfully.');
} catch (error) {
    console.error('StorageManager initialization failed:', error);
}
