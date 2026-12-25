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
    const startedAt = performance.now();
    const client = window.supabaseClient;

    if (!client) {
      throw new Error("Supabase client олдсонгүй.");
    }

    // 1. Хадгалсан session шалгах
    const {
      data: { session },
      error,
    } = await client.auth.getSession();
    console.log(
      "SESSION CHECK:",
      Math.round(performance.now() - startedAt),
      "ms",
    );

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
    console.log(
      "CITIZEN CHECK:",
      Math.round(performance.now() - startedAt),
      "ms",
    );

    // 4. Зөвхөн баталгаажсан иргэн нэвтэрнэ
    if (!citizen || citizen.status !== "approved") {
      await client.auth.signOut();
      redirectToLogin();
      return;
    }
    console.log(
      "TOTAL AUTH TIME:",
      Math.round(performance.now() - startedAt),
      "ms",
    );
    showPage();
  } catch (error) {
    console.error("Page authentication error:", error);

    showPage();

    window.location.replace("account.html?auth=required");
  }
})();
