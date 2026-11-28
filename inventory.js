// Products (add / edit / delete) and recording sales

function openProductModal(id = null) { let p = products.find(x => x.id === id); document.getElementById('modalTitle').textContent = p ? 'Edit Product' : 'Add Product'; document.getElementById('editId').value = p?.id || ''; document.getElementById('pName').value = p?.name || ''; document.getElementById('pCategory').value = p?.category || ''; document.getElementById('pPrice').value = p?.price ?? ''; document.getElementById('pQty').value = p?.qty ?? ''; document.getElementById('productModal').classList.add('show') }
function closeProductModal() { document.getElementById('productModal').classList.remove('show') }
async function saveProduct() {
  let id = Number(document.getElementById('editId').value), name = document.getElementById('pName').value.trim(), category = document.getElementById('pCategory').value.trim() || 'Uncategorized', price = Number(document.getElementById('pPrice').value), qty = Number(document.getElementById('pQty').value);
  if (!name || document.getElementById('pPrice').value === '' || document.getElementById('pQty').value === '' || !Number.isFinite(price) || price < 0 || !Number.isInteger(qty) || qty < 0) { toast('Please enter valid product details.'); return }
  const { error } = id
    ? await db.from('products').update({ name, category, price, qty }).eq('id', id)
    : await db.from('products').insert({ name, category, price, qty });
  if (error) { toast('Save failed: ' + error.message); return }
  closeProductModal(); await refresh(); toast(id ? 'Product updated.' : 'Product added successfully.');
}
async function deleteProduct(id) {
  let p = products.find(x => x.id === id); if (!p) return;
  if (!confirm('Delete ' + p.name + ' from inventory?')) return;
  const { error } = await db.from('products').delete().eq('id', id);
  if (error) { toast('Delete failed: ' + error.message); return }
  await refresh(); toast('Product deleted.');
}
async function recordSale() {
  let p = products.find(x => x.id === Number(document.getElementById('saleProduct').value)), q = Number(document.getElementById('saleQty').value);
  if (!p) { toast('Please add a product with available stock.'); return }
  if (!Number.isInteger(q) || q < 1) { toast('Enter a valid quantity.'); return }
  if (q > p.qty) { toast('Not enough stock available.'); return }
  // Stock deduction + sale record happen together inside the database (record_sale function)
  const { error } = await db.rpc('record_sale', { p_product_id: p.id, p_qty: q, p_customer: document.getElementById('saleCustomer').value.trim() });
  if (error) { toast(error.message); await refresh(); return }
  document.getElementById('saleQty').value = 1; document.getElementById('saleCustomer').value = '';
  await refresh(); toast('Sale recorded. Inventory updated!');
}
