(() => {
  "use strict";
  const API_KEY = "AIzaSyCiuFGV1wb91YIhuVzOmNI3kk69ibglh_8";
  const form = document.getElementById("deleteForm");
  const emailInput = document.getElementById("email");
  const passwordInput = document.getElementById("password");
  const confirmInput = document.getElementById("confirmDelete");
  const deleteButton = document.getElementById("deleteButton");
  const resetButton = document.getElementById("resetButton");
  const status = document.getElementById("status");

  function show(kind, message) {
    status.hidden = false;
    status.className = kind;
    status.textContent = message;
  }

  function emailValue() {
    return emailInput.value.trim().toLowerCase();
  }

  async function firebase(method, body) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(
        "https://identitytoolkit.googleapis.com/v1/accounts:" + method + "?key=" + encodeURIComponent(API_KEY),
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Firebase-Locale": "tr" },
          body: JSON.stringify(body),
          credentials: "omit",
          cache: "no-store",
          referrerPolicy: "no-referrer",
          signal: controller.signal
        }
      );
      const raw = await response.text();
      let data = {};
      if (raw) {
        try { data = JSON.parse(raw); } catch (_) { throw new Error("SERVER_RESPONSE"); }
      }
      if (!response.ok) {
        const code = String(data?.error?.message || "SERVER_ERROR").split(" : ")[0];
        throw new Error(code);
      }
      return data;
    } catch (error) {
      if (error?.name === "AbortError") throw new Error("TIMEOUT");
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  function readableError(error) {
    const code = String(error?.message || "");
    if (["INVALID_LOGIN_CREDENTIALS", "EMAIL_NOT_FOUND", "INVALID_PASSWORD", "INVALID_EMAIL"].includes(code)) {
      return "E-posta veya şifre doğrulanamadı. Bilgilerini kontrol et ya da parola yenileme bağlantısı iste.";
    }
    if (code === "TOO_MANY_ATTEMPTS_TRY_LATER") {
      return "Çok fazla deneme yapıldı. Bir süre sonra tekrar dene.";
    }
    if (code === "USER_DISABLED") return "Bu hesap devre dışı. Destek sayfasından yardım al.";
    if (code === "TIMEOUT") return "İşlem zaman aşımına uğradı. İnternet bağlantını kontrol edip yeniden dene.";
    if (code === "SERVER_RESPONSE") return "Sunucudan beklenmeyen yanıt alındı. Biraz sonra tekrar dene.";
    return "İşlem tamamlanamadı. İnternet bağlantını kontrol edip daha sonra tekrar dene.";
  }

  function setBusy(busy) {
    deleteButton.disabled = busy;
    resetButton.disabled = busy;
    emailInput.disabled = busy;
    passwordInput.disabled = busy;
    confirmInput.disabled = busy;
  }

  resetButton.addEventListener("click", async () => {
    if (!emailValue()) {
      emailInput.focus();
      show("error", "Önce hesap e-posta adresini yaz.");
      return;
    }
    setBusy(true);
    show("pending", "Parola yenileme isteği gönderiliyor…");
    try {
      await firebase("sendOobCode", { requestType: "PASSWORD_RESET", email: emailValue() });
      show("ok", "Bu e-posta kayıtlıysa parola yenileme bağlantısı gönderildi. Gelen kutunu ve gereksiz e-posta klasörünü kontrol et; parolanı yeniledikten sonra bu sayfaya dön.");
    } catch (error) {
      if (["EMAIL_NOT_FOUND", "USER_NOT_FOUND"].includes(String(error?.message))) {
        show("ok", "Bu e-posta kayıtlıysa parola yenileme bağlantısı gönderildi. Gelen kutunu ve gereksiz e-posta klasörünü kontrol et.");
      } else {
        show("error", readableError(error));
      }
    } finally {
      setBusy(false);
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    if (!confirmInput.checked) {
      show("error", "Devam etmek için kalıcı silme onay kutusunu işaretle.");
      return;
    }
    setBusy(true);
    show("pending", "Hesap doğrulanıyor ve silme işlemi başlatılıyor…");
    try {
      const signedIn = await firebase("signInWithPassword", {
        email: emailValue(),
        password: passwordInput.value,
        returnSecureToken: true
      });
      if (!signedIn?.idToken || !signedIn?.localId) throw new Error("SERVER_RESPONSE");
      await firebase("delete", { idToken: signedIn.idToken });
      form.reset();
      show("ok", "Ne Pişir? hesabın kalıcı olarak silindi. Bu işlem geri alınamaz. Favoriler ve alışveriş listesi cihazlarda yerel saklandığı için bu sayfa diğer cihazlardaki yerel kopyaları silemez; her cihazda uygulama verilerini ayrıca temizle.");
    } catch (error) {
      show("error", readableError(error));
      passwordInput.value = "";
      passwordInput.focus();
    } finally {
      setBusy(false);
    }
  });
})();