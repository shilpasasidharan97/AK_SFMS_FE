# SFMS Frontend - React Web Client

This directory houses the user interface client for the **Shop Financial Management Suite (SFMS)**. It is built as a single-page application (SPA) using **React** and **Vite**, driven by **Zustand** stores, and styled with vanilla CSS emphasizing glassmorphic aesthetics.

---

## 📂 Folder Structure

The frontend project organization is structured as follows:

```text
shop-frontend/
├── public/                            # Static assets copied directly to build root
│   ├── config.js                      # Runtime configuration file (post-compile replaceable)
│   ├── favicon.svg                    # Browser favicon
│   ├── logo.jpg                       # Shop branding logo image
│   └── icons.svg                      # Utility icons
│
├── src/                               # Frontend source files
│   ├── api/
│   │   └── client.js                  # Axios client with request & response JWT interceptors
│   │
│   ├── components/                    # Reusable UI components
│   │   ├── ConfirmDialog.jsx          # Overlay generic deletion/payout confirmation dialog
│   │   ├── DataTable.jsx              # Responsive tabular grid with sorting, search, & exports
│   │   ├── EntryFormModal.jsx         # Stacking Portal-based center modal wrapper
│   │   ├── Layout.jsx                 # Main layout sidebar framework & pre-fetching controller
│   │   ├── Sidebar.jsx                # Responsive vertical menu checking role permissions
│   │   ├── StatCard.jsx               # Visual metric container
│   │   └── Topbar.jsx                 # Header bar displaying user details and secure switcher
│   │
│   ├── pages/                         # routed views
│   │   ├── Attendance.jsx             # [Owner/Manager] Employee shift checklist grid
│   │   ├── CashFlow.jsx               # [Owner Only] Ledger balances audit & adjustment logs
│   │   ├── DailyBilling.jsx           # [All Roles] Daily bill counters & sales logging
│   │   ├── Dashboard.jsx              # Conditional role-based home grids (Metrics, Forms, Notes)
│   │   ├── Expenses.jsx               # [Owner/Manager] Log utility, rent, and petty cash outflows
│   │   ├── Login.jsx                  # Standard JWT authentication login page
│   │   ├── Notes.jsx                  # [Owner/Manager] Sticky notices & pinboard calendar
│   │   ├── Purchases.jsx              # [Owner/Manager] Log shop supplier and goods expenditures
│   │   ├── Reports.jsx                # [Owner Only] Visual charts & transaction export panel
│   │   ├── Salary.jsx                 # [Owner Only] Prorated salary sheet generation processor
│   │   ├── Settings.jsx               # Coming soon placeholders & admin password controls
│   │   ├── StaffDetail.jsx            # Profile timeline (Attendance list & Salary history)
│   │   └── StaffList.jsx              # [Owner Only] Directory of registered employees
│   │
│   ├── routes/                        # Router definitions
│   │   ├── AppRouter.jsx              # Primary routes index
│   │   ├── PrivateRoute.jsx           # Logged-in session validation guard
│   │   └── RoleGuard.jsx              # Role verification page interceptor
│   │
│   ├── store/                         # Zustand state managers
│   │   ├── authStore.js               # JWT login, password updates, and session validation
│   │   ├── financeStore.js            # Ledger adjustments, bill entries, purchases, & expenses
│   │   ├── notesStore.js              # Pinboard notice CRUD actions
│   │   └── staffStore.js              # Attendance checklists, loan advances, & salaries
│   │
│   ├── App.jsx                        # Entry React component wrapping AppRouter
│   ├── main.jsx                       # DOM target mounting entrypoint
│   └── index.css                      # Global styles, variables, gradients, and custom scrollbars
│
├── index.html                         # Root HTML template linking config.js & main.jsx
├── package.json                       # Node dependencies and build scripts manifest
└── vite.config.js                     # Vite bundler options
```

---

## 🛠️ Technology Stack
- **Framework**: React 18
- **Build Tool**: Vite 6
- **HTTP client**: Axios
- **State Management**: Zustand
- **Icons**: Lucide React
- **Charts**: Recharts
- **Styling**: Custom CSS (Tailwind CSS is NOT used for maximum style flexibility and glassmorphism styling)

---

## ⚙️ Core Architectures & Workings

### 1. Dynamic Post-Compile Configuration (`public/config.js`)
To prevent hardcoding domains, the client reads the API base URL at runtime from `window.APP_CONFIG`.
This is defined in `public/config.js` and loaded directly in `index.html`.
* **Deployment Advantage**: You do **not** need to re-run `npm run build` if the backend server changes. Just open the built `dist/config.js` file on the production web server and edit the values.

### 2. Axios JWT Client & Token Rotation (`src/api/client.js`)
The application communicates with the Django backend using a configured Axios instance:
- **Request Interceptor**: Reads `sfms_access_token` from `localStorage` and appends it to requests as `Authorization: Bearer <token>`.
- **Response Interceptor**: Intercepts `401 Unauthorized` responses. If an access token expires, it silently requests a fresh access token from `/auth/token/refresh/` using the refresh token, retries the initial request, and updates local storage. If rotation fails (or no refresh token is stored), it cleans the session and redirects to `/login`.

### 3. Role-Based Access Guards & Security
Paths are protected in the frontend router (`AppRouter.jsx`) using:
- **`PrivateRoute`**: Verifies the user is logged in.
- **`RoleGuard`**: Intercepts paths and checks if the active user role matches the list of allowed roles (e.g., Owner, Manager, Staff).
- **`StaffDetail.jsx` Access Guard**:
  - Implements an early access check: if a user is `STAFF`, they are blocked from typing a different staff member's ID in the URL. If the URL ID parameter does not match the logged-in user's `staff_profile_id`, the page displays "Access Denied".
  - Disables/hides all editing actions for staff users: Status toggles, Loan addition triggers, and Salary payout confirmations are wrapped in `{isOwner && ...}` blocks.
  - The "Back to Staff Directory" button changes dynamically to "Back to Dashboard" for staff, keeping them on pages they are authorized to view.

---

## 💻 Local Development Setup

### Prerequisites
- **Node.js**: Version 18 or newer.
- **NPM** (Node Package Manager).

### Setup Instructions

1. **Navigate to the frontend folder**:
   ```powershell
   cd shop-frontend
   ```

2. **Install package dependencies**:
   ```powershell
   npm install
   ```

3. **Configure local environment variables**:
   Open **`public/config.js`** in a text editor. Ensure it points to your local running Django backend:
   ```javascript
   window.APP_CONFIG = {
     API_BASE_URL: "http://localhost:8000/api/v1/",
     APP_NAME: "SFMS",
     APP_SUITE_TITLE: "Shop Financial Management Suite",
     APP_VERSION: "v1.0",
     LOGO_PATH: "/logo.jpg"
   };
   ```

4. **Run the local development server**:
   ```powershell
   npm run dev
   ```
   *The client will start running. Open your browser and navigate to the local server URL (usually **`http://localhost:5173/`**).*

---

## 📦 Production Deployment Guide

1. **Compile the production assets bundle**:
   On your command line, run:
   ```powershell
   npm run build
   ```
   *This creates a optimized, minified folder named **`dist/`** containing all CSS, HTML, and JS assets.*

2. **Deploy to server**:
   Copy the entire contents of the **`dist/`** folder directly into the root folder of your production web server (Nginx, Apache, AWS S3, Vercel, Netlify, etc.).

3. **Configure the production URL**:
   On your server, open **`dist/config.js`** in a text editor and change `API_BASE_URL` to point to your live Django API backend domain:
   ```javascript
   window.APP_CONFIG = {
     API_BASE_URL: "https://api.yourproductiondomain.com/api/v1/",
     APP_NAME: "SFMS",
     APP_VERSION: "v1.0"
   };
   ```
   *No recompilation or redeployment is required after saving the file!*
