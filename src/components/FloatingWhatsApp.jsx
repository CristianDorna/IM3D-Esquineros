import { buildOrderMessage, buildWhatsAppUrl } from "../utils/whatsapp.js";
import { WhatsAppIcon } from "./icons.jsx";

export default function FloatingWhatsApp({ whatsappNumber }) {
  const whatsappUrl = buildWhatsAppUrl(whatsappNumber, buildOrderMessage([]));

  return (
    <a
      className="floating-whatsapp"
      href={whatsappUrl}
      target="_blank"
      rel="noreferrer"
      aria-label="Contactanos por WhatsApp"
      title="Contactanos por WhatsApp"
    >
      <WhatsAppIcon />
    </a>
  );
}
