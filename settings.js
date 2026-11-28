// Profile, password, backup/import, reset

async function saveProfile() {
  const name = document.getElementById('profileName').value.trim();
  if (!name) { toast('Name/number cannot be empty.'); return }
  const { data, error } = await db.auth.updateUser({ data: { name } });
  if (error) { toast(error.message); return }
  currentUser = data.user;
  document.getElementById('userDisplay').textContent = name;
  document.getElementById('userAvatar').textContent = name.charAt(0).toUpperCase();
  toast('Profile updated.');
}
async function changePassword() {
  const current = document.getElementById('currentPassword').value, newPass = document.getElementById('newPassword').value, confirmPass = document.getElementById('confirmPassword').value;
  if (newPass.length < 8) { toast('New password must be at least 8 characters.'); return }
  if (newPass !== confirmPass) { toast('New passwords do not match.'); return }
  const check = await db.auth.signInWithPassword({ email: currentUser.email, password: current });
  if (check.error) { toast('Current password is incorrect.'); return }
  const { error } = await db.auth.updateUser({ password: newPass });
  if (error) { toast(error.message); return }
  ['currentPassword', 'newPassword', 'confirmPassword'].forEach(id => document.getElementById(id).value = '');
  toast('Password updated successfully.');
}
function exportBackup() {
  const data = { app: 'SMS', version: 2, exportedAt: new Date().toISOString(), products, sales };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'sms-backup.json'; a.click(); URL.revokeObjectURL(a.href); toast('Backup downloaded.');
}
async function clearMyData() {
  const s = await db.from('sales').delete().gt('id', 0);
  if (s.error) throw s.error;
  const p = await db.from('products').delete().gt('id', 0);
  if (p.error) throw p.error;
}
function importBackup(event) {
  const file = event.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const data = JSON.parse(reader.result);
      if (data.app !== 'SMS' || !Array.isArray(data.products) || !Array.isArray(data.sales)) throw new Error('Invalid backup');
      if (!confirm('Import this backup? Current inventory and sales will be replaced.')) return;
      await clearMyData();
      const idMap = {};
      if (data.products.length) {
        const rows = data.products.map(p => ({ name: String(p.name), category: p.category || 'Uncategorized', price: Number(p.price) || 0, qty: Math.max(0, parseInt(p.qty) || 0), sold: Math.max(0, parseInt(p.sold) || 0) }));
        const { data: inserted, error } = await db.from('products').insert(rows).select('id');
        if (error) throw error;
        data.products.forEach((p, i) => idMap[p.id] = inserted[i].id);
      }
      if (data.sales.length) {
        const rows = data.sales.map(s => ({ tx_code: String(s.id), product_id: idMap[s.productId] ?? null, product_name: String(s.product), qty: Math.max(1, parseInt(s.qty) || 1), customer: s.customer || 'Walk-in', total: Number(s.total) || 0, created_at: s.date }));
        const { error } = await db.from('sales').insert(rows);
        if (error) throw error;
      }
      await refresh(); toast('Backup imported.');
    } catch (err) { toast('Import failed: ' + err.message); refresh() }
    finally { event.target.value = '' }
  }; reader.readAsText(file);
}
async function resetBusinessData() {
  if (!confirm('Permanently delete ALL inventory and sales data for EVERY account? This cannot be undone.')) return;
  try { await clearMyData(); await refresh(); toast('Inventory and sales data cleared.') }
  catch (err) { toast('Reset failed: ' + err.message) }
}
