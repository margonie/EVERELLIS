document.addEventListener("DOMContentLoaded", async () => {
  const protectedLinks = document.querySelectorAll(".protected-link");
  const accountLink = document.getElementById("accountNavLink");
  const profileLink = document.getElementById("profileNavLink");
  const profileName = document.getElementById("profileDisplayName");

  const hideProtectedNavigation = () => {
    protectedLinks.forEach((link) => (link.style.display = "none"));
    if (profileLink) profileLink.style.display = "none";
    if (accountLink) accountLink.textContent = "НЭВТРЭХ";
  };

  try {
    const {
      data: { session },
      error,
    } = await supabaseClient.auth.getSession();

    if (error) throw error;

    let isAuthenticated = false;
    let displayName = "МИНИЙ ПРОФАЙЛ";
    let isAdmin = false;

    if (session) {
      const user = session.user;

      if (user.app_metadata?.role === "admin") {
        isAuthenticated = true;
        isAdmin = true;
        displayName = "АДМИН";
      } else {
        const { data: citizen, error: citizenError } = await supabaseClient
          .from("citizens")
          .select("status, surname, name")
          .eq("id", user.id)
          .maybeSingle();

        if (citizenError) throw citizenError;

        if (citizen?.status === "approved") {
          isAuthenticated = true;
          displayName = `${citizen.surname || ""} ${citizen.name || ""}`.trim();
        }
      }
    }

    protectedLinks.forEach((link) => {
      link.style.display = isAuthenticated ? "" : "none";
    });

    if (accountLink) {
      accountLink.textContent = isAuthenticated ? "МИНИЙ БҮРТГЭЛ" : "НЭВТРЭХ";
    }

    if (profileLink) {
      profileLink.style.display = isAuthenticated ? "flex" : "none";
      profileLink.href = isAdmin ? "account.html" : "account.html#profile";
    }

    if (profileName && isAuthenticated) {
      profileName.textContent = displayName;
    }
  } catch (error) {
    console.error("Navigation error:", error);
    hideProtectedNavigation();
  }
});
