exports.panel = c => async (path, method = 'GET', body) => {
  const r = await fetch(`${c.domain}/api/application${path}`, {
    method, signal: AbortSignal.timeout(8000),
    headers: { Authorization: `Bearer ${c.plta}`, Accept: 'application/json', 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body)
  }).catch(() => { throw new Error('Panel tidak bisa dihubungi. Mungkin mati, ganti di Pengaturan.'); });
  const text = await r.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { throw new Error(`Balasan panel tidak valid (HTTP ${r.status}). Cek domain.`); }
  if (!r.ok) throw new Error(data.errors?.map(e => e.detail).join(' ') || `HTTP ${r.status}`);
  return data;
};
