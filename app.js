// App start: restore an existing login session (loaded last)

(async () => {
  if (!configured) { showAuth(); return }
  const { data } = await db.auth.getSession();
  if (data.session) { currentUser = data.session.user; enterApp() } else { showAuth() }
  db.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') { currentUser = null; showAuth() }
    else if (session) currentUser = session.user;
  });
})();
