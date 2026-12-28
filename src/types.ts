export interface StoreConfig {
  id: string; // ex: 'jo-bolsas'
  slug: string; // ex: 'jo-bolsas' (usado na URL ?loja=slug)
  name: string; // ex: 'Jô Bolsas Glamour'
  tagline?: string; // ex: 'O Provador Mais Glamouroso é o Seu Próprio Closet'
  consultantName: string; // ex: 'Josy'
  whatsappNumber: string; // ex: '5514997224065'
  whatsappDisplay: string; // ex: '(14) 99722-4065'
  instagram?: string; // ex: '@jo_bolsas__glamour'
  tiktok?: string; // ex: '@jobolsasglamurdemulher'
  pin: string; // ex: 'loja2026'
  mustChangePin?: boolean; // true no primeiro acesso ou após reset pelo ADM
  primaryColor?: string; // ex: '#B84E67'
  accentColor?: string; // ex: '#FAF6F7'
  address?: string; // ex: 'Rua: Dr José Ranieri N 5-28'
  city?: string; // ex: 'Bauru - SP'
  operatingHours?: string; // ex: 'Segunda a Sábado, das 09h às 19h'
  trialHours?: number; // ex: 48
  maxMalaItems?: number; // ex: 15
  customDomain?: string; // ex: 'minhaloja.com.br' ou 'www.boutiquechic.com.br'
  subdomain?: string; // ex: 'boutiquechic' para boutiquechic.seusite.com
  logoUrl?: string; // Logomarca personalizada da loja (JPG, PNG, WEBP, SVG ou URL)
  collectionImageUrl?: string; // Foto da seção "Bolsas & Peças Exclusivas · Pronta Entrega ou Provador 48h"
  heroImageUrl?: string; // Foto da seção "O Provador Mais Glamouroso é o Seu Próprio Closet"
  malaSectionImageUrl?: string; // Foto da seção "Mala Provador Digital Particular"
  isDefault?: boolean;
}

export type PanelAuthRole = 'none' | 'store_owner' | 'super_admin';

export interface ProductColorVariant {
  id?: string;
  color: string;
  colorHex?: string;
  image: string;
}

export interface Product {
  id: string;
  storeId?: string; // Identificador da loja proprietária do produto (opcional para retrocompatibilidade)
  name: string;
  category: 'Bolsas' | 'Carteiras' | 'Vestidos' | 'Blazers & Alfaiataria' | 'Camisas & Blusas' | 'Calças & Shorts' | 'Conjuntos & Tricot' | 'Casacos' | string;
  price: number;
  originalPrice?: number; // Preço original para promoções especiais (ex: De R$ 589 por R$ 489)
  isPromotion?: boolean; // Marca se a peça está na seção de Promoções com cor em destaque
  promotionTag?: string; // Tag em destaque: ex "Oferta Especial", "-25% OFF", "Edição Limitada"
  description: string;
  fabric: string;
  fitTip: string;
  sizes: ('P' | 'M' | 'G1' | 'G2' | 'G3' | 'CM' | string)[]; // Roupas: P, M, G1, G2, G3. Bolsas/Carteiras: CM
  dimensionsCm?: string; // Onde será incluída a medida em CM para bolsas, carteiras, etc. (ex: "38cm x 28cm x 14cm")
  color: string;
  colorHex: string;
  image: string;
  secondaryImage?: string;
  colorVariants?: ProductColorVariant[]; // Opções extras de cores/fotos do mesmo produto
  styleKeywords: string[];
  recommendedFor: string[];
  inStock: boolean;
  isCustom?: boolean;
}

export interface MalaItem {
  product: Product;
  selectedSize: string;
  selectedColor?: string;
  requestSecondarySize?: boolean; // Levar tamanho reserva para comparar
  secondarySize?: string;
  notes?: string;
  resolution?: 'vendida' | 'devolvida'; // Controle de peça vendida ou devolvida na finalização
}

export interface StylistQuizAnswers {
  clientName: string;
  whatsapp: string;
  primaryStyle: 'Alfaiataria Sofisticada' | 'Casual Elegante' | 'Romântica & Fluida' | 'Moderna & Minimalista' | 'Festiva & Noite';
  occasion: 'Trabalho & Reuniões' | 'Fim de Semana & Lazer' | 'Jantar Especial' | 'Dia a Dia Prático & Chic' | 'Viagem & Resort';
  topSize: 'P' | 'M' | 'G1' | 'G2' | 'G3';
  bottomSize: 'P' | 'M' | 'G1' | 'G2' | 'G3';
  palettePreference: 'Neutros & Terrosos' | 'Preto & Branco / Minimal' | 'Tons Suaves & Pastel' | 'Cores Marcantes';
  fitPreference: 'Modelagem Soltinha e Fluida' | 'Acinturada e Estruturada' | 'Oversized & Contemporânea';
  specificNotes: string;
}

export interface MalaOrder {
  id: string;
  storeId?: string; // Loja onde a mala foi solicitada
  customerName: string;
  customerPhone: string;
  deliveryType?: 'pickup' | 'delivery';
  address: string;
  neighborhood: string;
  city: string;
  street?: string;
  number?: string;
  complement?: string;
  deliveryInstructions?: string;
  scheduledDate: string;
  scheduledTimeSlot: 'Manhã (09h às 13h)' | 'Tarde (14h às 18h)' | 'Noite (18h às 20h)';
  items: MalaItem[];
  curationMode?: 'self' | 'stylist';
  stylistQuiz?: StylistQuizAnswers;
  stylistNote?: string;
  status: 'solicitada' | 'em_separacao' | 'em_rota' | 'em_provador_48h' | 'devolvida' | 'concluida';
  createdAt: string;
  returnDeadline?: string;
}

export type SpecialDateTheme = 
  | 'natal' 
  | 'reveillon' 
  | 'mulheres' 
  | 'maes' 
  | 'namorados' 
  | 'pais' 
  | 'blackfriday' 
  | 'aniversario' 
  | 'ouro' 
  | 'rose';

export type SpecialDateAnimation = 'sparkles' | 'shimmer' | 'pulse' | 'gentle';

export interface SpecialDatePromotion {
  id: string;
  name: string;
  badge: string;
  icon: string;
  title: string;
  subtitle: string;
  couponCode?: string;
  benefitText?: string;
  ctaText: string;
  secondaryCtaText?: string;
  whatsappMessage?: string;
  themeColor: SpecialDateTheme;
  animationEffect: SpecialDateAnimation;
  isActive: boolean;
  highlightCategory?: string;
  targetDateText?: string;
  showReopenBadge?: boolean;
}
