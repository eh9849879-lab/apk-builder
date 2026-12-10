const { clearInputFolder, commitFiles } = require('../lib/github');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  try {
    const { files, zip, sessionId } = req.body || {};
    
    if (!sessionId) return res.status(400).json({ error: 'sessionId required' });

    const branchName = `build-${sessionId}`;
    
    // Purani files saaf karo
    await clearInputFolder(branchName);

    // 1. Agar naya frontend ZIP bhej raha hai
    if (zip) {
      const repoFiles = [{
          path: 'input/project.zip',
          content: zip,
          encoding: 'base64'
      }];
      const commitSha = await commitFiles(repoFiles, `Upload project zip for ${sessionId}`, branchName);
      return res.status(200).json({ ok: true, message: 'Zip uploaded', commitSha });
    }

    // 2. Agar purana frontend normal files bhej raha hai
    if (Array.isArray(files) && files.length > 0) {
      const repoFiles = files.map(f => ({
        path: `input/www/${f.path.replace(/^\/+/, '')}`,
        content: f.content || '',
        encoding: f.encoding || 'base64'
      }));
      const commitSha = await commitFiles(repoFiles, `Upload project files for ${sessionId}`, branchName);
      return res.status(200).json({ ok: true, message: 'Files uploaded', filesCount: files.length, commitSha });
    }

    return res.status(400).json({ error: 'No zip or files provided' });

  } catch (err) {
    console.error('upload error:', err);
    return res.status(500).json({ error: err.message });
  }
};
