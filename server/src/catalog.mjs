/*
 * Catálogo de demostración compartido por el almacén en memoria y el seed de
 * MySQL. Los identificadores son deterministas para que el seed sea repetible.
 */

export const seedCredentials = Object.freeze({
  users: [
    { name: 'Ana Caribe', email: 'ana@michelada.local', password: 'Usuario123!' },
    { name: 'Bruno Mar', email: 'bruno@michelada.local', password: 'Usuario456!' },
    { name: 'Carla Sol', email: 'carla@michelada.local', password: 'Usuario789!' },
  ],
  superadmin: { name: 'Adarvel', email: 'adarvel@michelada.local', password: 'Adarvel2026!' },
  adminPassword: 'AdminMichelada2026!',
});

export const businessPlanDemoUsers = Object.freeze([
  { planId: 'basico', name: 'Negocio Demo Básico', email: 'demo.negocio.basico@michelada.local', password: 'NegocioBasico2026!' },
  { planId: 'impulso', name: 'Negocio Demo Impulso', email: 'demo.negocio.impulso@michelada.local', password: 'NegocioImpulso2026!' },
  { planId: 'bisness', name: 'Negocio Demo Bisness', email: 'demo.negocio.bisness@michelada.local', password: 'NegocioBisness2026!' },
  { planId: 'vip', name: 'Negocio Demo VIP', email: 'demo.negocio.vip@michelada.local', password: 'NegocioVip2026!' },
  { planId: 'elite', name: 'Negocio Demo Elite', email: 'demo.negocio.elite@michelada.local', password: 'NegocioElite2026!' },
]);

const categoryDefinitions = [
  {
    id: 'hamburguesas-callejeras', name: 'Hamburguesas callejeras', color: '#FF5E3A', action: 'Ver menú',
    prefixes: ['Carreta', 'Carrito', 'Plancha', 'Parada', 'Esquina'],
    products: ['La Brasa', 'Burguer Caribe', 'La Callejera', 'Pan y Fuego'],
    detail: 'Hamburguesas artesanales hechas al momento en carreta, con salsas caseras y reparto cercano.',
    photo: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=1200&q=85',
  },
  {
    id: 'cocteles', name: 'Cócteles', color: '#00A8B5', action: 'Pedir',
    prefixes: ['Barra', 'Carreta', 'Rincón', 'Terraza', 'Puesto'],
    products: ['Ola Azul', 'Brisa Tropical', 'Coco Loco', 'Atardecer'],
    detail: 'Cócteles tropicales, bebidas sin alcohol y mezclas de temporada para disfrutar en la costa.',
    photo: 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=1200&q=85',
  },
  {
    id: 'desayunos', name: 'Desayunos', color: '#FFB703', action: 'Ver menú',
    prefixes: ['Café', 'Cocina', 'Rincón', 'La Mesa', 'Fogón'],
    products: ['Buenos Días', 'Sol Naciente', 'Amanecer', 'Primera Taza'],
    detail: 'Desayunos criollos, café recién molido, jugos naturales y opciones rápidas para comenzar bien.',
    photo: 'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=1200&q=85',
  },
  {
    id: 'ropa', name: 'Ropa', color: '#8B5CF6', action: 'Ver catálogo',
    prefixes: ['Boutique', 'Tienda', 'Galería', 'Moda', 'Armario'],
    products: ['Costa Viva', 'Luna', 'Isla', 'Estilo Caribe'],
    detail: 'Ropa casual, playa y accesorios para toda la familia, con novedades cada semana.',
    photo: 'https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=1200&q=85',
  },
  {
    id: 'abarrotes', name: 'Abarrotes', color: '#84CC16', action: 'Comprar',
    prefixes: ['Bodega', 'Mercadito', 'Abarrotes', 'Despensa', 'Minimarket'],
    products: ['La Esquina', 'El Ahorro', 'Todo Cerca', 'La Canasta'],
    detail: 'Abarrotes, bebidas, productos de limpieza y compras de última hora con delivery en el barrio.',
    photo: 'https://images.unsplash.com/photo-1601598851547-4302969d9f34?auto=format&fit=crop&w=1200&q=85',
  },
  {
    id: 'comidas', name: 'Comidas', color: '#EF4444', action: 'Pedir',
    prefixes: ['Sazón', 'Fogón', 'Cocina', 'Punto', 'Casa'],
    products: ['De la Abuela', 'Buen Gusto', 'El Patio', 'Sabor Nuestro'],
    detail: 'Comida casera y platos del día preparados con ingredientes locales, para comer aquí o pedir.',
    photo: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1200&q=85',
  },
  {
    id: 'peluquerias', name: 'Peluquerías', color: '#EC4899', action: 'Reservar cita',
    prefixes: ['Salón', 'Studio', 'Peluquería', 'Barbería', 'Estilo'],
    products: ['Mar y Tijeras', 'Look Caribe', 'Brillo', 'Nueva Imagen'],
    detail: 'Cortes, color, barbería, peinados y tratamientos con atención personalizada.',
    photo: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=1200&q=85',
  },
  {
    id: 'gimnasios', name: 'Gimnasios', color: '#2563EB', action: 'Consultar planes',
    prefixes: ['Gym', 'Centro', 'Box', 'Club', 'Arena'],
    products: ['Fuerza', 'Movimiento', 'Vital', 'Rendimiento'],
    detail: 'Entrenamiento funcional, pesas, clases y acompañamiento para alcanzar tus objetivos.',
    photo: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1200&q=85',
  },
  {
    id: 'hoteles', name: 'Hoteles', color: '#0F766E', action: 'Reservar',
    prefixes: ['Hotel', 'Hostería', 'Posada', 'Casa', 'Resort'],
    products: ['Costa Dorada', 'El Estero', 'Mar Serena', 'Vista Caribe'],
    detail: 'Habitaciones cómodas, desayuno incluido y descanso frente al mar para viajes de trabajo o placer.',
    photo: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=85',
  },
  {
    id: 'restaurantes', name: 'Restaurantes', color: '#D97706', action: 'Reservar mesa',
    prefixes: ['Restaurante', 'Bistró', 'Marisquería', 'Terraza', 'Parrilla'],
    products: ['Marea Alta', 'Sabor del Mar', 'Tres Estrellas', 'Horizonte'],
    detail: 'Cocina local y mariscos con servicio de mesa; opciones especiales y vista al mar.',
    photo: 'https://images.unsplash.com/photo-1515003197210-e0cd71810b5f?auto=format&fit=crop&w=1200&q=85',
  },
];

const neighborhoods = [
  'Malecón de Michelada', 'Avenida Caribe', 'Plaza Central', 'Barrio La Estrella',
  'Paseo del Sol', 'Calle Los Pescadores', 'Puerto Azul', 'Las Palmeras',
  'Mirador del Mar', 'Mercado Comunitario',
];

const videoUrl = 'https://storage.googleapis.com/coverr-main/mp4/Mt_Baker.mp4';
const seededScore = (businessOrder, userOrder) => ((businessOrder * 7 + userOrder * 3) % 5) + 1;

export const catalogCategories = categoryDefinitions.map(({ id, name }, index) => ({ id, name, sortOrder: index + 1 }));

export const businessSubscriptionPlans = Object.freeze([
  {
    id: 'basico', name: 'Básico', description: 'La presencia esencial para empezar a mostrar tu negocio.', priceUsdCents: 0, billingPeriod: 'CUSTOM',
    maxBanners: 1, maxPhotos: 5, maxPhotoTextChars: 250, maxMenuItems: 0, maxVideos: 0, internetGigabytes: 0,
    includesInternalMessages: true, includesStories: true, editableContent: true, allowsBusinessCalls: false, allowsUserCalls: false,
    features: ['1 banner principal con título y eslogan', '5 fotos con título y texto de hasta 250 caracteres', 'Mensajes de textos, audios y fotos entre visitantes y negocios', 'Puede crear historias', 'Editar su contenido las veces que lo desee'],
  },
  {
    id: 'impulso', name: 'Impulso', description: 'Más espacio visual y un vídeo para ganar atención.', priceUsdCents: 0, billingPeriod: 'CUSTOM',
    maxBanners: 1, maxPhotos: 10, maxPhotoTextChars: 250, maxMenuItems: 0, maxVideos: 1, internetGigabytes: 0,
    includesInternalMessages: true, includesStories: true, editableContent: true, allowsBusinessCalls: false, allowsUserCalls: false,
    features: ['Todo lo del Plan Básico', '10 fotos con título y texto de hasta 250 caracteres', '1 vídeo promocional'],
  },
  {
    id: 'bisness', name: 'Bisness', description: 'Una vitrina amplia con menú y llamadas entre negocios.', priceUsdCents: 0, billingPeriod: 'CUSTOM',
    maxBanners: 1, maxPhotos: 20, maxPhotoTextChars: 250, maxMenuItems: 20, maxVideos: 3, internetGigabytes: 20,
    includesInternalMessages: true, includesStories: true, editableContent: true, allowsBusinessCalls: true, allowsUserCalls: false,
    features: ['Todo lo del Plan Básico', '20 fotos con título y texto de hasta 250 caracteres o menú de 20 productos', '3 vídeos promocionales', 'Llamadas entre negocios a través de la Red interna', 'Acceso a Internet 20 Gigas/mes'],
  },
  {
    id: 'vip', name: 'VIP', description: 'Más catálogo, vídeos y comunicación directa con tu comunidad.', priceUsdCents: 0, billingPeriod: 'CUSTOM',
    maxBanners: 1, maxPhotos: 30, maxPhotoTextChars: 250, maxMenuItems: 30, maxVideos: 5, internetGigabytes: 30,
    includesInternalMessages: true, includesStories: true, editableContent: true, allowsBusinessCalls: true, allowsUserCalls: true,
    features: ['Todo lo del Plan Básico', '30 fotos con título y texto de hasta 250 caracteres o menú de 30 productos', '5 vídeos promocionales', 'Llamadas entre negocios y visitantes a través de la Red interna', 'Acceso a Internet 30 Gigas/mes'],
  },
  {
    id: 'elite', name: 'Elite', description: 'La máxima presencia para negocios que quieren aprovechar toda la Red.', priceUsdCents: 0, billingPeriod: 'CUSTOM',
    maxBanners: 1, maxPhotos: 50, maxPhotoTextChars: 250, maxMenuItems: 50, maxVideos: 10, internetGigabytes: 50,
    includesInternalMessages: true, includesStories: true, editableContent: true, allowsBusinessCalls: true, allowsUserCalls: true,
    features: ['Todo lo del Plan Básico', '50 fotos con título y texto de hasta 250 caracteres o menú de 50 productos', '10 vídeos promocionales', 'Llamadas entre negocios y visitantes a través de la Red interna', 'Acceso a Internet 50 Gigas/mes'],
  },
]);

export const createCatalog = () => {
  const businesses = categoryDefinitions.flatMap((definition, categoryIndex) => Array.from({ length: 20 }, (_, itemIndex) => {
  const number = String(itemIndex + 1).padStart(2, '0');
  const prefix = definition.prefixes[itemIndex % definition.prefixes.length];
  const product = definition.products[itemIndex % definition.products.length];
  const id = `demo-${definition.id}-${number}`;
  const address = `${neighborhoods[itemIndex % neighborhoods.length]}, local ${number}`;
  const isHotelOrRestaurant = definition.id === 'hoteles' || definition.id === 'restaurantes';
  const title = `${prefix} ${product} ${number}`;
  const description = isHotelOrRestaurant
    ? `${definition.detail} ${itemIndex % 2 === 0 ? 'Vista al mar y atención todos los días.' : 'Terraza con brisa marina y reservas abiertas.'}`
    : definition.detail;
  const photo = definition.photo;
  return {
    id,
    name: title,
    title,
    category: definition.name,
    categoryId: definition.id,
    detail: description.slice(0, 180),
    description,
    color: definition.color,
    action: definition.action,
    address,
    latitude: Number((10.480 + categoryIndex * 0.003 + (itemIndex % 10) * 0.001).toFixed(7)),
    longitude: Number((-66.900 - categoryIndex * 0.003 - (itemIndex % 10) * 0.001).toFixed(7)),
    phone: `+58 412 555 ${String(1000 + categoryIndex * 20 + itemIndex).slice(-4)}`,
    hours: definition.id === 'abarrotes' ? 'Lun-Dom 06:00-23:00' : 'Lun-Dom 08:00-22:00',
    priceRange: definition.id === 'hoteles' ? '$$$' : definition.id === 'restaurantes' ? '$$' : '$',
    rating: 0,
    ratingCount: seedCredentials.users.length,
    photoUrl: photo,
    videoUrl,
    media: [
      { id: `${id}-photo`, url: photo, storagePath: photo, mimeType: 'image/jpeg', mediaKind: 'PHOTO', sortOrder: 1 },
      { id: `${id}-video`, url: videoUrl, storagePath: videoUrl, mimeType: 'video/mp4', mediaKind: 'VIDEO', sortOrder: 2 },
    ],
    location: { address, latitude: Number((10.480 + categoryIndex * 0.003 + (itemIndex % 10) * 0.001).toFixed(7)), longitude: Number((-66.900 - categoryIndex * 0.003 - (itemIndex % 10) * 0.001).toFixed(7)) },
    promo: { title: itemIndex % 2 === 0 ? 'Oferta de bienvenida' : 'Promo de la semana', body: 'Muestra Michelada y recibe un beneficio especial.', priceText: itemIndex % 2 === 0 ? 'Desde $5' : 'Consultar' },
    sortOrder: categoryIndex * 20 + itemIndex + 1,
  };
  }));
  return businesses.map((business) => {
    const scores = seedCredentials.users.map((_, userIndex) => seededScore(business.sortOrder, userIndex));
    return { ...business, rating: Number((scores.reduce((total, score) => total + score, 0) / scores.length).toFixed(1)) };
  });
};

export const createSeedRatings = (businesses = createCatalog()) => businesses.flatMap((business) => seedCredentials.users.map((user, userIndex) => ({
  businessId: business.id,
  userEmail: user.email,
  score: seededScore(business.sortOrder, userIndex),
})));

export const createAdminCredentials = () => createCatalog().map((business) => ({
  business,
  user: {
    name: `Administrador ${business.name}`,
    email: `admin.${business.categoryId}.${business.id.slice(-2)}@michelada.local`,
    password: seedCredentials.adminPassword,
  },
}));

export const allSeedUsers = () => [
  ...seedCredentials.users.map((user) => ({ ...user, role: 'USER' })),
  ...businessPlanDemoUsers.map((user) => ({ ...user, role: 'BUSINESS' })),
  { ...seedCredentials.superadmin, role: 'SUPERADMIN' },
  ...createAdminCredentials().map(({ user }) => ({ ...user, role: 'ADMIN' })),
];
