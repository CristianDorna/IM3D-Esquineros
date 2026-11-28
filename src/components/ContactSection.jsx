import { store } from "../data/store.js";
import { buildOrderMessage, buildWhatsAppUrl, getCartLines } from "../utils/whatsapp.js";
import { ArrowIcon, WhatsAppIcon } from "./icons.jsx";

export default function ContactSection({ cartItems, products }) {
  const whatsappUrl = buildWhatsAppUrl(
    store.whatsappNumber,
    buildOrderMessage(getCartLines(cartItems, products)),
  );

  return (
    <section className="contact-section">
      <div className="contact-decoration contact-decoration-one" aria-hidden="true">✳</div>
      <div className="contact-decoration contact-decoration-two" aria-hidden="true">✳</div>
      <div className="page-shell contact-inner">
        <p className="eyebrow">TU PRÓXIMA IDEA TE ESPERA</p>
        <h2>¿Qué vas a crear<br />hoy?</h2>
        <p className="contact-copy">
          Elegí tus esquineros y hablemos de ese proyecto que tenés en mente.
        </p>
        <a
          className="button button-light"
          href={whatsappUrl}
          target="_blank"
          rel="noreferrer"
        >
          <WhatsAppIcon />
          Hablemos por WhatsApp
          <ArrowIcon />
        </a>
        <a className="instagram-link" href={store.instagramUrl} target="_blank" rel="noreferrer">
          También estamos en Instagram <span>@im3d_esquineros</span>
        </a>
      </div>
    </section>
  );
}
