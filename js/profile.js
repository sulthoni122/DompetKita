// Profile Manager for DompetKita

class ProfileManager {
    constructor() {
        this.init();
    }

    async init() {
        await dbManager.init();
        await authManager.checkAuthStatus();
        if (!authManager.isAuthenticated()) {
            window.location.href = 'login.html';
            return;
        }

        this.setupEventListeners();
        this.updateNavForAuth();
        this.loadProfileData();
        this.loadStats();
        this.loadSettings();
    }

    setupEventListeners() {
        // Profile form
        const profileForm = document.getElementById('profileForm');
        if (profileForm) {
            profileForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.updateProfile();
            });
        }

        // Logout button
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => {
                authManager.logout();
            });
        }

        // Settings
        const budgetNotifications = document.getElementById('budgetNotifications');
        if (budgetNotifications) {
            budgetNotifications.addEventListener('change', (e) => {
                this.saveSetting('budgetNotifications', e.target.checked);
            });
        }

        const darkModeSetting = document.getElementById('darkModeSetting');
        if (darkModeSetting) {
            darkModeSetting.addEventListener('change', (e) => {
                this.toggleDarkMode(e.target.checked);
            });
        }

        // Export data
        const exportBtn = document.getElementById('exportDataBtn');
        if (exportBtn) {
            exportBtn.addEventListener('click', () => {
                this.exportUserData();
            });
        }

        // Dark mode toggle in nav
        const darkModeToggle = document.getElementById('darkModeToggle');
        if (darkModeToggle) {
            darkModeToggle.addEventListener('click', () => {
                this.toggleDarkMode();
            });
        }
    }

    updateNavForAuth() {
        const userMenu = document.getElementById('userMenu');
        const authLinks = document.getElementById('authLinks');
        const userNameNav = document.getElementById('userNameNav');
        const logoutBtn = document.getElementById('logoutBtn');

        if (authManager.currentUser) {
            if (userMenu) userMenu.style.display = 'block';
            if (authLinks) authLinks.style.display = 'none';
            if (userNameNav) userNameNav.textContent = authManager.currentUser.fullName || authManager.currentUser.email;
            if (logoutBtn) logoutBtn.addEventListener('click', () => authManager.logout());
        } else {
            if (userMenu) userMenu.style.display = 'none';
            if (authLinks) authLinks.style.display = 'flex';
        }
    }

    async loadProfileData() {
        const user = authManager.getCurrentUser();
        if (!user) return;

        // Fill profile info
        const userNameEl = document.getElementById('userName');
        const userEmailEl = document.getElementById('userEmail');
        const joinDateEl = document.getElementById('joinDate');

        if (userNameEl) userNameEl.textContent = user.fullName || user.email;
        if (userEmailEl) userEmailEl.textContent = user.email;
        if (joinDateEl) {
            const joinDate = new Date(user.createdAt);
            joinDateEl.textContent = joinDate.toLocaleDateString('id-ID', {
                year: 'numeric',
                month: 'long'
            });
        }

        // Fill edit form
        const editFullName = document.getElementById('editFullName');
        const editEmail = document.getElementById('editEmail');

        if (editFullName) editFullName.value = user.fullName || '';
        if (editEmail) editEmail.value = user.email;
    }

    async loadStats() {
        try {
            const transactions = await dbManager.getAllTransactions();
            const budgets = await dbManager.getAllBudgets();
            const goals = await dbManager.getAllGoals();
            const user = authManager.getCurrentUser();

            // Update stats with visual indicators
            this.updateStatCircle('totalTransactions', transactions.length, 75);
            this.updateStatCircle('activeBudgets', budgets.length, 60);
            this.updateStatCircle('activeGoals', goals.length, 45);

            // Calculate days using
            if (user) {
                const createdDate = new Date(user.createdAt);
                const today = new Date();
                const diffTime = Math.abs(today - createdDate);
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                this.updateStatCircle('daysUsing', diffDays, 90);
            }

            // Update activity timeline
            this.loadActivityTimeline(user);

        } catch (error) {
            console.error('Error loading stats:', error);
        }
    }

    updateStatCircle(elementId, value, percentage) {
        const element = document.getElementById(elementId);
        const circle = element?.closest('.stat-card')?.querySelector('.stat-circle');

        if (element) element.textContent = value;
        if (circle) {
            circle.style.setProperty('--percentage', percentage);
        }
    }

    loadActivityTimeline(user) {
        const timeline = document.getElementById('recentActivity');
        const accountCreated = document.getElementById('accountCreated');

        if (accountCreated && user) {
            const createdDate = new Date(user.createdAt);
            const now = new Date();
            const diffTime = Math.abs(now - createdDate);
            const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

            if (diffDays === 0) {
                accountCreated.textContent = 'Hari ini';
            } else if (diffDays === 1) {
                accountCreated.textContent = 'Kemarin';
            } else {
                accountCreated.textContent = `${diffDays} hari yang lalu`;
            }
        }

        // Add more activity items based on recent transactions
        this.loadRecentActivities();
    }

    async loadRecentActivities() {
        try {
            const transactions = await dbManager.getAllTransactions();
            const timeline = document.getElementById('recentActivity');

            // Get last 3 transactions
            const recentTransactions = transactions
                .sort((a, b) => new Date(b.date) - new Date(a.date))
                .slice(0, 3);

            recentTransactions.forEach(transaction => {
                const activityItem = document.createElement('div');
                activityItem.className = 'activity-item';
                activityItem.innerHTML = `
                    <div class="activity-icon">
                        <i class="fas ${transaction.type === 'income' ? 'fa-plus' : 'fa-minus'}"></i>
                    </div>
                    <div class="activity-content">
                        <h5>${transaction.description}</h5>
                        <p>Rp ${transaction.amount.toLocaleString('id-ID')}</p>
                        <span class="activity-time">${this.formatDate(transaction.date)}</span>
                    </div>
                `;
                timeline.appendChild(activityItem);
            });

        } catch (error) {
            console.error('Error loading recent activities:', error);
        }
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        const now = new Date();
        const diffTime = Math.abs(now - date);
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays === 0) {
            return 'Hari ini';
        } else if (diffDays === 1) {
            return 'Kemarin';
        } else if (diffDays < 7) {
            return `${diffDays} hari yang lalu`;
        } else {
            return date.toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'short'
            });
        }
    }

    async loadSettings() {
        try {
            const budgetNotifications = await dbManager.getSetting('budgetNotifications');
            const darkMode = localStorage.getItem('theme') === 'dark';

            const budgetNotificationsEl = document.getElementById('budgetNotifications');
            if (budgetNotificationsEl) {
                budgetNotificationsEl.checked = budgetNotifications !== null ? budgetNotifications : true;
            }

            const darkModeSettingEl = document.getElementById('darkModeSetting');
            if (darkModeSettingEl) {
                darkModeSettingEl.checked = darkMode;
            }

            // Update nav dark mode icon
            this.updateDarkModeIcon(darkMode);

        } catch (error) {
            console.error('Error loading settings:', error);
        }
    }

    async updateProfile() {
        const fullName = document.getElementById('editFullName').value;
        const email = document.getElementById('editEmail').value;
        const password = document.getElementById('editPassword').value;
        const confirmPassword = document.getElementById('confirmEditPassword').value;

        // Validation
        if (password && password !== confirmPassword) {
            this.showMessage('Password konfirmasi tidak cocok', 'error');
            return;
        }

        if (password && password.length < 6) {
            this.showMessage('Password minimal 6 karakter', 'error');
            return;
        }

        try {
            const user = authManager.getCurrentUser();
            const updatedUser = { ...user };

            // Check if email changed and if it's already taken
            if (email !== user.email) {
                const existingUser = await dbManager.getUserByEmail(email);
                if (existingUser) {
                    this.showMessage('Email sudah digunakan', 'error');
                    return;
                }
                updatedUser.email = email;
            }

            updatedUser.fullName = fullName;

            if (password) {
                updatedUser.password = authManager.hashPassword(password);
            }

            await dbManager.updateUser(updatedUser);
            authManager.currentUser = updatedUser;

            this.showMessage('Profil berhasil diperbarui!', 'success');
            this.loadProfileData();

        } catch (error) {
            console.error('Error updating profile:', error);
            this.showMessage('Terjadi kesalahan saat memperbarui profil', 'error');
        }
    }

    async saveSetting(key, value) {
        try {
            await dbManager.saveSetting(key, value);
            this.showMessage('Pengaturan disimpan!', 'success');
        } catch (error) {
            console.error('Error saving setting:', error);
            this.showMessage('Terjadi kesalahan saat menyimpan pengaturan', 'error');
        }
    }

    toggleDarkMode(checked) {
        const html = document.documentElement;
        const toggleBtn = document.getElementById('darkModeToggle');
        const icon = toggleBtn ? toggleBtn.querySelector('i') : null;
        const text = toggleBtn ? toggleBtn.querySelector('.dark-mode-text') : null;

        if (checked !== undefined) {
            // From settings toggle
            if (checked) {
                html.setAttribute('data-theme', 'dark');
                localStorage.setItem('theme', 'dark');
                if (icon) icon.className = 'fas fa-sun';
                if (text) text.textContent = 'Light';
            } else {
                html.removeAttribute('data-theme');
                localStorage.setItem('theme', 'light');
                if (icon) icon.className = 'fas fa-moon';
                if (text) text.textContent = 'Dark';
            }
        } else {
            // From nav button
            if (html.hasAttribute('data-theme')) {
                html.removeAttribute('data-theme');
                localStorage.setItem('theme', 'light');
                if (icon) icon.className = 'fas fa-moon';
                if (text) text.textContent = 'Dark';
                // Update settings checkbox
                const darkModeSettingEl = document.getElementById('darkModeSetting');
                if (darkModeSettingEl) darkModeSettingEl.checked = false;
            } else {
                html.setAttribute('data-theme', 'dark');
                localStorage.setItem('theme', 'dark');
                if (icon) icon.className = 'fas fa-sun';
                if (text) text.textContent = 'Light';
                // Update settings checkbox
                const darkModeSettingEl = document.getElementById('darkModeSetting');
                if (darkModeSettingEl) darkModeSettingEl.checked = true;
            }
        }
    }

    updateDarkModeIcon(isDark) {
        const toggleBtn = document.getElementById('darkModeToggle');
        const icon = toggleBtn ? toggleBtn.querySelector('i') : null;
        if (icon) {
            icon.className = isDark ? 'fas fa-sun' : 'fas fa-moon';
        }
    }

    async exportUserData() {
        try {
            const transactions = await dbManager.getAllTransactions();
            const budgets = await dbManager.getAllBudgets();
            const goals = await dbManager.getAllGoals();

            const data = {
                user: authManager.getCurrentUser(),
                transactions: transactions,
                budgets: budgets,
                goals: goals,
                exportDate: new Date().toISOString()
            };

            const jsonString = JSON.stringify(data, null, 2);
            const blob = new Blob([jsonString], { type: 'application/json' });
            const url = URL.createObjectURL(blob);

            const link = document.createElement('a');
            link.href = url;
            link.download = `dompetkita-data-${new Date().toISOString().split('T')[0]}.json`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            URL.revokeObjectURL(url);
            this.showMessage('Data berhasil diekspor!', 'success');

        } catch (error) {
            console.error('Error exporting data:', error);
            this.showMessage('Terjadi kesalahan saat mengekspor data', 'error');
        }
    }

    showMessage(message, type = 'info') {
        const messageEl = document.createElement('div');
        messageEl.className = `alert alert-${type}`;
        messageEl.innerHTML = `
            <i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}"></i>
            ${message}
        `;

        document.body.appendChild(messageEl);

        setTimeout(() => {
            messageEl.remove();
        }, 3000);
    }
}

// Initialize profile manager
const profileManager = new ProfileManager();
