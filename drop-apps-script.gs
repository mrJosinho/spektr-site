const SPEKTR_SPREADSHEET_ID = "1j3XTir4Hk_eLMxppCRNM4WgSgqzE7QLIfL4BSNK4mAY";
const SPEKTR_ORDERS_SHEET = "Commandes";

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Spektr")
    .addItem("Préparer l'e-mail fournisseur", "preparerEmailFournisseur")
    .addToUi();
}

function preparerEmailFournisseur() {
  const spreadsheet = SpreadsheetApp.openById(SPEKTR_SPREADSHEET_ID);
  const sheet = spreadsheet.getSheetByName(SPEKTR_ORDERS_SHEET);
  const rows = sheet.getDataRange().getDisplayValues();

  if (rows.length < 2) {
    SpreadsheetApp.getUi().alert("Aucune commande enregistrée.");
    return;
  }

  const paidOrders = rows.slice(1).filter(function (row) {
    const orderStatus = normalizeStatus(row[2]);
    const paymentStatus = normalizeStatus(row[3]);
    return /pay|valid|recu|confirme/.test(orderStatus + " " + paymentStatus);
  });

  if (!paidOrders.length) {
    SpreadsheetApp.getUi().alert(
      "Aucune commande payée ou validée. Marquez d'abord le paiement dans les colonnes Statut / Paiement."
    );
    return;
  }

  const grouped = {};
  let totalItems = 0;

  paidOrders.forEach(function (row) {
    const product = row[4] || "Article";
    const size = row[5] || "Taille unique";
    const quantity = Math.max(1, Number(String(row[6]).replace(",", ".")) || 1);
    const key = product + "|||" + size;
    grouped[key] = (grouped[key] || 0) + quantity;
    totalItems += quantity;
  });

  const productionLines = Object.keys(grouped)
    .sort()
    .map(function (key) {
      const parts = key.split("|||");
      return "- " + parts[0] + " — " + parts[1] + " : " + grouped[key];
    });

  const deliveryLines = paidOrders.map(function (row) {
    return [
      "- " + row[1],
      row[4] + " / " + row[5] + " × " + row[6],
      row[10] + " " + row[11],
      row[14] + ", " + row[15] + " " + row[16] + ", " + row[17]
    ].join(" — ");
  });

  const subject = "Commande fournisseur Spektr — " + totalItems + " article" + (totalItems > 1 ? "s" : "");
  const body = [
    "Bonjour,",
    "",
    "Voici le récapitulatif des précommandes Spektr dont le paiement a été validé.",
    "",
    "À PRODUIRE",
    productionLines.join("\n"),
    "",
    "Total : " + totalItems + " article" + (totalItems > 1 ? "s" : ""),
    "Commandes concernées : " + paidOrders.length,
    "",
    "DÉTAIL DES COMMANDES / LIVRAISONS",
    deliveryLines.join("\n"),
    "",
    "Merci."
  ].join("\n");

  const mailto = "mailto:?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
  const html = HtmlService.createHtmlOutput(
    '<div style="font:14px Arial,sans-serif;padding:22px;color:#171717">' +
      '<h2 style="margin:0 0 8px">E-mail fournisseur prêt</h2>' +
      '<p style="margin:0 0 18px;color:#555">' + paidOrders.length +
      ' commande(s) payée(s), ' + totalItems + ' article(s).</p>' +
      '<a href="' + escapeHtml(mailto) + '" target="_blank" style="display:block;padding:14px 18px;border-radius:999px;background:#ff4fa0;color:#090909;font-weight:900;text-align:center;text-decoration:none">OUVRIR LE BROUILLON D\'E-MAIL</a>' +
      '<p style="margin:16px 0 7px;font-size:12px;color:#777">Aucun destinataire n\'est prérempli.</p>' +
      '<textarea style="box-sizing:border-box;width:100%;height:220px;padding:12px;border:1px solid #ddd;border-radius:8px;resize:vertical">' + escapeHtml(body) + '</textarea>' +
    '</div>'
  ).setWidth(620).setHeight(520);

  SpreadsheetApp.getUi().showModalDialog(html, "Spektr — commande fournisseur");
}

function normalizeStatus(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function doPost(event) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const data = event && event.parameter ? event.parameter : {};
    if (data.website) return jsonResponse({ ok: true });

    const catalog = {
      "Bonnet Spektr": 28,
      "Hoodie Spektr oversize": 59,
      "Pack Spektr — bonnet + hoodie": 87
    };
    const product = String(data.product || "");
    if (!Object.prototype.hasOwnProperty.call(catalog, product)) throw new Error("Produit invalide");

    const quantity = Math.min(3, Math.max(1, Number(data.quantity) || 1));
    const needsSize = product !== "Bonnet Spektr";
    const validSizes = ["XS", "S", "M", "L", "XL", "2XL", "3XL"];
    const size = needsSize ? String(data.size || "") : "Taille unique";
    if (needsSize && !validSizes.includes(size)) throw new Error("Taille invalide");

    ["first_name", "last_name", "email", "phone", "address", "postal_code", "city", "country"].forEach(function (field) {
      if (!String(data[field] || "").trim()) throw new Error("Champ obligatoire manquant");
    });
    if (!/^\d{5}$/.test(String(data.postal_code || "")) && data.delivery_zone === "France métropolitaine") {
      throw new Error("Code postal invalide");
    }

    const shipping = data.delivery_zone === "France métropolitaine" ? 5.9 : 0;
    const total = catalog[product] * quantity + shipping;
    const now = new Date();
    const reference = "SPK-" + Utilities.formatDate(now, "Europe/Paris", "yyyyMMdd-HHmmss") + "-" + Math.floor(100 + Math.random() * 900);
    const spreadsheet = SpreadsheetApp.openById(SPEKTR_SPREADSHEET_ID);
    const sheet = spreadsheet.getSheetByName(SPEKTR_ORDERS_SHEET);

    sheet.appendRow([
      now, reference, "Nouvelle", "À vérifier", product, size, quantity,
      catalog[product], shipping, total, clean(data.first_name), clean(data.last_name),
      clean(data.email), clean(data.phone), clean(data.address), clean(data.postal_code),
      clean(data.city), clean(data.country), clean(data.delivery_zone), true, "", "", ""
    ]);

    const row = sheet.getLastRow();
    sheet.getRange(row, 23).setFormula(
      '=IF(B' + row + '="";"";HYPERLINK("mailto:?subject="&ENCODEURL("Commande Spektr "&B' + row + ')&"&body="&ENCODEURL("Bonjour,"&CHAR(10)&CHAR(10)&"Commande : "&B' + row + '&CHAR(10)&"Produit : "&E' + row + '&CHAR(10)&"Taille : "&F' + row + '&CHAR(10)&"Quantité : "&G' + row + '&CHAR(10)&"Client : "&K' + row + '&" "&L' + row + '&CHAR(10)&"Adresse : "&O' + row + '&", "&P' + row + '&" "&Q' + row + '&", "&R' + row + ');"Préparer l\'e-mail"))'
    );

    return jsonResponse({ ok: true, reference: reference });
  } catch (error) {
    return jsonResponse({ ok: false, error: String(error.message || error) });
  } finally {
    lock.releaseLock();
  }
}

function clean(value) {
  const sanitized = String(value || "").trim().slice(0, 500);
  return /^[=+\-@]/.test(sanitized) ? "'" + sanitized : sanitized;
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}
