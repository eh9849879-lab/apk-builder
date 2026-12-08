const { commitFiles } = require('../lib/github');

const PERMISSIONS = new Set([
  'INTERNET', 'CAMERA', 'RECORD_AUDIO', 'ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION',
  'READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE', 'READ_CONTACTS', 'CALL_PHONE',
  'VIBRATE', 'POST_NOTIFICATIONS'
]);

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  try {
    const { appName, packageName, versionCode = 1, versionName = '1.0.0', icon, permissions = [], sessionId } = req.body || {};
    
    if (!sessionId) return res.status(400).json({ error: 'sessionId required' });
    if (!appName || !packageName) return res.status(400).json({ error: 'appName and packageName required' });

    const cleanPerms = permissions.filter(p => PERMISSIONS.has(p));
    const config = { appName, packageName, versionCode, versionName, permissions: cleanPerms };

    const files = [
      { path: 'input/config.json', content: JSON.stringify(config, null, 2), encoding: 'utf-8' }
    ];

    if (icon) {
      files.push({ path: 'input/icon.png', content: icon, encoding: 'base64' });
    }

    const branchName = `build-${sessionId}`;
    const commitSha = await commitFiles(files, `Config for ${appName}`, branchName);

    return res.status(200).json({ ok: true, commitSha, config });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
