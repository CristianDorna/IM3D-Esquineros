import { ArrowIcon } from "./icons.jsx";

export default function Hero() {
  return (
    <section className="hero" id="inicio">
      <div className="hero-copy page-shell">
        <span className="eyebrow hero-eyebrow">
          <span className="eyebrow-dot" />
          ESQUINEROS · IMPRESIÓN 3D
        </span>
        <h1>
          Tu imaginación
          <br />
          no tiene <span>esquinas.</span>
        </h1>
        <p className="hero-description">
          Conectá tubos, inventá estructuras y convertí cada idea en algo real.
          Elegí tu color y empezá a crear.
        </p>
        <div className="hero-actions">
          <a className="button button-dark" href="#producto">
            Explorar catálogo <ArrowIcon />
          </a>
        </div>
        <div className="hero-note">
          <span>Diseñados para jugar,<br /> aprender y construir</span>
        </div>
      </div>
    </section>
  );
}
