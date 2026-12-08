const { generateKeystore } = require('../lib/keystore');

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

module.exports = async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  try {
    const {
      alias = 'appkey',
      password,
      commonName = 'APK Builder App'
    } = req.body || {};

    if (!password || password.length < 6) {
      return res.status(400).json({ error: 'password must be at least 6 chars' });
    }
    if (!/^[a-zA-Z0-9_]+$/.test(alias)) {
      return res.status(400).json({ error: 'alias must be alphanumeric/underscore' });
    }

    const result = generateKeystore({ alias, password, commonName });

    return res.status(200).json({
      ok: true,
      keystoreBase64: result.keystoreBase64,
      filename: `${alias}.jks`,
      alias: result.alias,
      storePassword: result.storePassword,
      keyPassword: result.keyPassword,
      fingerprint: result.fingerprint,
      publicPem: result.publicPem,
      note: result.note,
      nextSteps: {
        step1: 'Is base64 ko decode karke keystore.jks file save karo',
        step2: 'GitHub repo → Settings → Secrets → ANDROID_KEYSTORE_BASE64 mein base64 paste karo',
        step3: 'ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS, ANDROID_KEY_PASSWORD bhi secrets mein add karo',
        step4: 'Password/keystore ko offline safe rakho — future updates ke liye same key chahiye'
      }
    });
  } catch (err) {
    console.error('keys error:', err);
    return res.status(500).json({ error: err.message });
  }
};
