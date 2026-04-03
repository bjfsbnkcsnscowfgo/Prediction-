/**
 * PredictionsDB — localStorage-backed database for the Predictions App.
 * Simulates a full backend with users, predictions, bets, notifications, and audit logging.
 */

class PredictionsDB {
  constructor() {
    this.STORAGE_KEY = 'predictions_app_data';
    this._data = this._load();
    this._initialized = false;
  }

  // ─── Initialization ──────────────────────────────────────────────

  _load() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {
      console.warn('PredictionsDB: corrupt localStorage data, reinitializing.', e);
    }
    return {
      users: [],
      predictions: [],
      bets: [],
      notifications: [],
      auditLog: [],
      meta: { initialized: false }
    };
  }

  _save() {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this._data));
    } catch (e) {
      console.error('PredictionsDB: failed to persist data.', e);
    }
  }

  async init() {
    if (this._data.meta.initialized) {
      this._initialized = true;
      return;
    }

    // Seed admin user
    const passwordHash = await this._hashPassword('johnmccena');
    const now = new Date().toISOString();
    this._data.users.push({
      id: this._generateId(),
      username: 'Dev1',
      email: 'admin@predictions.dev',
      passwordHash,
      displayName: 'Dev1',
      bio: 'Platform administrator',
      avatarUrl: '',
      credits: 10000,
      role: 'admin',
      status: 'active',
      ip: '127.0.0.1',
      country: 'Unknown',
      userAgent: 'seed',
      createdAt: now,
      lastLogin: now,
      totalPredictions: 0,
      correctPredictions: 0,
      loginCount: 0
    });

    this._data.meta.initialized = true;
    this._initialized = true;
    this._save();
  }

  // ─── Helpers ─────────────────────────────────────────────────────

  _generateId() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  async _hashPassword(password) {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  _stripPassword(user) {
    if (!user) return null;
    const copy = { ...user };
    delete copy.passwordHash;
    return copy;
  }

  _validate(value, name, type = 'string') {
    if (type === 'string' && (typeof value !== 'string' || !value.trim())) {
      throw new Error(`${name} is required and must be a non-empty string.`);
    }
    if (type === 'number' && (typeof value !== 'number' || isNaN(value) || value <= 0)) {
      throw new Error(`${name} must be a positive number.`);
    }
  }

  // ─── Users ───────────────────────────────────────────────────────

  async createUser(username, email, password, ip = '0.0.0.0', userAgent = '') {
    this._validate(username, 'Username');
    this._validate(email, 'Email');
    this._validate(password, 'Password');

    const normalUsername = username.trim().toLowerCase();
    const normalEmail = email.trim().toLowerCase();

    if (this._data.users.some(u => u.username.toLowerCase() === normalUsername)) {
      throw new Error('Username already taken.');
    }
    if (this._data.users.some(u => u.email.toLowerCase() === normalEmail)) {
      throw new Error('Email already registered.');
    }

    // IP limit: max 2 accounts per IP
    if (ip && ip !== '0.0.0.0') {
      const ipCount = this._data.users.filter(u => u.ip === ip).length;
      if (ipCount >= 2) {
        throw new Error('Maximum accounts per IP address reached.');
      }
    }

    if (password.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }

    const passwordHash = await this._hashPassword(password);
    const now = new Date().toISOString();

    const user = {
      id: this._generateId(),
      username: username.trim(),
      email: email.trim().toLowerCase(),
      passwordHash,
      displayName: username.trim(),
      bio: '',
      avatarUrl: '',
      credits: 50,
      role: 'user',
      status: 'active',
      ip: ip || '0.0.0.0',
      country: '',
      userAgent: userAgent || '',
      createdAt: now,
      lastLogin: now,
      totalPredictions: 0,
      correctPredictions: 0,
      loginCount: 0
    };

    this._data.users.push(user);
    this._save();
    return this._stripPassword(user);
  }

  async authenticateUser(username, password) {
    this._validate(username, 'Username');
    this._validate(password, 'Password');

    const user = this._data.users.find(
      u => u.username.toLowerCase() === username.trim().toLowerCase()
    );
    if (!user) return null;

    const hash = await this._hashPassword(password);
    if (hash !== user.passwordHash) return null;

    if (user.status === 'banned') {
      return { error: 'banned' };
    }

    user.lastLogin = new Date().toISOString();
    user.loginCount += 1;
    this._save();

    const result = this._stripPassword(user);
    if (user.status === 'shadowbanned') {
      result._shadowbanned = true;
    }
    return result;
  }

  getUserById(id) {
    const user = this._data.users.find(u => u.id === id);
    return this._stripPassword(user);
  }

  getUserByUsername(username) {
    if (!username) return null;
    const user = this._data.users.find(
      u => u.username.toLowerCase() === username.trim().toLowerCase()
    );
    return this._stripPassword(user);
  }

  updateUser(id, updates) {
    const user = this._data.users.find(u => u.id === id);
    if (!user) throw new Error('User not found.');

    const allowed = ['displayName', 'bio', 'avatarUrl', 'email'];
    for (const key of Object.keys(updates)) {
      if (allowed.includes(key)) {
        user[key] = updates[key];
      }
    }
    this._save();
    return this._stripPassword(user);
  }

  getAllUsers() {
    return this._data.users.map(u => this._stripPassword(u));
  }

  getLeaderboardByCredits(limit = 20) {
    return this._data.users
      .filter(u => u.status === 'active')
      .sort((a, b) => b.credits - a.credits)
      .slice(0, limit)
      .map(u => ({
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        avatarUrl: u.avatarUrl,
        credits: u.credits,
        totalPredictions: u.totalPredictions,
        correctPredictions: u.correctPredictions
      }));
  }

  getLeaderboardByAccuracy(limit = 20) {
    return this._data.users
      .filter(u => u.status === 'active' && u.totalPredictions >= 5)
      .map(u => ({
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        avatarUrl: u.avatarUrl,
        credits: u.credits,
        totalPredictions: u.totalPredictions,
        correctPredictions: u.correctPredictions,
        accuracy: u.totalPredictions > 0
          ? (u.correctPredictions / u.totalPredictions) * 100
          : 0
      }))
      .sort((a, b) => b.accuracy - a.accuracy || b.correctPredictions - a.correctPredictions)
      .slice(0, limit);
  }

  // ─── Predictions ─────────────────────────────────────────────────

  createPrediction(userId, data) {
    const user = this._data.users.find(u => u.id === userId);
    if (!user) throw new Error('User not found.');
    if (user.status === 'banned') throw new Error('Account is banned.');

    this._validate(data.title, 'Title');
    this._validate(data.description, 'Description');

    const validCategories = [
      'politics', 'technology', 'sports', 'entertainment',
      'science', 'finance', 'world', 'other'
    ];
    if (!validCategories.includes(data.category)) {
      throw new Error('Invalid category.');
    }

    const probability = Number(data.probability);
    if (!Number.isInteger(probability) || probability < 1 || probability > 99) {
      throw new Error('Probability must be an integer between 1 and 99.');
    }

    const stake = Number(data.stake);
    if (!Number.isFinite(stake) || stake <= 0) {
      throw new Error('Stake must be a positive number.');
    }
    if (user.credits < stake) {
      throw new Error('Insufficient credits.');
    }

    if (!data.expiresAt) {
      throw new Error('Expiry date is required.');
    }
    const expiresAt = new Date(data.expiresAt);
    if (isNaN(expiresAt.getTime()) || expiresAt <= new Date()) {
      throw new Error('Expiry date must be in the future.');
    }

    user.credits -= stake;
    user.totalPredictions += 1;

    const prediction = {
      id: this._generateId(),
      userId,
      title: data.title.trim(),
      description: data.description.trim(),
      category: data.category,
      probability,
      stake,
      status: 'active',
      resolution: null,
      resolvedBy: null,
      resolvedAt: null,
      createdAt: new Date().toISOString(),
      expiresAt: expiresAt.toISOString(),
      totalYesBets: 0,
      totalNoBets: 0,
      betCount: 0
    };

    this._data.predictions.push(prediction);
    this._save();
    return prediction;
  }

  getPredictionById(id) {
    const prediction = this._data.predictions.find(p => p.id === id);
    if (!prediction) return null;
    const author = this._data.users.find(u => u.id === prediction.userId);
    return {
      ...prediction,
      author: author
        ? { id: author.id, username: author.username, displayName: author.displayName, avatarUrl: author.avatarUrl }
        : null
    };
  }

  getPredictions(filters = {}) {
    let results = [...this._data.predictions];

    // Filter by category
    if (filters.category && filters.category !== 'all') {
      results = results.filter(p => p.category === filters.category);
    }

    // Filter by status
    if (filters.status && filters.status !== 'all') {
      results = results.filter(p => p.status === filters.status);
    }

    // Text search on title
    if (filters.search) {
      const q = filters.search.toLowerCase().trim();
      results = results.filter(p =>
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    }

    // Sort
    const sortBy = filters.sortBy || 'newest';
    switch (sortBy) {
      case 'oldest':
        results.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        break;
      case 'most_bets':
        results.sort((a, b) => b.betCount - a.betCount);
        break;
      case 'highest_stake':
        results.sort((a, b) => b.stake - a.stake);
        break;
      case 'expiring_soon':
        results.sort((a, b) => new Date(a.expiresAt) - new Date(b.expiresAt));
        break;
      case 'newest':
      default:
        results.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        break;
    }

    // Attach author info
    results = results.map(p => {
      const author = this._data.users.find(u => u.id === p.userId);
      return {
        ...p,
        author: author
          ? { id: author.id, username: author.username, displayName: author.displayName, avatarUrl: author.avatarUrl }
          : null
      };
    });

    // Pagination
    const page = Math.max(1, parseInt(filters.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(filters.limit) || 20));
    const total = results.length;
    const totalPages = Math.ceil(total / limit);
    const start = (page - 1) * limit;
    const paged = results.slice(start, start + limit);

    return {
      predictions: paged,
      page,
      limit,
      total,
      totalPages
    };
  }

  getActivePredictions(page = 1, limit = 20) {
    return this.getPredictions({ status: 'active', page, limit });
  }

  getUserPredictions(userId) {
    return this._data.predictions
      .filter(p => p.userId === userId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(p => {
        const author = this._data.users.find(u => u.id === p.userId);
        return {
          ...p,
          author: author
            ? { id: author.id, username: author.username, displayName: author.displayName, avatarUrl: author.avatarUrl }
            : null
        };
      });
  }

  resolvePrediction(predictionId, resolution, adminId) {
    const prediction = this._data.predictions.find(p => p.id === predictionId);
    if (!prediction) throw new Error('Prediction not found.');
    if (prediction.status !== 'active' && prediction.status !== 'locked') {
      throw new Error('Prediction is not resolvable.');
    }
    if (resolution !== 'yes' && resolution !== 'no') {
      throw new Error('Resolution must be "yes" or "no".');
    }

    const admin = this._data.users.find(u => u.id === adminId);
    if (!admin || admin.role !== 'admin') {
      throw new Error('Only admins can resolve predictions.');
    }

    prediction.status = resolution === 'yes' ? 'resolved_yes' : 'resolved_no';
    prediction.resolution = resolution;
    prediction.resolvedBy = adminId;
    prediction.resolvedAt = new Date().toISOString();

    // Get all bets on this prediction
    const bets = this._data.bets.filter(b => b.predictionId === predictionId && b.status === 'active');

    const winners = bets.filter(b => b.position === resolution);
    const losers = bets.filter(b => b.position !== resolution);

    // Calculate pool
    const winnerPool = winners.reduce((sum, b) => sum + b.amount, 0);
    const loserPool = losers.reduce((sum, b) => sum + b.amount, 0);
    const totalPool = winnerPool + loserPool;

    // Mark losers
    for (const bet of losers) {
      bet.status = 'lost';
      bet.payout = 0;

      this.createNotification(
        bet.userId,
        'bet_result',
        'Bet Lost',
        `Your ${bet.position.toUpperCase()} bet of ${bet.amount} credits on "${prediction.title}" lost.`
      );
    }

    // Distribute winnings
    if (winners.length > 0 && totalPool > 0) {
      for (const bet of winners) {
        // Each winner gets their stake back + proportional share of loser pool
        const share = winnerPool > 0 ? (bet.amount / winnerPool) : (1 / winners.length);
        const payout = Math.round(bet.amount + loserPool * share);
        bet.payout = payout;
        bet.status = 'won';

        const user = this._data.users.find(u => u.id === bet.userId);
        if (user) {
          user.credits += payout;
        }

        this.createNotification(
          bet.userId,
          'bet_result',
          'Bet Won!',
          `Your ${bet.position.toUpperCase()} bet on "${prediction.title}" won! Payout: ${payout} credits.`
        );
      }
    } else if (winners.length === 0 && losers.length === 0) {
      // No bets — nothing to distribute
    } else if (winners.length === 0) {
      // All bets were on the losing side — refund them (house doesn't keep)
      for (const bet of losers) {
        bet.status = 'lost';
        bet.payout = 0;
      }
    }

    // Update prediction creator stats
    const creator = this._data.users.find(u => u.id === prediction.userId);
    if (creator) {
      // The creator's prediction was correct if they estimated >50% and it resolved yes,
      // or <50% and resolved no. We'll count it as "correct" if the resolution matches the
      // majority direction implied by probability.
      const creatorPredictedYes = prediction.probability >= 50;
      const resolvedYes = resolution === 'yes';
      if (creatorPredictedYes === resolvedYes) {
        creator.correctPredictions += 1;
      }

      this.createNotification(
        creator.id,
        'prediction_resolved',
        'Prediction Resolved',
        `Your prediction "${prediction.title}" has been resolved as ${resolution.toUpperCase()}.`
      );
    }

    this.logAuditAction(
      adminId,
      'resolve_prediction',
      'prediction',
      predictionId,
      `Resolved as "${resolution}". ${winners.length} winners, ${losers.length} losers. Total pool: ${totalPool}.`
    );

    this._save();
    return prediction;
  }

  lockPrediction(predictionId, adminId) {
    const prediction = this._data.predictions.find(p => p.id === predictionId);
    if (!prediction) throw new Error('Prediction not found.');
    if (prediction.status !== 'active') throw new Error('Only active predictions can be locked.');

    const admin = this._data.users.find(u => u.id === adminId);
    if (!admin || admin.role !== 'admin') throw new Error('Only admins can lock predictions.');

    prediction.status = 'locked';
    this.logAuditAction(adminId, 'lock_prediction', 'prediction', predictionId, 'Prediction locked.');
    this._save();
    return prediction;
  }

  cancelPrediction(predictionId, adminId) {
    const prediction = this._data.predictions.find(p => p.id === predictionId);
    if (!prediction) throw new Error('Prediction not found.');
    if (prediction.status === 'resolved_yes' || prediction.status === 'resolved_no') {
      throw new Error('Cannot cancel a resolved prediction.');
    }

    const admin = this._data.users.find(u => u.id === adminId);
    if (!admin || admin.role !== 'admin') throw new Error('Only admins can cancel predictions.');

    // Refund all active bets
    const bets = this._data.bets.filter(b => b.predictionId === predictionId && b.status === 'active');
    for (const bet of bets) {
      const user = this._data.users.find(u => u.id === bet.userId);
      if (user) {
        user.credits += bet.amount;
      }
      bet.status = 'cancelled';
      bet.payout = 0;

      this.createNotification(
        bet.userId,
        'bet_result',
        'Bet Cancelled',
        `Your bet on "${prediction.title}" has been cancelled and ${bet.amount} credits refunded.`
      );
    }

    // Refund creator stake
    const creator = this._data.users.find(u => u.id === prediction.userId);
    if (creator) {
      creator.credits += prediction.stake;
      creator.totalPredictions = Math.max(0, creator.totalPredictions - 1);

      this.createNotification(
        creator.id,
        'prediction_resolved',
        'Prediction Cancelled',
        `Your prediction "${prediction.title}" has been cancelled and ${prediction.stake} credits refunded.`
      );
    }

    prediction.status = 'cancelled';
    this.logAuditAction(adminId, 'cancel_prediction', 'prediction', predictionId, `Cancelled. Refunded ${bets.length} bets + creator stake.`);
    this._save();
    return prediction;
  }

  // ─── Bets ────────────────────────────────────────────────────────

  placeBet(userId, predictionId, position, amount) {
    const user = this._data.users.find(u => u.id === userId);
    if (!user) throw new Error('User not found.');
    if (user.status === 'banned') throw new Error('Account is banned.');

    const prediction = this._data.predictions.find(p => p.id === predictionId);
    if (!prediction) throw new Error('Prediction not found.');
    if (prediction.status !== 'active') throw new Error('Prediction is not accepting bets.');

    if (prediction.userId === userId) {
      throw new Error('You cannot bet on your own prediction.');
    }

    if (position !== 'yes' && position !== 'no') {
      throw new Error('Position must be "yes" or "no".');
    }

    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      throw new Error('Bet amount must be a positive number.');
    }
    if (numAmount < 1) {
      throw new Error('Minimum bet is 1 credit.');
    }

    if (user.credits < numAmount) {
      throw new Error('Insufficient credits.');
    }

    // Check duplicate bet
    const existingBet = this._data.bets.find(
      b => b.predictionId === predictionId && b.userId === userId && b.status === 'active'
    );
    if (existingBet) {
      throw new Error('You have already placed a bet on this prediction.');
    }

    user.credits -= numAmount;

    const bet = {
      id: this._generateId(),
      predictionId,
      userId,
      position,
      amount: numAmount,
      payout: 0,
      status: 'active',
      createdAt: new Date().toISOString()
    };

    this._data.bets.push(bet);

    // Update prediction totals
    if (position === 'yes') {
      prediction.totalYesBets += numAmount;
    } else {
      prediction.totalNoBets += numAmount;
    }
    prediction.betCount += 1;

    this._save();
    return bet;
  }

  getUserBets(userId) {
    return this._data.bets
      .filter(b => b.userId === userId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(bet => {
        const prediction = this._data.predictions.find(p => p.id === bet.predictionId);
        return {
          ...bet,
          prediction: prediction
            ? { id: prediction.id, title: prediction.title, status: prediction.status, resolution: prediction.resolution }
            : null
        };
      });
  }

  getBetsForPrediction(predictionId) {
    return this._data.bets
      .filter(b => b.predictionId === predictionId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(bet => {
        const user = this._data.users.find(u => u.id === bet.userId);
        return {
          ...bet,
          user: user
            ? { id: user.id, username: user.username, displayName: user.displayName, avatarUrl: user.avatarUrl }
            : null
        };
      });
  }

  // ─── Notifications ───────────────────────────────────────────────

  createNotification(userId, type, title, message) {
    const notification = {
      id: this._generateId(),
      userId,
      type,
      title,
      message,
      read: false,
      createdAt: new Date().toISOString()
    };
    this._data.notifications.push(notification);
    this._save();
    return notification;
  }

  getUserNotifications(userId, unreadOnly = false) {
    let results = this._data.notifications.filter(n => n.userId === userId);
    if (unreadOnly) {
      results = results.filter(n => !n.read);
    }
    return results.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  markNotificationRead(notificationId) {
    const notification = this._data.notifications.find(n => n.id === notificationId);
    if (!notification) throw new Error('Notification not found.');
    notification.read = true;
    this._save();
    return notification;
  }

  markAllRead(userId) {
    const unread = this._data.notifications.filter(n => n.userId === userId && !n.read);
    for (const n of unread) {
      n.read = true;
    }
    this._save();
    return unread.length;
  }

  getUnreadCount(userId) {
    return this._data.notifications.filter(n => n.userId === userId && !n.read).length;
  }

  // ─── Audit Log ───────────────────────────────────────────────────

  logAuditAction(adminId, action, targetType, targetId, details) {
    const entry = {
      id: this._generateId(),
      adminId,
      action,
      targetType,
      targetId,
      details: details || '',
      createdAt: new Date().toISOString()
    };
    this._data.auditLog.push(entry);
    this._save();
    return entry;
  }

  getAuditLog(page = 1, limit = 50) {
    const sorted = [...this._data.auditLog].sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );
    const total = sorted.length;
    const totalPages = Math.ceil(total / limit);
    const start = (page - 1) * limit;
    return {
      entries: sorted.slice(start, start + limit),
      page,
      limit,
      total,
      totalPages
    };
  }

  // ─── Admin Actions ───────────────────────────────────────────────

  adminUpdateCredits(adminId, userId, amount, reason = '') {
    const admin = this._data.users.find(u => u.id === adminId);
    if (!admin || admin.role !== 'admin') throw new Error('Only admins can adjust credits.');

    const user = this._data.users.find(u => u.id === userId);
    if (!user) throw new Error('User not found.');

    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount === 0) {
      throw new Error('Amount must be a non-zero number.');
    }

    user.credits += numAmount;
    if (user.credits < 0) user.credits = 0;

    const action = numAmount > 0 ? 'add_credits' : 'remove_credits';
    this.logAuditAction(adminId, action, 'user', userId, `${numAmount > 0 ? '+' : ''}${numAmount} credits. Reason: ${reason || 'none'}`);

    this.createNotification(
      userId,
      'credits_adjusted',
      'Credits Updated',
      `An admin ${numAmount > 0 ? 'added' : 'removed'} ${Math.abs(numAmount)} credits ${numAmount > 0 ? 'to' : 'from'} your account.${reason ? ' Reason: ' + reason : ''}`
    );

    this._save();
    return this._stripPassword(user);
  }

  adminBanUser(adminId, userId, banType = 'banned') {
    const admin = this._data.users.find(u => u.id === adminId);
    if (!admin || admin.role !== 'admin') throw new Error('Only admins can ban users.');

    const user = this._data.users.find(u => u.id === userId);
    if (!user) throw new Error('User not found.');
    if (user.role === 'admin') throw new Error('Cannot ban an admin.');

    if (banType !== 'banned' && banType !== 'shadowbanned') {
      throw new Error('Ban type must be "banned" or "shadowbanned".');
    }

    user.status = banType;
    this.logAuditAction(adminId, banType === 'banned' ? 'ban_user' : 'shadowban_user', 'user', userId, `User ${banType}.`);
    this._save();
    return this._stripPassword(user);
  }

  adminUnbanUser(adminId, userId) {
    const admin = this._data.users.find(u => u.id === adminId);
    if (!admin || admin.role !== 'admin') throw new Error('Only admins can unban users.');

    const user = this._data.users.find(u => u.id === userId);
    if (!user) throw new Error('User not found.');

    user.status = 'active';
    this.logAuditAction(adminId, 'unban_user', 'user', userId, 'User unbanned.');
    this._save();
    return this._stripPassword(user);
  }

  adminEditPrediction(adminId, predictionId, updates) {
    const admin = this._data.users.find(u => u.id === adminId);
    if (!admin || admin.role !== 'admin') throw new Error('Only admins can edit predictions.');

    const prediction = this._data.predictions.find(p => p.id === predictionId);
    if (!prediction) throw new Error('Prediction not found.');

    const allowed = ['title', 'description', 'category', 'probability', 'expiresAt'];
    const changed = [];
    for (const key of Object.keys(updates)) {
      if (allowed.includes(key) && updates[key] !== undefined) {
        prediction[key] = updates[key];
        changed.push(key);
      }
    }

    this.logAuditAction(adminId, 'edit_prediction', 'prediction', predictionId, `Edited fields: ${changed.join(', ')}`);
    this._save();
    return prediction;
  }

  // ─── Stats (bonus helper for dashboard) ──────────────────────────

  getStats() {
    const now = new Date();
    const activePredictions = this._data.predictions.filter(p => p.status === 'active').length;
    const totalPredictions = this._data.predictions.length;
    const totalUsers = this._data.users.length;
    const totalBets = this._data.bets.length;

    return { activePredictions, totalPredictions, totalUsers, totalBets };
  }
}

// ─── Export ──────────────────────────────────────────────────────────

const db = new PredictionsDB();
window.db = db;
