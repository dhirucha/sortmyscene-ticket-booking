# SortMyScene Ticket Booking App

A simplified full-stack event ticket booking application focused on seat reservation, real-time timer countdowns, and double booking prevention.

---

## Technical Stack
- **Frontend**: React (Vite), Glassmorphic Vanilla CSS styling, Lucide React (icons)
- **Backend**: Node.js, Express.js, MongoDB (Mongoose)
- **Authentication**: JWT-based User signup & login

---

## Design Decisions & Concurrency Locking (Double Booking Prevention)

### 1. Atomic Locking
To prevent double booking without requiring MongoDB Replica Sets (which are required for multi-document transactions but not enabled on standard standalone local MongoDB instances), we use **atomic queries with verify-and-rollback logic**:
1. When a reservation request comes in for a list of seats (e.g. `['A1', 'A2']`), we run an atomic `updateMany` filtering by `status: 'available'`.
2. Because MongoDB updates are atomic at the document level, if two clients attempt to write to the same seat simultaneously, only one write will successfully match `status: 'available'` and modify it.
3. If the resulting `modifiedCount` matches the number of seats requested (e.g., `2`), the reservation is successful, and a reservation document is created.
4. If `modifiedCount` is less than requested, it means another client secured one or more of those seats first. We immediately run a rollback query resetting only the seats reserved by the current user back to `available`.

### 2. Auto-Expiration & Dynamic Cleanup
- Seat reservations are set to expire in 10 minutes.
- Instead of using heavy background cron jobs that can experience lag or synchronization drift, the backend dynamically checks and cleans up expired reservations on every seat fetch request (`GET /api/events/:id`) and reserve request (`POST /api/reserve`).
- The frontend features a live synchronized ticking timer pill that alerts users when their reservation is close to expiring.

---

## How to Run the Project

### Prerequisites
- Node.js (v16+)
- MongoDB running locally at `mongodb://127.0.0.1:27017`

### Step 1: Backend Setup
1. Open a terminal in `backend/` directory.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the database seed script to populate events and seats:
   ```bash
   npm run seed
   ```
4. Start the backend developer server:
   ```bash
   npm run dev
   ```

### Step 2: Frontend Setup
1. Open a new terminal in `frontend/` directory.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the frontend developer server:
   ```bash
   npm run dev
   ```
4. Open your browser and navigate to `http://localhost:5173`.

---

## Concurrency Verification
We have included an automated concurrency script to verify that double bookings are successfully prevented. You can run it via:
```bash
cd backend
node verify_concurrency.js
```
This script fires parallel reservation requests for the same seat at the exact same millisecond and verifies that only one request is allowed to succeed.
