// Authentication Manager for DompetKita

class AuthManager {
    constructor() {
        this.currentUser = null;
        this.dbReady = false;
        this.init();
    }

    async init() {
        try {
            await dbManager.init();
            this.dbReady = true;
            await this.checkAuthStatus();
            this.setupEventListeners();
        } catch (error) {
            console.error('Database initialization failed:', error);
            this.showMessage('Gagal menginisialisasi database', 'error');
        }
    }

    async ensureDbReady() {
        if (!this.dbReady) {
            // Wait for database to be ready
            let attempts = 0;
            while (!this.dbReady && attempts < 50) { // Wait up to 5 seconds
                await new Promise(resolve => setTimeout(resolve, 100));
                attempts++;
            }
            if (!this.dbReady) {
                throw new Error('Database not ready');
            }
        }
    }

    setupEventListeners() {
        // Login form
        if (document.getElementById('loginForm')) {
            document.getElementById('loginForm').addEventListener('submit', (e) => {
                e.preventDefault();
                this.login();
            });
        }

        // Register form
        if (document.getElementById('registerForm')) {
            document.getElementById('registerForm').addEventListener('submit', (e) => {
                e.preventDefault();
                this.register();
            });
        }
    }

    async login() {
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        const rememberMe = document.getElementById('rememberMe').checked;

        this.setLoading(true, 'loginBtn');

        try {
            await this.ensureDbReady();

            const user = await dbManager.getUserByEmail(email);

            if (!user) {
                this.showMessage('Email tidak ditemukan', 'error');
                this.setLoading(false, 'loginBtn');
                return;
            }

            const hashedPassword = await this.hashPassword(password);
            if (user.password !== hashedPassword) {
                this.showMessage('Password salah', 'error');
                this.setLoading(false, 'loginBtn');
                return;
            }

            // Set current user
            this.currentUser = user;

            // Save session
            const sessionData = {
                userId: user.id,
                rememberMe: rememberMe
            };

            if (rememberMe) {
                localStorage.setItem('dompetkita_session', JSON.stringify(sessionData));
            } else {
                sessionStorage.setItem('dompetkita_session', JSON.stringify(sessionData));
            }

            this.showMessage('Login berhasil!', 'success');

            // Redirect to main app
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 1000);

        } catch (error) {
            console.error('Login error:', error);
            this.showMessage('Terjadi kesalahan saat login', 'error');
            this.setLoading(false, 'loginBtn');
        }
    }

    async register() {
        const fullName = document.getElementById('fullName').value;
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        const confirmPassword = document.getElementById('confirmPassword').value;
        const securityQuestion = document.getElementById('securityQuestion').value;
        const securityAnswer = document.getElementById('securityAnswer').value;

        this.setLoading(true, 'registerBtn');

        // Validation
        if (password !== confirmPassword) {
            this.showMessage('Password konfirmasi tidak cocok', 'error');
            this.setLoading(false, 'registerBtn');
            return;
        }

        if (password.length < 6) {
            this.showMessage('Password minimal 6 karakter', 'error');
            this.setLoading(false, 'registerBtn');
            return;
        }

        if (!securityQuestion) {
            this.showMessage('Pilih pertanyaan keamanan', 'error');
            this.setLoading(false, 'registerBtn');
            return;
        }

        if (!securityAnswer.trim()) {
            this.showMessage('Jawaban keamanan tidak boleh kosong', 'error');
            this.setLoading(false, 'registerBtn');
            return;
        }

        try {
            await this.ensureDbReady();

            // Check if email already exists
            const existingUser = await dbManager.getUserByEmail(email);
            if (existingUser) {
                this.showMessage('Email sudah terdaftar', 'error');
                this.setLoading(false, 'registerBtn');
                return;
            }

            // Create new user
            const newUser = {
                fullName: fullName,
                email: email,
                password: await this.hashPassword(password),
                securityQuestion: securityQuestion,
                securityAnswer: await this.hashPassword(securityAnswer.toLowerCase().trim()),
                createdAt: new Date().toISOString(),
                lastLogin: new Date().toISOString()
            };

            const userId = await dbManager.saveUser(newUser);

            this.showMessage('Registrasi berhasil! Silakan login.', 'success');

            // Redirect to login
            setTimeout(() => {
                window.location.href = 'login.html';
            }, 1500);

        } catch (error) {
            console.error('Registration error:', error);
            this.showMessage('Terjadi kesalahan saat registrasi', 'error');
            this.setLoading(false, 'registerBtn');
        }
    }

    logout() {
        this.currentUser = null;
        localStorage.removeItem('dompetkita_session');
        sessionStorage.removeItem('dompetkita_session');
        window.location.href = 'login.html';
    }

    async checkAuthStatus() {
        try {
            await this.ensureDbReady();
        } catch (error) {
            console.error('DB not ready in checkAuthStatus:', error);
            // Redirect to login if DB fails
            if (window.location.pathname.includes('index.html') || window.location.pathname === '/' || window.location.pathname.endsWith('/')) {
                window.location.href = 'login.html';
            }
            return false;
        }

        const sessionDataStr = localStorage.getItem('dompetkita_session') || sessionStorage.getItem('dompetkita_session');

        console.log('Session data found:', sessionDataStr); // Debug log

        if (sessionDataStr) {
            try {
                const sessionData = JSON.parse(sessionDataStr);
                console.log('Parsed session:', sessionData); // Debug log
                if (sessionData && sessionData.userId) {
                    console.log('Fetching user with ID:', sessionData.userId); // Debug log
                    const user = await dbManager.getUserById(sessionData.userId);
                    console.log('Fetched user:', user); // Debug log
                    if (user) {
                        this.currentUser = user;
                        // Update last login
                        user.lastLogin = new Date().toISOString();
                        await dbManager.updateUser(user);
                        console.log('Auth successful, currentUser set'); // Debug log
                        return true;
                    } else {
                        console.log('No user found for ID:', sessionData.userId);
                    }
                }
            } catch (error) {
                console.error('Auth check error:', error);
                // Clear invalid session
                localStorage.removeItem('dompetkita_session');
                sessionStorage.removeItem('dompetkita_session');
            }
        }

        console.log('No valid session, redirecting if on dashboard'); // Debug log

        // Not authenticated
        if (window.location.pathname.includes('index.html') || window.location.pathname === '/' || window.location.pathname.endsWith('/')) {
            window.location.href = 'login.html';
        }
        return false;
    }

    getCurrentUser() {
        return this.currentUser;
    }

    isAuthenticated() {
        return this.currentUser !== null;
    }

    // Secure password hashing using SHA-256
    async hashPassword(password) {
        // Check if crypto.subtle is available
        if (!crypto || !crypto.subtle) {
            // Fallback to simple hash for development (not secure for production)
            console.warn('crypto.subtle not available, using fallback hash');
            let hash = 0;
            for (let i = 0; i < password.length; i++) {
                const char = password.charCodeAt(i);
                hash = ((hash << 5) - hash) + char;
                hash = hash & hash; // Convert to 32-bit integer
            }
            return Math.abs(hash).toString(16);
        }

        try {
            const encoder = new TextEncoder();
            const data = encoder.encode(password);
            const hashBuffer = await crypto.subtle.digest('SHA-256', data);
            const hashArray = Array.from(new Uint8Array(hashBuffer));
            return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
        } catch (error) {
            console.error('Hashing failed:', error);
            // Fallback hash
            let hash = 0;
            for (let i = 0; i < password.length; i++) {
                const char = password.charCodeAt(i);
                hash = ((hash << 5) - hash) + char;
                hash = hash & hash;
            }
            return Math.abs(hash).toString(16);
        }
    }

    setLoading(loading, buttonId) {
        const btn = document.getElementById(buttonId);
        const btnText = btn.querySelector('.btn-text');
        const spinner = btn.querySelector('.loading-spinner');

        if (loading) {
            btn.disabled = true;
            btnText.style.display = 'none';
            spinner.style.display = 'block';
        } else {
            btn.disabled = false;
            btnText.style.display = 'inline-flex';
            spinner.style.display = 'none';
        }
    }

    showMessage(message, type = 'info') {
        // Create message element
        const messageEl = document.createElement('div');
        messageEl.className = `alert alert-${type}`;
        const iconClass = type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle';
        messageEl.innerHTML = `<i class="fas ${iconClass}"></i> ${message}`;
        
        // Add to page
        document.body.appendChild(messageEl);
        
        // Auto remove after 3 seconds
        setTimeout(() => {
            messageEl.remove();
        }, 3000);
    }
}

// Initialize auth manager
const authManager = new AuthManager();
