import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Header } from './components/Header';
import { HowItWorks } from './components/HowItWorks';
import { ProductCard } from './components/ProductCard';
import { ProductQuickViewModal } from './components/ProductQuickViewModal';
import { MalaDrawer } from './components/MalaDrawer';
import { CheckoutAgendamentoModal } from './components/CheckoutAgendamentoModal';
import { ConsultoraDashboard } from './components/ConsultoraDashboard';
import { PromotionsSection } from './components/PromotionsSection';
import { Footer } from './components/Footer';
import { FloatingMalaBar } from './components/FloatingMalaBar';
import { FloatingWhatsAppButton } from './components/FloatingWhatsAppButton';
import { SellerAuthModal } from './components/SellerAuthModal';
import { WhatsAppIcon } from './components/WhatsAppIcon';

import { Product, MalaItem, MalaOrder, SpecialDatePromotion, PanelAuthRole } from './types';
import { MAX_MALA_ITEMS } from './data/products';
import { DEFAULT_STORE_PIN } from './data/defaultStores';
import { 
  getStoredProducts, 
  saveStoredProducts,
  saveCloudProducts,
  updateStoredProduct, 
  addStoredProduct, 
  deleteStoredProduct, 
  getDeletedProductIds,
  getProductsCatalogStorageKey
} from './utils/productStorage';
import { 
  getStoredSpecialPromotion, 
  saveStoredSpecialPromotion, 
  setSpecialPromotionDismissedInSession 
} from './utils/specialDatesStorage';
import { PromotionalSpecialModal } from './components/PromotionalSpecialModal';
import { getStoreWhatsAppDisplay, getStoreWhatsAppPhone } from './utils/whatsappHelper';
import { EditProductModal } from './components/EditProductModal';
import { isSupabaseConfigured } from './services/supabaseClient';
import { 
  fetchProductsFromSupabase, 
  upsertProductInSupabase, 
  deleteProductFromSupabase, 
  saveMalaOrderInSupabase, 
  fetchMalaOrdersFromSupabase,
  updateOrderStatusInSupabase,
  updateOrderItemsInSupabase,
  fetchSpecialPromotionFromSupabase, 
  upsertSpecialPromotionInSupabase, 
  deleteMalaOrderFromSupabase,
  setProductsStockBatchInSupabase,
  subscribeToProductsRealtime,
  subscribeToOrdersRealtime,
  subscribeToPromotionsRealtime
} from './services/supabaseService';
import { 
  SlidersHorizontal, 
  RotateCcw, 
  Check, 
  ShoppingBag, 
  ArrowRight, 
  Search, 
  X, 
  DollarSign, 
  ArrowUpDown, 
  Tag,
  Flame 
} from 'lucide-react';
import { StoreProvider, useStore } from './contexts/StoreContext';
import { ErrorBoundary } from './components/ErrorBoundary';

function getOrdersStorageKey(storeId: string): string {
  return storeId === 'jo-bolsas' ? 'jobolsas_orders' : `jobolsas_orders__${storeId}`;
}

function getMalaStorageKey(storeId: string): string {
  return storeId === 'jo-bolsas' ? 'jobolsas_mala_items' : `jobolsas_mala_items__${storeId}`;
}

function loadStoredOrders(storeId: string): MalaOrder[] {
  const saved = localStorage.getItem(getOrdersStorageKey(storeId));
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        const demoIds = new Set(['ML-7842', 'ML-6291']);
        const cleaned = parsed.filter((o: MalaOrder) => o && !demoIds.has(String(o.id)));
        if (cleaned.length !== parsed.length) {
          localStorage.setItem(getOrdersStorageKey(storeId), JSON.stringify(cleaned));
        }
        return cleaned;
      }
    } catch {}
  }
  return [];
}

function getManualReservedStorageKey(storeId: string): string {
  return storeId === 'jo-bolsas' ? 'jb_manual_reserved' : `jb_manual_reserved__${storeId}`;
}

function getManualReservedIds(storeId: string): Set<string> {
  try {
    const raw = localStorage.getItem(getManualReservedStorageKey(storeId));
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map((id) => String(id).trim())) : new Set();
  } catch {
    return new Set();
  }
}

function setManualReservedId(productId: string, isManualReserved: boolean, storeId: string) {
  const set = getManualReservedIds(storeId);
  const cleanId = String(productId).trim();
  if (isManualReserved) {
    set.add(cleanId);
  } else {
    set.delete(cleanId);
  }
  localStorage.setItem(getManualReservedStorageKey(storeId), JSON.stringify(Array.from(set)));
}

function clearManualReservedIds(productIds: string[], storeId: string) {
  if (productIds.length === 0) return;
  const set = getManualReservedIds(storeId);
  let changed = false;
  productIds.forEach((id) => {
    const clean = String(id).trim();
    if (set.delete(clean)) changed = true;
  });
  if (changed) {
    localStorage.setItem(getManualReservedStorageKey(storeId), JSON.stringify(Array.from(set)));
  }
}

function reconcileOrphanedReservedProducts(
  productsList: Product[],
  ordersList: MalaOrder[],
  storeId: string
): { products: Product[]; releasedIds: string[] } {
  const orderItemIds = new Set<string>();
  ordersList.forEach((ord) => {
    ord.items?.forEach((it) => {
      if (it?.product?.id && it.resolution !== 'devolvida') {
        orderItemIds.add(String(it.product.id).trim());
      }
    });
  });

  const manualReservedIds = getManualReservedIds(storeId);
  const releasedIds: string[] = [];

  const nextProducts = productsList.map((p) => {
    const cleanId = String(p.id).trim();
    if (
      p.inStock === false &&
      !orderItemIds.has(cleanId) &&
      !manualReservedIds.has(cleanId)
    ) {
      releasedIds.push(cleanId);
      return { ...p, storeId, inStock: true };
    }
    return p;
  });

  return { products: nextProducts, releasedIds };
}

function AppContent() {
  const { currentStore, isDefaultStore, hasLoadedCloudStores, saveStoreConfig } = useStore();
  const activeStoreId = currentStore.id || 'jo-bolsas';

  // Store or Stylist Dashboard view
  const [activeView, setActiveView] = useState<'store' | 'dashboard'>('store');

  // Dynamic Products Catalog (Isolado por loja)
  const [products, setProducts] = useState<Product[]>(() => {
    return getStoredProducts(activeStoreId);
  });
  const [isLoadingCloudCatalog, setIsLoadingCloudCatalog] = useState<boolean>(() => isSupabaseConfigured());
  const prevViewRef = useRef<'store' | 'dashboard'>(activeView);
  const [storeEditProduct, setStoreEditProduct] = useState<Product | null>(null);
  const [isStoreEditModalOpen, setIsStoreEditModalOpen] = useState(false);

  // Seller & Master Admin Authentication (Escopo por loja + ADM das Aplicações)
  const [masterAdminPin, setMasterAdminPin] = useState<string>(() => {
    return localStorage.getItem('jb_master_admin_pin') || 'adm2026';
  });
  const [authState, setAuthState] = useState<{ role: PanelAuthRole; storeId: string | null }>(() => {
    try {
      sessionStorage.removeItem('jb_auth_role');
      sessionStorage.removeItem('jb_auth_store_id');
      sessionStorage.removeItem('jb_seller_auth');
    } catch {
      // ignora erro de acesso ao sessionStorage
    }
    return { role: 'none', storeId: null };
  });

  const isSuperAdmin = authState.role === 'super_admin';
  const isStoreOwnerAuthenticated =
    authState.role === 'store_owner' && authState.storeId === currentStore.id;
  const isSellerAuthenticated = isSuperAdmin || isStoreOwnerAuthenticated;
  const effectiveAuthRole: PanelAuthRole = isSuperAdmin
    ? 'super_admin'
    : isStoreOwnerAuthenticated
    ? 'store_owner'
    : 'none';

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  // Mala State
  const [malaItems, setMalaItems] = useState<MalaItem[]>([]);

  // Modals & Drawers
  const [isMalaOpen, setIsMalaOpen] = useState(false);
  const [isAgendamentoOpen, setIsAgendamentoOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  // Janela Promocional de Datas Especiais (Pop-up Flutuante)
  const [specialCampaign, setSpecialCampaign] = useState<SpecialDatePromotion>(() => {
    return getStoredSpecialPromotion();
  });
  const [isSpecialModalOpen, setIsSpecialModalOpen] = useState(false);

  // Advanced Store Filters & Search (Consulta de Produtos e Valores)
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todas');
  const [selectedStyle, setSelectedStyle] = useState<string>('Todos');
  const [priceRange, setPriceRange] = useState<'all' | 'under250' | '250to450' | 'above450'>('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'name-asc'>('featured');

  // Feedback Toast
  const [addedToastMessage, setAddedToastMessage] = useState<string | null>(null);

  // Pedidos reais da Mala Digital (isolados por loja)
  const [orders, setOrders] = useState<MalaOrder[]>(() => loadStoredOrders(activeStoreId));

  // IDs de peças vendidas (em pedidos 'concluida' que não foram marcadas como devolvidas)
  const soldProductIds = useMemo(() => {
    const set = new Set<string>();
    orders.forEach((ord) => {
      if (ord.status === 'concluida') {
        ord.items?.forEach((it) => {
          if (it?.product?.id && it.resolution !== 'devolvida') {
            set.add(String(it.product.id).trim());
          }
        });
      }
    });
    return set;
  }, [orders]);

  // Handle Opening Seller Area (Sempre exige senha/PIN ao entrar no painel)
  const handleOpenSellerArea = () => {
    setAuthState({ role: 'none', storeId: null });
    try {
      sessionStorage.removeItem('jb_auth_role');
      sessionStorage.removeItem('jb_auth_store_id');
      sessionStorage.removeItem('jb_seller_auth');
    } catch {
      // ignora erro de acesso ao sessionStorage
    }
    setIsAuthModalOpen(true);
  };

  const handleSellerAuthenticated = (role: 'store_owner' | 'super_admin') => {
    if (role === 'super_admin') {
      setAuthState({ role: 'super_admin', storeId: null });
    } else {
      setAuthState({ role: 'store_owner', storeId: currentStore.id });
    }
    try {
      sessionStorage.removeItem('jb_auth_role');
      sessionStorage.removeItem('jb_auth_store_id');
      sessionStorage.removeItem('jb_seller_auth');
    } catch {
      // ignora erro de acesso ao sessionStorage
    }
    setIsAuthModalOpen(false);
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    setActiveView('dashboard');
  };

  // Se o usuário mudar para outra loja sem estar autenticado nela, bloqueia o painel
  useEffect(() => {
    if (activeView === 'dashboard' && !isSellerAuthenticated) {
      setActiveView('store');
    }
  }, [activeView, isSellerAuthenticated]);

  // Ao sair do painel ou ao estar na loja, garante encerramento total da sessão do painel
  useEffect(() => {
    if (activeView === 'dashboard') {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    } else if (authState.role !== 'none') {
      setAuthState({ role: 'none', storeId: null });
      try {
        sessionStorage.removeItem('jb_auth_role');
        sessionStorage.removeItem('jb_auth_store_id');
        sessionStorage.removeItem('jb_seller_auth');
      } catch {
        // ignora erro de acesso ao sessionStorage
      }
    }
  }, [activeView, authState.role]);

  const handleLogoutSeller = () => {
    setAuthState({ role: 'none', storeId: null });
    try {
      sessionStorage.removeItem('jb_auth_role');
      sessionStorage.removeItem('jb_auth_store_id');
      sessionStorage.removeItem('jb_seller_auth');
    } catch {
      // ignora erro de acesso ao sessionStorage
    }
    setActiveView('store');
  };

  const handleUpdatePin = (newPin: string) => {
    if (currentStore) {
      saveStoreConfig({ ...currentStore, pin: newPin, mustChangePin: false });
    }
  };

  const handleUpdateMasterAdminPin = (newPin: string) => {
    setMasterAdminPin(newPin);
    localStorage.setItem('jb_master_admin_pin', newPin);
  };

  // Add Item to Mala
  const handleAddToMala = (product: Product, size: string, selectedColor?: string) => {
    const maxItems = currentStore.maxMalaItems || MAX_MALA_ITEMS;
    if (soldProductIds.has(String(product.id).trim())) {
      showToast(`A peça "${product.name}" já foi vendida e está indisponível.`);
      return;
    }

    if (product.inStock === false) {
      showToast(`A peça "${product.name}" está indisponível no momento.`);
      return;
    }

    if (malaItems.length >= maxItems) {
      showToast(`Sua mala atingiu o limite de ${maxItems} peças.`);
      return;
    }

    if (malaItems.some((item) => item.product.id === product.id)) {
      return;
    }

    const chosenColor = (selectedColor || '').trim() || product.color;
    const newItem: MalaItem = {
      product,
      selectedSize: size,
      selectedColor: chosenColor,
      requestSecondarySize: false,
      secondarySize: getNextSize(size),
    };

    setMalaItems((prev) => [...prev, newItem]);
    showToast(
      chosenColor
        ? `"${product.name}" (${chosenColor} · Tam. ${size}) foi colocada na sua mala`
        : `"${product.name}" foi colocada na sua mala (Tam. ${size})`
    );
  };

  // Remove Item from Mala
  const handleRemoveFromMala = (productId: string) => {
    setMalaItems((prev) => prev.filter((item) => item.product.id !== productId));
  };

  // Update Size in Mala
  const handleUpdateSize = (productId: string, newSize: string) => {
    setMalaItems((prev) =>
      prev.map((item) =>
        item.product.id === productId
          ? { ...item, selectedSize: newSize, secondarySize: getNextSize(newSize) }
          : item
      )
    );
  };

  // Toggle Secondary Size Request
  const handleToggleSecondarySize = (productId: string) => {
    setMalaItems((prev) =>
      prev.map((item) =>
        item.product.id === productId
          ? { ...item, requestSecondarySize: !item.requestSecondarySize }
          : item
      )
    );
  };

  // Navegação para a loja garantindo a categoria 'Todas' e reset de filtros conforme solicitado
  const handleNavigateToStore = (categoryTarget: string = 'Todas') => {
    if (activeView !== 'store') {
      handleLogoutSeller();
    }
    setSelectedCategory(categoryTarget);
    setSelectedStyle('Todos');
    setSearchQuery('');
    setTimeout(() => {
      const target = document.getElementById('fotos-pecas') || document.getElementById('colecao');
      if (target) {
        const header = document.querySelector('header');
        const headerHeight = header ? header.getBoundingClientRect().height : 80;
        const targetRect = target.getBoundingClientRect();
        const offsetTop = targetRect.top + window.pageYOffset - (headerHeight + 16);
        window.scrollTo({
          top: Math.max(0, offsetTop),
          behavior: 'smooth',
        });
      }
    }, 60);
  };

  const handleScrollToPromotions = () => {
    if (activeView !== 'store') {
      handleLogoutSeller();
    }
    setTimeout(() => {
      const targetElement = document.getElementById('promocoes') || 
                            document.getElementById('fotos-pecas');
      if (targetElement) {
        const header = document.querySelector('header');
        const headerHeight = header ? header.getBoundingClientRect().height : 80;
        const targetRect = targetElement.getBoundingClientRect();
        const offsetTop = targetRect.top + window.pageYOffset - (headerHeight + 16);
        window.scrollTo({
          top: Math.max(0, offsetTop),
          behavior: 'smooth',
        });
      }
    }, 60);
  };

  // Scroll directly to the photos of the pieces (vitrine de fotos das peças e bolsas)
  const scrollToProductPhotos = () => {
    if (activeView !== 'store') {
      handleLogoutSeller();
    }
    setSelectedCategory('Todas');
    setSelectedStyle('Todos');
    setSearchQuery('');
    setTimeout(() => {
      const target = document.getElementById('fotos-pecas') || document.getElementById('vitrine-pecas-grid');
      if (target) {
        const header = document.querySelector('header');
        const headerHeight = header ? header.getBoundingClientRect().height : 80;
        const targetRect = target.getBoundingClientRect();
        const offsetTop = targetRect.top + window.pageYOffset - (headerHeight + 20);
        window.scrollTo({
          top: Math.max(0, offsetTop),
          behavior: 'smooth',
        });
      } else {
        const fallback = document.getElementById('colecao');
        fallback?.scrollIntoView({ behavior: 'smooth' });
      }
    }, 60);
  };

  // Order completed from customer checkout
  const handleOrderSuccess = (newOrder: MalaOrder) => {
    const scopedOrder: MalaOrder = { ...newOrder, storeId: activeStoreId };
    setOrders((prev) => {
      const next = [scopedOrder, ...prev];
      localStorage.setItem(getOrdersStorageKey(activeStoreId), JSON.stringify(next));
      return next;
    });
    if (isSupabaseConfigured()) {
      saveMalaOrderInSupabase(scopedOrder, activeStoreId);
    }

    // Marca as peças reservadas nesta mala como indisponíveis (inStock = false) para outros clientes
    const reservedProductIds = new Set(scopedOrder.items.map((item) => String(item.product.id).trim()));
    clearManualReservedIds(Array.from(reservedProductIds), activeStoreId);

    setProducts((prevProducts) => {
      const updated = prevProducts.map((p) =>
        reservedProductIds.has(String(p.id).trim())
          ? { ...p, storeId: activeStoreId, inStock: false }
          : p
      );
      saveStoredProducts(updated, activeStoreId);
      return updated;
    });

    if (isSupabaseConfigured()) {
      setProductsStockBatchInSupabase(Array.from(reservedProductIds), false, activeStoreId);
    }

    // Esvazia as peças da mala ao concluir o pedido para que o botão de agendamento feche
    setMalaItems([]);
    localStorage.removeItem(getMalaStorageKey(activeStoreId));
  };

  // Ao concluir o agendamento e clicar em voltar para a loja: fecha tudo e limpa o botão
  const handleAgendamentoConcluded = () => {
    setMalaItems([]);
    localStorage.removeItem(getMalaStorageKey(activeStoreId));
    setIsAgendamentoOpen(false);
    setIsMalaOpen(false);
    showToast(`Agendamento concluído com sucesso! Sua mala foi reservada por ${currentStore.consultantName || 'nossa consultora'}.`);
  };

  // Toast trigger
  const showToast = (msg: string) => {
    setAddedToastMessage(msg);
    setTimeout(() => {
      setAddedToastMessage(null);
    }, 4500);
  };

  // Janela Promocional de Campanhas desativada na vitrine por solicitação da loja
  useEffect(() => {
    setIsSpecialModalOpen(false);
  }, [activeView]);

  const handleCloseSpecialModal = () => {
    setIsSpecialModalOpen(false);
    setSpecialPromotionDismissedInSession();
  };

  const handleSaveSpecialCampaign = (campaign: SpecialDatePromotion) => {
    setSpecialCampaign(campaign);
    saveStoredSpecialPromotion(campaign);
    if (isSupabaseConfigured()) {
      upsertSpecialPromotionInSupabase(campaign);
    }
    showToast(`Campanha "${campaign.name}" salva com sucesso!`);
  };

  const handleTestLiveSpecialModal = () => {
    setIsSpecialModalOpen(true);
  };

  const handleExplorePromotions = (categoryTarget?: string) => {
    setIsSpecialModalOpen(false);
    setSpecialPromotionDismissedInSession();
    if (categoryTarget && categoryTarget !== 'Todas') {
      setSelectedCategory(categoryTarget);
    }
    // Rola suavemente direto para a seção de promoções sem pular para o final da página
    setTimeout(() => {
      const targetElement = document.getElementById('promocoes') || 
                            document.getElementById('fotos-pecas') || 
                            document.getElementById('colecao');
      if (targetElement) {
        const header = document.querySelector('header');
        const headerHeight = header ? header.getBoundingClientRect().height : 80;
        const targetRect = targetElement.getBoundingClientRect();
        const offsetTop = targetRect.top + window.pageYOffset - (headerHeight + 16);
        window.scrollTo({
          top: Math.max(0, offsetTop),
          behavior: 'smooth',
        });
      }
    }, 80);
  };

  // Status update from dashboard
  const handleUpdateOrderStatus = (orderId: string, newStatus: MalaOrder['status']) => {
    const targetOrder = orders.find((o) => o.id === orderId);
    setOrders((prev) => {
      const next = prev.map((ord) => (ord.id === orderId ? { ...ord, status: newStatus } : ord));
      localStorage.setItem(getOrdersStorageKey(activeStoreId), JSON.stringify(next));
      return next;
    });

    // Quando marcada como finalizada/faturada ('concluida'), mantém todas as peças vendidas indisponíveis
    if (newStatus === 'concluida' && targetOrder) {
      const soldIds = Array.from(
        new Set(
          (targetOrder.items || [])
            .filter((it) => it?.product?.id && it.resolution !== 'devolvida')
            .map((it) => String(it.product.id).trim())
        )
      );
      if (soldIds.length > 0) {
        const soldIdSet = new Set(soldIds);
        setProducts((prevProducts) => {
          const updated = prevProducts.map((p) =>
            soldIdSet.has(String(p.id).trim())
              ? { ...p, storeId: activeStoreId, inStock: false }
              : p
          );
          saveStoredProducts(updated, activeStoreId);
          return updated;
        });
        if (isSupabaseConfigured()) {
          setProductsStockBatchInSupabase(soldIds, false, activeStoreId);
        }
      }
    }

    if (isSupabaseConfigured()) {
      updateOrderStatusInSupabase(orderId, newStatus, activeStoreId).then((ok) => {
        if (ok) {
          showToast(
            newStatus === 'concluida'
              ? `Mala ${orderId} finalizada/faturada — peças marcadas como Vendido!`
              : `Status da mala ${orderId} atualizado no Supabase!`
          );
        }
      });
    }
  };

  // Toggle individual item resolution ('vendida' vs 'devolvida') inside finalized orders and sync stock
  const handleToggleOrderItemResolution = (
    orderId: string,
    productId: string,
    nextResolution: 'vendida' | 'devolvida'
  ) => {
    const cleanProductId = String(productId).trim();
    const targetOrder = orders.find((o) => o.id === orderId);
    if (!targetOrder) return;

    const updatedItems = targetOrder.items.map((it) =>
      String(it.product.id).trim() === cleanProductId
        ? {
            ...it,
            resolution: nextResolution,
            product: {
              ...it.product,
              inStock: nextResolution === 'devolvida' ? true : false,
            },
          }
        : it
    );

    const updatedOrders = orders.map((ord) =>
      ord.id === orderId ? { ...ord, items: updatedItems } : ord
    );
    setOrders(updatedOrders);
    localStorage.setItem(getOrdersStorageKey(activeStoreId), JSON.stringify(updatedOrders));

    // Atualiza disponibilidade da peça no estoque (só libera se não estiver ativa/vendida em outro pedido)
    const isUsedInOtherOrder = updatedOrders.some(
      (ord) =>
        ord.id !== orderId &&
        ord.status !== 'devolvida' &&
        ord.items?.some(
          (it) =>
            String(it.product.id).trim() === cleanProductId &&
            it.resolution !== 'devolvida'
        )
    );

    const shouldBeInStock = nextResolution === 'devolvida' ? !isUsedInOtherOrder : false;
    if (shouldBeInStock) {
      clearManualReservedIds([cleanProductId], activeStoreId);
    }

    setProducts((prevProducts) => {
      const updated = prevProducts.map((p) =>
        String(p.id).trim() === cleanProductId
          ? { ...p, storeId: activeStoreId, inStock: shouldBeInStock }
          : p
      );
      saveStoredProducts(updated, activeStoreId);
      return updated;
    });

    if (isSupabaseConfigured()) {
      updateOrderItemsInSupabase(orderId, updatedItems, activeStoreId);
      setProductsStockBatchInSupabase([cleanProductId], shouldBeInStock, activeStoreId);
    }

    showToast(
      nextResolution === 'devolvida'
        ? shouldBeInStock
          ? 'Peça marcada como devolvida, descontada do valor e liberada no estoque!'
          : 'Peça marcada como devolvida e descontada do valor faturado!'
        : 'Peça marcada como vendida/faturada!'
    );
  };

  // Delete order from Consultora Dashboard (libera peças ao excluir o pedido se não estiverem em outro pedido ativo)
  const handleDeleteOrder = (orderId: string, restoreStock: boolean = true) => {
    const orderToDelete = orders.find((o) => o.id === orderId);

    const updatedOrders = orders.filter((o) => o.id !== orderId);
    setOrders(updatedOrders);
    localStorage.setItem(getOrdersStorageKey(activeStoreId), JSON.stringify(updatedOrders));

    if (restoreStock && orderToDelete) {
      const remainingOrderItemIds = new Set<string>();
      updatedOrders.forEach((ord) => {
        ord.items?.forEach((it) => {
          if (it?.product?.id && it.resolution !== 'devolvida') {
            remainingOrderItemIds.add(String(it.product.id).trim());
          }
        });
      });

      const idsToRelease = Array.from(
        new Set(
          orderToDelete.items
            .map((it) => String(it.product.id).trim())
            .filter((id) => id && !remainingOrderItemIds.has(id))
        )
      );

      if (idsToRelease.length > 0) {
        const releaseSet = new Set(idsToRelease);
        clearManualReservedIds(idsToRelease, activeStoreId);
        setProducts((prevProducts) => {
          const updated = prevProducts.map((p) =>
            releaseSet.has(String(p.id).trim())
              ? { ...p, storeId: activeStoreId, inStock: true }
              : p
          );
          saveStoredProducts(updated, activeStoreId);
          return updated;
        });
        if (isSupabaseConfigured()) {
          setProductsStockBatchInSupabase(idsToRelease, true, activeStoreId);
        }
      }
    }

    if (isSupabaseConfigured()) {
      deleteMalaOrderFromSupabase(orderId, activeStoreId).then((ok) => {
        if (ok) {
          showToast(`Mala #${orderId} excluída do banco de dados com sucesso!`);
        } else {
          showToast(`Mala #${orderId} excluída com sucesso!`);
        }
      });
    } else {
      showToast(`Mala #${orderId} excluída com sucesso!`);
    }
  };

  // Liberação explícita de peças da mala de volta ao estoque (exige status 'devolvida')
  const handleReleaseOrderProducts = async (
    orderId: string
  ): Promise<{ success: boolean; releasedCount: number; message: string }> => {
    const targetOrder = orders.find((o) => o.id === orderId);
    if (!targetOrder) {
      const message = 'Pedido de mala não encontrado.';
      showToast(message);
      return { success: false, releasedCount: 0, message };
    }

    if (targetOrder.status !== 'devolvida') {
      const message = 'Validação: Só é possível liberar as peças no estoque quando o pedido estiver com o status "Devolvida".';
      showToast(message);
      return { success: false, releasedCount: 0, message };
    }

    const orderItemIds = new Set(targetOrder.items.map((it) => String(it.product.id).trim()));
    if (orderItemIds.size === 0) {
      const message = 'Esta mala não possui peças vinculadas para liberar.';
      showToast(message);
      return { success: false, releasedCount: 0, message };
    }

    let releasedCount = 0;
    const currentList = getStoredProducts(activeStoreId);
    const baseList = currentList.length > 0 ? currentList : products;

    const updatedProducts = baseList.map((p) => {
      if (orderItemIds.has(String(p.id).trim())) {
        if (p.inStock === false) {
          releasedCount++;
        }
        return { ...p, storeId: activeStoreId, inStock: true };
      }
      return p;
    });

    clearManualReservedIds(Array.from(orderItemIds), activeStoreId);
    saveStoredProducts(updatedProducts, activeStoreId);
    setProducts(updatedProducts);

    // Atualiza também o snapshot dos itens no pedido local para refletir que já estão disponíveis
    setOrders((prev) => {
      const next = prev.map((ord) =>
        ord.id === orderId
          ? {
              ...ord,
              items: ord.items.map((it) => ({
                ...it,
                product: { ...it.product, inStock: true },
              })),
            }
          : ord
      );
      localStorage.setItem(getOrdersStorageKey(activeStoreId), JSON.stringify(next));
      return next;
    });

    if (isSupabaseConfigured()) {
      const ok = await setProductsStockBatchInSupabase(Array.from(orderItemIds), true, activeStoreId);
      if (!ok) {
        const message = 'Peças liberadas localmente, mas houve falha ao sincronizar com o banco na nuvem.';
        showToast(message);
        return { success: false, releasedCount, message };
      }
    }

    const message =
      releasedCount > 0
        ? `${releasedCount} ${releasedCount === 1 ? 'peça da mala' : 'peças da mala'} #${orderId} ${releasedCount === 1 ? 'foi liberada' : 'foram liberadas'} de volta no estoque!`
        : `Todas as peças da mala #${orderId} já estão liberadas e disponíveis no estoque!`;
    showToast(message);
    return { success: true, releasedCount, message };
  };

  // Libera peças que ficaram marcadas como reservadas/indisponíveis sem nenhum pedido vinculado
  const handleReleaseOrphanedProducts = async (productIds: string[]) => {
    const cleanIds = Array.from(new Set(productIds.map((id) => String(id).trim()).filter(Boolean)));
    if (cleanIds.length === 0) return;

    const releaseSet = new Set(cleanIds);
    clearManualReservedIds(cleanIds, activeStoreId);

    setProducts((prevProducts) => {
      const updated = prevProducts.map((p) =>
        releaseSet.has(String(p.id).trim())
          ? { ...p, storeId: activeStoreId, inStock: true }
          : p
      );
      saveStoredProducts(updated, activeStoreId);
      return updated;
    });

    if (isSupabaseConfigured()) {
      const ok = await setProductsStockBatchInSupabase(cleanIds, true, activeStoreId);
      if (ok) {
        showToast(`${cleanIds.length} ${cleanIds.length === 1 ? 'peça liberada' : 'peças liberadas'} de volta para o catálogo!`);
      } else {
        showToast('Peças liberadas localmente; verifique a conexão com o banco de dados.');
      }
    } else {
      showToast(`${cleanIds.length} ${cleanIds.length === 1 ? 'peça liberada' : 'peças liberadas'} de volta para o catálogo!`);
    }
  };

  // Handlers for updating photos, descriptions, and values across the active store
  const handleUpdateProduct = (updated: Product) => {
    const scopedProduct: Product = { ...updated, storeId: activeStoreId };
    setManualReservedId(scopedProduct.id, scopedProduct.inStock === false, activeStoreId);
    const next = updateStoredProduct(scopedProduct, activeStoreId);
    setProducts(next);
    // Also update malaItems if the modified item is in the user's bag
    setMalaItems((prev) =>
      prev.map((item) => (item.product.id === scopedProduct.id ? { ...item, product: scopedProduct } : item))
    );
    if (isSupabaseConfigured()) {
      upsertProductInSupabase(scopedProduct, activeStoreId).then((saved) => {
        if (saved) {
          showToast(`"${scopedProduct.name}" atualizado e sincronizado no Supabase!`);
        } else {
          showToast(`"${scopedProduct.name}" foi atualizado localmente.`);
        }
      });
    } else {
      showToast(`"${scopedProduct.name}" foi atualizado com sucesso!`);
    }
  };

  const handleAddProduct = (newProd: Product) => {
    const uniqueId =
      newProd.id && !newProd.id.startsWith('prod-custom-')
        ? newProd.id
        : `prod-${activeStoreId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const scopedProduct: Product = { ...newProd, id: uniqueId, storeId: activeStoreId };
    const next = addStoredProduct(scopedProduct, activeStoreId);
    setProducts(next);
    if (isSupabaseConfigured()) {
      upsertProductInSupabase(scopedProduct, activeStoreId).then((saved) => {
        if (saved) {
          showToast(`"${scopedProduct.name}" adicionado e salvo na nuvem Supabase!`);
        } else {
          showToast(`"${scopedProduct.name}" foi adicionado localmente. Verifique se o Script SQL foi executado no Supabase.`);
        }
      });
    } else {
      showToast(`"${scopedProduct.name}" foi adicionado ao catálogo!`);
    }
  };

  const handleDeleteProduct = (productId: string) => {
    const cleanId = String(productId).trim();
    const next = deleteStoredProduct(cleanId, activeStoreId);
    setProducts(next);
    setMalaItems((prev) => prev.filter((item) => String(item.product.id).trim() !== cleanId));
    if (storeEditProduct && String(storeEditProduct.id).trim() === cleanId) {
      setStoreEditProduct(null);
      setIsStoreEditModalOpen(false);
    }
    if (isSupabaseConfigured()) {
      deleteProductFromSupabase(cleanId, activeStoreId).then((del) => {
        if (del) {
          showToast('Peça excluída do catálogo e do banco de dados.');
        } else {
          showToast('Atenção: peça removida localmente, mas houve falha ao excluir no banco de dados.');
        }
      });
    } else {
      showToast('Peça excluída do catálogo com sucesso.');
    }
  };

  // Atualiza catálogo local, pedidos e mala ao trocar de loja
  useEffect(() => {
    setProducts(getStoredProducts(activeStoreId));
    setOrders(loadStoredOrders(activeStoreId));
    setMalaItems([]);
    setSelectedCategory('Todas');
    setSelectedStyle('Todos');
    setSearchQuery('');
  }, [activeStoreId]);

  // Sincroniza em tempo real o catálogo de produtos e atualizações de página da loja ativa
  useEffect(() => {
    const expectedStorageKey = getProductsCatalogStorageKey(activeStoreId);
    const handleProductsUpdated = (e: Event) => {
      if (typeof StorageEvent !== 'undefined' && e instanceof StorageEvent) {
        // Ignora alterações de outras chaves ou remoção por limite de cota do localStorage
        if (e.key !== expectedStorageKey || !e.newValue) {
          return;
        }
        setProducts(getStoredProducts(activeStoreId));
        return;
      }

      const customEvent = e as CustomEvent<{ storeId?: string; products?: Product[] } | Product[]>;
      if (customEvent.detail && !Array.isArray(customEvent.detail) && customEvent.detail.storeId) {
        if (customEvent.detail.storeId === activeStoreId && Array.isArray(customEvent.detail.products)) {
          setProducts(customEvent.detail.products);
        }
      } else {
        setProducts(getStoredProducts(activeStoreId));
      }
    };
    window.addEventListener('jb_products_updated', handleProductsUpdated);
    window.addEventListener('storage', handleProductsUpdated);
    return () => {
      window.removeEventListener('jb_products_updated', handleProductsUpdated);
      window.removeEventListener('storage', handleProductsUpdated);
    };
  }, [activeStoreId]);

  // Carrega catálogo, pedidos e promoções da nuvem Supabase ao iniciar ou mudar de loja
  useEffect(() => {
    if (!hasLoadedCloudStores) return;

    let isCancelled = false;

    const initCloud = async () => {
      if (isSupabaseConfigured()) {
        if (!isCancelled) {
          setIsLoadingCloudCatalog(true);
        }
        try {
          const [cloudProducts, cloudOrders, cloudPromo] = await Promise.all([
            fetchProductsFromSupabase(activeStoreId),
            fetchMalaOrdersFromSupabase(activeStoreId),
            fetchSpecialPromotionFromSupabase(),
          ]);

          if (!isCancelled) {
            if (cloudOrders !== null) {
              setOrders(cloudOrders);
              localStorage.setItem(getOrdersStorageKey(activeStoreId), JSON.stringify(cloudOrders));
            }

            if (cloudProducts !== null) {
              const deletedIds = getDeletedProductIds(activeStoreId);
              const filtered = cloudProducts.filter((p) => !deletedIds.has(String(p.id).trim()));

              if (cloudOrders !== null) {
                const { products: reconciled, releasedIds } = reconcileOrphanedReservedProducts(
                  filtered,
                  cloudOrders,
                  activeStoreId
                );
                saveCloudProducts(reconciled, activeStoreId);
                setProducts(reconciled);
                if (releasedIds.length > 0) {
                  setProductsStockBatchInSupabase(releasedIds, true, activeStoreId);
                }
              } else {
                saveCloudProducts(filtered, activeStoreId);
                setProducts(filtered);
              }
            }

            // 3. Promoções e Datas Especiais (mantendo janela de campanhas desativada)
            if (cloudPromo) {
              const disabledPromo: SpecialDatePromotion = cloudPromo.isActive
                ? { ...cloudPromo, isActive: false }
                : cloudPromo;
              setSpecialCampaign(disabledPromo);
              saveStoredSpecialPromotion(disabledPromo);
              if (cloudPromo.isActive) {
                upsertSpecialPromotionInSupabase(disabledPromo);
              }
            }
          }
        } catch (err) {
          console.warn('Erro ao carregar dados do Supabase na inicialização:', err);
        } finally {
          if (!isCancelled) {
            setIsLoadingCloudCatalog(false);
          }
        }
      } else {
        const localProducts = getStoredProducts(activeStoreId);
        const localOrders = loadStoredOrders(activeStoreId);
        const { products: reconciled, releasedIds } = reconcileOrphanedReservedProducts(
          localProducts,
          localOrders,
          activeStoreId
        );
        if (releasedIds.length > 0) {
          saveStoredProducts(reconciled, activeStoreId);
          setProducts(reconciled);
        }
        setIsLoadingCloudCatalog(false);
      }
    };

    initCloud();

    // Inscreve-se para atualizações em tempo real da loja ativa
    let unsubProducts: (() => void) | null = null;
    let unsubOrders: (() => void) | null = null;
    let unsubPromo: (() => void) | null = null;

    if (isSupabaseConfigured()) {
      unsubProducts = subscribeToProductsRealtime(() => {
        fetchProductsFromSupabase(activeStoreId).then((latest) => {
          if (!isCancelled && latest !== null) {
            const deletedIds = getDeletedProductIds(activeStoreId);
            const filtered = latest.filter((p) => !deletedIds.has(String(p.id).trim()));
            saveCloudProducts(filtered, activeStoreId);
            setProducts(filtered);
          }
        });
      }, activeStoreId);

      unsubOrders = subscribeToOrdersRealtime(() => {
        fetchMalaOrdersFromSupabase(activeStoreId).then((latestOrders) => {
          if (!isCancelled && latestOrders !== null) {
            setOrders(latestOrders);
            localStorage.setItem(getOrdersStorageKey(activeStoreId), JSON.stringify(latestOrders));
          }
        });
      }, activeStoreId);

      unsubPromo = subscribeToPromotionsRealtime(() => {
        fetchSpecialPromotionFromSupabase().then((latestPromo) => {
          if (!isCancelled && latestPromo) {
            setSpecialCampaign(latestPromo);
            saveStoredSpecialPromotion(latestPromo);
          }
        });
      });
    }

    const handleConfigChange = () => {
      initCloud();
    };
    window.addEventListener('jb_supabase_config_updated', handleConfigChange);

    return () => {
      isCancelled = true;
      if (unsubProducts) unsubProducts();
      if (unsubOrders) unsubOrders();
      if (unsubPromo) unsubPromo();
      window.removeEventListener('jb_supabase_config_updated', handleConfigChange);
    };
  }, [activeStoreId, hasLoadedCloudStores]);

  // Ao sair do painel ('dashboard' -> 'store'), garante ressincronização silenciosa da vitrine com o Supabase
  useEffect(() => {
    const wasInDashboard = prevViewRef.current === 'dashboard';
    prevViewRef.current = activeView;

    if (!wasInDashboard || activeView !== 'store' || !hasLoadedCloudStores || !isSupabaseConfigured()) {
      return;
    }

    let isCancelled = false;
    fetchProductsFromSupabase(activeStoreId)
      .then((latest) => {
        if (!isCancelled && latest !== null) {
          const deletedIds = getDeletedProductIds(activeStoreId);
          const filtered = latest.filter((p) => !deletedIds.has(String(p.id).trim()));
          saveCloudProducts(filtered, activeStoreId);
          setProducts(filtered);
        }
      })
      .catch(() => {
        // mantém os dados em memória em caso de oscilação de rede
      });

    return () => {
      isCancelled = true;
    };
  }, [activeView, activeStoreId, hasLoadedCloudStores]);

  const handleProductsUpdatedFromCloud = (cloudProducts: Product[]) => {
    const deletedIds = getDeletedProductIds(activeStoreId);
    const filtered = cloudProducts.filter((p) => !deletedIds.has(String(p.id).trim()));
    saveCloudProducts(filtered, activeStoreId);
    setProducts(filtered);
  };

  const handleOpenStoreEdit = (product: Product) => {
    setStoreEditProduct(product);
    setIsStoreEditModalOpen(true);
  };

  // Inicia suavemente no topo sem saltos bruscos ou tela branca
  useEffect(() => {
    if (activeView === 'store') {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  }, [activeView]);

  // Filter products
  const categories = ['Todas', 'Promoções', 'Bolsas', 'Carteiras', 'Vestidos', 'Blazers & Alfaiataria', 'Camisas & Blusas', 'Calças & Shorts', 'Conjuntos & Tricot', 'Casacos'];
  const styles = ['Todos', 'Alfaiataria Sofisticada', 'Casual Elegante', 'Romântica & Fluida', 'Moderna & Minimalista', 'Festiva & Noite'];

  const filteredProducts = useMemo(() => {
    let list = products.filter((product) => {
      // Search query filter (Nome, Descrição, Tecido, Cor, Categoria)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = product.name.toLowerCase().includes(q);
        const matchDesc = product.description.toLowerCase().includes(q);
        const matchFabric = product.fabric.toLowerCase().includes(q);
        const matchColor = product.color.toLowerCase().includes(q);
        const matchCat = product.category.toLowerCase().includes(q);
        if (!matchName && !matchDesc && !matchFabric && !matchColor && !matchCat) {
          return false;
        }
      }

      // Category filter
      if (selectedCategory !== 'Todas') {
        if (selectedCategory === 'Promoções') {
          const isPromo = product.isPromotion || (product.originalPrice && product.originalPrice > product.price);
          if (!isPromo) return false;
        } else if (selectedCategory === 'Bolsas') {
          const isBag = product.category.toLowerCase().includes('bolsa') || product.name.toLowerCase().includes('bolsa');
          if (!isBag) return false;
        } else if (selectedCategory === 'Carteiras') {
          const isWallet = product.category.toLowerCase().includes('carteira') || product.name.toLowerCase().includes('carteira');
          if (!isWallet) return false;
        } else if (product.category !== selectedCategory) {
          return false;
        }
      }

      // Style filter
      if (selectedStyle !== 'Todos') {
        if (!product.styleKeywords?.includes(selectedStyle)) {
          return false;
        }
      }

      // Price filter
      if (priceRange === 'under250' && product.price > 250) return false;
      if (priceRange === '250to450' && (product.price <= 250 || product.price > 450)) return false;
      if (priceRange === 'above450' && product.price <= 450) return false;

      return true;
    });

    // Sorting
    if (sortBy === 'price-asc') {
      list = [...list].sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-desc') {
      list = [...list].sort((a, b) => b.price - a.price);
    } else if (sortBy === 'name-asc') {
      list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    }

    return list;
  }, [products, searchQuery, selectedCategory, selectedStyle, priceRange, sortBy]);

  const hasActiveFilters = 
    searchQuery.trim() !== '' || 
    selectedCategory !== 'Todas' || 
    selectedStyle !== 'Todos' || 
    priceRange !== 'all' || 
    sortBy !== 'featured';

  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('Todas');
    setSelectedStyle('Todos');
    setPriceRange('all');
    setSortBy('featured');
  };

  const isMalaFull = malaItems.length >= (currentStore.maxMalaItems || MAX_MALA_ITEMS);

  return (
    <div className="min-h-screen bg-[#FAF9F5] text-stone-900 flex flex-col font-sans overflow-x-hidden w-full max-w-full">
      {/* Top Header */}
      <Header
        malaItems={malaItems}
        onOpenMala={() => setIsMalaOpen(true)}
        activeView={activeView}
        setActiveView={(view) => {
          if (view === 'store' && activeView === 'dashboard') {
            handleLogoutSeller();
          } else {
            setActiveView(view);
          }
        }}
        onOpenSellerAuth={handleOpenSellerArea}
        isSellerAuthenticated={isSellerAuthenticated}
        addedToastMessage={addedToastMessage}
        onNavigateToStore={handleNavigateToStore}
        onScrollToPromotions={handleScrollToPromotions}
      />

      {activeView === 'dashboard' ? (
        /* Área da Vendedora Josy (Protegida por Senha / PIN) */
        <ConsultoraDashboard
          orders={orders}
          onUpdateOrderStatus={handleUpdateOrderStatus}
          onToggleOrderItemResolution={handleToggleOrderItemResolution}
          onDeleteOrder={handleDeleteOrder}
          onReleaseOrderProducts={handleReleaseOrderProducts}
          onReleaseOrphanedProducts={handleReleaseOrphanedProducts}
          onReturnToStore={() => {
            window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
            handleLogoutSeller();
            handleNavigateToStore('Todas');
          }}
          onCreateOrderByStylist={(newOrder) => {
            const scopedOrder: MalaOrder = { ...newOrder, storeId: activeStoreId };
            setOrders((prev) => {
              const exists = prev.some((o) => o.id === scopedOrder.id);
              const next = exists
                ? prev.map((o) => (o.id === scopedOrder.id ? scopedOrder : o))
                : [scopedOrder, ...prev];
              localStorage.setItem(getOrdersStorageKey(activeStoreId), JSON.stringify(next));
              return next;
            });
            if (isSupabaseConfigured()) {
              saveMalaOrderInSupabase(scopedOrder, activeStoreId);
            }
            const reservedIds = new Set(scopedOrder.items.map((item) => String(item.product.id).trim()));
            if (reservedIds.size > 0) {
              clearManualReservedIds(Array.from(reservedIds), activeStoreId);
              setProducts((prevProducts) => {
                const updated = prevProducts.map((p) =>
                  reservedIds.has(String(p.id).trim())
                    ? { ...p, storeId: activeStoreId, inStock: false }
                    : p
                );
                saveStoredProducts(updated, activeStoreId);
                return updated;
              });
              if (isSupabaseConfigured()) {
                setProductsStockBatchInSupabase(Array.from(reservedIds), false, activeStoreId);
              }
            }
          }}
          onLogout={handleLogoutSeller}
          currentPin={currentStore.pin || DEFAULT_STORE_PIN}
          onUpdatePin={handleUpdatePin}
          products={products}
          onUpdateProduct={handleUpdateProduct}
          onAddProduct={handleAddProduct}
          onDeleteProduct={handleDeleteProduct}
          specialCampaign={specialCampaign}
          onSaveSpecialCampaign={handleSaveSpecialCampaign}
          onTestLiveSpecialModal={handleTestLiveSpecialModal}
          onProductsUpdatedFromCloud={handleProductsUpdatedFromCloud}
          onShowToast={showToast}
          authRole={effectiveAuthRole}
          onUpdateMasterAdminPin={isSuperAdmin ? handleUpdateMasterAdminPin : undefined}
        />
      ) : (
        /* Boutique Customer Storefront View */
        <main className="flex-1 w-full max-w-full overflow-x-hidden">
          {/* 1 - SEÇÃO COM TODAS AS FOTOS DAS PEÇAS E ACESSÓRIOS */}
          <section id="fotos-pecas" className="pt-6 sm:pt-8 pb-14 max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-28">
            {/* Vitrine de Peças & Bolsas com Fotos e Filtros */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#F0D5DD] shadow-2xs space-y-4 mb-8">
              {/* Linha 1: Input de Busca + Faixa de Preço + Ordenação */}
              <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
                {/* Search Input */}
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar bolsas, blazers, vestidos, sedas, cores ou tecidos..."
                    className="w-full pl-9 pr-9 py-2.5 bg-[#FAF6F7] border border-[#F0D5DD] rounded-xl text-xs sm:text-sm text-[#181316] placeholder:text-[#8C7A82] focus:outline-none focus:border-[#B84E67] focus:bg-white transition-all"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 p-1 cursor-pointer"
                      aria-label="Limpar busca"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Filtro de Faixa de Preço */}
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#7A6B73] font-medium shrink-0 hidden lg:inline">Faixa de Preço:</span>
                  <select
                    value={priceRange}
                    onChange={(e) => setPriceRange(e.target.value as any)}
                    className="px-3 py-2.5 bg-[#FAF6F7] border border-[#F0D5DD] rounded-xl text-xs text-[#181316] font-medium focus:outline-none focus:border-[#B84E67] cursor-pointer"
                  >
                    <option value="all">Todos os Preços</option>
                    <option value="under250">Até R$ 250,00</option>
                    <option value="250to450">R$ 250 a R$ 450,00</option>
                    <option value="above450">Acima de R$ 450,00</option>
                  </select>
                </div>

                {/* Ordenação */}
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#7A6B73] font-medium shrink-0 hidden lg:inline">Ordenar:</span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                    className="px-3 py-2.5 bg-[#FAF6F7] border border-[#F0D5DD] rounded-xl text-xs text-[#181316] font-medium focus:outline-none focus:border-[#B84E67] cursor-pointer"
                  >
                    <option value="featured">Destaques & Curadoria</option>
                    <option value="price-asc">Menor Preço (R$)</option>
                    <option value="price-desc">Maior Preço (R$)</option>
                    <option value="name-asc">Nome (A-Z)</option>
                  </select>
                </div>
              </div>

              {/* Linha 2: Categorias */}
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pb-1 pt-1 border-t border-[#F7E8EC]">
                <span className="text-xs font-semibold text-stone-500 mr-1 shrink-0 flex items-center gap-1">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#B84E67]" />
                  Categorias:
                </span>
                {categories.map((cat) => {
                  const isPromoCat = cat === 'Promoções';
                  const isSelected = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`text-xs px-3.5 py-1.5 rounded-full transition-all shrink-0 cursor-pointer flex items-center gap-1.5 ${
                        isPromoCat
                          ? isSelected
                            ? 'bg-gradient-to-r from-[#E11D48] to-[#9F1239] text-white font-black shadow-sm ring-2 ring-[#FFE4E6]'
                            : 'bg-[#FFF1F2] text-[#E11D48] border border-[#FECDD3] hover:bg-[#FFE4E6] font-bold'
                          : isSelected
                            ? 'bg-[#181316] text-[#F5BAC7] font-semibold shadow-2xs'
                            : 'bg-white text-[#5A4D54] border border-[#F0D5DD] hover:bg-[#FAF6F7]'
                      }`}
                    >
                      {isPromoCat && <Flame className="w-3.5 h-3.5 text-amber-300 fill-amber-300 animate-pulse" />}
                      <span>{cat}</span>
                    </button>
                  );
                })}
              </div>

              {/* Linha 3: Estilos + Contador de Resultados + Botão Limpar */}
              <div className="flex items-center justify-between flex-wrap gap-2 text-xs pt-1">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pb-1">
                  <span className="text-xs text-stone-400 mr-1 shrink-0">Estilos:</span>
                  {styles.map((st) => (
                    <button
                      key={st}
                      onClick={() => setSelectedStyle(st)}
                      className={`text-xs px-3 py-1 rounded-md transition-colors shrink-0 cursor-pointer ${
                        selectedStyle === st
                          ? 'bg-[#FDF2F4] text-[#B84E67] font-semibold border border-[#F2DEE4]'
                          : 'text-stone-500 hover:text-stone-900'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-3 ml-auto">
                  <span className="text-xs text-[#7A6B73]">
                    <strong className="text-[#181316]">{filteredProducts.length}</strong> de {products.length} peças encontradas
                  </span>

                  {hasActiveFilters && (
                    <button
                      onClick={handleClearFilters}
                      className="text-xs text-[#B84E67] hover:text-[#9C384E] flex items-center gap-1 font-semibold underline cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Limpar Filtros</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Product Grid (Vitrine de fotos das peças e bolsas - 5 produtos por linha) */}
            <div id="vitrine-pecas-grid" className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4 lg:gap-4.5 scroll-mt-28">
              {filteredProducts.map((product) => {
                const isInMala = malaItems.some((item) => item.product.id === product.id);

                return (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isInMala={isInMala}
                    isSold={soldProductIds.has(String(product.id).trim())}
                    onAddToMala={handleAddToMala}
                    onRemoveFromMala={handleRemoveFromMala}
                    onOpenQuickView={(prod: Product) => setQuickViewProduct(prod)}
                    isMalaFull={isMalaFull}
                    onEditProduct={undefined}
                  />
                );
              })}
            </div>

            {filteredProducts.length === 0 && (
              <div className="text-center py-16 bg-white rounded-2xl border border-[#F0D5DD] p-8 shadow-2xs">
                {products.length === 0 ? (
                  isLoadingCloudCatalog ? (
                    <>
                      <p className="text-sm text-stone-700 font-medium">
                        Carregando catálogo oficial de {currentStore.name}...
                      </p>
                      <p className="text-xs text-stone-400 mt-1">
                        Sincronizando peças diretamente com o banco de dados.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-sm text-stone-700 font-medium">
                        Nenhuma peça cadastrada ainda em {currentStore.name}.
                      </p>
                      <p className="text-xs text-stone-400 mt-1">
                        Acesse a Área da Vendedora no topo para cadastrar os produtos exclusivos desta loja.
                      </p>
                    </>
                  )
                ) : (
                  <>
                    <p className="text-sm text-stone-700 font-medium">
                      Nenhuma peça ou bolsa encontrada para os filtros selecionados.
                    </p>
                    <p className="text-xs text-stone-400 mt-1">
                      Tente alterar os termos de busca, categoria ou faixa de preço.
                    </p>
                    <button
                      onClick={handleClearFilters}
                      className="mt-4 px-4 py-2.5 bg-[#181316] text-[#FAF6F7] rounded-xl text-xs font-semibold hover:bg-[#2A2025] transition-colors cursor-pointer inline-flex items-center gap-2 shadow-xs"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-[#F5BAC7]" />
                      <span>Restaurar todas as peças da coleção</span>
                    </button>
                  </>
                )}
              </div>
            )}

            {/* Mala Bottom Callout */}
            {malaItems.length > 0 && (
              <div className="mt-12 p-6 md:p-8 rounded-2xl bg-[#141113] text-white flex flex-col sm:flex-row items-center justify-between gap-6 shadow-md border border-[#F2BAC7]/35">
                <div>
                  <span className="text-xs uppercase tracking-wider text-[#F5BAC7] font-semibold block">
                    Provador em Casa · {currentStore.name}
                  </span>
                  <h3 className="font-editorial text-2xl sm:text-3xl font-medium mt-1">
                    Pronta para receber seus {malaItems.length} itens no conforto do seu closet?
                  </h3>
                  <p className="text-xs text-[#BFA8B1] mt-1.5 max-w-lg">
                    Entregamos na sua porta ou deixamos pronto para retirada no balcão da loja. Você experimenta no seu próprio espelho por {currentStore.trialHours || 48} horas!
                  </p>
                </div>
                <button
                  onClick={() => setIsAgendamentoOpen(true)}
                  className="px-6 py-3.5 bg-[#F5BAC7] text-[#141113] rounded-xl font-semibold text-xs sm:text-sm hover:bg-[#F2A3B4] transition-colors whitespace-nowrap cursor-pointer flex items-center gap-2 shadow-xs"
                >
                  <span>Agendar Minha Mala</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </section>

          {/* 2 - PROMOÇÕES JUNTAMENTE COM AS PEÇAS EM PROMOÇÕES */}
          {/* Seção Promoções & Produtos Especiais (Cor em destaque) - Posicionada em destaque no topo da vitrine */}
          <PromotionsSection
            products={products}
            soldProductIds={soldProductIds}
            onOpenQuickView={(prod) => setQuickViewProduct(prod)}
            onAddToMala={(prod, size) => handleAddToMala(prod, size || 'M')}
            isInMala={(id) => malaItems.some((it) => it.product.id === id)}
            onViewAllProducts={() => handleNavigateToStore('Todas')}
          />

          {/* 3 - SEÇÃO DAS INFORMAÇÕES ONDE CONSTA COLEÇÃO JÔ BOLSAS GLAMOUR */}
          {/* Catalog Section: 15 Fictional Women's Garments */}
          <section id="colecao" className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-28">
            
            {/* Catalog Section Header with Showroom Photo alongside text */}
            <div className="bg-gradient-to-br from-[#FFF9FA] via-[#FAF4F6] to-white rounded-3xl p-6 sm:p-10 lg:p-12 border border-[#F2DEE4] shadow-sm mb-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-7 space-y-5 sm:space-y-6 flex flex-col justify-center">
                <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-[#B84E67] font-semibold">
                  <span className="w-2 h-2 rounded-full bg-[#E594A7] animate-pulse" />
                  <span>Bolsas & Peças Exclusivas · Pronta Entrega ou Provador 48h</span>
                </div>

                <h2 className="font-editorial text-4xl sm:text-5xl lg:text-6xl text-[#181316] font-medium leading-[1.12] tracking-tight">
                  Coleção {currentStore.name}
                </h2>

                <div className="space-y-3">
                  <p className="text-base sm:text-lg lg:text-xl text-[#4A3E44] font-normal leading-relaxed">
                    Peças exclusivas, qualidade e beleza em cada detalhe. Descubra uma moda feminina que valoriza sua personalidade e transforma cada escolha em um momento especial.
                  </p>
                  <p className="text-base sm:text-lg lg:text-xl text-[#B84E67] font-medium leading-relaxed">
                    Explore nossa coleção e encontre seus novos favoritos!
                  </p>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-[#B84E67] text-xs sm:text-sm font-semibold border border-[#F2BAC7]/70 shadow-2xs">
                    ✦ Showroom Físico {currentStore.name}
                  </span>
                  <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-[#5A4D54] text-xs sm:text-sm font-medium border border-[#E8D4DC] shadow-2xs">
                    Curadoria {currentStore.consultantName || 'Exclusiva'} · Acervo Completo
                  </span>
                </div>
              </div>

              {/* Showroom entrance photo alongside the text */}
              <div className="lg:col-span-5">
                <div className="relative rounded-2xl overflow-hidden border border-[#F0D5DD] shadow-md bg-stone-900 aspect-[3/4] sm:aspect-[4/3] lg:aspect-[3/4] group select-none">
                  <img
                    src={currentStore.collectionImageUrl || '/images/foto_principal_jo_bolsas.jpg'}
                    alt={`Showroom ${currentStore.name} com porta nobre e provador`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-102"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#141113]/70 to-transparent pointer-events-none" />
                  <div className="absolute bottom-3 left-4 right-4 text-white">
                    <div className="text-[11px] uppercase tracking-wider text-[#F5BAC7] font-semibold flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#F5BAC7] animate-pulse" />
                      <span>{currentStore.name}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 2 Opções de Experiência: 1) Venda Direta WhatsApp & 2) Mala Provador Digital */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 mb-8">
              {/* Opção 1: Venda Direta WhatsApp */}
              <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-[#F5FBF6] to-white border border-[#CDEED5] flex flex-col justify-between shadow-2xs">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[11px] font-bold tracking-wider uppercase text-[#0d6832] flex items-center gap-1.5">
                      <WhatsAppIcon className="w-4 h-4 text-[#25D366]" />
                      Venda Direta · Envio ou Balcão
                    </span>
                    <span className="text-[11px] font-bold text-[#0d6832] bg-[#E3F9E9] px-2.5 py-0.5 rounded-full border border-[#B7F0C7]">
                      {getStoreWhatsAppDisplay(currentStore)}
                    </span>
                  </div>
                  <h3 className="font-editorial text-xl sm:text-2xl font-medium text-[#181316]">
                    Compre na hora direto no WhatsApp
                  </h3>
                  <p className="text-xs sm:text-sm text-[#4A5D50] mt-1.5 leading-relaxed">
                    <span className="block mb-1">
                      Atendimento direto com {currentStore.consultantName || 'nossa consultora'} para entrega rápida ou retirada no balcão!
                    </span>
                    É rápido, prático e seguro! Tire suas dúvidas, receba fotos e detalhes das peças, escolha a sua favorita e finalize sua compra direto pelo WhatsApp!
                  </p>
                </div>
                <div className="pt-3.5 mt-3.5 border-t border-[#DDF4E4] flex items-center justify-between text-xs text-[#2F523B]">
                  <span>Parcelamento em até 3x sem juros ou à vista</span>
                  <a
                    href={`https://wa.me/${getStoreWhatsAppPhone(currentStore)}?text=${encodeURIComponent(`Olá ${currentStore.name}! Gostaria de informações sobre os seus produtos`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#0d6832] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>Falar no WhatsApp</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              {/* Opção 2: Mala Provador em Casa 48h (Sem foto miniatura, limpo e simétrico) */}
              <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-[#FFF8FA] to-white border border-[#F2DEE4] flex flex-col justify-between shadow-2xs">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[11px] font-bold tracking-wider uppercase text-[#B84E67] flex items-center gap-1.5">
                      <ShoppingBag className="w-4 h-4 text-[#B84E67]" />
                      Provador em Casa · Mala 48 Horas
                    </span>
                    <span className="text-[11px] font-bold text-[#B84E67] bg-[#FDF2F4] px-2.5 py-0.5 rounded-full border border-[#F2DEE4]">
                      Até {MAX_MALA_ITEMS} peças
                    </span>
                  </div>
                  <h3 className="font-editorial text-xl sm:text-2xl font-medium text-[#181316]">
                    Experimente no conforto do seu closet
                  </h3>
                  <p className="text-xs sm:text-sm text-[#5A4D54] mt-1.5 leading-relaxed">
                    <span className="block mb-1">
                      Prove tudo no seu espelho com tranquilidade e estilo!
                    </span>
                    Escolha até 15 bolsas e roupas com <strong className="text-[#B84E67]">"Experimentar na Mala"</strong>. Enviamos tamanhos reservas, você prova por 48h e só paga o que amar!
                  </p>
                </div>

                <div className="pt-3.5 mt-3.5 border-t border-[#F8E2E8] flex items-center justify-between text-xs text-[#7A5B66]">
                  <span>{malaItems.length} de {MAX_MALA_ITEMS} peças na sua mala atual</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={scrollToProductPhotos}
                      className="font-medium text-[#7A6B73] hover:text-[#B84E67] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <span>Escolher Peças na Coleção</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    {malaItems.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setIsMalaOpen(true)}
                        className="font-semibold text-[#B84E67] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <span>Ver Minha Mala</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 4 - SEÇÃO DAS INFORMAÇÕES DO PROVADOR ("COMO FUNCIONA O PROVADOR") */}
          <section id="provador-info" className="scroll-mt-28 mt-6">
            {/* How it works 4-step Section */}
            <HowItWorks
              onExploreCatalog={scrollToProductPhotos}
            />
          </section>


        </main>
      )}

      {/* Floating Mala Action Bar (Agendamento Flutuante) */}
      {activeView === 'store' && (
        <>
          <FloatingMalaBar
            malaItems={malaItems}
            onOpenMala={() => setIsMalaOpen(true)}
            onOpenAgendamento={() => setIsAgendamentoOpen(true)}
          />
          <FloatingWhatsAppButton hasActiveMalaItems={malaItems.length > 0} />
          
          {/* Selo flutuante da janela de campanhas desativado */}
        </>
      )}

      {/* Footer */}
      <Footer
        onOpenSellerArea={handleOpenSellerArea}
        onNavigateToStore={() => handleNavigateToStore('Todas')}
        onScrollToPromotions={handleScrollToPromotions}
      />

      {/* Drawers & Modals */}
      <MalaDrawer
        isOpen={isMalaOpen}
        onClose={() => setIsMalaOpen(false)}
        malaItems={malaItems}
        onRemoveItem={handleRemoveFromMala}
        onUpdateSize={handleUpdateSize}
        onToggleSecondarySize={handleToggleSecondarySize}
        onOpenAgendamento={() => {
          setIsMalaOpen(false);
          setIsAgendamentoOpen(true);
        }}
        onExploreCatalog={scrollToProductPhotos}
      />

      {/* Visualização Rápida de Peça / Bolsa */}
      {quickViewProduct && (
        <ProductQuickViewModal
          product={quickViewProduct}
          onClose={() => setQuickViewProduct(null)}
          isInMala={malaItems.some((item) => item.product.id === quickViewProduct.id)}
          isSold={soldProductIds.has(String(quickViewProduct.id).trim())}
          onAddToMala={handleAddToMala}
          onRemoveFromMala={handleRemoveFromMala}
          isMalaFull={isMalaFull}
          onEditProduct={undefined}
        />
      )}

      {/* Agendamento da Mala */}
      {isAgendamentoOpen && (
        <CheckoutAgendamentoModal
          isOpen={isAgendamentoOpen}
          onClose={() => setIsAgendamentoOpen(false)}
          onComplete={handleAgendamentoConcluded}
          malaItems={malaItems}
          curationMode="self"
          onSuccess={handleOrderSuccess}
        />
      )}

      {/* Modal de Autenticação / Senha da Loja ou ADM das Aplicações */}
      {isAuthModalOpen && (
        <SellerAuthModal
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
          onAuthenticated={handleSellerAuthenticated}
          currentPin={currentStore.pin || DEFAULT_STORE_PIN}
          masterAdminPin={masterAdminPin}
        />
      )}

      {/* Modal de Edição de Produto direto da Loja (quando logada como Josy) */}
      {isStoreEditModalOpen && (
        <EditProductModal
          key={storeEditProduct ? storeEditProduct.id : 'store-new'}
          product={storeEditProduct}
          isOpen={isStoreEditModalOpen}
          onClose={() => {
            setIsStoreEditModalOpen(false);
            setStoreEditProduct(null);
          }}
          onSaveProduct={(saved) => {
            handleUpdateProduct(saved);
            setIsStoreEditModalOpen(false);
            setStoreEditProduct(null);
          }}
          onDeleteProduct={(id) => {
            handleDeleteProduct(id);
            setIsStoreEditModalOpen(false);
            setStoreEditProduct(null);
          }}
        />
      )}

      {/* Janela Promocional Flutuante de Datas Especiais (Pop-up Modal) */}
      {isSpecialModalOpen && (
        <PromotionalSpecialModal
          campaign={specialCampaign}
          isOpen={isSpecialModalOpen}
          onClose={handleCloseSpecialModal}
          onExplorePromotions={handleExplorePromotions}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <AppContent />
      </StoreProvider>
    </ErrorBoundary>
  );
}

function getNextSize(size: string): string {
  const letterMap: Record<string, string> = { PP: 'P', P: 'M', M: 'G', G: 'GG', GG: 'G' };
  const numMap: Record<string, string> = { '34': '36', '36': '38', '38': '40', '40': '42', '42': '44', '44': '42' };

  if (letterMap[size]) return letterMap[size];
  if (numMap[size]) return numMap[size];
  return 'M';
}
