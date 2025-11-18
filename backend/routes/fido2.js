const express = require('express');
const {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse
} = require('@simplewebauthn/server');
const { saveUser, getUser } = require('../db');
const { isoBase64URL } = require('@simplewebauthn/server/helpers');

const rpName = 'MFA App';
const rpID = 'localhost';
const origin = 'http://localhost:3000';

const router = express.Router();
const sessions = new Map(); // email → { challenge }

// Test endpoint to verify communication
router.post('/test', (req, res) => {
  console.log('TEST endpoint called:', req.body);
  res.json({ message: 'FIDO2 route is working', received: req.body });
});

router.post('/register/options', async (req, res) => {
  const { email } = req.body;
  console.log('FIDO2 register/options called with email:', email);
  console.log('Request body:', req.body);
  console.log('Headers:', req.headers);
  
  if (!email) {
    console.log('No email provided in request');
    return res.status(400).json({ error: 'Email is required' });
  }
  
  const user = getUser(email) || { credentials: [] };
  console.log('User credentials count:', user.credentials?.length || 0);
  
  try {
    console.error('=== GENERATING REGISTRATION OPTIONS ===');
    console.error('Email received:', email);
    console.error('Email type:', typeof email);
    console.error('Email length:', email?.length);
    
    // Vérifier que l'email est bien défini
    if (!email || typeof email !== 'string') {
      console.error('ERROR: Email is not a valid string');
      return res.status(400).json({ error: 'Email must be a valid string' });
    }
    
    // Créer userID Buffer avec vérification
    const userIDBuffer = Buffer.from(email, 'utf8');
    console.error('UserID Buffer created:', {
      length: userIDBuffer.length,
      type: typeof userIDBuffer,
      isBuffer: Buffer.isBuffer(userIDBuffer)
    });
    
    // Check existing credentials
    console.error('Existing credentials for user:', user.credentials?.length || 0);
    if (user.credentials && user.credentials.length > 0) {
      user.credentials.forEach((cred, index) => {
        console.error(`Existing credential ${index}:`, {
          hasCredentialID: !!cred.credentialID,
          credentialIDType: typeof cred.credentialID,
          credentialIDLength: cred.credentialID?.length
        });
      });
    }
    
    // Log user object before calling generateRegistrationOptions
    console.error('User object before generateRegistrationOptions:', {
      hasCredentials: !!user.credentials,
      credentialsLength: user.credentials?.length || 0,
      userKeys: Object.keys(user)
    });
    
    const options = await generateRegistrationOptions({
      rpName: 'MFA App',
      rpID: 'localhost',
      userID: userIDBuffer, // Utiliser le Buffer vérifié
      userName: email,
      userDisplayName: email,
      attestationType: 'none',
      excludeCredentials: [], // Simplifier en excluant aucune credential pour le moment
      authenticatorSelection: {
        userVerification: 'preferred',
      },
    });

    console.log('Generated options keys:', Object.keys(options));
    console.log('Sending options response to frontend');
    
    sessions.set(email, { challenge: options.challenge });
    res.json(options);
  } catch (error) {
    console.error('Error generating FIDO2 options:', error.message);
    console.error('Full error:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/register/verify', async (req, res) => {
  const { email, attResp } = req.body;
  console.error('=== FIDO2 REGISTER/VERIFY CALLED ===');
  console.error('Request body keys:', Object.keys(req.body));
  console.error('Email:', email, 'Type:', typeof email);
  console.error('AttResp exists:', !!attResp);
  
  if (!email) {
    console.error('ERROR: No email in request body');
    return res.status(400).json({ error: 'Email is required' });
  }
  
  if (!attResp) {
    console.error('ERROR: No attResp in request body');
    return res.status(400).json({ error: 'Attestation response is required' });
  }
  
  console.log('FIDO2 register/verify called with email:', email);
  console.log('attResp keys:', Object.keys(attResp));
  console.log('attResp.id length:', attResp.id?.length);
  console.log('attResp.rawId length:', attResp.rawId?.length);
  
  const expectedChallenge = sessions.get(email)?.challenge;
  if (!expectedChallenge) {
    return res.status(400).json({ error: 'No challenge found for this email' });
  }
  
  try {
    console.error('=== STARTING VERIFICATION ===');
    
    const verification = await verifyRegistrationResponse({
      response: attResp,
      expectedChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
    });

    console.error('=== VERIFICATION COMPLETED ===');
    console.log('Verification result:', verification.verified);
    console.log('Full verification object keys:', Object.keys(verification));
    console.log('Verification object:', JSON.stringify(verification, null, 2));

    if (verification.verified) {
      console.error('=== REGISTRATION VERIFIED - DEBUGGING ===');
      
      // Write debug info to see what's actually in the verification response
      const fs = require('fs');
      const debugInfo = JSON.stringify(verification, null, 2);
      fs.writeFileSync('/tmp/fido2-debug.json', debugInfo);
      console.error('Debug info written to /tmp/fido2-debug.json');
      
      // In @simplewebauthn/server v13.x, the structure is different
      // The credential data is directly in registrationInfo
      const { credentialID, credentialPublicKey, counter } = verification.registrationInfo;
      
      console.error('Direct extraction attempt:');
      console.error('credentialID:', !!credentialID, typeof credentialID);
      console.error('credentialPublicKey:', !!credentialPublicKey, typeof credentialPublicKey);
      console.error('counter:', counter);
      
      if (!credentialID) {
        console.error('CredentialID is missing from registrationInfo');
        console.error('Available keys in registrationInfo:', Object.keys(verification.registrationInfo));
        return res.status(500).json({ 
          error: 'Credential ID not found', 
          availableKeys: Object.keys(verification.registrationInfo),
          debugFile: '/tmp/fido2-debug.json'
        });
      }
      
      const user = getUser(email) || { credentials: [] };
      user.credentials = user.credentials || [];
      user.credentials.push({
        credentialID,
        credentialPublicKey,
        counter,
      });
      saveUser(email, user);
      console.error('Credential saved successfully for user:', email);
    }

    res.json({ verified: verification.verified });
  } catch (error) {
    console.error('FIDO2 verification error:', error.message);
    res.status(500).json({ error: error.message, verified: false });
  }
});

router.post('/auth/options', async (req, res) => {
  const { email } = req.body;
  console.log('FIDO2 auth/options called with email:', email);
  
  const user = getUser(email);
  if (!user) {
    console.log('User not found:', email);
    return res.status(404).json({ error: 'User not found' });
  }

  console.log('User credentials:', user.credentials?.length || 0);
  if (!user.credentials || user.credentials.length === 0) {
    console.log('No credentials found for user:', email);
    return res.status(404).json({ error: 'No credentials found for user' });
  }

  try {
    // Debug the credentials before mapping
    user.credentials.forEach((cred, index) => {
      console.log(`Credential ${index}:`, {
        hasCredentialID: !!cred.credentialID,
        credentialIDType: typeof cred.credentialID,
        credentialIDLength: cred.credentialID?.length,
        keys: Object.keys(cred)
      });
    });

    const options = await generateAuthenticationOptions({
      allowCredentials: user.credentials.map(cred => ({
        id: cred.credentialID,
        type: 'public-key',
      })),
      userVerification: 'preferred',
      rpID: 'localhost',
    });

    console.log('Generated auth options successfully');
    sessions.set(email, { challenge: options.challenge });
    res.json(options);
  } catch (error) {
    console.error('Error generating auth options:', error.message);
    res.status(500).json({ error: error.message });
  }
});

router.post('/auth/verify', async (req, res) => {
  const { email, authResp } = req.body;
  const expectedChallenge = sessions.get(email)?.challenge;
  const user = getUser(email);
  
  if (!user || !user.credentials || user.credentials.length === 0) {
    return res.status(404).json({ error: 'User or credentials not found' });
  }

  // Convert rawId to compare with stored credentialID
  const rawIdBuffer = isoBase64URL.toBuffer(authResp.rawId);
  const cred = user.credentials.find(c => {
    // Ensure credentialID is a Buffer for comparison
    const credIdBuffer = Buffer.isBuffer(c.credentialID) ? c.credentialID : Buffer.from(c.credentialID);
    return credIdBuffer.equals(rawIdBuffer);
  });

  if (!cred) {
    return res.status(404).json({ error: 'Credential not found' });
  }

  const verification = await verifyAuthenticationResponse({
    response: authResp,
    expectedChallenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
    authenticator: {
      credentialPublicKey: cred.credentialPublicKey,
      counter: cred.counter,
      credentialID: cred.credentialID,
    },
  });

  if (verification.verified) {
    cred.counter = verification.authenticationInfo.newCounter;
  }

  res.json({ verified: verification.verified });
});

module.exports = router;
