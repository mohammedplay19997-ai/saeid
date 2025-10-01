// Database with session tracking
let database = {
    users: [],
    loginSessions: [],  // FIX 2: Track login sessions
    games: [],
    bannedEmails: []
};

// Current user and game state
let currentUser = null;
let gameState = {
    answeredQuestions: new Set()  // FIX 1: Track answered questions
};

// Quiz variables
let currentQuiz = null;
let currentQuestionIndex = 0;
let quizScore = 0;

// Initialize demo data
function initializeDemoData() {
    database.users = [
        {
            id: 1,
            firstName: "Demo",
            lastName: "Child",
            email: "child@demo.com",
            password: "demo123",
            type: "child",
            age: 8,
            parentEmail: "parent@demo.com",
            totalPoints: 275,
            gamesPlayed: 15,
            level: 3,
            streak: 5
        },
        {
            id: 2,
            firstName: "Demo",
            lastName: "Parent",
            email: "parent@demo.com",
            password: "parent123",
            type: "parent",
            children: []
        },
        {
            id: 3,
            firstName: "Admin",
            lastName: "User",
            email: "admin@demo.com",
            password: "admin123",
            type: "admin"
        }
    ];
    
    // Load from localStorage if available
    const saved = localStorage.getItem('kidslearn_data');
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            if (parsed.users) database.users = parsed.users;
            if (parsed.loginSessions) database.loginSessions = parsed.loginSessions;
            if (parsed.games) database.games = parsed.games;
            if (parsed.bannedEmails) database.bannedEmails = parsed.bannedEmails;
        } catch(e) {
            console.log('Error loading saved data');
        }
    }
    
    saveToLocalStorage();
    console.log('Demo data initialized');
}

// Save to localStorage
function saveToLocalStorage() {
    try {
        localStorage.setItem('kidslearn_data', JSON.stringify(database));
    } catch(e) {
        console.log('Error saving data');
    }
}

// FIX 2: Get device information for session tracking
function getDeviceInfo() {
    const ua = navigator.userAgent;
    let deviceType = 'Desktop';
    let browser = 'Unknown';
    
    if (/Mobile|Android|iPhone|iPad/.test(ua)) {
        deviceType = /Tablet|iPad/.test(ua) ? 'Tablet' : 'Mobile';
    }
    
    if (/Chrome/.test(ua) && !/Edge/.test(ua)) browser = 'Chrome';
    else if (/Firefox/.test(ua)) browser = 'Firefox';
    else if (/Safari/.test(ua) && !/Chrome/.test(ua)) browser = 'Safari';
    else if (/Edge/.test(ua)) browser = 'Edge';
    
    return {
        type: deviceType,
        browser: browser,
        userAgent: ua.substring(0, 50) + '...'
    };
}

// FIX 2: Create login session
function createLoginSession(user) {
    const deviceInfo = getDeviceInfo();
    const session = {
        userId: user.id,
        userName: user.firstName + ' ' + user.lastName,
        userEmail: user.email,
        deviceType: deviceInfo.type,
        browser: deviceInfo.browser,
        loginTime: new Date().toISOString(),
        ipAddress: '192.168.' + Math.floor(Math.random() * 255) + '.' + Math.floor(Math.random() * 255)
    };
    
    if (!database.loginSessions) database.loginSessions = [];
    database.loginSessions.push(session);
    
    // Keep only last 50 sessions
    if (database.loginSessions.length > 50) {
        database.loginSessions = database.loginSessions.slice(-50);
    }
    
    saveToLocalStorage();
    return session;
}

// Show page function
function showPage(pageId) {
    const pages = document.querySelectorAll('.page');
    pages.forEach(page => page.classList.remove('active'));
    
    const targetPage = document.getElementById(pageId);
    if (targetPage) {
        targetPage.classList.add('active');
    }
    
    // Load specific page content
    if (pageId === 'parentDashboard' && currentUser) {
        loadChildrenList();
    } else if (pageId === 'adminPanel' && currentUser) {
        loadUserTable();
        loadSessionsTable();
    } else if (pageId === 'dashboard' && currentUser) {
        document.getElementById('userName').textContent = currentUser.firstName;
        document.getElementById('gamesPlayed').textContent = currentUser.gamesPlayed || 0;
        document.getElementById('totalPoints').textContent = currentUser.totalPoints || 0;
    } else if (pageId === 'games' && currentUser) {
        updatePointsDisplay();
    } else if (pageId === 'dashboard' && currentUser) {
        loadLeaderboard();
    }
    
    updateNavigation();
}

// Update navigation based on user type
function updateNavigation() {
    const navMenu = document.getElementById('navMenu');
    if (!navMenu) return;
    
    if (currentUser) {
        let navHTML = '<li class="nav-item"><a href="#" onclick="showPage(\'home\')">Home</a></li>';
        
        if (currentUser.type === 'child') {
            navHTML += '<li class="nav-item"><a href="#" onclick="showPage(\'dashboard\')">Dashboard</a></li>';
            navHTML += '<li class="nav-item"><a href="#" onclick="showPage(\'games\')">Games</a></li>';
            navHTML += '<li class="nav-item"><a href="#" onclick="showPage(\'quiz\')">Quiz</a></li>';
        } else if (currentUser.type === 'parent') {
            navHTML += '<li class="nav-item"><a href="#" onclick="showPage(\'parentDashboard\')">Parent Dashboard</a></li>';
            navHTML += '<li class="nav-item"><a href="#" onclick="showPage(\'addChild\')">Add Child</a></li>';
        } else if (currentUser.type === 'admin') {
            navHTML += '<li class="nav-item"><a href="#" onclick="showPage(\'adminPanel\')">Admin Panel</a></li>';
        }
        
        navHTML += '<li class="nav-item"><a href="#" onclick="logout()">Logout (' + currentUser.firstName + ')</a></li>';
        navMenu.innerHTML = navHTML;
    } else {
        navMenu.innerHTML = 
            '<li class="nav-item"><a href="#" onclick="showPage(\'home\')">Home</a></li>' +
            '<li class="nav-item"><a href="#" onclick="showPage(\'login\')">Login</a></li>' +
            '<li class="nav-item"><a href="#" onclick="showPage(\'register\')">Register</a></li>';
    }
}

// Update points display
function updatePointsDisplay() {
    if (!currentUser) return;
    
    document.getElementById('displayPoints').textContent = currentUser.totalPoints || 0;
    document.getElementById('displayStreak').textContent = currentUser.streak || 0;
    document.getElementById('displayLevel').textContent = currentUser.level || 1;
    const rank = getUserRank(currentUser);
    document.getElementById('displayRank').textContent = rank ? ('#' + rank) : '#-';
}

// Leaderboard
function loadLeaderboard() {
    const tbody = document.getElementById('leaderboardBody');
    if (!tbody || !database || !database.users) return;
    const sorted = getChildrenSorted().slice(0, 10);
    tbody.innerHTML = '';
    sorted.forEach((u, idx) => {
        const row = tbody.insertRow();
        row.innerHTML =
            '<td>' + (idx + 1) + '</td>' +
            '<td>' + u.firstName + ' ' + (u.lastName||'') + '</td>' +
            '<td>' + (u.totalPoints||0) + '</td>' +
            '<td>' + (u.level||1) + '</td>';
    });
}

function getChildrenSorted() {
    const children = (database.users || []).filter(u => u.type === 'child');
    children.sort((a,b) => {
        const p = (b.totalPoints||0) - (a.totalPoints||0);
        if (p !== 0) return p;
        const l = (b.level||1) - (a.level||1);
        if (l !== 0) return l;
        return (a.firstName||'').localeCompare(b.firstName||'');
    });
    return children;
}

function getUserRank(user) {
    if (!user) return null;
    const sorted = getChildrenSorted();
    const idx = sorted.findIndex(u => u.email === user.email);
    return idx === -1 ? null : (idx + 1);
}

// Games: router
function openGame(game) {
    if (!currentUser || currentUser.type !== 'child') {
        alert('Please login with a child account to play.');
        return;
    }
    document.getElementById('mathGame').style.display = 'none';
    document.getElementById('wordGame').style.display = 'none';
    document.getElementById('memoryGame').style.display = 'none';
    if (game === 'math') {
        document.getElementById('mathGame').style.display = 'block';
        startMathGame();
    } else if (game === 'word') {
        document.getElementById('wordGame').style.display = 'block';
        startWordGame();
    } else if (game === 'memory') {
        document.getElementById('memoryGame').style.display = 'block';
        startMemoryGame();
    }
}

function closeGame() {
    document.getElementById('mathGame').style.display = 'none';
    document.getElementById('wordGame').style.display = 'none';
    document.getElementById('memoryGame').style.display = 'none';
}

// Math Adventure
let mathCurrent = null;
function startMathGame() {
    nextMathQuestion();
}

function nextMathQuestion() {
    const a = Math.floor(1 + Math.random() * 10);
    const b = Math.floor(1 + Math.random() * 10);
    const ops = ['+','-','×'];
    const op = ops[Math.floor(Math.random()*ops.length)];
    let answer = 0;
    if (op === '+') answer = a + b;
    else if (op === '-') answer = a - b;
    else answer = a * b;
    mathCurrent = { a, b, op, answer };
    const q = document.getElementById('mathQuestion');
    if (q) q.textContent = `What is ${a} ${op} ${b}?`;
    const input = document.getElementById('mathAnswer');
    if (input) input.value = '';
    const fb = document.getElementById('mathFeedback');
    if (fb) fb.textContent = '';
}

function submitMathAnswer() {
    const input = document.getElementById('mathAnswer');
    if (!input || mathCurrent == null) return;
    const val = parseInt(input.value, 10);
    const fb = document.getElementById('mathFeedback');
    if (Number.isNaN(val)) {
        if (fb) fb.textContent = 'Please enter a number';
        return;
    }
    if (val === mathCurrent.answer) {
        if (fb) fb.textContent = 'Great job! +15 points';
        awardPoints(15);
    } else {
        if (fb) fb.textContent = 'Not quite, try the next one!';
    }
}

// Word Challenge
const WORDS = ['apple','happy','tiger','puzzle','robot','music','smile','water','green','sunny'];
let currentWord = '';
function startWordGame() {
    currentWord = WORDS[Math.floor(Math.random()*WORDS.length)];
    const scrambled = scramble(currentWord);
    const el = document.getElementById('scrambledWord');
    if (el) el.textContent = scrambled.toUpperCase();
    const input = document.getElementById('wordInput');
    if (input) input.value = '';
    const fb = document.getElementById('wordFeedback');
    if (fb) fb.textContent = '';
}

function scramble(word) {
    const arr = word.split('');
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr.join('');
}

function checkWordAnswer() {
    const input = document.getElementById('wordInput');
    const fb = document.getElementById('wordFeedback');
    if (!input) return;
    const guess = (input.value || '').trim().toLowerCase();
    if (!guess) {
        if (fb) fb.textContent = 'Type your answer';
        return;
    }
    if (guess === currentWord) {
        if (fb) fb.textContent = 'Correct! +10 points';
        awardPoints(10);
    } else {
        if (fb) fb.textContent = 'Oops, try again or get a new word!';
    }
}

// Memory Match
let memoryState = { first: null, second: null, lock: false, matches: 0 };
function startMemoryGame() {
    const grid = document.getElementById('memoryGrid');
    if (!grid) return;
    const emojis = ['🍎','🐶','🚗','⭐','🎈','🍰','🌈','🐱'];
    const deck = [...emojis, ...emojis]
        .sort(() => Math.random() - 0.5)
        .map((val, idx) => ({ id: idx, val, matched: false }));
    grid.innerHTML = '';
    memoryState = { first: null, second: null, lock: false, matches: 0 };
    deck.forEach(card => {
        const div = document.createElement('div');
        div.className = 'memory-card hidden';
        div.dataset.value = card.val;
        div.dataset.id = card.id;
        div.onclick = () => flipMemoryCard(div);
        div.textContent = '';
        grid.appendChild(div);
    });
}

function flipMemoryCard(cardEl) {
    if (memoryState.lock || cardEl.classList.contains('matched') || cardEl.classList.contains('revealed')) return;
    cardEl.classList.remove('hidden');
    cardEl.classList.add('revealed');
    cardEl.textContent = cardEl.dataset.value;
    if (!memoryState.first) {
        memoryState.first = cardEl;
        return;
    }
    memoryState.second = cardEl;
    memoryState.lock = true;
    const isMatch = memoryState.first.dataset.value === memoryState.second.dataset.value;
    setTimeout(() => {
        if (isMatch) {
            memoryState.first.classList.remove('revealed');
            memoryState.second.classList.remove('revealed');
            memoryState.first.classList.add('matched');
            memoryState.second.classList.add('matched');
            memoryState.matches++;
            awardPoints(5);
        } else {
            memoryState.first.classList.remove('revealed');
            memoryState.second.classList.remove('revealed');
            memoryState.first.classList.add('hidden');
            memoryState.second.classList.add('hidden');
            memoryState.first.textContent = '';
            memoryState.second.textContent = '';
        }
        memoryState.first = null;
        memoryState.second = null;
        memoryState.lock = false;
    }, 650);
}

function awardPoints(points) {
    if (!currentUser || currentUser.type !== 'child') return;
    currentUser.totalPoints = (currentUser.totalPoints || 0) + points;
    currentUser.gamesPlayed = (currentUser.gamesPlayed || 0) + 1;
    if (points > 0) currentUser.streak = (currentUser.streak || 0) + 1;
    if (currentUser.totalPoints >= (currentUser.level || 1) * 100) {
        currentUser.level = (currentUser.level || 1) + 1;
    }
    saveToLocalStorage();
    updatePointsDisplay();
    loadLeaderboard();
}

// Toggle registration fields
function toggleRegistrationFields() {
    const userType = document.getElementById('userType').value;
    const childFields = document.getElementById('childFields');
    const adminFields = document.getElementById('adminFields');
    
    if (childFields) childFields.style.display = 'none';
    if (adminFields) adminFields.style.display = 'none';
    
    if (userType === 'child' && childFields) {
        childFields.style.display = 'block';
    } else if (userType === 'admin' && adminFields) {
        adminFields.style.display = 'block';
    }
}

// Register user
function registerUser(event) {
    event.preventDefault();
    
    const formData = new FormData(event.target);
    const userData = Object.fromEntries(formData);
    
    // Clear errors
    document.querySelectorAll('.error').forEach(error => error.textContent = '');
    
    // Validation
    let hasErrors = false;
    
    if (!userData.userType) {
        document.getElementById('userTypeError').textContent = 'Please select account type';
        hasErrors = true;
    }
    
    if (!userData.firstName || !userData.firstName.trim()) {
        document.getElementById('firstNameError').textContent = 'First name required';
        hasErrors = true;
    }
    
    if (!userData.lastName || !userData.lastName.trim()) {
        document.getElementById('lastNameError').textContent = 'Last name required';
        hasErrors = true;
    }
    
    if (!userData.email || !userData.email.includes('@')) {
        document.getElementById('emailError').textContent = 'Valid email required';
        hasErrors = true;
    }
    
    if (!userData.password || userData.password.length < 6) {
        document.getElementById('passwordError').textContent = 'Password must be 6+ characters';
        hasErrors = true;
    }
    
    // Check banned or duplicate email
    if ((database.bannedEmails || []).includes((userData.email||'').toLowerCase().trim())) {
        document.getElementById('emailError').textContent = 'Email is banned';
        hasErrors = true;
    }
    if (database.users.some(u => u.email === userData.email)) {
        document.getElementById('emailError').textContent = 'Email already exists';
        hasErrors = true;
    }
    
    // Type-specific validation
    if (userData.userType === 'child') {
        if (!userData.age || userData.age < 5 || userData.age > 12) {
            document.getElementById('ageError').textContent = 'Age must be 5-12';
            hasErrors = true;
        }
        if (!userData.parentEmail || !userData.parentEmail.includes('@')) {
            document.getElementById('parentEmailError').textContent = 'Valid parent email required';
            hasErrors = true;
        }
    }
    
    if (userData.userType === 'admin' && userData.adminCode !== 'ADMIN2025') {
        document.getElementById('adminCodeError').textContent = 'Invalid admin code';
        hasErrors = true;
    }
    
    if (hasErrors) return false;
    
    // Create user
    const newUser = {
        id: database.users.length + 1,
        firstName: userData.firstName.trim(),
        lastName: userData.lastName.trim(),
        email: userData.email.toLowerCase().trim(),
        password: userData.password,
        type: userData.userType,
        totalPoints: 0,
        gamesPlayed: 0,
        level: 1,
        streak: 0
    };
    
    if (userData.userType === 'child') {
        newUser.age = parseInt(userData.age);
        newUser.parentEmail = userData.parentEmail.toLowerCase().trim();
    } else if (userData.userType === 'parent') {
        newUser.children = [];
    }
    
    database.users.push(newUser);
    saveToLocalStorage();
    
    alert('Registration successful! You can now login.');
    event.target.reset();
    showPage('login');
    
    return false;
}

// Login user
function loginUser(event) {
    event.preventDefault();
    
    const formData = new FormData(event.target);
    const email = formData.get('email');
    const password = formData.get('password');
    
    const user = database.users.find(u => u.email === email && u.password === password);
    
    if (user) {
        currentUser = user;
        // persist session
        try { localStorage.setItem('kidslearn_current', user.email); } catch(e) {}
        
        // FIX 2: Create and store login session
        const session = createLoginSession(user);
        console.log('Login session created:', session);
        
        alert('Welcome back, ' + user.firstName + '!');
        event.target.reset();
        
        // Redirect based on user type
        if (user.type === 'child') {
            showPage('dashboard');
        } else if (user.type === 'parent') {
            showPage('parentDashboard');
        } else if (user.type === 'admin') {
            showPage('adminPanel');
        }
        
        updateNavigation();
    } else {
        alert('Invalid email or password');
    }
    
    return false;
}

// FIX 3: Add child account (parent only)
function addChildAccount(event) {
    event.preventDefault();
    
    if (!currentUser || currentUser.type !== 'parent') {
        alert('Only parents can add child accounts');
        return false;
    }
    
    const formData = new FormData(event.target);
    const childData = Object.fromEntries(formData);
    
    // Validation
    if (!childData.firstName || !childData.lastName || !childData.email || 
        !childData.password || !childData.age) {
        alert('Please fill all fields');
        return false;
    }
    
    if (database.users.some(u => u.email === childData.email)) {
        alert('Email already exists');
        return false;
    }
    
    // Create child account
    const newChild = {
        id: database.users.length + 1,
        firstName: childData.firstName.trim(),
        lastName: childData.lastName.trim(),
        email: childData.email.toLowerCase().trim(),
        password: childData.password,
        type: 'child',
        age: parseInt(childData.age),
        parentEmail: currentUser.email, // Automatically linked to parent
        totalPoints: 0,
        gamesPlayed: 0,
        level: 1,
        streak: 0
    };
    
    database.users.push(newChild);
    
    // Add child to parent's children array
    if (!currentUser.children) currentUser.children = [];
    currentUser.children.push(newChild.id);
    
    saveToLocalStorage();
    
    alert('Child account created successfully! ' + newChild.firstName + ' can now login.');
    event.target.reset();
    showPage('parentDashboard');
    
    return false;
}

// Load children list for parent
function loadChildrenList() {
    if (!currentUser || currentUser.type !== 'parent') return;
    
    const childrenList = document.getElementById('childrenList');
    if (!childrenList) return;
    
    const children = database.users.filter(u => 
        u.type === 'child' && u.parentEmail === currentUser.email
    );
    
    if (children.length === 0) {
        childrenList.innerHTML = '<p>No children registered yet. Click "Add New Child" to get started.</p>';
    } else {
        let html = '<h4>Your Children:</h4>';
        children.forEach(child => {
            html += '<div style="padding: 1rem; margin: 1rem 0; background: #f8f9fa; border-radius: 10px;">';
            html += '<strong>' + child.firstName + ' ' + child.lastName + '</strong><br>';
            html += 'Age: ' + child.age + '<br>';
            html += 'Points: ' + (child.totalPoints || 0) + '<br>';
            html += 'Level: ' + (child.level || 1);
            html += '</div>';
        });
        childrenList.innerHTML = html;
    }
}

// FIX 1: Quiz system with answer tracking
function startQuiz(topic) {
    const quizData = {
        math: [
            {q: "What is 5 + 3?", options: ["6", "7", "8", "9"], correct: 2},
            {q: "What is 10 - 4?", options: ["5", "6", "7", "8"], correct: 1},
            {q: "What is 3 x 3?", options: ["6", "9", "12", "15"], correct: 1}
        ],
        science: [
            {q: "What color is the sky?", options: ["Red", "Blue", "Green", "Yellow"], correct: 1},
            {q: "How many legs does a spider have?", options: ["6", "8", "10", "12"], correct: 1}
        ]
    };
    
    currentQuiz = quizData[topic] || [];
    currentQuestionIndex = 0;
    quizScore = 0;
    gameState.answeredQuestions.clear(); // Reset answered questions
    
    document.getElementById('quizStart').style.display = 'none';
    document.getElementById('quizArea').style.display = 'block';
    
    showQuestion();
}

function showQuestion() {
    if (currentQuestionIndex >= currentQuiz.length) {
        showQuizResults();
        return;
    }
    
    const question = currentQuiz[currentQuestionIndex];
    document.getElementById('questionText').textContent = 'Question ' + (currentQuestionIndex + 1) + ': ' + question.q;
    
    const optionsContainer = document.getElementById('optionsContainer');
    optionsContainer.innerHTML = '';
    
    question.options.forEach((option, index) => {
        const optionDiv = document.createElement('div');
        optionDiv.className = 'option';
        optionDiv.textContent = option;
        optionDiv.onclick = function() { selectOption(index, optionDiv); };
        optionsContainer.appendChild(optionDiv);
    });
    
    document.getElementById('nextBtn').style.display = 'none';
}

function selectOption(selectedIndex, optionElement) {
    const questionId = 'q_' + currentQuestionIndex;
    
    // FIX 1: Check if already answered
    if (gameState.answeredQuestions.has(questionId)) {
        alert('You already answered this question! Click "Next Question" to continue.');
        return;
    }
    
    // Mark as answered
    gameState.answeredQuestions.add(questionId);
    
    // Disable all options
    document.querySelectorAll('.option').forEach(opt => {
        opt.classList.add('disabled');
    });
    
    const question = currentQuiz[currentQuestionIndex];
    if (selectedIndex === question.correct) {
        quizScore++;
        optionElement.classList.add('correct');
        
        // Award points only once
        if (currentUser && currentUser.type === 'child') {
            currentUser.totalPoints = (currentUser.totalPoints || 0) + 10;
            saveToLocalStorage();
        }
    } else {
        optionElement.classList.add('incorrect');
        // Show correct answer
        document.querySelectorAll('.option')[question.correct].classList.add('correct');
    }
    
    document.getElementById('nextBtn').style.display = 'block';
}

function nextQuestion() {
    currentQuestionIndex++;
    showQuestion();
}

function showQuizResults() {
    const percentage = Math.round((quizScore / currentQuiz.length) * 100);
    
    document.getElementById('quizResult').innerHTML = 
        '<div style="text-align: center; padding: 2rem; background: white; border-radius: 15px;">' +
        '<h3>Quiz Complete!</h3>' +
        '<p style="font-size: 1.5rem; margin: 1rem;">Score: ' + quizScore + '/' + currentQuiz.length + ' (' + percentage + '%)</p>' +
        '<button class="btn" onclick="restartQuiz()" style="max-width: 200px;">Try Another Quiz</button>' +
        '</div>';
    
    document.getElementById('questionText').style.display = 'none';
    document.getElementById('optionsContainer').style.display = 'none';
    document.getElementById('nextBtn').style.display = 'none';

    // Confetti celebration
    launchConfetti(60, 1600);
}

function restartQuiz() {
    document.getElementById('quizStart').style.display = 'block';
    document.getElementById('quizArea').style.display = 'none';
    document.getElementById('questionText').style.display = 'block';
    document.getElementById('optionsContainer').style.display = 'block';
    document.getElementById('quizResult').innerHTML = '';
}

// Admin functions
function showAdminTab(arg1, arg2) {
    // Support both showAdminTab('users') and showAdminTab(event, 'users')
    const isEventObject = arg1 && typeof arg1 === 'object' && 'target' in arg1;
    const evt = isEventObject ? arg1 : null;
    const tabName = arg2 || (!isEventObject && typeof arg1 === 'string' ? arg1 : null);
    if (!tabName) return;

    document.querySelectorAll('.admin-content').forEach(content => content.style.display = 'none');
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));

    const contentId = 'admin' + tabName.charAt(0).toUpperCase() + tabName.slice(1);
    const content = document.getElementById(contentId);
    if (content) content.style.display = 'block';

    if (evt && evt.target) evt.target.classList.add('active');

    if (tabName === 'sessions') {
        loadSessionsTable();
    } else if (tabName === 'users') {
        loadUserTable();
    } else if (tabName === 'games') {
        loadAdminGames();
    } else if (tabName === 'moderation') {
        loadBannedEmails();
    }
}

function loadUserTable() {
    const tbody = document.getElementById('userTableBody');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    database.users.forEach(user => {
        const row = tbody.insertRow();
        row.innerHTML = 
            '<td>' + user.id + '</td>' +
            '<td>' + user.firstName + ' ' + user.lastName + '</td>' +
            '<td>' + user.email + '</td>' +
            '<td>' + user.type + '</td>' +
            '<td>' + (user.totalPoints || 0) + '</td>';
    });
}

// FIX 2: Load login sessions table
function loadSessionsTable() {
    const tbody = document.getElementById('sessionsTableBody');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    if (!database.loginSessions || database.loginSessions.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6">No login sessions recorded</td></tr>';
        return;
    }
    
    // Show latest sessions first
    const sessions = [...database.loginSessions].reverse();
    sessions.forEach(session => {
        const row = tbody.insertRow();
        const loginTime = new Date(session.loginTime).toLocaleString();
        
        row.innerHTML = 
            '<td>' + session.userName + '</td>' +
            '<td>' + session.userEmail + '</td>' +
            '<td>' + session.deviceType + '</td>' +
            '<td>' + session.browser + '</td>' +
            '<td>' + loginTime + '</td>' +
            '<td>' + session.ipAddress + '</td>';
    });
    
    // Update session count
    const countElem = document.getElementById('activeSessionsCount');
    if (countElem) countElem.textContent = sessions.length;
}

// Admin: Games management
function loadAdminGames() {
    const tbody = document.getElementById('adminGamesTableBody');
    if (!tbody) return;
    tbody.innerHTML = '';
    (database.games || []).forEach((g, idx) => {
        const row = tbody.insertRow();
        row.innerHTML =
            '<td>' + (idx + 1) + '</td>' +
            '<td>' + (g.name || '') + '</td>' +
            '<td>' + (g.type || '') + '</td>' +
            '<td>' + (g.points || 0) + '</td>' +
            '<td><button onclick="adminRemoveGame(' + idx + ')">Remove</button></td>';
    });
}

function addAdminGame(event) {
    event.preventDefault();
    if (!currentUser || currentUser.type !== 'admin') { alert('Admins only'); return false; }
    const name = document.getElementById('gameName').value.trim();
    const type = document.getElementById('gameType').value;
    const points = parseInt(document.getElementById('gamePoints').value, 10) || 0;
    const link = document.getElementById('gameLink').value.trim();
    const desc = document.getElementById('gameDesc').value.trim();
    if (!name || !type) { alert('Please fill required fields'); return false; }
    if (type === 'link' && !link) { alert('External link required for link type'); return false; }
    if (!database.games) database.games = [];
    database.games.push({ name, type, points, link, desc });
    saveToLocalStorage();
    loadAdminGames();
    event.target.reset();
    alert('Game added');
    return false;
}

function adminRemoveGame(index) {
    if (!currentUser || currentUser.type !== 'admin') { alert('Admins only'); return; }
    if (!database.games) return;
    database.games.splice(index, 1);
    saveToLocalStorage();
    loadAdminGames();
}

// Admin: Moderation
function banEmail(event) {
    event.preventDefault();
    if (!currentUser || currentUser.type !== 'admin') { alert('Admins only'); return false; }
    const email = (document.getElementById('banEmailInput').value || '').trim().toLowerCase();
    if (!email || !email.includes('@')) { alert('Enter a valid email'); return false; }
    if (!database.bannedEmails) database.bannedEmails = [];
    if (!database.bannedEmails.includes(email)) database.bannedEmails.push(email);
    saveToLocalStorage();
    loadBannedEmails();
    event.target.reset();
    return false;
}

function loadBannedEmails() {
    const tbody = document.getElementById('bannedEmailsBody');
    if (!tbody) return;
    tbody.innerHTML = '';
    (database.bannedEmails || []).forEach((em, idx) => {
        const row = tbody.insertRow();
        row.innerHTML = '<td>' + em + '</td>' +
            '<td><button onclick="unbanEmail(' + idx + ')">Unban</button></td>';
    });
}

function unbanEmail(index) {
    if (!currentUser || currentUser.type !== 'admin') { alert('Admins only'); return; }
    if (!database.bannedEmails) return;
    database.bannedEmails.splice(index, 1);
    saveToLocalStorage();
    loadBannedEmails();
}

function adminDeleteUser(event) {
    event.preventDefault();
    if (!currentUser || currentUser.type !== 'admin') { alert('Admins only'); return false; }
    const email = (document.getElementById('deleteUserEmail').value || '').trim().toLowerCase();
    const idx = database.users.findIndex(u => u.email === email);
    if (idx === -1) { alert('User not found'); return false; }
    database.users.splice(idx, 1);
    saveToLocalStorage();
    loadUserTable();
    alert('User deleted');
    return false;
}

function endSessionsByEmail(event) {
    event.preventDefault();
    if (!currentUser || currentUser.type !== 'admin') { alert('Admins only'); return false; }
    const email = (document.getElementById('endSessionsEmail').value || '').trim().toLowerCase();
    if (!database.loginSessions) database.loginSessions = [];
    database.loginSessions = database.loginSessions.filter(s => s.userEmail !== email);
    saveToLocalStorage();
    loadSessionsTable();
    alert('Sessions ended for ' + email);
    return false;
}

// Quick login
function quickLogin(userType) {
    const accounts = {
        'child': { email: 'child@demo.com', password: 'demo123' },
        'parent': { email: 'parent@demo.com', password: 'parent123' },
        'admin': { email: 'admin@demo.com', password: 'admin123' }
    };
    
    const account = accounts[userType];
    if (account) {
        document.getElementById('loginEmail').value = account.email;
        document.getElementById('loginPassword').value = account.password;
    }
}

// Logout
function logout() {
    currentUser = null;
    gameState.answeredQuestions.clear();
    updateNavigation();
    showPage('home');
    alert('You have been logged out');
    try { localStorage.removeItem('kidslearn_current'); } catch(e) {}
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', function() {
    console.log('Initializing KidsLearn...');
    initializeDemoData();
    updateNavigation();
    
    const totalUsers = document.getElementById('totalUsersCount');
    if (totalUsers) totalUsers.textContent = database.users.length;
    // Restore session
    try {
        const last = localStorage.getItem('kidslearn_current');
        if (last) {
            const user = (database.users || []).find(u => u.email === last);
            if (user) {
                currentUser = user;
                updateNavigation();
            }
        }
    } catch(e) {}
    animateCounter('displayPoints');
    animateCounter('displayStreak');
    animateCounter('displayLevel');
    
    console.log('Platform ready with all fixes!');
    console.log('FIX 1: Quiz questions can only be answered once');
    console.log('FIX 2: Admin can monitor login sessions');
    console.log('FIX 3: Parents have dedicated Add Child page');
});

// Simple confetti generator
function launchConfetti(count, durationMs) {
    const colors = ['#ff6b6b','#ffd166','#06d6a0','#118ab2','#9d4edd','#ff9f1c'];
    for (let i = 0; i < count; i++) {
        const piece = document.createElement('div');
        piece.className = 'confetti-piece';
        piece.style.left = Math.random() * 100 + 'vw';
        piece.style.background = colors[Math.floor(Math.random() * colors.length)];
        piece.style.animationDuration = (1.2 + Math.random() * 0.9) + 's';
        piece.style.transform = 'rotate(' + (Math.random()*360) + 'deg)';
        document.body.appendChild(piece);
        setTimeout(() => piece.remove(), durationMs);
    }
}

// Counter animation for stats
function animateCounter(elementId) {
    const el = document.getElementById(elementId);
    if (!el) return;
    const target = parseInt(el.textContent || '0', 10);
    if (!target || target <= 0) return;
    let current = 0;
    const duration = 700;
    const start = performance.now();
    function step(now) {
        const progress = Math.min(1, (now - start) / duration);
        current = Math.floor(target * progress);
        el.textContent = current;
        if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
}


