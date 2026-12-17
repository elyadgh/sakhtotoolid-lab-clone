// developed by web-premium.ir
(function () {
    'use strict';
    const active = new Map();
    const pending = new Map();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let nextId = Date.now();
    const svg = path => '<svg aria-hidden="true" viewBox="0 0 24 24">' + path + '</svg>';
    const icons = {
        success: svg('<path fill-rule="evenodd" d="M12 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24ZM5 12l2-2 3 3 7-7 2 2-9 9Z"/>'),
        error: svg('<path fill-rule="evenodd" d="M12 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24Zm-1.5 5h3l-.4 9h-2.2ZM12 16a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z"/>'),
        loading: ''
    };

    function close(id, swiped = false) {
        pending.delete(String(id));
        const entry = active.get(String(id));
        if (!entry) return;
        active.delete(String(id));
        clearTimeout(entry.timer);
        const node = entry.node;
        if (reduced.matches) return node.remove();
        node.classList.add('hmyt-toast-leaving');
        if (entry.loading) {
            // Keep the slot until the exit finishes, then release it before inserting the result.
            const exit = node.getAnimations?.().find(a => a.animationName === 'hmyt-toast-out');
            if (!exit) return node.remove();
            const remove = () => node.remove();
            node.hmytExit = exit.finished.then(remove, remove);
            return;
        }
        if (swiped) node.style.visibility = 'hidden';
        setTimeout(() => {
            if (!node.isConnected) return;
            node.style.height = node.offsetHeight + 'px';
            node.style.visibility = 'hidden';
            node.style.transition = 'height .3s, padding .3s, margin .3s';
            requestAnimationFrame(() => {
                node.style.height = node.style.padding = node.style.margin = '0';
                setTimeout(() => node.remove(), 300);
            });
        }, swiped ? 0 : 500);
    }

    function pause(id) {
        const entry = active.get(String(id));
        if (!entry || !entry.timer) return;
        clearTimeout(entry.timer);
        entry.timer = null;
        entry.remaining -= performance.now() - entry.started;
        entry.node.classList.remove('hmyt-toast-running');
    }

    function resume(id) {
        const entry = active.get(String(id));
        if (!entry || entry.loading || entry.timer || entry.entering || entry.dragging ||
            document.hidden || entry.node.matches(':hover, :focus-within')) return;
        entry.node.classList.add('hmyt-toast-running');
        entry.started = performance.now();
        entry.timer = setTimeout(() => close(id), entry.remaining);
    }

    function bind(entry, id) {
        const node = entry.node;
        node.querySelector('button').onclick = () => close(id);
        node.onmouseenter = () => pause(id);
        node.onmouseleave = () => resume(id);
        node.addEventListener('focusin', () => pause(id));
        node.addEventListener('focusout', () => resume(id));
        node.onpointerdown = e => {
            if (!e.isPrimary || e.button !== 0 || e.target.closest('button') || entry.entering) return;
            pause(id);
            entry.dragging = true;
            node.setPointerCapture(e.pointerId);
            const limit = node.offsetWidth * .8;
            node.onpointermove = move => {
                const dx = move.clientX - e.clientX;
                node.style.transform = 'translateX(' + dx + 'px)';
                node.style.opacity = Math.max(0, 1 - Math.abs(dx) / limit);
            };
            node.onpointerup = node.onpointercancel = end => {
                node.onpointermove = node.onpointerup = node.onpointercancel = null;
                entry.dragging = false;
                node.style.transform = node.style.opacity = '';
                if (end.type === 'pointerup' && Math.abs(end.clientX - e.clientX) >= limit) close(id, true);
                else resume(id);
            };
        };
        // Start the countdown after the entrance, even if the theme disables animations.
        entry.entering = true;
        setTimeout(() => {
            if (active.get(id) !== entry) return;
            entry.entering = false;
            resume(id);
        }, reduced.matches ? 0 : 500);
    }

    function make(type, message, id, position = 'right') {
        if (!Object.prototype.hasOwnProperty.call(icons, type)) type = 'success';
        if (id == null || id === '') id = ++nextId;
        const key = String(id);
        let wrapper = document.getElementById('toast-message-wrapper');
        if (!wrapper) {
            wrapper = document.createElement('div');
            wrapper.id = 'toast-message-wrapper';
            document.body.appendChild(wrapper);
        }
        if (position !== 'left' && position !== 'top') position = 'right';
        let stack = wrapper.querySelector('.hmyt-toast-' + position);
        if (!stack) {
            stack = document.createElement('div');
            stack.className = 'hmyt-toast-stack hmyt-toast-' + position;
            wrapper.appendChild(stack);
        }
        const previous = active.get(key);
        pending.delete(key);
        if (previous?.loading && type !== 'loading') close(key);
        else if (previous) clearTimeout(previous.timer);
        if (type !== 'loading') {
            const exits = Array.from(stack.querySelectorAll('.loading.hmyt-toast-leaving'), n => n.hmytExit);
            if (exits.length) {
                const ready = Promise.all(exits);
                pending.set(key, ready);
                ready.then(() => {
                    if (pending.get(key) === ready) make(type, message, id, position);
                });
                return id;
            }
        }
        const loading = type === 'loading';
        const node = document.createElement('div');
        node.id = 'toast__' + key;
        node.className = 'toast-message-item ' + type;
        node.setAttribute('role', type === 'error' ? 'alert' : 'status');
        node.innerHTML = '<span class="toast-message-item-icon" aria-hidden="true">' + icons[type] + '</span>' +
            '<div class="toast-message-item-text"></div>' +
            (loading ? '' : '<button type="button" class="toast-message-item-close" aria-label="بستن پیام">' +
                svg('<path d="M6 6l12 12M18 6 6 18"/>') + '</button><div class="toast-message-item-progressbar"></div>');
        node.querySelector('.toast-message-item-text').textContent = message;
        const old = document.getElementById(node.id);
        if (old && old.parentNode === stack) old.replaceWith(node);
        else {
            if (old && wrapper.contains(old)) old.remove();
            stack.appendChild(node);
        }
        const entry = { node, loading, remaining: 4000 };
        active.set(key, entry);
        if (!loading) bind(entry, key);
        return id;
    }

    window.addEventListener('blur', () => active.forEach((_, id) => pause(id)));
    window.addEventListener('focus', () => active.forEach((_, id) => resume(id)));
    document.addEventListener('visibilitychange', () => active.forEach((_, id) => document.hidden ? pause(id) : resume(id)));
    window.toast = {
        success: (message, id, position) => make('success', message, id, position),
        error: (message, id, position) => make('error', message, id, position),
        loading: (message, id, position) => make('loading', message, id, position),
        make, close: id => close(id), closeLoading: id => close(id),
        closeStart: resume, closePause: pause, closeUnPause: resume
    };
})();
;