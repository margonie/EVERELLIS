// ===================================
// EVERELLIS CITIZEN SYSTEM
// ===================================

// МЭДЭЭЛЭЛ ХАДГАЛАХ

async function renderArchive() {
  const searchInput = document.getElementById("archiveSearch");
  const list = document.getElementById("archiveList");
  const count = document.getElementById("archiveCount");

  if (!searchInput || !list) return;

  const search = searchInput.value.toLowerCase().trim();

  list.innerHTML = "<p>Иргэдийн мэдээлэл ачаалж байна...</p>";

  try {
    const { data: citizens, error } = await supabaseClient
      .from("citizen_archive")
      .select("*")
      .order("surname", { ascending: true });

    if (error) throw error;

    const filtered = (citizens || []).filter((c) => {
      const searchableText = [
        c.surname,
        c.name,
        c.character_name,
        c.second_character_name,
        c.city,
        c.house,
        c.tsol,
        c.albantushaal,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchableText.includes(search);
    });

    if (count) {
      count.textContent = `Нийт ${filtered.length} иргэн олдлоо.`;
    }

    if (filtered.length === 0) {
      list.innerHTML = "<p class='description'>Иргэн олдсонгүй.</p>";
      return;
    }

    const citizenIds = filtered.map((c) => c.id);

    const { data: cards, error: cardError } = await supabaseClient
      .from("citizen_cards")
      .select("*")
      .in("citizen_id", citizenIds)
      .order("created_at", { ascending: false });

    if (cardError) throw cardError;

    const cardDetails = {
      "mansion-dor": {
        name: "Mansion d'Or",
        image: "/images/cards/mansion-dor.webp.jpg",
      },

      "atelier-royal": {
        name: "L'ATELIER ROYAL",
        image: "/images/cards/atelier-royal.webp.jpg",
      },

      dorleane: {
        name: "D'Orleane",
        image: "/images/cards/dorleane.webp.jpg",
      },

      "corounne-everellis": {
        name: "Corounne Everellis",
        customImage: true,
      },

      "custom-royal-card": {
        customImage: true,
      },
    };

    const cardsByCitizen = {};

    for (const card of cards || []) {
      const details = cardDetails[card.card_type];

      if (!details) continue;

      let imageUrl = details.image || "";

      // Custom зурагтай картуудын зургийг Storage-оос авах
      if (details.customImage && card.image_path) {
        const { data, error } = await supabaseClient.storage
          .from("citizen-card-designs")
          .createSignedUrl(card.image_path, 3600);

        if (error) {
          console.error("Archive card image error:", error);
        } else {
          imageUrl = data.signedUrl;
        }
      }

      if (!cardsByCitizen[card.citizen_id]) {
        cardsByCitizen[card.citizen_id] = [];
      }

      cardsByCitizen[card.citizen_id].push({
        name:
          card.card_type === "custom-royal-card"
            ? card.custom_name || "Custom Royal Card"
            : details.name,
        image: imageUrl,
      });
    }

    list.innerHTML = filtered
      .map((c) => {
        const citizenCards = cardsByCitizen[c.id] || [];

        const cardsHTML =
          citizenCards.length > 0
            ? citizenCards
                .map(
                  (card) => `
                    <div class="archive-owned-card">
                      <div class="archive-card-image">
                        ${
                          card.image
                            ? `<img src="${escapeHTML(card.image)}" alt="${escapeHTML(card.name)}">`
                            : `<div class="archive-card-no-image">Зураг ачаалсангүй</div>`
                        }

                        <div class="archive-card-owner">
                          <div class="owner-name">
                            <strong>${escapeHTML(c.surname || "")}</strong>
                            <strong>${escapeHTML(c.name || "")}</strong>
                          </div>

                          <small>${escapeHTML(c.account_number || "")}</small>
                        </div>
                      </div>

                      <h5>${escapeHTML(card.name)}</h5>
                    </div>
                  `,
                )
                .join("")
            : `<p class="description">Одоогоор эзэмшдэг карт байхгүй.</p>`;

        return `
          <div class="archive-card">
            <h3>${escapeHTML(c.character_name || "Дүрийн нэргүй")}</h3>
            <h4>Хоёрдогч дүр: ${escapeHTML(c.second_character_name || "Байхгүй")}</h4>

            <p>Овог: ${escapeHTML(c.surname || "")}</p>
            <p>Нэр: ${escapeHTML(c.name || "")}</p>
            <p>Хот: ${escapeHTML(c.city || "")}</p>
            <p>House: ${escapeHTML(c.house || "")}</p>
            <p>Цол: ${escapeHTML(c.tsol || "")}</p>
            <p>Албан тушаал: ${escapeHTML(c.albantushaal || "")}</p>

            <div class="archive-citizen-cards">
              <h4>ЭЗЭМШДЭГ КАРТУУД</h4>
              <div class="archive-cards-grid">
                ${cardsHTML}
              </div>
            </div>
          </div>
        `;
      })
      .join("");
  } catch (error) {
    console.error("Archive loading error:", error);

    list.innerHTML = "<p class='description'>Архив ачаалахад алдаа гарлаа.</p>";

    if (count) count.textContent = "";
  }
}

let currentUser = null;

// ===================================
// SECTION SWITCH
// ===================================

async function showSection(sectionId) {
  const sections = document.querySelectorAll("main section");

  const publicSections = [
    "loginSection",
    "registerSection",
    "adminLoginSection",
    "archiveSection",
  ];

  // Нийтийн хэсэг бол шууд нээнэ
  if (!publicSections.includes(sectionId)) {
    try {
      const {
        data: { user },
        error,
      } = await supabaseClient.auth.getUser();

      if (error || !user) {
        showNotification("Энэ хэсгийг үзэхийн тулд нэвтэрнэ үү.", "error");
        sectionId = "loginSection";
      } else if (user.app_metadata?.role === "admin") {
        // Админ зөвхөн админы хэсэгт эрхтэй
        if (sectionId !== "adminSection") {
          // Админ бусад үндсэн хэсгийг үзэж болно
        }
      } else {
        // Иргэний эрх шалгах
        const { data: citizen, error: citizenError } = await supabaseClient
          .from("citizens")
          .select("status")
          .eq("id", user.id)
          .maybeSingle();

        if (citizenError || !citizen || citizen.status !== "approved") {
          showNotification(
            "Таны иргэний бүртгэл баталгаажаагүй байна.",
            "error",
          );
          sectionId = "loginSection";
        }

        if (sectionId === "adminSection") {
          showNotification("Танд админы эрх байхгүй байна.", "error");
          sectionId = "dashboardSection";
        }
      }
    } catch (error) {
      console.error("Section access error:", error);
      sectionId = "loginSection";
    }
  }

  sections.forEach((section) => {
    section.classList.add("hidden");
  });

  const selectedSection = document.getElementById(sectionId);

  if (!selectedSection) {
    console.error("Section олдсонгүй:", sectionId);
    return;
  }

  selectedSection.classList.remove("hidden");

  if (sectionId === "archiveSection") {
    await renderArchive();
  }

  if (sectionId === "adminSection") {
    await renderAdmin();
  }

  if (sectionId === "dashboardSection") {
    await renderDashboard();
  }

  window.scrollTo({
    top: 0,
    behavior: "smooth",
  });
}
// ===================================
// FORGOT PASSWORD
// ===================================

function forgotPassword() {
  showNotification(
    "Нууц үгээ сэргээхийн тулд EVERELLIS-ийн админтай холбогдоно уу.",
    "error",
  );
}

// ===================================
// REGISTER
// ===================================

const registerForm = document.getElementById("registerForm");

if (registerForm) {
  registerForm.addEventListener("submit", async function (e) {
    e.preventDefault();

    const email = document.getElementById("regEmail").value.trim();
    const password = document.getElementById("regPassword").value;

    const surname = document.getElementById("regSurname").value.trim();
    const name = document.getElementById("regName").value.trim();

    const city = document.getElementById("regCity").value.trim();
    const house = document.getElementById("regHouse").value.trim();
    const tsol = document.getElementById("regTsol").value.trim();
    const albantushaal = document
      .getElementById("regAlbantushaal")
      .value.trim();

    const character = document.getElementById("regCharacter").value.trim();
    const secondcharacter = document
      .getElementById("regSecondcharacter")
      .value.trim();

    if (password.length < 8) {
      showNotification("Нууц үг дор хаяж 8 тэмдэгт байх ёстой.", "error");
      return;
    }

    if (
      !email ||
      !surname ||
      !name ||
      !city ||
      !house ||
      !tsol ||
      !albantushaal ||
      !character ||
      !secondcharacter
    ) {
      showNotification("Бүх талбарыг бөглөнө үү.", "error");
      return;
    }

    try {
      // 1. Supabase Auth хэрэглэгч үүсгэх
      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: {
          data: {
            surname,
            name,
            city,
            house,
            tsol,
            albantushaal,
            character_name: character,
            second_character_name: secondcharacter,
          },
        },
      });

      if (error) throw error;

      if (!data.user) {
        throw new Error("Хэрэглэгч үүссэнгүй.");
      }

      // 2. Session үүссэн эсэхийг шалгах
      if (!data.session) {
        showNotification(
          "Бүртгэл үүслээ. Нэвтрэх session үүсээгүй байна. Supabase-ийн Confirm Email тохиргоог шалгана уу.",
          "error",
        );
        return;
      }

      // 3. Иргэний мэдээллийг citizens хүснэгтэд хадгалах
      const newCitizen = {
        id: data.user.id,
        email: data.user.email,
        surname,
        name,
        character_name: character,
        second_character_name: secondcharacter,
        city,
        house,
        tsol,
        albantushaal,

        balance: 0,
        status: "pending",
      };

      const { error: insertError } = await supabaseClient
        .from("citizens")
        .insert(newCitizen);

      if (insertError) throw insertError;

      // 4. Амжилттай бүртгэх
      showNotification(
        "Бүртгэл амжилттай! Таны хүсэлтийг админ шалгаж байна.",
        "success",
      );

      this.reset();

      await supabaseClient.auth.signOut();

      showSection("loginSection");
    } catch (error) {
      console.error("Registration error:", error);

      if (error.code === "23505") {
        showNotification(
          "Энэ хэрэглэгчийн нэр эсвэл бүртгэл аль хэдийн байна.",
          "error",
        );
      } else if (error.message?.toLowerCase().includes("already")) {
        showNotification("Энэ имэйл аль хэдийн бүртгэгдсэн байна.", "error");
      } else {
        showNotification(
          error.message || "Бүртгэл хийхэд алдаа гарлаа.",
          "error",
        );
      }
    }
  });
}
// ===================================
// CITIZEN LOGIN
// ===================================

async function login() {
  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;

  if (!email || !password) {
    showNotification("Имэйл болон нууц үгээ оруулна уу.", "error");
    return;
  }

  try {
    // 1. Supabase Auth нэвтрэлт
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;

    const user = data.user;

    // 2. Админ хэрэглэгчийг иргэний нэвтрэлтээс ялгах
    if (user.app_metadata?.role === "admin") {
      showNotification(
        "Админ бүртгэл байна. Админ нэвтрэх хэсгийг ашиглана уу.",
        "error",
      );
      await supabaseClient.auth.signOut();
      return;
    }

    // 3. Citizens хүснэгтээс иргэний мэдээлэл хайх
    let { data: citizen, error: citizenError } = await supabaseClient
      .from("citizens")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    if (citizenError) throw citizenError;

    // 4. Анхны нэвтрэлт бол иргэний хүсэлт үүсгэх
    if (!citizen) {
      const profile = user.user_metadata || {};

      const newCitizen = {
        id: user.id,
        email: user.email,
        surname: profile.surname,
        name: profile.name,
        character_name: profile.character_name,
        second_character_name: profile.second_character_name,
        city: profile.city,
        house: profile.house,
        tsol: profile.tsol,
        albantushaal: profile.albantushaal,
        account_number: profile.account_number,
        balance: 0,
        status: "pending",
      };

      const { data: inserted, error: insertError } = await supabaseClient
        .from("citizens")
        .insert(newCitizen)
        .select()
        .single();

      if (insertError) throw insertError;

      citizen = inserted;
    }

    // 5. Бүртгэлийн төлөв шалгах
    if (citizen.status === "pending") {
      showNotification(
        "Таны бүртгэлийг админ шалгаж байна. Баталгаажихыг хүлээнэ үү.",
        "error",
      );
      await supabaseClient.auth.signOut();
      return;
    }

    if (citizen.status === "rejected") {
      showNotification(
        "Таны бүртгэлийн хүсэлт баталгаажаагүй байна. Админтай холбогдоно уу.",
        "error",
      );
      await supabaseClient.auth.signOut();
      return;
    }

    if (citizen.status !== "approved") {
      throw new Error("Иргэний бүртгэлийн төлөв тодорхойгүй байна.");
    }

    // 6. Амжилттай нэвтрүүлэх
    currentUser = citizen;
    sessionStorage.setItem("everellisUser", citizen.id);

    showNotification("Тавтай морил!", "success");

    window.location.replace("about.html");
  } catch (error) {
    console.error("Citizen login error:", error);

    showNotification(error.message || "Нэвтрэхэд алдаа гарлаа.", "error");
  }
}

// ===================================
// CITIZEN DASHBOARD
// ===================================

async function renderDashboard() {
  try {
    if (!currentUser) {
      const {
        data: { session },
        error: sessionError,
      } = await supabaseClient.auth.getSession();

      if (sessionError) throw sessionError;

      if (!session) {
        await showSection("loginSection");
        return;
      }

      const { data: citizen, error } = await supabaseClient
        .from("citizens")
        .select("*")
        .eq("id", session.user.id)
        .maybeSingle();

      if (error) throw error;

      if (!citizen || citizen.status !== "approved") {
        await logout();
        return;
      }
    }
    const { data: citizen, error } = await supabaseClient
      .from("citizens")
      .select("*")
      .eq("id", currentUser.id)
      .single();

    if (error) throw error;

    if (!citizen || citizen.status !== "approved") {
      await logout();
      return;
    }

    currentUser = citizen;
    const avatarUrl = citizen.avatar_url || "images/default-avatar.png";

    const accountAvatar = document.getElementById("accountAvatarPreview");
    if (accountAvatar) {
      accountAvatar.src = avatarUrl;
    }

    const headerAvatar = document.getElementById("profileAvatar");
    if (headerAvatar) {
      headerAvatar.src = avatarUrl;
    }
    await loadTransferCards();

    document.getElementById("welcomeText").textContent =
      "Тавтай морил, " + citizen.name + "!";

    const fields = [
      ["Овог", citizen.surname],
      ["Нэр", citizen.name],
      ["Хот", citizen.city],
      ["Өргөө", citizen.house],
      ["Цол", citizen.tsol],
      ["Албан тушаал", citizen.albantushaal],
    ];

    document.getElementById("citizenInfo").innerHTML =
      fields
        .map(
          ([label, value]) => `
        <div class="info-item">
          <small>${escapeHTML(label)}</small>
          <strong>${escapeHTML(value ?? "-")}</strong>
        </div>
      `,
        )
        .join("") +
      `
        <div class="info-item">
          <small>Анхдагч дүр</small>
          <strong>${escapeHTML(citizen.character_name ?? "-")}</strong>
          <span class="character-update-date">
            Сүүлд шинэчилсэн: ${formatCharacterUpdateDate(citizen.primary_character_updated_at)}
          </span>
        </div>
        <div class="info-item">
          <small>Хоёрдогч дүр</small>
          <strong>${escapeHTML(citizen.second_character_name ?? "-")}</strong>
          <span class="character-update-date">
            Сүүлд шинэчилсэн: ${formatCharacterUpdateDate(citizen.secondary_character_updated_at)}
          </span>
        </div>
      `;

    document.getElementById("myAccount").textContent =
      citizen.account_number || "-";

    document.getElementById("myBalance").textContent =
      Number(citizen.balance || 0).toLocaleString("en-US") + " VD";

    await renderMyStatement(citizen);
    await loadMyCards();

    // Хотын дарга эсэхийг шалгах
    const { data: mayor, error: mayorError } = await supabaseClient
      .from("city_mayors")
      .select("city")
      .eq("user_id", citizen.id)
      .maybeSingle();

    if (mayorError) throw mayorError;

    const mayorDashboard = document.getElementById("cityMayorDashboard");

    if (mayorDashboard) {
      if (mayor) {
        mayorDashboard.classList.remove("hidden");
        await renderCityMayorDashboard(mayor.city);
      } else {
        mayorDashboard.classList.add("hidden");
        mayorDashboard.innerHTML = "";
      }
    }
  } catch (error) {
    console.error("Dashboard error:", error);
    showNotification("Иргэний мэдээлэл авахад алдаа гарлаа.", "error");
  }
}

// =====================================
// CITY MAYOR DASHBOARD
// =====================================

let currentMayorCity = null;

async function renderCityMayorDashboard(city) {
  currentMayorCity = city;

  document.getElementById("mayorCityName").textContent = city.toUpperCase();

  await renderMayorCitizens();
  await renderMayorNews();
  await renderMayorEvents();
  await renderMayorRequests();
  await renderMayorMap();
  await renderMayorPageEditor();
}
// TAB SWITCH
function showMayorTab(tab) {
  document.querySelectorAll(".mayor-tab").forEach((section) => {
    section.classList.add("hidden");
  });

  const selectedTab = document.getElementById(
    "mayor" + tab.charAt(0).toUpperCase() + tab.slice(1) + "Tab",
  );

  if (selectedTab) selectedTab.classList.remove("hidden");
}

// 1. CITIZENS
async function renderMayorCitizens() {
  const container = document.getElementById("mayorCitizensList");

  const { data, error } = await supabaseClient
    .from("citizens")
    .select(
      "id, surname, name, city, house, tsol, albantushaal, character_name, second_character_name, status",
    )
    .eq("city", currentMayorCity)
    .eq("status", "approved")
    .order("surname");

  if (error) {
    container.textContent = "Иргэдийн мэдээлэл авахад алдаа гарлаа.";
    console.error(error);
    return;
  }

  if (!data || data.length === 0) {
    container.textContent = "Одоогоор бүртгэлтэй иргэн алга.";
    return;
  }

  container.innerHTML = data
    .map(
      (citizen) => `
    <div class="mayor-citizen-card">
      <strong>${escapeHTML(citizen.surname)} ${escapeHTML(citizen.name)}</strong>
      <span>${escapeHTML(citizen.character_name || "-")}</span>
      <button onclick="viewMayorCitizen('${citizen.id}')">
        Дэлгэрэнгүй
      </button>
    </div>
  `,
    )
    .join("");
}

// CITIZEN DETAILS
async function viewMayorCitizen(id) {
  const { data, error } = await supabaseClient
    .from("citizens")
    .select(
      "surname, name, city, house, tsol, albantushaal, character_name, second_character_name",
    )
    .eq("id", id)
    .eq("city", currentMayorCity)
    .single();

  if (error || !data) {
    showNotification("Иргэний мэдээлэл олдсонгүй.", "error");
    return;
  }

  showNotification(
    `${data.surname} ${data.name} | ${data.city} | ${data.house || "-"}`,
    "success",
  );
}

async function renderMayorNews() {
  const container = document.getElementById("mayorNewsList");

  const { data, error } = await supabaseClient
    .from("city_news")
    .select("*")
    .eq("city", currentMayorCity)
    .order("created_at", { ascending: false });

  if (error) {
    container.textContent = "Мэдээ авахад алдаа гарлаа.";
    console.error(error);
    return;
  }

  container.innerHTML = `
    <div class="mayor-form">
      <h4>Шинэ мэдээ нийтлэх</h4>

      <input id="mayorNewsTitle" placeholder="Мэдээний гарчиг">

      <textarea id="mayorNewsContent" placeholder="Мэдээний агуулга"></textarea>

      <button onclick="publishMayorNews()">Нийтлэх</button>
    </div>

    <div class="mayor-news-list">
      ${
        (data || [])
          .map(
            (item) => `
        <div class="mayor-item">
          <h4>${escapeHTML(item.title)}</h4>
          <p>${escapeHTML(item.content)}</p>
          <small>${new Date(item.created_at).toLocaleString("mn-MN")}</small>
          <button onclick="deleteMayorNews(${item.id})">Устгах</button>
        </div>
      `,
          )
          .join("") || "<p>Мэдээ одоогоор алга.</p>"
      }
    </div>
  `;
}

// МЭДЭЭ НИЙТЛЭХ
async function publishMayorNews() {
  const title = document.getElementById("mayorNewsTitle").value.trim();
  const content = document.getElementById("mayorNewsContent").value.trim();

  if (!title || !content) {
    showNotification("Гарчиг болон агуулгыг бөглөнө үү.", "error");
    return;
  }

  const { error } = await supabaseClient.from("city_news").insert({
    city: currentMayorCity,
    title,
    content,
    created_by: currentUser.id,
  });

  if (error) {
    console.error(error);
    showNotification("Мэдээ нийтлэхэд алдаа гарлаа.", "error");
    return;
  }

  showNotification("Мэдээ амжилттай нийтлэгдлээ.", "success");
  await renderMayorNews();
}

// МЭДЭЭ УСТГАХ
async function deleteMayorNews(id) {
  if (!confirm("Энэ мэдээг устгах уу?")) return;

  const { error } = await supabaseClient
    .from("city_news")
    .delete()
    .eq("id", id)
    .eq("city", currentMayorCity);

  if (error) {
    console.error(error);
    showNotification("Мэдээ устгахад алдаа гарлаа.", "error");
    return;
  }

  showNotification("Мэдээ устгагдлаа.", "success");
  await renderMayorNews();
}
// 3. EVENTS
// =====================================
// CITY MAYOR EVENTS
// =====================================

async function renderMayorEvents() {
  const container = document.getElementById("mayorEventsList");

  const { data, error } = await supabaseClient
    .from("city_events")
    .select("*")
    .eq("city", currentMayorCity)
    .order("event_date", { ascending: true });

  if (error) {
    container.textContent = "Эвент авахад алдаа гарлаа.";
    console.error(error);
    return;
  }

  container.innerHTML = `
    <div class="mayor-form">
      <h4>Шинэ эвент зохион байгуулах</h4>

      <input
        id="mayorEventTitle"
        type="text"
        placeholder="Эвентийн нэр"
      >

      <textarea
        id="mayorEventDescription"
        placeholder="Эвентийн тайлбар"
      ></textarea>

      <label>Эвент болох огноо, цаг</label>
      <input id="mayorEventDate" type="datetime-local">

      <input
        id="mayorEventLocation"
        type="text"
        placeholder="Байршил"
      >

      <button onclick="publishMayorEvent()">Эвент үүсгэх</button>
    </div>

    <div class="mayor-events-list">
      ${
        (data || [])
          .map(
            (item) => `
        <div class="mayor-item">
          <h4>${escapeHTML(item.title)}</h4>

          <p>${escapeHTML(item.description || "")}</p>

          <small>
            Огноо:
            ${
              item.event_date
                ? new Date(item.event_date).toLocaleString("mn-MN")
                : "Тодорхойгүй"
            }
          </small>

          <p>Байршил: ${escapeHTML(item.location || "-")}</p>

          <button onclick="deleteMayorEvent(${item.id})">
            Устгах
          </button>
        </div>
      `,
          )
          .join("") || "<p>Одоогоор эвент байхгүй.</p>"
      }
    </div>
  `;
}

// ЭВЕНТ ҮҮСГЭХ
async function publishMayorEvent() {
  const title = document.getElementById("mayorEventTitle").value.trim();

  const description = document
    .getElementById("mayorEventDescription")
    .value.trim();

  const date = document.getElementById("mayorEventDate").value;

  const location = document.getElementById("mayorEventLocation").value.trim();

  if (!title || !description || !date || !location) {
    showNotification("Бүх талбарыг бөглөнө үү.", "error");
    return;
  }

  const { error } = await supabaseClient.from("city_events").insert({
    city: currentMayorCity,
    title,
    description,
    event_date: new Date(date).toISOString(),
    location,
    created_by: currentUser.id,
  });

  if (error) {
    console.error(error);
    showNotification("Эвент үүсгэхэд алдаа гарлаа.", "error");
    return;
  }

  showNotification("Эвент амжилттай үүсгэлээ.", "success");

  await renderMayorEvents();
}

// ЭВЕНТ УСТГАХ
async function deleteMayorEvent(id) {
  if (!confirm("Энэ эвентийн мэдээллийг устгах уу?")) return;

  const { error } = await supabaseClient
    .from("city_events")
    .delete()
    .eq("id", id)
    .eq("city", currentMayorCity);

  if (error) {
    console.error(error);
    showNotification("Эвент устгахад алдаа гарлаа.", "error");
    return;
  }

  showNotification("Эвент устгагдлаа.", "success");

  await renderMayorEvents();
}

async function renderMayorRequests() {
  const container = document.getElementById("mayorRequestsList");

  const { data, error } = await supabaseClient
    .from("city_requests")
    .select("*")
    .eq("city", currentMayorCity)
    .order("created_at", { ascending: false });

  if (error) {
    container.textContent = "Хүсэлт авахад алдаа гарлаа.";
    console.error(error);
    return;
  }

  container.innerHTML =
    (data || [])
      .map(
        (item) => `
    <div class="mayor-item">
      <h4>${escapeHTML(item.title)}</h4>

      <p>${escapeHTML(item.content)}</p>

      <small>
        Огноо: ${new Date(item.created_at).toLocaleString("mn-MN")}
      </small>

      <p>
        Төлөв:
        <strong>${escapeHTML(item.status)}</strong>
      </p>

      <div class="request-actions">
        <button onclick="updateMayorRequest(${item.id}, 'approved')">
          Хүлээн авах
        </button>

        <button onclick="updateMayorRequest(${item.id}, 'rejected')">
          Татгалзах
        </button>

        <button onclick="updateMayorRequest(${item.id}, 'completed')">
          Шийдвэрлэсэн
        </button>
      </div>
    </div>
  `,
      )
      .join("") || "<p>Одоогоор хүсэлт байхгүй.</p>";
}
async function updateMayorRequest(id, status) {
  const statusNames = {
    approved: "Хүлээн авсан",
    rejected: "Татгалзсан",
    completed: "Шийдвэрлэсэн",
  };

  if (!confirm(`Хүсэлтийн төлөвийг "${statusNames[status]}" болгох уу?`)) {
    return;
  }

  const { error } = await supabaseClient
    .from("city_requests")
    .update({ status })
    .eq("id", id)
    .eq("city", currentMayorCity);

  if (error) {
    console.error(error);
    showNotification("Хүсэлтийн төлөв өөрчлөхөд алдаа гарлаа.", "error");
    return;
  }

  showNotification("Хүсэлтийн төлөв шинэчлэгдлээ.", "success");

  await renderMayorRequests();
}
// 5. MAP
// =====================================
// CITY MAP MANAGEMENT
// =====================================

async function renderMayorMap() {
  const container = document.getElementById("mayorMapEditor");

  const { data: map, error: mapError } = await supabaseClient
    .from("city_maps")
    .select("*")
    .eq("city", currentMayorCity)
    .maybeSingle();

  if (mapError) {
    container.textContent = "Газрын зургийн мэдээлэл авахад алдаа гарлаа.";
    console.error(mapError);
    return;
  }

  const { data: locations, error } = await supabaseClient
    .from("city_map_locations")
    .select("*")
    .eq("city", currentMayorCity)
    .order("id");

  if (error) {
    container.textContent = "Байршлын мэдээлэл авахад алдаа гарлаа.";
    console.error(error);
    return;
  }

  container.innerHTML = `
    <div class="mayor-form">
      <h4>Газрын зургийн тохиргоо</h4>

      <label>Газрын зургийн зураг URL</label>
      <input
        id="mayorMapImage"
        value="${escapeHTML(map?.map_image_url || "")}"
        placeholder="https://example.com/map.png"
      >

      <label>Газрын зургийн үндсэн хуудасны URL</label>
      <input
        id="mayorMapPage"
        value="${escapeHTML(map?.map_page_url || "")}"
        placeholder="https://example.com/map.html"
      >

      <button onclick="saveMayorMap()">Газрын зураг хадгалах</button>
    </div>

    <hr>

    <div class="mayor-form">
      <h4>Шинэ байршил нэмэх</h4>

      <input id="mayorLocationTitle" placeholder="Байршлын нэр">

      <textarea
        id="mayorLocationDescription"
        placeholder="Байршлын тайлбар"
      ></textarea>

      <label>X координат (0–100)</label>
      <input id="mayorLocationX" type="number" min="0" max="100" value="50">

      <label>Y координат (0–100)</label>
      <input id="mayorLocationY" type="number" min="0" max="100" value="50">

      <label>Дарахад нээгдэх хуудасны URL</label>
      <input
        id="mayorLocationUrl"
        placeholder="https://example.com/page.html"
      >

      <button onclick="addMayorMapLocation()">Байршил нэмэх</button>
    </div>

    <hr>

    <h4>Бүртгэлтэй байршлууд</h4>

    <div class="mayor-location-list">
      ${
        (locations || [])
          .map(
            (item) => `
        <div class="mayor-item">
          <strong>${escapeHTML(item.title)}</strong>
          <p>${escapeHTML(item.description || "")}</p>
          <small>
            X: ${item.position_x}% |
            Y: ${item.position_y}%
          </small>
          <p>Хуудас: ${escapeHTML(item.target_url || "-")}</p>

          <button onclick="editMayorMapLocation(${item.id})">
            Засах
          </button>

          <button onclick="deleteMayorMapLocation(${item.id})">
            Устгах
          </button>
        </div>
      `,
          )
          .join("") || "<p>Одоогоор байршил нэмээгүй байна.</p>"
      }
    </div>
  `;
}

async function renderMayorPageEditor() {
  const container = document.getElementById("mayorPageEditor");

  const { data, error } = await supabaseClient
    .from("city_page_content")
    .select("content")
    .eq("city", currentMayorCity)
    .maybeSingle();

  if (error) {
    console.error(error);
    container.textContent = "Хотын мэдээлэл авахад алдаа гарлаа.";
    return;
  }

  const content = data?.content || {};

  const fields = [
    ["hero_label", "Үндсэн гарчгийн дээд текст"],
    ["hero_subtitle", "Хотын уриа"],
    ["hero_description", "Нүүр хэсгийн тайлбар"],
    ["intro_title", "Танилцуулгын гарчиг"],
    ["intro_paragraphs", "Танилцуулгын текстүүд"],
    ["feature_heading", "Онцлог хэсгийн гарчиг"],
    ["feature_subtitle", "Онцлог хэсгийн тайлбар"],
    ["features", "Онцлог картууд"],
    ["economy_heading", "Эдийн засгийн гарчиг"],
    ["economy_subtitle", "Эдийн засгийн тайлбар"],
    ["economy_items", "Эдийн засгийн мэдээллүүд"],
    ["benefits_heading", "Давуу талын гарчиг"],
    ["benefits_description", "Давуу талын тайлбар"],
    ["benefits", "Давуу талууд"],
  ];

  const values = {
    ...content,
    intro_paragraphs: Array.isArray(content.intro_paragraphs)
      ? content.intro_paragraphs.join("\n")
      : content.intro_paragraphs || "",
    features: Array.isArray(content.features)
      ? content.features
          .map(
            (item) =>
              `${item.icon || "✦"}|${item.title || ""}|${item.description || ""}`,
          )
          .join("\n")
      : content.features || "",
    economy_items: Array.isArray(content.economy_items)
      ? content.economy_items
          .map((item) => `${item.title || ""}|${item.description || ""}`)
          .join("\n")
      : content.economy_items || "",
    benefits: Array.isArray(content.benefits)
      ? content.benefits.join("\n")
      : content.benefits || "",
  };

  container.innerHTML = `
    <div class="mayor-form">
      <h4>Хотын үндсэн мэдээлэл</h4>
      <p>Өөрийн хотын веб хуудсанд харагдах текстүүдийг энд засна.</p>

      ${fields
        .filter(
          ([key]) =>
            ![
              "features",
              "economy_items",
              "benefits",
              "intro_paragraphs",
            ].includes(key),
        )
        .map(
          ([key, label]) => `
        <label>${label}</label>
        <textarea
          id="page_${key}"
          rows="3"
          placeholder="${label}"
        >${escapeHTML(values[key] || "")}</textarea>
      `,
        )
        .join("")}

      <label>Танилцуулгын текстүүд</label>
      <textarea id="page_intro_paragraphs" rows="6"
        placeholder="Мөр бүрт нэг догол мөр бичнэ үү."
      >${escapeHTML(values.intro_paragraphs)}</textarea>

      <hr>

      <h4>Онцлог картууд</h4>
      <p>Мөр бүрийг icon|гарчиг|тайлбар гэсэн дарааллаар бичнэ.</p>
      <textarea id="page_features" rows="8"
        placeholder="♜|ИХ ЗАХ|Худалдааны төв&#10;⚖|ДУУДЛАГА ХУДАЛДАА|Арилжааны талбар"
      >${escapeHTML(values.features)}</textarea>

      <hr>

      <h4>Эдийн засгийн мэдээлэл</h4>
      <p>Мөр бүрийг гарчиг|тайлбар гэсэн дарааллаар бичнэ.</p>
      <textarea id="page_economy_items" rows="7"
        placeholder="ХУВИЙН БИЗНЕС|Иргэд бизнес эрхлэх боломжтой.&#10;ХУДАЛДАА|Бараа бүтээгдэхүүн солилцоно."
      >${escapeHTML(values.economy_items)}</textarea>

      <hr>

      <h4>Хотын давуу талууд</h4>
      <p>Мөр бүрт нэг давуу тал бичнэ.</p>
      <textarea id="page_benefits" rows="6"
        placeholder="Хувийн бизнес эрхлэх боломж&#10;Хотын арга хэмжээнд оролцох"
      >${escapeHTML(values.benefits)}</textarea>

      <button type="button" onclick="saveMayorPageContent()">
        ӨӨРЧЛӨЛТ ХАДГАЛАХ
      </button>
    </div>
  `;
}

async function saveMayorPageContent() {
  const getValue = (id) => document.getElementById("page_" + id).value.trim();

  const parseLines = (value) =>
    value
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

  const features = parseLines(getValue("features")).map((line) => {
    const parts = line.split("|");

    return {
      icon: parts[0]?.trim() || "✦",
      title: parts[1]?.trim() || "",
      description: parts.slice(2).join("|").trim(),
    };
  });

  const economyItems = parseLines(getValue("economy_items")).map((line) => {
    const parts = line.split("|");

    return {
      title: parts[0]?.trim() || "",
      description: parts.slice(1).join("|").trim(),
    };
  });

  const content = {
    hero_label: getValue("hero_label"),
    hero_subtitle: getValue("hero_subtitle"),
    hero_description: getValue("hero_description"),
    intro_title: getValue("intro_title"),
    intro_paragraphs: parseLines(getValue("intro_paragraphs")),
    feature_heading: getValue("feature_heading"),
    feature_subtitle: getValue("feature_subtitle"),
    features,
    economy_heading: getValue("economy_heading"),
    economy_subtitle: getValue("economy_subtitle"),
    economy_items: economyItems,
    benefits_heading: getValue("benefits_heading"),
    benefits_description: getValue("benefits_description"),
    benefits: parseLines(getValue("benefits")),
  };

  const { error } = await supabaseClient.from("city_page_content").upsert(
    {
      city: currentMayorCity,
      content,
      updated_by: currentUser.id,
      updated_at: new Date().toISOString(),
    },
    {
      onConflict: "city",
    },
  );

  if (error) {
    console.error(error);
    showNotification("Хотын мэдээлэл хадгалахад алдаа гарлаа.", "error");
    return;
  }

  showNotification("Хотын мэдээлэл амжилттай хадгалагдлаа.", "success");
  await renderMayorPageEditor();
}

// ГАЗРЫН ЗУРАГ ХАДГАЛАХ
async function saveMayorMap() {
  const mapImage = document.getElementById("mayorMapImage").value.trim();
  const mapPage = document.getElementById("mayorMapPage").value.trim();

  const { error } = await supabaseClient.from("city_maps").upsert(
    {
      city: currentMayorCity,
      map_image_url: mapImage,
      map_page_url: mapPage,
      updated_by: currentUser.id,
      updated_at: new Date().toISOString(),
    },
    {
      onConflict: "city",
    },
  );

  if (error) {
    console.error(error);
    showNotification("Газрын зураг хадгалахад алдаа гарлаа.", "error");
    return;
  }

  showNotification("Газрын зургийн тохиргоо хадгалагдлаа.", "success");
}

// БАЙРШИЛ НЭМЭХ
async function addMayorMapLocation() {
  const title = document.getElementById("mayorLocationTitle").value.trim();
  const description = document
    .getElementById("mayorLocationDescription")
    .value.trim();
  const x = Number(document.getElementById("mayorLocationX").value);
  const y = Number(document.getElementById("mayorLocationY").value);
  const url = document.getElementById("mayorLocationUrl").value.trim();

  if (
    !title ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    x < 0 ||
    x > 100 ||
    y < 0 ||
    y > 100
  ) {
    showNotification("Нэр болон зөв координат оруулна уу.", "error");
    return;
  }

  if (url && !/^https?:\/\//i.test(url)) {
    showNotification(
      "Хуудасны URL http:// эсвэл https://-ээр эхлэх ёстой.",
      "error",
    );
    return;
  }

  const { error } = await supabaseClient.from("city_map_locations").insert({
    city: currentMayorCity,
    title,
    description,
    position_x: x,
    position_y: y,
    target_url: url || null,
    created_by: currentUser.id,
  });

  if (error) {
    console.error(error);
    showNotification("Байршил нэмэхэд алдаа гарлаа.", "error");
    return;
  }

  showNotification("Байршил нэмэгдлээ.", "success");
  await renderMayorMap();
}

// БАЙРШИЛ ЗАСАХ
async function editMayorMapLocation(id) {
  const { data: item, error } = await supabaseClient
    .from("city_map_locations")
    .select("*")
    .eq("id", id)
    .eq("city", currentMayorCity)
    .single();

  if (error || !item) {
    showNotification("Байршил олдсонгүй.", "error");
    return;
  }

  const title = prompt("Байршлын нэр:", item.title);
  if (title === null) return;

  const description = prompt("Тайлбар:", item.description || "");
  if (description === null) return;

  const x = Number(prompt("X координат (0–100):", item.position_x));
  const y = Number(prompt("Y координат (0–100):", item.position_y));
  const url = prompt("Шилжих хуудасны URL:", item.target_url || "");

  if (
    !title.trim() ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    x < 0 ||
    x > 100 ||
    y < 0 ||
    y > 100
  ) {
    showNotification("Мэдээллээ зөв оруулна уу.", "error");
    return;
  }

  if (url && !/^https?:\/\//i.test(url)) {
    showNotification("URL буруу байна.", "error");
    return;
  }

  const { error: updateError } = await supabaseClient
    .from("city_map_locations")
    .update({
      title: title.trim(),
      description: description.trim(),
      position_x: x,
      position_y: y,
      target_url: url.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("city", currentMayorCity);

  if (updateError) {
    console.error(updateError);
    showNotification("Байршил засахад алдаа гарлаа.", "error");
    return;
  }

  showNotification("Байршил шинэчлэгдлээ.", "success");
  await renderMayorMap();
}

// БАЙРШИЛ УСТГАХ
async function deleteMayorMapLocation(id) {
  if (!confirm("Энэ байршлыг устгах уу?")) return;

  const { error } = await supabaseClient
    .from("city_map_locations")
    .delete()
    .eq("id", id)
    .eq("city", currentMayorCity);

  if (error) {
    console.error(error);
    showNotification("Байршил устгахад алдаа гарлаа.", "error");
    return;
  }

  showNotification("Байршил устгагдлаа.", "success");
  await renderMayorMap();
}
// ===================================
// CITIZEN EDIT
// ===================================

// =====================================
// CITIZEN EDIT OWN PROFILE - SUPABASE
// =====================================

async function editCitizen() {
  // ===================================
  // PROFILE AVATAR UPLOAD
  // ===================================

  async function uploadProfileAvatar() {
    const input = document.getElementById("avatarInput");
    const file = input?.files?.[0];

    if (!file) {
      showNotification("Эхлээд зураг сонгоно уу.", "error");
      return;
    }

    const allowedExtensions = ["jpg", "jpeg", "png", "svg", "webp"];

    const extension = file.name.split(".").pop().toLowerCase();

    if (!allowedExtensions.includes(extension)) {
      showNotification(
        "JPG, JPEG, PNG, SVG эсвэл WEBP зураг сонгоно уу.",
        "error",
      );
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showNotification("Зургийн хэмжээ 5MB-аас хэтэрч болохгүй.", "error");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showNotification("Зургийн хэмжээ 5MB-аас хэтэрч болохгүй.", "error");
      return;
    }

    try {
      const {
        data: { user },
        error: authError,
      } = await supabaseClient.auth.getUser();

      if (authError || !user) {
        throw new Error("Та эхлээд нэвтэрнэ үү.");
      }

      const extension = file.name.split(".").pop().toLowerCase();
      const filePath = `${user.id}/${Date.now()}.${extension}`;

      const { error: uploadError } = await supabaseClient.storage
        .from("citizen-avatars")
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { data: publicData } = supabaseClient.storage
        .from("citizen-avatars")
        .getPublicUrl(filePath);

      const avatarUrl = publicData.publicUrl;

      const { data: updatedCitizen, error: updateError } = await supabaseClient
        .from("citizens")
        .update({ avatar_url: avatarUrl })
        .eq("id", user.id)
        .select()
        .single();

      if (updateError) throw updateError;

      currentUser = updatedCitizen;

      const preview = document.getElementById("accountAvatarPreview");
      if (preview) preview.src = avatarUrl;

      const headerAvatar = document.getElementById("profileAvatar");
      if (headerAvatar) headerAvatar.src = avatarUrl;

      input.value = "";

      showNotification("Профайл зураг амжилттай хадгалагдлаа.", "success");
    } catch (error) {
      console.error("Avatar upload error:", error);
      showNotification(
        "Зураг хадгалахад алдаа гарлаа: " + error.message,
        "error",
      );
    }
  }
  const { data: authData, error: authError } =
    await supabaseClient.auth.getUser();

  const user = authData?.user;

  if (authError || !user) {
    alert("Та эхлээд нэвтэрнэ үү.");
    return;
  }

  const { data: citizen, error } = await supabaseClient
    .from("citizens")
    .select("*")
    .eq("id", user.id)
    .single();

  if (error || !citizen) {
    console.error(error);
    alert("Таны бүртгэлийн мэдээллийг олсонгүй.");
    return;
  }

  const surname = prompt("Овог:", citizen.surname || "");
  if (surname === null) return;

  const name = prompt("Нэр:", citizen.name || "");
  if (name === null) return;

  // Зөвшөөрөгдсөн 5 хот
  const cities = ["Arcelia", "Solmeria", "Aurevayne", "Eldoria", "Vaelthera"];

  const cityMessage =
    "Хот сонгоно уу:\n\n" +
    cities.map((city, i) => `${i + 1}. ${city}`).join("\n") +
    "\n\nОдоогийн хот: " +
    (citizen.city || "");

  const cityChoice = prompt(cityMessage);

  if (cityChoice === null) return;

  const cityIndex = Number(cityChoice);

  let city;

  if (cities.includes(cityChoice.trim())) {
    city = cityChoice.trim();
  } else if (
    Number.isInteger(cityIndex) &&
    cityIndex >= 1 &&
    cityIndex <= cities.length
  ) {
    city = cities[cityIndex - 1];
  } else {
    alert("Зөвхөн жагсаалтад байгаа 5 хотоос сонгоно уу.");
    return;
  }

  const house = prompt("Өргөө:", citizen.house || "");
  if (house === null) return;

  const tsol = prompt("Цол:", citizen.tsol || "");
  if (tsol === null) return;

  const albantushaal = prompt("Албан тушаал:", citizen.albantushaal || "");
  if (albantushaal === null) return;

  const character = prompt("Анхдагч дүр:", citizen.character_name || "");
  if (character === null) return;

  const secondCharacter = prompt(
    "Хоёрдогч дүр:",
    citizen.second_character_name || "",
  );
  if (secondCharacter === null) return;

  const now = new Date().toISOString();

  const updateData = {
    surname: surname.trim(),
    name: name.trim(),
    city: city,
    house: house.trim(),
    tsol: tsol.trim(),
    albantushaal: albantushaal.trim(),
    character_name: character.trim(),
    second_character_name: secondCharacter.trim(),
  };

  if (character.trim() !== (citizen.character_name || "")) {
    updateData.primary_character_updated_at = now;
  }

  if (secondCharacter.trim() !== (citizen.second_character_name || "")) {
    updateData.secondary_character_updated_at = now;
  }

  const { data: updatedCitizen, error: updateError } = await supabaseClient
    .from("citizens")
    .update(updateData)
    .eq("id", user.id)
    .select()
    .maybeSingle();

  if (updateError) {
    console.error("Profile update error:", updateError);
    alert("Мэдээлэл хадгалахад алдаа гарлаа: " + updateError.message);
    return;
  }

  if (!updatedCitizen) {
    alert("Мэдээлэл шинэчлэгдсэнгүй. Supabase RLS UPDATE policy-г шалгана уу.");
    return;
  }

  currentUser = updatedCitizen;

  showNotification("Таны мэдээлэл шинэчлэгдлээ.", "success");

  await renderDashboard();
}

// ===================================
// PUBLIC ARCHIVE
// ===================================

// ===================================
// ADMIN LOGIN
// ===================================

async function adminLogin() {
  const email = document.getElementById("adminEmail").value.trim();
  const password = document.getElementById("adminPassword").value;

  if (!email || !password) {
    showNotification("Имэйл болон нууц үгээ оруулна уу.", "error");
    return;
  }

  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      showNotification("Имэйл эсвэл нууц үг буруу байна.", "error");
      return;
    }

    const user = data.user;

    if (user.app_metadata?.role !== "admin") {
      await supabaseClient.auth.signOut();
      showNotification("Танд админы эрх байхгүй байна.", "error");
      return;
    }
    sessionStorage.setItem("everellisAdmin", "true");

    showNotification("Админ эрхээр амжилттай нэвтэрлээ.", "success");

    window.location.replace("about.html");
  } catch (error) {
    console.error("Admin login error:", error);
    showNotification("Алдаа гарлаа. Дахин оролдоно уу.", "error");
  }
}

// ===================================
// ADMIN PANEL
// ===================================

async function renderAdmin() {
  try {
    // 1. Админы эрх шалгах
    const { data: authData, error: authError } =
      await supabaseClient.auth.getUser();

    if (
      authError ||
      !authData.user ||
      authData.user.app_metadata?.role !== "admin"
    ) {
      showSection("loginSection");
      return;
    }
    await renderAdminLaws();

    // 2. Иргэдийн мэдээлэл авах
    const { data: citizens, error } = await supabaseClient
      .from("citizens")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    const pending = citizens.filter((c) => c.status === "pending");
    const approved = citizens.filter((c) => c.status === "approved");

    // 3. Бүх гүйлгээг авах
    const { data: transactions, error: transactionError } = await supabaseClient
      .from("transactions")
      .select("*")
      .order("created_at", { ascending: false });

    if (transactionError) throw transactionError;
    adminReportTransactions = transactions;
    adminReportCitizens = citizens;

    const citizenFilter = document.getElementById("transactionCitizenFilter");

    if (citizenFilter) {
      const previousValue = citizenFilter.value;

      citizenFilter.innerHTML =
        '<option value="all">Бүх иргэн</option>' +
        citizens
          .filter((c) => c.status === "approved")
          .map(
            (c) => `
        <option value="${c.id}">
          ${escapeHTML(c.surname + " " + c.name)}
        </option>
      `,
          )
          .join("");

      citizenFilter.value = previousValue;
    }
    // 4. Санхүүгийн тооцоолол
    const totalBalance = approved.reduce(
      (sum, c) => sum + Number(c.balance || 0),
      0,
    );

    const totalIncome = transactions
      .filter((t) => t.type === "income")
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);

    const totalExpense = transactions
      .filter((t) => t.type === "expense")
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);

    // 5. Тайлангийн мэдээлэл харуулах
    document.getElementById("reportCitizenCount").textContent = approved.length;

    document.getElementById("reportBalance").textContent =
      totalBalance.toLocaleString("en-US") + " VD";

    document.getElementById("reportIncome").textContent =
      totalIncome.toLocaleString("en-US") + " VD";

    document.getElementById("reportExpense").textContent =
      totalExpense.toLocaleString("en-US") + " VD";

    // 6. Сүүлийн 10 гүйлгээ
    renderFilteredTransactions(transactions.slice(0, 10));

    // 7. Хүлээгдэж буй хүсэлтүүд
    document.getElementById("pendingCount").textContent = pending.length;

    document.getElementById("pendingList").innerHTML =
      pending.length === 0
        ? "<p>Шинэ хүсэлт байхгүй байна.</p>"
        : pending
            .map(
              (c) => `
          <div class="admin-card">
            <h3>${escapeHTML(c.surname)} ${escapeHTML(c.name)}</h3>
            <p>Имэйл: ${escapeHTML(c.email || "")}</p>
            <p>Нэвтрэх нэр: ${escapeHTML(c.username)}</p>
           <p>Анхдагч дүр: ${escapeHTML(c.character_name)}</p>
<p class="character-update-date">
  Анхдагч дүр шинэчилсэн:
  ${formatCharacterUpdateDate(c.primary_character_updated_at)}
</p>

<p>Хоёрдогч дүр: ${escapeHTML(c.second_character_name)}</p>
<p class="character-update-date">
  Хоёрдогч дүр шинэчилсэн:
  ${formatCharacterUpdateDate(c.secondary_character_updated_at)}
</p>
            <p>Хот: ${escapeHTML(c.city)}</p>
            <p>Өргөө: ${escapeHTML(c.house)}</p>
            <p>Цол: ${escapeHTML(c.tsol)}</p>
            <p>Албан тушаал: ${escapeHTML(c.albantushaal)}</p>

            <div class="admin-actions">
              <button onclick="approveCitizen('${c.id}')">
                APPROVE
              </button>

              <button class="danger-button"
                onclick="rejectCitizen('${c.id}')">
                REJECT
              </button>
            </div>
          </div>
        `,
            )
            .join("");

    // 8. Баталгаажсан иргэд
    document.getElementById("citizenCount").textContent = approved.length;

    const searchInput = document.getElementById("adminSearch");
    const search = (searchInput?.value || "").toLowerCase().trim();

    const filtered = approved.filter((c) =>
      [
        c.surname,
        c.name,
        c.tsol,
        c.albantushaal,
        c.character_name,
        c.second_character_name,
        c.account_number,
      ]
        .join(" ")
        .toLowerCase()
        .includes(search),
    );

    document.getElementById("adminList").innerHTML =
      filtered.length === 0
        ? "<p>Баталгаажсан иргэн олдсонгүй.</p>"
        : filtered
            .map(
              (c) => `
          <div class="admin-card">
            <h3>${escapeHTML(c.surname)} ${escapeHTML(c.name)}</h3>
            <p>Имэйл: ${escapeHTML(c.email || "")}</p>
            <p>Нэвтрэх нэр: ${escapeHTML(c.username)}</p>
           <p>Анхдагч дүр: ${escapeHTML(c.character_name)}</p>
<p class="character-update-date">
  Анхдагч дүр шинэчилсэн:
  ${formatCharacterUpdateDate(c.primary_character_updated_at)}
</p>

<p>Хоёрдогч дүр: ${escapeHTML(c.second_character_name)}</p>
<p class="character-update-date">
  Хоёрдогч дүр шинэчилсэн:
  ${formatCharacterUpdateDate(c.secondary_character_updated_at)}
</p>
            <p>Хот: ${escapeHTML(c.city)}</p>
            <p>Өргөө: ${escapeHTML(c.house)}</p>
            <p>
  Бүртгүүлсэн огноо:
  ${
    c.created_at
      ? new Date(c.created_at).toLocaleString("mn-MN", {
          timeZone: "Asia/Ulaanbaatar",
          year: "numeric",
          month: "long",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "Огноо бүртгэгдээгүй"
  }
</p>
            <p>
  Бүртгүүлсэн:
  ${
    c.created_at
      ? new Date(c.created_at).toLocaleString("mn-MN", {
          timeZone: "Asia/Ulaanbaatar",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "Мэдээлэл байхгүй"
  }
</p>
            <p>Цол: ${escapeHTML(c.tsol)}</p>
            <p>Албан тушаал: ${escapeHTML(c.albantushaal)}</p>
            <p>Данс: ${escapeHTML(c.account_number)}</p>
            <p>Үлдэгдэл: ${Number(c.balance || 0).toLocaleString("en-US")} VD</p>

            <div class="admin-actions">
              <button onclick="adminEdit('${c.id}')">ЗАСАХ</button>
              <button onclick="adminBalance('${c.id}')">ДАНС ЗАСАХ</button>
              <button onclick="adminViewStatement('${c.id}')">
                ДАНСНЫ ХУУЛГА
              </button>
              <button class="danger-button"
                onclick="deleteCitizen('${c.id}')">
                УСТГАХ
              </button>
            </div>
          </div>
        `,
            )
            .join("");
    // 9. Хотын даргын удирдлагыг ачаалах
    await renderCityMayorManagement();
  } catch (error) {
    console.error("Admin render error:", error);
    showNotification("Админ мэдээлэл татахад алдаа гарлаа.", "error");
  }
}

// ===================================
// APPROVE CITIZEN
// ===================================

async function approveCitizen(id) {
  try {
    const { data: authData } = await supabaseClient.auth.getUser();

    if (authData.user?.app_metadata?.role !== "admin") {
      showNotification("Админы эрх шаардлагатай.", "error");
      return;
    }

    const { error } = await supabaseClient
      .from("citizens")
      .update({ status: "approved" })
      .eq("id", id)
      .eq("status", "pending");

    if (error) throw error;

    showNotification("Иргэний бүртгэл баталгаажлаа!", "success");
    await renderAdmin();
    await renderAdminPublications();
  } catch (error) {
    console.error(error);
    showNotification("Бүртгэл батлахад алдаа гарлаа.", "error");
  }
}

// ===================================
// REJECT CITIZEN
// ===================================

async function rejectCitizen(id) {
  if (!confirm("Энэ иргэний хүсэлтээс татгалзах уу?")) return;

  try {
    const { data: authData } = await supabaseClient.auth.getUser();

    if (authData.user?.app_metadata?.role !== "admin") {
      showNotification("Админы эрх шаардлагатай.", "error");
      return;
    }

    const { error } = await supabaseClient
      .from("citizens")
      .update({ status: "rejected" })
      .eq("id", id)
      .eq("status", "pending");

    if (error) throw error;

    showNotification("Хүсэлтээс татгалзлаа.", "success");
    await renderAdmin();
  } catch (error) {
    console.error(error);
    showNotification("Хүсэлт татгалзахад алдаа гарлаа.", "error");
  }
}

// ===================================
// ADMIN EDIT CITIZEN
// ===================================

// =====================================
// ADMIN EDIT CITIZEN - SUPABASE
// =====================================

async function adminEdit(id) {
  const { data: authData, error: authError } =
    await supabaseClient.auth.getUser();

  const user = authData?.user;

  console.log("ADMIN EDIT CHECK:", {
    user,
    app_metadata: user?.app_metadata,
    role: user?.app_metadata?.role,
    error: authError,
  });

  if (authError || !user || user.app_metadata?.role !== "admin") {
    alert("Админ эрх шаардлагатай.");
    return;
  }

  const { data: c, error } = await supabaseClient
    .from("citizens")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !c) {
    alert("Иргэний мэдээлэл олдсонгүй.");
    return;
  }

  const surname = prompt("Овог:", c.surname || "");
  if (surname === null) return;

  const name = prompt("Нэр:", c.name || "");
  if (name === null) return;

  const character = prompt("Анхдагч дүр:", c.character_name || "");
  if (character === null) return;

  const secondCharacter = prompt(
    "Хоёрдогч дүр:",
    c.second_character_name || "",
  );
  if (secondCharacter === null) return;

  const city = prompt("Хот:", c.city || "");
  if (city === null) return;

  const house = prompt("Өргөө:", c.house || "");
  if (house === null) return;
  const tsol = prompt("Цол:", c.tsol || "");
  if (tsol === null) return;

  const albantushaal = prompt("Албан тушаал:", c.albantushaal || "");
  if (albantushaal === null) return;
  const account_number = prompt("Данс:", c.account_number || "");
  if (account_number === null) return;

  const now = new Date().toISOString();

  const updateData = {
    surname: surname.trim(),
    name: name.trim(),
    character_name: character.trim(),
    second_character_name: secondCharacter.trim(),
    city: city.trim(),
    house: house.trim(),
    tsol: tsol.trim(),
    albantushaal: albantushaal.trim(),
    account_number: account_number.trim(),
  };

  if (character.trim() !== (c.character_name || "")) {
    updateData.primary_character_updated_at = now;
  }

  if (secondCharacter.trim() !== (c.second_character_name || "")) {
    updateData.secondary_character_updated_at = now;
  }

  const { error: updateError } = await supabaseClient
    .from("citizens")
    .update(updateData)
    .eq("id", id);

  if (updateError) {
    console.error(updateError);
    alert("Мэдээлэл засахад алдаа гарлаа: " + updateError.message);
    return;
  }

  showNotification("Иргэний мэдээлэл шинэчлэгдлээ.", "success");
  await renderAdmin();
}

// =====================================
// DELETE CITIZEN - SUPABASE
// =====================================

async function deleteCitizen(id) {
  const { data: authData, error: authError } =
    await supabaseClient.auth.getUser();

  if (authError || authData.user?.app_metadata?.role !== "admin") {
    alert("Админ эрх шаардлагатай.");
    return;
  }

  if (!confirm("Энэ иргэний бүртгэлийг устгах уу?")) return;

  const { error } = await supabaseClient.from("citizens").delete().eq("id", id);

  if (error) {
    console.error(error);
    alert("Устгахад алдаа гарлаа: " + error.message);
    return;
  }

  showNotification("Иргэний бүртгэл устгагдлаа.", "success");
  await renderAdmin();
}
// ===================================
// ADMIN TRANSACTION SYSTEM
// ===================================

async function adminBalance(id) {
  const { data: authData, error: authError } =
    await supabaseClient.auth.getUser();

  const user = authData?.user;

  if (authError || !user || user.app_metadata?.role !== "admin") {
    showNotification("Админы эрх шаардлагатай.", "error");
    return;
  }

  const description = prompt("Гүйлгээний утга:");

  if (description === null || !description.trim()) {
    showNotification("Гүйлгээний утгаа оруулна уу.", "error");
    return;
  }

  const type = prompt("Гүйлгээний төрөл оруулна уу:\n1 - Орлого\n2 - Зарлага");

  if (type === null) return;

  if (type !== "1" && type !== "2") {
    showNotification("1 эсвэл 2 гэж сонгоно уу.", "error");
    return;
  }

  const amountInput = prompt("Мөнгөн дүн:");

  if (amountInput === null) return;

  const amount = Number(amountInput);

  if (!Number.isFinite(amount) || amount <= 0) {
    showNotification("Зөв мөнгөн дүн оруулна уу.", "error");
    return;
  }

  const transactionType = type === "1" ? "income" : "expense";

  try {
    const { data, error } = await supabaseClient.rpc(
      "admin_record_transaction",
      {
        p_citizen_id: id,
        p_type: transactionType,
        p_description: description.trim(),
        p_amount: amount,
      },
    );

    if (error) throw error;

    showNotification(
      transactionType === "income"
        ? "Орлого амжилттай бүртгэгдлээ."
        : "Зарлага амжилттай бүртгэгдлээ.",
      "success",
    );

    await renderAdmin();
  } catch (error) {
    console.error("Transaction error:", error);

    showNotification(error.message || "Гүйлгээ хийхэд алдаа гарлаа.", "error");
  }
}

// ===================================
// ADMIN VIEW CITIZEN STATEMENT
// ===================================

async function adminViewStatement(id) {
  const { data: authData, error: authError } =
    await supabaseClient.auth.getUser();

  if (authError || authData?.user?.app_metadata?.role !== "admin") {
    showNotification("Админы эрх шаардлагатай.", "error");
    return;
  }
  const citizen = getCitizens().find((c) => c.id === id);

  if (!citizen) return;

  const transactions = citizen.transactions || [];

  if (transactions.length === 0) {
    alert("Энэ дансанд гүйлгээ бүртгэгдээгүй байна.");
    return;
  }

  const statement = transactions
    .map((t) => {
      const date = new Date(t.date).toLocaleString("mn-MN");
      const sign = t.type === "expense" ? "-" : "+";

      return `${date}\n${t.description}\n${sign}${Number(t.amount).toLocaleString("en-US")} ₮`;
    })
    .join("\n\n");

  alert(
    `${citizen.character} — ДАНСНЫ ХУУЛГА\n\n${statement}\n\nҮлдэгдэл: ${Number(citizen.balance).toLocaleString("en-US")} ₮`,
  );
}

// ===================================
// DELETE CITIZEN
// ===================================

// ===================================
// LOGOUT
// ===================================

async function logout() {
  try {
    const { error } = await supabaseClient.auth.signOut();

    if (error) throw error;

    currentUser = null;

    sessionStorage.removeItem("everellisUser");
    sessionStorage.removeItem("everellisAdmin");

    window.location.replace("index.html");
  } catch (error) {
    console.error("Logout error:", error);
    showNotification("Системээс гарахад алдаа гарлаа.", "error");
  }
}
// ===================================
// EVERELLIS CUSTOM NOTIFICATION
// ===================================

let notificationTimer;

function showNotification(message, type = "success") {
  const notification = document.getElementById("notification");
  const title = document.getElementById("notificationTitle");
  const text = document.getElementById("notificationMessage");
  const icon = document.getElementById("notificationIcon");

  if (!notification || !title || !text || !icon) {
    console.error("Notification HTML элемент олдсонгүй!");
    return;
  }

  clearTimeout(notificationTimer);

  notification.classList.remove("success", "error", "show");

  if (type === "success") {
    title.textContent = "АМЖИЛТТАЙ";
    icon.textContent = "✓";
    notification.classList.add("success");
  } else {
    title.textContent = "АНХААРУУЛГА";
    icon.textContent = "!";
    notification.classList.add("error");
  }

  text.textContent = message;

  requestAnimationFrame(() => {
    notification.classList.add("show");
  });

  notificationTimer = setTimeout(hideNotification, 3500);
}

function hideNotification() {
  const notification = document.getElementById("notification");

  if (notification) {
    notification.classList.remove("show");
  }
}
function formatCharacterUpdateDate(date) {
  if (!date) return "Одоогоор шинэчлээгүй";

  return new Intl.DateTimeFormat("mn-MN", {
    timeZone: "Asia/Ulaanbaatar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}
function formatCharacterUpdateDate(date) {
  if (!date) return "Одоогоор шинэчлээгүй";

  return new Intl.DateTimeFormat("mn-MN", {
    timeZone: "Asia/Ulaanbaatar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}
// ===================================
// HTML TEXT PROTECTION
// ===================================

function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );
}

// ===================================
// INITIALIZATION
// ===================================

// =====================================
// ACCOUNT PAGE INITIALIZATION
// =====================================

document.addEventListener("DOMContentLoaded", async function () {
  try {
    // Нийтийн архивыг нээх
    if (location.hash === "#archive") {
      await showSection("archiveSection");
      return;
    }

    // Supabase session шалгах
    const {
      data: { session },
      error,
    } = await supabaseClient.auth.getSession();

    if (error) throw error;

    // Нэвтрээгүй хэрэглэгч
    if (!session) {
      currentUser = null;

      if (location.hash === "#register") {
        await showSection("registerSection");
      } else {
        await showSection("loginSection");
      }

      return;
    }

    const user = session.user;

    // Админ хэрэглэгч
    if (user.app_metadata?.role === "admin") {
      currentUser = user;
      await showSection("adminSection");
      return;
    }

    // Иргэний мэдээлэл шалгах
    const { data: citizen, error: citizenError } = await supabaseClient
      .from("citizens")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    if (citizenError) throw citizenError;

    // Баталгаажаагүй хэрэглэгч
    if (!citizen || citizen.status !== "approved") {
      await supabaseClient.auth.signOut();
      currentUser = null;
      await showSection("loginSection");
      return;
    }

    // Баталгаажсан иргэн профайл хэсэгтээ үлдэнэ
    currentUser = citizen;
    sessionStorage.setItem("everellisUser", citizen.id);

    await showSection("dashboardSection");
  } catch (error) {
    console.error("Account initialization error:", error);
    currentUser = null;
    await showSection("loginSection");
  }
});
async function getTransactionCardImage(transaction) {
  const path = transaction.transfer_card_image_path;

  if (!path) return "";

  // Corounne Everellis — private Storage зураг
  if (transaction.transfer_card_type === "corounne-everellis") {
    const { data, error } = await supabaseClient.storage
      .from("citizen-card-designs")
      .createSignedUrl(path, 3600);

    if (error) {
      console.error("Transaction card image error:", error);
      return "";
    }

    return data.signedUrl;
  }

  // Бусад карт — website-ийн static зураг
  return path;
}

async function renderMyStatement(citizen) {
  const statementBox = document.getElementById("myStatement");

  if (!statementBox) return;

  statementBox.innerHTML = `
    <h2 class="gold-text">МИНИЙ ДАНСНЫ ХУУЛГА</h2>
    <p class="description">Гүйлгээ ачаалж байна...</p>
  `;

  try {
    const { data: transactions, error } = await supabaseClient
      .from("transactions")
      .select("*")
      .eq("citizen_id", citizen.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    if (!transactions || transactions.length === 0) {
      statementBox.innerHTML = `
        <h2 class="gold-text">МИНИЙ ДАНСНЫ ХУУЛГА</h2>
        <p class="description">Одоогоор гүйлгээ хийгдээгүй байна.</p>
      `;
      return;
    }

    const transactionHTML = await Promise.all(
      transactions.map(async (t) => {
        const isExpense = t.type === "expense";
        const sign = isExpense ? "-" : "+";
        const date = new Date(t.created_at).toLocaleString("mn-MN");

        const cardImage = await getTransactionCardImage(t);

        return `
          <div class="transaction-item">

            <div class="transaction-info">
              <strong>${escapeHTML(t.description || "Гүйлгээ")}</strong>

              <small>${date}</small>

              ${
                t.counterparty_account
                  ? `<small>Харилцсан данс: ${escapeHTML(t.counterparty_account)}</small>`
                  : ""
              }

              ${
                t.counterparty_name
                  ? `<small>Харилцагч: ${escapeHTML(t.counterparty_name)}</small>`
                  : ""
              }

              ${
                cardImage
                  ? `
                    <div class="transaction-card">
                      <img
                        src="${escapeHTML(cardImage)}"
                        class="transaction-card-image"
                        alt="Шилжүүлэгт ашигласан карт"
                      />
                    </div>
                  `
                  : ""
              }
            </div>

            <strong class="${isExpense ? "expense-text" : "income-text"}">
              ${sign}${Number(t.amount).toLocaleString("en-US")} VD
            </strong>

          </div>
        `;
      }),
    );

    statementBox.innerHTML = `
      <h2 class="gold-text">МИНИЙ ДАНСНЫ ХУУЛГА</h2>
      ${transactionHTML.join("")}
    `;
  } catch (error) {
    console.error("Statement error:", error);

    statementBox.innerHTML = `
      <h2 class="gold-text">МИНИЙ ДАНСНЫ ХУУЛГА</h2>
      <p class="description">Гүйлгээний мэдээлэл ачааллахад алдаа гарлаа.</p>
    `;
  }
}

// =====================================
// EVERELLIS EVENT MANAGEMENT
// =====================================

const eventStorageKey = "everellisEvents";

// EVENT DATA
function getEvents() {
  try {
    return JSON.parse(localStorage.getItem(eventStorageKey) || "[]");
  } catch {
    return [];
  }
}

function saveEvents(events) {
  localStorage.setItem(eventStorageKey, JSON.stringify(events));
}

// ADMIN AUTH CHECK
function isEventAdmin() {
  return sessionStorage.getItem("everellisAdmin") === "true";
}

// EVENT FORM

// =====================================
// EVENT FORM INITIALIZATION
// =====================================

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("eventForm");

  if (!form) return;

  form.addEventListener("submit", saveEvent);

  renderAdminEvents();
});

// SAVE / EDIT EVENT
function saveEvent(e) {
  e.preventDefault();

  if (!isEventAdmin()) {
    showNotification("Админаар нэвтэрнэ үү.", "error");
    return;
  }

  const id = document.getElementById("eventEditId").value;

  const title = document.getElementById("eventTitle").value.trim();
  const category = document.getElementById("eventCategory").value;
  const date = document.getElementById("eventDate").value;
  const location = document.getElementById("eventLocation").value.trim();
  const image = document.getElementById("eventImage").value.trim();
  const description = document.getElementById("eventDescription").value.trim();

  if (!title || !date || !location || !description) {
    showNotification("Бүх шаардлагатай мэдээллийг бөглөнө үү.", "error");
    return;
  }

  if (image) {
    try {
      const imageURL = new URL(image);

      if (!["http:", "https:"].includes(imageURL.protocol)) {
        throw new Error("Invalid URL");
      }
    } catch {
      showNotification("Зургийн URL буруу байна.", "error");
      return;
    }
  }

  const events = getEvents();

  if (id) {
    const index = events.findIndex((event) => String(event.id) === id);

    if (index === -1) return;

    events[index] = {
      ...events[index],
      title,
      category,
      date,
      location,
      image,
      description,
    };

    showNotification("Эвент шинэчлэгдлээ.", "success");
  } else {
    events.push({
      id: Date.now(),
      title,
      category,
      date,
      location,
      image,
      description,
      published: false,
      createdAt: new Date().toISOString(),
    });

    showNotification("Шинэ эвент хадгалагдлаа.", "success");
  }

  saveEvents(events);

  document.getElementById("eventForm").reset();
  document.getElementById("eventEditId").value = "";

  renderAdminEvents();
}

// ADMIN EVENT LIST
function renderAdminEvents() {
  const list = document.getElementById("adminEventList");
  const count = document.getElementById("eventAdminCount");

  if (!list || !count) return;

  const events = getEvents();

  count.textContent = events.length + " эвент";

  if (!events.length) {
    list.innerHTML = "<p class='description'>Одоогоор эвент байхгүй байна.</p>";
    return;
  }

  list.innerHTML = events
    .slice()
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .map(
      (event) => `
      <div class="admin-card">
        <h3>${escapeHTML(event.title)}</h3>

        <p>Төрөл: ${escapeHTML(event.category)}</p>
        <p>Огноо: ${new Date(event.date).toLocaleString("mn-MN")}</p>
        <p>Байршил: ${escapeHTML(event.location)}</p>

        <p>
          Төлөв:
          <strong>
            ${event.published ? "НИЙТЛЭГДСЭН" : "НООРОГ"}
          </strong>
        </p>

        <div class="admin-actions">

          <button onclick="toggleEventPublish(${event.id})">
            ${event.published ? "НУУХ" : "НИЙТЛЭХ"}
          </button>

          <button onclick="editEvent(${event.id})">
            ЗАСАХ
          </button>

          <button class="danger-button"
            onclick="deleteEvent(${event.id})">
            УСТГАХ
          </button>

        </div>
      </div>
    `,
    )
    .join("");
}

// EDIT EVENT
function editEvent(id) {
  if (!isEventAdmin()) return;

  const event = getEvents().find((item) => item.id === id);

  if (!event) return;

  document.getElementById("eventEditId").value = event.id;
  document.getElementById("eventTitle").value = event.title;
  document.getElementById("eventCategory").value = event.category;
  document.getElementById("eventDate").value = event.date;
  document.getElementById("eventLocation").value = event.location;
  document.getElementById("eventImage").value = event.image || "";
  document.getElementById("eventDescription").value = event.description;

  document.getElementById("eventForm").scrollIntoView({
    behavior: "smooth",
  });
}

// CANCEL EDIT
function cancelEventEdit() {
  const form = document.getElementById("eventForm");

  if (!form) return;

  form.reset();
  document.getElementById("eventEditId").value = "";
}

// PUBLISH / HIDE
function toggleEventPublish(id) {
  if (!isEventAdmin()) return;

  const events = getEvents();

  const event = events.find((item) => item.id === id);

  if (!event) return;

  event.published = !event.published;

  saveEvents(events);
  renderAdminEvents();

  showNotification(
    event.published
      ? "Эвент амжилттай нийтлэгдлээ."
      : "Эвент нийтлэлээс хасагдлаа.",
    "success",
  );
}

// DELETE EVENT
function deleteEvent(id) {
  if (!isEventAdmin()) return;

  if (!confirm("Энэ эвентийн мэдээллийг устгах уу?")) return;

  const events = getEvents().filter((event) => event.id !== id);

  saveEvents(events);
  renderAdminEvents();

  showNotification("Эвент устгагдлаа.", "success");
}
let adminReportTransactions = [];
let adminReportCitizens = [];

function filterAdminTransactions() {
  const type = document.getElementById("transactionTypeFilter").value;
  const citizenId = document.getElementById("transactionCitizenFilter").value;
  const date = document.getElementById("transactionDateFilter").value;

  const filtered = adminReportTransactions.filter((t) => {
    const matchesType = type === "all" || t.type === type;
    const matchesCitizen = citizenId === "all" || t.citizen_id === citizenId;

    const transactionDate = new Date(t.created_at).toLocaleDateString("en-CA");

    const matchesDate = !date || transactionDate === date;

    return matchesType && matchesCitizen && matchesDate;
  });

  renderFilteredTransactions(filtered);
}

function renderFilteredTransactions(transactions) {
  const box = document.getElementById("recentTransactions");

  if (!box) return;

  if (transactions.length === 0) {
    box.innerHTML = "<p>Тохирох гүйлгээ олдсонгүй.</p>";
    return;
  }

  box.innerHTML = transactions
    .map((t) => {
      const citizen = adminReportCitizens.find((c) => c.id === t.citizen_id);
      const isExpense = t.type === "expense";
      const sign = isExpense ? "-" : "+";
      const citizenName = citizen
        ? `${citizen.surname} ${citizen.name}`
        : "Тодорхойгүй иргэн";

      return `
      <div class="transaction-item">
        <div>
          <strong>${escapeHTML(citizenName)}</strong>
          <p>${escapeHTML(t.description)}</p>
          <small>${new Date(t.created_at).toLocaleString("mn-MN")}</small>
        </div>

        <strong class="${isExpense ? "expense-text" : "income-text"}">
          ${sign}${Number(t.amount).toLocaleString("en-US")} VD
        </strong>
      </div>
    `;
    })
    .join("");
}

function resetTransactionFilters() {
  document.getElementById("transactionTypeFilter").value = "all";
  document.getElementById("transactionCitizenFilter").value = "all";
  document.getElementById("transactionDateFilter").value = "";

  filterAdminTransactions();
}

const publicationForm = document.getElementById("publicationForm");

if (publicationForm) {
  publicationForm.addEventListener("submit", async function (e) {
    e.preventDefault();

    const { data: authData, error: authError } =
      await supabaseClient.auth.getUser();

    if (authError || authData.user?.app_metadata?.role !== "admin") {
      showNotification("Админы эрх шаардлагатай.", "error");
      return;
    }

    const editId = document.getElementById("publicationEditId").value;
    const isPublished = document.getElementById("publicationPublish").checked;

    const publication = {
      title: document.getElementById("publicationTitle").value.trim(),
      category: document.getElementById("publicationCategory").value,
      summary: document.getElementById("publicationSummary").value.trim(),
      content: document.getElementById("publicationContent").value.trim(),
      image_url:
        document.getElementById("publicationImage").value.trim() || null,
      is_published: isPublished,
      published_at: isPublished ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    };

    try {
      let result;

      if (editId) {
        result = await supabaseClient
          .from("publications")
          .update(publication)
          .eq("id", editId);
      } else {
        publication.created_by = authData.user.id;

        result = await supabaseClient.from("publications").insert(publication);
      }

      if (result.error) throw result.error;

      showNotification("Мэдээлэл амжилттай хадгалагдлаа.", "success");

      resetPublicationForm();
      await renderAdminPublications();
    } catch (error) {
      console.error("Publication error:", error);
      showNotification("Мэдээлэл хадгалахад алдаа гарлаа.", "error");
    }
  });
}

function resetPublicationForm() {
  document.getElementById("publicationForm").reset();
  document.getElementById("publicationEditId").value = "";
}

async function renderAdminPublications() {
  const box = document.getElementById("adminPublicationList");
  if (!box) return;

  const { data, error } = await supabaseClient
    .from("publications")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    box.textContent = "Мэдээлэл ачаалж чадсангүй.";
    return;
  }

  box.innerHTML =
    data.length === 0
      ? "<p>Одоогоор нийтлэл байхгүй.</p>"
      : data
          .map(
            (p) => `
      <div class="admin-card">
        <h3>${escapeHTML(p.title)}</h3>
        <p>${escapeHTML(p.category)}</p>
        <p>${p.is_published ? "Нийтлэгдсэн" : "Ноорог"}</p>

        <div class="admin-actions">
          <button onclick="editPublication(${p.id})">ЗАСАХ</button>
          <button class="danger-button"
            onclick="deletePublication(${p.id})">УСТГАХ</button>
        </div>
      </div>
    `,
          )
          .join("");
}

async function editPublication(id) {
  const { data, error } = await supabaseClient
    .from("publications")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    showNotification("Нийтлэл олдсонгүй.", "error");
    return;
  }

  document.getElementById("publicationEditId").value = data.id;
  document.getElementById("publicationTitle").value = data.title;
  document.getElementById("publicationCategory").value = data.category;
  document.getElementById("publicationSummary").value = data.summary || "";
  document.getElementById("publicationContent").value = data.content;
  document.getElementById("publicationImage").value = data.image_url || "";
  document.getElementById("publicationPublish").checked = data.is_published;

  document.getElementById("publicationForm").scrollIntoView({
    behavior: "smooth",
  });
}

async function deletePublication(id) {
  if (!confirm("Энэ мэдээллийг устгах уу?")) return;

  const { error } = await supabaseClient
    .from("publications")
    .delete()
    .eq("id", id);

  if (error) {
    showNotification("Устгахад алдаа гарлаа.", "error");
    return;
  }

  showNotification("Мэдээлэл устгагдлаа.", "success");
  await renderAdminPublications();
}

// =====================================
// EVERELLIS LAW MANAGEMENT
// =====================================

let selectedLawId = null;
let selectedChapterId = null;

// ADMIN CHECK
async function isLawAdmin() {
  const { data, error } = await supabaseClient.auth.getUser();

  return !error && data.user && data.user.app_metadata?.role === "admin";
}

// LOAD LAW DOCUMENTS

async function renderAdminLaws() {
  const lawSelect = document.getElementById("adminLawSelect");
  const chapterSelect = document.getElementById("adminChapterSelect");

  if (!lawSelect || !chapterSelect) return;

  if (!(await isLawAdmin())) {
    showNotification("Админы эрх шаардлагатай.", "error");
    return;
  }

  const { data, error } = await supabaseClient
    .from("law_documents")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error) {
    console.error("Law documents error:", error);
    showNotification("Хуулийн мэдээлэл ачаалж чадсангүй.", "error");
    return;
  }

  if (!data || data.length === 0) {
    lawSelect.innerHTML = '<option value="">Хууль олдсонгүй</option>';
    return;
  }

  // Өмнө сонгосон хуулийн ID-г хадгалах
  const previousLawId = selectedLawId;

  lawSelect.innerHTML = "";

  data.forEach((law) => {
    const option = document.createElement("option");
    option.value = String(law.id);
    option.textContent = law.title;
    lawSelect.appendChild(option);
  });

  // Өмнөх сонголт байвал хадгална, үгүй бол эхний хуулийг сонгоно
  const lawStillExists = data.some(
    (law) => String(law.id) === String(previousLawId),
  );

  selectedLawId = lawStillExists ? String(previousLawId) : String(data[0].id);
  lawSelect.value = String(selectedLawId);

  function updateLawStatus() {
    const law = data.find((item) => Number(item.id) === Number(selectedLawId));

    if (!law) return;

    document.getElementById("adminLawStatus").innerHTML = `
      <p>Төлөв:
        <strong>
          ${law.is_published ? "НИЙТЛЭГДСЭН" : "НУУГДСАН"}
        </strong>
      </p>
      <button type="button"
        onclick="toggleLawPublish(${law.id}, ${law.is_published})">
        ${law.is_published ? "ХУУЛЬ НУУХ" : "ХУУЛЬ НИЙТЛЭХ"}
      </button>
    `;
  }

  lawSelect.onchange = async function () {
    selectedLawId = Number(this.value);
    selectedChapterId = null;

    updateLawStatus();
    await renderAdminChapters();
  };

  updateLawStatus();
  await renderAdminChapters();
}

// LOAD CHAPTERS

async function renderAdminChapters() {
  const select = document.getElementById("adminChapterSelect");
  const articleList = document.getElementById("adminLawArticleList");

  if (!selectedLawId || !select) return;

  const { data, error } = await supabaseClient
    .from("law_chapters")
    .select("*")
    .eq("law_id", selectedLawId)
    .order("sort_order", { ascending: true });

  if (error) {
    console.error("Chapter error:", error);
    showNotification("Бүлэг ачаалж чадсангүй.", "error");
    return;
  }

  select.innerHTML = "";

  if (!data || data.length === 0) {
    select.innerHTML = '<option value="">Бүлэг олдсонгүй</option>';
    selectedChapterId = null;

    if (articleList) {
      articleList.innerHTML = "<p>Энэ хуульд бүлэг бүртгэгдээгүй байна.</p>";
    }
    return;
  }

  data.forEach((chapter) => {
    const option = document.createElement("option");
    option.value = chapter.id;
    option.textContent = chapter.chapter_number + " — " + chapter.title;

    select.appendChild(option);
  });

  selectedChapterId = String(select.value);

  // Бүлэг солих үед тухайн бүлгийн зүйлүүдийг харуулах
  select.onchange = async function () {
    selectedChapterId = String(this.value);
    await renderAdminArticles();
  };

  await renderAdminArticles();
}

// LOAD ARTICLES
async function renderAdminArticles() {
  const list = document.getElementById("adminLawArticleList");

  if (!selectedChapterId || !list) return;

  const { data, error } = await supabaseClient
    .from("law_articles")
    .select("*")
    .eq("chapter_id", selectedChapterId)
    .order("sort_order");

  if (error) {
    console.error("Articles error:", error);
    list.innerHTML = "<p>Зүйлүүдийг ачаалж чадсангүй.</p>";
    return;
  }

  if (!data || data.length === 0) {
    list.innerHTML = "<p>Энэ бүлэгт зүйл бүртгэгдээгүй байна.</p>";
    return;
  }

  list.innerHTML = data
    .map(
      (article) => `
    <div class="admin-card">
      <h3>
        ${escapeHTML(article.article_number)} дүгээр зүйл.
        ${escapeHTML(article.title)}
      </h3>

      <p>
        Төлөв:
        <strong>
          ${article.is_published ? "НИЙТЛЭГДСЭН" : "НУУГДСАН"}
        </strong>
      </p>

      <div class="admin-actions">
        <button onclick="editLawArticle(${article.id})">
          ЗАСАХ
        </button>

        <button onclick="toggleLawArticlePublish(${article.id}, ${article.is_published})">
          ${article.is_published ? "НУУХ" : "НИЙТЛЭХ"}
        </button>

        <button class="danger-button"
          onclick="deleteLawArticle(${article.id})">
          УСТГАХ
        </button>
      </div>
    </div>
  `,
    )
    .join("");
}

// CHANGE CHAPTER
document
  .getElementById("adminChapterSelect")
  ?.addEventListener("change", async function () {
    selectedChapterId = Number(this.value);
    await renderAdminArticles();
    resetLawArticleForm();
  });

// CHANGE LAW
document
  .getElementById("adminLawSelect")
  ?.addEventListener("change", async function () {
    selectedLawId = Number(this.value);

    await renderAdminLaws();
  });

// SAVE / EDIT ARTICLE
document
  .getElementById("lawArticleForm")
  ?.addEventListener("submit", async function (e) {
    e.preventDefault();

    if (!(await isLawAdmin())) {
      showNotification("Админы эрх шаардлагатай.", "error");
      return;
    }

    if (!selectedChapterId) {
      showNotification("Эхлээд бүлэг сонгоно уу.", "error");
      return;
    }

    const editId = document.getElementById("lawArticleEditId").value;

    const article = {
      chapter_id: selectedChapterId,
      article_number: document.getElementById("lawArticleNumber").value.trim(),
      title: document.getElementById("lawArticleTitle").value.trim(),
      content: document.getElementById("lawArticleContent").value.trim(),
      is_published: document.getElementById("lawArticlePublish").checked,
      updated_at: new Date().toISOString(),
    };

    if (!article.article_number || !article.title || !article.content) {
      showNotification("Бүх талбарыг бөглөнө үү.", "error");
      return;
    }

    try {
      let result;

      if (editId) {
        result = await supabaseClient
          .from("law_articles")
          .update(article)
          .eq("id", editId);
      } else {
        const { data: lastArticle } = await supabaseClient
          .from("law_articles")
          .select("sort_order")
          .eq("chapter_id", selectedChapterId)
          .order("sort_order", { ascending: false })
          .limit(1)
          .maybeSingle();

        article.sort_order = (lastArticle?.sort_order || 0) + 1;

        result = await supabaseClient.from("law_articles").insert(article);
      }

      if (result.error) throw result.error;

      showNotification("Хуулийн зүйл амжилттай хадгалагдлаа.", "success");

      resetLawArticleForm();
      await renderAdminArticles();
    } catch (error) {
      console.error("Save law article error:", error);
      showNotification(error.message || "Хадгалахад алдаа гарлаа.", "error");
    }
  });

// EDIT ARTICLE
async function editLawArticle(id) {
  if (!(await isLawAdmin())) return;

  const { data, error } = await supabaseClient
    .from("law_articles")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) {
    showNotification("Зүйл олдсонгүй.", "error");
    return;
  }

  document.getElementById("lawArticleEditId").value = data.id;
  document.getElementById("lawArticleNumber").value = data.article_number;
  document.getElementById("lawArticleTitle").value = data.title;
  document.getElementById("lawArticleContent").value = data.content;
  document.getElementById("lawArticlePublish").checked = data.is_published;

  document.getElementById("lawArticleForm").scrollIntoView({
    behavior: "smooth",
  });
}

// RESET FORM
function resetLawArticleForm() {
  document.getElementById("lawArticleForm")?.reset();
  document.getElementById("lawArticleEditId").value = "";
  document.getElementById("lawArticlePublish").checked = true;
}

// DELETE ARTICLE
async function deleteLawArticle(id) {
  if (!(await isLawAdmin())) return;

  if (!confirm("Энэ зүйлийг устгах уу?")) return;

  const { error } = await supabaseClient
    .from("law_articles")
    .delete()
    .eq("id", id);

  if (error) {
    console.error(error);
    showNotification("Устгахад алдаа гарлаа.", "error");
    return;
  }

  showNotification("Зүйл устгагдлаа.", "success");
  await renderAdminArticles();
}

// PUBLISH / HIDE ARTICLE
async function toggleLawArticlePublish(id, currentStatus) {
  if (!(await isLawAdmin())) return;

  const { error } = await supabaseClient
    .from("law_articles")
    .update({ is_published: !currentStatus })
    .eq("id", id);

  if (error) {
    showNotification("Төлөв өөрчилж чадсангүй.", "error");
    return;
  }

  showNotification("Зүйлийн төлөв шинэчлэгдлээ.", "success");
  await renderAdminArticles();
}

// PUBLISH / HIDE CHAPTER
async function toggleLawChapterPublish(id, currentStatus) {
  if (!(await isLawAdmin())) return;

  const { error } = await supabaseClient
    .from("law_chapters")
    .update({ is_published: !currentStatus })
    .eq("id", id);

  if (error) {
    showNotification("Бүлгийн төлөв өөрчилж чадсангүй.", "error");
    return;
  }

  showNotification("Бүлгийн төлөв шинэчлэгдлээ.", "success");
  await renderAdminChapters();
}

// PUBLISH / HIDE LAW
async function toggleLawPublish(id, currentStatus) {
  if (!(await isLawAdmin())) return;

  const { error } = await supabaseClient
    .from("law_documents")
    .update({ is_published: !currentStatus })
    .eq("id", id);

  if (error) {
    showNotification("Хуулийн төлөв өөрчилж чадсангүй.", "error");
    return;
  }

  showNotification("Хуулийн төлөв шинэчлэгдлээ.", "success");
  await renderAdminLaws();
}

async function addLawChapter() {
  if (!(await isLawAdmin())) {
    showNotification("Админы эрх шаардлагатай.", "error");
    return;
  }

  if (!selectedLawId) {
    showNotification("Эхлээд хууль сонгоно уу.", "error");
    return;
  }

  const chapterNumber = prompt("Бүлгийн дугаар оруулна уу. Жишээ: I, II, III");
  if (!chapterNumber || !chapterNumber.trim()) return;

  const chapterTitle = prompt("Бүлгийн нэр оруулна уу.");
  if (!chapterTitle || !chapterTitle.trim()) return;

  const { data: existing, error: fetchError } = await supabaseClient
    .from("law_chapters")
    .select("sort_order")
    .eq("law_id", selectedLawId)
    .order("sort_order", { ascending: false })
    .limit(1);

  if (fetchError) {
    console.error(fetchError);
    showNotification("Бүлгийн дараалал уншиж чадсангүй.", "error");
    return;
  }

  const nextOrder = existing?.length ? existing[0].sort_order + 1 : 1;
  console.log("selectedLawId:", selectedLawId);
  console.log("selectedLawId type:", typeof selectedLawId);

  const { data, error } = await supabaseClient
    .from("law_chapters")
    .insert({
      law_id: selectedLawId,
      chapter_number: chapterNumber.trim(),
      title: chapterTitle.trim(),
      sort_order: nextOrder,
      is_published: true,
    })
    .select()
    .single();

  if (error) {
    console.error("Add chapter error:", error);
    showNotification("Бүлэг нэмэхэд алдаа гарлаа: " + error.message, "error");
    return;
  }

  await renderAdminChapters();

  const chapterSelect = document.getElementById("adminChapterSelect");
  if (chapterSelect) {
    chapterSelect.value = String(data.id);
    selectedChapterId = data.id;
    await renderAdminArticles();
  }

  showNotification("Шинэ бүлэг амжилттай нэмэгдлээ!", "success");
}
// =====================================
// ADMIN EVENT MANAGEMENT
// =====================================

async function saveEvent(e) {
  e.preventDefault();

  const editId = document.getElementById("eventEditId").value;

  const title = document.getElementById("eventTitle").value.trim();
  const category = document.getElementById("eventCategory").value;
  const eventDate = document.getElementById("eventDate").value;
  const location = document.getElementById("eventLocation").value.trim();
  const imageUrl = document.getElementById("eventImage").value.trim();
  const description = document.getElementById("eventDescription").value.trim();

  if (!title || !eventDate || !location || !description) {
    alert("Бүх шаардлагатай талбарыг бөглөнө үү.");
    return;
  }

  const {
    data: { user },
    error: userError,
  } = await supabaseClient.auth.getUser();

  if (userError || !user) {
    alert("Нэвтрэх шаардлагатай.");
    return;
  }

  const eventData = {
    title,
    category,
    event_date: new Date(eventDate).toISOString(),
    location,
    image_url: imageUrl || null,
    description,
    is_published: true,
  };

  let result;

  if (editId) {
    result = await supabaseClient
      .from("events")
      .update(eventData)
      .eq("id", editId);
  } else {
    eventData.created_by = user.id;

    result = await supabaseClient.from("events").insert([eventData]);
  }

  if (result.error) {
    console.error("Event save error:", result.error);
    alert("Эвент хадгалахад алдаа гарлаа: " + result.error.message);
    return;
  }

  alert(editId ? "Эвент амжилттай засагдлаа." : "Эвент амжилттай нэмэгдлээ.");

  document.getElementById("eventForm").reset();
  document.getElementById("eventEditId").value = "";

  await renderAdminEvents();
}

async function renderAdminEvents() {
  const list = document.getElementById("adminEventList");
  const count = document.getElementById("eventAdminCount");

  if (!list) return;

  list.innerHTML = "<p>Эвентүүд ачаалж байна...</p>";

  const { data: events, error } = await supabaseClient
    .from("events")
    .select("*")
    .order("event_date", { ascending: false });

  if (error) {
    console.error("Admin events error:", error);
    list.innerHTML = "<p>Эвентүүдийг ачаалж чадсангүй.</p>";
    return;
  }

  count.textContent = `${events.length} эвент`;

  if (!events.length) {
    list.innerHTML = "<p>Одоогоор эвент байхгүй байна.</p>";
    return;
  }

  list.innerHTML = events
    .map(
      (event) => `
    <div class="panel" style="margin-bottom:15px;">
      <h3>${escapeHTML(event.title)}</h3>
      <p>${escapeHTML(event.category)}</p>
      <p>${escapeHTML(event.location)}</p>
      <p>${new Date(event.event_date).toLocaleString("mn-MN")}</p>
      <p>${event.is_published ? "Нийтлэгдсэн" : "Ноорог"}</p>

      <button class="gold-button"
        onclick="editEvent(${event.id})">
        ЗАСАХ
      </button>

      <button class="outline-button"
        onclick="deleteEvent(${event.id})">
        УСТГАХ
      </button>
    </div>
  `,
    )
    .join("");
}

async function editEvent(id) {
  const { data: event, error } = await supabaseClient
    .from("events")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    alert("Эвентийн мэдээлэл олдсонгүй.");
    return;
  }

  document.getElementById("eventEditId").value = event.id;
  document.getElementById("eventTitle").value = event.title;
  document.getElementById("eventCategory").value = event.category;
  document.getElementById("eventLocation").value = event.location;
  document.getElementById("eventImage").value = event.image_url || "";
  document.getElementById("eventDescription").value = event.description;

  const date = new Date(event.event_date);
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);

  document.getElementById("eventDate").value = localDate;

  document.getElementById("eventForm").scrollIntoView({
    behavior: "smooth",
  });
}

async function deleteEvent(id) {
  if (!confirm("Энэ эвентийн мэдээллийг устгах уу?")) return;

  const { error } = await supabaseClient.from("events").delete().eq("id", id);

  if (error) {
    alert("Устгахад алдаа гарлаа: " + error.message);
    console.error(error);
    return;
  }

  alert("Эвент устгагдлаа.");
  await renderAdminEvents();
}

function cancelEventEdit() {
  document.getElementById("eventForm").reset();
  document.getElementById("eventEditId").value = "";
}

// ===================================
// CITIZEN MONEY TRANSFER
// ===================================

async function transferFunds(event) {
  event.preventDefault();

  if (!currentUser || currentUser.status !== "approved") {
    showNotification("Та эхлээд нэвтэрнэ үү.", "error");
    return;
  }

  const accountNumber = document.getElementById("transferAccount").value.trim();

  const amount = Number(document.getElementById("transferAmount").value);

  const description = document
    .getElementById("transferDescription")
    .value.trim();

  const button = document.getElementById("transferButton");

  if (!accountNumber || !description) {
    showNotification("Бүх талбарыг бөглөнө үү.", "error");
    return;
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    showNotification("Шилжүүлэх дүн буруу байна.", "error");
    return;
  }

  if (description.length > 200) {
    showNotification(
      "Гүйлгээний утга 200 тэмдэгтээс хэтэрч болохгүй.",
      "error",
    );
    return;
  }

  const { data: recipient, error: recipientError } = await supabaseClient
    .from("citizen_archive")
    .select("surname, name, account_number")
    .eq("account_number", accountNumber)
    .maybeSingle();

  if (recipientError) throw recipientError;

  if (!recipient) {
    showNotification("Ийм данс олдсонгүй.", "error");
    return;
  }

  const recipientName =
    `${recipient.surname || ""} ${recipient.name || ""}`.trim();

  if (
    !confirm(
      `${recipientName}\nДанс: ${accountNumber}\n\n${amount.toLocaleString("en-US")} VD шилжүүлэх үү?`,
    )
  ) {
    return;
  }

  button.disabled = true;
  button.textContent = "ШИЛЖҮҮЛЖ БАЙНА...";

  try {
    const selectedCardId = document.getElementById("transferCard").value;

    if (!selectedCardId) {
      showNotification("Шилжүүлэх картаа сонгоно уу.", "error");
      return;
    }

    const { data, error } = await supabaseClient.rpc("transfer_funds", {
      p_recipient_account_number: accountNumber,
      p_amount: amount,
      p_description: description,
      p_card_id: selectedCardId,
    });

    if (error) throw error;

    if (!data || data.success !== true) {
      throw new Error(data?.message || "Шилжүүлэг амжилтгүй боллоо.");
    }

    document.getElementById("transferForm").reset();

    showNotification("Шилжүүлэг амжилттай хийгдлээ!", "success");

    await renderDashboard();
  } catch (error) {
    console.error("Transfer error:", error);

    showNotification(
      error.message || "Шилжүүлэг хийхэд алдаа гарлаа.",
      "error",
    );
  } finally {
    button.disabled = false;
    button.textContent = "ШИЛЖҮҮЛЭХ";
  }
}
// =====================================
// ХУУЛИЙН БҮЛЭГ УСТГАХ
// =====================================

async function deleteLawChapter() {
  if (!isLawAdmin()) {
    alert("Зөвхөн админ бүлэг устгах эрхтэй.");
    return;
  }

  if (!selectedLawId || !selectedChapterId) {
    alert("Эхлээд устгах бүлгээ сонгоно уу.");
    return;
  }

  const confirmed = confirm(
    "Та энэ бүлгийг устгахдаа итгэлтэй байна уу?\n\n" +
      "Анхаар: Тухайн бүлгийн бүх зүйл, заалт хамт устах боломжтой.\n" +
      "Энэ үйлдлийг буцаах боломжгүй.",
  );

  if (!confirmed) return;

  try {
    const { error } = await window.supabaseClient
      .from("law_chapters")
      .delete()
      .eq("id", selectedChapterId)
      .eq("law_id", selectedLawId);

    if (error) throw error;

    alert("Хуулийн бүлгийг амжилттай устгалаа.");

    selectedChapterId = null;

    const chapterSelect = document.getElementById("adminChapterSelect");

    if (chapterSelect) {
      chapterSelect.value = "";
    }

    await renderAdminChapters();
  } catch (error) {
    console.error("Chapter delete error:", error);
    alert("Бүлэг устгахад алдаа гарлаа: " + error.message);
  }
}

// =====================================
// EVERELLIS CITY MAYOR MANAGEMENT
// =====================================

const EVERELLIS_CITIES = [
  "Arcelia",
  "Solmeria",
  "Aurevayne",
  "Eldoria",
  "Vaelthera",
];

let cityMayorApprovedCitizens = [];

async function renderCityMayorManagement() {
  const citySelect = document.getElementById("cityMayorCitySelect");
  const citizenSelect = document.getElementById("cityMayorCitizenSelect");
  const currentList = document.getElementById("cityMayorCurrentList");

  if (!citySelect || !citizenSelect || !currentList) return;

  const selectedCity = citySelect.value;

  // Иргэдийн мэдээллийг Supabase-ээс шинээр татна
  const { data: citizens, error: citizensError } = await supabaseClient
    .from("citizens")
    .select(
      "id, surname, name, city, character_name, second_character_name, email, status",
    )
    .eq("status", "approved")
    .order("surname");

  if (citizensError) {
    console.error("Citizens loading error:", citizensError);
    citizenSelect.innerHTML =
      '<option value="">Иргэдийн мэдээлэл ачаалж чадсангүй</option>';
    return;
  }

  cityMayorApprovedCitizens = citizens || [];

  citizenSelect.innerHTML = '<option value="">Иргэн сонгоно уу</option>';

  const normalizeCity = (value) =>
    String(value || "")
      .trim()
      .toLowerCase();

  const eligibleCitizens = cityMayorApprovedCitizens.filter(
    (citizen) => normalizeCity(citizen.city) === normalizeCity(selectedCity),
  );

  eligibleCitizens.forEach((citizen) => {
    const option = document.createElement("option");

    option.value = citizen.id;
    option.textContent =
      `${citizen.surname || ""} ${citizen.name || ""} — ` +
      `${citizen.character_name || "Дүргүй"}`;

    citizenSelect.appendChild(option);
  });

  const { data: mayors, error } = await supabaseClient
    .from("city_mayors")
    .select("city, user_id, assigned_at")
    .order("city");

  if (error) {
    console.error("City mayor loading error:", error);
    currentList.innerHTML = "<p>Хотын даргын мэдээлэл ачаалж чадсангүй.</p>";
    return;
  }

  currentList.innerHTML = EVERELLIS_CITIES.map((city) => {
    const mayor = (mayors || []).find(
      (item) => normalizeCity(item.city) === normalizeCity(city),
    );

    const citizen = mayor
      ? cityMayorApprovedCitizens.find((item) => item.id === mayor.user_id)
      : null;

    const mayorName = citizen
      ? `${citizen.surname || ""} ${citizen.name || ""}`
      : "Иргэний мэдээлэл олдсонгүй";

    const characterName = citizen?.character_name || "";

    return `
      <div class="admin-card city-mayor-card">
        <h3>${escapeHTML(city)}</h3>

        ${
          mayor
            ? `
              <p><strong>Хотын дарга:</strong> ${escapeHTML(mayorName)}</p>
              <p><strong>Дүр:</strong> ${escapeHTML(characterName)}</p>
              <p><strong>Имэйл:</strong> ${escapeHTML(citizen?.email || "-")}</p>
              <button
                type="button"
                class="danger-button"
                onclick="removeCityMayor('${city}')">
                ДАРГЫН ЭРХ ЦУЦЛАХ
              </button>
            `
            : `
              <p class="description">Одоогоор хотын дарга томилоогүй.</p>
            `
        }
      </div>
    `;
  }).join("");

  citySelect.onchange = () => {
    renderCityMayorManagement();
  };
}

// =====================================
// APPOINT MAYOR
// =====================================

async function appointSelectedCityMayor() {
  const city = document.getElementById("cityMayorCitySelect")?.value;
  const userId = document.getElementById("cityMayorCitizenSelect")?.value;

  if (!city || !userId) {
    showNotification("Хот болон иргэнээ сонгоно уу.", "error");
    return;
  }

  const citizen = cityMayorApprovedCitizens.find((item) => item.id === userId);

  if (!citizen || citizen.city !== city || citizen.status !== "approved") {
    showNotification(
      "Зөвхөн сонгосон хотын баталгаажсан иргэнийг томилно.",
      "error",
    );
    return;
  }

  const confirmed = confirm(
    `${citizen.surname} ${citizen.name}-ийг ${city} хотын даргаар томилох уу?`,
  );

  if (!confirmed) return;

  try {
    const { data: authData, error: authError } =
      await supabaseClient.auth.getUser();

    if (authError || authData.user?.app_metadata?.role !== "admin") {
      showNotification("Ерөнхий админы эрх шаардлагатай.", "error");
      return;
    }

    const { error } = await supabaseClient.rpc("appoint_city_mayor", {
      p_city: city,
      p_user_id: userId,
    });

    if (error) throw error;

    showNotification(`${city} хотын даргыг амжилттай томиллоо.`, "success");

    await renderCityMayorManagement();
  } catch (error) {
    console.error("Appoint mayor error:", error);
    showNotification(error.message || "Хотын дарга томилж чадсангүй.", "error");
  }
}

// =====================================
// REMOVE MAYOR
// =====================================

async function removeCityMayor(city) {
  if (!EVERELLIS_CITIES.includes(city)) {
    showNotification("Хотын нэр буруу байна.", "error");
    return;
  }

  if (!confirm(`${city} хотын даргын эрхийг цуцлах уу?`)) return;

  try {
    const { data: authData, error: authError } =
      await supabaseClient.auth.getUser();

    if (authError || authData.user?.app_metadata?.role !== "admin") {
      showNotification("Ерөнхий админы эрх шаардлагатай.", "error");
      return;
    }

    const { error } = await supabaseClient.rpc("remove_city_mayor", {
      p_city: city,
    });

    if (error) throw error;

    showNotification(`${city} хотын даргын эрх цуцлагдлаа.`, "success");

    await renderCityMayorManagement();
  } catch (error) {
    console.error("Remove mayor error:", error);
    showNotification(error.message || "Даргын эрх цуцалж чадсангүй.", "error");
  }
}
// =====================================
// DYNAMIC NAVIGATION
// =====================================

async function updateNavigation() {
  const protectedLinks = document.querySelectorAll(".protected-link");
  const accountLink = document.getElementById("accountNavLink");

  try {
    const {
      data: { session },
    } = await supabaseClient.auth.getSession();

    let isAuthenticated = false;

    if (session) {
      const user = session.user;

      if (user.app_metadata?.role === "admin") {
        isAuthenticated = true;
      } else {
        const { data: citizen } = await supabaseClient
          .from("citizens")
          .select("status")
          .eq("id", user.id)
          .maybeSingle();

        isAuthenticated = citizen?.status === "approved";
      }
    }

    protectedLinks.forEach((link) => {
      link.style.display = isAuthenticated ? "" : "none";
    });

    if (accountLink) {
      accountLink.textContent = isAuthenticated ? "МИНИЙ БҮРТГЭЛ" : "НЭВТРЭХ";
    }
  } catch (error) {
    console.error("Navigation update error:", error);

    protectedLinks.forEach((link) => {
      link.style.display = "none";
    });
  }
}

document.addEventListener("DOMContentLoaded", updateNavigation);

function openCardShop() {
  const shop = document.getElementById("cardShop");

  if (!shop) return;

  shop.classList.toggle("hidden");
}

async function loadMyCards() {
  const container = document.getElementById("myCards");

  if (!container || !currentUser) return;

  container.innerHTML = '<p class="description">Карт ачаалж байна...</p>';

  try {
    const { data: cards, error } = await supabaseClient
      .from("citizen_cards")
      .select("*")
      .eq("citizen_id", currentUser.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    if (!cards || cards.length === 0) {
      container.innerHTML =
        '<p class="description">Танд одоогоор карт байхгүй байна.</p>';
      return;
    }

    const cardDetails = {
      "mansion-dor": {
        name: "Mansion d'Or",
        image: "/images/cards/mansion-dor.webp.jpg",
      },

      "atelier-royal": {
        name: "L'ATELIER ROYAL",
        image: "/images/cards/atelier-royal.webp.jpg",
      },

      dorleane: {
        name: "D'Orleane",
        image: "/images/cards/dorleane.webp.jpg",
      },

      "corounne-everellis": {
        name: "Corounne Everellis",
        customImage: true,
      },

      "custom-royal-card": {
        customImage: true,
      },
    };

    const cardHTML = await Promise.all(
      cards.map(async (card) => {
        const details = cardDetails[card.card_type];

        if (!details) return "";

        const cardName =
          card.card_type === "custom-royal-card"
            ? card.custom_name || "Custom Royal Card"
            : details.name;

        let imageUrl = details.image || "";

        // Хувийн зургийг Storage-оос татах
        if (details.customImage && card.image_path) {
          const { data, error } = await supabaseClient.storage
            .from("citizen-card-designs")
            .createSignedUrl(card.image_path, 3600);

          if (error) {
            console.error("Card image error:", error);
            imageUrl = "";
          } else {
            imageUrl = data.signedUrl;
          }
        }

        return `
          <div class="owned-card">

            <div class="owned-card-image">

              ${
                imageUrl
                  ? `<img
                      src="${escapeHTML(imageUrl)}"
                      alt="${escapeHTML(cardName)}"
                    >`
                  : `<div class="card-image-error">
                      Зураг ачаалсангүй
                    </div>`
              }

              <div class="owned-card-owner">
                <div class="owner-name">
                  <strong>${escapeHTML(currentUser.surname || "")}</strong>
                  <strong>${escapeHTML(currentUser.name || "")}</strong>
                </div>

                <small>
                  ${escapeHTML(currentUser.account_number || "")}
                </small>
              </div>

            </div>

            <h4>${escapeHTML(cardName)}</h4>

            <button
              class="delete-card-btn"
              onclick="deleteMyCard('${card.id}')"
            >
              Карт устгах
            </button>

          </div>
        `;
      }),
    );

    container.innerHTML = cardHTML.join("");
  } catch (error) {
    console.error("Load cards error:", error);

    container.innerHTML =
      '<p class="description">Карт ачаалахад алдаа гарлаа.</p>';
  }
}
async function loadTransferCards() {
  const select = document.getElementById("transferCard");

  if (!select) {
    console.error("transferCard элемент олдсонгүй.");
    return;
  }

  if (!currentUser) {
    console.error("currentUser тодорхойгүй байна.");
    return;
  }

  select.innerHTML = `<option value="">Карт ачаалж байна...</option>`;

  try {
    const { data: cards, error } = await supabaseClient
      .from("citizen_cards")
      .select("id, card_type, image_path")
      .eq("citizen_id", currentUser.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    console.log("Миний картууд:", cards);

    if (!cards || cards.length === 0) {
      select.innerHTML = `
        <option value="">Танд бүртгэлтэй карт алга</option>
      `;
      return;
    }

    const cardNames = {
      "mansion-dor": "Mansion d'Or",
      "atelier-royal": "L'ATELIER ROYAL",
      dorleane: "D'Orleane",
      "corounne-everellis": "Corounne Everellis",
    };

    select.innerHTML = `
      <option value="">Карт сонгоно уу</option>
    `;

    cards.forEach((card) => {
      const option = document.createElement("option");

      option.value = card.id;
      option.textContent = cardNames[card.card_type] || card.card_type;

      select.appendChild(option);
    });
  } catch (error) {
    console.error("Карт ачаалах алдаа:", error);

    select.innerHTML = `
      <option value="">Карт ачааллахад алдаа гарлаа</option>
    `;
  }
}

async function getTransferCardImage(card) {
  const images = {
    "mansion-dor": "/images/cards/mansion-dor.webp.jpg",
    "atelier-royal": "/images/cards/atelier-royal.webp.jpg",
    dorleane: "/images/cards/dorleane.webp.jpg",
  };

  if (card.card_type === "corounne-everellis") {
    if (!card.image_path) return "";

    const { data, error } = await supabaseClient.storage
      .from("citizen-card-designs")
      .createSignedUrl(card.image_path, 3600);

    if (error) {
      console.error(error);
      return "";
    }

    return data.signedUrl;
  }

  return images[card.card_type] || "";
}

async function purchaseCard(cardType) {
  if (!currentUser) {
    showNotification("Нэвтэрнэ үү.", "error");
    return;
  }

  const cardNames = {
    "mansion-dor": "Mansion d'Or",
    "atelier-royal": "L'ATELIER ROYAL",
    dorleane: "D'Orleane",
  };

  const cardName = cardNames[cardType];

  if (!cardName) return;

  if (!confirm(`${cardName} картыг худалдан авах уу?`)) {
    return;
  }

  try {
    const { data, error } = await supabaseClient.rpc("purchase_citizen_card", {
      p_card_type: cardType,
    });

    if (error) throw error;

    currentUser.balance = data.new_balance;

    document.getElementById("myBalance").textContent =
      Number(data.new_balance).toLocaleString("en-US") + " VD";

    showNotification(`${cardName} картыг амжилттай худалдан авлаа!`, "success");

    await loadMyCards();
    await renderMyStatement(currentUser);
  } catch (error) {
    console.error("Card purchase error:", error);
    showNotification(
      error.message || "Карт худалдан авахад алдаа гарлаа.",
      "error",
    );
  }
}
let corounneImageFile = null;
let corounnePreviewUrl = null;

function openCorounneDesigner() {
  const modal = document.getElementById("corounneDesigner");

  document.getElementById("corounneImage").value = "";
  corounneImageFile = null;

  if (corounnePreviewUrl) {
    URL.revokeObjectURL(corounnePreviewUrl);
    corounnePreviewUrl = null;
  }

  document.getElementById("corounnePreview").style.backgroundImage = "";

  document.getElementById("corounneSurname").textContent =
    currentUser.surname || "";

  document.getElementById("corounneName").textContent = currentUser.name || "";

  document.getElementById("corounneAccount").textContent =
    currentUser.account_number || "";

  modal.classList.remove("hidden");
}

function closeCorounneDesigner() {
  document.getElementById("corounneDesigner").classList.add("hidden");

  if (corounnePreviewUrl) {
    URL.revokeObjectURL(corounnePreviewUrl);
    corounnePreviewUrl = null;
  }

  corounneImageFile = null;
}

function previewCorounneCard(event) {
  const file = event.target.files[0];

  if (!file) return;

  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

  if (!allowedTypes.includes(file.type)) {
    showNotification("JPG, PNG эсвэл WEBP зураг сонгоно уу.", "error");
    event.target.value = "";
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    showNotification("Зургийн хэмжээ 5MB-аас бага байх ёстой.", "error");
    event.target.value = "";
    return;
  }

  if (corounnePreviewUrl) {
    URL.revokeObjectURL(corounnePreviewUrl);
  }

  corounneImageFile = file;
  corounnePreviewUrl = URL.createObjectURL(file);

  document.getElementById("corounnePreview").style.backgroundImage =
    `url("${corounnePreviewUrl}")`;
}

async function confirmCorounnePurchase() {
  if (!currentUser || !corounneImageFile) {
    showNotification("Эхлээд картын зургаа сонгоно уу.", "error");
    return;
  }

  if (Number(currentUser.balance) < 500) {
    showNotification("Таны үлдэгдэл хүрэлцэхгүй байна.", "error");
    return;
  }

  if (!confirm("Corounne Everellis картыг 500 VD-ээр захиалах уу?")) {
    return;
  }

  try {
    const extension = corounneImageFile.name.split(".").pop().toLowerCase();
    const filePath = `${currentUser.id}/${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabaseClient.storage
      .from("citizen-card-designs")
      .upload(filePath, corounneImageFile, {
        contentType: corounneImageFile.type,
        upsert: false,
      });

    if (uploadError) throw uploadError;

    const { data, error } = await supabaseClient.rpc("purchase_corounne_card", {
      p_image_path: filePath,
    });

    if (error) {
      await supabaseClient.storage
        .from("citizen-card-designs")
        .remove([filePath]);

      throw error;
    }

    currentUser.balance = data.new_balance;

    document.getElementById("myBalance").textContent =
      Number(data.new_balance).toLocaleString("en-US") + " VD";

    closeCorounneDesigner();

    showNotification(
      "Corounne Everellis карт амжилттай захиалагдлаа!",
      "success",
    );

    await loadMyCards();
    await renderMyStatement(currentUser);
  } catch (error) {
    console.error("Corounne purchase error:", error);
    showNotification(error.message || "Карт захиалахад алдаа гарлаа.", "error");
  }
}
async function deleteMyCard(cardId) {
  if (!currentUser) {
    showNotification("Нэвтэрсэн байх шаардлагатай.", "error");
    return;
  }

  const confirmed = confirm(
    "Энэ картыг устгахдаа итгэлтэй байна уу?\n\nТөлсөн VD буцаан олгогдохгүй.",
  );

  if (!confirmed) return;

  try {
    // Зөвхөн өөрийн картыг устгана
    const { data: card, error } = await supabaseClient
      .from("citizen_cards")
      .delete()
      .eq("id", cardId)
      .eq("citizen_id", currentUser.id)
      .select("id, image_path")
      .single();

    if (error) throw error;

    // Corounne Everellis-ийн зургийг Storage-оос устгана
    if (card.image_path) {
      const { error: storageError } = await supabaseClient.storage
        .from("citizen-card-designs")
        .remove([card.image_path]);

      if (storageError) {
        console.error("Storage image delete error:", storageError);
      }
    }

    showNotification("Карт амжилттай устгагдлаа.", "success");

    await loadMyCards();
  } catch (error) {
    console.error("Delete card error:", error);
    showNotification(error.message || "Карт устгахад алдаа гарлаа.", "error");
  }
}
let selectedAvatarPreviewURL = null;

function previewProfileAvatar(event) {
  const file = event.target.files[0];

  if (!file) return;

  const allowedExtensions = ["jpg", "jpeg", "png", "svg", "webp"];
  const extension = file.name.split(".").pop().toLowerCase();

  if (!allowedExtensions.includes(extension)) {
    showNotification("Зөвшөөрөгдөөгүй зургийн формат.", "error");
    event.target.value = "";
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    showNotification("Зургийн хэмжээ 5MB-аас хэтэрч болохгүй.", "error");
    event.target.value = "";
    return;
  }

  if (selectedAvatarPreviewURL) {
    URL.revokeObjectURL(selectedAvatarPreviewURL);
  }

  selectedAvatarPreviewURL = URL.createObjectURL(file);

  document.getElementById("accountAvatarPreview").src =
    selectedAvatarPreviewURL;

  document.getElementById("avatarFileName").textContent = file.name;
}
window.uploadProfileAvatar = async function () {
  const input = document.getElementById("avatarInput");
  const file = input?.files?.[0];

  if (!file) {
    showNotification("Эхлээд зураг сонгоно уу.", "error");
    return;
  }

  const allowedExtensions = ["jpg", "jpeg", "png", "webp"];
  const extension = file.name.split(".").pop().toLowerCase();

  if (!allowedExtensions.includes(extension)) {
    showNotification("JPG, JPEG, PNG эсвэл WEBP зураг сонгоно уу.", "error");
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    showNotification("Зургийн хэмжээ 5MB-аас хэтэрч болохгүй.", "error");
    return;
  }

  try {
    const {
      data: { user },
      error: authError,
    } = await supabaseClient.auth.getUser();

    if (authError) throw authError;
    if (!user) throw new Error("Та эхлээд нэвтэрнэ үү.");

    const filePath = `${user.id}/${Date.now()}.${extension}`;

    const { error: uploadError } = await supabaseClient.storage
      .from("citizen-avatars")
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) throw uploadError;

    const { data: publicData } = supabaseClient.storage
      .from("citizen-avatars")
      .getPublicUrl(filePath);

    const avatarUrl = publicData.publicUrl;

    const { error: updateError } = await supabaseClient
      .from("citizens")
      .update({ avatar_url: avatarUrl })
      .eq("id", user.id);

    if (updateError) throw updateError;

    const preview = document.getElementById("accountAvatarPreview");
    if (preview) preview.src = avatarUrl;

    const headerAvatar = document.getElementById("profileAvatar");
    if (headerAvatar) headerAvatar.src = avatarUrl;

    input.value = "";

    showNotification("Профайл зураг амжилттай хадгалагдлаа.", "success");
  } catch (error) {
    console.error("Avatar upload error:", error);
    showNotification(
      "Зураг хадгалахад алдаа гарлаа: " + error.message,
      "error",
    );
  }
};
let customRoyalImageFile = null;
let customRoyalPreviewUrl = null;

function openCustomRoyalDesigner() {
  if (!currentUser) {
    showNotification("Нэвтэрнэ үү.", "error");
    return;
  }

  const modal = document.getElementById("customRoyalDesigner");

  if (!modal) {
    console.error("customRoyalDesigner modal олдсонгүй.");
    return;
  }

  document.getElementById("customRoyalName").value = "";
  document.getElementById("customRoyalImage").value = "";

  customRoyalImageFile = null;

  if (customRoyalPreviewUrl) {
    URL.revokeObjectURL(customRoyalPreviewUrl);
    customRoyalPreviewUrl = null;
  }

  document.getElementById("customRoyalPreview").style.backgroundImage = "";

  document.getElementById("customRoyalSurname").textContent =
    currentUser.surname || "";

  document.getElementById("customRoyalCitizenName").textContent =
    currentUser.name || "";

  document.getElementById("customRoyalAccount").textContent =
    currentUser.account_number || "";

  modal.classList.remove("hidden");
}

function closeCustomRoyalDesigner() {
  const modal = document.getElementById("customRoyalDesigner");

  if (modal) modal.classList.add("hidden");

  if (customRoyalPreviewUrl) {
    URL.revokeObjectURL(customRoyalPreviewUrl);
    customRoyalPreviewUrl = null;
  }

  customRoyalImageFile = null;
}

function previewCustomRoyalCard(event) {
  const file = event.target.files[0];

  if (!file) return;

  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

  if (!allowedTypes.includes(file.type)) {
    showNotification("JPG, PNG эсвэл WEBP зураг сонгоно уу.", "error");
    event.target.value = "";
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    showNotification("Зургийн хэмжээ 5MB-аас бага байх ёстой.", "error");
    event.target.value = "";
    return;
  }

  if (customRoyalPreviewUrl) {
    URL.revokeObjectURL(customRoyalPreviewUrl);
  }

  customRoyalImageFile = file;
  customRoyalPreviewUrl = URL.createObjectURL(file);

  document.getElementById("customRoyalPreview").style.backgroundImage =
    `url("${customRoyalPreviewUrl}")`;
}

async function confirmCustomRoyalPurchase() {
  if (!currentUser) {
    showNotification("Нэвтэрнэ үү.", "error");
    return;
  }

  const customName = document.getElementById("customRoyalName").value.trim();

  if (!customName || customName.length > 40) {
    showNotification("Картын нэрээ 1-40 тэмдэгтээр оруулна уу.", "error");
    return;
  }

  if (!customRoyalImageFile) {
    showNotification("Картын зургаа сонгоно уу.", "error");
    return;
  }

  if (Number(currentUser.balance) < 1000) {
    showNotification("Таны үлдэгдэл хүрэлцэхгүй байна.", "error");
    return;
  }

  if (!confirm(`"${customName}" картыг 1000 VD-ээр захиалах уу?`)) {
    return;
  }

  try {
    const extension = customRoyalImageFile.name.split(".").pop().toLowerCase();

    const filePath = `${currentUser.id}/${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabaseClient.storage
      .from("citizen-card-designs")
      .upload(filePath, customRoyalImageFile, {
        contentType: customRoyalImageFile.type,
        upsert: false,
      });

    if (uploadError) throw uploadError;

    const { data, error } = await supabaseClient.rpc(
      "purchase_custom_royal_card",
      {
        p_custom_name: customName,
        p_image_path: filePath,
      },
    );

    if (error) {
      await supabaseClient.storage
        .from("citizen-card-designs")
        .remove([filePath]);

      throw error;
    }

    currentUser.balance = data.new_balance;

    document.getElementById("myBalance").textContent =
      Number(data.new_balance).toLocaleString("en-US") + " VD";

    closeCustomRoyalDesigner();

    showNotification("Custom Royal Card амжилттай захиалагдлаа!", "success");

    await loadMyCards();
    await renderMyStatement(currentUser);
  } catch (error) {
    console.error("Custom Royal Card purchase error:", error);

    showNotification(error.message || "Карт захиалахад алдаа гарлаа.", "error");
  }
}
