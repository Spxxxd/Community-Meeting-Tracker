# Quorum — Community Meeting Tracker

A full-stack web application designed to help communities and organizations organize meetings, document decisions, manage action items, and track attendance in one place.

## 🌐 Live Demo

- **Frontend:** https://community-meeting-tracker-frontend.onrender.com
- **Backend:** https://community-meeting-tracker-6sgp.onrender.com

## ✨ Features

- **User Authentication:** Secure sign-up and login using Clerk.
- **Dashboard:** View an overview of community meeting activity.
- **Meeting Management:** Create and manage meetings.
- **Decision Tracking:** Record and manage decisions made during meetings.
- **Action Items:** Create and track tasks arising from meetings.
- **Attendance Management:** Record meeting attendance.
- **Archive:** Access archived meeting records.
- **Responsive Design:** Use the application on desktop and mobile devices.

## 🛠️ Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite |
| UI | Tailwind CSS, shadcn-style components |
| Routing | React Router |
| Data Fetching | TanStack Query |
| Backend | Python, FastAPI |
| Database | MongoDB Atlas |
| Authentication | Clerk |
| Deployment | Render |
| Version Control | Git, GitHub |

## 🏗️ Architecture

The application uses a full-stack architecture:

1. Users interact with the React frontend.
2. Clerk handles user authentication.
3. The frontend communicates with the FastAPI backend through REST API endpoints.
4. The backend processes requests and manages application data.
5. MongoDB Atlas stores the application records.

## 📁 Project Structure

```text
Community-Meeting-Tracker/
├── backend/
│   ├── server.py
│   ├── clerk_auth.py
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── vite.config.ts
│
└── README.md
```

*Note: This is a simplified overview of the project structure.*

## ⚙️ Running Locally

### Prerequisites

- Python 3.11+
- Node.js
- Yarn
- MongoDB Atlas account
- Clerk application credentials

### 1. Clone the repository

```bash
git clone https://github.com/Spxxxd/Community-Meeting-Tracker.git
cd Community-Meeting-Tracker
```

### 2. Configure the backend

```bash
cd backend
pip install -r requirements.txt
```

Configure the following environment variables in your backend environment:

```env
MONGO_URL=your_mongodb_connection_string
DB_NAME=community_tracker
CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
CLERK_SECRET_KEY=your_clerk_secret_key
```

Never commit real credentials or secret keys to GitHub.

### 3. Start the backend

```bash
uvicorn server:app --reload
```

### 4. Start the frontend

Open a second terminal:

```bash
cd frontend
yarn install
yarn dev
```

Configure the frontend's API connection for your local backend before testing locally.

## 🚀 Deployment

The project is deployed using Render:

- Frontend hosted as a Render Static Site.
- Backend hosted as a Render Web Service.
- MongoDB Atlas used for cloud database storage.

## 🧪 Testing

The following application features have been manually tested:

- User registration and login
- Dashboard access
- Meeting creation and viewing
- Decision management
- Action item creation and completion
- Attendance recording
- Archived meetings
- Logout and login
- Mobile browser functionality

## 🔮 Future Improvements

- Admin approval workflow
- Improved user and role management
- Meeting notifications and reminders
- Additional analytics and reporting
- Automated testing

## 👨‍💻 Developer

Developed as a full-stack web development project.

**GitHub:** https://github.com/Spxxxd

---

*Quorum — Making community decisions easier to organize, track, and manage.*
