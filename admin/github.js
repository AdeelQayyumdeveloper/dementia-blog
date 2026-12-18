// Reads and saves the site through GitHub's API. One publish is one commit.
const API = 'https://api.github.com';

export class GitHubError extends Error {}

export function github({ token, repo, branch }) {
  const call = async (path, body, method = body ? 'POST' : 'GET') => {
    let r;
    try {
      r = await fetch(`${API}/repos/${repo}${path}`, {
        method, cache: 'no-store', body: body && JSON.stringify(body),
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }
      });
    } catch { throw new GitHubError('GitHub could not be reached. Check your internet connection and try again.'); }
    if (r.ok) return r.json();
    const why = {
      401: 'GitHub did not accept this key. It may have expired. Create a new one and connect again.',
      403: 'This key is not allowed to do that. It needs “Contents: Read and write” for this repository.',
      404: 'GitHub could not find that repository or branch with this key. Check the names, and that the key covers this repository.',
      409: 'GitHub is busy with this repository. Wait a moment and publish again.',
      422: 'The site changed on GitHub after you opened the dashboard. Copy any text you need, reload the page, then make your change again.'
    }[r.status];
    throw Object.assign(new GitHubError(why || `GitHub returned an error (${r.status}). Try again in a moment.`), { status: r.status });
  };
  const text = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));
  let head, tree, paths;

  return {
    async load() {
      const ref = await call(`/git/ref/heads/${branch.split('/').map(encodeURIComponent).join('/')}`);
      head = ref.object.sha;
      tree = (await call(`/git/commits/${head}`)).tree.sha;
      const list = (await call(`/git/trees/${tree}?recursive=1`)).tree.filter(f => f.type === 'blob');
      paths = new Set(list.map(f => f.path));
      if (!paths.has('data/posts.json')) throw new GitHubError(`The “${branch}” branch does not have the new site yet. Merge the redesign first, or enter the branch that has it.`);
      const want = list.filter(f => /^(data\/(site|posts|doctors)\.json|content\/[^/]+\.html)$/.test(f.path));
      const files = await Promise.all(want.map(async f => [f.path, text((await call(`/git/blobs/${f.sha}`)).content)]));
      return Object.fromEntries(files);
    },
    // files: { path: text }, images: { path: base64 }
    async publish(files, images, message) {
      const now = (await call(`/git/ref/heads/${branch.split('/').map(encodeURIComponent).join('/')}`)).object.sha;
      if (now !== head) throw new GitHubError('The site changed on GitHub after you opened the dashboard. Copy any text you need, reload the page, then make your change again.');
      const entries = Object.entries(files).map(([path, content]) => ({ path, mode: '100644', type: 'blob', content }));
      for (const [path, content] of Object.entries(images)) entries.push({ path, mode: '100644', type: 'blob', sha: (await call('/git/blobs', { content, encoding: 'base64' })).sha });
      for (const path of paths) if (/^(posts|content)\/[^/]+\.html$/.test(path) && !(path in files)) entries.push({ path, mode: '100644', type: 'blob', sha: null });
      const t = await call('/git/trees', { base_tree: tree, tree: entries });
      const c = await call('/git/commits', { message, tree: t.sha, parents: [head] });
      await call(`/git/refs/heads/${branch.split('/').map(encodeURIComponent).join('/')}`, { sha: c.sha, force: false }, 'PATCH');
      head = c.sha; tree = t.sha;
      entries.forEach(e => (e.sha === null ? paths.delete(e.path) : paths.add(e.path)));
    }
  };
}
