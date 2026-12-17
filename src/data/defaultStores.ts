import { StoreConfig } from '../types';

export const DEFAULT_STORE_ID = 'jo-bolsas';
export const DEFAULT_STORE_SLUG = 'jo-bolsas';
export const DEFAULT_STORE_PIN = 'loja2026';

export const DEFAULT_STORE: StoreConfig = {
  id: DEFAULT_STORE_ID,
  slug: DEFAULT_STORE_SLUG,
  name: 'Jô Bolsas Glamour',
  tagline: 'O Provador Mais Glamouroso é o Seu Próprio Closet',
  consultantName: 'Josy',
  whatsappNumber: '5514997224065',
  whatsappDisplay: '(14) 99722-4065',
  instagram: '@jo_bolsas__glamour',
  tiktok: '@jobolsasglamurdemulher',
  pin: DEFAULT_STORE_PIN,
  mustChangePin: true,
  primaryColor: '#B84E67',
  accentColor: '#FAF6F7',
  address: 'Rua: Dr José Ranieri N 5-28',
  city: 'Bauru - SP',
  operatingHours: 'Segunda a Sábado, das 09h às 19h',
  trialHours: 48,
  maxMalaItems: 15,
  isDefault: true,
};

// Loja demonstrativa adicional para testar instantaneamente a funcionalidade multi-lojas via URL (?loja=boutique-chic)
export const DEMO_SECONDARY_STORE: StoreConfig = {
  id: 'boutique-chic',
  slug: 'boutique-chic',
  name: 'Boutique Chic & Elegance',
  tagline: 'Moda feminina e acessórios exclusivos entregues na sua casa',
  consultantName: 'Clara Mendes',
  whatsappNumber: '5511988887777',
  whatsappDisplay: '(11) 98888-7777',
  instagram: '@boutiquechic_oficial',
  pin: DEFAULT_STORE_PIN,
  mustChangePin: true,
  primaryColor: '#8C3D5A',
  accentColor: '#FAF6F7',
  address: 'Av. Paulista, 1500',
  city: 'São Paulo - SP',
  operatingHours: 'Segunda a Sexta, das 10h às 20h',
  trialHours: 48,
  maxMalaItems: 15,
  isDefault: false,
};

export const DEFAULT_STORES: StoreConfig[] = [
  DEFAULT_STORE,
  DEMO_SECONDARY_STORE,
];

const STORAGE_KEY_STORES = 'app_multi_stores_config';
const STORAGE_KEY_CURRENT_SLUG = 'jb_current_store_slug';

let memoryStoresCache: StoreConfig[] | null = null;
let memoryCurrentSlugCache: string | null = null;

export function getStoredStores(): StoreConfig[] {
  if (typeof window === 'undefined') return DEFAULT_STORES;
  if (memoryStoresCache && memoryStoresCache.length > 0) {
    return memoryStoresCache;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STORES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const sanitized = parsed
          .filter(Boolean)
          .map((s) => {
            const merged = {
              ...DEFAULT_STORE,
              ...s,
            };
            if (typeof s.mustChangePin !== 'boolean') {
              merged.mustChangePin = merged.pin === DEFAULT_STORE_PIN;
            }
            return merged;
          });

        // Garantir que a loja default 'jo-bolsas' sempre exista
        const hasDefault = sanitized.some(
          (s) => s.id === DEFAULT_STORE_ID || s.slug === DEFAULT_STORE_SLUG
        );
        const result = hasDefault ? sanitized : [DEFAULT_STORE, ...sanitized];
        memoryStoresCache = result;
        return result;
      }
    }
  } catch (err) {
    console.error('Erro ao ler lojas salvas:', err);
  }
  return DEFAULT_STORES;
}

export function saveStoredStores(stores: StoreConfig[]): void {
  memoryStoresCache = stores;
  if (typeof window === 'undefined') return;
  const serialized = JSON.stringify(stores);
  try {
    localStorage.setItem(STORAGE_KEY_STORES, serialized);
  } catch (err) {
    // Se imagens grandes em produtos tiverem lotado o localStorage (~5MB),
    // libera caches de catálogo local (já salvos no Supabase) e salva as lojas.
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('jb_products_catalog')) {
          toRemove.push(k);
        }
      }
      toRemove.forEach((k) => localStorage.removeItem(k));
      localStorage.setItem(STORAGE_KEY_STORES, serialized);
    } catch {
      console.warn('Lojas mantidas em memória (limite do localStorage atingido):', err);
    }
  }
}

export function getStoredCurrentStoreSlug(): string {
  if (typeof window === 'undefined') return DEFAULT_STORE_SLUG;
  if (memoryCurrentSlugCache) return memoryCurrentSlugCache;
  try {
    const slug = localStorage.getItem(STORAGE_KEY_CURRENT_SLUG) || DEFAULT_STORE_SLUG;
    memoryCurrentSlugCache = slug;
    return slug;
  } catch {
    return DEFAULT_STORE_SLUG;
  }
}

export function saveStoredCurrentStoreSlug(slug: string): void {
  memoryCurrentSlugCache = slug;
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_CURRENT_SLUG, slug);
  } catch (err) {
    console.error('Erro ao salvar loja atual:', err);
  }
}
