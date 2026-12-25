// =====================================
// EVERELLIS NAVIGATION
// OPTIMIZED VERSION
// =====================================

document.addEventListener("DOMContentLoaded", async () => {
  const protectedLinks = document.querySelectorAll(".protected-link");
  const accountLink = document.getElementById("accountNavLink");
  const profileLink = document.getElementById("profileNavLink");
  const profileName = document.getElementById("profileDisplayName");
  const profileAvatar = document.getElementById("profileAvatar");

  const setNavigation = (
    authenticated,
    name = "МИНИЙ ПРОФАЙЛ",
    avatar = null,
    isAdmin = false,
  ) => {
    protectedLinks.forEach((link) => {
      link.style.display = authenticated ? "" : "none";
    });

    if (accountLink) {
      accountLink.textContent = authenticated ? "МИНИЙ БҮРТГЭЛ" : "НЭВТРЭХ";
    }

    if (profileLink) {
      profileLink.style.display = authenticated ? "flex" : "none";
      profileLink.href = isAdmin ? "account.html" : "account.html#profile";
    }

    if (profileName && authenticated) {
      profileName.textContent = name;
    }

    if (profileAvatar && authenticated) {
      profileAvatar.src = avatar || "images/default-avatar.svg";
    }
  };

  try {
    const client = window.supabaseClient;

    if (!client) {
      throw new Error("Supabase client олдсонгүй.");
    }

    const {
      data: { session },
      error,
    } = await client.auth.getSession();

    if (error) throw error;

    if (!session?.user) {
      setNavigation(false);
      return;
    }

    const user = session.user;

    // Админ бол citizens хүсэлт хийх шаардлагагүй.
    if (user.app_metadata?.role === "admin") {
      setNavigation(true, "АДМИН", null, true);
      return;
    }

    const { data: citizen, error: citizenError } = await client
      .from("citizens")
      .select("status, surname, name, avatar_url")
      .eq("id", user.id)
      .maybeSingle();

    if (citizenError) throw citizenError;

    if (!citizen || citizen.status !== "approved") {
      setNavigation(false);
      return;
    }

    const displayName =
      `${citizen.surname || ""} ${citizen.name || ""}`.trim() ||
      "МИНИЙ ПРОФАЙЛ";

    setNavigation(true, displayName, citizen.avatar_url, false);
  } catch (error) {
    console.error("Navigation error:", error);
    setNavigation(false);
  }
});
