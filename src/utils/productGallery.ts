import { Product, ProductColorVariant } from '../types';

export const GALLERY_PREFIX = 'JB_GALLERY_V1:';

export interface ProductGalleryItem {
  id: string;
  color: string;
  colorHex: string;
  image: string;
  isPrimary: boolean;
}

/**
 * Decodifica o campo secondary_image do Supabase para recuperar todas as fotos/cores extras,
 * mantendo 100% de compatibilidade com produtos antigos (que tinham apenas 1 URL simples).
 */
export function parseSecondaryImageField(
  rawValue: unknown,
  fallbackColor = '',
  fallbackColorHex = '#181316'
): { colorVariants: ProductColorVariant[]; legacySecondaryImage?: string } {
  if (!rawValue || typeof rawValue !== 'string') {
    return { colorVariants: [] };
  }

  const trimmed = rawValue.trim();
  if (!trimmed) {
    return { colorVariants: [] };
  }

  if (trimmed.startsWith(GALLERY_PREFIX)) {
    try {
      const jsonStr = trimmed.slice(GALLERY_PREFIX.length);
      const parsed = JSON.parse(jsonStr);
      if (Array.isArray(parsed)) {
        const clean = parsed
          .filter((item) => item && typeof item.image === 'string' && item.image.trim().length > 0)
          .map((item, idx) => ({
            id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `variant-${idx + 1}`,
            color: typeof item.color === 'string' && item.color.trim() ? item.color.trim() : `Opção ${idx + 2}`,
            colorHex:
              typeof item.colorHex === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(item.colorHex.trim())
                ? item.colorHex.trim()
                : '#181316',
            image: item.image.trim(),
          }));
        return {
          colorVariants: clean,
          legacySecondaryImage: clean[0]?.image,
        };
      }
    } catch {
      return { colorVariants: [] };
    }
    return { colorVariants: [] };
  }

  // Retrocompatibilidade: secondary_image simples (URL ou data URL)
  return {
    colorVariants: [
      {
        id: 'variant-legacy-1',
        color: fallbackColor.trim() || 'Outra opção',
        colorHex:
          fallbackColorHex && /^#[0-9a-fA-F]{3,8}$/.test(fallbackColorHex.trim())
            ? fallbackColorHex.trim()
            : '#181316',
        image: trimmed,
      },
    ],
    legacySecondaryImage: trimmed,
  };
}

/**
 * Serializa a lista de fotos/cores extras no campo secondary_image (sem exigir alteração no banco).
 */
export function serializeSecondaryImageField(product: Product): string | null {
  const variants = getExtraColorVariants(product);
  if (variants.length === 0) {
    return null;
  }
  return `${GALLERY_PREFIX}${JSON.stringify(variants)}`;
}

/**
 * Retorna apenas as variações extras (excluindo a foto principal).
 */
export function getExtraColorVariants(product: Product): ProductColorVariant[] {
  if (Array.isArray(product.colorVariants) && product.colorVariants.length > 0) {
    return product.colorVariants
      .filter((v) => v && typeof v.image === 'string' && v.image.trim().length > 0)
      .map((v, idx) => ({
        id: v.id || `variant-${idx + 1}`,
        color: (v.color || '').trim() || `Opção ${idx + 2}`,
        colorHex:
          v.colorHex && /^#[0-9a-fA-F]{3,8}$/.test(v.colorHex.trim())
            ? v.colorHex.trim()
            : '#181316',
        image: v.image.trim(),
      }));
  }

  if (product.secondaryImage && product.secondaryImage.trim()) {
    const parsed = parseSecondaryImageField(
      product.secondaryImage,
      product.color ? `${product.color} (2)` : 'Outra opção',
      product.colorHex || '#181316'
    );
    return parsed.colorVariants;
  }

  return [];
}

/**
 * Retorna a galeria completa ordenada do produto: [foto principal, ...outras cores/fotos].
 */
export function getProductGallery(product: Product): ProductGalleryItem[] {
  const items: ProductGalleryItem[] = [];

  if (product.image && product.image.trim()) {
    items.push({
      id: 'primary',
      color: (product.color || '').trim() || 'Padrão',
      colorHex:
        product.colorHex && /^#[0-9a-fA-F]{3,8}$/.test(product.colorHex.trim())
          ? product.colorHex.trim()
          : '#181316',
      image: product.image.trim(),
      isPrimary: true,
    });
  }

  const extras = getExtraColorVariants(product);
  extras.forEach((v, idx) => {
    items.push({
      id: v.id || `variant-${idx + 1}`,
      color: (v.color || '').trim() || `Opção ${idx + 2}`,
      colorHex: v.colorHex || '#181316',
      image: v.image,
      isPrimary: false,
    });
  });

  return items;
}

/**
 * Encontra a imagem correspondente a uma cor selecionada no produto (fallback para a foto principal).
 */
export function getProductImageForColor(product: Product, selectedColor?: string): string {
  if (!selectedColor) return product.image;
  const target = selectedColor.trim().toLowerCase();
  if (!target) return product.image;
  const gallery = getProductGallery(product);
  const match = gallery.find((item) => item.color.trim().toLowerCase() === target);
  return match?.image || product.image;
}

/**
 * Identifica textos genéricos salvos no campo de cor que não representam uma cor real
 * (ex: "Consultar cores disponíveis").
 */
export function isPlaceholderColorLabel(color?: string): boolean {
  if (!color) return true;
  const normalized = color
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (!normalized) return true;
  return (
    normalized.includes('consultar cor') ||
    normalized.includes('consulte cor') ||
    normalized.includes('cor a consultar') ||
    normalized.includes('cores disponiveis')
  );
}

/**
 * Retorna o nome da cor para exibição pública ou string vazia quando for texto genérico.
 */
export function getDisplayColorLabel(color?: string): string {
  if (!color || isPlaceholderColorLabel(color)) return '';
  return color.trim();
}
