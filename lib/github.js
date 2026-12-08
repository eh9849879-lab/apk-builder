const OWNER = process.env.GITHUB_OWNER;
const REPO = process.env.GITHUB_REPO;
const BRANCH = process.env.GITHUB_BRANCH || 'main';
const TOKEN = process.env.GITHUB_TOKEN;

if (!OWNER || !REPO || !TOKEN) {
  console.error('Missing env: GITHUB_OWNER / GITHUB_REPO / GITHUB_TOKEN');
}

async function gh(path, options = {}) {
  const url = path.startsWith('http')
    ? path
    : `https://api.github.com${path}`;

  const res = await fetch(url, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${TOKEN}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });

  const text = await res.text();
  let data;
  try { data = text ? JSON.parse(text) : {}; }
  catch { data = { raw: text }; }

  if (!res.ok) {
    const msg = data.message || text || `GitHub API ${res.status}`;
    throw new Error(`GitHub API ${res.status}: ${msg}`);
  }
  return data;
}

// Get current branch head SHA
async function getBranchHead() {
  const ref = await gh(`/repos/${OWNER}/${REPO}/git/ref/heads/${BRANCH}`);
  return ref.object.sha;
}

// Get full tree of a commit
async function getTree(sha) {
  return gh(`/repos/${OWNER}/${REPO}/git/trees/${sha}?recursive=1`);
}

// Create a blob for a file (base64 or utf-8)
async function createBlob(content, encoding = 'base64') {
  return gh(`/repos/${OWNER}/${REPO}/git/blobs`, {
    method: 'POST',
    body: JSON.stringify({ content, encoding })
  });
}

// Create a tree from blobs
async function createTree(baseTreeSha, treeEntries) {
  return gh(`/repos/${OWNER}/${REPO}/git/trees`, {
    method: 'POST',
    body: JSON.stringify({
      base_tree: baseTreeSha,
      tree: treeEntries
    })
  });
}

// Create commit
async function createCommit(message, treeSha, parentSha) {
  return gh(`/repos/${OWNER}/${REPO}/git/commits`, {
    method: 'POST',
    body: JSON.stringify({
      message,
      tree: treeSha,
      parents: [parentSha]
    })
  });
}

// Update branch ref to new commit
async function updateRef(commitSha) {
  return gh(`/repos/${OWNER}/${REPO}/git/refs/heads/${BRANCH}`, {
    method: 'PATCH',
    body: JSON.stringify({ sha: commitSha, force: false })
  });
}

// Commit multiple files atomically
// files: [{ path: 'input/www/index.html', content: 'base64...', encoding: 'base64' }]
async function commitFiles(files, message = 'Update project files') {
  const parentSha = await getBranchHead();
  const parentCommit = await gh(`/repos/${OWNER}/${REPO}/git/commits/${parentSha}`);
  const baseTreeSha = parentCommit.tree.sha;

  // Create blobs in parallel
  const blobShas = await Promise.all(
    files.map(f => createBlob(f.content, f.encoding || 'utf-8'))
  );

  const treeEntries = files.map((f, i) => ({
    path: f.path,
    mode: '100644',
    type: 'blob',
    sha: blobShas[i].sha
  }));

  const tree = await createTree(baseTreeSha, treeEntries);
  const commit = await createCommit(message, tree.sha, parentSha);
  await updateRef(commit.sha);
  return commit.sha;
}

// Delete a folder's files (used to clean input/www before new upload)
async function deleteInputFolder() {
  const parentSha = await getBranchHead();
  const parentCommit = await gh(`/repos/${OWNER}/${REPO}/git/commits/${parentSha}`);
  const tree = await getTree(parentSha);

  const inputFiles = (tree.tree || []).filter(
    t => t.type === 'blob' && t.path.startsWith('input/www/')
  );
  if (inputFiles.length === 0) return parentSha;

  const treeEntries = inputFiles.map(f => ({
    path: f.path,
    mode: '100644',
    type: 'blob',
    sha: null  // null deletes the file
  }));

  const newTree = await createTree(parentCommit.tree.sha, treeEntries);
  const commit = await createCommit('Clear input/www', newTree.sha, parentSha);
  await updateRef(commit.sha);
  return commit.sha;
}

// Trigger workflow
async function triggerWorkflow(inputs) {
  return gh(
    `/repos/${OWNER}/${REPO}/actions/workflows/build.yml/dispatches`,
    {
      method: 'POST',
      body: JSON.stringify({ ref: BRANCH, inputs })
    }
  );
}

// Get workflow runs (latest first)
async function getLatestRuns(perPage = 5) {
  return gh(
    `/repos/${OWNER}/${REPO}/actions/workflows/build.yml/runs?per_page=${perPage}`
  );
}

// Get release by tag
async function getReleaseByTag(tag) {
  try {
    return await gh(`/repos/${OWNER}/${REPO}/releases/tags/${tag}`);
  } catch (e) {
    if (e.message.includes('404')) return null;
    throw e;
  }
}

// Get latest workflow run (used to find the run that was just dispatched)
async function getLatestRun() {
  const runs = await getLatestRuns(1);
  return runs.workflow_runs?.[0] || null;
}

module.exports = {
  commitFiles,
  deleteInputFolder,
  triggerWorkflow,
  getLatestRun,
  getLatestRuns,
  getReleaseByTag,
  getBranchHead
};
