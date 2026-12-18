import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { StoreConfig } from '../types';
import { 
  DEFAULT_STORE, 
  DEFAULT_STORE_SLUG, 
  DEFAULT_STORE_ID,
  DEFAULT_STORE_PIN,
  getStoredStores, 
  saveStoredStores, 
  saveStoredCurrentStoreSlug 
} from '../data/defaultStores';
import { isSupabaseConfigured } from '../services/supabaseClient';
import {
  fetchStoresFromSupabase,
  upsertStoreInSupabase,
  bulkUpsertStoresToSupabase,
  deleteStoreFromSupabase,
  subscribeToStoresRealtime,
} from '../services/supabaseService';

interface StoreContextType {
  currentStore: StoreConfig;
  allStores: StoreConfig[];
  isDefaultStore: boolean;
  hasLoadedCloudStores: boolean;
  switchStore: (slugOrId: string) => void;
  saveStoreConfig: (updatedStore: StoreConfig) => void;
  createStore: (newStoreData: Omit<StoreConfig, 'id' | 'isDefault'>) => StoreConfig;
  resetStorePin: (storeId: string) => void;
  deleteStore: (storeId: string) => void;
  getStoreShareUrl: (slug?: string) => string;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

/**
 * Detecta loja explicitamente por parâmetros de URL (?loja=, ?dominio=) ou hostname/domínio próprio.
 * Retorna null se nenhum critério explícito corresponder.
 */
function resolveExplicitStoreSlugFromLocation(availableStores: StoreConfig[]): string | null {
  if (typeof window === 'undefined') return null;

  try {
    // 1. Verificação por parâmetro de URL (?loja=... ou ?store=... ou ?dominio=...)
    if (window.location && window.location.search) {
      const urlParams = new URLSearchParams(window.location.search);
      const queryLoja = urlParams.get('loja') || urlParams.get('store');
      if (queryLoja && queryLoja.trim()) {
        const cleanQuery = queryLoja.toLowerCase().trim();
        return cleanQuery === 'loja1' ? DEFAULT_STORE_SLUG : cleanQuery;
      }

      const queryDomain = urlParams.get('dominio') || urlParams.get('domain');
      if (queryDomain && queryDomain.trim()) {
        const cleanTargetDomain = queryDomain
          .toLowerCase()
          .trim()
          .replace(/^https?:\/\//, '')
          .replace(/^www\./, '')
          .replace(/\/.*$/, '');

        const matchDomainParam = (availableStores || []).find((s) => {
          if (!s || !s.customDomain) return false;
          const clean = s.customDomain
            .toLowerCase()
            .trim()
            .replace(/^https?:\/\//, '')
            .replace(/^www\./, '')
            .replace(/\/.*$/, '');
          return clean === cleanTargetDomain;
        });

        if (matchDomainParam && matchDomainParam.slug) {
          return matchDomainParam.slug;
        }
      }
    }

    // 2. Verificação por Hostname / Domínio Próprio
    if (window.location && window.location.hostname) {
      const hostname = window.location.hostname.toLowerCase().trim();
      const cleanHost = hostname.replace(/^www\./, '');

      const isLocalOrPreview =
        hostname === 'localhost' ||
        hostname === '127.0.0.1' ||
        hostname.endsWith('.run.app') ||
        hostname.endsWith('.web.app') ||
        hostname.endsWith('.vercel.app') ||
        hostname.endsWith('.github.dev');

      if (!isLocalOrPreview) {
        const matchByDomain = (availableStores || []).find((s) => {
          if (!s || !s.customDomain) return false;
          const cleanDomain = s.customDomain
            .toLowerCase()
            .trim()
            .replace(/^https?:\/\//, '')
            .replace(/^www\./, '')
            .replace(/\/.*$/, '');
          return cleanDomain === cleanHost || cleanDomain === hostname;
        });

        if (matchByDomain && matchByDomain.slug) {
          return matchByDomain.slug;
        }

        // Subdomínio (ex: boutiquechic.meusistema.com.br)
        const hostParts = hostname.split('.');
        if (hostParts.length > 2) {
          const potentialSub = hostParts[0].toLowerCase().trim();
          const matchSub = (availableStores || []).find(
            (s) =>
              (s && s.subdomain && s.subdomain.toLowerCase().trim() === potentialSub) ||
              (s && s.slug && s.slug.toLowerCase().trim() === potentialSub)
          );
          if (matchSub && matchSub.slug) {
            return matchSub.slug;
          }
        }
      }
    }
  } catch (err) {
    console.warn('Detecção de loja via URL/Hostname em modo fallback:', err);
  }

  return null;
}

/**
 * Função segura e à prova de falhas para detectar a loja inicial.
 * Na URL raiz (sem ?loja= e sem domínio próprio), abre sempre a Loja 1 padrão (jo-bolsas).
 */
function resolveInitialStoreSlug(availableStores: StoreConfig[]): string {
  const explicitMatch = resolveExplicitStoreSlugFromLocation(availableStores);
  if (explicitMatch) {
    return explicitMatch === 'loja1' ? DEFAULT_STORE_SLUG : explicitMatch;
  }
  return DEFAULT_STORE_SLUG;
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [stores, setStores] = useState<StoreConfig[]>(() => {
    try {
      const loaded = getStoredStores();
      if (Array.isArray(loaded) && loaded.length > 0) return loaded;
    } catch {}
    return [DEFAULT_STORE];
  });

  const [currentStoreSlug, setCurrentStoreSlug] = useState<string>(() => {
    try {
      const loadedStores = getStoredStores();
      return resolveInitialStoreSlug(loadedStores);
    } catch {
      return DEFAULT_STORE_SLUG;
    }
  });

  const [hasLoadedCloudStores, setHasLoadedCloudStores] = useState<boolean>(() => !isSupabaseConfigured());

  // Keep stores persisted safely
  useEffect(() => {
    try {
      saveStoredStores(stores);
    } catch (e) {
      console.warn('Erro ao persistir lojas:', e);
    }
  }, [stores]);

  // Sincroniza lojas com a tabela 'stores' no Supabase ao iniciar e em tempo real
  useEffect(() => {
    let unsub: (() => void) | null = null;

    const syncStoresFromCloud = async () => {
      if (!isSupabaseConfigured()) {
        setHasLoadedCloudStores(true);
        return;
      }
      try {
        const mergeCloudStores = (cloudStores: StoreConfig[]) => {
          const localStores = getStoredStores();
          return cloudStores.map((s) => {
            const localMatch = localStores.find((ls) => ls && ls.id === s.id);
            const merged: StoreConfig = {
              ...DEFAULT_STORE,
              ...s,
            };
            if (!('collectionImageUrl' in s) && localMatch?.collectionImageUrl) {
              merged.collectionImageUrl = localMatch.collectionImageUrl;
            }
            if (!('heroImageUrl' in s) && localMatch?.heroImageUrl) {
              merged.heroImageUrl = localMatch.heroImageUrl;
            }
            if (!('malaSectionImageUrl' in s) && localMatch?.malaSectionImageUrl) {
              merged.malaSectionImageUrl = localMatch.malaSectionImageUrl;
            }
            return merged;
          });
        };

        const cloudStores = await fetchStoresFromSupabase();
        if (cloudStores && cloudStores.length > 0) {
          const sanitized = mergeCloudStores(cloudStores);
          saveStoredStores(sanitized);
          setStores(sanitized);

          const matchedSlug = resolveExplicitStoreSlugFromLocation(sanitized);
          if (matchedSlug) {
            setCurrentStoreSlug(matchedSlug);
          }
        } else if (cloudStores && cloudStores.length === 0) {
          // Tabela existe e está vazia -> popula com as lojas iniciais
          const localStores = getStoredStores();
          await bulkUpsertStoresToSupabase(localStores);
        }
      } catch (err) {
        console.warn('Sincronização inicial de lojas em modo local:', err);
      } finally {
        setHasLoadedCloudStores(true);
      }
    };

    syncStoresFromCloud();

    if (isSupabaseConfigured()) {
      unsub = subscribeToStoresRealtime(() => {
        fetchStoresFromSupabase().then((latest) => {
          if (latest && latest.length > 0) {
            const localStores = getStoredStores();
            const sanitized = latest.map((s) => {
              const localMatch = localStores.find((ls) => ls && ls.id === s.id);
              const merged: StoreConfig = {
                ...DEFAULT_STORE,
                ...s,
              };
              if (!('collectionImageUrl' in s) && localMatch?.collectionImageUrl) {
                merged.collectionImageUrl = localMatch.collectionImageUrl;
              }
              if (!('heroImageUrl' in s) && localMatch?.heroImageUrl) {
                merged.heroImageUrl = localMatch.heroImageUrl;
              }
              if (!('malaSectionImageUrl' in s) && localMatch?.malaSectionImageUrl) {
                merged.malaSectionImageUrl = localMatch.malaSectionImageUrl;
              }
              return merged;
            });
            saveStoredStores(sanitized);
            setStores(sanitized);
          }
        });
      });
    }

    const handleConfigUpdate = () => {
      syncStoresFromCloud();
    };
    window.addEventListener('jb_supabase_config_updated', handleConfigUpdate);

    return () => {
      if (unsub) unsub();
      window.removeEventListener('jb_supabase_config_updated', handleConfigUpdate);
    };
  }, []);

  // Determine the active store object with 100% null/undefined safety
  const currentStore = useMemo((): StoreConfig => {
    if (!stores || stores.length === 0) return DEFAULT_STORE;

    const targetSlug = (currentStoreSlug || DEFAULT_STORE_SLUG).toLowerCase().trim();

    const found = stores.find((s) => {
      if (!s) return false;
      const sSlug = (s.slug || '').toLowerCase().trim();
      const sId = (s.id || '').toLowerCase().trim();
      return sSlug === targetSlug || sId === targetSlug;
    });

    if (found) {
      return {
        ...DEFAULT_STORE,
        ...found,
      };
    }

    const defaultFound = stores.find((s) => s && (s.slug || '').toLowerCase() === DEFAULT_STORE_SLUG);
    return defaultFound ? { ...DEFAULT_STORE, ...defaultFound } : DEFAULT_STORE;
  }, [stores, currentStoreSlug]);

  const isDefaultStore = (currentStore.id || '').toLowerCase() === DEFAULT_STORE_ID || 
                         (currentStore.slug || '').toLowerCase() === DEFAULT_STORE_SLUG;

  // Atualiza automaticamente o título do navegador e meta tags conforme a loja selecionada
  // Evita exibir o título da loja anterior enquanto busca a loja solicitada na URL no Supabase
  useEffect(() => {
    if (typeof document === 'undefined' || !currentStore) return;

    const targetSlug = (currentStoreSlug || '').toLowerCase().trim();
    const hasExactMatch = stores.some((s) => {
      if (!s) return false;
      return (
        (s.slug || '').toLowerCase().trim() === targetSlug ||
        (s.id || '').toLowerCase().trim() === targetSlug
      );
    });

    if (targetSlug && !hasExactMatch && !hasLoadedCloudStores) {
      return;
    }

    const storeTitle = currentStore.name?.trim() || 'Provador Digital';
    document.title = storeTitle;

    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) {
      ogTitle.setAttribute('content', storeTitle);
    }

    const descText = currentStore.tagline?.trim()
      ? `${storeTitle}: ${currentStore.tagline.trim()}`
      : `${storeTitle}: bolsas e moda feminina exclusiva. Escolha suas peças favoritas para provar em casa sem compromisso.`;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', descText);
    }
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) {
      ogDesc.setAttribute('content', descText);
    }
  }, [currentStore, currentStoreSlug, stores, hasLoadedCloudStores]);

  // Listen to popstate (navegador avançar/voltar)
  useEffect(() => {
    const handlePopState = () => {
      try {
        const detected = resolveInitialStoreSlug(stores);
        setCurrentStoreSlug(detected);
      } catch {}
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [stores]);

  // Switch store cleanly and safely without crashing in iframes
  const switchStore = useCallback((slugOrId: string) => {
    if (!slugOrId) return;

    const target = stores.find((s) => {
      if (!s) return false;
      const sSlug = (s.slug || '').toLowerCase().trim();
      const sId = (s.id || '').toLowerCase().trim();
      const targetQuery = slugOrId.toLowerCase().trim();
      return sSlug === targetQuery || sId === targetQuery;
    });

    const resolvedSlug = target ? target.slug : slugOrId;

    setCurrentStoreSlug(resolvedSlug);
    saveStoredCurrentStoreSlug(resolvedSlug);

    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        if (resolvedSlug === DEFAULT_STORE_SLUG) {
          url.searchParams.delete('loja');
          url.searchParams.delete('store');
        } else {
          url.searchParams.set('loja', resolvedSlug);
        }
        window.history.pushState({}, '', url.toString());
      } catch (err) {
        // Ignora silenciosamente restrições de iframe em ambientes de preview
        console.debug('Atualização de history suprimida no iframe:', err);
      }
    }
  }, [stores]);

  // Save / Update store configuration safely (local + Supabase)
  const saveStoreConfig = useCallback((updatedStore: StoreConfig) => {
    if (!updatedStore || !updatedStore.id) return;

    setStores((prev) => {
      const exists = prev.some((s) => s && s.id === updatedStore.id);
      let next: StoreConfig[];
      if (exists) {
        next = prev.map((s) => (s && s.id === updatedStore.id ? updatedStore : s));
      } else {
        next = [...prev, updatedStore];
      }
      saveStoredStores(next);
      return next;
    });

    if (isSupabaseConfigured()) {
      upsertStoreInSupabase(updatedStore);
    }

    if (updatedStore.id === currentStore.id) {
      setCurrentStoreSlug(updatedStore.slug);
      saveStoredCurrentStoreSlug(updatedStore.slug);
      if (typeof window !== 'undefined') {
        try {
          const url = new URL(window.location.href);
          if (url.searchParams.has('loja') || url.searchParams.has('store')) {
            url.searchParams.delete('store');
            if (updatedStore.slug === DEFAULT_STORE_SLUG) {
              url.searchParams.delete('loja');
            } else {
              url.searchParams.set('loja', updatedStore.slug);
            }
            window.history.replaceState({}, '', url.toString());
          }
        } catch {
          // ignore iframe history restriction
        }
      }
    }
  }, [currentStore.id]);

  // Create a brand new store with uniform default PIN requiring first-access change
  const createStore = useCallback((newStoreData: Omit<StoreConfig, 'id' | 'isDefault'>) => {
    const cleanSlug = newStoreData.slug
      ? newStoreData.slug.toLowerCase().trim().replace(/[^a-z0-9-]/g, '-')
      : (newStoreData.name || 'loja').toLowerCase().trim().replace(/[^a-z0-9-]/g, '-');

    const resolvedPin = (newStoreData.pin || '').trim() || DEFAULT_STORE_PIN;

    const newStore: StoreConfig = {
      ...DEFAULT_STORE,
      ...newStoreData,
      id: `store-${Date.now()}`,
      slug: cleanSlug || `loja-${Date.now()}`,
      isDefault: false,
      trialHours: newStoreData.trialHours || 48,
      maxMalaItems: newStoreData.maxMalaItems || 15,
      pin: resolvedPin,
      mustChangePin: resolvedPin === DEFAULT_STORE_PIN ? true : Boolean(newStoreData.mustChangePin ?? true),
    };

    setStores((prev) => {
      const next = [...prev, newStore];
      saveStoredStores(next);
      return next;
    });

    if (isSupabaseConfigured()) {
      upsertStoreInSupabase(newStore);
    }

    return newStore;
  }, []);

  // Reset store PIN back to default password and require new password on next owner login
  const resetStorePin = useCallback((storeId: string) => {
    let resetTarget: StoreConfig | null = null;

    setStores((prev) => {
      const next = prev.map((s) => {
        if (s && s.id === storeId) {
          resetTarget = {
            ...s,
            pin: DEFAULT_STORE_PIN,
            mustChangePin: true,
          };
          return resetTarget;
        }
        return s;
      });
      saveStoredStores(next);
      return next;
    });

    if (resetTarget && isSupabaseConfigured()) {
      upsertStoreInSupabase(resetTarget);
    }
  }, []);

  // Delete a non-default store
  const deleteStore = useCallback((storeId: string) => {
    if (storeId === DEFAULT_STORE_ID) {
      console.warn('A loja principal (Jô Bolsas Glamour) não pode ser excluída.');
      return;
    }
    setStores((prev) => {
      const next = prev.filter((s) => s && s.id !== storeId);
      saveStoredStores(next);
      return next;
    });
    if (isSupabaseConfigured()) {
      deleteStoreFromSupabase(storeId);
    }
    if (currentStore.id === storeId) {
      switchStore(DEFAULT_STORE_SLUG);
    }
  }, [currentStore.id, switchStore]);

  // Generate shareable URL safely
  const getStoreShareUrl = useCallback((slug?: string) => {
    const targetSlug = slug || currentStore.slug || DEFAULT_STORE_SLUG;
    const targetStore = (stores || []).find((s) => s && (s.slug === targetSlug || s.id === targetSlug)) || currentStore;

    if (typeof window === 'undefined') return '';

    try {
      if (targetStore && targetStore.customDomain) {
        const clean = targetStore.customDomain.replace(/^https?:\/\//, '').trim();
        return `https://${clean}`;
      }

      const base = `${window.location.origin}${window.location.pathname}`;
      if (targetSlug === DEFAULT_STORE_SLUG) {
        return base;
      }
      return `${base}?loja=${encodeURIComponent(targetSlug)}`;
    } catch {
      return '';
    }
  }, [currentStore, stores]);

  return (
    <StoreContext.Provider
      value={{
        currentStore,
        allStores: stores,
        isDefaultStore,
        hasLoadedCloudStores,
        switchStore,
        saveStoreConfig,
        createStore,
        resetStorePin,
        deleteStore,
        getStoreShareUrl,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = (): StoreContextType => {
  const context = useContext(StoreContext);
  if (!context) {
    return {
      currentStore: DEFAULT_STORE,
      allStores: [DEFAULT_STORE],
      isDefaultStore: true,
      hasLoadedCloudStores: true,
      switchStore: () => {},
      saveStoreConfig: () => {},
      createStore: () => DEFAULT_STORE,
      resetStorePin: () => {},
      deleteStore: () => {},
      getStoreShareUrl: () => (typeof window !== 'undefined' ? window.location.href : ''),
    };
  }
  return context;
};
