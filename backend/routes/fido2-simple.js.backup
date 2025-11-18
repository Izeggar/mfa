const express = require('express');
const {
  generateRegistrationOptions,
  verifyRegistrationResponse,
} = require('@simplewebauthn/server');
const { saveUser, getUser } = require('../db');

const router = express.Router();
const sessions = new Map();

// Version ultra-simplifiée pour déboguer
router.post('/register/options', async (req, res) => {
  const { email } = req.body;
  
  console.error('=== SIMPLE REGISTER OPTIONS ===');
  console.error('Email:', email);
  
  if (!email) {
    return res.status(400).json({ error: 'Email required' });
  }
  
  try {
    const options = await generateRegistrationOptions({
      rpName: 'MFA App',
      rpID: 'localhost',
      userID: Buffer.from(email, 'utf8'),
      userName: email,
      userDisplayName: email,
      attestationType: 'none',
      authenticatorSelection: {
        userVerification: 'preferred',
      },
    });
    
    sessions.set(email, { challenge: options.challenge });
    console.error('Options generated successfully');
    res.json(options);
  } catch (error) {
    console.error('Error in simple options:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/register/verify', async (req, res) => {
  const { email, attResp } = req.body;
  
  console.error('=== SIMPLE REGISTER VERIFY ===');
  console.error('Email:', email);
  console.error('AttResp received:', !!attResp);
  
  const expectedChallenge = sessions.get(email)?.challenge;
  if (!expectedChallenge) {
    return res.status(400).json({ error: 'No challenge' });
  }
  
  try {
    console.error('Starting verification...');
    
    const verification = await verifyRegistrationResponse({
      response: attResp,
      expectedChallenge,
      expectedOrigin: 'http://localhost:3000',
      expectedRPID: 'localhost',
    });
    
    console.error('Verification completed:', verification.verified);
    
    if (verification.verified) {
      console.error('SUCCESS: Registration verified!');
      // Pour le moment, juste retourner success sans sauvegarder
    }
    
    res.json({ verified: verification.verified });
  } catch (error) {
    console.error('Verification error:', error.message);
    console.error('Full error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
