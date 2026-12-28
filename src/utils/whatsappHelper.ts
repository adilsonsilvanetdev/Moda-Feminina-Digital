import { MalaOrder, Product, StoreConfig } from '../types';

export const STORE_WHATSAPP_NUMBER = '5514997224065';
export const STORE_WHATSAPP_DISPLAY = '(14) 99722-4065';

export function cleanPhoneNumber(rawPhone: string, fallbackPhone = STORE_WHATSAPP_NUMBER): string {
  if (!rawPhone) return fallbackPhone;
  const digits = rawPhone.replace(/\D/g, '');

  // If already has Brazilian DDI (55) and is 12 or 13 digits
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
    return digits;
  }

  // If standard Brazilian mobile (10 or 11 digits: DDD + number)
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }

  return digits || fallbackPhone;
}

export function formatPhoneDisplay(rawPhone?: string): string {
  if (!rawPhone) return '';
  const trimmed = rawPhone.trim();
  if (/[()\-\s]/.test(trimmed)) return trimmed;
  const digits = trimmed.replace(/\D/g, '');
  const local =
    digits.startsWith('55') && (digits.length === 12 || digits.length === 13)
      ? digits.slice(2)
      : digits;
  if (local.length === 11) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  }
  if (local.length === 10) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  }
  return trimmed;
}

export function getStoreWhatsAppPhone(store?: Partial<StoreConfig>): string {
  const raw = store?.whatsappNumber?.trim() || store?.whatsappDisplay?.trim() || '';
  return raw ? cleanPhoneNumber(raw) : STORE_WHATSAPP_NUMBER;
}

export function getStoreWhatsAppDisplay(store?: Partial<StoreConfig>): string {
  const rawDisplay = store?.whatsappDisplay?.trim();
  if (rawDisplay) return formatPhoneDisplay(rawDisplay);
  const rawNumber = store?.whatsappNumber?.trim();
  if (rawNumber) return formatPhoneDisplay(rawNumber);
  return STORE_WHATSAPP_DISPLAY;
}

/**
 * Link para COMPRA DIRETA de uma peça específica pelo WhatsApp da loja
 */
export function buildProductPurchaseWhatsAppLink(
  product: Product, 
  selectedSize?: string,
  store?: Partial<StoreConfig>,
  selectedColor?: string
): string {
  const storeName = (store?.name || 'JÔ BOLSAS GLAMOUR').toUpperCase();
  const consultantName = store?.consultantName || 'Josy';
  const targetPhone = getStoreWhatsAppPhone(store);

  const isBagOrWallet =
    product.category.toLowerCase().includes('bolsa') ||
    product.category.toLowerCase().includes('carteira') ||
    Boolean(product.dimensionsCm) ||
    (product.sizes && product.sizes.includes('CM'));

  const sizeText = isBagOrWallet
    ? `Medidas em CM (${product.dimensionsCm || selectedSize || 'CM'})`
    : `Tam. ${selectedSize || product.sizes[0] || 'M'}`;

  const colorText = (selectedColor || '').trim() || product.color;
  const priceFormatted = product.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 });
  const isPromo = product.isPromotion || (product.originalPrice && product.originalPrice > product.price);
  const promoLine = isPromo && product.originalPrice
    ? `💰 *Valor Promocional:* R$ ${priceFormatted} (De R$ ${product.originalPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} - ${product.promotionTag || 'Oferta Especial'})`
    : `💰 *Valor:* R$ ${priceFormatted}`;

  const text = [
    `*${storeName}*`,
    ``,
    `Olá, *${consultantName}*! Gostaria de *comprar* a seguinte peça do catálogo:`,
    ``,
    `*Produto:* ${product.name}`,
    promoLine.replace('💰 ', ''),
    `*Tamanho / Medida:* ${sizeText}`,
    `*Cor:* ${colorText}`,
    `*Tecido/Material:* ${product.fabric}`,
    `*Referência:* #${product.id}`,
    ``,
    `Por favor, me confirme a disponibilidade para envio/retirada e a forma de pagamento!`,
  ].join('\n');

  return `https://wa.me/${targetPhone}?text=${encodeURIComponent(text)}`;
}

/**
 * Link para tirar dúvidas ou consultar uma peça específica no WhatsApp da loja
 */
export function buildProductConsultationWhatsAppLink(
  product: Product,
  store?: Partial<StoreConfig>
): string {
  const storeName = (store?.name || 'JÔ BOLSAS GLAMOUR').toUpperCase();
  const consultantName = store?.consultantName || 'Josy';
  const targetPhone = getStoreWhatsAppPhone(store);
  const priceFormatted = product.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 });

  const text = [
    `*${storeName}*`,
    ``,
    `Olá, *${consultantName}*! Gostaria de consultar detalhes da peça *${product.name}* (R$ ${priceFormatted} - Ref #${product.id}).`,
    `Gostaria de saber mais sobre caimento, medidas e disponibilidade.`,
  ].join('\n');

  return `https://wa.me/${targetPhone}?text=${encodeURIComponent(text)}`;
}

/**
 * Retorna o texto do comprovante quando a CLIENTE solicita no site
 */
export function getClientOrderPlainText(
  order: MalaOrder,
  store?: Partial<StoreConfig>
): string {
  const storeName = (store?.name || 'JÔ BOLSAS GLAMOUR').toUpperCase();
  const consultantName = store?.consultantName || 'Josy';
  const trialHours = store?.trialHours || 48;
  const storeLocationParts = [store?.address, store?.city].filter(Boolean);
  const storeLocation = storeLocationParts.length > 0
    ? `${store?.name || 'Loja física'} - ${storeLocationParts.join(', ')}`
    : store?.name
      ? `${store.name} (Loja física)`
      : 'Jô Bolsas Glamour - Rua: Dr José Ranieri N 5-28, Bauru - SP';

  const itemsList = order.items.map((item, idx) => {
    const p = item.product;
    const itemColor = item.selectedColor || p.color;
    const isBagOrWallet =
      p.category.toLowerCase().includes('bolsa') ||
      p.category.toLowerCase().includes('carteira') ||
      Boolean(p.dimensionsCm) ||
      (p.sizes && p.sizes.includes('CM'));

    const sizeDisplay =
      isBagOrWallet && (!item.selectedSize || item.selectedSize === 'CM')
        ? `Medida: ${p.dimensionsCm ? `CM (${p.dimensionsCm})` : 'CM'}`
        : `Tam: ${item.requestSecondarySize && item.secondarySize ? `${item.selectedSize} (reserva: ${item.secondarySize})` : item.selectedSize}`;

    return `${idx + 1}. *${p.name}*\n   Cor: ${itemColor} · ${sizeDisplay} · R$ ${p.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
  }).join('\n\n');

  const totalValue = order.items.reduce((acc, it) => acc + it.product.price, 0);

  const isPickup = order.deliveryType === 'pickup' || !order.address || order.address.toLowerCase().includes('retirada');
  const locationLines = isPickup
    ? [`*Modalidade:* Retirada presencial na loja física (${storeLocation})`]
    : [
        `*Modalidade:* Entrega em domicílio`,
        `*Endereço de Entrega:* ${order.address}${order.neighborhood ? `, ${order.neighborhood}` : ''}${order.city ? ` - ${order.city}` : ''}`,
        ...(order.deliveryInstructions ? [`*Ponto de Referência:* ${order.deliveryInstructions}`] : [])
      ];

  return [
    `*${storeName} - Mala Digital*`,
    ``,
    `Olá, *${order.customerName}*! Aqui é a *${consultantName}* da *${storeName}*.`,
    `Recebi seu pedido de mala para provar em casa e já estou separando suas peças e bolsas com todo carinho!`,
    ``,
    `*Protocolo da Mala:* N° ${order.id}`,
    `*Data Agendada:* ${order.scheduledDate} (${order.scheduledTimeSlot})`,
    ...locationLines,
    `*Quantidade:* ${order.items.length} itens na mala`,
    ``,
    `*ITENS SELECIONADOS:*`,
    itemsList || 'Nenhum item selecionado.',
    ``,
    `*Total Consignado:* R$ ${totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
    `*Lembrete:* Você tem ${trialHours}h para provar no seu espelho com tranquilidade e só acerta o que decidir ficar!`,
    ``,
    `Qualquer dúvida estou à sua disposição por aqui!`,
  ].join('\n');
}

/**
 * Texto enviado pelo CLIENTE para o WhatsApp oficial da LOJA / CONSULTORA ao agendar no site
 */
export function getClientToStoreOrderPlainText(
  order: MalaOrder,
  store?: Partial<StoreConfig>
): string {
  const storeName = (store?.name || 'JÔ BOLSAS GLAMOUR').toUpperCase();
  const consultantName = store?.consultantName || 'Josy';
  const trialHours = store?.trialHours || 48;
  const storeLocationParts = [store?.address, store?.city].filter(Boolean);
  const storeLocation = storeLocationParts.length > 0
    ? `${store?.name || 'Loja física'} - ${storeLocationParts.join(', ')}`
    : store?.name
      ? `${store.name} (Loja física)`
      : 'Jô Bolsas Glamour - Rua: Dr José Ranieri N 5-28, Bauru - SP';

  const itemsList = order.items.map((item, idx) => {
    const p = item.product;
    const itemColor = item.selectedColor || p.color;
    const isBagOrWallet =
      p.category.toLowerCase().includes("bolsa") ||
      p.category.toLowerCase().includes("carteira") ||
      Boolean(p.dimensionsCm) ||
      (p.sizes && p.sizes.includes("CM"));

    const sizeDisplay =
      isBagOrWallet && (!item.selectedSize || item.selectedSize === "CM")
        ? `Medida: ${p.dimensionsCm ? `CM (${p.dimensionsCm})` : "CM"}`
        : `Tam: ${item.requestSecondarySize && item.secondarySize ? `${item.selectedSize} (reserva: ${item.secondarySize})` : item.selectedSize}`;

    return `${idx + 1}. *${p.name}*\n   Cor: ${itemColor} · ${sizeDisplay} · R$ ${p.price.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
  }).join("\n\n");

  const totalValue = order.items.reduce((acc, it) => acc + it.product.price, 0);

  const isPickup = order.deliveryType === "pickup" || !order.address || order.address.toLowerCase().includes("retirada");
  const locationLines = isPickup
    ? [`*Modalidade:* Retirada presencial na loja física (${storeLocation})`]
    : [
        `*Modalidade:* Entrega em domicílio`,
        `*Endereço de Entrega:* ${order.address}${order.neighborhood ? `, ${order.neighborhood}` : ""}${order.city ? ` - ${order.city}` : ""}`,
        ...(order.deliveryInstructions ? [`*Ponto de Referência:* ${order.deliveryInstructions}`] : [])
      ];

  return [
    `*${storeName} - Novo Agendamento de Mala*`,
    ``,
    `Olá, *${consultantName}*! Me chamo *${order.customerName}* (WhatsApp: ${order.customerPhone}) e acabei de agendar minha mala pelo site!`,
    ``,
    `*Protocolo da Mala:* N° ${order.id}`,
    `*Data Agendada:* ${order.scheduledDate} (${order.scheduledTimeSlot})`,
    ...locationLines,
    `*Quantidade:* ${order.items.length} itens na mala`,
    ``,
    `*ITENS SELECIONADOS NO SITE:*`,
    itemsList || "Nenhum item selecionado.",
    ``,
    `*Total Consignado:* R$ ${totalValue.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`,
    `*Modalidade:* Provador em casa por ${trialHours} horas (só acerto as peças que decidir ficar)`,
    ``,
    `Por favor, me confirme o recebimento do agendamento! Muito obrigada!`,
  ].join("\n");
}

/**
 * Link que envia o pedido da CLIENTE diretamente para o WhatsApp oficial da LOJA
 */
export function buildClientToStoreWhatsAppLink(
  order: MalaOrder,
  store?: Partial<StoreConfig>
): string {
  const targetPhone = getStoreWhatsAppPhone(store);
  const text = getClientToStoreOrderPlainText(order, store);
  return `https://wa.me/${targetPhone}?text=${encodeURIComponent(text)}`;
}

/**
 * Link direcionado ao WhatsApp da CLIENTE quando a solicitação é finalizada.
 */
export function buildClientConfirmationWhatsAppLink(
  order: MalaOrder,
  store?: Partial<StoreConfig>
): string {
  const phone = cleanPhoneNumber(order.customerPhone);
  const text = getClientOrderPlainText(order, store);
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

/**
 * Retorna o texto quando a VENDEDORA monta a mala e envia para a cliente
 */
export function getStylistOrderPlainText(
  order: MalaOrder, 
  customLetter?: string,
  store?: Partial<StoreConfig>
): string {
  const storeName = (store?.name || 'JÔ BOLSAS GLAMOUR').toUpperCase();
  const consultantName = store?.consultantName || 'Josy';
  const trialHours = store?.trialHours || 48;
  const storeLocationParts = [store?.address, store?.city].filter(Boolean);
  const storeLocation = storeLocationParts.length > 0
    ? `${store?.name || 'Loja física'} - ${storeLocationParts.join(', ')}`
    : store?.name
      ? `${store.name} (Loja física)`
      : 'Jô Bolsas Glamour - Rua: Dr José Ranieri N 5-28, Bauru - SP';

  const itemsList = order.items.map((item, idx) => {
    const p = item.product;
    const itemColor = item.selectedColor || p.color;
    const isBagOrWallet =
      p.category.toLowerCase().includes('bolsa') ||
      p.category.toLowerCase().includes('carteira') ||
      Boolean(p.dimensionsCm) ||
      (p.sizes && p.sizes.includes('CM'));

    const sizeDisplay =
      isBagOrWallet && (!item.selectedSize || item.selectedSize === 'CM')
        ? `Medida: ${p.dimensionsCm ? `CM (${p.dimensionsCm})` : 'CM'}`
        : `Tam: ${item.requestSecondarySize && item.secondarySize ? `${item.selectedSize} (reserva: ${item.secondarySize})` : item.selectedSize}`;

    return `${idx + 1}. *${p.name}*\n   Cor: ${itemColor} · ${sizeDisplay} · R$ ${p.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
  }).join('\n\n');

  const totalValue = order.items.reduce((acc, it) => acc + it.product.price, 0);

  const isPickup = order.deliveryType === 'pickup' || !order.address || order.address.toLowerCase().includes('retirada');
  const locationLines = isPickup
    ? [`*Modalidade:* Retirada presencial na loja física (${storeLocation})`]
    : [
        `*Modalidade:* Entrega em domicílio`,
        `*Endereço de Entrega:* ${order.address}${order.neighborhood ? `, ${order.neighborhood}` : ''}${order.city ? ` - ${order.city}` : ''}`,
        ...(order.deliveryInstructions ? [`*Ponto de Referência:* ${order.deliveryInstructions}`] : [])
      ];

  return [
    `*${storeName} - Mala Digital*`,
    ``,
    `Olá, *${order.customerName}*! Aqui é a *${consultantName}* da *${storeName}*.`,
    `Preparei sua *Mala N° ${order.id}* com *${order.items.length} itens* exclusivos para seu provador de ${trialHours} horas!`,
    ``,
    `*Protocolo da Mala:* N° ${order.id}`,
    `*Data Agendada:* ${order.scheduledDate} (${order.scheduledTimeSlot})`,
    ...locationLines,
    `*Quantidade:* ${order.items.length} itens na mala`,
    ``,
    `*ITENS DA SUA MALA:*`,
    itemsList || 'Nenhum item selecionado.',
    ``,
    `*Total Consignado:* R$ ${totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
    `*Lembrete:* Você tem ${trialHours} horas para provar com seus sapatos e espelho com total calma. Você só paga o que amar!`,
    ``,
    `Me confirme se está tudo certinho por aqui!`,
  ].join('\n');
}

/**
 * Link acionado pela VENDEDORA no painel para falar diretamente
 * com a CLIENTE no WhatsApp dela, enviando a seleção completa.
 */
export function buildStylistToClientWhatsAppLink(
  order: MalaOrder,
  customLetter?: string,
  store?: Partial<StoreConfig>
): string {
  const phone = cleanPhoneNumber(order.customerPhone);
  const text = getStylistOrderPlainText(order, customLetter, store);
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

/**
 * Link para a cliente falar com o atendimento da loja.
 */
export function buildStoreConciergeWhatsAppLink(
  order?: MalaOrder,
  store?: Partial<StoreConfig>
): string {
  const storePhone = getStoreWhatsAppPhone(store);
  const storeName = store?.name || 'Jô Bolsas Glamour';
  const consultantName = store?.consultantName || 'Josy';

  if (!order) {
    const defaultText = `Olá ${consultantName} da ${storeName}! Gostaria de tirar dúvidas sobre produtos, compras e provador em casa.`;
    return `https://wa.me/${storePhone}?text=${encodeURIComponent(defaultText)}`;
  }
  const text = `Olá ${consultantName} da ${storeName}! Gostaria de falar sobre a minha Mala N° ${order.id} agendada para ${order.scheduledDate}.`;
  return `https://wa.me/${storePhone}?text=${encodeURIComponent(text)}`;
}
