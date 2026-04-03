# 🔮 Predictions — Virtual Prediction Market

A fully client-side prediction market platform that runs entirely on **GitHub Pages**. No server, no database, no backend — everything runs in your browser using localStorage.

## ✨ Features

- **Virtual Credit Economy** — Every user starts with 50 credits
- **Create Predictions** — Post predictions with titles, explanations, probability estimates, and credit stakes
- **Bet System** — Other users bet Yes/No on predictions using their credits
- **Automatic Payouts** — Credits distributed proportionally when predictions are resolved
- **User Accounts** — Sign up, log in, manage profiles (stored in browser)
- **Leaderboard** — Ranked by credits and prediction accuracy
- **Admin Dashboard** — Full moderation tools for the Dev1 admin account
- **Search & Categories** — Filter predictions by category, search by title
- **Notifications** — Get notified when your bets resolve
- **Dark Theme UI** — Modern, responsive design for desktop and mobile
- **Anti-Abuse** — IP-based multi-account limits, rate limiting

## 🚀 Deploy to GitHub Pages

### Step 1: Create a GitHub Repository
1. Go to [github.com/new](https://github.com/new)
2. Name your repository (e.g., `predictions`)
3. Set it to **Public**
4. Click **Create repository**

### Step 2: Push the Code
```bash
cd predictions-ghpages
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/predictions.git
git push -u origin main
```

### Step 3: Enable GitHub Pages
1. Go to your repo → **Settings** → **Pages**
2. Under "Source", select **Deploy from a branch**
3. Branch: **main**, Folder: **/ (root)**
4. Click **Save**
5. Wait 1-2 minutes, your site will be live at: `https://YOUR_USERNAME.github.io/predictions/`

## 🔐 Admin Access

- **Username:** `Dev1`
- **Password:** `johnmccena`
- The admin account is auto-created on first visit
- Admin can: resolve predictions, edit credits, ban users, view audit logs

## 📁 Project Structure

```
predictions-ghpages/
├── index.html          ← Entry point (single page app)
├── css/
│   └── style.css       ← Complete dark theme (3000+ lines)
├── js/
│   ├── db.js           ← localStorage database layer
│   ├── auth.js         ← Session management
│   └── app.js          ← Router + all page renderers
└── README.md
```

## ⚠️ Important Notes

- **Data is browser-local** — Each browser/device has its own separate data. Clearing browser data resets everything.
- **Virtual credits only** — No real money, no gambling, no payments.
- **Client-side security** — Passwords are SHA-256 hashed but this is a demo/game, not a production auth system. Do not use real passwords.
- **Best for:** demos, learning, fun with friends on the same device, or as a portfolio project.

## 🎮 How to Play

1. **Sign up** with a username and password
2. **Create a prediction** — stake some credits on your forecast
3. **Browse & bet** — Find predictions you agree/disagree with and bet Yes or No
4. **Wait for resolution** — Admin resolves predictions when outcomes are known
5. **Collect winnings** — Winners split the losing pool proportionally
6. **Climb the leaderboard** — Build your reputation as the best predictor!

## 🛠 Tech Stack

- Pure HTML5, CSS3, JavaScript (ES6+)
- No frameworks, no build step, no dependencies
- localStorage for persistence
- Web Crypto API for password hashing
- Hash-based SPA routing
