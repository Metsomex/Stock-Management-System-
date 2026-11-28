// Log in, create account, log out (Supabase Auth)

function togglePassword(id, button) {
  const field = document.getElementById(id);
  const showing = field.type === 'password';
  field.type = showing ? 'text' : 'password';
  button.textContent = showing ? 'Hide' : 'Show';
  button.setAttribute('aria-label', showing ? 'Hide password' : 'Show password');
}
function setAuthMode(mode) {
  authMode = mode;
  const creating = mode === 'create';
  document.getElementById('authNameField').hidden = !creating;
  document.getElementById('authDescription').textContent = creating ? 'Create your account to access SMS.' : 'Log in to manage your inventory and sales.';
  document.getElementById('authSubmit').textContent = creating ? 'Create Account' : 'Log In';
  document.getElementById('authPassword').autocomplete = creating ? 'new-password' : 'current-password';
  document.getElementById('authSwitchText').textContent = creating ? 'Already have an account?' : 'No account yet?';
  document.getElementById('authSwitch').textContent = creating ? 'Log In' : 'Create Account';
  document.getElementById('authError').textContent = configured ? '' : 'Supabase is not set up yet. Paste your Project URL and key in js/config.js.';
}
function showAuth() {
  document.getElementById('mainApp').style.display = 'none';
  document.getElementById('authScreen').style.display = 'flex';
  setAuthMode(authMode);
}
async function enterApp() {
  document.getElementById('authScreen').style.display = 'none';
  document.getElementById('mainApp').style.display = 'grid';
  const name = displayName();
  document.getElementById('userDisplay').textContent = name;
  document.getElementById('userAvatar').textContent = name.trim().charAt(0).toUpperCase();
  document.getElementById('profileName').value = currentUser?.user_metadata?.name || '';
  try { await loadData(); await seedSampleProductsOnce() } catch (err) { toast('Could not load data: ' + err.message) }
  renderAll();
}
document.getElementById('authForm').addEventListener('submit', async e => {
  e.preventDefault();
  const name = document.getElementById('authName').value.trim();
  const email = document.getElementById('authEmail').value.trim();
  const password = document.getElementById('authPassword').value;
  const error = document.getElementById('authError');
  const submit = document.getElementById('authSubmit');
  error.textContent = '';
  if (!configured) { error.textContent = 'Supabase is not set up yet. Paste your Project URL and key in js/config.js.'; return }
  if (authMode === 'create' && !name) { error.textContent = 'Please enter your name or number.'; return }
  if (!email) { error.textContent = 'Please enter your email.'; return }
  if (password.length < 8) { error.textContent = 'Use a password with at least 8 characters.'; return }
  submit.disabled = true; submit.textContent = 'Please wait...';
  try {
    if (authMode === 'create') {
      const { data, error: err } = await db.auth.signUp({ email, password, options: { data: { name } } });
      if (err) throw err;
      if (!data.session) {
        setAuthMode('login');
        error.style.color = '#08764e';
        error.textContent = 'Account created! Check your email to confirm it, then log in.';
        return;
      }
      currentUser = data.user;
    } else {
      const { data, error: err } = await db.auth.signInWithPassword({ email, password });
      if (err) throw err;
      currentUser = data.user;
    }
    document.getElementById('authForm').reset();
    document.getElementById('authPassword').type = 'password';
    document.getElementById('toggleAuthPassword').textContent = 'Show';
    await enterApp();
  } catch (err) {
    error.style.color = '';
    error.textContent = err.message === 'Invalid login credentials' ? 'Incorrect email or password.' : err.message;
  } finally {
    submit.disabled = false; submit.textContent = authMode === 'create' ? 'Create Account' : 'Log In';
  }
});
async function logout() {
  await db.auth.signOut();
  currentUser = null; products = []; sales = [];
  showAuth();
}
