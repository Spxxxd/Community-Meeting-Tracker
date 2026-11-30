# Deploy to Render in ~5 minutes (ready-to-go)

This repo is **Render-ready**: single Docker Web Service that builds the React frontend and serves it from the FastAPI backend on the same origin (correct for the `/api` proxy design).

## 1. Get these 3 secrets ready (2 min)

### MongoDB Atlas (free M0)
1. https://cloud.mongodb.com → Create free cluster
2. Database Access → create user → save password
3. Network Access → Add IP Address → `0.0.0.0/0`
4. Connect → Drivers → copy URI  
   Looks like: `mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority`

### Clerk
1. https://dashboard.clerk.com → Create application
2. Copy **Publishable key** (`pk_test_...`)
3. Copy **Secret key** (`sk_test_...`)

## 2. Push this folder to a new GitHub repo

```bash
unzip Community-Meeting-Decision-Tracker-Render.zip
cd Community-Meeting-Decision-Tracker-main   # or whatever the folder is named

git init
git add .
git commit -m "Render-ready Community Meeting Decision Tracker"
# create empty repo on GitHub, then:
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git branch -M main
git push -u origin main
```

## 3. Deploy on Render (Blueprint – fastest)

1. Go to https://dashboard.render.com → **New** → **Blueprint**
2. Connect the GitHub repo you just pushed
3. Render detects `render.yaml`
4. When prompted, fill:
   - `MONGO_URL` = your Atlas connection string
   - `CLERK_PUBLISHABLE_KEY`
   - `CLERK_SECRET_KEY`
5. Click **Apply**

Render builds the Docker image (Node builds frontend → Python image) and starts the service.  
**Port is automatic** – the container listens on `$PORT` (Render injects it).

## 4. Done

- URL appears in the Render dashboard (e.g. `https://community-meeting-tracker-xxxx.onrender.com`)
- Free tier cold-starts in ~30-60 s the first time
- Check `/api/` → `{"message":"Hello World"}`
- Check `/` → the React app

### Optional: seed demo users
After the service is live, from any machine with the same env vars:
```bash
cd backend
export MONGO_URL=... CLERK_SECRET_KEY=... DB_NAME=community_tracker
python seed.py
```
Creates `admin@community.org` / `member@community.org` (passwords in seed.py).

## Manual Web Service (if you prefer not to use Blueprint)

- New → Web Service → Docker
- Dockerfile path: `./Dockerfile`
- Same env vars as above

That’s it. No extra port config needed.
