import { Product } from '../types';
import { SAMPLE_PRODUCTS } from '../data/products';
import { isSupabaseConfigured } from '../services/supabaseClient';

export const PRODUCTS_STORAGE_KEY = 'jb_products_catalog';
export const PRODUCTS_STORAGE_VERSION_KEY = 'jb_products_version';
export const DELETED_PRODUCTS_STORAGE_KEY = 'jb_deleted_product_ids';
export const CURRENT_PRODUCTS_VERSION = 'v3_pmg_cm_promos';
const DEFAULT_STORE_ID = 'jo-bolsas';

// Cache em memória por loja para garantir que o catálogo nunca desapareça
// mesmo se o localStorage atingir o limite (~5 MB) devido a imagens em Base64.
const memoryCatalogCache = new Map<string, Product[]>();

function normalizeStoreId(storeId?: string): string {
  const clean = (storeId || DEFAULT_STORE_ID).trim();
  return clean || DEFAULT_STORE_ID;
}

function getStoreStorageKeys(storeId?: string) {
  const cleanId = normalizeStoreId(storeId);
  if (cleanId === DEFAULT_STORE_ID) {
    return {
      storeId: cleanId,
      catalogKey: PRODUCTS_STORAGE_KEY,
      versionKey: PRODUCTS_STORAGE_VERSION_KEY,
      deletedKey: DELETED_PRODUCTS_STORAGE_KEY,
    };
  }
  return {
    storeId: cleanId,
    catalogKey: `${PRODUCTS_STORAGE_KEY}__${cleanId}`,
    versionKey: `${PRODUCTS_STORAGE_VERSION_KEY}__${cleanId}`,
    deletedKey: `${DELETED_PRODUCTS_STORAGE_KEY}__${cleanId}`,
  };
}

export function getProductsCatalogStorageKey(storeId?: string): string {
  return getStoreStorageKeys(storeId).catalogKey;
}

function persistCatalogToLocalStorage(keys: ReturnType<typeof getStoreStorageKeys>, clean: Product[]): void {
  const serialized = JSON.stringify(clean);
  try {
    localStorage.setItem(keys.catalogKey, serialized);
    localStorage.setItem(keys.versionKey, CURRENT_PRODUCTS_VERSION);
  } catch (err) {
    // Se estourar a cota do localStorage (~5MB), remove caches de catálogo de OUTRAS lojas
    // (já salvas no Supabase) e tenta novamente para a loja ativa.
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (
          k &&
          k.startsWith(PRODUCTS_STORAGE_KEY) &&
          k !== keys.catalogKey &&
          k !== keys.versionKey
        ) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
      localStorage.setItem(keys.catalogKey, serialized);
      localStorage.setItem(keys.versionKey, CURRENT_PRODUCTS_VERSION);
    } catch {
      // Se mesmo assim exceder 5MB (catálogo único muito grande), remove entrada obsoleta
      // para nunca deixar um "[]" antigo no localStorage; o cache em memória mantém tudo vivo.
      try {
        localStorage.removeItem(keys.catalogKey);
      } catch {
        // ignore
      }
      console.warn('Catálogo mantido em memória (limite do localStorage atingido):', err);
    }
  }
}

/**
 * Obtém a lista de IDs de produtos explicitamente excluídos pelo usuário para a loja atual.
 * Impede que produtos excluídos voltem ao atualizar a página.
 */
export function getDeletedProductIds(storeId?: string): Set<string> {
  try {
    const { deletedKey } = getStoreStorageKeys(storeId);
    const raw = localStorage.getItem(deletedKey);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.map((id) => String(id).trim()));
    }
  } catch (err) {
    console.error('Erro ao ler IDs excluídos:', err);
  }
  return new Set();
}

/**
 * Limpa todos os IDs excluídos locais da loja atual, permitindo ressincronização total com a nuvem.
 */
export function clearAllDeletedProductIds(storeId?: string): void {
  try {
    const { deletedKey } = getStoreStorageKeys(storeId);
    localStorage.removeItem(deletedKey);
  } catch {
    // ignore
  }
}

/**
 * Registra um ID como permanentemente excluído no localStorage da loja atual.
 */
export function addDeletedProductId(productId: string, storeId?: string): void {
  try {
    const { deletedKey } = getStoreStorageKeys(storeId);
    const set = getDeletedProductIds(storeId);
    set.add(String(productId).trim());
    localStorage.setItem(deletedKey, JSON.stringify(Array.from(set)));
  } catch (err) {
    console.error('Erro ao salvar ID excluído:', err);
  }
}

/**
 * Desduplica uma lista de produtos por ID garantindo unicidade absoluta e vinculação à loja.
 */
function deduplicateProducts(list: Product[], deletedIds: Set<string>, storeId: string): Product[] {
  const seen = new Set<string>();
  const result: Product[] = [];
  for (const item of list) {
    if (!item || !item.id) continue;
    const cleanId = String(item.id).trim();
    if (deletedIds.has(cleanId)) continue;
    if (seen.has(cleanId)) continue;
    seen.add(cleanId);
    result.push({
      ...item,
      storeId: item.storeId || storeId,
    });
  }
  return result;
}

/**
 * Salva produtos vindos da nuvem Supabase para a loja atual.
 */
export function saveCloudProducts(products: Product[], storeId?: string): void {
  const keys = getStoreStorageKeys(storeId);
  const deleted = getDeletedProductIds(keys.storeId);
  const clean = deduplicateProducts(products, deleted, keys.storeId);

  memoryCatalogCache.set(keys.storeId, clean);
  persistCatalogToLocalStorage(keys, clean);
  window.dispatchEvent(new CustomEvent('jb_products_updated', { detail: { storeId: keys.storeId, products: clean } }));
}

/**
 * Carrega a lista atualizada de produtos da loja (prioriza cache em memória atualizado e depois localStorage).
 * Apenas a loja padrão recebe SAMPLE_PRODUCTS iniciais; novas lojas iniciam com catálogo limpo ([]).
 */
export function getStoredProducts(storeId?: string): Product[] {
  try {
    const keys = getStoreStorageKeys(storeId);
    const deletedIds = getDeletedProductIds(keys.storeId);

    const cached = memoryCatalogCache.get(keys.storeId);
    if (cached) {
      const cleanCached = deduplicateProducts(cached, deletedIds, keys.storeId);
      memoryCatalogCache.set(keys.storeId, cleanCached);
      return cleanCached;
    }

    const version = localStorage.getItem(keys.versionKey);
    const raw = localStorage.getItem(keys.catalogKey);

    if (!raw || version !== CURRENT_PRODUCTS_VERSION) {
      let customProducts: Product[] = [];
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            customProducts = parsed.filter((p: Product) => p && p.isCustom);
          }
        } catch {
          // ignore
        }
      }
      const baseProducts = keys.storeId === DEFAULT_STORE_ID ? SAMPLE_PRODUCTS : [];
      const initialCombined = [...baseProducts, ...customProducts];
      const initialList = deduplicateProducts(initialCombined, deletedIds, keys.storeId);

      // Para lojas secundárias com Supabase ativo, não grava "[]" vazio como cache permanente antes da nuvem carregar
      if (keys.storeId === DEFAULT_STORE_ID || !isSupabaseConfigured()) {
        memoryCatalogCache.set(keys.storeId, initialList);
        persistCatalogToLocalStorage(keys, initialList);
      }
      return initialList;
    }

    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const cleanParsed = deduplicateProducts(parsed, deletedIds, keys.storeId);
      memoryCatalogCache.set(keys.storeId, cleanParsed);
      return cleanParsed;
    }

    const fallback = keys.storeId === DEFAULT_STORE_ID ? SAMPLE_PRODUCTS : [];
    const cleanFallback = deduplicateProducts(fallback, deletedIds, keys.storeId);
    memoryCatalogCache.set(keys.storeId, cleanFallback);
    return cleanFallback;
  } catch (err) {
    console.error('Erro ao ler produtos do localStorage:', err);
    return memoryCatalogCache.get(normalizeStoreId(storeId)) || [];
  }
}

/**
 * Salva a lista de produtos da loja em memória + localStorage e emite evento customizado.
 */
export function saveStoredProducts(products: Product[], storeId?: string): void {
  const keys = getStoreStorageKeys(storeId);
  const deletedIds = getDeletedProductIds(keys.storeId);
  const clean = deduplicateProducts(products, deletedIds, keys.storeId);

  memoryCatalogCache.set(keys.storeId, clean);
  persistCatalogToLocalStorage(keys, clean);
  window.dispatchEvent(new CustomEvent('jb_products_updated', { detail: { storeId: keys.storeId, products: clean } }));
}

/**
 * Atualiza um produto específico da loja atual.
 */
export function updateStoredProduct(updatedProduct: Product, storeId?: string): Product[] {
  const cleanStoreId = normalizeStoreId(storeId || updatedProduct.storeId);
  const scopedProduct: Product = { ...updatedProduct, storeId: cleanStoreId };
  const current = getStoredProducts(cleanStoreId);
  const exists = current.some((p) => p.id === scopedProduct.id);
  const nextList = exists
    ? current.map((p) => (p.id === scopedProduct.id ? scopedProduct : p))
    : [scopedProduct, ...current];
  saveStoredProducts(nextList, cleanStoreId);
  return nextList;
}

/**
 * Adiciona um novo produto ao catálogo da loja atual.
 */
export function addStoredProduct(newProduct: Product, storeId?: string): Product[] {
  const keys = getStoreStorageKeys(storeId || newProduct.storeId);
  const scopedProduct: Product = { ...newProduct, storeId: keys.storeId };

  // Se o ID estava na lista de excluídos da loja, remove-o de lá
  try {
    const deleted = getDeletedProductIds(keys.storeId);
    if (deleted.has(scopedProduct.id)) {
      deleted.delete(scopedProduct.id);
      localStorage.setItem(keys.deletedKey, JSON.stringify(Array.from(deleted)));
    }
  } catch {
    // ignore
  }

  const current = getStoredProducts(keys.storeId);
  const filtered = current.filter((p) => p.id !== scopedProduct.id);
  const nextList = [scopedProduct, ...filtered];
  saveStoredProducts(nextList, keys.storeId);
  return nextList;
}

/**
 * Remove com precisão cirúrgica APENAS o produto selecionado do catálogo da loja atual.
 */
export function deleteStoredProduct(productId: string, storeId?: string): Product[] {
  if (!productId) return getStoredProducts(storeId);
  const cleanId = String(productId).trim();
  const cleanStoreId = normalizeStoreId(storeId);

  // 1. Marca permanentemente o ID nos excluídos desta loja
  addDeletedProductId(cleanId, cleanStoreId);

  // 2. Filtra estritamente APENAS o produto correspondente
  const current = getStoredProducts(cleanStoreId);
  const nextList = current.filter((p) => String(p.id).trim() !== cleanId);

  // 3. Salva a nova lista sem a peça excluída
  saveStoredProducts(nextList, cleanStoreId);
  return nextList;
}

/**
 * Restaura o catálogo para os produtos originais de fábrica (apenas loja padrão) ou limpa em lojas secundárias.
 */
export function resetStoredProducts(storeId?: string): Product[] {
  const keys = getStoreStorageKeys(storeId);
  try {
    localStorage.removeItem(keys.deletedKey);
  } catch {
    // ignore
  }
  const initial = keys.storeId === DEFAULT_STORE_ID
    ? SAMPLE_PRODUCTS.map((p) => ({ ...p, storeId: DEFAULT_STORE_ID }))
    : [];
  saveStoredProducts(initial, keys.storeId);
  return initial;
}

/**
 * Comprime e converte arquivo de imagem (do computador ou câmera/galeria do celular)
 * para DataURL JPEG de alta resolução otimizado (evita estourar limite do localStorage).
 */
export function compressImageFile(file: File, maxWidth = 1200, maxHeight = 1200, quality = 0.85): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = (readerEvent) => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth || height > maxHeight) {
          if (width > height) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(readerEvent.target?.result as string);
          return;
        }

        // Fundo suave branco para transparências PNG
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.src = readerEvent.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Otimiza arquivo de logomarca da loja (JPG, PNG, WEBP, SVG, GIF) preservando transparência quando aplicável.
 */
export function compressLogoFile(file: File, maxWidth = 600, maxHeight = 240): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = (readerEvent) => {
      const rawResult = readerEvent.target?.result as string;
      if (!rawResult) {
        reject(new Error('Falha ao ler arquivo de imagem.'));
        return;
      }

      // Mantém SVG vetorial diretamente se estiver em tamanho razoável
      if (file.type === 'image/svg+xml' && rawResult.length < 300_000) {
        resolve(rawResult);
        return;
      }

      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawResult);
          return;
        }

        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const isJpeg = file.type === 'image/jpeg' || file.type === 'image/jpg';
        const outputUrl = isJpeg
          ? canvas.toDataURL('image/jpeg', 0.9)
          : canvas.toDataURL('image/png');
        resolve(outputUrl);
      };
      img.src = rawResult;
    };
    reader.readAsDataURL(file);
  });
}
