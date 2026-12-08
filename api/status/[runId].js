const { getReleaseByTag, getLatestRuns } = require('../../lib/github');

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
}

module.exports = async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });

  const { runId } = req.query;
  if (!runId) return res.status(400).json({ error: 'runId required' });

  try {
    // 1. If release exists → success
    const tag = `build-${runId}`;
    const release = await getReleaseByTag(tag).catch(() => null);

    if (release) {
      const assets = (release.assets || []).map(a => ({
        name: a.name,
        size: a.size,
        downloadUrl: a.browser_download_url
      }));
      return res.status(200).json({
        runId,
        status: 'success',
        tag,
        releaseUrl: release.html_url,
        assets,
        completedAt: release.published_at
      });
    }

    // 2. Otherwise, look at latest workflow runs
    const runs = await getLatestRuns(5);
    const workflowRuns = runs.workflow_runs || [];

    // Best-effort match: check display_title / inputs
    const matching = workflowRuns.find(r =>
      (r.display_title || '').includes(runId) ||
      (r.name || '').includes(runId)
    ) || workflowRuns[0];

    if (!matching) {
      return res.status(200).json({
        runId,
        status: 'queued',
        message: 'Workflow not started yet'
      });
    }

    let status = 'building';
    if (matching.status === 'queued') status = 'queued';
    else if (matching.status === 'in_progress') status = 'building';
    else if (matching.status === 'completed') {
      status = matching.conclusion === 'success' ? 'success' : 'failed';
    }

    return res.status(200).json({
      runId,
      status,
      githubRunId: matching.id,
      githubRunUrl: matching.html_url,
      conclusion: matching.conclusion,
      startedAt: matching.run_started_at,
      updatedAt: matching.updated_at
    });
  } catch (err) {
    console.error('status error:', err);
    return res.status(500).json({ error: err.message });
  }
};
