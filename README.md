# LA GRA$$A COL — Streetwear & Sneakers Medellín (`@lagrassacol`)

Catálogo web ultra-liviano en **Angular 19+** (Standalone, Signals, `OnPush`, TailwindCSS) + **Supabase Realtime**, optimizado para tráfico móvil 4G desde Instagram y cierre de ventas 100% por WhatsApp.

## Características clave

- **Casino Slot Carousel (4 Reels):** Componente interactivo tipo tragamonedas callejero con botones individuales `▲` / `▼`, palanca central **`TIRAR // SPIN DROP`** con desaceleración progresiva (rodillo 1 → 2 → 3 → 4), animado exclusivamente con CSS `transform: translateY()` y `opacity`, sin `setInterval`, con `prefers-reduced-motion: reduce`.
- **Inventario en tiempo real (`EN_SITIO` vs `BAJO_PEDIDO`):**
  - Suscripción a Supabase Realtime (`postgres_changes` en `public.products`) + revalidación silenciosa al volver a la pestaña (`visibilitychange`).
  - Badges claros en tarjeta: `EN TIENDA // ENTREGA YA` (verde) y `BAJO PEDIDO // [tiempo]` (dorado).
  - Filtros rápidos por `TODOS`, `EN TIENDA`, `BAJO PEDIDO` y categorías.
- **Carrito & WhatsApp a prueba de Instagram In-App Browser:**
  - Validación de disponibilidad de prenda **y talla** (`product.sizes.includes(item.selectedSize)`) al abrir el carrito.
  - Navegación directa segura en móviles/WebViews de Instagram + botón de respaldo **`COPIAR PEDIDO`**.
  - Checkout de baja fricción (Nombre + Recoger en tienda / Domicilio con dirección condicional).
  - Desglose en WhatsApp indicando `[EN TIENDA]` o `[BAJO PEDIDO - tiempo]` por cada prenda.
- **Core Web Vitals & SEO Social:**
  - Carga única de Google Fonts en `src/index.html` (sin `@import` bloqueante).
  - Imágenes above-the-fold con `loading="eager"` + `fetchpriority="high"`, resto `loading="lazy"`.
  - Meta tags Open Graph para previsualización limpia en Instagram y WhatsApp.
  - `vercel.json` con caché `immutable` solo en bundles con hash y `stale-while-revalidate` en `/assets/`.

## Configuración rápida

1. Instalar dependencias:
   ```bash
   npm install
   ```
2. Ejecutar en Supabase Dashboard → SQL Editor el archivo [`supabase/schema.sql`](supabase/schema.sql).
3. Actualizar [`src/environments/environment.ts`](src/environments/environment.ts) con el número de WhatsApp del cliente, `supabaseUrl` y `supabaseAnonKey` (publishable key).
4. Levantar en desarrollo:
   ```bash
   npm start
   ```
5. Compilar y correr pruebas:
   ```bash
   npm run build
   npm run test:ci
   ```
