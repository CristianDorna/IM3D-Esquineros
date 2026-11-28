import brandLogo from "../../IMG/logo-header.webp";

export default function Brand() {
  return (
    <a className="brand" href="#inicio" aria-label="IM3D Esquineros, inicio">
      <img src={brandLogo} alt="" aria-hidden="true" width="112" height="58" />
    </a>
  );
}
