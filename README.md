# Affinovas — Unified Digital Super-App Platform

> Production-grade multi-service digital ecosystem featuring the **10-Level 5× Colony Matrix**, **Partner Shopping Cashback**, **Decentralized Member Vault**, and **Operator Command Deck**.

---

## 🏗️ Architectural Overview

Affinovas is structured with a decoupled frontend and enterprise-grade backend:

* **Frontend (`/FE`)**: React 19 + Vite 8, Progressive Web App (PWA) with service worker caching, dual-language localization (English & தமிழ்), Emerald Oasis luxury theme, and responsive mobile-first UI.
* **Backend (`/BE`)**: ASP.NET Core 9.0 Clean Architecture:
  * **`Affinovas.Domain`**: Core entities (`User`, `ColonySettings`, `ColonyTransaction`, `CashbackPostback`, `WithdrawalRequest`).
  * **`Affinovas.Application`**: Service interfaces and business contracts (`IColonyMatrixService`, `IUserRepository`, `IPasswordHasher`, `IJwtTokenGenerator`).
  * **`Affinovas.Infrastructure`**: Dapper ORM with SQLite database persistence, recursive downline hierarchy engine, BCrypt password hashing, and JWT tokens.
  * **`Affinovas.Api`**: RESTful controllers (`AuthController`, `ColonyController`, `CashbackController`, `UserController`, `AdminController`).

---

## 🐜 10-Level 5× Colony Matrix Specification

| Level | Ants Required | Multiplier | Level Milestone Bonus |
|:---:|:---:|:---:|:---:|
| **Level 1** | **5 Ants** | **5 Direct Base** | **+100 Grains 🌾** |
| **Level 2** | 25 Ants | 5× Multiplier | +200 Grains 🌾 |
| **Level 3** | 125 Ants | 5× Multiplier | +300 Grains 🌾 |
| **Level 4** | 625 Ants | 5× Multiplier | +400 Grains 🌾 |
| **Level 5** | 3,125 Ants | 5× Multiplier | +500 Grains 🌾 |
| **Level 6** | 15,625 Ants | 5× Multiplier | +600 Grains 🌾 |
| **Level 7** | 78,125 Ants | 5× Multiplier | +700 Grains 🌾 |
| **Level 8** | 390,625 Ants | 5× Multiplier | +800 Grains 🌾 |
| **Level 9** | 1,953,125 Ants | 5× Multiplier | +900 Grains 🌾 |
| **Level 10** | 9,765,625 Ants | 5× Multiplier | +1,000 Grains 🌾 |

* **Total Milestone Rewards**: **5,500 Grains** per complete 10-tier matrix.
* **Direct Sponsor Commission**: **+20 Grains** for every directly sponsored ant (Unlimited).
* **Base Requirement**: 5 direct ants complete the **Level 1 Base** ($5 \times 20\text{ Direct} + 100\text{ Milestone} = \mathbf{200\text{ Grains}}$).
* **Guaranteed Valuation**: 1 Grain = ₹1.00 INR (1:1 conversion ratio).

---

## 🚀 Key Production Capabilities

1. **Automated Matrix Downlines & Milestone Triggers**:
   * Automatic sponsor crediting on signup (`/api/auth/register`, `/api/auth/verify-otp`).
   * Real-time downline tree hierarchy API (`/api/colony/tree`).
   * 5 Direct Base slot tracking and milestone evaluation (`/api/colony/matrix-status`).
2. **Affiliate Postback Webhook Engine**:
   * Accepts automated callbacks from affiliate networks (`/api/cashback/postback`) with order ID, order amount, commission rate, and merchant metadata.
3. **Vault Statements & 2FA Payout Security**:
   * 1-Click CSV statement export for transactions and tax auditing.
   * Two-Factor Authentication (2FA) verification code required before dispatching UPI bank withdrawals.
4. **Progressive Web App (PWA)**:
   * Home screen installation (`manifest.json`) on Android & iOS.
   * Offline service worker caching (`sw.js`).
5. **Operator Command Desk (RBAC)**:
   * Dynamic live parameter adjustment (Entry Fee, Multipliers, Direct Bonus, Registration Gate).
   * Payout clearance workflow with bank UTR number verification.

---

## 💻 Local Development Setup

### Backend (.NET API)
```bash
cd BE/Affinovas.Api
dotnet run --launch-profile http
# API runs on http://localhost:5267
```

### Frontend (Vite + React)
```bash
cd FE
npm install
npm run dev
# Web app runs on http://localhost:5173
```

---

## 🐳 Docker Deployment (`affinovas.online`)

To run the complete production stack with Docker Compose:

```bash
docker compose up -d --build
```

* **Web Application**: `http://localhost:80` (or `https://affinovas.online`)
* **API Proxy**: Automatically routed internally to `backend:5267` via Nginx.
* **Data Volume**: SQLite database persisted in `affinovas_db_data`.
