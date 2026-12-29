const crypto = require('crypto');
const { panel } = require('../lib/util');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Metode tidak diizinkan.' });

  const { username, paket, cfg = {}, tes } = req.body || {};
  let c;
  try {
    const domain = new URL(String(cfg.domain).trim()).origin;
    if (!domain.startsWith('https://') || !cfg.plta) throw 0;
    c = { domain, plta: String(cfg.plta).trim(), nest: +cfg.nest, egg: +cfg.egg, loc: +cfg.loc };
  } catch { return res.status(400).json({ error: 'Isi domain (https://) dan PLTA di Pengaturan.' }); }
  if (tes) {
    try { await panel(c)(`/nests/${c.nest}/eggs/${c.egg}`); return res.json({ ok: true }); }
    catch (e) { return res.status(502).json({ error: e.message }); }
  }
  const name = String(username || '').toLowerCase();
  if (!/^[a-z0-9]{3,20}$/.test(name)) return res.status(400).json({ error: 'Username 3-20 karakter, huruf dan angka saja.' });
  const isAdmin = paket === 'adp';
  if (!isAdmin && !/^([1-9]|10|unli)$/.test(paket)) return res.status(400).json({ error: 'Paket tidak dikenal.' });

  let userId, api;
  try {
    api = panel(c);
    // Ambil egg dulu supaya akun tidak terlanjur dibuat kalau konfigurasinya salah
    const egg = isAdmin ? null : (await api(`/nests/${c.nest}/eggs/${c.egg}?include=variables`)).attributes;
    const password = crypto.randomBytes(9).toString('base64url');
    const user = await api('/users', 'POST', {
      username: name, email: `${name}@tosky.id`, first_name: name, last_name: 'Tosky',
      password, root_admin: isAdmin
    });
    userId = user.attributes.id;

    if (!isAdmin) {
      const gb = paket === 'unli' ? 0 : Number(paket);
      const environment = {};
      for (const v of egg.relationships.variables.data) environment[v.attributes.env_variable] = v.attributes.default_value;
      await api('/servers', 'POST', {
        name: `${name}-${gb ? gb + 'gb' : 'unli'}`,
        user: userId,
        egg: c.egg,
        docker_image: egg.docker_image,
        startup: egg.startup,
        environment,
        limits: { memory: gb * 1024, swap: 0, disk: gb * 1024, io: 500, cpu: gb * 40 },
        feature_limits: { databases: 1, allocations: 1, backups: 1 },
        deploy: { locations: [c.loc], dedicated_ip: false, port_range: [] }
      });
    }
    res.json({ url: c.domain, username: name, password });
  } catch (e) {
    if (userId) await api(`/users/${userId}`, 'DELETE').catch(() => {});
    res.status(502).json({ error: e.message });
  }
};
