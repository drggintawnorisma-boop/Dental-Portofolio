(() => {
  const loading = document.getElementById("dashboard-loading");
  const content = document.getElementById("dashboard-content");
  const logout = document.getElementById("admin-logout");
  const showLogin = async () => {
    if (window.supabaseClient) await window.supabaseClient.auth.signOut();
    window.location.replace("admin.html");
  };

  if (!window.supabase || !window.SUPABASE_URL || !window.SUPABASE_PUBLISHABLE_KEY) {
    loading.textContent = "Unable to initialize secure admin access. Please return to the login page.";
    return;
  }

  const supabase = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });

  async function init() {
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !session) {
      window.location.replace("admin.html");
      return;
    }
    const { data: allowed, error } = await supabase.rpc("is_admin");
    if (error || allowed !== true) {
      await supabase.auth.signOut();
      window.location.replace("admin.html");
      return;
    }
    document.getElementById("admin-identity").textContent = session.user.email || "Administrator";
    loading.hidden = true;
    content.hidden = false;
  }

  logout.addEventListener("click", async () => {
    logout.disabled = true;
    await supabase.auth.signOut();
    window.location.replace("admin.html");
  });

  supabase.auth.onAuthStateChange((_event, session) => {
    if (!session) window.location.replace("admin.html");
  });
  init();
})();