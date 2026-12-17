(() => {
  const form = document.getElementById("admin-login-form");
  if (!form) return;

  const message = document.getElementById("admin-message");
  const submit = document.getElementById("admin-submit");
  const setMessage = (text) => { message.textContent = text; };
  const clientReady = window.supabase && window.SUPABASE_URL && window.SUPABASE_PUBLISHABLE_KEY;

  if (!clientReady) {
    setMessage("Admin login could not initialize. Please refresh this page.");
    submit.disabled = true;
    return;
  }

  const supabase = window.supabase.createClient(
    window.SUPABASE_URL,
    window.SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
  );

  async function verifyAdmin(session) {
    if (!session) return false;
    const { data, error } = await supabase.rpc("is_admin");
    if (error) {
      console.error("Admin verification failed:", error);
      return false;
    }
    return data === true;
  }

  async function redirectIfAdmin() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const allowed = await verifyAdmin(session);
    if (allowed) window.location.replace("admin-dashboard.html");
    else {
      await supabase.auth.signOut();
      setMessage("This account does not have administrator access.");
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    submit.disabled = true;
    setMessage("Signing in securely…");
    const email = document.getElementById("admin-email").value.trim();
    const password = document.getElementById("admin-password").value;
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setMessage("Sign-in failed. Please check your email and password.");
      submit.disabled = false;
      return;
    }

    const allowed = await verifyAdmin(data.session);
    if (!allowed) {
      await supabase.auth.signOut();
      setMessage("This account is not authorized as the portfolio administrator.");
      submit.disabled = false;
      return;
    }

    setMessage("Access verified. Opening dashboard…");
    window.location.replace("admin-dashboard.html");
  });

  redirectIfAdmin();
})();
