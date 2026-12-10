const { clearInputFolder, commitFiles } = require('../lib/github');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  try {
    const { zip, sessionId } = req.body || {};
    
    if (!sessionId) return res.status(400).json({ error: 'sessionId required' });
    if (!zip) return res.status(400).json({ error: 'zip data required' });

    const branchName = `build-${sessionId}`;
    
    // Purani files saaf karo
    await clearInputFolder(branchName);

    // ZIP file ko GitHub pe save karo
    const repoFiles = [{
        path: 'input/project.zip',
        content: zip,
        encoding: 'base64'
    }];

    const commitSha = await commitFiles(repoFiles, `Upload project zip for ${sessionId}`, branchName);

    return res.status(200).json({ 
        ok: true, 
        message: 'Zip uploaded successfully', 
        commitSha 
    });

  } catch (err) {
    console.error('upload error:', err);
    return res.status(500).json({ error: err.message });
  }
};
