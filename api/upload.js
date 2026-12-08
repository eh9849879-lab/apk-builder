const { commitFiles, deleteInputFolder } = require('../lib/github');

const MAX_FILES = 300;
const MAX_TOTAL_BYTES = 40 * 1024 * 1024; // 40 MB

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
    const { files } = req.body || {};
    if (!Array.isArray(files) || files.length === 0) {
      return res.status(400).json({ error: 'files[] array required' });
    }
    if (files.length > MAX_FILES) {
      return res.status(400).json({ error: `Max ${MAX_FILES} files per upload` });
    }

    let totalBytes = 0;
    for (const f of files) {
      if (!f.path || typeof f.path !== 'string') {
        return res.status(400).json({ error: 'Each file needs a path' });
      }
      if (!f.content) {
        return res.status(400).json({ error: `Empty content: ${f.path}` });
      }
      totalBytes += Math.ceil((f.content.length * 3) / 4);
    }
    if (totalBytes > MAX_TOTAL_BYTES) {
      return res.status(413).json({
        error: `Total size ${(totalBytes / 1024 / 1024).toFixed(1)}MB exceeds 40MB`
      });
    }

    // Clear old www/ files
    await deleteInputFolder();

    // Map to input/www/ prefix
    const repoFiles = files.map(f => ({
      path: `input/www/${f.path.replace(/^\/+/, '')}`,
      content: f.content,
      encoding: f.encoding || 'base64'
    }));

    const commitSha = await commitFiles(
      repoFiles,
      `Upload project: ${files.length} files`
    );

    return res.status(200).json({
      ok: true,
      commitSha,
      filesCount: files.length,
      totalBytes
    });
  } catch (err) {
    console.error('upload error:', err);
    return res.status(500).json({ error: err.message });
  }
};
