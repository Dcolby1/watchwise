# WatchWise

AI-powered movie, show, anime & cartoon recommendation app with user accounts. Installs on any phone as a Progressive Web App — no App Store needed.

## Features

- **User Accounts** — Sign up with email & password. Your data lives in the cloud and syncs across devices.
- **Smart Recommendations** — Add favorites, get 6 AI-powered picks from Claude
- **4-Way Rating** — Rate each pick as Enjoyed, Neutral, Didn't Enjoy, or Not Interested. Each signal shapes future recommendations differently.
- **Full Details** — Synopsis, why it was picked, trigger warnings, and where to watch
- **Watch History** — Browse, filter by rating, edit ratings, or delete entries
- **Dark & Light Mode** — Persistent theme preference
- **Installable PWA** — Add to home screen on Android or iPhone

## Deploy in 10 Minutes

You need three free accounts: **GitHub**, **Supabase**, and **Vercel**.

---

### Step 1: Anthropic API Key

1. Go to [console.anthropic.com](https://console.anthropic.com/)
2. Sign up / log in → **Settings → API Keys → Create Key**
3. Copy the key (starts with `sk-ant-...`) — save it for Step 4

---

### Step 2: Set Up Supabase (free database + auth)

1. Go to [supabase.com](https://supabase.com/) and create a free account
2. Click **"New Project"**
   - Name: `watchwise`
   - Set a database password (save it somewhere — you won't need it in the app, but Supabase requires one)
   - Region: pick the closest to you
   - Click **Create**
3. Wait ~1 minute for it to spin up
4. Go to **SQL Editor** (left sidebar) → Click **"New Query"**
5. Paste the **entire contents** of `supabase-setup.sql` from this project
6. Click **Run** — you should see "Success. No rows returned."
7. Go to **Authentication → Settings** (left sidebar under Authentication)
   - Under **Email Auth**, make sure "Enable Email Signup" is ON
   - *Optional:* Turn OFF "Confirm email" if you want instant signups without email verification (easier for testing)
8. Go to **Settings → API** (left sidebar, gear icon at bottom)
   - Copy your **Project URL** (looks like `https://abc123.supabase.co`)
   - Copy your **anon public** key (the long `eyJhbG...` string)

---

### Step 3: Push to GitHub

1. Create a new **private** repository at [github.com/new](https://github.com/new)
   - Name: `watchwise`
   - Don't initialize with README
2. In your terminal:

```bash
cd watchwise
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/watchwise.git
git push -u origin main
```

---

### Step 4: Deploy on Vercel

1. Go to [vercel.com](https://vercel.com/) → sign in with GitHub
2. Click **"Add New → Project"** → import `watchwise`
3. Expand **"Environment Variables"** and add these three:

| Key | Value |
|-----|-------|
| `ANTHROPIC_API_KEY` | `sk-ant-...` from Step 1 |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://abc123.supabase.co` from Step 2 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `eyJhbG...` from Step 2 |

4. Click **Deploy** — takes about 60 seconds

Your app is live at `https://watchwise-xxxxx.vercel.app`

---

### Step 5: Install on Your Phones

**Android** (Chrome):
1. Open your Vercel URL
2. Tap **three-dot menu → "Install app"** or **"Add to Home screen"**

**iPhone** (Safari only):
1. Open your Vercel URL in **Safari**
2. Tap **Share button → "Add to Home Screen"**

Both you and your partner create accounts on first visit. Each account has its own favorites, history, and recommendations.

---

## How It Works

1. **Sign up** → creates a secure account via Supabase Auth
2. **Add favorites** → stored in your cloud profile
3. **Get Recommendations** → your taste profile is sent to `/api/recommend`, which calls Claude server-side (API key never touches the browser)
4. **Rate each pick** one of four ways:
   - **Enjoyed** → "give me more like this"
   - **Neutral** → "the direction was fine but it didn't click"
   - **Didn't Enjoy** → "avoid similar tones and themes"
   - **Not Interested** → "the premise doesn't appeal — skip similar concepts entirely"
5. **Refresh** → Claude sees your full rating history and adapts

## Cost

| Service | Cost |
|---------|------|
| Supabase | Free (easily handles thousands of users) |
| Vercel | Free (Hobby tier) |
| Anthropic API | ~$0.01–0.03 per recommendation request |

Two people using it casually = well under $1/month. Set spending limits at [console.anthropic.com](https://console.anthropic.com/).

## Project Structure

```
watchwise/
├── app/
│   ├── api/recommend/route.js  ← Secure server-side AI endpoint
│   ├── login/page.js           ← Login & signup UI
│   ├── globals.css
│   ├── layout.js
│   └── page.js
├── components/
│   └── WatchWise.js            ← Main app (auth, recommendations, history, settings)
├── lib/
│   └── supabase.js             ← Supabase client
├── public/
│   ├── icon-192.png / icon-512.png
│   ├── manifest.json           ← PWA config
│   └── sw.js                   ← Service worker
├── supabase-setup.sql          ← Run this once in Supabase SQL Editor
├── .env.example
└── package.json
```

## Local Development

```bash
cp .env.example .env.local
# Fill in your keys in .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).
