import { Product, MalaOrder, SpecialDatePromotion, StoreConfig } from '../types';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import { parseSecondaryImageField, serializeSecondaryImageField } from '../utils/productGallery';

const DEFAULT_STORE_ID = 'jo-bolsas';

function normalizeStoreId(storeId?: string): string {
  const clean = (storeId || DEFAULT_STORE_ID).trim();
  return clean || DEFAULT_STORE_ID;
}

function isMissingStoreIdColumnError(error: any): boolean {
  const msg = String(error?.message || '').toLowerCase();
  return error?.code === '42703' || (msg.includes('store_id') && (msg.includes('does not exist') || msg.includes('schema cache') || msg.includes('column')));
}

/**
 * Converte um registro do banco de dados (snake_case) para a interface Product
 */
export function mapRowToProduct(row: any): Product {
  const parsedGallery = parseSecondaryImageField(
    row.secondary_image,
    row.color ? `${row.color} (2)` : 'Outra opção',
    row.color_hex || '#181316'
  );
  return {
    id: String(row.id),
    storeId: row.store_id ? String(row.store_id).trim() : DEFAULT_STORE_ID,
    name: String(row.name || ''),
    category: row.category || 'Bolsas',
    price: Number(row.price) || 0,
    originalPrice: row.original_price ? Number(row.original_price) : undefined,
    isPromotion: Boolean(row.is_promotion),
    promotionTag: row.promotion_tag || undefined,
    description: row.description || '',
    fabric: row.fabric || '',
    fitTip: row.fit_tip || '',
    sizes: Array.isArray(row.sizes) ? row.sizes : ['CM'],
    dimensionsCm: row.dimensions_cm || undefined,
    color: row.color || '',
    colorHex: row.color_hex || '#000000',
    image: row.image || '',
    secondaryImage: parsedGallery.legacySecondaryImage,
    colorVariants: parsedGallery.colorVariants.length > 0 ? parsedGallery.colorVariants : undefined,
    styleKeywords: Array.isArray(row.style_keywords) ? row.style_keywords : [],
    recommendedFor: Array.isArray(row.recommended_for) ? row.recommended_for : [],
    inStock: row.in_stock !== false,
    isCustom: Boolean(row.is_custom),
  };
}

/**
 * Converte a interface Product para o registro do banco de dados (snake_case)
 */
export function mapProductToRow(product: Product, fallbackStoreId?: string): Record<string, any> {
  return {
    id: String(product.id).trim(),
    store_id: normalizeStoreId(product.storeId || fallbackStoreId),
    name: product.name,
    category: product.category,
    price: product.price,
    original_price: product.originalPrice ?? null,
    is_promotion: Boolean(product.isPromotion),
    promotion_tag: product.promotionTag ?? null,
    description: product.description || '',
    fabric: product.fabric || '',
    fit_tip: product.fitTip || '',
    sizes: product.sizes || ['CM'],
    dimensions_cm: product.dimensionsCm ?? null,
    color: product.color || '',
    color_hex: product.colorHex || '#000000',
    image: product.image,
    secondary_image: serializeSecondaryImageField(product),
    style_keywords: product.styleKeywords || [],
    recommended_for: product.recommendedFor || [],
    in_stock: product.inStock !== false,
    is_custom: Boolean(product.isCustom),
  };
}

/**
 * Busca as peças cadastradas no Supabase filtradas por loja (store_id)
 */
export async function fetchProductsFromSupabase(storeId?: string): Promise<Product[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const cleanStoreId = normalizeStoreId(storeId);

  try {
    const { data, error } = await client
      .from('products')
      .select('*')
      .eq('store_id', cleanStoreId)
      .order('created_at', { ascending: false });

    if (error) {
      if (isMissingStoreIdColumnError(error)) {
        // Fallback antes da migração SQL: mantém peças antigas somente na loja principal e isolado ([]) nas demais
        if (cleanStoreId === DEFAULT_STORE_ID) {
          const legacy = await client
            .from('products')
            .select('*')
            .order('created_at', { ascending: false });
          if (!legacy.error && Array.isArray(legacy.data)) {
            return legacy.data.map(mapRowToProduct);
          }
        }
        return [];
      }
      console.warn('Erro ao buscar produtos no Supabase:', error.message);
      return null;
    }

    if (!data || !Array.isArray(data)) return [];
    return data.map(mapRowToProduct);
  } catch (err) {
    console.warn('Exceção ao buscar produtos no Supabase:', err);
    return null;
  }
}

/**
 * Salva ou atualiza uma peça no Supabase vinculada à sua loja (Upsert por ID)
 */
export async function upsertProductInSupabase(product: Product, storeId?: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  const cleanStoreId = normalizeStoreId(storeId || product.storeId);

  try {
    const row = mapProductToRow(product, cleanStoreId);
    const { error } = await client
      .from('products')
      .upsert(row, { onConflict: 'id' });

    if (error) {
      if (isMissingStoreIdColumnError(error) && cleanStoreId === DEFAULT_STORE_ID) {
        const { store_id: _ignored, ...rowWithoutStoreId } = row;
        const retry = await client
          .from('products')
          .upsert(rowWithoutStoreId, { onConflict: 'id' });
        if (!retry.error) return true;
      }
      console.error('Erro ao salvar produto no Supabase:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Exceção ao salvar produto no Supabase:', err);
    return false;
  }
}

/**
 * Atualiza em lote a disponibilidade (in_stock) de múltiplas peças de uma loja no Supabase
 */
export async function setProductsStockBatchInSupabase(
  productIds: string[],
  inStock: boolean,
  storeId?: string
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  const cleanIds = Array.from(new Set(productIds.map((id) => String(id).trim()).filter(Boolean)));
  if (cleanIds.length === 0) return true;

  const cleanStoreId = normalizeStoreId(storeId);

  try {
    const { error } = await client
      .from('products')
      .update({ in_stock: inStock })
      .in('id', cleanIds)
      .eq('store_id', cleanStoreId);

    if (error) {
      if (isMissingStoreIdColumnError(error) && cleanStoreId === DEFAULT_STORE_ID) {
        const retry = await client
          .from('products')
          .update({ in_stock: inStock })
          .in('id', cleanIds);
        if (!retry.error) return true;
      }
      console.error('Erro ao atualizar estoque em lote no Supabase:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Exceção ao atualizar estoque em lote no Supabase:', err);
    return false;
  }
}

/**
 * Exclui uma peça no Supabase pelo ID, garantindo isolamento por store_id
 */
export async function deleteProductFromSupabase(productId: string, storeId?: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  const cleanId = String(productId).trim();
  const cleanStoreId = normalizeStoreId(storeId);
  if (!cleanId) return false;

  try {
    const { data, error } = await client
      .from('products')
      .delete()
      .eq('id', cleanId)
      .eq('store_id', cleanStoreId)
      .select('id');

    if (error) {
      if (isMissingStoreIdColumnError(error)) {
        if (cleanStoreId !== DEFAULT_STORE_ID) {
          // Sem coluna store_id no banco, não exclui peças compartilhadas da loja principal
          return true;
        }
        const retry = await client
          .from('products')
          .delete()
          .eq('id', cleanId)
          .select('id');
        return !retry.error;
      }
      console.error('Erro ao excluir produto no Supabase:', error.message, error.code);
      return false;
    }

    if (!data || data.length === 0) {
      // Confirma se o registro desta loja ainda existe (ex: bloqueado por RLS)
      const { data: stillExists } = await client
        .from('products')
        .select('id')
        .eq('id', cleanId)
        .eq('store_id', cleanStoreId)
        .limit(1);

      if (stillExists && stillExists.length > 0) {
        console.error('Exclusão bloqueada no Supabase: o produto ainda existe na tabela.', cleanId);
        return false;
      }
    }

    return true;
  } catch (err) {
    console.error('Exceção ao excluir produto no Supabase:', err);
    return false;
  }
}

/**
 * Envia todas as peças locais da loja atual em lote para o Supabase
 */
export async function bulkUpsertProductsToSupabase(products: Product[], storeId?: string): Promise<{
  success: boolean;
  count: number;
  message: string;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      success: false,
      count: 0,
      message: 'Supabase não conectado. Configure a URL e Anon Key primeiro.',
    };
  }

  const cleanStoreId = normalizeStoreId(storeId);
  if (!products || products.length === 0) {
    return {
      success: true,
      count: 0,
      message: 'Nenhuma peça local para enviar desta loja.',
    };
  }

  try {
    const rows = products.map((p) => mapProductToRow(p, cleanStoreId));
    const { error } = await client
      .from('products')
      .upsert(rows, { onConflict: 'id' });

    if (error) {
      if (isMissingStoreIdColumnError(error)) {
        return {
          success: false,
          count: 0,
          message: 'Falta adicionar a coluna "store_id" no Supabase (execute o Script SQL no SQL Editor antes de sincronizar).',
        };
      }
      return {
        success: false,
        count: 0,
        message: `Erro ao subir peças para o Supabase: ${error.message}`,
      };
    }

    return {
      success: true,
      count: products.length,
      message: `${products.length} peças sincronizadas com sucesso no Supabase!`,
    };
  } catch (err: any) {
    return {
      success: false,
      count: 0,
      message: `Falha na sincronização em lote: ${err.message || 'Erro inesperado'}`,
    };
  }
}

/**
 * Busca a campanha promocional ativa no Supabase
 */
export async function fetchSpecialPromotionFromSupabase(): Promise<SpecialDatePromotion | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const { data, error } = await client
      .from('special_promotions')
      .select('*')
      .limit(1)
      .maybeSingle();

    if (error || !data) return null;

    return {
      id: data.id || 'active_campaign',
      name: data.name,
      badge: data.badge,
      icon: data.icon,
      title: data.title,
      subtitle: data.subtitle,
      couponCode: data.coupon_code || undefined,
      benefitText: data.benefit_text || undefined,
      ctaText: data.cta_text,
      secondaryCtaText: data.secondary_cta_text || undefined,
      whatsappMessage: data.whatsapp_message || undefined,
      themeColor: data.theme_color || 'natal',
      animationEffect: data.animation_effect || 'sparkles',
      isActive: Boolean(data.is_active),
      highlightCategory: data.highlight_category || undefined,
      targetDateText: data.target_date_text || undefined,
      showReopenBadge: data.show_reopen_badge !== false,
    };
  } catch {
    return null;
  }
}

/**
 * Salva a campanha promocional no Supabase
 */
export async function upsertSpecialPromotionInSupabase(
  campaign: SpecialDatePromotion
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const row = {
      id: campaign.id || 'active_campaign',
      name: campaign.name,
      badge: campaign.badge,
      icon: campaign.icon,
      title: campaign.title,
      subtitle: campaign.subtitle,
      coupon_code: campaign.couponCode ?? null,
      benefit_text: campaign.benefitText ?? null,
      cta_text: campaign.ctaText,
      secondary_cta_text: campaign.secondaryCtaText ?? null,
      whatsapp_message: campaign.whatsappMessage ?? null,
      theme_color: campaign.themeColor,
      animation_effect: campaign.animationEffect,
      is_active: campaign.isActive,
      highlight_category: campaign.highlightCategory ?? null,
      target_date_text: campaign.targetDateText ?? null,
      show_reopen_badge: campaign.showReopenBadge !== false,
    };

    const { error } = await client
      .from('special_promotions')
      .upsert(row, { onConflict: 'id' });

    if (error) {
      console.warn('Erro ao salvar promoção no Supabase:', error.message);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Salva um pedido de Mala Delivery no Supabase vinculado à loja
 */
export async function saveMalaOrderInSupabase(order: MalaOrder, storeId?: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  const cleanStoreId = normalizeStoreId(storeId || order.storeId);

  try {
    const row = {
      id: order.id,
      store_id: cleanStoreId,
      customer_name: order.customerName,
      customer_phone: order.customerPhone,
      delivery_type: order.deliveryType || 'delivery',
      address: order.address,
      neighborhood: order.neighborhood,
      city: order.city,
      street: order.street ?? null,
      number: order.number ?? null,
      complement: order.complement ?? null,
      delivery_instructions: order.deliveryInstructions ?? null,
      scheduled_date: order.scheduledDate,
      scheduled_time_slot: order.scheduledTimeSlot,
      items: order.items,
      curation_mode: order.curationMode || 'self',
      stylist_quiz: order.stylistQuiz ?? null,
      stylist_note: order.stylistNote ?? null,
      status: order.status || 'solicitada',
      return_deadline: order.returnDeadline ?? null,
    };

    const { error } = await client
      .from('mala_orders')
      .upsert(row, { onConflict: 'id' });

    if (error) {
      if (isMissingStoreIdColumnError(error) && cleanStoreId === DEFAULT_STORE_ID) {
        const { store_id: _ignored, ...rowWithoutStoreId } = row;
        const retry = await client
          .from('mala_orders')
          .upsert(rowWithoutStoreId, { onConflict: 'id' });
        if (!retry.error) return true;
      }
      console.warn('Erro ao registrar pedido no Supabase:', error.message);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Busca os pedidos de malas cadastradas no Supabase filtrados por loja
 */
export async function fetchMalaOrdersFromSupabase(storeId?: string): Promise<MalaOrder[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const cleanStoreId = normalizeStoreId(storeId);

  const mapRows = (rows: any[]): MalaOrder[] =>
    rows.map((row: any) => ({
      id: String(row.id),
      storeId: row.store_id ? String(row.store_id).trim() : DEFAULT_STORE_ID,
      customerName: String(row.customer_name || ''),
      customerPhone: String(row.customer_phone || ''),
      deliveryType: (row.delivery_type as 'delivery' | 'pickup') || 'delivery',
      address: String(row.address || ''),
      neighborhood: String(row.neighborhood || ''),
      city: String(row.city || ''),
      street: row.street ? String(row.street) : undefined,
      number: row.number ? String(row.number) : undefined,
      complement: row.complement ? String(row.complement) : undefined,
      deliveryInstructions: row.delivery_instructions ? String(row.delivery_instructions) : undefined,
      scheduledDate: String(row.scheduled_date || ''),
      scheduledTimeSlot: (row.scheduled_time_slot as MalaOrder['scheduledTimeSlot']) || 'Manhã (09h às 13h)',
      items: Array.isArray(row.items) ? row.items : [],
      curationMode: (row.curation_mode as 'self' | 'stylist') || 'self',
      stylistQuiz: row.stylist_quiz || undefined,
      stylistNote: row.stylist_note ? String(row.stylist_note) : undefined,
      status: (row.status as MalaOrder['status']) || 'solicitada',
      createdAt: row.created_at ? new Date(row.created_at).toLocaleString('pt-BR') : 'Recentemente',
      returnDeadline: row.return_deadline ? String(row.return_deadline) : undefined,
    }));

  try {
    const { data, error } = await client
      .from('mala_orders')
      .select('*')
      .eq('store_id', cleanStoreId)
      .order('created_at', { ascending: false });

    if (error) {
      if (isMissingStoreIdColumnError(error)) {
        if (cleanStoreId === DEFAULT_STORE_ID) {
          const legacy = await client
            .from('mala_orders')
            .select('*')
            .order('created_at', { ascending: false });
          if (!legacy.error && Array.isArray(legacy.data)) {
            return mapRows(legacy.data);
          }
        }
        return [];
      }
      console.warn('Erro ao buscar pedidos no Supabase:', error.message);
      return null;
    }

    if (!data || !Array.isArray(data)) return [];
    return mapRows(data);
  } catch (err) {
    console.warn('Exceção ao buscar pedidos no Supabase:', err);
    return null;
  }
}

/**
 * Atualiza o status de um pedido no Supabase
 */
export async function updateOrderStatusInSupabase(
  orderId: string, 
  newStatus: MalaOrder['status'],
  storeId?: string
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  const cleanStoreId = normalizeStoreId(storeId);

  try {
    const { error } = await client
      .from('mala_orders')
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq('id', orderId)
      .eq('store_id', cleanStoreId);

    if (error) {
      if (isMissingStoreIdColumnError(error) && cleanStoreId === DEFAULT_STORE_ID) {
        const retry = await client
          .from('mala_orders')
          .update({ status: newStatus, updated_at: new Date().toISOString() })
          .eq('id', orderId);
        if (!retry.error) return true;
      }
      console.warn('Erro ao atualizar status do pedido no Supabase:', error.message);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Atualiza os itens de um pedido no Supabase (ex: marcar peças individuais como devolvidas/vendidas)
 */
export async function updateOrderItemsInSupabase(
  orderId: string,
  items: MalaOrder['items'],
  storeId?: string
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  const cleanStoreId = normalizeStoreId(storeId);

  try {
    const { error } = await client
      .from('mala_orders')
      .update({ items, updated_at: new Date().toISOString() })
      .eq('id', orderId)
      .eq('store_id', cleanStoreId);

    if (error) {
      if (isMissingStoreIdColumnError(error) && cleanStoreId === DEFAULT_STORE_ID) {
        const retry = await client
          .from('mala_orders')
          .update({ items, updated_at: new Date().toISOString() })
          .eq('id', orderId);
        if (!retry.error) return true;
      }
      console.warn('Erro ao atualizar itens do pedido no Supabase:', error.message);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Exclui um pedido de mala no Supabase pelo ID e loja
 */
export async function deleteMalaOrderFromSupabase(orderId: string, storeId?: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  const cleanStoreId = normalizeStoreId(storeId);

  try {
    const { error } = await client
      .from('mala_orders')
      .delete()
      .eq('id', orderId)
      .eq('store_id', cleanStoreId);

    if (error) {
      if (isMissingStoreIdColumnError(error) && cleanStoreId === DEFAULT_STORE_ID) {
        const retry = await client
          .from('mala_orders')
          .delete()
          .eq('id', orderId);
        if (!retry.error) return true;
      }
      console.warn('Erro ao excluir pedido no Supabase:', error.message);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Inscreve-se nas atualizações em tempo real (Supabase Realtime) da tabela 'products'
 */
export function subscribeToProductsRealtime(onProductsChange: () => void, storeId?: string): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};

  const cleanStoreId = normalizeStoreId(storeId);

  try {
    const channel = client
      .channel(`public:products:changes:${cleanStoreId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'products' },
        () => {
          onProductsChange();
        }
      )
      .subscribe();

    return () => {
      try {
        client.removeChannel(channel);
      } catch {
        // ignore
      }
    };
  } catch {
    return () => {};
  }
}

/**
 * Inscreve-se nas atualizações em tempo real (Supabase Realtime) da tabela 'mala_orders'
 */
export function subscribeToOrdersRealtime(onOrdersChange: () => void, storeId?: string): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};

  const cleanStoreId = normalizeStoreId(storeId);

  try {
    const channel = client
      .channel(`public:mala_orders:changes:${cleanStoreId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'mala_orders' },
        () => {
          onOrdersChange();
        }
      )
      .subscribe();

    return () => {
      try {
        client.removeChannel(channel);
      } catch {
        // ignore
      }
    };
  } catch {
    return () => {};
  }
}

/**
 * Inscreve-se nas atualizações em tempo real da tabela 'special_promotions'
 */
export function subscribeToPromotionsRealtime(onPromoChange: () => void): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};

  try {
    const channel = client
      .channel('public:special_promotions:changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'special_promotions' },
        () => {
          onPromoChange();
        }
      )
      .subscribe();

    return () => {
      try {
        client.removeChannel(channel);
      } catch {
        // ignore
      }
    };
  } catch {
    return () => {};
  }
}

/**
 * Converte registro da tabela 'stores' (snake_case) para StoreConfig
 */
export function mapRowToStore(row: any): StoreConfig {
  const mapped: StoreConfig = {
    id: String(row.id),
    slug: String(row.slug || row.id),
    name: String(row.name || 'Loja'),
    tagline: row.tagline ? String(row.tagline) : undefined,
    consultantName: String(row.consultant_name || 'Consultora'),
    whatsappNumber: String(row.whatsapp_number || ''),
    whatsappDisplay: String(row.whatsapp_display || ''),
    instagram: row.instagram ? String(row.instagram) : undefined,
    tiktok: row.tiktok ? String(row.tiktok) : undefined,
    pin: String(row.pin || 'loja2026'),
    mustChangePin: row.must_change_pin === undefined ? false : Boolean(row.must_change_pin),
    primaryColor: row.primary_color ? String(row.primary_color) : undefined,
    accentColor: row.accent_color ? String(row.accent_color) : undefined,
    address: row.address ? String(row.address) : undefined,
    city: row.city ? String(row.city) : undefined,
    operatingHours: row.operating_hours ? String(row.operating_hours) : undefined,
    trialHours: row.trial_hours ? Number(row.trial_hours) : 48,
    maxMalaItems: row.max_mala_items ? Number(row.max_mala_items) : 15,
    customDomain: row.custom_domain ? String(row.custom_domain) : undefined,
    subdomain: row.subdomain ? String(row.subdomain) : undefined,
    logoUrl: row.logo_url ? String(row.logo_url) : undefined,
    isDefault: Boolean(row.is_default),
  };

  if ('collection_image_url' in row) {
    mapped.collectionImageUrl = row.collection_image_url ? String(row.collection_image_url) : undefined;
  }
  if ('hero_image_url' in row) {
    mapped.heroImageUrl = row.hero_image_url ? String(row.hero_image_url) : undefined;
  }
  if ('mala_section_image_url' in row) {
    mapped.malaSectionImageUrl = row.mala_section_image_url ? String(row.mala_section_image_url) : undefined;
  }

  return mapped;
}

/**
 * Converte StoreConfig para o formato da tabela 'stores' no Supabase
 */
export function mapStoreToRow(store: StoreConfig) {
  return {
    id: store.id,
    slug: store.slug,
    name: store.name,
    tagline: store.tagline ?? null,
    consultant_name: store.consultantName,
    whatsapp_number: store.whatsappNumber,
    whatsapp_display: store.whatsappDisplay,
    instagram: store.instagram ?? null,
    tiktok: store.tiktok ?? null,
    pin: store.pin || 'loja2026',
    must_change_pin: store.mustChangePin === true,
    primary_color: store.primaryColor ?? null,
    accent_color: store.accentColor ?? null,
    address: store.address ?? null,
    city: store.city ?? null,
    operating_hours: store.operatingHours ?? null,
    trial_hours: store.trialHours ?? 48,
    max_mala_items: store.maxMalaItems ?? 15,
    custom_domain: store.customDomain ?? null,
    subdomain: store.subdomain ?? null,
    logo_url: store.logoUrl ?? null,
    collection_image_url: store.collectionImageUrl ?? null,
    hero_image_url: store.heroImageUrl ?? null,
    mala_section_image_url: store.malaSectionImageUrl ?? null,
    is_default: Boolean(store.isDefault),
    updated_at: new Date().toISOString(),
  };
}

function isMissingOptionalStoreImageColumn(errorMessage?: string): boolean {
  const msg = String(errorMessage || '').toLowerCase();
  return (
    msg.includes('logo_url') ||
    msg.includes('collection_image_url') ||
    msg.includes('hero_image_url') ||
    msg.includes('mala_section_image_url')
  );
}

/**
 * Busca todas as lojas cadastradas na tabela 'stores' do Supabase
 */
export async function fetchStoresFromSupabase(): Promise<StoreConfig[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const { data, error } = await client
      .from('stores')
      .select('*')
      .order('is_default', { ascending: false });

    if (error) {
      console.warn('Tabela stores ainda não disponível ou erro ao buscar lojas:', error.message);
      return null;
    }

    if (!data || !Array.isArray(data)) return [];
    return data.map(mapRowToStore);
  } catch {
    return null;
  }
}

/**
 * Insere ou atualiza uma loja (incluindo senha, logo, fotos das seções e status de primeiro acesso) no Supabase
 */
export async function upsertStoreInSupabase(store: StoreConfig): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const row = mapStoreToRow(store);
    const { error } = await client
      .from('stores')
      .upsert(row, { onConflict: 'id' });

    if (error) {
      if (isMissingOptionalStoreImageColumn(error.message)) {
        const {
          logo_url: _logo,
          collection_image_url: _col,
          hero_image_url: _hero,
          mala_section_image_url: _mala,
          ...baseRow
        } = row;
        const retryRow = error.message?.includes('logo_url')
          ? baseRow
          : { ...baseRow, logo_url: row.logo_url };
        const retry = await client
          .from('stores')
          .upsert(retryRow, { onConflict: 'id' });
        if (!retry.error) return true;
      }
      console.warn('Erro ao salvar loja no Supabase:', error.message);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Sincroniza todas as lojas locais para a tabela 'stores' no Supabase
 */
export async function bulkUpsertStoresToSupabase(stores: StoreConfig[]): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || !stores || stores.length === 0) return false;

  try {
    const rows = stores.map(mapStoreToRow);
    const { error } = await client
      .from('stores')
      .upsert(rows, { onConflict: 'id' });

    if (error) {
      if (isMissingOptionalStoreImageColumn(error.message)) {
        const stripLogo = Boolean(error.message?.includes('logo_url'));
        const retryRows = rows.map((r) => {
          const {
            logo_url,
            collection_image_url: _col,
            hero_image_url: _hero,
            mala_section_image_url: _mala,
            ...rest
          } = r;
          return stripLogo ? rest : { ...rest, logo_url };
        });
        const retry = await client
          .from('stores')
          .upsert(retryRows, { onConflict: 'id' });
        if (!retry.error) return true;
      }
      console.warn('Erro ao sincronizar lojas no Supabase:', error.message);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Exclui uma loja da tabela 'stores' no Supabase
 */
export async function deleteStoreFromSupabase(storeId: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const { error } = await client
      .from('stores')
      .delete()
      .eq('id', storeId);

    if (error) {
      console.warn('Erro ao excluir loja no Supabase:', error.message);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Inscreve-se nas atualizações em tempo real da tabela 'stores'
 */
export function subscribeToStoresRealtime(onStoresChange: () => void): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};

  try {
    const channel = client
      .channel('public:stores:changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'stores' },
        () => {
          onStoresChange();
        }
      )
      .subscribe();

    return () => {
      try {
        client.removeChannel(channel);
      } catch {
        // ignore
      }
    };
  } catch {
    return () => {};
  }
}

