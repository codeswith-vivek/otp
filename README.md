# 🔐 Google OTP Authentication System

A complete, production-style **passwordless authentication system** using Gmail email OTP verification. Built with Node.js, Express, SQLite, and vanilla HTML/CSS/JS.

> **Real working system** — sends actual OTP emails through Gmail SMTP.

---

## ✨ Features

### Core Authentication
- ✅ Passwordless login using 6-digit OTP
- ✅ Secure OTP generation (cryptographically random)
- ✅ OTP hashed with bcrypt before storage
- ✅ 5-minute OTP expiry
- ✅ Maximum 3 verification attempts per OTP
- ✅ Resend OTP with 60-second cooldown
- ✅ Beautiful HTML email templates

### Security
- ✅ JWT-based session management with httpOnly cookies
- ✅ Rate limiting (per-IP + per-email)
- ✅ OTP auto-invalidation after use
- ✅ Helmet.js security headers
- ✅ Input validation and sanitization
- ✅ Duplicate request prevention

### Dashboard & UX
- ✅ Modern glassmorphic dark UI
- ✅ Mobile responsive design
- ✅ Profile management
- ✅ Active session tracking & revocation
- ✅ Login history audit log
- ✅ "Remember this device" option (30-day sessions)
- ✅ Logout / Logout from all devices
- ✅ Toast notifications
- ✅ Auto-paste OTP support

### Developer Experience
- ✅ Clean folder structure
- ✅ Environment variables for secrets
- ✅ SQLite database (zero-config)
- ✅ Comprehensive code comments
- ✅ Graceful shutdown handling

---

## 📁 Project Structure

```
google-otp-auth/
├── server/
│   ├── config/
│   │   └── database.js       # SQLite schema & initialization
│   ├── middleware/
│   │   ├── auth.js            # JWT verification middleware
│   │   └── rateLimiter.js     # Rate limiting (IP + email)
│   ├── routes/
│   │   ├── auth.js            # Auth endpoints (send/verify OTP, logout)
│   │   └── user.js            # User endpoints (profile, sessions, history)
│   ├── utils/
│   │   ├── mailer.js          # Nodemailer Gmail SMTP service
│   │   └── otp.js             # OTP generation & hashing
│   └── server.js              # Express app entry point
├── public/
│   ├── css/
│   │   └── style.css          # Complete design system
│   ├── js/
│   │   ├── app.js             # Login page logic
│   │   └── dashboard.js       # Dashboard logic
│   ├── index.html             # Login page
│   └── dashboard.html         # Dashboard page
├── .env.example               # Environment template
├── .gitignore
├── package.json
└── README.md
```

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** v18+ installed
- **Gmail account** with 2-Step Verification enabled

### 1. Clone / Download
```bash
cd "google otp"
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment
```bash
# Copy the example env file
copy .env.example .env
```

Edit `.env` with your values:
```env
PORT=3000
JWT_SECRET=generate_a_random_secret_here
GMAIL_USER=your.email@gmail.com
GMAIL_APP_PASSWORD=your_16_char_app_password
```

### 4. Generate JWT Secret
Run this command to generate a secure secret:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```
Copy the output into `JWT_SECRET` in your `.env` file.

### 5. Start the Server
```bash
# Development (with auto-reload)
npm run dev

# Production
npm start
```

### 6. Open in Browser
Navigate to: **http://localhost:3000**

---

## 📧 Gmail App Password Setup

> ⚠️ You **MUST** use a Gmail App Password, NOT your regular Gmail password.

### Step-by-step:

1. **Enable 2-Step Verification** on your Google Account:
   - Go to [myaccount.google.com/security](https://myaccount.google.com/security)
   - Scroll to "Signing in to Google"
   - Click "2-Step Verification" → Follow the setup

2. **Generate an App Password**:
   - Go to [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords)
   - Or search "App Passwords" in your Google Account settings
   - Select app: **Mail**
   - Select device: **Other (Custom name)** → Enter "OTP Auth"
   - Click **Generate**
   - Copy the **16-character password** (without spaces)

3. **Add to .env file**:
   ```env
   GMAIL_USER=your.email@gmail.com
   GMAIL_APP_PASSWORD=abcdefghijklmnop
   ```

> 💡 **Tip:** The App Password looks like `abcd efgh ijkl mnop`. Remove the spaces when pasting into `.env`.

---

## 🔌 API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/auth/send-otp` | Send OTP to email |
| `POST` | `/api/auth/verify-otp` | Verify OTP & login |
| `GET` | `/api/auth/check` | Check auth status |
| `POST` | `/api/auth/logout` | Logout current session |
| `POST` | `/api/auth/logout-all` | Logout all sessions |

### User (Protected)
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/user/profile` | Get user profile |
| `PUT` | `/api/user/profile` | Update display name |
| `GET` | `/api/user/sessions` | List active sessions |
| `DELETE` | `/api/user/sessions/:id` | Revoke a session |
| `GET` | `/api/user/login-history` | Login audit log |
| `GET` | `/api/user/stats` | Dashboard statistics |

### Example: Send OTP
```bash
curl -X POST http://localhost:3000/api/auth/send-otp \
  -H "Content-Type: application/json" \
  -d '{"email": "user@gmail.com"}'
```

### Example: Verify OTP
```bash
curl -X POST http://localhost:3000/api/auth/verify-otp \
  -H "Content-Type: application/json" \
  -d '{"email": "user@gmail.com", "otp": "123456", "rememberDevice": false}'
```

---

## 🛡️ Security Features

| Feature | Implementation |
|---------|---------------|
| OTP Storage | Hashed with bcrypt (10 salt rounds) |
| OTP Generation | `crypto.randomInt()` (CSPRNG) |
| Session Tokens | JWT with unique token IDs |
| Cookie Security | httpOnly, sameSite: strict |
| Rate Limiting | 5 OTP/15min per IP+email, 100 req/15min global |
| Headers | Helmet.js (CSP, HSTS, etc.) |
| Input Validation | Email regex, 6-digit OTP check |
| Session Invalidation | Database-backed session tracking |

---

## 🧪 Testing

1. Start the server: `npm run dev`
2. Open http://localhost:3000
3. Enter your email address
4. Check your Gmail inbox for the OTP
5. Enter the 6-digit code
6. You'll be redirected to the dashboard
7. Try the session management and profile features

---

## 🔧 Troubleshooting

### "Gmail SMTP connection failed"
- Make sure 2-Step Verification is enabled
- Generate a new App Password (not your regular Gmail password)
- Check there are no spaces in the App Password in `.env`

### "Email delivery failed"
- Verify `GMAIL_USER` is your full Gmail address
- Try regenerating the App Password
- Check if "Less secure app access" is blocked (use App Password instead)

### "OTP not received"
- Check your Spam/Junk folder
- Gmail may delay emails by a few seconds
- Verify the email address is correct

### Database issues
- Delete the `data/` folder and restart the server to reset the database

---

## 📝 License

MIT License - Feel free to use and modify for your projects.
