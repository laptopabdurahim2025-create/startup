/**
 * ================================================================
 *  ZUKKO AI - ULTIMATE EDITION v3.0
 *  Full-Stack SPA Application
 * ================================================================
 *  Architecture:
 *    - Storage    : localStorage wrapper
 *    - Auth       : Role-based authentication (Admin/Doctor/Teacher/Student)
 *    - Router     : Template-based SPA routing
 *    - DOM        : UI manipulation helpers
 *    - Toast      : Notification system
 *    - Dashboard  : Main dashboard controller
 *    - Admin      : Admin panel controller
 *    - Chat       : AI chat controller (Groq API)
 *    - Notes      : Notes CRUD controller
 *    - Tools      : Ariza generator & utilities
 *    - Settings   : User settings controller
 *    - App        : Main entry point
 * ================================================================
 */

'use strict';

// ================================================================
//  1. STORAGE SERVICE
// ================================================================
const Storage = {
    /**
     * Get a value from localStorage, parsed as JSON.
     * @param {string} key - The storage key.
     * @param {*} defaultVal - Default value if key doesn't exist.
     * @returns {*} The parsed value or defaultVal.
     */
    get(key, defaultVal) {
        try {
            const item = localStorage.getItem(`zukko_${key}`);
            return item ? JSON.parse(item) : defaultVal;
        } catch (e) {
            console.error(`[Storage] Error reading key "${key}":`, e);
            return defaultVal;
        }
    },

    /**
     * Set a value in localStorage as JSON.
     * @param {string} key - The storage key.
     * @param {*} val - The value to store.
     */
    set(key, val) {
        try {
            localStorage.setItem(`zukko_${key}`, JSON.stringify(val));
        } catch (e) {
            console.error(`[Storage] Error writing key "${key}":`, e);
        }
    },

    /**
     * Remove a key from localStorage.
     * @param {string} key
     */
    remove(key) {
        localStorage.removeItem(`zukko_${key}`);
    },

    // --- User Collection ---
    getUsers() {
        return this.get('users', []);
    },

    findUser(username) {
        return this.getUsers().find(u => u.username === username);
    },

    saveUser(user) {
        const users = this.getUsers();
        users.push(user);
        this.set('users', users);
    },

    updateUser(id, updates) {
        const users = this.getUsers().map(u => {
            if (u.id === id) return { ...u, ...updates };
            return u;
        });
        this.set('users', users);
    },

    deleteUser(id) {
        const users = this.getUsers().filter(u => u.id !== id);
        this.set('users', users);
    },

    // --- Posts Collection ---
    getPosts() {
        return this.get('posts', []);
    },

    addPost(post) {
        const posts = this.getPosts();
        posts.unshift(post); // newest first
        this.set('posts', posts);
    },

    deletePost(id) {
        const posts = this.getPosts().filter(p => p.id !== id);
        this.set('posts', posts);
    },

    // --- Tasks Collection ---
    getTasks() {
        return this.get('tasks', []);
    },

    addTask(task) {
        const tasks = this.getTasks();
        tasks.unshift(task);
        this.set('tasks', tasks);
    },

    updateTask(id, updates) {
        const tasks = this.getTasks().map(t => {
            if (t.id === id) return { ...t, ...updates };
            return t;
        });
        this.set('tasks', tasks);
    },

    deleteTask(id) {
        const tasks = this.getTasks().filter(t => t.id !== id);
        this.set('tasks', tasks);
    },

    // --- Notes Collection ---
    getNotes(userId) {
        return this.get(`notes_${userId}`, []);
    },

    saveNotes(userId, notes) {
        this.set(`notes_${userId}`, notes);
    },

    // --- Chat History ---
    getChatHistory(userId) {
        return this.get(`chat_${userId}`, []);
    },

    saveChatHistory(userId, messages) {
        this.set(`chat_${userId}`, messages);
    },

    // --- Clear All ---
    clearAll() {
        const keys = Object.keys(localStorage).filter(k => k.startsWith('zukko_'));
        keys.forEach(k => localStorage.removeItem(k));
    }
};


// ================================================================
//  2. AUTHENTICATION SERVICE
// ================================================================
const Auth = {
    /** @type {Object|null} Current user session */
    user: null,

    /** Admin credentials (hardcoded as requested) */
    ADMIN_USERNAME: 'ADMIN',
    ADMIN_PASSWORD: 'ABBOUD2012',

    /**
     * Initialize auth - check for existing session.
     */
    init() {
        const session = sessionStorage.getItem('zukko_session');
        if (session) {
            try {
                Auth.user = JSON.parse(session);
                Auth._enterApp();
            } catch (e) {
                sessionStorage.removeItem('zukko_session');
                DOM.showAuth();
            }
        } else {
            DOM.showAuth();
        }
    },

    /**
     * Attempt to log in with provided credentials.
     */
    login() {
        const username = document.getElementById('login-username').value.trim();
        const password = document.getElementById('login-password').value;

        if (!username || !password) {
            return Toast.show('Login va parolni kiriting!', 'error');
        }

        // Check for Admin
        if (username === Auth.ADMIN_USERNAME && password === Auth.ADMIN_PASSWORD) {
            Auth._createSession({
                id: 'admin_master',
                username: 'ADMIN',
                role: 'admin',
                xp: 9999,
                createdAt: Date.now()
            });
            Toast.show('Admin sifatida kirdingiz!', 'success');
            return;
        }

        // Check registered users
        const found = Storage.getUsers().find(
            u => u.username === username && u.password === password
        );

        if (found) {
            Auth._createSession(found);
            Toast.show(`Xush kelibsiz, ${found.username}!`, 'success');
        } else {
            Toast.show("Login yoki parol noto'g'ri!", 'error');
        }
    },

    /**
     * Register a new user.
     */
    register() {
        const username = document.getElementById('reg-username').value.trim();
        const password = document.getElementById('reg-password').value;
        const role = document.getElementById('reg-role').value;

        // Validation
        if (!username || !password) {
            return Toast.show("Barcha maydonlarni to'ldiring!", 'error');
        }

        if (username.length < 3) {
            return Toast.show("Login kamida 3 ta belgi bo'lishi kerak!", 'error');
        }

        if (password.length < 4) {
            return Toast.show("Parol kamida 4 ta belgi bo'lishi kerak!", 'error');
        }

        if (username.toUpperCase() === 'ADMIN') {
            return Toast.show("Bu login band!", 'error');
        }

        if (Storage.findUser(username)) {
            return Toast.show("Bu login allaqachon mavjud!", 'error');
        }

        const newUser = {
            id: Auth._generateId(),
            username: username,
            password: password,
            role: role,
            xp: 0,
            level: 1,
            createdAt: Date.now()
        };

        Storage.saveUser(newUser);
        Toast.show("Muvaffaqiyatli ro'yxatdan o'tdingiz!", 'success');

        // Switch to login
        document.getElementById('reg-username').value = '';
        document.getElementById('reg-password').value = '';
        DOM.toggleAuthMode();
    },

    /**
     * Create a session and enter the app.
     * @param {Object} userData
     */
    _createSession(userData) {
        Auth.user = userData;
        sessionStorage.setItem('zukko_session', JSON.stringify(userData));
        Auth._enterApp();
    },

    /**
     * Enter the main application.
     */
    _enterApp() {
        document.getElementById('auth-layer').classList.add('hidden');
        const appContainer = document.getElementById('app-container');
        appContainer.classList.remove('hidden');
        appContainer.style.display = 'flex';
        App.start();
    },

    /**
     * Log out and reload.
     */
    logout() {
        sessionStorage.removeItem('zukko_session');
        Toast.show('Tizimdan chiqdingiz', 'info');
        setTimeout(() => window.location.reload(), 500);
    },

    /**
     * Get current user's role.
     * @returns {string}
     */
    getRole() {
        return Auth.user ? Auth.user.role : 'guest';
    },

    /**
     * Check if current user is admin.
     * @returns {boolean}
     */
    isAdmin() {
        return Auth.getRole() === 'admin';
    },

    /**
     * Generate a unique ID.
     * @returns {string}
     */
    _generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
    }
};


// ================================================================
//  3. ROUTER
// ================================================================
const Router = {
    /** @type {string} Current route */
    current: 'dashboard',

    /** Route metadata */
    routes: {
        dashboard: { title: 'Dashboard', breadcrumb: 'Bosh sahifa', icon: 'fa-grid-2' },
        chat: { title: 'AI Assistant', breadcrumb: 'AI Suhbat', icon: 'fa-robot' },
        ariza: { title: 'Ariza Generator', breadcrumb: 'Ariza', icon: 'fa-file-signature' },
        notes: { title: 'Eslatmalar', breadcrumb: 'Qaydlar', icon: 'fa-sticky-note' },
        admin: { title: 'Admin Panel', breadcrumb: 'Boshqaruv', icon: 'fa-shield-halved', role: 'admin' },
        doctor: { title: 'Doktor Kabineti', breadcrumb: 'Tibbiyot', icon: 'fa-stethoscope', role: 'doctor' },
        teacher: { title: "O'qituvchi", breadcrumb: "Ta'lim", icon: 'fa-chalkboard-user', role: 'teacher' },
        settings: { title: 'Sozlamalar', breadcrumb: 'Sozlamalar', icon: 'fa-gear' }
    },

    /**
     * Navigate to a route.
     * @param {string} route
     */
    go(route) {
        const meta = Router.routes[route];
        if (!meta) {
            Toast.show('Sahifa topilmadi!', 'error');
            return;
        }

        // Permission check
        if (meta.role) {
            const userRole = Auth.getRole();
            if (userRole !== meta.role && userRole !== 'admin') {
                Toast.show("Bu sahifaga kirish huquqingiz yo'q!", 'error');
                return;
            }
        }

        Router.current = route;

        // Update top bar
        const pageTitle = document.getElementById('page-title');
        const breadcrumb = document.getElementById('breadcrumb-text');
        if (pageTitle) pageTitle.textContent = meta.title;
        if (breadcrumb) breadcrumb.textContent = meta.breadcrumb;

        // Update sidebar active state
        document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
        const activeItem = document.querySelector(`.nav-item[data-page="${route}"]`);
        if (activeItem) activeItem.classList.add('active');

        // Render the view
        Router._render(route);
    },

    /**
     * Render a view from its template.
     * @param {string} route
     */
    _render(route) {
        const container = document.getElementById('content-area');
        const template = document.getElementById(`view-${route}`);

        if (!template) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-exclamation-triangle"></i>
                    <h3>Sahifa topilmadi</h3>
                    <p>"${route}" sahifasi mavjud emas.</p>
                </div>
            `;
            return;
        }

        // Clone template content
        container.innerHTML = '';
        const content = template.content.cloneNode(true);
        container.appendChild(content);

        // Scroll to top
        container.scrollTop = 0;

        // Post-render initialization
        Router._postRender(route);
    },

    /**
     * Run post-render logic for a route.
     * @param {string} route
     */
    _postRender(route) {
        switch (route) {
            case 'dashboard':
                Dashboard.init();
                break;
            case 'admin':
                Admin.init();
                break;
            case 'chat':
                Chat.init();
                break;
            case 'notes':
                Notes.init();
                break;
            case 'ariza':
                Tools.initAriza();
                break;
            case 'settings':
                Settings.init();
                break;
            case 'doctor':
            case 'teacher':
                // Static views, no special init needed
                break;
        }
    }
};


// ================================================================
//  4. DOM HELPERS
// ================================================================
const DOM = {
    /**
     * Show the authentication layer.
     */
    showAuth() {
        document.getElementById('auth-layer').classList.remove('hidden');
        const app = document.getElementById('app-container');
        app.classList.add('hidden');
        app.style.display = 'none';
    },

    /**
     * Toggle between login and register forms.
     */
    toggleAuthMode() {
        document.getElementById('login-form').classList.toggle('hidden');
        document.getElementById('register-form').classList.toggle('hidden');
    },

    /**
     * Toggle mobile sidebar.
     */
    toggleSidebar() {
        document.getElementById('sidebar').classList.toggle('mobile-open');
    },

    /**
     * Safely get an element's value.
     * @param {string} id
     * @returns {string}
     */
    val(id) {
        const el = document.getElementById(id);
        return el ? el.value.trim() : '';
    },

    /**
     * Safely set an element's text content.
     * @param {string} id
     * @param {string} text
     */
    setText(id, text) {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
    },

    /**
     * Safely set an element's innerHTML.
     * @param {string} id
     * @param {string} html
     */
    setHTML(id, html) {
        const el = document.getElementById(id);
        if (el) el.innerHTML = html;
    },

    /**
     * Create an HTML element from a string.
     * @param {string} html
     * @returns {HTMLElement}
     */
    createElement(html) {
        const template = document.createElement('template');
        template.innerHTML = html.trim();
        return template.content.firstChild;
    },

    /**
     * Format a timestamp to a readable date string.
     * @param {number} timestamp
     * @returns {string}
     */
    formatDate(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        const diff = now - date;

        // Less than 1 minute
        if (diff < 60000) return 'Hozirgina';
        // Less than 1 hour
        if (diff < 3600000) return `${Math.floor(diff / 60000)} daqiqa oldin`;
        // Less than 24 hours
        if (diff < 86400000) return `${Math.floor(diff / 3600000)} soat oldin`;
        // Less than 7 days
        if (diff < 604800000) return `${Math.floor(diff / 86400000)} kun oldin`;

        return date.toLocaleDateString('uz-UZ', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    },

    /**
     * Escape HTML to prevent XSS.
     * @param {string} str
     * @returns {string}
     */
    escapeHTML(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }
};


// ================================================================
//  5. TOAST NOTIFICATION SYSTEM
// ================================================================
const Toast = {
    /**
     * Show a toast notification.
     * @param {string} message
     * @param {'success'|'error'|'info'|'warning'} type
     * @param {number} duration - Duration in ms
     */
    show(message, type = 'info', duration = 4000) {
        const container = document.getElementById('toast-container');
        if (!container) return;

        const icons = {
            success: 'fa-check-circle',
            error: 'fa-times-circle',
            info: 'fa-info-circle',
            warning: 'fa-exclamation-triangle'
        };

        const id = 'toast_' + Date.now();
        const toast = DOM.createElement(`
            <div class="toast toast-${type}" id="${id}">
                <div class="toast-icon">
                    <i class="fas ${icons[type] || icons.info}"></i>
                </div>
                <div class="toast-message">${DOM.escapeHTML(message)}</div>
                <button class="btn btn-ghost" style="padding: 4px 8px; font-size: 0.8rem; color: var(--text-muted);" onclick="Toast.dismiss('${id}')">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        `);

        container.appendChild(toast);

        // Auto-dismiss
        setTimeout(() => Toast.dismiss(id), duration);
    },

    /**
     * Dismiss a toast by ID.
     * @param {string} id
     */
    dismiss(id) {
        const el = document.getElementById(id);
        if (el) {
            el.style.opacity = '0';
            el.style.transform = 'translateX(100%)';
            el.style.transition = 'all 0.3s ease';
            setTimeout(() => el.remove(), 300);
        }
    }
};


// ================================================================
//  6. DASHBOARD CONTROLLER
// ================================================================
const Dashboard = {
    /**
     * Initialize the dashboard view.
     */
    init() {
        // Set welcome name
        DOM.setText('dash-welcome-name', Auth.user.username);

        // Load stats
        const posts = Storage.getPosts();
        const tasks = Storage.getTasks();
        const user = Auth.user;

        DOM.setText('dash-news-count', posts.length.toString());
        DOM.setText('dash-task-count', tasks.length.toString());
        DOM.setText('dash-xp', (user.xp || 0).toString());

        // Calculate level
        const xp = user.xp || 0;
        const level = Math.floor(xp / 100) + 1;
        const xpProgress = (xp % 100);
        DOM.setText('dash-level', level.toString());

        const xpBar = document.getElementById('xp-bar');
        if (xpBar) {
            setTimeout(() => { xpBar.style.width = xpProgress + '%'; }, 200);
        }

        // Render news feed
        Dashboard._renderNewsFeed(posts);

        // Render task feed
        Dashboard._renderTaskFeed(tasks);
    },

    /**
     * Render the news feed.
     * @param {Array} posts
     */
    _renderNewsFeed(posts) {
        const feed = document.getElementById('news-feed');
        if (!feed) return;

        if (posts.length === 0) {
            feed.innerHTML = `
                <div class="empty-state" style="padding: 2rem;">
                    <i class="fas fa-inbox"></i>
                    <h3>Yangiliklar yo'q</h3>
                    <p>Admin yangilik chop etganda bu yerda ko'rinadi</p>
                </div>
            `;
            return;
        }

        const priorityColors = {
            urgent: 'var(--danger)',
            important: 'var(--warning)',
            normal: 'var(--primary)'
        };

        feed.innerHTML = posts.slice(0, 10).map(post => `
            <div class="feed-item" style="border-left-color: ${priorityColors[post.priority] || priorityColors.normal};">
                <div class="feed-item-title">${DOM.escapeHTML(post.title)}</div>
                <div class="feed-item-body">${DOM.escapeHTML(post.body)}</div>
                <div class="feed-item-meta">
                    <span><i class="fas fa-clock"></i> ${DOM.formatDate(post.createdAt)}</span>
                    ${post.priority === 'urgent' ? '<span class="badge badge-admin">Shoshilinch</span>' : ''}
                    ${post.priority === 'important' ? '<span class="badge badge-teacher">Muhim</span>' : ''}
                </div>
            </div>
        `).join('');
    },

    /**
     * Render the task feed.
     * @param {Array} tasks
     */
    _renderTaskFeed(tasks) {
        const feed = document.getElementById('task-feed');
        if (!feed) return;

        if (tasks.length === 0) {
            feed.innerHTML = `
                <div class="empty-state" style="padding: 2rem;">
                    <i class="fas fa-check-circle"></i>
                    <h3>Vazifalar yo'q</h3>
                    <p>Hozircha topshiriq berilmagan</p>
                </div>
            `;
            return;
        }

        feed.innerHTML = tasks.slice(0, 5).map(task => `
            <div class="feed-item" style="border-left-color: var(--warning);">
                <div class="feed-item-title">${DOM.escapeHTML(task.title)}</div>
                ${task.description ? `<div class="feed-item-body">${DOM.escapeHTML(task.description)}</div>` : ''}
                <div class="feed-item-meta">
                    <span><i class="fas fa-clock"></i> ${DOM.formatDate(task.createdAt)}</span>
                    ${task.deadline ? `<span><i class="fas fa-calendar"></i> ${task.deadline}</span>` : ''}
                    <span class="badge badge-student">${task.status || 'Faol'}</span>
                </div>
            </div>
        `).join('');
    }
};


// ================================================================
//  7. ADMIN CONTROLLER
// ================================================================
const Admin = {
    /**
     * Initialize admin panel.
     */
    init() {
        if (!Auth.isAdmin()) {
            Toast.show("Ruxsat yo'q!", 'error');
            Router.go('dashboard');
            return;
        }

        // Update stats
        DOM.setText('admin-user-count', Storage.getUsers().length.toString());
        DOM.setText('admin-post-count', Storage.getPosts().length.toString());
        DOM.setText('admin-task-count', Storage.getTasks().length.toString());

        // Render users table
        Admin.renderUsers();
    },

    /**
     * Render the users table.
     */
    renderUsers() {
        const users = Storage.getUsers();
        const tbody = document.getElementById('users-table-body');
        if (!tbody) return;

        if (users.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" style="text-align: center; padding: 2rem; color: var(--text-muted);">
                        <i class="fas fa-users" style="font-size: 2rem; opacity: 0.3; display: block; margin-bottom: 0.5rem;"></i>
                        Hali foydalanuvchilar yo'q
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = users.map((u, index) => `
            <tr style="animation: fadeIn 0.3s ease ${index * 0.05}s both;">
                <td style="font-family: var(--font-mono); font-size: 0.8rem; color: var(--text-muted);">#${u.id.slice(-6)}</td>
                <td>
                    <div class="flex items-center gap-3">
                        <div class="user-avatar" style="width: 32px; height: 32px; font-size: 0.75rem;">
                            ${u.username[0].toUpperCase()}
                        </div>
                        <span class="font-semibold">${DOM.escapeHTML(u.username)}</span>
                    </div>
                </td>
                <td><span class="badge badge-${u.role}">${u.role}</span></td>
                <td>${u.xp || 0} XP</td>
                <td class="text-sm text-muted">${DOM.formatDate(u.createdAt)}</td>
                <td>
                    <div class="flex gap-2">
                        <button class="btn btn-sm btn-secondary" onclick="Admin.changeRole('${u.id}')" title="Rolni o'zgartirish">
                            <i class="fas fa-user-pen"></i>
                        </button>
                        <button class="btn btn-sm btn-danger" onclick="Admin.deleteUser('${u.id}')" title="O'chirish">
                            <i class="fas fa-trash-alt"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `).join('');
    },

    /**
     * Refresh users table.
     */
    refreshUsers() {
        Admin.renderUsers();
        DOM.setText('admin-user-count', Storage.getUsers().length.toString());
        Toast.show("Ro'yxat yangilandi", 'info');
    },

    /**
     * Delete a user.
     * @param {string} id
     */
    deleteUser(id) {
        if (!confirm("Haqiqatan ham bu foydalanuvchini o'chirmoqchimisiz? Bu amalni qaytarib bo'lmaydi!")) return;

        Storage.deleteUser(id);
        Admin.renderUsers();
        DOM.setText('admin-user-count', Storage.getUsers().length.toString());
        Toast.show("Foydalanuvchi o'chirildi", 'success');
    },

    /**
     * Change a user's role.
     * @param {string} id
     */
    changeRole(id) {
        const user = Storage.getUsers().find(u => u.id === id);
        if (!user) return;

        const roles = ['student', 'teacher', 'doctor'];
        const currentIndex = roles.indexOf(user.role);
        const nextRole = roles[(currentIndex + 1) % roles.length];

        Storage.updateUser(id, { role: nextRole });
        Admin.renderUsers();
        Toast.show(`${user.username} roli "${nextRole}" ga o'zgartirildi`, 'success');
    },

    /**
     * Post a news item.
     */
    postNews() {
        const title = DOM.val('admin-news-title');
        const body = DOM.val('admin-news-body');
        const priority = DOM.val('admin-news-priority') || 'normal';

        if (!title || !body) {
            return Toast.show("Sarlavha va matnni kiriting!", 'error');
        }

        Storage.addPost({
            id: Auth._generateId(),
            title: title,
            body: body,
            priority: priority,
            author: Auth.user.username,
            createdAt: Date.now()
        });

        // Clear form
        document.getElementById('admin-news-title').value = '';
        document.getElementById('admin-news-body').value = '';

        // Update stat
        DOM.setText('admin-post-count', Storage.getPosts().length.toString());

        Toast.show("Yangilik muvaffaqiyatli chop etildi!", 'success');
    },

    /**
     * Post a task.
     */
    postTask() {
        const title = DOM.val('admin-task-title');
        const description = DOM.val('admin-task-desc');
        const deadline = DOM.val('admin-task-deadline');

        if (!title) {
            return Toast.show("Vazifa nomini kiriting!", 'error');
        }

        Storage.addTask({
            id: Auth._generateId(),
            title: title,
            description: description,
            deadline: deadline,
            status: 'active',
            author: Auth.user.username,
            createdAt: Date.now()
        });

        // Clear form
        document.getElementById('admin-task-title').value = '';
        document.getElementById('admin-task-desc').value = '';

        // Update stat
        DOM.setText('admin-task-count', Storage.getTasks().length.toString());

        Toast.show("Vazifa muvaffaqiyatli qo'shildi!", 'success');
    }
};


// ================================================================
//  8. CHAT CONTROLLER
// ================================================================
const Chat = {
    /** @type {Array} Current chat messages */
    messages: [],

    /** @type {string} Current AI mode/persona */
    mode: 'universal',

    /** @type {boolean} Is AI currently responding */
    isLoading: false,

    /** Groq API Config - Priority: Window Config (Local) -> LocalStorage (Netlify/Prod) */
    API_KEY: window.GROQ_API_KEY || localStorage.getItem('zukko_api_key') || '',
    API_URL: 'https://api.groq.com/openai/v1/chat/completions',
    MODEL: 'llama-3.3-70b-versatile',

    /** System prompts for different modes */
    SYSTEM_PROMPTS: {
        universal: `Sen Zukko AI yordamchisisan. Foydalanuvchiga har qanday savollarda yordam berasan. Javoblarni o'zbek tilida ber. Qisqa va aniq javob ber. Agar kod yozish kerak bo'lsa, formatlab yoz.`,

        english: `You are Zukko AI English tutor. Help the user learn English. Correct their grammar, teach vocabulary, explain rules. Mix Uzbek and English in your responses. Be encouraging and patient. Always provide examples.`,

        coding: `Sen Zukko AI dasturlash mentori. Dasturlash bo'yicha savollarga javob ber. Kod yoz, xatolarni tuzat, tushuntirishlar ber. O'zbek tilida tushuntir, lekin kodlarni ingliz tilida yoz. Har doim ishlaydigan kod namunalari ber.`,

        math: `Sen Zukko AI matematika yordamchisi. Matematika masalalarini yech, formulalarni tushuntir, qadam-baqadam yechimlarni ko'rsat. O'zbek tilida javob ber. Murakkab formulalarni oddiy qilib tushuntir.`,

        doctor: `Sen Zukko AI tibbiyot assistenti. Doktorlarga yordam ber: simptomlarni tahlil qil, dastlabki tashxis taklif qil, dori-darmonlar haqida ma'lumot ber. OGOHLANTIRISH: bu faqat yordamchi vosita, haqiqiy tashxis faqat doktor tomonidan qo'yilishi kerak. O'zbek tilida javob ber.`,

        writer: `Sen Zukko AI yozuvchi yordamchisi. Insho, maqola, she'r, hikoya yozishda yordam ber. Grammatik xatolarni tuzat, uslubni yaxshila, yaratuvchilikni rag'batlanir. O'zbek tilida javob ber.`
    },

    /**
     * Initialize chat view.
     */
    init() {
        // Load saved history
        Chat.messages = Storage.getChatHistory(Auth.user.id);
        Chat._renderMessages();

        // Focus input
        const input = document.getElementById('chat-input');
        if (input) input.focus();
    },

    /**
     * Change AI mode/persona.
     * @param {string} mode
     */
    changeMode(mode) {
        Chat.mode = mode;
        const modeNames = {
            universal: 'Universal Yordamchi',
            english: 'Ingliz tili o\'qituvchi',
            coding: 'Dasturlash mentori',
            math: 'Matematika yordamchi',
            doctor: 'Tibbiyot assistenti',
            writer: 'Yozuvchi yordamchi'
        };
        Toast.show(`Rejim o'zgartirildi: ${modeNames[mode] || mode}`, 'info');
    },

    /**
     * Send a message.
     */
    async send() {
        const input = document.getElementById('chat-input');
        const text = input ? input.value.trim() : '';
        if (!text || Chat.isLoading) return;

        // Clear input
        input.value = '';

        // Add user message
        Chat.messages.push({ role: 'user', content: text });
        Chat._appendMessage('user', text);

        // Show typing indicator
        Chat.isLoading = true;
        Chat._showTyping(true);

        try {
            const response = await Chat._callAI(text);
            Chat.messages.push({ role: 'assistant', content: response });
            Chat._appendMessage('ai', response);

            // Add XP for chatting
            Chat._addXP(5);

        } catch (error) {
            console.error('[Chat] AI Error:', error);
            const fallback = Chat._getFallbackResponse(text);
            Chat.messages.push({ role: 'assistant', content: fallback });
            Chat._appendMessage('ai', fallback);
        }

        // Hide typing indicator
        Chat.isLoading = false;
        Chat._showTyping(false);

        // Save history
        Storage.saveChatHistory(Auth.user.id, Chat.messages.slice(-50));
    },

    /**
     * Call the Groq AI API.
     * @param {string} userMessage
     * @returns {Promise<string>}
     */
    async _callAI(userMessage) {
        const systemPrompt = Chat.SYSTEM_PROMPTS[Chat.mode] || Chat.SYSTEM_PROMPTS.universal;

        // Build conversation context (last 10 messages)
        const contextMessages = Chat.messages.slice(-10).map(m => ({
            role: m.role === 'ai' ? 'assistant' : m.role,
            content: m.content
        }));

        const payload = {
            model: Chat.MODEL,
            messages: [
                { role: 'system', content: systemPrompt },
                ...contextMessages
            ],
            max_tokens: 1024,
            temperature: 0.7
        };

        const response = await fetch(Chat.API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${Chat.API_KEY}`
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            throw new Error(`API Error: ${response.status}`);
        }

        const data = await response.json();
        return data.choices[0].message.content;
    },

    /**
     * Get a fallback response when AI is unavailable.
     * @param {string} text
     * @returns {string}
     */
    _getFallbackResponse(text) {
        const lower = text.toLowerCase();

        if (lower.includes('salom') || lower.includes('hello') || lower.includes('hi')) {
            return `Assalomu alaykum, ${Auth.user.username}! Sizga qanday yordam bera olaman?`;
        }
        if (lower.includes('ariza')) {
            return 'Ariza yaratish uchun chap menyudan "Ariza Generator" bo\'limiga o\'ting!';
        }
        if (lower.includes('yordam') || lower.includes('help')) {
            return 'Men sizga quyidagilarda yordam bera olaman:\n- Savollaringizga javob berish\n- Ariza yozish\n- Dasturlash bo\'yicha maslahat\n- Ingliz tilini o\'rganish\n\nSavolingizni berishingiz mumkin!';
        }

        return 'Sizning savolingizni qabul qildim. Hozirda AI server bilan bog\'lanishda muammo bor. Iltimos, keyinroq urinib ko\'ring yoki boshqa savol bering.';
    },

    /**
     * Append a message to the chat UI.
     * @param {'user'|'ai'} type
     * @param {string} content
     */
    _appendMessage(type, content) {
        const chatBox = document.getElementById('chat-messages');
        if (!chatBox) return;

        let html = content;
        if (type === 'ai' && typeof marked !== 'undefined') {
            try {
                html = marked.parse(content);
            } catch (e) {
                html = DOM.escapeHTML(content);
            }
        } else if (type === 'user') {
            html = DOM.escapeHTML(content);
        }

        const msg = DOM.createElement(`<div class="message ${type}">${html}</div>`);
        chatBox.appendChild(msg);
        chatBox.scrollTop = chatBox.scrollHeight;
    },

    /**
     * Render all messages from history.
     */
    _renderMessages() {
        const chatBox = document.getElementById('chat-messages');
        if (!chatBox) return;

        if (Chat.messages.length === 0) {
            chatBox.innerHTML = `
                <div class="message ai">
                    Assalomu alaykum, <strong>${Auth.user.username}</strong>! 
                    Men <strong>Zukko AI</strong> yordamchisiman. Sizga qanday yordam bera olaman?
                </div>
            `;
            return;
        }

        chatBox.innerHTML = '';
        Chat.messages.forEach(msg => {
            const type = msg.role === 'user' ? 'user' : 'ai';
            Chat._appendMessage(type, msg.content);
        });
    },

    /**
     * Show or hide the typing indicator.
     * @param {boolean} show
     */
    _showTyping(show) {
        const chatBox = document.getElementById('chat-messages');
        if (!chatBox) return;

        const existing = document.getElementById('typing-indicator');
        if (existing) existing.remove();

        if (show) {
            const indicator = DOM.createElement(`
                <div class="typing-indicator" id="typing-indicator">
                    <span></span><span></span><span></span>
                </div>
            `);
            chatBox.appendChild(indicator);
            chatBox.scrollTop = chatBox.scrollHeight;
        }

        // Toggle send button
        const sendBtn = document.getElementById('send-btn');
        if (sendBtn) {
            sendBtn.disabled = show;
            sendBtn.innerHTML = show
                ? '<div class="spinner"></div>'
                : '<i class="fas fa-paper-plane"></i>';
        }
    },

    /**
     * Add XP to current user.
     * @param {number} amount
     */
    _addXP(amount) {
        if (Auth.user.id === 'admin_master') return;

        const users = Storage.getUsers();
        const user = users.find(u => u.id === Auth.user.id);
        if (user) {
            user.xp = (user.xp || 0) + amount;
            Storage.set('users', users);
            Auth.user.xp = user.xp;
            sessionStorage.setItem('zukko_session', JSON.stringify(Auth.user));
        }
    },

    /**
     * Clear chat history.
     */
    clearHistory() {
        if (!confirm("Chat tarixini tozalashni xohlaysizmi?")) return;
        Chat.messages = [];
        Storage.saveChatHistory(Auth.user.id, []);
        Chat._renderMessages();
        Toast.show('Chat tarixi tozalandi', 'info');
    }
};


// ================================================================
//  9. NOTES CONTROLLER
// ================================================================
const Notes = {
    /**
     * Initialize notes view.
     */
    init() {
        Notes._render();
    },

    /**
     * Add a new note.
     */
    add() {
        const title = DOM.val('note-title');
        const body = DOM.val('note-body');

        if (!title) {
            return Toast.show('Sarlavha kiriting!', 'error');
        }

        const notes = Storage.getNotes(Auth.user.id);
        notes.unshift({
            id: Auth._generateId(),
            title: title,
            body: body,
            createdAt: Date.now()
        });

        Storage.saveNotes(Auth.user.id, notes);

        // Clear form
        document.getElementById('note-title').value = '';
        document.getElementById('note-body').value = '';

        Notes._render();
        Toast.show('Eslatma saqlandi!', 'success');
    },

    /**
     * Delete a note.
     * @param {string} id
     */
    delete(id) {
        if (!confirm("Eslatmani o'chirmoqchimisiz?")) return;

        const notes = Storage.getNotes(Auth.user.id).filter(n => n.id !== id);
        Storage.saveNotes(Auth.user.id, notes);
        Notes._render();
        Toast.show("Eslatma o'chirildi", 'info');
    },

    /**
     * Render all notes.
     */
    _render() {
        const container = document.getElementById('notes-grid');
        if (!container) return;

        const notes = Storage.getNotes(Auth.user.id);

        if (notes.length === 0) {
            container.innerHTML = `
                <div class="empty-state" style="grid-column: 1 / -1;">
                    <i class="fas fa-sticky-note"></i>
                    <h3>Eslatmalar yo'q</h3>
                    <p>Yuqoridagi formadan yangi eslatma qo'shing</p>
                </div>
            `;
            return;
        }

        const colors = [
            'rgba(99, 102, 241, 0.08)',
            'rgba(236, 72, 153, 0.08)',
            'rgba(16, 185, 129, 0.08)',
            'rgba(245, 158, 11, 0.08)',
            'rgba(59, 130, 246, 0.08)'
        ];

        container.innerHTML = notes.map((note, i) => `
            <div class="card animate-fadeIn" style="background: ${colors[i % colors.length]}; animation-delay: ${i * 0.05}s;">
                <div class="flex items-center justify-between mb-2">
                    <h3 style="font-size: 1rem; margin: 0;">${DOM.escapeHTML(note.title)}</h3>
                    <button class="btn btn-ghost btn-sm" onclick="Notes.delete('${note.id}')" style="color: var(--danger); padding: 4px;">
                        <i class="fas fa-trash-alt" style="font-size: 0.75rem;"></i>
                    </button>
                </div>
                ${note.body ? `<p style="font-size: 0.85rem; color: var(--text-secondary); line-height: 1.6;">${DOM.escapeHTML(note.body)}</p>` : ''}
                <div class="text-xs text-muted" style="margin-top: 0.75rem;">
                    <i class="fas fa-clock"></i> ${DOM.formatDate(note.createdAt)}
                </div>
            </div>
        `).join('');
    }
};


// ================================================================
//  10. TOOLS CONTROLLER (ARIZA, etc.)
// ================================================================
const Tools = {
    /**
     * Initialize ariza form.
     */
    initAriza() {
        // Set default date to today
        const dateInput = document.getElementById('ariza-date');
        if (dateInput) {
            dateInput.value = new Date().toISOString().split('T')[0];
        }
    },

    /**
     * Generate an ariza (application letter).
     */
    async generateAriza() {
        const type = DOM.val('ariza-type');
        const to = DOM.val('ariza-to');
        const from = DOM.val('ariza-from');
        const reason = DOM.val('ariza-reason');
        const date = DOM.val('ariza-date') || new Date().toLocaleDateString('uz-UZ');

        if (!to || !from || !reason) {
            return Toast.show("Barcha maydonlarni to'ldiring!", 'error');
        }

        const resultDiv = document.getElementById('ariza-result');
        if (!resultDiv) return;

        // Show loading
        resultDiv.innerHTML = `
            <div class="flex items-center justify-center gap-3" style="padding: 2rem;">
                <div class="spinner"></div>
                <span class="text-muted">Ariza yaratilmoqda...</span>
            </div>
        `;

        try {
            // Try AI generation first
            const prompt = `Rasmiy ariza yoz. Turi: ${type}. Kimga: ${to}. Kimdan: ${from}. Sabab: ${reason}. Sana: ${date}. 
            Ariza rasmiy uslubda bo'lsin. O'zbek tilida yoz. Faqat ariza matnini yoz, boshqa hech narsa qo'shma.`;

            const response = await fetch(Chat.API_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${Chat.API_KEY}`
                },
                body: JSON.stringify({
                    model: Chat.MODEL,
                    messages: [
                        { role: 'system', content: 'Sen rasmiy hujjatlar yozuvchi AI san. Faqat ariza matnini yoz.' },
                        { role: 'user', content: prompt }
                    ],
                    max_tokens: 800,
                    temperature: 0.5
                })
            });

            if (!response.ok) throw new Error('API Error');

            const data = await response.json();
            const arizaText = data.choices[0].message.content;

            resultDiv.innerHTML = `
                <div class="ariza-result">
                    <pre>${DOM.escapeHTML(arizaText)}</pre>
                </div>
                <div class="flex gap-2" style="margin-top: 1rem;">
                    <button class="btn btn-primary btn-sm" onclick="Tools.copyAriza()">
                        <i class="fas fa-copy"></i> Nusxalash
                    </button>
                    <button class="btn btn-secondary btn-sm" onclick="Tools.printAriza()">
                        <i class="fas fa-print"></i> Chop etish
                    </button>
                </div>
            `;

            Toast.show('Ariza muvaffaqiyatli yaratildi!', 'success');

        } catch (error) {
            // Fallback: generate locally
            const arizaText = Tools._generateLocalAriza(type, to, from, reason, date);

            resultDiv.innerHTML = `
                <div class="ariza-result">
                    <pre>${DOM.escapeHTML(arizaText)}</pre>
                </div>
                <div class="flex gap-2" style="margin-top: 1rem;">
                    <button class="btn btn-primary btn-sm" onclick="Tools.copyAriza()">
                        <i class="fas fa-copy"></i> Nusxalash
                    </button>
                    <button class="btn btn-secondary btn-sm" onclick="Tools.printAriza()">
                        <i class="fas fa-print"></i> Chop etish
                    </button>
                </div>
            `;

            Toast.show('Ariza lokal rejimda yaratildi', 'info');
        }
    },

    /**
     * Generate ariza locally (fallback).
     */
    _generateLocalAriza(type, to, from, reason, date) {
        const templates = {
            umumiy: `${to}ga

                                ARIZA

    Men, ${from}, ushbu ariza orqali quyidagi masala bo'yicha murojaat qilaman:

    ${reason}

    Ushbu arizamni ko'rib chiqishingizni va tegishli choralar ko'rishingizni so'rayman.

    Hurmat bilan,
    ${from}

    Sana: ${date}
    Imzo: _______________`,

            ishga: `${to}ga

                        ISHGA QABUL UCHUN ARIZA

    Men, ${from}, sizning tashkilotingizda ish o'rniga murojaat qilaman.

    ${reason}

    Menga imkoniyat berishingizni so'rayman.

    Hurmat bilan,
    ${from}

    Sana: ${date}
    Imzo: _______________`,

            talaba: `${to}ga

                        TALABA ARIZASI

    Men, ${from}, quyidagi sabab bilan murojaat qilaman:

    ${reason}

    Arizamni ijobiy ko'rib chiqishingizni so'rayman.

    Hurmat bilan,
    ${from}

    Sana: ${date}
    Imzo: _______________`,

            kasal: `${to}ga

                        ARIZA
                (Kasallik sababli)

    Men, ${from}, kasalligim sababli quyidagi so'rovni bildiraman:

    ${reason}

    Tibbiy ma'lumotnomani ilova qilaman. So'rovimni qondirshingizni so'rayman.

    Hurmat bilan,
    ${from}

    Sana: ${date}
    Imzo: _______________`,

            shikoyat: `${to}ga

                        SHIKOYAT ARIZASI

    Men, ${from}, quyidagi muammo bo'yicha shikoyat bildiraman:

    ${reason}

    Ushbu masalani tezkor hal qilishingizni so'rayman.

    Hurmat bilan,
    ${from}

    Sana: ${date}
    Imzo: _______________`
        };

        return templates[type] || templates.umumiy;
    },

    /**
     * Copy ariza text to clipboard.
     */
    copyAriza() {
        const pre = document.querySelector('.ariza-result pre');
        if (!pre) return;

        navigator.clipboard.writeText(pre.textContent)
            .then(() => Toast.show('Ariza nusxalandi!', 'success'))
            .catch(() => Toast.show('Nusxalashda xatolik', 'error'));
    },

    /**
     * Print ariza.
     */
    printAriza() {
        const pre = document.querySelector('.ariza-result pre');
        if (!pre) return;

        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <html><head><title>Ariza</title>
            <style>body { font-family: 'Times New Roman', serif; padding: 40px; font-size: 14pt; line-height: 1.8; white-space: pre-wrap; }</style>
            </head><body>${pre.textContent}</body></html>
        `);
        printWindow.document.close();
        printWindow.print();
    }
};


// ================================================================
//  11. SETTINGS CONTROLLER
// ================================================================
const Settings = {
    /**
     * Initialize settings view.
     */
    init() {
        const user = Auth.user;
        const usernameInput = document.getElementById('settings-username');
        const roleInput = document.getElementById('settings-role');
        const xpInput = document.getElementById('settings-xp');

        // Load API Key
        const apiKeyInput = document.getElementById('settings-api-key');
        if (apiKeyInput) {
            apiKeyInput.value = localStorage.getItem('zukko_api_key') || '';
        }

        if (usernameInput) usernameInput.value = user.username;
        if (roleInput) roleInput.value = user.role;
        if (xpInput) xpInput.value = (user.xp || 0) + ' XP';
    },

    /**
     * Save API Key
     */
    saveApiKey() {
        const input = document.getElementById('settings-api-key');
        if (!input) return;

        const key = input.value.trim();
        if (!key) {
            localStorage.removeItem('zukko_api_key');
            Chat.API_KEY = window.GROQ_API_KEY || ''; // Fallback to config if exists
            Toast.show('API Kalit o\'chirildi', 'info');
        } else {
            if (!key.startsWith('gsk_')) {
                return Toast.show('Noto\'g\'ri API kalit! (gsk_ bilan boshlanishi kerak)', 'error');
            }
            localStorage.setItem('zukko_api_key', key);
            Chat.API_KEY = key; // Update runtime config
            Toast.show('API Kalit saqlandi! Endi chatbot ishlaydi.', 'success');
        }
    },

    /**
     * Clear all application data.
     */
    clearData() {
        if (!confirm("DIQQAT! Barcha ma'lumotlar o'chiriladi (foydalanuvchilar, yangiliklar, eslatmalar). Davom etasizmi?")) return;

        Storage.clearAll();
        localStorage.removeItem('zukko_api_key'); // Also clear API key
        Toast.show("Barcha ma'lumotlar tozalandi. Sahifa qayta yuklanadi...", 'warning');
        setTimeout(() => {
            sessionStorage.clear();
            window.location.reload();
        }, 1500);
    }
};


// ================================================================
//  12. APP ENTRY POINT
// ================================================================
const App = {
    /**
     * Start the application after successful auth.
     */
    start() {
        const user = Auth.user;
        if (!user) return;

        // --- Set User Info in Top Bar ---
        DOM.setText('user-name', user.username);
        DOM.setText('user-role-display', user.role);

        const avatar = document.getElementById('user-avatar');
        if (avatar) avatar.textContent = user.username[0].toUpperCase();

        // --- Show Role-Specific Nav Items ---
        const role = user.role;

        // Admin sees everything
        if (role === 'admin') {
            document.querySelectorAll('.role-admin').forEach(el => el.classList.remove('hidden'));
            document.querySelectorAll('.role-doctor').forEach(el => el.classList.remove('hidden'));
            document.querySelectorAll('.role-teacher').forEach(el => el.classList.remove('hidden'));
        }

        // Doctor sees doctor items
        if (role === 'doctor') {
            document.querySelectorAll('.role-doctor').forEach(el => el.classList.remove('hidden'));
        }

        // Teacher sees teacher items
        if (role === 'teacher') {
            document.querySelectorAll('.role-teacher').forEach(el => el.classList.remove('hidden'));
        }

        // --- Update notification badge ---
        const posts = Storage.getPosts();
        const badge = document.getElementById('notif-badge');
        if (badge && posts.length > 0) {
            badge.style.display = 'flex';
            badge.textContent = posts.length > 9 ? '9+' : posts.length;
        }

        // --- Navigate to Dashboard ---
        Router.go('dashboard');

        console.log(`%c[Zukko AI] App started for ${user.username} (${user.role})`, 'color: #6366f1; font-weight: bold;');
    }
};


// ================================================================
//  13. KEYBOARD SHORTCUTS
// ================================================================
document.addEventListener('keydown', (e) => {
    // Only when app is active
    if (!Auth.user) return;

    // Ctrl+K = Focus chat
    if (e.ctrlKey && e.key === 'k') {
        e.preventDefault();
        Router.go('chat');
        setTimeout(() => {
            const input = document.getElementById('chat-input');
            if (input) input.focus();
        }, 100);
    }

    // Escape = Close sidebar on mobile
    if (e.key === 'Escape') {
        document.getElementById('sidebar')?.classList.remove('mobile-open');
    }
});


// ================================================================
//  14. INITIALIZATION
// ================================================================
window.addEventListener('DOMContentLoaded', () => {
    Auth.init();
});

// Handle errors globally
window.addEventListener('error', (e) => {
    console.error('[Zukko AI] Global Error:', e.message);
});

// Log startup
console.log('%c ZUKKO AI v3.0 Ultimate Edition ', 'background: linear-gradient(135deg, #6366f1, #ec4899); color: white; font-size: 16px; padding: 8px 16px; border-radius: 8px; font-weight: bold;');
