const OWNER = process.env.GITHUB_OWNER;
const REPO = process.env.GITHUB_REPO;
const MAIN_BRANCH = process.env.GITHUB_BRANCH || 'main';
const TOKEN = process.env.GITHUB_TOKEN;

async function gh(path, options = {}) {
  const url = path.startsWith('http') ? path : `https://api.github.com${path}`;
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
  try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${data.message || text}`);
  return data;
}

async function getBranchHead(branchName) {
  const ref = await gh(`/repos/${OWNER}/${REPO}/git/ref/heads/${branchName}`);
  return ref.object.sha;
}

async function getTree(sha) {
  return gh(`/repos/${OWNER}/${REPO}/git/trees/${sha}?recursive=1`);
}

async function createBlob(content, encoding = 'base64') {
  return gh(`/repos/${OWNER}/${REPO}/git/blobs`, {
    method: 'POST',
    body: JSON.stringify({ content, encoding })
  });
}

async function createTree(baseTreeSha, treeEntries) {
  return gh(`/repos/${OWNER}/${REPO}/git/trees`, {
    method: 'POST',
    body: JSON.stringify({ base_tree: baseTreeSha, tree: treeEntries })
  });
}

async function createCommit(message, treeSha, parentSha) {
  return gh(`/repos/${OWNER}/${REPO}/git/commits`, {
    method: 'POST',
    body: JSON.stringify({ message, tree: treeSha, parents: [parentSha] })
  });
}

// Nayi branch banaye ya existing use kare
async function ensureBranch(branchName) {
  try {
    const ref = await gh(`/repos/${OWNER}/${REPO}/git/ref/heads/${branchName}`);
    return ref.object.sha;
  } catch (e) {
    // Agar branch nahi mili (404), toh main se nayi banayenge
    if (e.message.includes('404')) {
      const mainSha = await getBranchHead(MAIN_BRANCH);
      await gh(`/repos/${OWNER}/${REPO}/git/refs`, {
        method: 'POST',
        body: JSON.stringify({ ref: `refs/heads/${branchName}`, sha: mainSha })
      });
      return mainSha;
    }
    throw e;
  }
}

// Kisi specific branch me files commit kare
async function commitFiles(files, message, branchName) {
  const parentSha = await ensureBranch(branchName);
  const parentCommit = await gh(`/repos/${OWNER}/${REPO}/git/commits/${parentSha}`);
  const baseTreeSha = parentCommit.tree.sha;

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
  
  await gh(`/repos/${OWNER}/${REPO}/git/refs/heads/${branchName}`, {
    method: 'PATCH',
    body: JSON.stringify({ sha: commit.sha, force: true })
  });
  return commit.sha;
}

// Purani files delete kare (input/www)
async function deleteInputFolder(branchName) {
  const parentSha = await ensureBranch(branchName);
  const parentCommit = await gh(`/repos/${OWNER}/${REPO}/git/commits/${parentSha}`);
  const tree = await getTree(parentSha);

  const inputFiles = (tree.tree || []).filter(
    t => t.type === 'blob' && t.path.startsWith('input/www/')
  );
  if (inputFiles.length === 0) return parentSha;

  const treeEntries = inputFiles.map(f => ({
    path: f.path, mode: '100644', type: 'blob', sha: null
  }));

  const newTree = await createTree(parentCommit.tree.sha, treeEntries);
  const commit = await createCommit('Clear input/www', newTree.sha, parentSha);
  
  await gh(`/repos/${OWNER}/${REPO}/git/refs/heads/${branchName}`, {
    method: 'PATCH',
    body: JSON.stringify({ sha: commit.sha, force: true })
  });
  return commit.sha;
}

async function triggerWorkflow(inputs) {
  return gh(`/repos/${OWNER}/${REPO}/actions/workflows/build.yml/dispatches`, {
    method: 'POST',
    body: JSON.stringify({ ref: inputs.branch, inputs: { build_type: inputs.build_type, run_id: inputs.run_id } })
  });
}

async function getReleaseByTag(tag) {
  try {
    return await gh(`/repos/${OWNER}/${REPO}/releases/tags/${tag}`);
  } catch (e) {
    if (e.message.includes('404')) return null;
    throw e;
  }
}

async function getLatestRun() {
  const runs = await gh(`/repos/${OWNER}/${REPO}/actions/workflows/build.yml/runs?per_page=1`);
  return runs.workflow_runs?.[0] || null;
}

module.exports = {
  commitFiles, deleteInputFolder, triggerWorkflow, getLatestRun, getReleaseByTag, getBranchHead
};
