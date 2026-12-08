const { triggerWorkflow, getLatestRun } = require('../lib/github');

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function makeRunId() {
  return 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

module.exports = async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  try {
    const { buildType = 'apk' } = req.body || {};
    if (!['apk', 'aab'].includes(buildType)) {
      return res.status(400).json({ error: 'buildType must be apk or aab' });
    }

    const runId = makeRunId();

    await triggerWorkflow({
      build_type: buildType,
      run_id: runId
    });

    // GitHub dispatch is async — grab latest run as best-effort
    await new Promise(r => setTimeout(r, 2500));
    const latest = await getLatestRun().catch(() => null);

    return res.status(200).json({
      ok: true,
      runId,
      buildType,
      githubRunId: latest?.id || null,
      githubRunUrl: latest?.html_url || null,
      message: 'Build dispatched. Poll /api/status/{runId}.'
    });
  } catch (err) {
    console.error('build error:', err);
    return res.status(500).json({ error: err.message });
  }
};
