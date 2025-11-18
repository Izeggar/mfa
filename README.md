# MFA (Multi-Factor Authentication) Project

A Node.js/Express backend with React frontend implementing TOTP and FIDO2/WebAuthn multi-factor authentication.

## Project Structure

```
mfa/
├── backend/           # Express server
│   ├── index.js      # Main server file
│   ├── db.js         # Simple in-memory database
│   └── routes/       # API routes
│       ├── totp.js   # Time-based OTP routes
│       └── fido2.js  # WebAuthn/FIDO2 routes
├── frontend/         # React frontend
└── package.json      # Root package.json
```

## Setup and Installation

1. **Install all dependencies:**
   ```bash
   npm run install-all
   ```

2. **Or install individually:**
   ```bash
   # Root dependencies
   npm install
   
   # Backend dependencies
   cd backend && npm install
   
   # Frontend dependencies
   cd frontend && npm install
   ```

## Running the Application

### Development Mode

1. **Start the backend:**
   ```bash
   npm run backend
   # OR
   cd backend && npm run dev
   ```
   Backend will run on http://localhost:3001

2. **Start the frontend:**
   ```bash
   npm run frontend
   # OR
   cd frontend && npm start
   ```
   Frontend will run on http://localhost:3000

### Production Mode

```bash
# Start backend from root
npm start

# Or start backend directly
cd backend && npm start
```

## API Endpoints

### TOTP Routes
- `POST /api/totp/register` - Generate TOTP secret and QR code
- `POST /api/totp/verify` - Verify TOTP token

### FIDO2/WebAuthn Routes
- `POST /api/fido2/register/options` - Get registration options
- `POST /api/fido2/register/verify` - Verify registration
- `POST /api/fido2/auth/options` - Get authentication options
- `POST /api/fido2/auth/verify` - Verify authentication

## Features

- **TOTP (Time-based One-Time Password)**: Compatible with Google Authenticator, Authy, etc.
- **FIDO2/WebAuthn**: Hardware security keys and biometric authentication
- **QR Code Generation**: For easy TOTP setup
- **In-memory Database**: Simple storage for development

## Notes

- This uses an in-memory database for development. Data will be lost on server restart.
- FIDO2 requires HTTPS in production (localhost works for development).
- Make sure both frontend and backend are running for full functionality.
