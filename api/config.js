const { commitFiles } = require('../lib/github');

const PERMISSIONS = new Set([
  'INTERNET', 'CAMERA', 'RECORD_AUDIO', 'ACCESS_FINE_LOCATION',
  'ACCESS_COARSE_LOCATION', 'ACCESS_BACKGROUND_LOCATION',
  'READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE',
  'READ_CONTACTS', 'WRITE_CONTACTS', 'CALL_PHONE', 'SEND_SMS',
  'RECEIVE_SMS', 'READ_SMS', 'VIBRATE', 'WAKE_LOCK',
  'POST_NOTIFICATIONS', 'BLUETOOTH', 'BLUETOOTH_CONNECT',
  'ACCESS_NETWORK_STATE', 'READ_MEDIA_IMAGES', 'READ_MEDIA_VIDEO'
]);

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function validatePackageName(pkg) {
  // Android: at least two segments, alnum + underscore, starts with letter
  return /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(pkg);
}

module.exports = async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  try {
    const {
      appName,
      packageName,
      versionCode = 1,
      versionName = '1.0.0',
      icon,               // base64 (optional)
      permissions = []
    } = req.body || {};

    const errors = [];
    if (!appName || appName.trim().length < 1) errors.push('appName required');
    if (!packageName) errors.push('packageName required');
    else if (!validatePackageName(packageName)) {
      errors.push('Invalid packageName (e.g. com.example.myapp)');
    }
    if (!Number.isInteger(versionCode) || versionCode < 1) {
      errors.push('versionCode must be integer >= 1');
    }
    if (!/^\d+(\.\d+){0,3}$/.test(String(versionName))) {
      errors.push('versionName must be like 1.0.0');
    }
    const cleanPerms = permissions.filter(p => PERMISSIONS.has(p));
    const rejectedPerms = permissions.filter(p => !PERMISSIONS.has(p));

    if (errors.length) {
      return res.status(400).json({ error: errors.join('; '), rejectedPerms });
    }

    const config = {
      appName: appName.trim(),
      packageName,
      versionCode,
      versionName: String(versionName),
      permissions: cleanPerms,
      hasIcon: !!icon
    };

    const files = [
      {
        path: 'input/config.json',
        content: JSON.stringify(config, null, 2),
        encoding: 'utf-8'
      }
    ];

    if (icon) {
      // Validate icon is base64 PNG/JPEG
      const isPng = icon.startsWith('iVBOR');
      const isJpeg = icon.startsWith('/9j/');
      if (!isPng && !isJpeg) {
        return res.status(400).json({ error: 'Icon must be base64 PNG or JPEG' });
      }
      files.push({
        path: 'input/icon.png',
        content: icon,
        encoding: 'base64'
      });
    }

    const commitSha = await commitFiles(files, `Update config: ${appName}`);
    return res.status(200).json({
      ok: true,
      commitSha,
      config,
      rejectedPerms
    });
  } catch (err) {
    console.error('config error:', err);
    return res.status(500).json({ error: err.message });
  }
};
