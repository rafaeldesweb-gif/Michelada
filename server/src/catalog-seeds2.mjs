/*
 * Catálogo de demostración pequeño y coherente. Los identificadores son
 * deterministas para que el seed de MySQL y el almacén de memoria compartan
 * exactamente los mismos perfiles.
 */

const image = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1200&q=85`;

export const seedCredentials = Object.freeze({
  users: [
    { name: 'Ana Caribe', email: 'ana@michelada.local', password: 'Usuario123!', avatarUrl: image('photo-1494790108377-be9c29b29330') },
    { name: 'Bruno Mar', email: 'bruno@michelada.local', password: 'Usuario456!', avatarUrl: image('photo-1500648767791-00dcc994a43e') },
  ],
  administration: { name: 'Administración de Michelada', email: 'admin@michelada.local', password: 'AdminMichelada2026!', avatarUrl: image('photo-1560250097-0b93528c311a') },
  superadmin: { name: 'Adarvel', email: 'adarvel@michelada.local', password: 'Adarvel2026!', avatarUrl: image('photo-1519085360753-af0119f7cbe7') },
  adminPassword: 'AdminMichelada2026!',
});

export const businessPlanDemoUsers = Object.freeze([
  { planId: 'basico', contentMode: 'PHOTOS', businessId: 'demo-hamburguesas-basico', name: 'Negocio Demo Básico', email: 'demo.negocio.basico@michelada.local', password: 'NegocioBasico2026!', avatarUrl: image('photo-1517248135467-4c7edcad34c4') },
  { planId: 'impulso', contentMode: 'PHOTOS', businessId: 'demo-cocteles-impulso', name: 'Negocio Demo Impulso', email: 'demo.negocio.impulso@michelada.local', password: 'NegocioImpulso2026!', avatarUrl: image('photo-1513558161293-cdaf765ed2fd') },
  { planId: 'bisness', contentMode: 'PHOTOS', businessId: 'demo-comidas-business-menu', name: 'Negocio Demo Business Catálogo', email: 'demo.negocio.bisness@michelada.local', password: 'NegocioBisness2026!', avatarUrl: image('photo-1552566626-52f8b828add9') },
  { planId: 'bisness', contentMode: 'PHOTOS', businessId: 'demo-desayunos-business-catalogo', name: 'Negocio Demo Business Catálogo', email: 'demo.negocio.business.catalogo@michelada.local', password: 'NegocioBusinessCatalogo2026!', avatarUrl: image('photo-1501339847302-ac426a4a7cbb') },
  { planId: 'vip', contentMode: 'PHOTOS', businessId: 'demo-restaurantes-vip-menu', name: 'Negocio Demo VIP Catálogo', email: 'demo.negocio.vip@michelada.local', password: 'NegocioVip2026!', avatarUrl: image('photo-1515003197210-e0cd71810b5f') },
  { planId: 'vip', contentMode: 'PHOTOS', businessId: 'demo-ropa-vip-catalogo', name: 'Negocio Demo VIP Catálogo', email: 'demo.negocio.vip.catalogo@michelada.local', password: 'NegocioVipCatalogo2026!', avatarUrl: image('photo-1445205170230-053b83016050') },
  { planId: 'elite', contentMode: 'PHOTOS', businessId: 'demo-abarrotes-elite-menu', name: 'Negocio Demo Elite Catálogo', email: 'demo.negocio.elite@michelada.local', password: 'NegocioElite2026!', avatarUrl: image('photo-1601598851547-4302969d9f34') },
  { planId: 'elite', contentMode: 'PHOTOS', businessId: 'demo-gimnasios-elite-catalogo', name: 'Negocio Demo Elite Catálogo', email: 'demo.negocio.elite.catalogo@michelada.local', password: 'NegocioEliteCatalogo2026!', avatarUrl: image('photo-1534438327276-14e5300c3a48') },
]);

const categoryDefinitions = [
  { id: 'hamburguesas-callejeras', name: 'Hamburguesas callejeras', color: '#FF5E3A', action: 'Ver catálogo', detail: 'Hamburguesas artesanales, salsas caseras y reparto cercano.', photo: image('photo-1568901346375-23c9450c58cd') },
  { id: 'cocteles', name: 'Cócteles', color: '#00A8B5', action: 'Pedir', detail: 'Cócteles tropicales, bebidas sin alcohol y mezclas de temporada.', photo: image('photo-1551024709-8f23befc6f87') },
  { id: 'desayunos', name: 'Desayunos', color: '#FFB703', action: 'Ver catálogo', detail: 'Café recién molido, desayunos criollos y jugos naturales.', photo: image('photo-1533089860892-a7c6f0a88666') },
  { id: 'ropa', name: 'Ropa', color: '#8B5CF6', action: 'Ver catálogo', detail: 'Ropa casual, prendas de playa y accesorios para toda la familia.', photo: image('photo-1445205170230-053b83016050') },
  { id: 'abarrotes', name: 'Abarrotes', color: '#84CC16', action: 'Comprar', detail: 'Productos básicos, bebidas y compras de última hora con delivery.', photo: image('photo-1601598851547-4302969d9f34') },
  { id: 'comidas', name: 'Comidas', color: '#EF4444', action: 'Pedir', detail: 'Comida casera y platos del día preparados con ingredientes locales.', photo: image('photo-1547592180-85f173990554') },
  { id: 'peluquerias', name: 'Peluquerías', color: '#EC4899', action: 'Reservar cita', detail: 'Cortes, color, barbería y tratamientos con atención personalizada.', photo: image('photo-1560066984-138dadb4c035') },
  { id: 'gimnasios', name: 'Gimnasios', color: '#2563EB', action: 'Consultar planes', detail: 'Entrenamiento funcional, pesas y clases para alcanzar tus objetivos.', photo: image('photo-1534438327276-14e5300c3a48') },
  { id: 'hoteles', name: 'Hoteles', color: '#0F766E', action: 'Reservar', detail: 'Habitaciones cómodas, desayuno incluido y descanso frente al mar.', photo: image('photo-1566073771259-6a8506099945') },
  { id: 'restaurantes', name: 'Restaurantes', color: '#D97706', action: 'Reservar mesa', detail: 'Cocina local y mariscos con servicio de mesa y vista al mar.', photo: image('photo-1515003197210-e0cd71810b5f') },
];

const categoryById = new Map(categoryDefinitions.map((category) => [category.id, category]));
const neighborhoods = ['Malecón de Michelada', 'Avenida Caribe', 'Plaza Central', 'Barrio La Estrella', 'Paseo del Sol', 'Puerto Azul', 'Mirador del Mar', 'Mercado Comunitario'];
const videoUrl = 'https://storage.googleapis.com/coverr-main/mp4/Mt_Baker.mp4';
const localBarraOlaAzulVideoUrl = '/assets/barra-ola-azul-demo.mp4';
const seededScore = (businessOrder, userOrder) => ((businessOrder * 7 + userOrder * 3) % 5) + 1;

const businessDefinitions = [
  { id: 'demo-hamburguesas-basico', planId: 'basico', contentMode: 'PHOTOS', categoryId: 'hamburguesas-callejeras', name: 'La Brasa Caribe', detail: 'Hamburguesas artesanales con queso ahumado, papas caseras y salsas de la casa.', products: ['Clásica Caribe', 'Doble Brasa', 'Veggie Tropical'], photoUrls: [image('photo-1568901346375-23c9450c58cd'), image('photo-1550547660-d9450f859349'), image('photo-1561758033-d89a9ad46330')], avatarUrl: image('photo-1517248135467-4c7edcad34c4') },
  { id: 'demo-cocteles-impulso', planId: 'impulso', contentMode: 'PHOTOS', categoryId: 'cocteles', name: 'Barra Ola Azul', detail: 'Cócteles tropicales, limonadas y bebidas sin alcohol preparados al momento.', products: ['Ola Azul', 'Mango Caribe', 'Limonada de hierbabuena'], photoUrls: [image('photo-1551024709-8f23befc6f87'), image('photo-1513558161293-cdaf765ed2fd'), image('photo-1536935338788-846bb9981813')], avatarUrl: image('photo-1513558161293-cdaf765ed2fd') },
  { id: 'demo-desayunos-business-catalogo', planId: 'bisness', contentMode: 'PHOTOS', categoryId: 'desayunos', name: 'Café Amanecer', detail: 'Desayunos completos, café recién molido y jugos naturales para comenzar el día.', products: ['Arepa mañanera', 'Café con leche', 'Tostadas tropicales'], photoUrls: [image('photo-1533089860892-a7c6f0a88666'), image('photo-1495474472287-4d71bcdd2085'), image('photo-1484723091739-30a097e8f929')], avatarUrl: image('photo-1501339847302-ac426a4a7cbb') },
  { id: 'demo-comidas-business-menu', planId: 'bisness', contentMode: 'PHOTOS', categoryId: 'comidas', name: 'Sazón del Patio', detail: 'Comida casera con platos del día, guarniciones y postres preparados en familia.', products: ['Pollo guisado con arroz', 'Pabellón criollo', 'Ensalada de temporada', 'Torta de cacao'], photoUrls: [image('photo-1547592180-85f173990554'), image('photo-1515003197210-e0cd71810b5f'), image('photo-1504674900247-0877df9cc836')], avatarUrl: image('photo-1552566626-52f8b828add9') },
  { id: 'demo-ropa-vip-catalogo', planId: 'vip', contentMode: 'PHOTOS', categoryId: 'ropa', name: 'Boutique Costa Viva', detail: 'Prendas casuales, ropa de playa y accesorios seleccionados para la temporada.', products: ['Camisa lino azul', 'Vestido Brisa', 'Bolso de palma'], photoUrls: [image('photo-1445205170230-053b83016050'), image('photo-1490481651871-ab68de25d43d'), image('photo-1483985988355-763728e1935b')], avatarUrl: image('photo-1490481651871-ab68de25d43d') },
  { id: 'demo-restaurantes-vip-menu', planId: 'vip', contentMode: 'PHOTOS', categoryId: 'restaurantes', name: 'Marea Alta', detail: 'Cocina local, pescados frescos y mariscos con servicio de mesa frente al mar.', products: ['Pescado del día', 'Arroz marinero', 'Ceviche de la casa', 'Tres leches de coco'], photoUrls: [image('photo-1515003197210-e0cd71810b5f'), image('photo-1547592180-85f173990554'), image('photo-1559339352-11d035aa65de')], avatarUrl: image('photo-1515003197210-e0cd71810b5f') },
  { id: 'demo-gimnasios-elite-catalogo', planId: 'elite', contentMode: 'PHOTOS', categoryId: 'gimnasios', name: 'Centro Fuerza', detail: 'Entrenamiento funcional, pesas y clases guiadas con seguimiento personalizado.', products: ['Plan fuerza inicial', 'Clase funcional', 'Evaluación corporal'], photoUrls: [image('photo-1534438327276-14e5300c3a48'), image('photo-1581009146145-b5ef050c2e1e'), image('photo-1571019613454-1cb2f99b2d8b')], avatarUrl: image('photo-1581009146145-b5ef050c2e1e') },
  { id: 'demo-abarrotes-elite-menu', planId: 'elite', contentMode: 'PHOTOS', categoryId: 'abarrotes', name: 'Mercadito La Canasta', detail: 'Abarrotes, bebidas y productos esenciales con entrega rápida en la comunidad.', products: ['Canasta familiar', 'Bebidas frías', 'Limpieza del hogar', 'Frutas de temporada'], photoUrls: [image('photo-1601598851547-4302969d9f34'), image('photo-1542838132-92c53300491e'), image('photo-1607082349566-187342175e2f')], avatarUrl: image('photo-1601598851547-4302969d9f34') },
];

export const catalogCategories = categoryDefinitions.map(({ id, name }, index) => ({ id, name, sortOrder: index + 1 }));

export const businessSubscriptionPlans = Object.freeze([
  { id: 'basico', name: 'Básico', description: 'La presencia esencial para empezar a mostrar tu negocio.', priceUsdCents: 0, billingPeriod: 'CUSTOM', maxBanners: 1, maxPhotos: 5, maxPhotoTextChars: 250, maxMenuItems: 0, maxVideos: 0, internetGigabytes: 0, includesInternalMessages: true, includesStories: true, editableContent: true, allowsBusinessCalls: false, allowsUserCalls: false, features: ['1 banner principal con título y eslogan', '5 fotos con título y texto de hasta 250 caracteres', 'Mensajes de textos, audios y fotos entre visitantes y negocios', 'Puede crear historias', 'Editar su contenido las veces que lo desee'] },
  { id: 'impulso', name: 'Impulso', description: 'Más espacio visual y un vídeo para ganar atención.', priceUsdCents: 0, billingPeriod: 'CUSTOM', maxBanners: 1, maxPhotos: 10, maxPhotoTextChars: 250, maxMenuItems: 0, maxVideos: 1, internetGigabytes: 0, includesInternalMessages: true, includesStories: true, editableContent: true, allowsBusinessCalls: false, allowsUserCalls: false, features: ['Todo lo del Plan Básico', '10 fotos con título y texto de hasta 250 caracteres', '1 vídeo promocional'] },
  { id: 'bisness', name: 'Business', description: 'Una vitrina amplia con catálogo y llamadas entre negocios.', priceUsdCents: 0, billingPeriod: 'CUSTOM', maxBanners: 1, maxPhotos: 20, maxPhotoTextChars: 250, maxMenuItems: 0, maxVideos: 3, internetGigabytes: 20, includesInternalMessages: true, includesStories: true, editableContent: true, allowsBusinessCalls: true, allowsUserCalls: false, features: ['Todo lo del Plan Básico', '20 fotos de catálogo con título y texto de hasta 250 caracteres', '3 vídeos promocionales', 'Llamadas entre negocios a través de la Red interna', 'Acceso a Internet 20 Gigas/mes'] },
  { id: 'vip', name: 'VIP', description: 'Más catálogo, vídeos y comunicación directa con tu comunidad.', priceUsdCents: 0, billingPeriod: 'CUSTOM', maxBanners: 1, maxPhotos: 30, maxPhotoTextChars: 250, maxMenuItems: 0, maxVideos: 5, internetGigabytes: 30, includesInternalMessages: true, includesStories: true, editableContent: true, allowsBusinessCalls: true, allowsUserCalls: true, features: ['Todo lo del Plan Básico', '30 fotos de catálogo con título y texto de hasta 250 caracteres', '5 vídeos promocionales', 'Llamadas entre negocios y visitantes a través de la Red interna', 'Acceso a Internet 30 Gigas/mes'] },
  { id: 'elite', name: 'Elite', description: 'La máxima presencia para negocios que quieren aprovechar toda la Red.', priceUsdCents: 0, billingPeriod: 'CUSTOM', maxBanners: 1, maxPhotos: 50, maxPhotoTextChars: 250, maxMenuItems: 0, maxVideos: 10, internetGigabytes: 50, includesInternalMessages: true, includesStories: true, editableContent: true, allowsBusinessCalls: true, allowsUserCalls: true, features: ['Todo lo del Plan Básico', '50 fotos de catálogo con título y texto de hasta 250 caracteres', '10 vídeos promocionales', 'Llamadas entre negocios y visitantes a través de la Red interna', 'Acceso a Internet 50 Gigas/mes'] },
]);

export const createCatalog = () => businessDefinitions.map((definition, index) => {
  const category = categoryById.get(definition.categoryId);
  const address = `${neighborhoods[index % neighborhoods.length]}, local ${String(index + 1).padStart(2, '0')}`;
  const photos = definition.photoUrls.map((url, photoIndex) => ({ id: `${definition.id}-photo-${photoIndex + 1}`, url, storagePath: url, mimeType: 'image/jpeg', mediaKind: 'PHOTO', priceText: `$${[6, 8, 10, 12][photoIndex % 4]}.00`, sortOrder: photoIndex + 1 }));
  const media = [...photos];
  if (definition.planId !== 'basico') { const businessVideoUrl = definition.name === 'Barra Ola Azul' ? localBarraOlaAzulVideoUrl : videoUrl; media.push({ id: `${definition.id}-video`, url: businessVideoUrl, storagePath: businessVideoUrl, mimeType: 'video/mp4', mediaKind: 'VIDEO', sortOrder: media.length + 1 }); }
  const products = definition.products.map((name, productIndex) => ({ name, label: productIndex === 0 ? 'Especialidad' : 'Recomendado', description: `${name} preparado con ingredientes frescos y el estilo de ${definition.name}.`, priceText: `$${[6, 8, 10, 12][productIndex % 4]}.00`, categoryId: definition.categoryId, categoryName: category.name }));
  const scores = seedCredentials.users.map((_, userIndex) => seededScore(index + 1, userIndex));
  return {
    id: definition.id, name: definition.name, title: definition.name, category: category.name, categoryId: category.id, detail: definition.detail, description: definition.detail, color: category.color, action: category.action, address,
    latitude: Number((10.480 + index * 0.002).toFixed(7)), longitude: Number((-66.900 - index * 0.002).toFixed(7)), phone: `+58 412 555 ${String(1200 + index).slice(-4)}`, hours: index % 2 ? 'Lun-Sáb 09:00-21:00' : 'Lun-Dom 08:00-22:00', priceRange: ['$$', '$', '$$', '$$$'][index % 4], rating: Number((scores.reduce((total, score) => total + score, 0) / scores.length).toFixed(1)), ratingCount: scores.length,
    photoUrl: photos[0].url, avatarUrl: definition.avatarUrl, videoUrl: media.find((item) => item.mediaKind === 'VIDEO')?.url || null, media, catalogPhotos: photos, contentMode: 'PHOTOS',
    location: { address, latitude: Number((10.480 + index * 0.002).toFixed(7)), longitude: Number((-66.900 - index * 0.002).toFixed(7)) }, promo: { title: index % 2 ? 'Promo de la semana' : 'Oferta de bienvenida', body: `${definition.name}: novedades dentro de Michelada.`, priceText: 'Consultar' }, story: { text: `${definition.name}: descubre nuestras novedades de hoy.`, photoUrl: photos[index % photos.length].url }, sortOrder: index + 1,
  };
});

export const createSeedRatings = (businesses = createCatalog()) => businesses.flatMap((business) => seedCredentials.users.map((user, userIndex) => ({ businessId: business.id, userEmail: user.email, score: seededScore(business.sortOrder, userIndex) })));

export const allSeedUsers = () => [
  ...seedCredentials.users.map((user) => ({ ...user, role: 'USER' })),
  ...businessPlanDemoUsers.map((user) => ({ ...user, role: 'BUSINESS' })),
  { ...seedCredentials.administration, role: 'ADMIN' },
  { ...seedCredentials.superadmin, role: 'SUPERADMIN' },
];


