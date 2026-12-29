function getCandidateCsvUrls(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return [];

  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol !== 'https:' ||
      parsed.hostname !== 'docs.google.com' ||
      !parsed.pathname.startsWith('/spreadsheets/')
    ) {
      return [];
    }

    const gidMatch = (parsed.hash + parsed.search).match(/gid=(\d+)/);
    const gid = gidMatch ? gidMatch[1] : null;
    const sheetName = parsed.searchParams.get('sheet')?.trim() || null;

    if (parsed.pathname.includes('/d/e/')) {
      const basePath = parsed.pathname
        .replace(/\/pubhtml$/, '/pub')
        .replace(/\/$/, '');
      const pubPath = basePath.endsWith('/pub') ? basePath : `${basePath}/pub`;

      const primary = new URL(parsed.origin + pubPath);
      primary.search = parsed.search;
      primary.searchParams.set('output', 'csv');

      const clean = new URL(parsed.origin + pubPath);
      clean.searchParams.set('output', 'csv');
      if (gid) clean.searchParams.set('gid', gid);

      return Array.from(new Set([primary.toString(), clean.toString()]));
    }

    const match = parsed.pathname.match(/\/spreadsheets\/d\/([^/]+)/);
    if (match && match[1]) {
      const sheetId = match[1];
      const gvizUrl = new URL(
        `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq`,
      );
      gvizUrl.searchParams.set('tqx', 'out:csv');
      if (sheetName) {
        gvizUrl.searchParams.set('sheet', sheetName);
      } else if (gid) {
        gvizUrl.searchParams.set('gid', gid);
      }

      if (sheetName) {
        return [gvizUrl.toString()];
      }

      const exportUrl = new URL(
        `https://docs.google.com/spreadsheets/d/${sheetId}/export`,
      );
      exportUrl.searchParams.set('format', 'csv');
      if (gid) exportUrl.searchParams.set('gid', gid);

      return [gvizUrl.toString(), exportUrl.toString()];
    }
  } catch {
    return [];
  }

  return [];
}

export default async function handler(req, res) {
  const reqUrl = new URL(req.url || '/', 'http://localhost');
  const queryUrl = reqUrl.searchParams.get('url')?.trim() || '';
  const envUrl = (process.env.SHEET_URL || process.env.VITE_SHEET_URL || '').trim();
  const rawTarget = queryUrl || envUrl;

  if (!rawTarget) {
    res.statusCode = 204;
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.end();
    return;
  }

  const candidates = getCandidateCsvUrls(rawTarget);
  if (candidates.length === 0) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Invalid Google Sheets URL' }));
    return;
  }

  const incomingToken = reqUrl.searchParams.get('t')?.trim() || '';
  const cacheToken = incomingToken || String(Math.floor(Date.now() / 300000));

  for (const candidate of candidates) {
    try {
      const target = new URL(candidate);
      target.searchParams.set('t', cacheToken);

      const upstream = await fetch(target.toString(), {
        cache: 'no-store',
        headers: {
          Accept: 'text/csv,text/plain;q=0.9,*/*;q=0.8',
          'Cache-Control': 'no-cache',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(10000),
      });

      if (!upstream.ok) continue;

      const text = await upstream.text();
      const head = text.trimStart().slice(0, 120).toLowerCase();
      if (head.startsWith('<!doctype') || head.startsWith('<html')) {
        continue;
      }

      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, max-age=0');
      res.end(text);
      return;
    } catch {
      // Try next candidate
    }
  }

  res.statusCode = 502;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.end(JSON.stringify({ error: 'Unable to fetch public CSV from Google Sheets' }));
}
