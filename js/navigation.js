document.addEventListener("DOMContentLoaded", async () => {
  const protectedLinks = document.querySelectorAll(".protected-link");
  const accountLink = document.getElementById("accountNavLink");
  const profileLink = document.getElementById("profileNavLink");
  const profileName = document.getElementById("profileDisplayName");
  const profileAvatar = document.getElementById("profileAvatar");

  if (!profileLink) return;

  try {
    const {
      data: { session },
      error,
    } = await supabaseClient.auth.getSession();

    if (error) throw error;

    let isAuthenticated = false;
    let displayName = "МИНИЙ ПРОФАЙЛ";
    let citizen = null;

    if (session) {
      const user = session.user;

      if (user.app_metadata?.role === "admin") {
        isAuthenticated = true;
        displayName = "АДМИН";
      } else {
        const { data, error: citizenError } = await supabaseClient
          .from("citizens")
          .select("status, surname, name, avatar_url")
          .eq("id", user.id)
          .maybeSingle();

        if (citizenError) throw citizenError;

        citizen = data;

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

    profileLink.style.display = isAuthenticated ? "flex" : "none";

    profileLink.href =
      session?.user?.app_metadata?.role === "admin"
        ? "account.html"
        : "account.html#profile";

    if (profileName && isAuthenticated) {
      profileName.textContent = displayName;
    }

    if (profileAvatar && isAuthenticated) {
      profileAvatar.src = citizen?.avatar_url || "images/default-avatar.svg";
    }
  } catch (error) {
    console.error("Navigation error:", error);

    profileLink.style.display = "none";

    protectedLinks.forEach((link) => {
      link.style.display = "none";
    });
  }
});
