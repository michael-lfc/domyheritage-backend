# DomyHeritage Backend

Backend service for **DomyHeritage** — a PropTech platform with property search, escrow-based payments, and identity verification.

Built with **NestJS**, **TypeScript**, **PostgreSQL**, and **Prisma**.

## 🏠 Overview

DomyHeritage Backend powers the core platform: authentication, property listings, payments, and identity verification, with production-grade documentation and logging.

**Key features:**
- JWT dual-token authentication with OTP email verification
- Role-based access control (RBAC) and role-based dashboards
- Property search, featured/trending listings
- Paystack payment integration with HMAC webhook verification
- Escrow state machine and transaction ledger
- BVN/NIN identity verification
- Redis caching
- Winston logging
- Full Swagger API documentation on all endpoints
- Rate limiting

## Getting Started

### Prerequisites

- Node.js (v18+ recommended) and npm
- PostgreSQL
- Redis
- Git

### Installation

Clone the repository:

```bash
git clone https://github.com/michael-lfc/domyheritage-backend.git
cd domyheritage-backend/nest-backend
cd DomyHeritage-Backend/nest-backend
```

Install dependencies:

```bash
npm install
```

Create a `.env` file based on `.env.sample` and fill in the required environment variables (database connection, JWT secrets, Paystack keys, Redis connection, mail credentials, etc.).

### Database setup

Run Prisma migrations:

```bash
npx prisma migrate dev
```

Generate the Prisma client (if not run automatically):

```bash
npx prisma generate
```

### Running the app

Development server:

```bash
npm run start:dev
```

Production build:

```bash
npm run build
npm run start:prod
```

### API Documentation

Once the server is running, Swagger docs are available at:

```
http://localhost:3000/api/docs
```

*(Update this path if your Swagger route differs.)*

### Running tests

```bash
npm run test
```

## Tech Stack

- **Framework:** NestJS
- **Language:** TypeScript
- **Database:** PostgreSQL (via Prisma ORM)
- **Cache:** Redis
- **Payments:** Paystack
- **Logging:** Winston
- **Docs:** Swagger

## Author

👤 **Michael Agwogie** ([@michael-lfc](https://github.com/michael-lfc))

## 📝 License

