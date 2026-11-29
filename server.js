import "dotenv/config";
import cors from "cors";
import express from "express";
import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MercadoPagoConfig, Payment, Preference } from "mercadopago";
import { checkoutCatalog, MAX_QUANTITY } from "./src/data/checkout-catalog.js";
import { createOrderStore } from "./server/order-store.js";

const app = express();
const projectDirectory = path.dirname(fileURLToPath(import.meta.url));
const appUrl = process.env.APP_URL
  ? new URL(process.env.APP_URL).toString().replace(/\/+$/, "")
  : "";
const apiUrl = process.env.API_URL
  ? new URL(process.env.API_URL).toString().replace(/\/+$/, "")
  : appUrl;
const allowedOrigin = appUrl ? new URL(appUrl).origin : false;
const orders = createOrderStore(
  path.resolve(projectDirectory, process.env.ORDERS_FILE || "data/orders.json"),
);

const isLocalApp = /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(appUrl);
if (isLocalApp && process.env.MP_ACCESS_TOKEN?.startsWith("APP_USR-")) {
  console.warn(
    "⚠ Estás usando un token de PRODUCCIÓN de Mercado Pago con APP_URL local: los pagos de prueba serán cobros reales. Usá credenciales de prueba para desarrollar.",
  );
}

// Detrás de un proxy (Render, Railway, Nginx...) definí TRUST_PROXY=1 para que req.ip sea la IP real.
if (process.env.TRUST_PROXY) {
  app.set("trust proxy", Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);
}

app.use(cors({ origin: allowedOrigin }));
app.use(express.json({ limit: "32kb" }));

function createRateLimiter({ windowMs, max }) {
  const hits = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) {
      if (entry.resetAt <= now) hits.delete(key);
    }
  }, windowMs).unref();

  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip;
    const entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    entry.count += 1;
    if (entry.count > max) {
      res.set("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
      return res
        .status(429)
        .json({ error: "Demasiados intentos. Esperá un minuto y volvé a probar." });
    }
    return next();
  };
}

// Usado por Render (health check) y por la tienda para despertar el servidor gratuito.
app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.post(
  "/api/crear-preferencia",
  createRateLimiter({ windowMs: 60_000, max: 10 }),
  async (req, res) => {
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
        quantity > MAX_QUANTITY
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

    const orderId = randomUUID();
    const total = items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);

    try {
      const client = new MercadoPagoConfig({ accessToken });
      const preference = new Preference(client);
      const result = await preference.create({
        body: {
          items,
          external_reference: orderId,
          // Copia del total en el pago: permite verificar el monto aunque el
          // archivo de pedidos se pierda (los hosts gratuitos borran el disco).
          metadata: { order_total: total, order_currency: "ARS" },
          statement_descriptor: "IM3D",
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

      await orders.create({
        id: orderId,
        status: "created",
        preferenceId: result.id,
        items,
        total,
        currency: "ARS",
        createdAt: new Date().toISOString(),
      });
      console.info("Pedido creado.", { orderId, total });

      return res.json({ init_point: result.init_point });
    } catch (error) {
      console.error("Error al crear la preferencia de Mercado Pago:", error);
      return res.status(502).json({ error: "No se pudo iniciar el pago." });
    }
  },
);

function hasValidWebhookSignature(req) {
  // trim(): una clave pegada con un espacio o salto de línea nunca coincide.
  const secret = process.env.MP_WEBHOOK_SECRET?.trim();
  const signature = req.get("x-signature");
  const requestId = req.get("x-request-id");
  const dataId = String(req.query["data.id"] ?? req.body?.data?.id ?? "").toLowerCase();
  const reject = (reason) => {
    console.warn("Firma de webhook rechazada.", {
      reason,
      hasSignature: Boolean(signature),
      hasRequestId: Boolean(requestId),
      // Valores públicos (sin la clave no permiten falsificar firmas): sirven para
      // reproducir el cálculo localmente.
      xSignature: signature ?? null,
      xRequestId: requestId ?? null,
      url: req.originalUrl,
      bodyDataId: req.body?.data?.id ?? null,
      dataId,
      secretLength: secret?.length ?? 0,
      // Huella de la clave (no permite reconstruirla) para compararla con la del .env.
      secretFingerprint: secret
        ? createHash("sha256").update(secret).digest("hex").slice(0, 8)
        : null,
    });
    return false;
  };
  if (!secret || !signature) return reject("faltan la clave o la cabecera x-signature");

  const signatureParts = Object.fromEntries(
    signature.split(",").map((part) => {
      const [key, ...rest] = part.trim().split("=");
      return [key, rest.join("=")];
    }),
  );
  if (!signatureParts.ts || !signatureParts.v1) return reject("x-signature sin ts o v1");

  // Según Mercado Pago, las partes cuyo valor no llega se omiten del manifiesto.
  const manifest =
    (dataId ? `id:${dataId};` : "") +
    (requestId ? `request-id:${requestId};` : "") +
    `ts:${signatureParts.ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest();
  const supplied = Buffer.from(signatureParts.v1, "hex");
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return reject("la firma no coincide con la clave configurada");
  }
  return true;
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
    const orderId = payment.external_reference;
    if (!orderId) {
      console.warn("Pago sin external_reference; no se puede asociar a un pedido.", {
        paymentId: payment.id,
      });
      return res.sendStatus(200);
    }

    const order = await orders.patch(orderId, {
      status: payment.status,
      statusDetail: payment.status_detail,
      paymentId: payment.id,
      paidAmount: payment.transaction_amount,
      payer: {
        email: payment.payer?.email ?? null,
        firstName: payment.payer?.first_name ?? null,
        lastName: payment.payer?.last_name ?? null,
        phone: payment.payer?.phone?.number ?? null,
      },
    });

    const expectedTotal = order?.total ?? Number(payment.metadata?.order_total);
    const expectedCurrency = order?.currency ?? payment.metadata?.order_currency;
    if (!order) {
      console.warn("Pedido no encontrado en el archivo local; se usa la metadata del pago.", {
        orderId,
        paymentId: payment.id,
      });
    }

    if (payment.status === "approved") {
      if (payment.transaction_amount !== expectedTotal || payment.currency_id !== expectedCurrency) {
        console.error("⚠ El monto pagado no coincide con el pedido. Revisalo antes de entregar.", {
          orderId,
          paymentId: payment.id,
          expected: expectedTotal,
          paid: payment.transaction_amount,
        });
        if (order) await orders.patch(orderId, { amountMismatch: true });
      } else {
        console.info("✔ Pago aprobado. Pedido listo para coordinar entrega.", {
          orderId,
          paymentId: payment.id,
          total: expectedTotal,
          email: payment.payer?.email ?? null,
        });
      }
    }
    return res.sendStatus(200);
  } catch (error) {
    if (error?.status === 404) {
      // Pago inexistente (p. ej. la simulación del panel de Mercado Pago): se
      // confirma para que no se reintente.
      console.warn("Notificación de un pago inexistente.", { paymentId });
      return res.sendStatus(200);
    }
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
