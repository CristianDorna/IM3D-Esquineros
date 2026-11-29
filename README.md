# IM3D Esquineros

Tienda para esquineros de cubos didácticos, con carrito, Checkout Pro de Mercado
Pago y consultas por WhatsApp. Está hecha con React, JavaScript, Vite y una API
Node.js/Express.

## Requisitos

- Node.js 20.19+ (o 22.12+)
- npm

## Iniciar en desarrollo

Instalá las dependencias (incluido el SDK oficial de Mercado Pago) y prepará las
variables locales:

```powershell
npm install
Copy-Item .env.example .env
```

En `.env`, configurá `MP_ACCESS_TOKEN` y `MP_WEBHOOK_SECRET` con credenciales
propias. Para desarrollar usá **credenciales de prueba** (o usuarios de prueba de
Mercado Pago): con un token de producción (`APP_USR-…`) cada compra es un cobro
real, y la API muestra una advertencia si detecta esa combinación con una
`APP_URL` local. Para probar el frontend y la API, ejecutá ambos procesos en terminales
separadas:

```bash
npm run api
```

```bash
npm run dev
```

Abrí en el navegador la dirección que muestra Vite en la terminal.

## Checkout Pro

- `MP_ACCESS_TOKEN`: token privado de Mercado Pago; nunca lo pongas en variables
  `VITE_*` ni en el frontend.
- `MP_WEBHOOK_SECRET`: clave de firma que Mercado Pago muestra al configurar la
  notificación webhook.
- `APP_URL`: URL pública del frontend, usada para volver desde el checkout.
- `API_URL`: URL pública de esta API, usada como `notification_url`.
- `VITE_API_URL`: URL pública de la API para el frontend publicado por separado,
  por ejemplo en GitHub Pages. Configurala como variable del repositorio en GitHub
  Actions con ese nombre. En desarrollo, Vite usa su proxy `/api`; si frontend y
  API comparten dominio en producción, puede quedar vacía.

El servidor valida los IDs y cantidades contra el catálogo del backend; el precio
no se acepta del navegador. Los precios de checkout se mantienen en
`src/data/checkout-catalog.js`. Cada checkout crea un pedido con un `external_reference` único y lo guarda en
`ORDERS_FILE` (por defecto `data/orders.json`, fuera del repositorio). El webhook
verifica la firma, consulta el pago con Mercado Pago y actualiza el pedido con el
estado, el monto y los datos del comprador; si el monto pagado no coincide con el
pedido lo marca con `amountMismatch`. La entrega se coordina por WhatsApp. Si tu
host borra el disco en cada deploy, apuntá `ORDERS_FILE` a un volumen persistente.

Al volver de Mercado Pago, la página muestra si el pago fue aprobado, quedó
pendiente o falló. El carrito se guarda en el navegador y solo se vacía cuando el
pago se aprueba. `/api/crear-preferencia` acepta hasta 10 intentos por minuto por
IP; detrás de un proxy definí `TRUST_PROXY=1`.

Para producción, compilá el frontend con `npm run build` y ejecutá `npm start` en
un host Node.js que mantenga `server.js` activo. La app y la API pueden compartir
ese dominio. GitHub Pages solo publica archivos estáticos: si mantenés el
frontend allí, alojá la API por separado, configurá `VITE_API_URL` antes de
compilar y permití el origen de `APP_URL` en el backend. El webhook de producción
necesita una URL pública HTTPS.

En desarrollo, Mercado Pago no puede notificar directamente a `localhost`; para
probar el webhook necesitás exponer temporalmente la API mediante una URL HTTPS
pública y asignarla a `API_URL`.

## Publicar la API en Render (sin depender de tu PC)

La tienda vive en GitHub Pages y la API de pagos en Render (plan gratuito), con
la configuración en `render.yaml`.

1. Creá una cuenta en [render.com](https://render.com) entrando con GitHub.
2. **New → Blueprint**, elegí este repositorio y confirmá. Render pide
   `MP_ACCESS_TOKEN` y `MP_WEBHOOK_SECRET`: pegá las credenciales de Mercado Pago.
3. Cuando termine, copiá la URL del servicio (por ejemplo
   `https://im3d-api.onrender.com`). Si Render le asignó otra, actualizá `API_URL`
   en **Environment** y creá en GitHub la variable del repositorio
   `VITE_API_URL` (**Settings → Secrets and variables → Actions → Variables**)
   con esa URL; después volvé a ejecutar el deploy de Pages desde **Actions**.
4. En Mercado Pago (**Tus integraciones → Webhooks**), poné como URL
   `<URL de Render>/api/webhook` con el evento **Pagos**.

Para comprobarlo, abrí `<URL de Render>/api/health`: debe responder `{"ok":true}`.

El plan gratuito duerme el servidor tras 15 minutos sin visitas y tarda unos
30–50 segundos en despertar. La tienda lo despierta al abrirse, así que suele
estar listo cuando el cliente llega al carrito. Su disco no es persistente: el
archivo de pedidos se pierde al reiniciarse, pero cada pago queda registrado en
Mercado Pago, y el webhook verifica el monto con la metadata del propio pago.

## Compilar y previsualizar el frontend

```bash
npm run build
npm run preview
```

`npm run preview` sirve solo los archivos estáticos compilados. Para ejecutar la
versión completa con la API en un mismo host, usá `npm start`.

## Publicar en GitHub Pages

1. Subí este proyecto a un repositorio de GitHub. La rama de publicación debe
   llamarse `main`.
2. En el repositorio, abrí **Settings → Pages** y elegí **GitHub Actions** como
   origen de publicación.
3. Cada cambio que subas a `main` ejecutará el flujo de publicación. También
   podés iniciarlo manualmente desde la pestaña **Actions**.
4. Cuando termine la primera ejecución, GitHub mostrará la dirección del sitio en
   **Settings → Pages**.

El flujo de trabajo configura automáticamente la ruta base para repositorios de
proyecto y para sitios de usuario u organización (`*.github.io`). En local, el
sitio sigue usando la ruta raíz.

## Instalar como aplicación

La página se puede instalar desde Chrome o Edge en PC y Android con el botón
**Instalar app**. En iPhone o iPad, abrí el sitio en Safari, tocá **Compartir**
y elegí **Añadir a pantalla de inicio**. La instalación requiere acceder al
sitio publicado mediante HTTPS.

## Personalización

- Editá los productos y opciones en `src/data/products.js`.
- Cambiá el teléfono de pedidos en `src/data/store.js`.
- Actualizá textos y preguntas desde los componentes en `src/components/`.
- Las fotos originales se importan desde la carpeta `IMG/`.
