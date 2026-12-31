# 🍽️ TokenBite — Pragati Canteen Pre-Booking System

A smart web-based canteen pre-booking application developed for Pragati Engineering College. TokenBite helps students browse menus, pre-book food, and receive unique order tokens while giving administrators control over orders, stock, and booking availability.

## ✨ Features

### 👨‍🎓 Student Portal
- 🔐 Student registration and login.
- 🍛 Order Tiffin, Lunch, Snacks, and Express menus.
- 💰 View item prices and remaining stock.
- ➕ Select quantities (maximum 5 per item).
- 🥗 Veg-only menu filtering.
- 🕒 Select lunch booking waves.
- 🛒 Review orders before checkout.
- 🎟️ Receive unique order tokens.

### 👨‍🍳 Kitchen & Admin Dashboard
- 🔑 Secure administrator authentication.
- 📋 View active token queue.
- 📊 Monitor orders, collections, and demo revenue.
- 📦 Manage item stock and availability.
- ⏸️ Pause or resume menu items.
- ➕ Record walk-in orders.
- 🔌 Offline Mode control.
- 🎪 Expo Demo Mode control.
- 🔄 Reset demo day.

### 🎪 Special Booking Modes

- **Normal Mode:** Follows configured IST booking hours.
- **Expo Demo Mode:** Allows Tiffin, Lunch, and Snacks bookings outside normal hours for demonstrations.
- **Offline Mode:** Blocks non-Express bookings, even when Expo Mode is enabled.
- **Express Mode:** Remains available throughout the day.

Expo Mode is administrator-controlled and resets to OFF when a new daily state is created.

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| HTML5 | Structure |
| CSS3 | Styling |
| JavaScript | Frontend functionality |
| Node.js | Backend runtime |
| Express.js | Backend API |
| PostgreSQL | Database |
| Neon | Hosted PostgreSQL |
| bcryptjs | Password hashing |
| Git & GitHub | Version control |
| Render | Deployment |

## 📁 Project Structure

```text
Pragbite/
│
├── backend/
│   ├── server.js
│   ├── package.json
│   └── data/
│
├── frontend/
│   ├── index.html
│   ├── style.css
│   ├── app.js
│   └── assets/
│
├── .gitignore
```

## 🚀 Run Locally

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd Pragbite
```

### 2. Install dependencies

```bash
cd backend
npm install
```

### 3. Configure environment variables

Create a `.env` file inside the backend folder.

### 4. Start the application

```bash
npm start
```

Open in your browser:

```text
http://localhost:5000
```

## 🗄️ Database

Neon PostgreSQL is used for authentication and session management.

- `users` — Stores user information and roles.
- `user_sessions` — Manages authenticated sessions.

Daily order and stock state are currently maintained in `backend/data/state.json`.

⚠️ **Deployment note:** Render's default filesystem is temporary. Persistent storage or a PostgreSQL migration is needed to protect order and stock data across restarts and deployments.

## ☁️ Deployment

TokenBite can be deployed using Render.

1. Push the project to GitHub.
2. Connect the repository to Render.
3. Configure the backend service.
4. Add environment variables in Render.
5. Deploy the latest commit.
6. Test student login, admin login, and booking functionality.

## 💳 Payment Information

The current checkout uses a simulated UPI payment flow for demonstration. It does not verify or collect real UPI payments.

## 🔮 Future Improvements

- Move order and stock data to PostgreSQL.
- Integrate a verified payment gateway.
- Add persistent order history.
- Improve analytics and reporting.
- Enhance deployment reliability.

## 👨‍💻 Project

**TokenBite — Pragati Canteen Pre-Booking System**

Built to demonstrate frontend development, backend API integration, database connectivity, authentication, and administrative order management.
