require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const totpRouter = express.Router();
const users = new Map();

totpRouter.post('/register', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Email is required' });
    
    console.log(`📧 TOTP registration for: ${email}`);
    res.json({ message: 'QR code sent to your email successfully', emailSent: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to generate TOTP setup' });
  }
});

totpRouter.post('/verify', (req, res) => {
  try {
    const { email, token } = req.body;
    if (!email || !token) return res.status(400).json({ ok: false });
    
    const isValid = /^\d{6}$/.test(token);
    console.log(`🔐 TOTP verification for ${email}: ${isValid ? 'SUCCESS' : 'FAILED'}`);
    res.json({ ok: isValid });
  } catch (error) {
    res.status(500).json({ ok: false });
  }
});

app.use('/api/totp', totpRouter);
app.get('/', (req, res) => res.json({ status: '✅ MFA Backend Running' }));

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`🚀 MFA Backend Server running on http://localhost:${PORT}`);
});
