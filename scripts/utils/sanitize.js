(function () {
    const ALLOWED_TAGS = new Set([
        'P', 'BR', 'STRONG', 'EM', 'B', 'I', 'U', 'H1', 'H2', 'H3', 'UL', 'OL', 'LI',
        'BLOCKQUOTE', 'PRE', 'CODE', 'A', 'HR', 'SPAN', 'IMG'
    ]);

    const URL_ATTRS = new Set(['href', 'src']);
    const COMMON_ATTRS = new Set(['title', 'alt']);

    function isDangerousUrl(value) {
        if (!value) return false;
        const normalized = String(value).trim().toLowerCase();
        return normalized.startsWith('javascript:') || normalized.startsWith('data:');
    }

    function isHttpUrl(value) {
        try {
            const parsed = new URL(String(value));
            return parsed.protocol === 'http:' || parsed.protocol === 'https:';
        } catch (error) {
            return false;
        }
    }

    function sanitizeNode(node) {
        if (node.nodeType === Node.TEXT_NODE) {
            return document.createTextNode(node.textContent || '');
        }

        if (node.nodeType !== Node.ELEMENT_NODE) {
            return document.createTextNode('');
        }

        const tagName = node.tagName.toUpperCase();

        if (!ALLOWED_TAGS.has(tagName)) {
            const fragment = document.createDocumentFragment();
            Array.from(node.childNodes).forEach(child => {
                fragment.appendChild(sanitizeNode(child));
            });
            return fragment;
        }

        const clean = document.createElement(tagName.toLowerCase());

        Array.from(node.attributes).forEach(attr => {
            const name = attr.name.toLowerCase();
            const value = attr.value;

            if (name.startsWith('on')) return;
            if (name === 'style') return;
            const isAnchor = tagName === 'A';
            const isImage = tagName === 'IMG';

            if (!URL_ATTRS.has(name) && !COMMON_ATTRS.has(name) && name !== 'target' && name !== 'rel') return;

            if (URL_ATTRS.has(name) && isDangerousUrl(value)) return;
            if (name === 'src' && isImage && !isHttpUrl(value)) return;
            if (name === 'href' && isAnchor && !isHttpUrl(value)) return;
            if (name === 'src' && !isImage) return;
            if (name === 'href' && !isAnchor) return;

            if (name === 'target') {
                if (!isAnchor) return;
                clean.setAttribute('target', '_blank');
                clean.setAttribute('rel', 'noopener noreferrer');
                return;
            }

            if (name === 'rel' && !isAnchor) return;

            clean.setAttribute(name, value);
        });

        Array.from(node.childNodes).forEach(child => {
            clean.appendChild(sanitizeNode(child));
        });

        return clean;
    }

    function sanitizeHTML(input) {
        const template = document.createElement('template');
        template.innerHTML = String(input || '');

        const wrapper = document.createElement('div');
        Array.from(template.content.childNodes).forEach(node => {
            wrapper.appendChild(sanitizeNode(node));
        });

        return wrapper.innerHTML;
    }

    function htmlToText(input) {
        const temp = document.createElement('div');
        temp.innerHTML = String(input || '');
        return (temp.textContent || temp.innerText || '').trim();
    }

    function escapeHTML(input) {
        return String(input || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/\"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    window.sanitizeUtils = {
        sanitizeHTML,
        htmlToText,
        escapeHTML
    };
})();
