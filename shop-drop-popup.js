const shopDropPopup = document.querySelector(".shop-drop-popup");

if (shopDropPopup) {
  const closePopup = () => {
    shopDropPopup.close();
    document.documentElement.classList.remove("shop-drop-popup-open");
  };

  window.setTimeout(() => {
    document.documentElement.classList.add("shop-drop-popup-open");
    shopDropPopup.showModal();
  }, 450);

  const deadline = new Date(shopDropPopup.dataset.dropDeadline);
  const renderTimer = () => {
    const remaining = Math.max(0, deadline.getTime() - Date.now());
    const values = {
      days: Math.floor(remaining / 86400000),
      hours: Math.floor((remaining / 3600000) % 24),
      minutes: Math.floor((remaining / 60000) % 60),
      seconds: Math.floor((remaining / 1000) % 60)
    };
    Object.entries(values).forEach(([unit, value]) => {
      shopDropPopup.querySelector(`[data-popup-${unit}]`).textContent = String(value).padStart(2, "0");
    });
  };
  renderTimer();
  window.setInterval(renderTimer, 1000);

  shopDropPopup.querySelector("[data-close-shop-drop]").addEventListener("click", closePopup);
  shopDropPopup.addEventListener("click", (event) => {
    if (event.target === shopDropPopup) closePopup();
  });
  shopDropPopup.addEventListener("cancel", (event) => {
    event.preventDefault();
    closePopup();
  });
  shopDropPopup.querySelector("[data-open-shop-drop]").addEventListener("click", () => {
    document.documentElement.classList.remove("shop-drop-popup-open");
    if (typeof window.gtag === "function") {
      window.gtag("event", "shop_drop_popup_click", { destination: "/preview-drop-7f3a9c" });
    }
  });
}
