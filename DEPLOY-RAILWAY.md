# 🚀 Railway Deployment Guide — MCA Polo Store

## Step 1: Push to GitHub

```bash
# Initialize git in the project folder
cd mca-admin
git init
git add -A
git commit -m "Initial commit — MCA Polo with PostgreSQL"

# Create a new repo on GitHub at https://github.com/new
# Then push:
git remote add origin https://github.com/YOUR_USERNAME/mca-polo.git
git branch -M main
git push -u origin main
```

## Step 2: Deploy on Railway

1. Go to https://railway.app and sign in (GitHub login)
2. Click **New Project** → **Deploy from GitHub repo**
3. Select your `mca-polo` repository
4. Railway auto-detects Node.js and builds automatically

## Step 3: Add PostgreSQL

1. In your Railway project dashboard, click **New** → **Database** → **Add PostgreSQL**
2. Railway automatically sets `DATABASE_URL` as an environment variable

## Step 4: Set Environment Variables

In Railway Dashboard → Your project → **Variables**, add:

| Variable | Value | Required |
|----------|-------|----------|
| `ADMIN_USERNAME` | `admin` | Yes |
| `ADMIN_PASSWORD` | Choose a strong password | Yes |
| `TELEGRAM_BOT_TOKEN` | `8903634962:AAHyxZh-pqTn75d7EHneiK4AiCShF-7jCZY` | Yes |
| `TELEGRAM_CHAT_ID` | `1729747738` | Yes |
| `JWT_SECRET` | Any random long string | Optional |

**Railway auto-sets:** `DATABASE_URL`, `PORT`, `PUBLIC_URL` (via `RAILWAY_PUBLIC_DOMAIN`)

## Step 5: Get Your URL

- Railway gives you a URL like `https://mca-polo.up.railway.app`
- You can add a custom domain in Railway Dashboard → Settings → Domains
- Your Telegram bot will use this URL automatically

## Step 6: Verify the Bot Sends Notifications

Place a test order and check Telegram. The admin link in the notification will point to your Railway URL.

---

## What Changed (technical summary)

| Before | After |
|--------|-------|
| JSON file storage | PostgreSQL (Railway managed) |
| lhr.life tunnel (dies) | Railway 24/7 hosting |
| Silent form failures | Error messages + auto-retry |
| `localhost:3000` in Telegram | Dynamic `PUBLIC_URL` |
| `.env` file editing for passwords | Railway environment variables |
| No process manager | Railway auto-restart on crash |
| `bcryptjs` (unused) | Removed |
| `pg` | Added for PostgreSQL |

---

## Test Checklist

- [ ] Visit `https://your-app.up.railway.app/` — site loads
- [ ] Visit `https://your-app.up.railway.app/admin` — login page shows
- [ ] Login with ADMIN_USERNAME / ADMIN_PASSWORD
- [ ] Dashboard loads with stats
- [ ] Place a test order on the main page — success toast shown
- [ ] Order appears in admin dashboard
- [ ] Telegram notification arrives with correct admin URL
- [ ] Admin can update order status
- [ ] Admin can edit product info
- [ ] Admin can upload gallery images
