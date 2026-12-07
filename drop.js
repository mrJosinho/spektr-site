const dropRoot = document.querySelector(".limited-drop");

if (dropRoot) {
  const form = document.querySelector(".drop-order-form");
  const product = form.querySelector('[name="product"]');
  const sizeField = form.querySelector("[data-size-field]");
  const size = form.querySelector('[name="size"]');
  const status = form.querySelector(".drop-form-status");
  const deadline = dropRoot.dataset.dropDeadline;
  const review = form.querySelector(".drop-review");
  const postalCode = form.querySelector('[name="postal_code"]');
  const city = form.querySelector('[name="city"]');
  const cityOptions = form.querySelector("#drop-city-options");
  const cityStatus = form.querySelector("[data-city-status]");
  const paymentConfirm = document.querySelector(".drop-payment-confirm");
  const paymentConfirmReview = paymentConfirm.querySelector("[data-payment-confirm-review]");
  const paymentConfirmButton = paymentConfirm.querySelector("[data-confirm-payment]");
  const orderConfirmed = document.querySelector(".drop-order-confirmed");
  let reviewReady = false;
  let cityLookupTimer;
  let cityLookupController;

  const trackDropEvent = (name, parameters = {}) => {
    if (typeof window.gtag === "function") {
      window.gtag("event", name, parameters);
    }
  };

  dropRoot.addEventListener("click", (event) => {
    const control = event.target.closest("a, button");
    if (!control || !dropRoot.contains(control)) return;
    const section = control.closest("section")?.id || control.closest("section")?.classList[0] || "drop";
    trackDropEvent("drop_click", {
      click_label: (control.dataset.analyticsLabel || control.textContent || control.getAttribute("aria-label") || "interaction").trim().replace(/\s+/g, " ").slice(0, 100),
      click_section: section,
      destination: control.tagName === "A" ? control.getAttribute("href") || "" : "button"
    });
  });

  const resetReview = () => {
    reviewReady = false;
    review.hidden = true;
    form.querySelector(".drop-submit").innerHTML = 'Continuer vers le paiement <span aria-hidden="true">→</span>';
  };

  const updateSizeField = () => {
    const needsSize = product.value === "Hoodie Spektr oversize" || product.value === "Pack Spektr — bonnet + hoodie";
    sizeField.hidden = !needsSize;
    size.required = needsSize;
    if (!needsSize) size.value = "";
  };

  product.addEventListener("change", updateSizeField);
  form.addEventListener("input", resetReview);
  updateSizeField();

  postalCode.addEventListener("input", () => {
    postalCode.value = postalCode.value.replace(/\D/g, "").slice(0, 5);
    window.clearTimeout(cityLookupTimer);
    cityLookupController?.abort();
    cityOptions.replaceChildren();
    cityStatus.textContent = "";
    if (postalCode.value.length !== 5) return;

    cityStatus.textContent = "Recherche des communes…";
    cityLookupTimer = window.setTimeout(async () => {
      cityLookupController = new AbortController();
      try {
        const response = await fetch(`https://geo.api.gouv.fr/communes?codePostal=${encodeURIComponent(postalCode.value)}&fields=nom&format=json`, { signal: cityLookupController.signal });
        if (!response.ok) throw new Error("city-lookup-failed");
        const communes = await response.json();
        const names = [...new Set(communes.map((commune) => commune.nom))].sort((a, b) => a.localeCompare(b, "fr"));
        names.forEach((name) => {
          const option = document.createElement("option");
          option.value = name;
          cityOptions.append(option);
        });
        if (names.length === 1) city.value = names[0];
        cityStatus.textContent = names.length ? `${names.length} commune${names.length > 1 ? "s" : ""} proposée${names.length > 1 ? "s" : ""}` : "Aucune commune trouvée — saisie manuelle possible";
      } catch (error) {
        if (error.name !== "AbortError") cityStatus.textContent = "Saisie manuelle disponible";
      }
    }, 250);
  });

  document.querySelectorAll("[data-select-product]").forEach((button) => {
    button.addEventListener("click", () => {
      product.value = button.dataset.selectProduct;
      updateSizeField();
      document.querySelector("#precommande").scrollIntoView({ behavior: "smooth" });
    });
  });

  const sizeGuide = document.querySelector(".drop-size-guide");
  document.querySelector("[data-open-size-guide]")?.addEventListener("click", () => sizeGuide.showModal());
  document.querySelector("[data-close-size-guide]")?.addEventListener("click", () => sizeGuide.close());
  sizeGuide?.addEventListener("click", (event) => {
    if (event.target === sizeGuide) sizeGuide.close();
  });

  document.querySelector("[data-copy-paypal]")?.addEventListener("click", async (event) => {
    await navigator.clipboard.writeText(dropRoot.dataset.paypalEmail);
    event.currentTarget.textContent = "Copié";
    window.setTimeout(() => { event.currentTarget.textContent = "Copier"; }, 1800);
  });

  if (deadline) {
    const deadlineDate = new Date(deadline);
    const renderCountdown = () => {
      const remaining = Math.max(0, deadlineDate.getTime() - Date.now());
      const days = Math.floor(remaining / 86400000);
      const hours = Math.floor((remaining / 3600000) % 24);
      const minutes = Math.floor((remaining / 60000) % 60);
      const seconds = Math.floor((remaining / 1000) % 60);
      document.querySelector("[data-days]").textContent = String(days).padStart(2, "0");
      document.querySelector("[data-hours]").textContent = String(hours).padStart(2, "0");
      document.querySelector("[data-minutes]").textContent = String(minutes).padStart(2, "0");
      document.querySelector("[data-seconds]").textContent = String(seconds).padStart(2, "0");
      document.querySelector("[data-deadline-note]").textContent = deadlineDate.toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" });
    };
    renderCountdown();
    setInterval(renderCountdown, 1000);
  }

  const submitOrder = async () => {
    const endpoint = dropRoot.dataset.formEndpoint;
    const paypalLink = dropRoot.dataset.paypalLink;
    trackDropEvent("drop_checkout_confirm", { product: product.value || "non_selectionne" });
    if (!endpoint || !paypalLink) {
      paymentConfirm.close();
      status.textContent = "Le drop est en préparation. Le formulaire et le paiement seront activés à l’ouverture officielle.";
      return;
    }

    const submitButton = form.querySelector(".drop-submit");
    submitButton.disabled = true;
    paymentConfirmButton.disabled = true;
    paymentConfirmButton.textContent = "Enregistrement…";
    const paypalWindow = window.open("", "_blank");
    if (!paypalWindow) {
      status.textContent = "Autorisez les fenêtres pop-up pour ouvrir PayPal dans un nouvel onglet.";
      submitButton.disabled = false;
      paymentConfirmButton.disabled = false;
      paymentConfirmButton.innerHTML = 'Confirmer et payer <span aria-hidden="true">→</span>';
      paymentConfirm.close();
      return;
    }
    paypalWindow.opener = null;
    paypalWindow.document.title = "Ouverture de PayPal…";
    try {
      const payload = new URLSearchParams(new FormData(form));
      payload.set("page_url", window.location.href);
      await fetch(endpoint, { method: "POST", body: payload, mode: "no-cors", keepalive: true });
      paypalWindow.location.replace(paypalLink);
      paymentConfirm.close();
      status.textContent = "Précommande enregistrée — en attente de réception du paiement.";
      orderConfirmed.showModal();
    } catch (error) {
      paypalWindow.close();
      status.textContent = "La précommande n’a pas pu être enregistrée. Réessayez dans quelques instants.";
      submitButton.disabled = false;
      paymentConfirmButton.disabled = false;
      paymentConfirmButton.innerHTML = 'Confirmer et payer <span aria-hidden="true">→</span>';
    }
  };

  paymentConfirmButton.addEventListener("click", submitOrder);
  orderConfirmed.querySelector("[data-close-order-confirmed]").addEventListener("click", () => orderConfirmed.close());
  orderConfirmed.addEventListener("click", (event) => {
    if (event.target === orderConfirmed) orderConfirmed.close();
  });
  paymentConfirm.querySelector("[data-close-payment-confirm]").addEventListener("click", () => paymentConfirm.close());
  paymentConfirm.querySelector("[data-cancel-payment-confirm]").addEventListener("click", () => paymentConfirm.close());
  paymentConfirm.addEventListener("click", async (event) => {
    if (event.target === paymentConfirm) paymentConfirm.close();
    const copyButton = event.target.closest("[data-copy-paypal]");
    if (!copyButton) return;
    await navigator.clipboard.writeText(dropRoot.dataset.paypalEmail);
    copyButton.textContent = "Copié";
    window.setTimeout(() => { copyButton.textContent = "Copier"; }, 1800);
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    status.textContent = "";
    if (!form.reportValidity()) return;

    if (!reviewReady) {
      trackDropEvent("drop_checkout_review", { product: product.value || "non_selectionne" });
      const data = new FormData(form);
      const sizeText = data.get("size") ? ` — taille ${data.get("size")}` : "";
      const selectedOption = product.options[product.selectedIndex];
      const unitPrice = Number(selectedOption.dataset.price || 0);
      const quantity = Number(data.get("quantity") || 1);
      const isMetropolitan = data.get("delivery_zone") === "France métropolitaine";
      const shipping = isMetropolitan ? 5.9 : 0;
      const total = unitPrice * quantity + shipping;
      form.querySelector("[data-review-product]").textContent = `${data.get("quantity")} × ${data.get("product")}${sizeText}`;
      form.querySelector("[data-review-total]").textContent = isMetropolitan
        ? `Articles : ${(unitPrice * quantity).toFixed(2).replace(".", ",")} € · Livraison : 5,90 € · Total : ${total.toFixed(2).replace(".", ",")} €`
        : "Livraison hors France métropolitaine : contactez-nous avant le paiement pour obtenir le tarif.";
      form.querySelector("[data-review-customer]").textContent = `${data.get("first_name")} ${data.get("last_name")} — ${data.get("email")} — ${data.get("phone")}`;
      form.querySelector("[data-review-address]").textContent = `${data.get("address")}, ${data.get("postal_code")} ${data.get("city")}, ${data.get("country")}`;
      review.hidden = false;
      reviewReady = true;
      form.querySelector(".drop-submit").innerHTML = 'Confirmer et payer <span aria-hidden="true">→</span>';
      review.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    paymentConfirmReview.replaceChildren(review.cloneNode(true));
    paymentConfirm.showModal();
  });
}
