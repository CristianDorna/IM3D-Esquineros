import { useCallback, useEffect, useState } from "react";
import CartDrawer from "./components/CartDrawer.jsx";
import ContactSection from "./components/ContactSection.jsx";
import FAQSection from "./components/FAQSection.jsx";
import Footer from "./components/Footer.jsx";
import FloatingWhatsApp from "./components/FloatingWhatsApp.jsx";
import Header from "./components/Header.jsx";
import Hero from "./components/Hero.jsx";
import IdeasSection from "./components/IdeasSection.jsx";
import PaymentStatusBanner from "./components/PaymentStatusBanner.jsx";
import ProductSection from "./components/ProductSection.jsx";
import { MAX_QUANTITY } from "./data/checkout-catalog.js";
import { products } from "./data/products.js";
import { store } from "./data/store.js";

const apiBaseUrl = import.meta.env.DEV
  ? ""
  : (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

// El plan gratuito de ngrok intercepta las peticiones del navegador con una
// página de advertencia (sin CORS); esta cabecera la omite.
const apiExtraHeaders = /\.ngrok(-free)?\.(app|dev|io)$/i.test(
  (() => {
    try {
      return new URL(apiBaseUrl).hostname;
    } catch {
      return "";
    }
  })(),
)
  ? { "ngrok-skip-browser-warning": "true" }
  : {};

const CART_STORAGE_KEY = "im3d-cart";
const PAYMENT_STATUSES = ["success", "failure", "pending"];

function loadStoredCart() {
  try {
    const stored = JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) || "{}");
    return Object.fromEntries(
      Object.entries(stored).filter(
        ([id, quantity]) =>
          products.some((product) => product.id === id) &&
          Number.isInteger(quantity) &&
          quantity >= 1 &&
          quantity <= MAX_QUANTITY,
      ),
    );
  } catch {
    return {};
  }
}

function saveCart(cartItems) {
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
  } catch {
    // Sin almacenamiento disponible (modo privado, etc.): el carrito vive solo en memoria.
  }
}

/** Lee ?payment=... de la vuelta de Mercado Pago y lo quita de la URL. */
function readPaymentStatus() {
  const url = new URL(window.location.href);
  const status = url.searchParams.get("payment");
  if (!status) return null;

  for (const param of [
    "payment",
    "collection_id",
    "collection_status",
    "payment_id",
    "status",
    "external_reference",
    "payment_type",
    "merchant_order_id",
    "preference_id",
    "site_id",
    "processing_mode",
    "merchant_account_id",
  ]) {
    url.searchParams.delete(param);
  }
  window.history.replaceState(null, "", url);
  return PAYMENT_STATUSES.includes(status) ? status : null;
}

// Se lee una sola vez al cargar (StrictMode ejecuta dos veces los inicializadores de estado).
const initialPaymentStatus = readPaymentStatus();

export default function App() {
  const [paymentStatus, setPaymentStatus] = useState(initialPaymentStatus);
  const [cartItems, setCartItems] = useState(() =>
    initialPaymentStatus === "success" ? {} : loadStoredCart(),
  );
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutLoading, setIsCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");

  // El servidor gratuito se duerme sin uso: lo despertamos apenas se abre la
  // tienda para que esté listo cuando el cliente toque "Comprar".
  useEffect(() => {
    if (!apiBaseUrl) return;
    fetch(`${apiBaseUrl}/api/health`, { headers: apiExtraHeaders }).catch(() => {});
  }, []);

  useEffect(() => {
    saveCart(cartItems);
  }, [cartItems]);

  // Si el usuario vuelve con "Atrás" desde Mercado Pago, el navegador puede restaurar
  // la página desde su caché con el botón todavía en "Preparando pago...".
  useEffect(() => {
    function handlePageShow(event) {
      if (event.persisted) setIsCheckoutLoading(false);
    }
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  const closeCart = useCallback(() => setIsCartOpen(false), []);

  const cartCount = Object.values(cartItems).reduce(
    (total, quantity) => total + quantity,
    0,
  );

  function addToCart(productId) {
    setCartItems((currentItems) => ({
      ...currentItems,
      [productId]: Math.min((currentItems[productId] ?? 0) + 1, MAX_QUANTITY),
    }));
  }

  function changeQuantity(productId, quantity) {
    setCartItems((currentItems) => {
      if (quantity < 1) {
        const nextItems = { ...currentItems };
        delete nextItems[productId];
        return nextItems;
      }

      return { ...currentItems, [productId]: Math.min(quantity, MAX_QUANTITY) };
    });
  }

  function removeFromCart(productId) {
    changeQuantity(productId, 0);
  }

  async function startCheckout() {
    setIsCheckoutLoading(true);
    setCheckoutError("");

    try {
      const response = await fetch(`${apiBaseUrl}/api/crear-preferencia`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...apiExtraHeaders },
        body: JSON.stringify({
          items: Object.entries(cartItems).map(([id, quantity]) => ({
            id,
            quantity,
          })),
        }),
      });
      const contentType = response.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        throw new Error(
          `La API de pagos respondió en un formato inesperado (HTTP ${response.status}). Revisá la URL configurada para la API.`,
        );
      }

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "No se pudo iniciar el pago.");
      }
      if (typeof result.init_point !== "string" || !result.init_point) {
        throw new Error("Mercado Pago no devolvió el enlace de pago.");
      }

      window.location.href = result.init_point;
    } catch (error) {
      console.error("No se pudo iniciar el checkout de Mercado Pago.", error);
      setCheckoutError(
        error instanceof TypeError
          ? "No pudimos conectarnos con el servidor de pagos. Revisá tu conexión e intentá nuevamente."
          : error instanceof Error
            ? error.message
            : "No se pudo iniciar el pago. Intentá nuevamente.",
      );
      setIsCheckoutLoading(false);
    }
  }

  return (
    <>
      <div className="announcement">
        <span>UNA IDEA QUE SE CONSTRUYE</span>
        <span className="announcement-divider" aria-hidden="true">✳</span>
        <span>ESQUINEROS PARA CUBOS DIDÁCTICOS</span>
      </div>
      <Header cartCount={cartCount} onOpenCart={() => setIsCartOpen(true)} />
      {paymentStatus && (
        <PaymentStatusBanner
          status={paymentStatus}
          whatsappNumber={store.whatsappNumber}
          onDismiss={() => setPaymentStatus(null)}
          onRetry={() => {
            setPaymentStatus(null);
            setIsCartOpen(true);
          }}
        />
      )}
      <main>
        <Hero />
        <div className="value-strip">
          <div className="page-shell value-strip-inner">
            <span>Diseño pensado para crear</span>
            <span className="value-star" aria-hidden="true">✳</span>
            <span>Impresión 3D</span>
            <span className="value-star" aria-hidden="true">✳</span>
            <span>Hecho en Argentina</span>
            <span className="value-star" aria-hidden="true">✳</span>
            <span>Ideas sin límites</span>
          </div>
        </div>
        <ProductSection onAddToCart={addToCart} cartItems={cartItems} />
        <IdeasSection />
        <FAQSection />
        <ContactSection cartItems={cartItems} products={products} />
      </main>
      <Footer />
      <FloatingWhatsApp whatsappNumber={store.whatsappNumber} />
      <CartDrawer
        items={cartItems}
        isOpen={isCartOpen}
        onClose={closeCart}
        onChangeQuantity={changeQuantity}
        onRemove={removeFromCart}
        products={products}
        whatsappNumber={store.whatsappNumber}
        onCheckout={startCheckout}
        isCheckoutLoading={isCheckoutLoading}
        checkoutError={checkoutError}
      />
    </>
  );
}
