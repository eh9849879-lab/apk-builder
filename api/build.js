const { triggerWorkflow } = require('../lib/github');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  try {
    const { buildType = 'apk', sessionId } = req.body || {};
    if (!sessionId) return res.status(400).json({ error: 'sessionId required' });

    const branchName = `build-${sessionId}`;

    // GitHub Action ko trigger karo us specific branch ke liye
    await triggerWorkflow({
      build_type: buildType,
      run_id: sessionId,
      branch: branchName
    });

    return res.status(200).json({ ok: true, runId: sessionId, branch: branchName });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
