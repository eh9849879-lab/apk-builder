const { getReleaseByTag } = require('../../lib/github');

const OWNER = process.env.GITHUB_OWNER;
const REPO = process.env.GITHUB_REPO;
const TOKEN = process.env.GITHUB_TOKEN;

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
}

module.exports = async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });

  const { runId } = req.query;
  const { type = 'apk' } = req.query;
  if (!runId) return res.status(400).json({ error: 'runId required' });

  try {
    const tag = `build-${runId}`;
    const release = await getReleaseByTag(tag).catch(() => null);
    if (!release) {
      return res.status(404).json({
        error: 'Release not ready yet. Poll /api/status first.'
      });
    }

    const ext = type === 'aab' ? '.aab' : '.apk';
    const asset = (release.assets || []).find(a =>
      a.name.toLowerCase().endsWith(ext)
    );
    if (!asset) {
      return res.status(404).json({
        error: `No ${ext} asset in release. Try type=${type === 'apk' ? 'aab' : 'apk'}`
      });
    }

    // Get a signed temporary download URL via GitHub API (302 → S3)
    const apiUrl = `https://api.github.com/repos/${OWNER}/${REPO}/releases/assets/${asset.id}`;
    const r = await fetch(apiUrl, {
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        Accept: 'application/octet-stream'
      },
      redirect: 'manual'
    });

    const location = r.headers.get('location');
    if (!location) {
      return res.status(500).json({ error: 'Could not get signed download URL' });
    }

    // 302 → browser downloads directly from GitHub S3 (no Vercel bandwidth)
    return res.redirect(302, location);
  } catch (err) {
    console.error('download error:', err);
    return res.status(500).json({ error: err.message });
  }
};
