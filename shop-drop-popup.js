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
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const rollCounter = (counter, value) => {
    const nextValue = String(value).padStart(2, "0");
    const currentValue = counter.dataset.value;

    if (currentValue === nextValue) return;

    counter.dataset.value = nextValue;

    if (!currentValue || reduceMotion) {
      counter.innerHTML = `<span class="timer-roll-value">${nextValue}</span>`;
      return;
    }

    counter.classList.remove("is-rolling");
    counter.innerHTML = `<span class="timer-roll-old">${currentValue}</span><span class="timer-roll-new">${nextValue}</span>`;
    void counter.offsetWidth;
    counter.classList.add("is-rolling");

    window.setTimeout(() => {
      if (counter.dataset.value === nextValue) {
        counter.classList.remove("is-rolling");
        counter.innerHTML = `<span class="timer-roll-value">${nextValue}</span>`;
      }
    }, 560);
  };

  const renderTimer = () => {
    const remaining = Math.max(0, deadline.getTime() - Date.now());
    const values = {
      days: Math.floor(remaining / 86400000),
      hours: Math.floor((remaining / 3600000) % 24),
      minutes: Math.floor((remaining / 60000) % 60),
      seconds: Math.floor((remaining / 1000) % 60)
    };
    Object.entries(values).forEach(([unit, value]) => {
      rollCounter(shopDropPopup.querySelector(`[data-popup-${unit}]`), value);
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
