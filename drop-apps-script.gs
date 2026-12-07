const SPEKTR_SPREADSHEET_ID = "1j3XTir4Hk_eLMxppCRNM4WgSgqzE7QLIfL4BSNK4mAY";
const SPEKTR_ORDERS_SHEET = "Commandes";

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
