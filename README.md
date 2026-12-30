
# 🏡 DomyHeritage — Full-Stack Real Estate Platform

A full-stack PropTech platform designed to simplify property discovery, rental applications, bookings, payments, and secure real estate transactions.

<p align="center">
  <strong>Frontend:</strong> React · TypeScript · Vite
  <br>
  <strong>Backend:</strong> NestJS · TypeScript · PostgreSQL · Prisma
</p>

---

## 📌 Project Overview

DomyHeritage is a real estate platform connecting property seekers with property owners and agents.

It provides property discovery, user authentication, rental workflows, payment processing, and identity verification.

This repository contains both the frontend and backend applications.

## ✨ Key Features

- User authentication and JWT-based authorization
- Role-based access control (RBAC)
- Property listings and search
- Rental applications and booking workflows
- Paystack payment integration
- Escrow-based payment workflow and transaction ledger
- BVN/NIN identity verification integration
- Redis caching
- Email and OTP verification
- Swagger API documentation
- Webhook verification and rate limiting

## 🛠️ Technology Stack

### Frontend

- React 19
- TypeScript
- Vite
- React Router
- Axios
- Material UI
- Google Maps integration

### Backend

- Node.js
- NestJS
- TypeScript
- PostgreSQL
- Prisma ORM
- Redis
- Paystack
- Winston
- Swagger

## 📂 Repository Structure

```text
domyheritage-backend/
├── frontend/          # React + TypeScript frontend
├── nest-backend/      # NestJS backend API
├── scripts/
├── config/
└── README.md
```

## 🚀 Getting Started

### Prerequisites

- Node.js and npm
- PostgreSQL
- Redis
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/michael-lfc/domyheritage-backend.git
cd domyheritage-backend
```

### 2. Set Up the Frontend

```bash
cd frontend
npm install
npm run dev
```

To build the frontend:

```bash
npm run build
```

To run frontend lint checks:

```bash
npm run lint
```

### 3. Set Up the Backend

Open another terminal from the repository root:

```bash
cd nest-backend
npm install
```

Create a `.env` file using `.env.sample` and configure the required environment variables.

### 4. Database Setup

Run Prisma migrations:

```bash
npx prisma migrate dev
```

Generate the Prisma client:

```bash
npx prisma generate
```

### 5. Run the Backend

```bash
npm run start:dev
```

## 📖 API Documentation

Once the backend is running, access the Swagger API documentation at:

```text
http://localhost:3000/api/docs
```

## 🧪 Testing

### Backend Tests

```bash
cd nest-backend
npm run test
```

### Frontend Checks

```bash
cd frontend
npm run lint
npm run build
```

## 👨‍💻 Author

**Michael Agwogie**

- GitHub: [@michael-lfc](https://github.com/michael-lfc)
- LinkedIn: [Michael Agwogie](https://linkedin.com/in/michaelagwogie)

---

<p align="center">
  Built with ❤️ using React, NestJS, and TypeScript.
</p>
