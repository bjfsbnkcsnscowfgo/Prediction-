/* ============================================================
   Predictions — Virtual Prediction Market
   App Router & Page Renderers
   ============================================================ */

// --------------- Router ---------------

const Router = {
  routes: {},

  add(path, handler) {
    this.routes[path] = handler;
  },

  navigate(path) {
    window.location.hash = '#' + path;
  },

  async handleRoute() {
    const hash = window.location.hash.slice(1) || '/';
    const [path, ...params] = hash.split('?')[0].split('/').filter(Boolean);
    const route = '/' + (path || '');

    let handler = this.routes[route];
    let routeParams = params;

    // Check parameterized routes
    if (!handler) {
      for (const [pattern, h] of Object.entries(this.routes)) {
        if (pattern.includes(':')) {
          const patternParts = pattern.split('/').filter(Boolean);
          const hashParts = [path, ...params];
          if (patternParts.length === hashParts.length) {
            let match = true;
            const extractedParams = {};
            for (let i = 0; i < patternParts.length; i++) {
              if (patternParts[i].startsWith(':')) {
                extractedParams[patternParts[i].slice(1)] = decodeURIComponent(hashParts[i]);
              } else if (patternParts[i] !== hashParts[i]) {
                match = false;
                break;
              }
            }
            if (match) {
              handler = h;
              routeParams = extractedParams;
              break;
            }
          }
        }
      }
    }

    if (handler) {
      try {
        await handler(routeParams);
      } catch (err) {
        console.error('Route error:', err);
        renderError(err.message);
      }
    } else {
      renderNotFound();
    }

    window.scrollTo(0, 0);
  }
};

// --------------- App Initialization ---------------

const App = {
  async init() {
    await db.init();

    Router.add('/', renderHome);
    Router.add('/login', renderLogin);
    Router.add('/signup', renderSignup);
    Router.add('/create', renderCreate);
    Router.add('/prediction/:id', renderPrediction);
    Router.add('/profile/:username', renderProfile);
    Router.add('/leaderboard', renderLeaderboard);
    Router.add('/admin', renderAdmin);
    Router.add('/notifications', renderNotifications);
    Router.add('/search', renderSearch);

    window.addEventListener('hashchange', () => Router.handleRoute());
    Router.handleRoute();
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());

// --------------- Utility Functions ---------------

function timeAgo(dateString) {
  const now = Date.now();
  const then = new Date(dateString).getTime();
  const diff = Math.max(0, now - then);
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return minutes + 'm ago';
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + 'h ago';
  const days = Math.floor(hours / 24);
  if (days < 30) return days + 'd ago';
  const months = Math.floor(days / 30);
  if (months < 12) return months + 'mo ago';
  const years = Math.floor(months / 12);
  return years + 'y ago';
}

function formatDate(dateString) {
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

function formatCredits(n) {
  if (typeof n !== 'number' || isNaN(n)) return '0';
  return n.toLocaleString();
}

function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = String(str);
  return div.innerHTML;
}

function getHashParams() {
  const hash = window.location.hash;
  const qIndex = hash.indexOf('?');
  if (qIndex === -1) return {};
  const search = hash.slice(qIndex + 1);
  const params = {};
  for (const pair of search.split('&')) {
    const [k, v] = pair.split('=');
    if (k) params[decodeURIComponent(k)] = decodeURIComponent(v || '');
  }
  return params;
}

function showAlert(message, type = 'info') {
  const container = document.querySelector('.container') || document.querySelector('main');
  if (!container) return;
  const existing = container.querySelector('.alert');
  if (existing) existing.remove();

  const alert = document.createElement('div');
  alert.className = `alert alert-${type} animate-fadeIn`;
  alert.innerHTML = `
    <span>${escapeHtml(message)}</span>
    <button class="alert-close" onclick="this.parentElement.remove()">&times;</button>
  `;
  container.insertBefore(alert, container.firstChild);
  setTimeout(() => { if (alert.parentElement) alert.remove(); }, 4000);
}

function showModal(html) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `<div class="modal-content animate-slideUp">${html}</div>`;
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.remove();
  });
  document.body.appendChild(overlay);
}

function closeModal() {
  document.querySelector('.modal-overlay')?.remove();
}

function generateAvatar(name) {
  if (!name) name = '?';
  const initials = name.split(/[\s_]+/).map(w => w[0] || '').join('').toUpperCase().slice(0, 2);
  const colors = ['#6366f1','#8b5cf6','#ec4899','#f43f5e','#f97316','#eab308','#22c55e','#14b8a6','#06b6d4','#3b82f6'];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  const color = colors[Math.abs(hash) % colors.length];
  return `<div class="avatar" style="background:${color}">${initials}</div>`;
}

function categoryColor(cat) {
  const map = {
    'Politics': '#ef4444',
    'Technology': '#3b82f6',
    'Sports': '#22c55e',
    'Entertainment': '#f59e0b',
    'Science': '#8b5cf6',
    'Finance': '#06b6d4',
    'World': '#f97316',
    'Other': '#6b7280'
  };
  return map[cat] || map['Other'];
}

function statusClass(status) {
  const map = { active: 'badge-active', resolved_yes: 'badge-resolved-yes', resolved_no: 'badge-resolved-no', cancelled: 'badge-cancelled', locked: 'badge-locked' };
  return map[status] || 'badge-default';
}

function statusLabel(status) {
  const map = { active: 'Active', resolved_yes: 'Resolved YES', resolved_no: 'Resolved NO', cancelled: 'Cancelled', locked: 'Locked' };
  return map[status] || status;
}

// --------------- Navbar ---------------

function renderNavbar() {
  const user = Auth.getCurrentUser();
  const unreadCount = user ? db.getUnreadCount(user.id) : 0;
  const notifBadge = unreadCount > 0 ? `<span class="notif-badge">${unreadCount > 99 ? '99+' : unreadCount}</span>` : '';

  let rightNav = '';
  if (user) {
    rightNav = `
      <a href="#/create" class="nav-link nav-btn-create" title="New Prediction">➕ Create</a>
      <a href="#/notifications" class="nav-link nav-notif" title="Notifications">
        🔔${notifBadge}
      </a>
      <div class="nav-user-menu">
        <button class="nav-user-btn">
          ${generateAvatar(user.displayName || user.username)}
          <span class="nav-username">${escapeHtml(user.displayName || user.username)}</span>
          <span class="nav-caret">▾</span>
        </button>
        <div class="nav-dropdown">
          <div class="nav-dropdown-header">
            <strong>${escapeHtml(user.displayName || user.username)}</strong>
            <span class="text-muted">@${escapeHtml(user.username)}</span>
            <span class="nav-credits">💰 ${formatCredits(user.credits)}</span>
          </div>
          <div class="nav-dropdown-divider"></div>
          <a href="#/profile/${encodeURIComponent(user.username)}" class="nav-dropdown-item">👤 My Profile</a>
          <a href="#/leaderboard" class="nav-dropdown-item">🏆 Leaderboard</a>
          ${user.role === 'admin' ? '<a href="#/admin" class="nav-dropdown-item">⚙️ Admin Panel</a>' : ''}
          <div class="nav-dropdown-divider"></div>
          <button class="nav-dropdown-item nav-logout-btn">🚪 Logout</button>
        </div>
      </div>
    `;
  } else {
    rightNav = `
      <a href="#/leaderboard" class="nav-link">🏆 Leaderboard</a>
      <a href="#/login" class="nav-link nav-btn-login">Log In</a>
      <a href="#/signup" class="nav-link nav-btn-signup">Sign Up</a>
    `;
  }

  return `
  <nav class="navbar">
    <div class="navbar-inner">
      <a href="#/" class="nav-logo">🔮 <span>Predictions</span></a>
      <button class="hamburger" aria-label="Menu">
        <span></span><span></span><span></span>
      </button>
      <div class="nav-links">
        <a href="#/" class="nav-link">Home</a>
        <a href="#/leaderboard" class="nav-link hide-mobile-dup">🏆 Leaderboard</a>
        ${rightNav}
      </div>
    </div>
  </nav>`;
}

function renderFooter() {
  return `<footer class="footer">
    <p>🔮 Predictions — Virtual Prediction Market</p>
    <p class="text-muted">Virtual credits only • No real money involved</p>
  </footer>`;
}

function renderPage(content) {
  document.getElementById('app').innerHTML = renderNavbar() + '<main class="container">' + content + '</main>' + renderFooter();
  bindNavbarEvents();
}

function bindNavbarEvents() {
  // Hamburger toggle
  const hamburger = document.querySelector('.hamburger');
  const navLinks = document.querySelector('.nav-links');
  if (hamburger && navLinks) {
    hamburger.addEventListener('click', () => {
      hamburger.classList.toggle('active');
      navLinks.classList.toggle('mobile-open');
    });
  }

  // User dropdown
  const userBtn = document.querySelector('.nav-user-btn');
  const dropdown = document.querySelector('.nav-dropdown');
  if (userBtn && dropdown) {
    userBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      dropdown.classList.toggle('open');
    });
  }

  // Close dropdowns on outside click
  document.addEventListener('click', (e) => {
    if (dropdown && !e.target.closest('.nav-user-menu')) {
      dropdown.classList.remove('open');
    }
  }, { once: false });

  // Logout
  const logoutBtn = document.querySelector('.nav-logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      Auth.logout();
      Router.navigate('/');
    });
  }
}

// --------------- Page: Home ---------------

let homeFilter = 'All';
let homeLoadCount = 12;

async function renderHome() {
  homeLoadCount = 12;
  const params = getHashParams();
  if (params.category) homeFilter = params.category;

  const categories = ['All', 'Politics', 'Technology', 'Sports', 'Entertainment', 'Science', 'Finance', 'World'];
  const user = Auth.getCurrentUser();

  let allPredictions = db.getPredictions();

  // Filter
  if (homeFilter !== 'All') {
    allPredictions = allPredictions.filter(p => p.category === homeFilter);
  }

  // Search
  if (params.q) {
    const q = params.q.toLowerCase();
    allPredictions = allPredictions.filter(p =>
      p.title.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q)
    );
  }

  // Sort by newest
  allPredictions.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const total = allPredictions.length;
  const visible = allPredictions.slice(0, homeLoadCount);

  const chips = categories.map(c =>
    `<button class="filter-chip ${c === homeFilter ? 'active' : ''}" data-cat="${c}">${c}</button>`
  ).join('');

  let cardsHtml = '';
  if (visible.length === 0) {
    cardsHtml = `
      <div class="empty-state">
        <div class="empty-icon">🔮</div>
        <h3>No predictions yet</h3>
        <p>Be the first to create a prediction and start the market!</p>
        ${user ? '<a href="#/create" class="btn btn-primary">Create Prediction</a>' : '<a href="#/signup" class="btn btn-primary">Sign Up to Create</a>'}
      </div>`;
  } else {
    cardsHtml = '<div class="prediction-grid">';
    for (const p of visible) {
      cardsHtml += renderPredictionCard(p);
    }
    cardsHtml += '</div>';
    if (total > homeLoadCount) {
      cardsHtml += `<div class="load-more-wrap"><button class="btn btn-secondary" id="loadMoreBtn">Load More (${total - homeLoadCount} remaining)</button></div>`;
    }
  }

  const html = `
    <section class="hero">
      <h1>Predict the future. Stake your reputation.</h1>
      <p class="hero-sub">Create predictions, bet with virtual credits, climb the leaderboard.</p>
      <form class="hero-search" id="homeSearchForm">
        <input type="text" class="input hero-search-input" placeholder="Search predictions..." value="${escapeHtml(params.q || '')}">
        <button type="submit" class="btn btn-primary">Search</button>
      </form>
    </section>
    <section class="filter-bar">${chips}</section>
    <section class="predictions-feed">${cardsHtml}</section>
  `;

  renderPage(html);

  // Bind filter chips
  document.querySelectorAll('.filter-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      homeFilter = chip.dataset.cat;
      homeLoadCount = 12;
      renderHome();
    });
  });

  // Bind search
  document.getElementById('homeSearchForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = e.target.querySelector('input').value.trim();
    if (q) {
      Router.navigate('/search?q=' + encodeURIComponent(q));
    } else {
      Router.navigate('/');
    }
  });

  // Load more
  document.getElementById('loadMoreBtn')?.addEventListener('click', () => {
    homeLoadCount += 12;
    renderHome();
  });
}

function renderPredictionCard(p) {
  const author = db.getUser(p.authorId);
  const authorName = author ? escapeHtml(author.username) : 'Unknown';
  const bets = db.getBetsForPrediction(p.id);
  const yesPool = bets.filter(b => b.position === 'yes').reduce((s, b) => s + b.amount, 0);
  const noPool = bets.filter(b => b.position === 'no').reduce((s, b) => s + b.amount, 0);
  const totalPool = yesPool + noPool;
  const prob = p.probability || 50;

  return `
    <a href="#/prediction/${p.id}" class="feed-item animate-fadeIn">
      <div class="feed-item-header">
        <span class="badge" style="background:${categoryColor(p.category)}">${escapeHtml(p.category)}</span>
        <span class="badge ${statusClass(p.status)}">${statusLabel(p.status)}</span>
      </div>
      <h3 class="feed-item-title">${escapeHtml(p.title)}</h3>
      <div class="prob-bar">
        <div class="prob-fill" style="width:${prob}%"></div>
        <span class="prob-label">${prob}%</span>
      </div>
      <div class="feed-item-meta">
        <span title="${escapeHtml(authorName)}">👤 ${authorName}</span>
        <span>💰 ${formatCredits(totalPool)}</span>
        <span>🎲 ${bets.length} bet${bets.length !== 1 ? 's' : ''}</span>
      </div>
      <div class="feed-item-footer">
        <span class="text-muted">${timeAgo(p.createdAt)}</span>
      </div>
    </a>`;
}

// --------------- Page: Login ---------------

async function renderLogin() {
  if (Auth.getCurrentUser()) { Router.navigate('/'); return; }

  const html = `
    <div class="auth-card animate-fadeIn">
      <h2>Welcome Back</h2>
      <p class="text-muted">Log in to your account</p>
      <form id="loginForm" class="auth-form">
        <div class="form-group">
          <label for="loginUser">Username</label>
          <input type="text" id="loginUser" class="input" required autocomplete="username" placeholder="Enter username">
        </div>
        <div class="form-group">
          <label for="loginPass">Password</label>
          <input type="password" id="loginPass" class="input" required autocomplete="current-password" placeholder="Enter password">
        </div>
        <button type="submit" class="btn btn-primary btn-block" id="loginSubmit">Log In</button>
      </form>
      <p class="auth-switch">Don't have an account? <a href="#/signup">Sign up</a></p>
    </div>
  `;

  renderPage(html);

  document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('loginUser').value.trim();
    const password = document.getElementById('loginPass').value;
    const btn = document.getElementById('loginSubmit');
    btn.disabled = true;
    btn.textContent = 'Logging in...';

    try {
      const result = Auth.login(username, password);
      if (result.success) {
        Router.navigate('/');
      } else {
        showAlert(result.error || 'Invalid credentials', 'error');
        btn.disabled = false;
        btn.textContent = 'Log In';
      }
    } catch (err) {
      showAlert('Login failed: ' + err.message, 'error');
      btn.disabled = false;
      btn.textContent = 'Log In';
    }
  });
}

// --------------- Page: Signup ---------------

async function renderSignup() {
  if (Auth.getCurrentUser()) { Router.navigate('/'); return; }

  const html = `
    <div class="auth-card animate-fadeIn">
      <h2>Create Account</h2>
      <p class="text-muted">Join the prediction market</p>
      <form id="signupForm" class="auth-form">
        <div class="form-group">
          <label for="signupUser">Username <span class="text-muted">(3-20 chars, letters/numbers/underscore)</span></label>
          <input type="text" id="signupUser" class="input" required minlength="3" maxlength="20" pattern="[a-zA-Z0-9_]+" autocomplete="username" placeholder="Choose a username">
        </div>
        <div class="form-group">
          <label for="signupEmail">Email</label>
          <input type="email" id="signupEmail" class="input" required autocomplete="email" placeholder="you@example.com">
        </div>
        <div class="form-group">
          <label for="signupDisplay">Display Name <span class="text-muted">(optional)</span></label>
          <input type="text" id="signupDisplay" class="input" maxlength="50" placeholder="How you want to be known">
        </div>
        <div class="form-group">
          <label for="signupPass">Password <span class="text-muted">(min 8 characters)</span></label>
          <input type="password" id="signupPass" class="input" required minlength="8" autocomplete="new-password" placeholder="Choose a strong password">
        </div>
        <div class="form-group">
          <label for="signupPass2">Confirm Password</label>
          <input type="password" id="signupPass2" class="input" required minlength="8" autocomplete="new-password" placeholder="Repeat password">
        </div>
        <button type="submit" class="btn btn-primary btn-block" id="signupSubmit">Create Account</button>
      </form>
      <p class="auth-switch">Already have an account? <a href="#/login">Log in</a></p>
    </div>
  `;

  renderPage(html);

  document.getElementById('signupForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('signupUser').value.trim();
    const email = document.getElementById('signupEmail').value.trim();
    const displayName = document.getElementById('signupDisplay').value.trim();
    const password = document.getElementById('signupPass').value;
    const password2 = document.getElementById('signupPass2').value;
    const btn = document.getElementById('signupSubmit');

    // Client-side validation
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
      showAlert('Username must be 3-20 characters (letters, numbers, underscores only)', 'error');
      return;
    }
    if (password.length < 8) {
      showAlert('Password must be at least 8 characters', 'error');
      return;
    }
    if (password !== password2) {
      showAlert('Passwords do not match', 'error');
      return;
    }

    // Rate limit
    const attempts = parseInt(sessionStorage.getItem('signupAttempts') || '0', 10);
    if (attempts >= 3) {
      showAlert('Too many signup attempts. Please try again later.', 'error');
      return;
    }
    sessionStorage.setItem('signupAttempts', String(attempts + 1));

    btn.disabled = true;
    btn.textContent = 'Creating account...';

    // Fetch IP
    let ip = 'unknown';
    try {
      const res = await fetch('https://api.ipify.org?format=json');
      const data = await res.json();
      ip = data.ip || 'unknown';
    } catch (_) {
      ip = 'unknown';
    }

    try {
      const result = db.createUser({
        username,
        email,
        password,
        displayName: displayName || username,
        ip,
        userAgent: navigator.userAgent
      });

      if (result.success) {
        Auth.login(username, password);
        Router.navigate('/');
      } else {
        showAlert(result.error || 'Signup failed', 'error');
        btn.disabled = false;
        btn.textContent = 'Create Account';
      }
    } catch (err) {
      showAlert('Signup failed: ' + err.message, 'error');
      btn.disabled = false;
      btn.textContent = 'Create Account';
    }
  });
}

// --------------- Page: Create Prediction ---------------

async function renderCreate() {
  const user = Auth.getCurrentUser();
  if (!Auth.requireAuth()) return;

  const categories = ['Politics', 'Technology', 'Sports', 'Entertainment', 'Science', 'Finance', 'World', 'Other'];
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

  const catOptions = categories.map(c => `<option value="${c}">${c}</option>`).join('');

  const html = `
    <div class="create-page animate-fadeIn">
      <h2>Create a Prediction</h2>
      <p class="text-muted">Stake your reputation on the future</p>
      <div class="create-layout">
        <form id="createForm" class="create-form card">
          <div class="form-group">
            <label for="createTitle">Title <span class="char-count" id="titleCount">0/200</span></label>
            <input type="text" id="createTitle" class="input" required maxlength="200" placeholder="Will X happen by Y date?">
          </div>
          <div class="form-group">
            <label for="createDesc">Description <span class="char-count" id="descCount">0/2000</span></label>
            <textarea id="createDesc" class="input textarea" required maxlength="2000" rows="4" placeholder="Provide context, criteria for resolution, and any relevant details..."></textarea>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="createCategory">Category</label>
              <select id="createCategory" class="input">${catOptions}</select>
            </div>
            <div class="form-group">
              <label for="createExpiry">Expiry Date</label>
              <input type="date" id="createExpiry" class="input" required min="${tomorrow}">
            </div>
          </div>
          <div class="form-group">
            <label for="createProb">Your Estimated Probability: <strong id="probValue">50</strong>%</label>
            <input type="range" id="createProb" min="1" max="99" value="50" class="range-slider">
            <div class="range-labels"><span>Very Unlikely</span><span>Very Likely</span></div>
          </div>
          <div class="form-group">
            <label for="createStake">Initial Stake (credits)</label>
            <p class="text-muted">Your balance: 💰 ${formatCredits(user.credits)}</p>
            <input type="number" id="createStake" class="input" required min="1" max="${user.credits}" value="10" placeholder="Amount to stake">
          </div>
          <button type="submit" class="btn btn-primary btn-block" id="createSubmit">Create Prediction</button>
        </form>
        <div class="create-preview">
          <h4>Preview</h4>
          <div id="previewCard" class="feed-item preview-card">
            <div class="feed-item-header">
              <span class="badge" style="background:${categoryColor('Politics')}">Politics</span>
              <span class="badge badge-active">Active</span>
            </div>
            <h3 class="feed-item-title">Your prediction title...</h3>
            <div class="prob-bar">
              <div class="prob-fill" style="width:50%"></div>
              <span class="prob-label">50%</span>
            </div>
            <div class="feed-item-meta">
              <span>👤 ${escapeHtml(user.username)}</span>
              <span>💰 10</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  renderPage(html);

  // Character counters
  const titleInput = document.getElementById('createTitle');
  const descInput = document.getElementById('createDesc');
  const probSlider = document.getElementById('createProb');
  const probValue = document.getElementById('probValue');
  const stakeInput = document.getElementById('createStake');
  const categorySelect = document.getElementById('createCategory');
  const previewCard = document.getElementById('previewCard');

  function updatePreview() {
    const title = titleInput.value || 'Your prediction title...';
    const cat = categorySelect.value;
    const prob = probSlider.value;
    const stake = stakeInput.value || '0';
    previewCard.innerHTML = `
      <div class="feed-item-header">
        <span class="badge" style="background:${categoryColor(cat)}">${escapeHtml(cat)}</span>
        <span class="badge badge-active">Active</span>
      </div>
      <h3 class="feed-item-title">${escapeHtml(title)}</h3>
      <div class="prob-bar">
        <div class="prob-fill" style="width:${prob}%"></div>
        <span class="prob-label">${prob}%</span>
      </div>
      <div class="feed-item-meta">
        <span>👤 ${escapeHtml(user.username)}</span>
        <span>💰 ${formatCredits(parseInt(stake) || 0)}</span>
      </div>
    `;
  }

  titleInput?.addEventListener('input', () => {
    document.getElementById('titleCount').textContent = titleInput.value.length + '/200';
    updatePreview();
  });
  descInput?.addEventListener('input', () => {
    document.getElementById('descCount').textContent = descInput.value.length + '/2000';
  });
  probSlider?.addEventListener('input', () => {
    probValue.textContent = probSlider.value;
    updatePreview();
  });
  stakeInput?.addEventListener('input', updatePreview);
  categorySelect?.addEventListener('change', updatePreview);

  // Submit
  document.getElementById('createForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const btn = document.getElementById('createSubmit');
    btn.disabled = true;
    btn.textContent = 'Creating...';

    const title = titleInput.value.trim();
    const description = descInput.value.trim();
    const category = categorySelect.value;
    const probability = parseInt(probSlider.value, 10);
    const stake = parseInt(stakeInput.value, 10);
    const expiresAt = document.getElementById('createExpiry').value;

    if (!title || !description || !expiresAt) {
      showAlert('Please fill in all required fields', 'error');
      btn.disabled = false;
      btn.textContent = 'Create Prediction';
      return;
    }
    if (stake < 1 || stake > user.credits) {
      showAlert('Invalid stake amount. You have ' + formatCredits(user.credits) + ' credits.', 'error');
      btn.disabled = false;
      btn.textContent = 'Create Prediction';
      return;
    }

    try {
      const result = db.createPrediction({
        authorId: user.id,
        title,
        description,
        category,
        probability,
        stake,
        expiresAt: new Date(expiresAt).toISOString()
      });

      if (result.success) {
        Router.navigate('/prediction/' + result.id);
      } else {
        showAlert(result.error || 'Failed to create prediction', 'error');
        btn.disabled = false;
        btn.textContent = 'Create Prediction';
      }
    } catch (err) {
      showAlert('Error: ' + err.message, 'error');
      btn.disabled = false;
      btn.textContent = 'Create Prediction';
    }
  });
}

// --------------- Page: Prediction Detail ---------------

async function renderPrediction(params) {
  const id = params.id;
  const prediction = db.getPrediction(id);
  if (!prediction) { renderNotFound(); return; }

  const user = Auth.getCurrentUser();
  const author = db.getUser(prediction.authorId);
  const bets = db.getBetsForPrediction(id);
  const yesPool = bets.filter(b => b.position === 'yes').reduce((s, b) => s + b.amount, 0);
  const noPool = bets.filter(b => b.position === 'no').reduce((s, b) => s + b.amount, 0);
  const yesBettors = bets.filter(b => b.position === 'yes').length;
  const noBettors = bets.filter(b => b.position === 'no').length;
  const totalPool = yesPool + noPool;
  const prob = prediction.probability || 50;
  const isActive = prediction.status === 'active';
  const isCreator = user && user.id === prediction.authorId;
  const userBet = user ? bets.find(b => b.userId === user.id) : null;
  const isAdmin = user && user.role === 'admin';
  const isResolved = prediction.status === 'resolved_yes' || prediction.status === 'resolved_no';

  // Bet panel
  let betPanel = '';
  if (isActive && user && !isCreator && !userBet) {
    const estPayoutYes = yesPool + noPool > 0 ? ((10 / (yesPool + 10)) * (noPool + totalPool + 10)).toFixed(0) : '20';
    const estPayoutNo = yesPool + noPool > 0 ? ((10 / (noPool + 10)) * (yesPool + totalPool + 10)).toFixed(0) : '20';
    betPanel = `
      <div class="bet-actions card">
        <h4>Place Your Bet</h4>
        <div class="form-group">
          <label for="betAmount">Amount (max: ${formatCredits(user.credits)} credits)</label>
          <input type="number" id="betAmount" class="input" min="1" max="${user.credits}" value="10">
        </div>
        <div class="bet-buttons">
          <button class="btn btn-yes" id="betYesBtn">✅ Bet YES</button>
          <button class="btn btn-no" id="betNoBtn">❌ Bet NO</button>
        </div>
        <p class="text-muted bet-estimate">Est. payout for 10 credits: YES ≈ ${estPayoutYes} · NO ≈ ${estPayoutNo}</p>
      </div>
    `;
  } else if (userBet) {
    betPanel = `
      <div class="bet-actions card user-bet-info">
        <h4>Your Bet</h4>
        <p>You bet <strong>${formatCredits(userBet.amount)}</strong> credits on <strong class="${userBet.position === 'yes' ? 'text-yes' : 'text-no'}">${userBet.position.toUpperCase()}</strong></p>
        ${userBet.payout !== undefined && userBet.payout !== null ? `<p>Payout: <strong>${formatCredits(userBet.payout)}</strong> credits</p>` : ''}
      </div>
    `;
  } else if (isCreator) {
    betPanel = `<div class="bet-actions card"><p class="text-muted">This is your prediction — you can't bet on it.</p></div>`;
  } else if (!user) {
    betPanel = `<div class="bet-actions card"><p class="text-muted"><a href="#/login">Log in</a> to place a bet.</p></div>`;
  }

  // Admin controls
  let adminPanel = '';
  if (isAdmin && isActive) {
    adminPanel = `
      <div class="admin-controls card">
        <h4>⚙️ Admin Controls</h4>
        <div class="admin-buttons">
          <button class="btn btn-yes" id="adminResolveYes">Resolve YES</button>
          <button class="btn btn-no" id="adminResolveNo">Resolve NO</button>
          <button class="btn btn-warning" id="adminLock">🔒 Lock</button>
          <button class="btn btn-danger" id="adminCancel">🚫 Cancel</button>
        </div>
      </div>
    `;
  } else if (isAdmin && prediction.status === 'locked') {
    adminPanel = `
      <div class="admin-controls card">
        <h4>⚙️ Admin Controls</h4>
        <div class="admin-buttons">
          <button class="btn btn-yes" id="adminResolveYes">Resolve YES</button>
          <button class="btn btn-no" id="adminResolveNo">Resolve NO</button>
          <button class="btn btn-danger" id="adminCancel">🚫 Cancel</button>
        </div>
      </div>
    `;
  }

  // Resolved result
  let resolvedBanner = '';
  if (isResolved) {
    const won = prediction.status === 'resolved_yes' ? 'YES' : 'NO';
    resolvedBanner = `
      <div class="resolved-banner ${prediction.status === 'resolved_yes' ? 'resolved-yes' : 'resolved-no'}">
        <span class="resolved-icon">${prediction.status === 'resolved_yes' ? '✅' : '❌'}</span>
        <span>Resolved: <strong>${won}</strong></span>
      </div>
    `;
  } else if (prediction.status === 'cancelled') {
    resolvedBanner = `
      <div class="resolved-banner resolved-cancelled">
        <span class="resolved-icon">🚫</span>
        <span>This prediction was <strong>cancelled</strong>. All bets refunded.</span>
      </div>
    `;
  } else if (prediction.status === 'locked') {
    resolvedBanner = `
      <div class="resolved-banner resolved-locked">
        <span class="resolved-icon">🔒</span>
        <span>This prediction is <strong>locked</strong>. No more bets accepted.</span>
      </div>
    `;
  }

  // Bets list
  let betsListHtml = '';
  if (bets.length > 0) {
    const sortedBets = [...bets].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    betsListHtml = `
      <div class="bets-list card">
        <h4>All Bets (${bets.length})</h4>
        <div class="bets-table">
          ${sortedBets.map(b => {
            const bettor = db.getUser(b.userId);
            const name = bettor ? escapeHtml(bettor.username) : 'Unknown';
            let payoutStr = '';
            if (b.payout !== undefined && b.payout !== null) {
              payoutStr = `<span class="${b.payout > 0 ? 'text-yes' : 'text-muted'}">→ ${formatCredits(b.payout)}</span>`;
            }
            return `
              <div class="bet-row">
                <a href="#/profile/${encodeURIComponent(name)}" class="bet-user">${generateAvatar(name)} ${name}</a>
                <span class="badge ${b.position === 'yes' ? 'badge-yes' : 'badge-no'}">${b.position.toUpperCase()}</span>
                <span class="bet-amount">💰 ${formatCredits(b.amount)}</span>
                ${payoutStr}
                <span class="text-muted">${timeAgo(b.createdAt)}</span>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  const html = `
    <div class="prediction-detail animate-fadeIn">
      ${resolvedBanner}
      <div class="prediction-header">
        <div class="prediction-badges">
          <span class="badge" style="background:${categoryColor(prediction.category)}">${escapeHtml(prediction.category)}</span>
          <span class="badge ${statusClass(prediction.status)}">${statusLabel(prediction.status)}</span>
        </div>
        <h1 class="prediction-title">${escapeHtml(prediction.title)}</h1>
        <div class="prediction-meta">
          <a href="#/profile/${encodeURIComponent(author ? author.username : '')}" class="prediction-author">
            ${generateAvatar(author ? (author.displayName || author.username) : '?')}
            <span>${escapeHtml(author ? (author.displayName || author.username) : 'Unknown')}</span>
          </a>
          <span class="text-muted">Created ${formatDate(prediction.createdAt)}</span>
          <span class="text-muted">Expires ${formatDate(prediction.expiresAt)}</span>
        </div>
      </div>

      <div class="prediction-body card">
        <p class="prediction-description">${escapeHtml(prediction.description)}</p>
      </div>

      <div class="prediction-pools">
        <div class="pool-card pool-yes">
          <div class="pool-header">✅ YES</div>
          <div class="pool-amount">${formatCredits(yesPool)}</div>
          <div class="pool-bettors">${yesBettors} bettor${yesBettors !== 1 ? 's' : ''}</div>
        </div>
        <div class="pool-divider">
          <div class="prob-bar prob-bar-large">
            <div class="prob-fill" style="width:${prob}%"></div>
            <span class="prob-label">${prob}%</span>
          </div>
          <div class="pool-total">Total Pool: 💰 ${formatCredits(totalPool)}</div>
        </div>
        <div class="pool-card pool-no">
          <div class="pool-header">❌ NO</div>
          <div class="pool-amount">${formatCredits(noPool)}</div>
          <div class="pool-bettors">${noBettors} bettor${noBettors !== 1 ? 's' : ''}</div>
        </div>
      </div>

      ${betPanel}
      ${adminPanel}
      ${betsListHtml}
    </div>
  `;

  renderPage(html);

  // Bind bet buttons
  document.getElementById('betYesBtn')?.addEventListener('click', () => placeBet(id, 'yes'));
  document.getElementById('betNoBtn')?.addEventListener('click', () => placeBet(id, 'no'));

  // Bind admin buttons
  document.getElementById('adminResolveYes')?.addEventListener('click', () => adminAction(id, 'resolve_yes'));
  document.getElementById('adminResolveNo')?.addEventListener('click', () => adminAction(id, 'resolve_no'));
  document.getElementById('adminLock')?.addEventListener('click', () => adminAction(id, 'lock'));
  document.getElementById('adminCancel')?.addEventListener('click', () => adminAction(id, 'cancel'));
}

function placeBet(predictionId, position) {
  const user = Auth.getCurrentUser();
  if (!user) { Router.navigate('/login'); return; }

  const amountInput = document.getElementById('betAmount');
  const amount = parseInt(amountInput?.value, 10);

  if (!amount || amount < 1) {
    showAlert('Please enter a valid bet amount', 'error');
    return;
  }
  if (amount > user.credits) {
    showAlert('Insufficient credits. You have ' + formatCredits(user.credits) + '.', 'error');
    return;
  }

  try {
    const result = db.placeBet({
      predictionId,
      userId: user.id,
      position,
      amount
    });

    if (result.success) {
      showAlert(`Bet placed! ${formatCredits(amount)} on ${position.toUpperCase()}`, 'success');
      // Refresh the user in session
      Auth.refreshSession();
      renderPrediction({ id: predictionId });
    } else {
      showAlert(result.error || 'Failed to place bet', 'error');
    }
  } catch (err) {
    showAlert('Error: ' + err.message, 'error');
  }
}

function adminAction(predictionId, action) {
  const user = Auth.getCurrentUser();
  if (!user || user.role !== 'admin') return;

  const confirmMsg = {
    resolve_yes: 'Resolve this prediction as YES? This will pay out all YES bettors.',
    resolve_no: 'Resolve this prediction as NO? This will pay out all NO bettors.',
    lock: 'Lock this prediction? No more bets will be accepted.',
    cancel: 'Cancel this prediction? All bets will be refunded.'
  };

  if (!confirm(confirmMsg[action] || 'Are you sure?')) return;

  try {
    let result;
    if (action === 'resolve_yes') {
      result = db.resolvePrediction(predictionId, 'yes', user.id);
    } else if (action === 'resolve_no') {
      result = db.resolvePrediction(predictionId, 'no', user.id);
    } else if (action === 'lock') {
      result = db.lockPrediction(predictionId, user.id);
    } else if (action === 'cancel') {
      result = db.cancelPrediction(predictionId, user.id);
    }

    if (result && result.success) {
      showAlert('Action completed successfully', 'success');
      renderPrediction({ id: predictionId });
    } else {
      showAlert((result && result.error) || 'Action failed', 'error');
    }
  } catch (err) {
    showAlert('Error: ' + err.message, 'error');
  }
}

// --------------- Page: Profile ---------------

let profileTab = 'predictions';

async function renderProfile(params) {
  const username = params.username;
  const profileUser = db.getUserByUsername(username);
  if (!profileUser) { renderNotFound(); return; }

  const currentUser = Auth.getCurrentUser();
  const isOwn = currentUser && currentUser.id === profileUser.id;

  const predictions = db.getPredictionsByUser(profileUser.id);
  const userBets = db.getBetsByUser(profileUser.id);

  // Calculate accuracy
  const resolvedPredictions = predictions.filter(p => p.status === 'resolved_yes' || p.status === 'resolved_no');
  let accuracy = 0;
  if (resolvedPredictions.length > 0) {
    const correct = resolvedPredictions.filter(p => {
      const wasYes = p.probability >= 50;
      return (wasYes && p.status === 'resolved_yes') || (!wasYes && p.status === 'resolved_no');
    }).length;
    accuracy = Math.round((correct / resolvedPredictions.length) * 100);
  }

  const activeBets = userBets.filter(b => {
    const pred = db.getPrediction(b.predictionId);
    return pred && pred.status === 'active';
  });

  // Tabs
  let tabs = `
    <button class="tab-btn ${profileTab === 'predictions' ? 'active' : ''}" data-tab="predictions">Predictions (${predictions.length})</button>
    <button class="tab-btn ${profileTab === 'bets' ? 'active' : ''}" data-tab="bets">Bets (${userBets.length})</button>
  `;
  if (isOwn) {
    tabs += `<button class="tab-btn ${profileTab === 'edit' ? 'active' : ''}" data-tab="edit">Edit Profile</button>`;
  }

  // Tab content
  let tabContent = '';
  if (profileTab === 'predictions') {
    if (predictions.length === 0) {
      tabContent = '<div class="empty-state"><p>No predictions yet.</p></div>';
    } else {
      tabContent = '<div class="prediction-grid">';
      for (const p of predictions.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))) {
        tabContent += renderPredictionCard(p);
      }
      tabContent += '</div>';
    }
  } else if (profileTab === 'bets') {
    if (userBets.length === 0) {
      tabContent = '<div class="empty-state"><p>No bets yet.</p></div>';
    } else {
      tabContent = '<div class="bets-list">';
      for (const b of userBets.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))) {
        const pred = db.getPrediction(b.predictionId);
        const predTitle = pred ? escapeHtml(pred.title) : 'Deleted prediction';
        let payoutStr = '';
        if (b.payout !== undefined && b.payout !== null) {
          payoutStr = `<span class="${b.payout > 0 ? 'text-yes' : 'text-muted'}">Payout: ${formatCredits(b.payout)}</span>`;
        }
        tabContent += `
          <div class="bet-row card">
            <a href="#/prediction/${b.predictionId}" class="bet-prediction-link">${predTitle}</a>
            <div class="bet-details">
              <span class="badge ${b.position === 'yes' ? 'badge-yes' : 'badge-no'}">${b.position.toUpperCase()}</span>
              <span>💰 ${formatCredits(b.amount)}</span>
              ${payoutStr}
              <span class="text-muted">${timeAgo(b.createdAt)}</span>
            </div>
          </div>
        `;
      }
      tabContent += '</div>';
    }
  } else if (profileTab === 'edit' && isOwn) {
    tabContent = `
      <form id="editProfileForm" class="card edit-profile-form">
        <div class="form-group">
          <label for="editDisplayName">Display Name</label>
          <input type="text" id="editDisplayName" class="input" maxlength="50" value="${escapeHtml(profileUser.displayName || '')}">
        </div>
        <div class="form-group">
          <label for="editBio">Bio</label>
          <textarea id="editBio" class="input textarea" maxlength="300" rows="3">${escapeHtml(profileUser.bio || '')}</textarea>
        </div>
        <div class="form-group">
          <label for="editEmail">Email</label>
          <input type="email" id="editEmail" class="input" value="${escapeHtml(profileUser.email || '')}">
        </div>
        <button type="submit" class="btn btn-primary">Save Changes</button>
      </form>
    `;
  }

  const html = `
    <div class="profile-page animate-fadeIn">
      <div class="profile-header card">
        <div class="profile-avatar-large">${generateAvatar(profileUser.displayName || profileUser.username)}</div>
        <div class="profile-info">
          <h2>${escapeHtml(profileUser.displayName || profileUser.username)}</h2>
          <p class="text-muted">@${escapeHtml(profileUser.username)}</p>
          ${profileUser.bio ? `<p class="profile-bio">${escapeHtml(profileUser.bio)}</p>` : ''}
          <p class="text-muted profile-joined">Member since ${formatDate(profileUser.createdAt)}</p>
        </div>
      </div>

      <div class="stats-row">
        <div class="stat-card">
          <div class="stat-value">💰 ${formatCredits(profileUser.credits)}</div>
          <div class="stat-label">Credits</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${predictions.length}</div>
          <div class="stat-label">Predictions</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${accuracy}%</div>
          <div class="stat-label">Accuracy</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${activeBets.length}</div>
          <div class="stat-label">Active Bets</div>
        </div>
      </div>

      <div class="tabs">${tabs}</div>
      <div class="tab-content">${tabContent}</div>
    </div>
  `;

  renderPage(html);

  // Bind tabs
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      profileTab = btn.dataset.tab;
      renderProfile(params);
    });
  });

  // Bind edit form
  document.getElementById('editProfileForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const displayName = document.getElementById('editDisplayName').value.trim();
    const bio = document.getElementById('editBio').value.trim();
    const email = document.getElementById('editEmail').value.trim();

    try {
      const result = db.updateUser(profileUser.id, { displayName, bio, email });
      if (result.success) {
        Auth.refreshSession();
        showAlert('Profile updated!', 'success');
        profileTab = 'predictions';
        renderProfile(params);
      } else {
        showAlert(result.error || 'Update failed', 'error');
      }
    } catch (err) {
      showAlert('Error: ' + err.message, 'error');
    }
  });
}

// --------------- Page: Leaderboard ---------------

let leaderboardTab = 'credits';

async function renderLeaderboard() {
  const users = db.getLeaderboard();
  const currentUser = Auth.getCurrentUser();

  // Sort by credits
  const byCredits = [...users].sort((a, b) => b.credits - a.credits).slice(0, 50);

  // Sort by accuracy
  const byAccuracy = [...users].map(u => {
    const predictions = db.getPredictionsByUser(u.id);
    const resolved = predictions.filter(p => p.status === 'resolved_yes' || p.status === 'resolved_no');
    let accuracy = 0;
    if (resolved.length > 0) {
      const correct = resolved.filter(p => {
        const wasYes = p.probability >= 50;
        return (wasYes && p.status === 'resolved_yes') || (!wasYes && p.status === 'resolved_no');
      }).length;
      accuracy = Math.round((correct / resolved.length) * 100);
    }
    return { ...u, accuracy, totalPredictions: predictions.length };
  }).filter(u => u.totalPredictions >= 1).sort((a, b) => b.accuracy - a.accuracy || b.totalPredictions - a.totalPredictions).slice(0, 50);

  const rankEmoji = (i) => {
    if (i === 0) return '🥇';
    if (i === 1) return '🥈';
    if (i === 2) return '🥉';
    return `#${i + 1}`;
  };

  const rankClass = (i) => {
    if (i === 0) return 'rank-gold';
    if (i === 1) return 'rank-silver';
    if (i === 2) return 'rank-bronze';
    return '';
  };

  let tabContent = '';
  if (leaderboardTab === 'credits') {
    tabContent = '<div class="leaderboard-list">';
    byCredits.forEach((u, i) => {
      const isCurrentUser = currentUser && currentUser.id === u.id;
      tabContent += `
        <div class="leaderboard-row ${rankClass(i)} ${isCurrentUser ? 'leaderboard-current' : ''}">
          <span class="leaderboard-rank">${rankEmoji(i)}</span>
          <a href="#/profile/${encodeURIComponent(u.username)}" class="leaderboard-user">
            ${generateAvatar(u.displayName || u.username)}
            <span>${escapeHtml(u.displayName || u.username)}</span>
            <span class="text-muted">@${escapeHtml(u.username)}</span>
          </a>
          <span class="leaderboard-value">💰 ${formatCredits(u.credits)}</span>
        </div>
      `;
    });
    tabContent += '</div>';
    if (byCredits.length === 0) {
      tabContent = '<div class="empty-state"><p>No users yet.</p></div>';
    }
  } else {
    tabContent = '<div class="leaderboard-list">';
    byAccuracy.forEach((u, i) => {
      const isCurrentUser = currentUser && currentUser.id === u.id;
      tabContent += `
        <div class="leaderboard-row ${rankClass(i)} ${isCurrentUser ? 'leaderboard-current' : ''}">
          <span class="leaderboard-rank">${rankEmoji(i)}</span>
          <a href="#/profile/${encodeURIComponent(u.username)}" class="leaderboard-user">
            ${generateAvatar(u.displayName || u.username)}
            <span>${escapeHtml(u.displayName || u.username)}</span>
            <span class="text-muted">@${escapeHtml(u.username)}</span>
          </a>
          <span class="leaderboard-value">🎯 ${u.accuracy}% <span class="text-muted">(${u.totalPredictions} predictions)</span></span>
        </div>
      `;
    });
    tabContent += '</div>';
    if (byAccuracy.length === 0) {
      tabContent = '<div class="empty-state"><p>No predictions resolved yet.</p></div>';
    }
  }

  const html = `
    <div class="leaderboard-page animate-fadeIn">
      <h2>🏆 Leaderboard</h2>
      <div class="tabs">
        <button class="tab-btn ${leaderboardTab === 'credits' ? 'active' : ''}" data-tab="credits">💰 Top Credits</button>
        <button class="tab-btn ${leaderboardTab === 'accuracy' ? 'active' : ''}" data-tab="accuracy">🎯 Top Accuracy</button>
      </div>
      <div class="tab-content">${tabContent}</div>
    </div>
  `;

  renderPage(html);

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      leaderboardTab = btn.dataset.tab;
      renderLeaderboard();
    });
  });
}

// --------------- Page: Admin ---------------

let adminTab = 'users';
let adminPredFilter = 'all';

async function renderAdmin() {
  if (!Auth.requireAdmin()) return;

  const user = Auth.getCurrentUser();
  const allUsers = db.getAllUsers();
  const allPredictions = db.getPredictions();
  const allBets = db.getAllBets();
  const auditLog = db.getAuditLog ? db.getAuditLog() : [];

  const totalCredits = allUsers.reduce((s, u) => s + (u.credits || 0), 0);
  const activePredictions = allPredictions.filter(p => p.status === 'active').length;

  // Stats
  const statsHtml = `
    <div class="stats-row admin-stats">
      <div class="stat-card"><div class="stat-value">${allUsers.length}</div><div class="stat-label">Users</div></div>
      <div class="stat-card"><div class="stat-value">${allPredictions.length}</div><div class="stat-label">Predictions</div></div>
      <div class="stat-card"><div class="stat-value">${activePredictions}</div><div class="stat-label">Active</div></div>
      <div class="stat-card"><div class="stat-value">${allBets.length}</div><div class="stat-label">Total Bets</div></div>
      <div class="stat-card"><div class="stat-value">💰 ${formatCredits(totalCredits)}</div><div class="stat-label">Circulation</div></div>
    </div>
  `;

  // Tabs
  const tabs = `
    <div class="tabs">
      <button class="tab-btn ${adminTab === 'users' ? 'active' : ''}" data-tab="users">Users</button>
      <button class="tab-btn ${adminTab === 'predictions' ? 'active' : ''}" data-tab="predictions">Predictions</button>
      <button class="tab-btn ${adminTab === 'audit' ? 'active' : ''}" data-tab="audit">Audit Log</button>
    </div>
  `;

  let tabContent = '';

  if (adminTab === 'users') {
    tabContent = `
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Username</th>
              <th>Email</th>
              <th>Credits</th>
              <th>Status</th>
              <th>IP</th>
              <th>Predictions</th>
              <th>Joined</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${allUsers.map(u => {
              const userPreds = db.getPredictionsByUser(u.id);
              const statusLabel = u.banned ? '🚫 Banned' : (u.shadowBanned ? '👻 Shadow' : '✅ Active');
              return `
                <tr class="admin-user-row" data-uid="${u.id}">
                  <td><a href="#/profile/${encodeURIComponent(u.username)}">${escapeHtml(u.username)}</a> ${u.role === 'admin' ? '<span class="badge badge-admin">Admin</span>' : ''}</td>
                  <td>${escapeHtml(u.email || '')}</td>
                  <td>${formatCredits(u.credits)}</td>
                  <td>${statusLabel}</td>
                  <td class="text-muted">${escapeHtml(u.ip || '-')}</td>
                  <td>${userPreds.length}</td>
                  <td>${formatDate(u.createdAt)}</td>
                  <td class="admin-actions">
                    <button class="btn btn-sm btn-secondary admin-edit-credits" data-uid="${u.id}" data-name="${escapeHtml(u.username)}">💰 Edit</button>
                    ${!u.banned
                      ? `<button class="btn btn-sm btn-danger admin-ban-user" data-uid="${u.id}">Ban</button>`
                      : `<button class="btn btn-sm btn-secondary admin-unban-user" data-uid="${u.id}">Unban</button>`
                    }
                    ${!u.shadowBanned
                      ? `<button class="btn btn-sm btn-warning admin-shadow-ban" data-uid="${u.id}">👻</button>`
                      : `<button class="btn btn-sm btn-secondary admin-unshadow-ban" data-uid="${u.id}">Un-👻</button>`
                    }
                  </td>
                </tr>
                <tr class="admin-user-detail" data-uid="${u.id}" style="display:none">
                  <td colspan="8">
                    <div class="admin-user-detail-inner">
                      <span><strong>User Agent:</strong> ${escapeHtml(u.userAgent || '-')}</span>
                      <span><strong>Last Login:</strong> ${u.lastLogin ? formatDate(u.lastLogin) : 'Never'}</span>
                      <span><strong>Login Count:</strong> ${u.loginCount || 0}</span>
                      <span><strong>Display Name:</strong> ${escapeHtml(u.displayName || '-')}</span>
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (adminTab === 'predictions') {
    let filteredPreds = allPredictions;
    if (adminPredFilter !== 'all') {
      filteredPreds = allPredictions.filter(p => p.status === adminPredFilter);
    }
    filteredPreds.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const statusOptions = ['all', 'active', 'locked', 'resolved_yes', 'resolved_no', 'cancelled'];
    const filterSelect = statusOptions.map(s =>
      `<option value="${s}" ${s === adminPredFilter ? 'selected' : ''}>${s === 'all' ? 'All Status' : statusLabel(s)}</option>`
    ).join('');

    tabContent = `
      <div class="admin-filter">
        <select id="adminPredFilter" class="input">${filterSelect}</select>
      </div>
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Author</th>
              <th>Category</th>
              <th>Status</th>
              <th>Yes Pool</th>
              <th>No Pool</th>
              <th>Bets</th>
              <th>Created</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${filteredPreds.map(p => {
              const auth = db.getUser(p.authorId);
              const bets = db.getBetsForPrediction(p.id);
              const yesPool = bets.filter(b => b.position === 'yes').reduce((s, b) => s + b.amount, 0);
              const noPool = bets.filter(b => b.position === 'no').reduce((s, b) => s + b.amount, 0);
              const isActionable = p.status === 'active' || p.status === 'locked';
              return `
                <tr>
                  <td><a href="#/prediction/${p.id}">${escapeHtml(p.title.slice(0, 60))}${p.title.length > 60 ? '…' : ''}</a></td>
                  <td>${escapeHtml(auth ? auth.username : '?')}</td>
                  <td><span class="badge" style="background:${categoryColor(p.category)}">${escapeHtml(p.category)}</span></td>
                  <td><span class="badge ${statusClass(p.status)}">${statusLabel(p.status)}</span></td>
                  <td>${formatCredits(yesPool)}</td>
                  <td>${formatCredits(noPool)}</td>
                  <td>${bets.length}</td>
                  <td>${formatDate(p.createdAt)}</td>
                  <td class="admin-actions">
                    ${isActionable ? `
                      <button class="btn btn-sm btn-yes admin-pred-resolve-yes" data-pid="${p.id}">✅</button>
                      <button class="btn btn-sm btn-no admin-pred-resolve-no" data-pid="${p.id}">❌</button>
                      ${p.status === 'active' ? `<button class="btn btn-sm btn-warning admin-pred-lock" data-pid="${p.id}">🔒</button>` : ''}
                      <button class="btn btn-sm btn-danger admin-pred-cancel" data-pid="${p.id}">🚫</button>
                    ` : ''}
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (adminTab === 'audit') {
    const sortedLog = [...auditLog].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    tabContent = `
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Admin</th>
              <th>Action</th>
              <th>Target</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            ${sortedLog.length === 0 ? '<tr><td colspan="5" class="text-muted">No audit log entries yet.</td></tr>' : ''}
            ${sortedLog.slice(0, 100).map(entry => {
              const adminUser = db.getUser(entry.adminId);
              return `
                <tr>
                  <td>${timeAgo(entry.timestamp)}</td>
                  <td>${escapeHtml(adminUser ? adminUser.username : '?')}</td>
                  <td>${escapeHtml(entry.action || '')}</td>
                  <td>${escapeHtml(entry.target || '')}</td>
                  <td class="text-muted">${escapeHtml(entry.details || '')}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  const html = `
    <div class="admin-page animate-fadeIn">
      <h2>⚙️ Admin Panel</h2>
      ${statsHtml}
      ${tabs}
      <div class="tab-content">${tabContent}</div>
    </div>
  `;

  renderPage(html);

  // Bind tabs
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      adminTab = btn.dataset.tab;
      renderAdmin();
    });
  });

  // Bind prediction filter
  document.getElementById('adminPredFilter')?.addEventListener('change', (e) => {
    adminPredFilter = e.target.value;
    renderAdmin();
  });

  // User row expand
  document.querySelectorAll('.admin-user-row').forEach(row => {
    row.addEventListener('click', (e) => {
      if (e.target.closest('button') || e.target.closest('a')) return;
      const uid = row.dataset.uid;
      const detailRow = document.querySelector(`.admin-user-detail[data-uid="${uid}"]`);
      if (detailRow) {
        detailRow.style.display = detailRow.style.display === 'none' ? 'table-row' : 'none';
      }
    });
  });

  // Edit credits buttons
  document.querySelectorAll('.admin-edit-credits').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const uid = btn.dataset.uid;
      const name = btn.dataset.name;
      showModal(`
        <h3>Edit Credits — ${name}</h3>
        <form id="editCreditsForm">
          <div class="form-group">
            <label for="creditAmount">Amount (+/-)</label>
            <input type="number" id="creditAmount" class="input" required placeholder="e.g., 500 or -200">
          </div>
          <div class="form-group">
            <label for="creditReason">Reason</label>
            <input type="text" id="creditReason" class="input" required placeholder="Reason for adjustment">
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
            <button type="submit" class="btn btn-primary">Apply</button>
          </div>
        </form>
      `);
      document.getElementById('editCreditsForm')?.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const amount = parseInt(document.getElementById('creditAmount').value, 10);
        const reason = document.getElementById('creditReason').value.trim();
        if (isNaN(amount) || !reason) {
          alert('Please fill in all fields');
          return;
        }
        try {
          const result = db.adjustCredits(uid, amount, reason, user.id);
          if (result.success) {
            closeModal();
            renderAdmin();
          } else {
            alert(result.error || 'Failed');
          }
        } catch (err) {
          alert('Error: ' + err.message);
        }
      });
    });
  });

  // Ban/unban
  document.querySelectorAll('.admin-ban-user').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!confirm('Ban this user?')) return;
      try {
        db.banUser(btn.dataset.uid, user.id);
        renderAdmin();
      } catch (err) { alert('Error: ' + err.message); }
    });
  });
  document.querySelectorAll('.admin-unban-user').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      try {
        db.unbanUser(btn.dataset.uid, user.id);
        renderAdmin();
      } catch (err) { alert('Error: ' + err.message); }
    });
  });
  document.querySelectorAll('.admin-shadow-ban').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!confirm('Shadow ban this user?')) return;
      try {
        db.shadowBanUser(btn.dataset.uid, user.id);
        renderAdmin();
      } catch (err) { alert('Error: ' + err.message); }
    });
  });
  document.querySelectorAll('.admin-unshadow-ban').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      try {
        db.unshadowBanUser(btn.dataset.uid, user.id);
        renderAdmin();
      } catch (err) { alert('Error: ' + err.message); }
    });
  });

  // Admin prediction actions
  document.querySelectorAll('.admin-pred-resolve-yes').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!confirm('Resolve as YES?')) return;
      try { db.resolvePrediction(btn.dataset.pid, 'yes', user.id); renderAdmin(); } catch (err) { alert(err.message); }
    });
  });
  document.querySelectorAll('.admin-pred-resolve-no').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!confirm('Resolve as NO?')) return;
      try { db.resolvePrediction(btn.dataset.pid, 'no', user.id); renderAdmin(); } catch (err) { alert(err.message); }
    });
  });
  document.querySelectorAll('.admin-pred-lock').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      try { db.lockPrediction(btn.dataset.pid, user.id); renderAdmin(); } catch (err) { alert(err.message); }
    });
  });
  document.querySelectorAll('.admin-pred-cancel').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!confirm('Cancel this prediction? All bets refunded.')) return;
      try { db.cancelPrediction(btn.dataset.pid, user.id); renderAdmin(); } catch (err) { alert(err.message); }
    });
  });
}

// --------------- Page: Notifications ---------------

async function renderNotifications() {
  if (!Auth.requireAuth()) return;
  const user = Auth.getCurrentUser();
  const notifications = db.getNotifications(user.id);
  notifications.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const typeIcons = {
    bet: '🎲',
    resolution: '✅',
    payout: '💰',
    admin: '⚙️',
    welcome: '👋',
    system: '📢'
  };

  let listHtml = '';
  if (notifications.length === 0) {
    listHtml = '<div class="empty-state"><p>No notifications yet.</p></div>';
  } else {
    listHtml = notifications.map(n => `
      <div class="notification-item ${n.read ? '' : 'notification-unread'}" data-nid="${n.id}">
        <span class="notification-icon">${typeIcons[n.type] || '🔔'}</span>
        <div class="notification-body">
          <p class="notification-title">${escapeHtml(n.title || '')}</p>
          <p class="notification-message">${escapeHtml(n.message || '')}</p>
          <span class="text-muted">${timeAgo(n.createdAt)}</span>
        </div>
        ${!n.read ? '<button class="btn btn-sm btn-secondary mark-read-btn" data-nid="' + n.id + '">Mark Read</button>' : ''}
      </div>
    `).join('');
  }

  const html = `
    <div class="notifications-page animate-fadeIn">
      <div class="notifications-header">
        <h2>🔔 Notifications</h2>
        ${notifications.some(n => !n.read) ? '<button class="btn btn-secondary" id="markAllReadBtn">Mark All Read</button>' : ''}
      </div>
      <div class="notifications-list">${listHtml}</div>
    </div>
  `;

  renderPage(html);

  // Mark all read
  document.getElementById('markAllReadBtn')?.addEventListener('click', () => {
    try {
      db.markAllNotificationsRead(user.id);
      renderNotifications();
    } catch (err) {
      showAlert('Error: ' + err.message, 'error');
    }
  });

  // Individual mark read
  document.querySelectorAll('.mark-read-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      try {
        db.markNotificationRead(btn.dataset.nid);
        renderNotifications();
      } catch (err) {
        showAlert('Error: ' + err.message, 'error');
      }
    });
  });
}

// --------------- Page: Search ---------------

let searchSort = 'newest';
let searchCategory = 'All';

async function renderSearch() {
  const params = getHashParams();
  const query = params.q || '';
  const categories = ['All', 'Politics', 'Technology', 'Sports', 'Entertainment', 'Science', 'Finance', 'World'];

  let results = db.getPredictions();

  // Filter by query
  if (query) {
    const q = query.toLowerCase();
    results = results.filter(p =>
      p.title.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q)
    );
  }

  // Filter by category
  if (searchCategory !== 'All') {
    results = results.filter(p => p.category === searchCategory);
  }

  // Sort
  if (searchSort === 'newest') {
    results.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  } else if (searchSort === 'oldest') {
    results.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  } else if (searchSort === 'most_bets') {
    results.sort((a, b) => db.getBetsForPrediction(b.id).length - db.getBetsForPrediction(a.id).length);
  } else if (searchSort === 'highest_pool') {
    results.sort((a, b) => {
      const poolA = db.getBetsForPrediction(a.id).reduce((s, bet) => s + bet.amount, 0);
      const poolB = db.getBetsForPrediction(b.id).reduce((s, bet) => s + bet.amount, 0);
      return poolB - poolA;
    });
  }

  const chips = categories.map(c =>
    `<button class="filter-chip ${c === searchCategory ? 'active' : ''}" data-cat="${c}">${c}</button>`
  ).join('');

  let cardsHtml = '';
  if (results.length === 0) {
    cardsHtml = `<div class="empty-state"><p>No results found${query ? ' for "' + escapeHtml(query) + '"' : ''}.</p></div>`;
  } else {
    cardsHtml = '<div class="prediction-grid">';
    for (const p of results) {
      cardsHtml += renderPredictionCard(p);
    }
    cardsHtml += '</div>';
  }

  const sortOptions = [
    { value: 'newest', label: 'Newest' },
    { value: 'oldest', label: 'Oldest' },
    { value: 'most_bets', label: 'Most Bets' },
    { value: 'highest_pool', label: 'Highest Pool' }
  ];
  const sortSelect = sortOptions.map(o =>
    `<option value="${o.value}" ${o.value === searchSort ? 'selected' : ''}>${o.label}</option>`
  ).join('');

  const html = `
    <div class="search-page animate-fadeIn">
      <form class="search-bar-large" id="searchPageForm">
        <input type="text" class="input" id="searchInput" placeholder="Search predictions..." value="${escapeHtml(query)}">
        <button type="submit" class="btn btn-primary">Search</button>
      </form>
      <div class="search-controls">
        <div class="filter-bar">${chips}</div>
        <select id="searchSortSelect" class="input input-sm">${sortSelect}</select>
      </div>
      <p class="text-muted">${results.length} result${results.length !== 1 ? 's' : ''}${query ? ' for "' + escapeHtml(query) + '"' : ''}</p>
      ${cardsHtml}
    </div>
  `;

  renderPage(html);

  // Bind search form
  document.getElementById('searchPageForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = document.getElementById('searchInput').value.trim();
    Router.navigate('/search?q=' + encodeURIComponent(q));
  });

  // Bind filter chips
  document.querySelectorAll('.filter-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      searchCategory = chip.dataset.cat;
      renderSearch();
    });
  });

  // Bind sort
  document.getElementById('searchSortSelect')?.addEventListener('change', (e) => {
    searchSort = e.target.value;
    renderSearch();
  });
}

// --------------- Page: Not Found & Error ---------------

function renderNotFound() {
  const html = `
    <div class="not-found-page animate-fadeIn">
      <div class="not-found-icon">🔮</div>
      <h1>404</h1>
      <h2>Page Not Found</h2>
      <p class="text-muted">The crystal ball couldn't find what you're looking for.</p>
      <a href="#/" class="btn btn-primary">Go Home</a>
    </div>
  `;
  renderPage(html);
}

function renderError(message) {
  const html = `
    <div class="not-found-page animate-fadeIn">
      <div class="not-found-icon">⚠️</div>
      <h1>Error</h1>
      <p>${escapeHtml(message)}</p>
      <a href="#/" class="btn btn-primary">Go Home</a>
    </div>
  `;
  renderPage(html);
}
