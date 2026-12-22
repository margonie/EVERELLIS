// =====================================
// EVERELLIS PAGE AUTHENTICATION GUARD
// =====================================
document.body.classList.add("auth-checking");
(async function protectPage() {
  const showPage = () => {
    document.body.classList.remove("auth-checking");
  };

  const redirectToLogin = () => {
    window.location.replace("account.html?auth=required");
  };

  try {
    const client = window.supabaseClient;

    if (!client) {
      throw new Error("Supabase client олдсонгүй.");
    }

    // Supabase-ийн хадгалсан сессийг шалгах
    const {
      data: { session },
      error: sessionError,
    } = await client.auth.getSession();

    if (sessionError) throw sessionError;

    if (!session) {
      redirectToLogin();
      return;
    }

    const {
      data: { user },
      error: authError,
    } = await client.auth.getUser();

    if (authError || !user) {
      await client.auth.signOut();
      redirectToLogin();
      return;
    }

    // Ерөнхий админ
    if (user.app_metadata?.role === "admin") {
      showPage();
      return;
    }

    // Иргэний бүртгэл шалгах
    const { data: citizen, error: citizenError } = await client
      .from("citizens")
      .select("status")
      .eq("id", user.id)
      .maybeSingle();

    if (citizenError) throw citizenError;

    // Зөвхөн баталгаажсан иргэн нэвтэрнэ
    if (!citizen || citizen.status !== "approved") {
      await client.auth.signOut();
      redirectToLogin();
      return;
    }

    showPage();
  } catch (error) {
    console.error("Page authentication error:", error);
    redirectToLogin();
  }
})();
