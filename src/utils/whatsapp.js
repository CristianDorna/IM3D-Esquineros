export function formatQuantity(quantity) {
  return `${quantity} ${quantity === 1 ? "unidad" : "unidades"}`;
}

/** Une el carrito ({ id: cantidad }) con los datos de cada producto. */
export function getCartLines(cartItems, products) {
  return Object.entries(cartItems)
    .map(([productId, quantity]) => ({
      product: products.find((product) => product.id === productId),
      quantity,
    }))
    .filter(({ product, quantity }) => product && quantity > 0);
}

export function buildOrderMessage(cartLines) {
  if (cartLines.length === 0) {
    return "¡Hola! Quiero consultar por los esquineros IM3D.";
  }
  return [
    "¡Hola! Quiero consultar por estos esquineros IM3D:",
    ...cartLines.map(({ product, quantity }) => `• ${product.color}: ${formatQuantity(quantity)}`),
    "",
    "¿Me confirman disponibilidad y cómo coordinamos la entrega?",
  ].join("\n");
}

export function buildWhatsAppUrl(whatsappNumber, message) {
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
}
