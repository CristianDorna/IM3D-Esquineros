import { useEffect } from "react";
import { formatARS } from "../data/checkout-catalog.js";

function formatQuantity(quantity) {
  return `${quantity} ${quantity === 1 ? "unidad" : "unidades"}`;
}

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
  useEffect(() => {
    if (!isOpen) return undefined;

    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const cartItems = Object.entries(items)
    .map(([productId, quantity]) => ({
      product: products.find((product) => product.id === productId),
      quantity,
    }))
    .filter((item) => item.product && item.quantity > 0);

  const orderMessage = [
    "¡Hola! Quiero consultar por estos esquineros:",
    ...cartItems.map(
      ({ product, quantity }) => `• ${product.color}: ${formatQuantity(quantity)}`,
    ),
    "",
    "¿Me pasan precio y disponibilidad?",
  ].join("\n");
  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(orderMessage)}`;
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
        onClick={onClose}
      />
      <aside
        className="cart-drawer"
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
                    <div className="quantity-control" aria-label={`Cantidad de color ${product.color}`}>
                      <button
                        type="button"
                        aria-label={`Quitar una unidad de color ${product.color}`}
                        onClick={() => onChangeQuantity(product.id, quantity - 1)}
                      >
                        −
                      </button>
                      <span>{quantity}</span>
                      <button
                        type="button"
                        aria-label={`Agregar una unidad de color ${product.color}`}
                        onClick={() => onChangeQuantity(product.id, quantity + 1)}
                        disabled={quantity >= 99}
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
                aria-disabled={isCheckoutLoading}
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

export function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  );
}
