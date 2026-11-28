import { buildWhatsAppUrl } from "../utils/whatsapp.js";
import { CloseIcon } from "./icons.jsx";

const MESSAGES = {
  success: {
    title: "¡Gracias por tu compra!",
    text: "Tu pago fue aprobado. Escribinos por WhatsApp para coordinar la entrega.",
    whatsappText: "¡Hola! Acabo de pagar mi pedido de esquineros IM3D por Mercado Pago. ¿Coordinamos la entrega?",
  },
  pending: {
    title: "Tu pago está pendiente",
    text: "Mercado Pago todavía está procesando el pago. Te avisamos apenas se acredite.",
    whatsappText: "¡Hola! Hice un pago por Mercado Pago que quedó pendiente. ¿Me ayudan a confirmarlo?",
  },
  failure: {
    title: "No se pudo completar el pago",
    text: "No se realizó ningún cobro. Tu pedido sigue guardado para que lo intentes de nuevo.",
    whatsappText: "¡Hola! Tuve un problema al pagar mi pedido de esquineros IM3D. ¿Me ayudan?",
  },
};

export default function PaymentStatusBanner({ status, whatsappNumber, onDismiss, onRetry }) {
  const message = MESSAGES[status];
  if (!message) return null;

  return (
    <div className={`payment-status payment-status-${status}`} role="status">
      <div className="payment-status-inner">
        <div>
          <p className="payment-status-title">{message.title}</p>
          <p className="payment-status-text">{message.text}</p>
        </div>
        <div className="payment-status-actions">
          {status === "failure" && (
            <button className="button button-dark" type="button" onClick={onRetry}>
              Reintentar
            </button>
          )}
          <a
            className="button button-whatsapp"
            href={buildWhatsAppUrl(whatsappNumber, message.whatsappText)}
            target="_blank"
            rel="noreferrer"
          >
            WhatsApp
          </a>
          <button
            className="icon-button"
            type="button"
            aria-label="Cerrar aviso"
            onClick={onDismiss}
          >
            <CloseIcon />
          </button>
        </div>
      </div>
    </div>
  );
}
