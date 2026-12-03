export interface Env {
  GITHUB_TOKEN: string;
  GITHUB_OWNER: string;
  GITHUB_REPO: string;
  GITHUB_BRANCH: string;
  GITHUB_WORKFLOW: string;
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS
    }
  });
}

function ghHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'korx-web2apk-worker/1.0',
    'X-GitHub-Api-Version': '2022-11-28'
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/api/health' && request.method === 'GET') {
      return jsonResponse({
        ok: true,
        repo: `${env.GITHUB_OWNER}/${env.GITHUB_REPO}`,
        configured: Boolean(env.GITHUB_TOKEN)
      });
    }

    if (!env.GITHUB_TOKEN) {
      return jsonResponse({ error: 'GITHUB_TOKEN secret is not configured on Worker.' }, 500);
    }

    const baseApi = `https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}`;

    // 1. تشغيل بناء جديد على GitHub Actions
    if (path === '/api/dispatch' && request.method === 'POST') {
      try {
        const body = (await request.json()) as { inputs?: Record<string, string> };
        const inputs = body?.inputs || {};

        const ghRes = await fetch(
          `${baseApi}/actions/workflows/${env.GITHUB_WORKFLOW}/dispatches`,
          {
            method: 'POST',
            headers: {
              ...ghHeaders(env.GITHUB_TOKEN),
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              ref: env.GITHUB_BRANCH || 'main',
              inputs
            })
          }
        );

        if (!ghRes.ok) {
          const errText = await ghRes.text();
          return jsonResponse(
            { error: `GitHub dispatch failed (${ghRes.status})`, details: errText },
            ghRes.status
          );
        }

        return jsonResponse({ ok: true, jobId: inputs.job_id || '' }, 202);
      } catch (err) {
        return jsonResponse({ error: err instanceof Error ? err.message : String(err) }, 400);
      }
    }

    // 2. جلب حالة التشغيل والـ Artifacts
    const runMatch = path.match(/^\/api\/runs\/([^/]+)$/);
    if (runMatch && request.method === 'GET') {
      const runIdParam = url.searchParams.get('runId');
      const dispatchedAt = Number(url.searchParams.get('dispatchedAt') || '0');

      interface WorkflowRun {
        id: number;
        html_url: string;
        status: string;
        conclusion: string | null;
        created_at: string;
      }

      let run: WorkflowRun | null = null;

      if (runIdParam) {
        const r = await fetch(`${baseApi}/actions/runs/${runIdParam}`, {
          headers: ghHeaders(env.GITHUB_TOKEN)
        });
        if (r.ok) {
          run = (await r.json()) as WorkflowRun;
        }
      } else {
        const listRes = await fetch(
          `${baseApi}/actions/workflows/${env.GITHUB_WORKFLOW}/runs?event=workflow_dispatch&per_page=10`,
          { headers: ghHeaders(env.GITHUB_TOKEN) }
        );
        if (!listRes.ok) {
          return jsonResponse({ error: `Failed to list runs (${listRes.status})` }, listRes.status);
        }
        const listData = (await listRes.json()) as { workflow_runs?: WorkflowRun[] };
        run =
          (listData.workflow_runs || []).find(
            (r) => new Date(r.created_at).getTime() >= dispatchedAt - 15000
          ) || null;
      }

      if (!run) {
        return jsonResponse({ status: 'searching', runId: null, artifacts: [] });
      }

      let artifacts: Array<{ id: number; name: string; size_in_bytes: number }> = [];
      if (run.status === 'completed' && run.conclusion === 'success') {
        const artRes = await fetch(`${baseApi}/actions/runs/${run.id}/artifacts`, {
          headers: ghHeaders(env.GITHUB_TOKEN)
        });
        if (artRes.ok) {
          const artData = (await artRes.json()) as {
            artifacts?: Array<{ id: number; name: string; size_in_bytes: number }>;
          };
          artifacts = artData.artifacts || [];
        }
      }

      return jsonResponse({
        runId: run.id,
        htmlUrl: run.html_url,
        status: run.status,
        conclusion: run.conclusion,
        artifacts
      });
    }

    // 3. تمرير تحميل الـ Artifact للزائر بدون كشف التوكن
    const dlMatch = path.match(/^\/api\/artifacts\/(\d+)\/download$/);
    if (dlMatch && request.method === 'GET') {
      const artifactId = dlMatch[1];
      const name = (url.searchParams.get('name') || `build-${artifactId}`).replace(/[^a-zA-Z0-9._-]/g, '_');

      const ghRes = await fetch(`${baseApi}/actions/artifacts/${artifactId}/zip`, {
        headers: ghHeaders(env.GITHUB_TOKEN),
        redirect: 'follow'
      });

      if (!ghRes.ok || !ghRes.body) {
        return jsonResponse({ error: `Artifact download failed (${ghRes.status})` }, ghRes.status || 502);
      }

      return new Response(ghRes.body, {
        status: 200,
        headers: {
          'Content-Type': 'application/zip',
          'Content-Disposition': `attachment; filename="${name}.zip"`,
          ...CORS_HEADERS
        }
      });
    }

    return jsonResponse({ error: 'Not Found' }, 404);
  }
};
