export const MAX_QUANTITY = 99;

export const checkoutCatalog = Object.freeze({
  "esquinero-negro": Object.freeze({
    title: "Esquinero para cubo didáctico - Negro",
    unitPrice: 45000,
  }),
  "esquinero-blanco": Object.freeze({
    title: "Esquinero para cubo didáctico - Blanco",
    unitPrice: 45000,
  }),
});

const arsFormatter = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});

export function formatARS(amount) {
  return arsFormatter.format(amount);
}
