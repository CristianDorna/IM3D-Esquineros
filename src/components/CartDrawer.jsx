import { useEffect, useRef } from "react";
import { formatARS, MAX_QUANTITY } from "../data/checkout-catalog.js";
import { buildOrderMessage, buildWhatsAppUrl, getCartLines } from "../utils/whatsapp.js";
import { CloseIcon, WhatsAppIcon } from "./icons.jsx";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function CartDrawer({
  items,
  isOpen,
  onClose,
  onChangeQuantity,
  onRemove,
  products,
  whatsappNumber,
  onCheckout,
  isCheckoutLoading,
  checkoutError,
}) {
  const drawerRef = useRef(null);
  const closeButtonRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return undefined;

    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !drawerRef.current) return;

      const focusable = [...drawerRef.current.querySelectorAll(FOCUSABLE_SELECTOR)];
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      } else if (!drawerRef.current.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const cartItems = getCartLines(items, products);
  const whatsappUrl = buildWhatsAppUrl(whatsappNumber, buildOrderMessage(cartItems));
  const total = cartItems.reduce(
    (sum, { product, quantity }) => sum + product.unitPrice * quantity,
    0,
  );

  return (
    <div className="cart-layer">
      <button
        className="cart-backdrop"
        type="button"
        aria-label="Cerrar carrito"
        tabIndex={-1}
        onClick={onClose}
      />
      <aside
        className="cart-drawer"
        ref={drawerRef}
        aria-labelledby="cart-title"
        role="dialog"
        aria-modal="true"
      >
        <div className="cart-heading">
          <div>
            <p className="eyebrow">TU SELECCIÓN</p>
            <h2 id="cart-title">Mi pedido</h2>
          </div>
          <button
            className="icon-button"
            type="button"
            ref={closeButtonRef}
            aria-label="Cerrar carrito"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>

        {cartItems.length === 0 ? (
          <div className="cart-empty">
            <span className="cart-empty-icon" aria-hidden="true">＋</span>
            <h3>Tu pedido está vacío</h3>
            <p>Elegí un color y sumá tus esquineros para empezar.</p>
            <button className="button button-dark" type="button" onClick={onClose}>
              Ver opciones
            </button>
          </div>
        ) : (
          <>
            <ul className="cart-list">
              {cartItems.map(({ product, quantity }) => (
                <li className="cart-item" key={product.id}>
                  <img src={product.image} alt="" />
                  <div className="cart-item-info">
                    <p className="cart-item-title">{product.name}</p>
                    <p className="cart-item-color">Color: {product.color}</p>
                    <div
                      className="quantity-control"
                      role="group"
                      aria-label={`Cantidad de color ${product.color}`}
                    >
                      <button
                        type="button"
                        aria-label={`Quitar una unidad de color ${product.color}`}
                        onClick={() => onChangeQuantity(product.id, quantity - 1)}
                      >
                        −
                      </button>
                      <span aria-live="polite">{quantity}</span>
                      <button
                        type="button"
                        aria-label={`Agregar una unidad de color ${product.color}`}
                        onClick={() => onChangeQuantity(product.id, quantity + 1)}
                        disabled={quantity >= MAX_QUANTITY}
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <button
                    className="remove-button"
                    type="button"
                    aria-label={`Quitar ${product.color} del pedido`}
                    onClick={() => onRemove(product.id)}
                  >
                    Quitar
                  </button>
                </li>
              ))}
            </ul>
            <div className="cart-footer">
              <p>Total: <strong>{formatARS(total)}</strong></p>
              {checkoutError && <p className="checkout-error" role="alert">{checkoutError}</p>}
              <button
                className="button button-dark button-full"
                type="button"
                onClick={onCheckout}
                disabled={isCheckoutLoading}
              >
                {isCheckoutLoading ? "Preparando pago..." : "Comprar"}
              </button>
              <span className="cart-note">Vas a continuar el pago de forma segura en Mercado Pago.</span>
              <a
                className="button button-whatsapp button-full"
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
              >
                <WhatsAppIcon />
                Consultar por WhatsApp
              </a>
              <span className="cart-note">Tu selección se incluirá en el mensaje.</span>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
