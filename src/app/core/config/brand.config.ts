/**
 * Configuración centralizada de identidad para LA GRA$$A COL.
 * 100% de textos, redes, etiquetas de stock, manifiesto y footer viven aquí.
 */
export interface BrandSocialLink {
  readonly label: string;
  readonly handle: string;
  readonly url: string;
}

export interface BrandPillar {
  readonly symbol: string;
  readonly label: string;
}

export const BRAND_CONFIG = {
  name: 'LA GRA$$A COL',
  shortName: 'LA GRA$$A',
  city: 'Medellín, Antioquia',
  neighborhood: 'Barrio Antioquia // Stunt & Streetwear',
  tagline: 'Cultura callejera de Medallo: tenis, gorras, hoodies y drops reales directo por WhatsApp.',
  heroBadge: 'MEDALLO STREET // STOCK EN TIEMPO REAL',
  heroCtaCatalog: 'VER EL DROP',
  heroCtaWhatsapp: 'WHATSAPP DIRECTO',
  slotMachine: {
    eyebrow: '// RULETA CALLEJERA · DROP ACTIVO',
    title: 'RULETA DEL DROP',
    subtitle: 'Mueve cada rodillo o tira para descubrir tenis, gorras y prendas del barrio al instante.',
    spinButtonLabel: 'TIRAR // SPIN DROP',
    spinningLabel: 'GIRANDO RODILLOS...',
    reelPrefix: 'REEL',
    quickAddLabel: 'AGREGAR AL CARRITO',
    viewInCatalogLabel: 'VER EN CATÁLOGO',
    jackpotBadge: '777 // COMBINACIÓN MEDALLO'
  },
  stockLabels: {
    all: 'TODOS',
    inStoreFilter: 'EN TIENDA',
    onOrderFilter: 'BAJO PEDIDO',
    inStorePill: 'EN TIENDA // ENTREGA YA',
    onOrderPillPrefix: 'BAJO PEDIDO //',
    defaultInStoreDelivery: 'Entrega inmediata / Hoy mismo',
    defaultOnOrderDelivery: '3 a 5 días hábiles',
    whatsappInStoreTag: '[EN TIENDA]',
    whatsappOnOrderTagPrefix: '[BAJO PEDIDO'
  },
  pillars: [
    { symbol: '$$', label: 'CALLE MEDALLO' },
    { symbol: '🏍️', label: 'STUNT & DT' },
    { symbol: '👟', label: 'SNEAKERS & GORRAS' },
    { symbol: '♛', label: 'CIERRE POR WPP' }
  ] as readonly BrandPillar[],
  catalog: {
    eyebrow: '// CATÁLOGO EN VIVO',
    title: 'PRENDAS & ZAPATOS DEL DROP',
    searchPlaceholder: 'BUSCAR TENIS, GORRA, HOODIE, CAMISETA...',
    demoNotice:
      'MODO DEMO LOCAL ACTIVO — CONECTA TU SUPABASE EN environment.ts PARA INVENTARIO EN TIEMPO REAL.',
    emptyCatalog: 'NO HAY PRENDAS DISPONIBLES EN ESTE MOMENTO.',
    emptyFiltered: 'NO ENCONTRAMOS PRENDAS CON ESE FILTRO.',
    resetFiltersLabel: 'LIMPIAR FILTROS'
  },
  manifesto: {
    eyebrow: '// DEL BARRIO PA LA CALLE',
    title: 'PIQUES, FLOW Y STREETWEAR REAL',
    body: 'LA GRA$$A COL nace en las calles de Medellín entre motos, piques nocturnos, gorras y sneakers con peso. Stock físico disponible hoy mismo en tienda y referencias exclusivas bajo encargo, sin vueltas: eliges, armas tu carrito y cerramos directo por WhatsApp.',
    stamp: 'MEDELLÍN // BARRIO ANTIOQUIA // @LAGRASSACOL'
  },
  cart: {
    title: 'TU PEDIDO',
    emptyMessage: 'TU CARRITO ESTÁ VACÍO',
    emptyCta: 'EXPLORAR EL DROP',
    checkoutTitle: '// CIERRE RÁPIDO POR WHATSAPP',
    nameLabel: 'Tu Nombre *',
    namePlaceholder: 'EJ. MATEO GÓMEZ',
    modeLabel: '¿Cómo lo recibes? *',
    pickupLabel: 'Recoger en tienda',
    deliveryLabel: 'Domicilio',
    addressLabel: 'Dirección y Barrio *',
    addressPlaceholder: 'EJ. CRA 65 # 25-10, BARRIO ANTIOQUIA',
    notesLabel: 'Notas / Pago (Opcional)',
    notesPlaceholder: 'EJ. PAGO NEQUI, EFECTIVO O REFERENCIA...',
    whatsappCta: 'ENVIAR PEDIDO POR WHATSAPP',
    copyOrderCta: 'COPIAR PEDIDO',
    copiedOrderCta: '✓ PEDIDO COPIADO',
    orderOpenedTitle: '¡PEDIDO LISTO EN WHATSAPP!',
    orderOpenedBody:
      'Si Instagram bloqueó la ventana o prefieres pegarlo manual, usa el botón de copiar pedido aquí abajo.'
  },
  socials: {
    instagram: {
      label: 'INSTAGRAM',
      handle: '@lagrassacol',
      url: 'https://www.instagram.com/lagrassacol/'
    } as BrandSocialLink
  },
  footer: {
    description:
      'Streetwear y sneakers de calle en Medellín. Stock físico para entrega inmediata y drops bajo pedido cerrados 100% por WhatsApp.',
    shippingNote: 'ENTREGAS EN MEDELLÍN Y ENVÍOS A TODA COLOMBIA',
    closingTag: 'LA GRA$$A COL // MEDELLÍN REAL.'
  },
  storageKeys: {
    cart: 'lagrassa_cart_v1',
    checkout: 'lagrassa_checkout_v1'
  }
} as const;
