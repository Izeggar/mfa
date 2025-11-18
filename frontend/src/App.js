import React, { useState } from 'react';

export default function App() {
  const [email, setEmail] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [status, setStatus] = useState('');
  const [qr, setQr] = useState('');
  const [token, setToken] = useState('');

  const apiUrl = 'http://localhost:3001';

  const registerTOTP = async () => {
    try {
      if (!regEmail) {
        setStatus('❌ Veuillez entrer un email');
        return;
      }
      
      setStatus('📧 Envoi du QR code par email...');
      console.log('Registering TOTP for email:', regEmail);
      const res = await fetch(`${apiUrl}/api/totp/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: regEmail })
      });
      
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      }
      
      const data = await res.json();
      console.log('TOTP response:', data);
      
      if (data.emailSent) {
        setStatus('✅ QR code envoyé par email ! Vérifiez votre boîte mail.');
        setQr(null); // Clear any existing QR code
      } else {
        // Fallback: show QR code directly if email failed
        setQr(data.qr);
        if (data.emailError) {
          setStatus(`⚠️ Email non envoyé (${data.emailError}), QR affiché ci-dessous`);
        } else {
          setStatus('🔐 QR généré – scannez avec Google Authenticator');
        }
      }
    } catch (e) { 
      console.error('TOTP registration error:', e);
      setStatus('❌ Erreur TOTP registration: ' + e.message); 
    }
  };

  const verifyTOTP = async () => {
    try {
      const res = await fetch(`${apiUrl}/api/totp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, token })
      });
      const { ok } = await res.json();
      setStatus(ok ? '✅ TOTP validé!' : '❌ Code invalide');
    } catch { setStatus('Erreur TOTP vérification'); }
  };

  /** FIDO2 helpers **/
  const bufDecode = (val) => {
    // Handle base64url decoding properly
    const base64 = val.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + (4 - base64.length % 4) % 4, '=');
    return Uint8Array.from(atob(padded), c => c.charCodeAt(0));
  };
  const bufEncode = (val) => btoa(String.fromCharCode(...new Uint8Array(val)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');

    const registerFIDO = async () => {
    try {
      if (!regEmail) {
        setStatus('❌ Veuillez entrer un email');
        return;
      }
      
      setStatus('📡 Génération options FIDO2...');
      console.log('Starting FIDO2 registration for:', regEmail);
      
      let res = await fetch(`${apiUrl}/api/fido2/register/options`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: regEmail })
      });
      
      console.log('Response status:', res.status);
      console.log('Response ok:', res.ok);
      
      if (!res.ok) {
        const errorText = await res.text();
        console.error('Backend error:', errorText);
        throw new Error(`HTTP ${res.status}: ${res.statusText} - ${errorText}`);
      }
      
      let opts = await res.json();
      console.log('Received FIDO2 options:', opts);
      
      opts.challenge = bufDecode(opts.challenge);
      opts.user.id = bufDecode(opts.user.id);
      if (opts.excludeCredentials) {
        opts.excludeCredentials = opts.excludeCredentials.map(c => ({ ...c, id: bufDecode(c.id) }));
      }

      console.log('Creating credential...');
      const cred = await navigator.credentials.create({ publicKey: opts });
      console.log('Credential created:', !!cred);
      
      const attestation = {
        id: cred.id,
        rawId: bufEncode(cred.rawId),
        response: {
          clientDataJSON: bufEncode(cred.response.clientDataJSON),
          attestationObject: bufEncode(cred.response.attestationObject),
        },
        type: cred.type
      };

      console.log('Verifying registration...');
      res = await fetch(`${apiUrl}/api/fido2/register/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: regEmail, attResp: attestation })
      });
      
      console.log('Verify response status:', res.status);
      if (!res.ok) {
        const errorText = await res.text();
        console.error('Verification error:', errorText);
        throw new Error(`Verification failed: ${res.status} - ${errorText}`);
      }
      
      const resp = await res.json();
      console.log('Verification response:', resp);
      setStatus(resp.verified ? '✅ FIDO2 enregistré!' : '❌ Échec enregistrement');
    } catch (e) {
      console.error('FIDO2 registration error:', e);
      setStatus(`Erreur FIDO2 registration: ${e.message}`);
    }
  };

  const loginFIDO = async () => {
    try {
      setStatus('📡 Options authentification FIDO2...');
      console.log('Starting FIDO2 authentication for:', email);
      
      let res = await fetch(`${apiUrl}/api/fido2/auth/options`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      }
      
      let opts = await res.json();
      console.log('Received auth options:', opts);
      
      opts.challenge = bufDecode(opts.challenge);
      if (opts.allowCredentials) {
        opts.allowCredentials = opts.allowCredentials.map(c => ({ ...c, id: bufDecode(c.id) }));
      }

      console.log('Getting assertion...');
      const assertion = await navigator.credentials.get({ publicKey: opts });
      console.log('Assertion created:', !!assertion);
      
      const authResp = {
        id: assertion.id,
        rawId: bufEncode(assertion.rawId),
        response: {
          authenticatorData: bufEncode(assertion.response.authenticatorData),
          clientDataJSON: bufEncode(assertion.response.clientDataJSON),
          signature: bufEncode(assertion.response.signature),
          userHandle: assertion.response.userHandle ? bufEncode(assertion.response.userHandle) : null
        },
        type: assertion.type
      };

      console.log('Verifying authentication...');
      res = await fetch(`${apiUrl}/api/fido2/auth/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, authResp })
      });
      const resp = await res.json();
      console.log('Auth verification response:', resp);
      setStatus(resp.verified ? '✅ FIDO2 authentifié!' : '❌ Auth. FIDO2 échouée');
    } catch (e) {
      console.error('FIDO2 authentication error:', e);
      setStatus('Erreur FIDO2 authentification');
    }
  };

  return (
    <div style={{ padding: 20, fontFamily: 'Arial, sans-serif' }}>
      <h1>SecureWorkstation‑MFA</h1>

      <h2>Inscription TOTP</h2>
      <input 
        type="email" 
        placeholder="Email" 
        value={regEmail} 
        onChange={e => setRegEmail(e.target.value)}
        style={{ marginRight: 10, padding: 5 }}
      />
      <button onClick={registerTOTP} style={{ padding: 5 }}>📧 Envoyer QR par Email</button>
      {qr && (
        <div style={{ margin: '20px 0', border: '2px solid #ccc', padding: 10, display: 'inline-block' }}>
          <p><strong>QR Code TOTP:</strong></p>
          <img src={qr} alt="QR Code TOTP" width="200" height="200" style={{ display: 'block' }} />
          <p style={{ fontSize: '12px', color: '#666' }}>
            Scannez avec Google Authenticator, Authy, ou une autre app TOTP
          </p>
        </div>
      )}
      
      <h2>Connexion TOTP</h2>
      <input 
        type="email" 
        placeholder="Email" 
        value={email} 
        onChange={e => setEmail(e.target.value)}
        style={{ marginRight: 10, padding: 5 }}
      />
      <input 
        type="text" 
        placeholder="Code 6 chiffres" 
        value={token} 
        onChange={e => setToken(e.target.value)}
        style={{ marginRight: 10, padding: 5 }}
      />
      <button onClick={verifyTOTP} style={{ padding: 5 }}>Vérifier TOTP</button>

      <h2>Enregistrer FIDO2</h2>
      <input 
        type="email" 
        placeholder="Email" 
        value={regEmail} 
        onChange={e => setRegEmail(e.target.value)}
        style={{ marginRight: 10, padding: 5 }}
      />
      <button onClick={registerFIDO} style={{ padding: 5 }}>Inscrire Authentifieur FIDO2</button>

      <h2>Connexion FIDO2</h2>
      <input 
        type="email" 
        placeholder="Email" 
        value={email} 
        onChange={e => setEmail(e.target.value)}
        style={{ marginRight: 10, padding: 5 }}
      />
      <button onClick={loginFIDO} style={{ padding: 5 }}>Login via FIDO2</button>

      <div style={{ 
        margin: '20px 0', 
        padding: 10, 
        backgroundColor: status.includes('✅') ? '#d4edda' : status.includes('❌') ? '#f8d7da' : '#d1ecf1',
        border: '1px solid',
        borderColor: status.includes('✅') ? '#c3e6cb' : status.includes('❌') ? '#f5c6cb' : '#bee5eb',
        borderRadius: 5
      }}>
        <strong>Status:</strong> {status || 'Prêt...'}
      </div>
    </div>
  );
}
