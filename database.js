// Shared app state, helpers, and loading data from Supabase

let authMode = 'login';
let currentUser = null;
let products = [];
let sales = [];

const SAMPLE_PRODUCTS = [
  { name: 'Bottled Water', category: 'Beverages', price: 15, qty: 40 },
  { name: 'Instant Noodles', category: 'Grocery', price: 18, qty: 25 },
  { name: 'Bath Soap', category: 'Personal Care', price: 32, qty: 4 },
  { name: 'Notebook', category: 'School Supplies', price: 28, qty: 18 },
  { name: 'Potato Chips', category: 'Snacks', price: 12, qty: 3 }
];

const money = n => '₱' + Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const safe = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function toast(msg) { let t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2600) }
function displayName() { return currentUser?.user_metadata?.name || currentUser?.email || 'User' }

// ---------------- DATABASE: LOAD ----------------
async function loadData() {
  const [p, s] = await Promise.all([
    db.from('products').select('*').order('created_at', { ascending: false }),
    db.from('sales').select('*').order('created_at', { ascending: false })
  ]);
  if (p.error) throw p.error;
  if (s.error) throw s.error;
  products = p.data.map(r => ({ id: r.id, name: r.name, category: r.category, price: Number(r.price), qty: r.qty, sold: r.sold }));
  sales = s.data.map(r => ({ id: r.tx_code, date: r.created_at, product: r.product_name, productId: r.product_id, qty: r.qty, customer: r.customer, total: Number(r.total) }));
}
async function refresh() {
  try { await loadData(); renderAll() }
  catch (err) { toast('Could not load data: ' + err.message) }
}
// If the shared store is completely empty, add the 5 sample products once.
async function seedSampleProductsOnce() {
  if (products.length || sales.length || currentUser?.user_metadata?.seeded) return;
  const { error } = await db.from('products').insert(SAMPLE_PRODUCTS);
  if (!error) { await db.auth.updateUser({ data: { seeded: true } }); await loadData() }
}
