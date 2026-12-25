```javascript
// =====================================
// EVERELLIS PAGE AUTHENTICATION GUARD
// OPTIMIZED VERSION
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

    // 1. Хадгалсан session шалгах
    const {
      data: { session },
      error
    } = await client.auth.getSession();

    if (error) throw error;

    if (!session?.user) {
      redirectToLogin();
      return;
    }

    const user = session.user;

    // 2. Ерөнхий админ
    if (user.app_metadata?.role === "admin") {
      showPage();
      return;
    }

    // 3. Иргэний эрх шалгах
    const { data: citizen, error: citizenError } = await client
      .from("citizens")
      .select("status")
      .eq("id", user.id)
      .maybeSingle();

    if (citizenError) throw citizenError;

    // 4. Зөвхөн баталгаажсан иргэн нэвтэрнэ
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
```;
