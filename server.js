import "dotenv/config";
import cors from "cors";
import express from "express";
import { createHmac, timingSafeEqual } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MercadoPagoConfig, Payment, Preference } from "mercadopago";
import { checkoutCatalog } from "./src/data/checkout-catalog.js";

const app = express();
const projectDirectory = path.dirname(fileURLToPath(import.meta.url));
const appUrl = process.env.APP_URL
  ? new URL(process.env.APP_URL).toString().replace(/\/+$/, "")
  : "";
const apiUrl = process.env.API_URL
  ? new URL(process.env.API_URL).toString().replace(/\/+$/, "")
  : appUrl;
const allowedOrigin = appUrl ? new URL(appUrl).origin : false;

app.use(cors({ origin: allowedOrigin }));
app.use(express.json({ limit: "32kb" }));

app.post("/api/crear-preferencia", async (req, res) => {
  const accessToken = process.env.MP_ACCESS_TOKEN;
  if (!accessToken || !appUrl || !apiUrl) {
    return res.status(503).json({
      error: "El checkout no está configurado. Contactá al comercio.",
    });
  }

  const requestedItems = req.body?.items;
  if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
    return res.status(400).json({ error: "El carrito está vacío." });
  }

  const seenIds = new Set();
  const items = [];
  for (const requestedItem of requestedItems) {
    const { id, quantity } = requestedItem ?? {};
    const product =
      typeof id === "string" && Object.hasOwn(checkoutCatalog, id)
        ? checkoutCatalog[id]
        : null;
    if (
      !product ||
      seenIds.has(id) ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 99
    ) {
      return res.status(400).json({ error: "Hay productos o cantidades inválidas." });
    }
    seenIds.add(id);
    items.push({
      id,
      title: product.title,
      quantity,
      unit_price: product.unitPrice,
      currency_id: "ARS",
    });
  }

  try {
    const client = new MercadoPagoConfig({ accessToken });
    const preference = new Preference(client);
    const result = await preference.create({
      body: {
        items,
        back_urls: {
          success: `${appUrl}/?payment=success`,
          failure: `${appUrl}/?payment=failure`,
          pending: `${appUrl}/?payment=pending`,
        },
        auto_return: "approved",
        notification_url: `${apiUrl}/api/webhook`,
      },
    });

    if (!result.init_point) {
      console.error("Mercado Pago no devolvió init_point para la preferencia.");
      return res.status(502).json({ error: "No se pudo generar el enlace de pago." });
    }
    return res.json({ init_point: result.init_point });
  } catch (error) {
    console.error("Error al crear la preferencia de Mercado Pago:", error);
    return res.status(502).json({ error: "No se pudo iniciar el pago." });
  }
});

function hasValidWebhookSignature(req) {
  const secret = process.env.MP_WEBHOOK_SECRET;
  const signature = req.get("x-signature");
  const requestId = req.get("x-request-id");
  const dataId = String(req.query["data.id"] ?? req.body?.data?.id ?? "").toLowerCase();
  if (!secret || !signature || !requestId || !dataId) return false;

  const signatureParts = Object.fromEntries(
    signature.split(",").map((part) => {
      const [key, value] = part.trim().split("=");
      return [key, value];
    }),
  );
  if (!signatureParts.ts || !signatureParts.v1) return false;

  const manifest = `id:${dataId};request-id:${requestId};ts:${signatureParts.ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest();
  const supplied = Buffer.from(signatureParts.v1, "hex");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

app.post("/api/webhook", async (req, res) => {
  if (!process.env.MP_WEBHOOK_SECRET) {
    return res.status(503).json({ error: "El webhook no está configurado." });
  }
  if (!hasValidWebhookSignature(req)) {
    return res.status(401).json({ error: "Firma de webhook inválida." });
  }

  const notificationType = req.body?.type ?? req.query.type ?? req.query.topic;
  const paymentId = req.body?.data?.id ?? req.query["data.id"];
  if (notificationType !== "payment" || !paymentId) {
    return res.sendStatus(200);
  }
  if (!process.env.MP_ACCESS_TOKEN) {
    return res.status(503).json({ error: "El acceso a Mercado Pago no está configurado." });
  }

  try {
    const client = new MercadoPagoConfig({ accessToken: process.env.MP_ACCESS_TOKEN });
    const payment = await new Payment(client).get({ id: String(paymentId) });
    if (payment.status === "approved") {
      console.info("Pago aprobado en Mercado Pago.", { paymentId: payment.id });
    }
    return res.sendStatus(200);
  } catch (error) {
    console.error("Error al procesar la notificación de Mercado Pago:", error);
    return res.status(500).json({ error: "No se pudo procesar la notificación." });
  }
});

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Ruta API no encontrada." });
});

const distDirectory = path.join(projectDirectory, "dist");
if (existsSync(distDirectory)) {
  app.use(express.static(distDirectory));
}

const port = Number(process.env.PORT || 3001);
app.listen(port, () => {
  console.info(`API IM3D disponible en http://localhost:${port}`);
});
