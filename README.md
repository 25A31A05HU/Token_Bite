# 🍔 TokenBite – Pragati Canteen Pre-Booking System

**TokenBite** is a web-based canteen pre-booking system designed for Pragati Engineering College. It allows students to browse available food items, add products to their cart, review orders, and generate a token through a demo checkout process.

The project aims to make the canteen ordering process more organised and convenient for both students and kitchen staff.

## ✨ Features

### 👨‍🎓 Student Section
- Browse available food items and prices.
- Add items to the cart and manage quantities.
- View order summary and total amount.
- Enter customer details before checkout.
- View a demo UPI QR code and payment amount.
- Generate an order token after demo checkout.
- View the order receipt.

### 👨‍🍳 Kitchen Section
- Access a separate kitchen dashboard.
- View generated student order tokens.
- Monitor incoming orders.
- Synchronise order information with the backend.

### ⚙️ Additional Functionality
- Backend API integration.
- Menu and stock validation.
- Order quantity validation.
- Session and ordering-wave management.
- Demo checkout flow.
- Basic error handling and duplicate checkout prevention.

## 🛠️ Technologies Used

| Technology | Purpose |
|---|---|
| HTML5 | Page structure |
| CSS3 | Styling and layout |
| JavaScript | Frontend functionality |
| Node.js | Backend runtime |
| Express.js | Backend API |
| REST API | Frontend-backend communication |

## 📁 Project Structure

```text
TokenBite/
│
├── assets/
│
├── backend/
│   ├── server.js
│   ├── package.json
│   └── package-lock.json
│
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── app.js
│
├── .gitignore
└── README.md
```

## 🚀 Getting Started

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

### 2. Navigate to the Project

```bash
cd TokenBite
```

### 3. Install Backend Dependencies

```bash
cd backend
npm install
```

### 4. Start the Backend Server

```bash
node server.js
```

The backend server runs on:

```text
http://localhost:5000
```

### 5. Open the Application

Open the frontend using the configured local development server or the backend-served frontend URL.

For example:

```text
http://localhost:5000
```

## 💳 Payment Information

TokenBite currently uses a **demo UPI checkout flow**.

The QR code and payment confirmation button are for demonstration purposes. The application simulates successful checkout and generates an order token.

**Real UPI payment verification is not implemented.**

## 🎯 Project Objective

The main objective of TokenBite is to demonstrate how a digital pre-booking system can simplify canteen ordering, organise student orders, and help kitchen staff manage incoming orders.

## 🔮 Future Enhancements

- Integration with a real payment gateway.
- Student login and authentication.
- Live order status tracking.
- Order history and reports.
- Improved inventory management.
- Deployment for online access.
--

*TokenBite – Making campus food ordering more organised and convenient.*
