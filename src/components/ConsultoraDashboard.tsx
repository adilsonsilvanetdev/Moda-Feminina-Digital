import React, { useState, useMemo, useEffect } from 'react';
import { 
  Package, Clock, CheckCircle2, User, MapPin, Sparkles, MessageCircle, 
  FileText, Send, RefreshCw, ArrowLeft, Plus, ExternalLink, Copy, Store, 
  Search, Trash2, Check, ShoppingBag, Eye, Calendar, Phone, Home, AlertCircle,
  Lock, KeyRound, Pencil, Tag, SlidersHorizontal, Cloud, Database, Shield,
  Image as ImageIcon, BarChart3
} from 'lucide-react';
import { MalaOrder, MalaItem, Product, SpecialDatePromotion, PanelAuthRole } from '../types';
import { MAX_MALA_ITEMS } from '../data/products';
import { 
  buildStylistToClientWhatsAppLink, 
  getStylistOrderPlainText, 
  cleanPhoneNumber 
} from '../utils/whatsappHelper';
import { EditProductModal } from './EditProductModal';
import { SpecialDatesManager } from './SpecialDatesManager';
import { SupabaseSyncManager } from './SupabaseSyncManager';
import { StoreManager } from './StoreManager';
import { StoreSectionImagesModal } from './StoreSectionImagesModal';
import { getStoredSpecialPromotion } from '../utils/specialDatesStorage';
import { isSupabaseConfigured } from '../services/supabaseClient';
import { useStore } from '../contexts/StoreContext';
import { getProductGallery, getProductImageForColor } from '../utils/productGallery';

interface ConsultoraDashboardProps {
  orders: MalaOrder[];
  onUpdateOrderStatus: (orderId: string, newStatus: MalaOrder['status']) => void;
  onToggleOrderItemResolution?: (
    orderId: string,
    productId: string,
    nextResolution: 'vendida' | 'devolvida'
  ) => void;
  onDeleteOrder?: (orderId: string, restoreStock?: boolean) => void;
  onReleaseOrderProducts?: (
    orderId: string
  ) => Promise<{ success: boolean; releasedCount: number; message: string }> | { success: boolean; releasedCount: number; message: string };
  onReleaseOrphanedProducts?: (productIds: string[]) => Promise<void> | void;
  onReturnToStore: () => void;
  onCreateOrderByStylist?: (order: MalaOrder) => void;
  onLogout?: () => void;
  currentPin?: string;
  onUpdatePin?: (newPin: string) => void;
  products?: Product[];
  onUpdateProduct?: (product: Product) => void;
  onAddProduct?: (product: Product) => void;
  onDeleteProduct?: (productId: string) => void;
  onResetProducts?: () => void;
  specialCampaign?: SpecialDatePromotion;
  onSaveSpecialCampaign?: (campaign: SpecialDatePromotion) => void;
  onTestLiveSpecialModal?: () => void;
  onProductsUpdatedFromCloud?: (cloudProducts: Product[]) => void;
  onShowToast?: (message: string) => void;
  authRole?: PanelAuthRole;
  onUpdateMasterAdminPin?: (newPin: string) => void;
}

export const ConsultoraDashboard: React.FC<ConsultoraDashboardProps> = ({
  orders,
  onUpdateOrderStatus,
  onToggleOrderItemResolution,
  onDeleteOrder,
  onReleaseOrderProducts,
  onReleaseOrphanedProducts,
  onReturnToStore,
  onCreateOrderByStylist,
  onLogout,
  currentPin = 'josy2026',
  onUpdatePin,
  products = [],
  onUpdateProduct,
  onAddProduct,
  onDeleteProduct,
  onResetProducts,
  specialCampaign = getStoredSpecialPromotion(),
  onSaveSpecialCampaign,
  onTestLiveSpecialModal,
  onProductsUpdatedFromCloud,
  onShowToast,
  authRole = 'store_owner',
  onUpdateMasterAdminPin,
}) => {
  const { currentStore, allStores, isDefaultStore, saveStoreConfig } = useStore();
  const isSuperAdmin = authRole === 'super_admin';

  // Navigation tabs: 'create', 'products', 'specialDates', 'orders', 'supabase', 'stores'
  const [activeTab, setActiveTab] = useState<'create' | 'products' | 'specialDates' | 'orders' | 'supabase' | 'stores'>('create');
  const [isChangingPin, setIsChangingPin] = useState(false);
  const [newPinValue, setNewPinValue] = useState('');
  const [pinChangeError, setPinChangeError] = useState<string | null>(null);
  const [pinChangeSuccess, setPinChangeSuccess] = useState(false);
  const [isChangingAdmPin, setIsChangingAdmPin] = useState(false);
  const [newAdmPinValue, setNewAdmPinValue] = useState('');
  const [admPinChangeSuccess, setAdmPinChangeSuccess] = useState(false);
  const [isSectionImagesModalOpen, setIsSectionImagesModalOpen] = useState(false);
  const [isCloudConnected, setIsCloudConnected] = useState(isSupabaseConfigured());
  // Senha específica para configuração do Banco de Dados
  const [dbPin, setDbPin] = useState<string>(() => {
    return localStorage.getItem('jb_db_pin') || 'admin123';
  });
  const [isDbUnlocked, setIsDbUnlocked] = useState(false);
  const [dbPinInput, setDbPinInput] = useState('');
  const [dbPinError, setDbPinError] = useState(false);
  const [isChangingDbPin, setIsChangingDbPin] = useState(false);
  const [newDbPinValue, setNewDbPinValue] = useState('');
  const [dbPinChangeSuccess, setDbPinChangeSuccess] = useState(false);

  // Impede que o dono de uma loja acesse as abas exclusivas do ADM das Aplicações
  useEffect(() => {
    if (!isSuperAdmin && (activeTab === 'stores' || activeTab === 'supabase')) {
      setActiveTab('create');
    }
  }, [isSuperAdmin, activeTab]);

  useEffect(() => {
    const handleConfigChange = () => {
      setIsCloudConnected(isSupabaseConfigured());
    };
    window.addEventListener('jb_supabase_config_updated', handleConfigChange);
    return () => window.removeEventListener('jb_supabase_config_updated', handleConfigChange);
  }, []);

  // Ao abrir a área da vendedora ou alternar abas, garante que inicie sempre no topo superior
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [activeTab]);

  // Edit / Add product modal states
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [orderToDelete, setOrderToDelete] = useState<MalaOrder | null>(null);
  const [restoreStockOnDelete, setRestoreStockOnDelete] = useState<boolean>(true);
  const [productManagerSearch, setProductManagerSearch] = useState('');
  const [productManagerCategory, setProductManagerCategory] = useState('Todas');

  // Garante que se uma peça for excluída, ela é removida da mala em montagem
  useEffect(() => {
    setSelectedItems((prev) => prev.filter((item) => products.some((p) => p.id === item.product.id)));
  }, [products]);

  // Selected order & status dashboard filter in 'orders' tab
  const [selectedOrderId, setSelectedOrderId] = useState<string>(orders[0]?.id || '');
  const [statusFilter, setStatusFilter] = useState<'all' | MalaOrder['status']>('all');
  const [releaseFeedback, setReleaseFeedback] = useState<{
    orderId: string;
    type: 'error' | 'success';
    text: string;
  } | null>(null);
  const [isReleasingStock, setIsReleasingStock] = useState(false);

  // --- STATE FOR "MONTAR MALA PARA CLIENTE" (VENDEDORA JOSY) ---
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [deliveryType, setDeliveryType] = useState<'pickup' | 'delivery'>('pickup');
  
  // Delivery address fields (identical to customer checkout)
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [complement, setComplement] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [city, setCity] = useState(currentStore.city || 'Sua cidade');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');

  useEffect(() => {
    if (currentStore.city) {
      setCity(currentStore.city);
    }
  }, [currentStore.city]);

  // Date and Time slot
  const tomorrowDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  }, []);
  const [scheduledDate, setScheduledDate] = useState(tomorrowDate);
  const [timeSlot, setTimeSlot] = useState<MalaOrder['scheduledTimeSlot']>('Tarde (14h às 18h)');

  // Selected items in the stylist's bag (starts empty, no fictional products)
  const [selectedItems, setSelectedItems] = useState<MalaItem[]>([]);
  const [draftSizesByProductId, setDraftSizesByProductId] = useState<Record<string, string>>({});

  // Catalog filtering inside seller's product picker
  const [catalogCategory, setCatalogCategory] = useState<string>('Todas');
  const [searchQuery, setSearchQuery] = useState('');
  
  // UI feedback states
  const [copiedText, setCopiedText] = useState(false);
  const [draftOrderId, setDraftOrderId] = useState<string>(
    () => `ML-${Math.floor(1000 + Math.random() * 9000)}`
  );
  const [bagFormError, setBagFormError] = useState<string | null>(null);
  const [createdSuccessOrder, setCreatedSuccessOrder] = useState<MalaOrder | null>(null);

  // Filtered products for Josy to browse
  const categories = ['Todas', 'Promoções', 'Bolsas', 'Carteiras', 'Vestidos', 'Blazers & Alfaiataria', 'Camisas & Blusas', 'Calças & Shorts', 'Conjuntos & Tricot', 'Casacos'];

  const filteredProducts = useMemo(() => {
    return products.filter((prod) => {
      const matchesCategory =
        catalogCategory === 'Todas' ||
        (catalogCategory === 'Promoções' && (prod.isPromotion || (prod.originalPrice && prod.originalPrice > prod.price))) ||
        (catalogCategory === 'Bolsas' && (prod.category.toLowerCase().includes('bolsa') || prod.name.toLowerCase().includes('bolsa'))) ||
        (catalogCategory === 'Carteiras' && (prod.category.toLowerCase().includes('carteira') || prod.name.toLowerCase().includes('carteira'))) ||
        prod.category.toLowerCase().includes(catalogCategory.toLowerCase());

      const matchesSearch =
        searchQuery === '' ||
        prod.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        prod.fabric.toLowerCase().includes(searchQuery.toLowerCase()) ||
        prod.color.toLowerCase().includes(searchQuery.toLowerCase()) ||
        prod.description.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesCategory && matchesSearch;
    });
  }, [products, catalogCategory, searchQuery]);

  // Filtered products for the Product Manager tab (Substituição de Fotos, Descrições e Valores)
  const managedProducts = useMemo(() => {
    return products.filter((prod) => {
      const matchesCategory =
        productManagerCategory === 'Todas' ||
        (productManagerCategory === 'Promoções' && (prod.isPromotion || (prod.originalPrice && prod.originalPrice > prod.price))) ||
        (productManagerCategory === 'Bolsas' && (prod.category.toLowerCase().includes('bolsa') || prod.name.toLowerCase().includes('bolsa'))) ||
        (productManagerCategory === 'Carteiras' && (prod.category.toLowerCase().includes('carteira') || prod.name.toLowerCase().includes('carteira'))) ||
        prod.category.toLowerCase().includes(productManagerCategory.toLowerCase());

      const matchesSearch =
        productManagerSearch === '' ||
        prod.name.toLowerCase().includes(productManagerSearch.toLowerCase()) ||
        prod.description.toLowerCase().includes(productManagerSearch.toLowerCase()) ||
        prod.fabric.toLowerCase().includes(productManagerSearch.toLowerCase()) ||
        prod.color.toLowerCase().includes(productManagerSearch.toLowerCase());

      return matchesCategory && matchesSearch;
    });
  }, [products, productManagerCategory, productManagerSearch]);

  const clothingSizeOptions = ['P', 'M', 'G1', 'G2', 'G3'];

  const isBagOrAccessoryProduct = (product: Product): boolean => {
    const cat = (product.category || '').toLowerCase();
    const name = (product.name || '').toLowerCase();
    return (
      cat.includes('bolsa') ||
      cat.includes('carteira') ||
      cat.includes('acessor') ||
      cat.includes('acessór') ||
      name.includes('bolsa') ||
      name.includes('carteira') ||
      Boolean(product.dimensionsCm) ||
      (Array.isArray(product.sizes) && product.sizes.length === 1 && product.sizes[0] === 'CM')
    );
  };

  const getSizeOptionsForProduct = (product: Product): string[] => {
    return isBagOrAccessoryProduct(product) ? ['CM'] : clothingSizeOptions;
  };

  const getDefaultSizeForProduct = (product: Product): string => {
    if (isBagOrAccessoryProduct(product)) return 'CM';
    const firstAllowed = (product.sizes || []).find((sz) => clothingSizeOptions.includes(sz));
    return firstAllowed || 'M';
  };

  // Product selection helpers
  const handleToggleProduct = (product: Product) => {
    const existsIndex = selectedItems.findIndex((it) => it.product.id === product.id);
    if (existsIndex >= 0) {
      setSelectedItems((prev) => prev.filter((it) => it.product.id !== product.id));
    } else {
      if (soldProductIds.has(String(product.id).trim())) {
        onShowToast?.(
          `"${product.name}" já foi vendida e não pode ser escolhida.`
        );
        return;
      }
      if (product.inStock === false) {
        onShowToast?.(
          `"${product.name}" está indisponível (reservada) e não pode ser escolhida.`
        );
        return;
      }
      const maxLimit = currentStore.maxMalaItems || MAX_MALA_ITEMS;
      if (selectedItems.length >= maxLimit) {
        if (onShowToast) onShowToast(`A mala atingiu o limite de ${maxLimit} peças.`);
        return;
      }
      const chosenSize = draftSizesByProductId[product.id] || getDefaultSizeForProduct(product);

      setSelectedItems((prev) => [
        ...prev,
        {
          product,
          selectedSize: chosenSize,
          selectedColor: product.color,
          requestSecondarySize: false,
          secondarySize: undefined,
        },
      ]);
      if (bagFormError) setBagFormError(null);
    }
  };

  const handleUpdateItemSize = (productId: string, newSize: string) => {
    setDraftSizesByProductId((prev) => ({ ...prev, [productId]: newSize }));
    setSelectedItems((prev) =>
      prev.map((it) =>
        it.product.id === productId ? { ...it, selectedSize: newSize } : it
      )
    );
  };

  const handleUpdateSecondarySize = (productId: string, newSecondarySize: string) => {
    setSelectedItems((prev) =>
      prev.map((it) =>
        it.product.id === productId
          ? { ...it, requestSecondarySize: true, secondarySize: newSecondarySize }
          : it
      )
    );
  };

  const handleToggleSecondarySize = (productId: string) => {
    setSelectedItems((prev) =>
      prev.map((it) => {
        if (it.product.id !== productId) return it;
        if (isBagOrAccessoryProduct(it.product)) {
          return { ...it, requestSecondarySize: false, secondarySize: undefined };
        }
        const willRequest = !it.requestSecondarySize;
        const curIdx = clothingSizeOptions.indexOf(it.selectedSize);
        const nextSize =
          curIdx >= 0 && curIdx < clothingSizeOptions.length - 1
            ? clothingSizeOptions[curIdx + 1]
            : clothingSizeOptions.find((s) => s !== it.selectedSize) || it.selectedSize;
        return {
          ...it,
          requestSecondarySize: willRequest,
          secondarySize: willRequest ? nextSize : undefined,
        };
      })
    );
  };

  const handleRemoveItem = (productId: string) => {
    setSelectedItems((prev) => prev.filter((it) => it.product.id !== productId));
  };

  // Consigned total
  const totalConsigned = useMemo(() => {
    return selectedItems.reduce((acc, it) => acc + it.product.price, 0);
  }, [selectedItems]);

  // Build a draft order object for live preview and link generation
  const draftOrder: MalaOrder = useMemo(() => {
    const isPickup = deliveryType === 'pickup' || !street.trim();
    const fullAddress = isPickup
      ? 'Retirada na loja física (balcão)'
      : `${street.trim()}${number.trim() ? `, ${number.trim()}` : ''}${complement.trim() ? ` - ${complement.trim()}` : ''}`;

    return {
      id: createdSuccessOrder?.id || draftOrderId,
      customerName: clientName.trim() || 'Cliente Especial',
      customerPhone: clientPhone.trim() || '(11) 99999-8888',
      deliveryType,
      address: fullAddress,
      neighborhood: isPickup ? 'Loja Física' : (neighborhood.trim() || 'A combinar'),
      city,
      street: street.trim(),
      number: number.trim(),
      complement: complement.trim(),
      deliveryInstructions: deliveryInstructions.trim(),
      scheduledDate,
      scheduledTimeSlot: timeSlot,
      items: selectedItems,
      curationMode: 'stylist',
      status: 'em_separacao',
      createdAt: `Criada pela Vendedora ${currentStore.consultantName || 'Josy'}`,
      storeId: currentStore.id,
    };
  }, [
    createdSuccessOrder,
    draftOrderId,
    clientName,
    clientPhone,
    deliveryType,
    street,
    number,
    complement,
    neighborhood,
    city,
    deliveryInstructions,
    scheduledDate,
    timeSlot,
    selectedItems,
    currentStore,
  ]);

  const liveWhatsAppText = useMemo(() => {
    return getStylistOrderPlainText(draftOrder, undefined, currentStore);
  }, [draftOrder, currentStore]);

  const liveWhatsAppLink = useMemo(() => {
    return buildStylistToClientWhatsAppLink(draftOrder, undefined, currentStore);
  }, [draftOrder, currentStore]);

  const ensureBagOrderGenerated = (): MalaOrder | null => {
    if (selectedItems.length === 0) {
      const msg = 'Selecione pelo menos 1 peça para a mala da cliente.';
      setBagFormError(msg);
      onShowToast?.(msg);
      return null;
    }
    if (!clientName.trim() || !clientPhone.trim()) {
      const msg = 'Informe o Nome Completo e o WhatsApp da Cliente antes de enviar.';
      setBagFormError(msg);
      onShowToast?.(msg);
      return null;
    }

    setBagFormError(null);

    const newOrder: MalaOrder = {
      ...draftOrder,
      id: createdSuccessOrder?.id || draftOrderId,
      createdAt:
        createdSuccessOrder?.createdAt ||
        new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    };

    const isFirstGeneration = !createdSuccessOrder || createdSuccessOrder.id !== newOrder.id;
    onCreateOrderByStylist?.(newOrder);
    setCreatedSuccessOrder(newOrder);
    setSelectedOrderId(newOrder.id);

    if (isFirstGeneration) {
      onShowToast?.(`Mala #${newOrder.id} gerada automaticamente em "Malas & Pedidos"!`);
    }

    return newOrder;
  };

  const handleCopyMessage = () => {
    navigator.clipboard.writeText(liveWhatsAppText);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2500);
    if (clientName.trim() && clientPhone.trim() && selectedItems.length > 0) {
      ensureBagOrderGenerated();
    }
  };

  const handleResetForm = () => {
    setCreatedSuccessOrder(null);
    setBagFormError(null);
    setDraftOrderId(`ML-${Math.floor(1000 + Math.random() * 9000)}`);
    setClientName('');
    setClientPhone('');
    setStreet('');
    setNumber('');
    setComplement('');
    setNeighborhood('');
    setDeliveryInstructions('');
    setSelectedItems([]);
  };

  // Status labels for the orders tracking view
  const consultantDisplay = currentStore.consultantName || 'Consultora';
  const statusOrderList: MalaOrder['status'][] = [
    'solicitada',
    'em_separacao',
    'em_rota',
    'em_provador_48h',
    'devolvida',
    'concluida',
  ];

  const statusLabels: Record<
    MalaOrder['status'],
    { label: string; shortLabel: string; color: string; dotColor: string; barColor: string }
  > = {
    solicitada: {
      label: 'Solicitada pelo Site',
      shortLabel: 'Solicitada',
      color: 'bg-amber-100 text-amber-800 border-amber-200',
      dotColor: 'bg-amber-500',
      barColor: 'bg-amber-400',
    },
    em_separacao: {
      label: `Em Separação (${consultantDisplay})`,
      shortLabel: 'Em Separação',
      color: 'bg-blue-100 text-blue-800 border-blue-200',
      dotColor: 'bg-blue-500',
      barColor: 'bg-blue-500',
    },
    em_rota: {
      label: 'Em Rota / Pronta p/ Retirada',
      shortLabel: 'Em Rota / Retirada',
      color: 'bg-purple-100 text-purple-800 border-purple-200',
      dotColor: 'bg-purple-500',
      barColor: 'bg-purple-500',
    },
    em_provador_48h: {
      label: `Em Provador ${currentStore.trialHours || 48}h (Com Cliente)`,
      shortLabel: `Provador ${currentStore.trialHours || 48}h`,
      color: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      dotColor: 'bg-emerald-500',
      barColor: 'bg-emerald-500',
    },
    devolvida: {
      label: 'Devolvida',
      shortLabel: 'Devolvida',
      color: 'bg-rose-100 text-rose-800 border-rose-200',
      dotColor: 'bg-rose-500',
      barColor: 'bg-rose-500',
    },
    concluida: {
      label: 'Finalizada / Faturada',
      shortLabel: 'Finalizada',
      color: 'bg-stone-100 text-stone-700 border-stone-200',
      dotColor: 'bg-stone-500',
      barColor: 'bg-stone-500',
    },
  };

  const getOrderMetrics = (order: MalaOrder) => {
    const items = order.items || [];
    const rawItemsCount = items.length;
    const rawValue = items.reduce((acc, it) => acc + (it.product?.price || 0), 0);

    if (order.status === 'devolvida') {
      return {
        rawItemsCount,
        rawValue,
        activeCount: 0,
        activeValue: 0,
        soldCount: 0,
        soldValue: 0,
        returnedCount: rawItemsCount,
        returnedValue: rawValue,
      };
    }

    if (order.status === 'concluida') {
      let soldCount = 0;
      let soldValue = 0;
      let returnedCount = 0;
      let returnedValue = 0;

      items.forEach((it) => {
        const price = it.product?.price || 0;
        if (it.resolution === 'devolvida') {
          returnedCount += 1;
          returnedValue += price;
        } else {
          soldCount += 1;
          soldValue += price;
        }
      });

      return {
        rawItemsCount,
        rawValue,
        activeCount: 0,
        activeValue: 0,
        soldCount,
        soldValue,
        returnedCount,
        returnedValue,
      };
    }

    return {
      rawItemsCount,
      rawValue,
      activeCount: rawItemsCount,
      activeValue: rawValue,
      soldCount: 0,
      soldValue: 0,
      returnedCount: 0,
      returnedValue: 0,
    };
  };

  const orderStatusSummary = useMemo(() => {
    const byStatus: Record<
      MalaOrder['status'],
      { count: number; itemsCount: number; totalValue: number; returnedInOrderCount: number }
    > = {
      solicitada: { count: 0, itemsCount: 0, totalValue: 0, returnedInOrderCount: 0 },
      em_separacao: { count: 0, itemsCount: 0, totalValue: 0, returnedInOrderCount: 0 },
      em_rota: { count: 0, itemsCount: 0, totalValue: 0, returnedInOrderCount: 0 },
      em_provador_48h: { count: 0, itemsCount: 0, totalValue: 0, returnedInOrderCount: 0 },
      devolvida: { count: 0, itemsCount: 0, totalValue: 0, returnedInOrderCount: 0 },
      concluida: { count: 0, itemsCount: 0, totalValue: 0, returnedInOrderCount: 0 },
    };

    let activeOrders = 0;
    let activeItems = 0;
    let activeValue = 0;
    let soldItems = 0;
    let soldValue = 0;
    let returnedItems = 0;
    let returnedValue = 0;

    orders.forEach((order) => {
      const m = getOrderMetrics(order);
      if (order.status !== 'devolvida' && order.status !== 'concluida') {
        activeOrders += 1;
      }

      activeItems += m.activeCount;
      activeValue += m.activeValue;
      soldItems += m.soldCount;
      soldValue += m.soldValue;
      returnedItems += m.returnedCount;
      returnedValue += m.returnedValue;

      const bucket = byStatus[order.status];
      if (bucket) {
        bucket.count += 1;
        if (order.status === 'concluida') {
          bucket.itemsCount += m.soldCount;
          bucket.totalValue += m.soldValue;
          bucket.returnedInOrderCount += m.returnedCount;
        } else if (order.status === 'devolvida') {
          bucket.itemsCount += m.returnedCount;
          bucket.totalValue += m.returnedValue;
        } else {
          bucket.itemsCount += m.activeCount;
          bucket.totalValue += m.activeValue;
        }
      }
    });

    return {
      totalOrders: orders.length,
      activeOrders,
      activeItems,
      activeValue,
      soldItems,
      soldValue,
      returnedItems,
      returnedValue,
      totalItems: activeItems + soldItems,
      totalValue: activeValue + soldValue,
      byStatus,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'all') return orders;
    return orders.filter((o) => o.status === statusFilter);
  }, [orders, statusFilter]);

  const liveReservedProductIds = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.inStock === false) {
        set.add(String(p.id).trim());
      }
    });
    return set;
  }, [products]);

  const activeOrderItemIds = useMemo(() => {
    const set = new Set<string>();
    orders.forEach((o) => {
      o.items?.forEach((it) => {
        if (it?.product?.id && it.resolution !== 'devolvida') {
          set.add(String(it.product.id).trim());
        }
      });
    });
    return set;
  }, [orders]);

  const soldProductIds = useMemo(() => {
    const set = new Set<string>();
    orders.forEach((o) => {
      if (o.status === 'concluida') {
        o.items?.forEach((it) => {
          if (it?.product?.id && it.resolution !== 'devolvida') {
            set.add(String(it.product.id).trim());
          }
        });
      }
    });
    return set;
  }, [orders]);

  const orphanedReservedProducts = useMemo(() => {
    return products.filter(
      (p) => p.inStock === false && !activeOrderItemIds.has(String(p.id).trim())
    );
  }, [products, activeOrderItemIds]);

  const selectedOrder = filteredOrders.find((o) => o.id === selectedOrderId) || filteredOrders[0];

  return (
    <div className="min-h-screen bg-[#FAF6F7] pb-24">
      {/* Top Header Banner */}
      <div className="bg-[#141113] text-white py-6 border-b border-[#2A2025]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs uppercase tracking-widest text-[#F5BAC7] font-semibold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#F5BAC7]" />
                Área da Vendedora {currentStore.consultantName || 'Josy'} · {currentStore.name}
              </span>
              {isSuperAdmin ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-200 border border-indigo-400/30 text-[10px] font-bold uppercase tracking-wider">
                  <Shield className="w-3 h-3 text-indigo-300" />
                  ADM das Aplicações
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#B84E67]/25 text-[#F5BAC7] border border-[#F2BAC7]/30 text-[10px] font-bold uppercase tracking-wider">
                  <Store className="w-3 h-3 text-[#F5BAC7]" />
                  Acesso Dono da Loja
                </span>
              )}
            </div>
            <h1 className="font-editorial text-2xl sm:text-3xl font-medium mt-1 text-white">
              Montar Mala para Cliente & Gestão de Provadores
            </h1>
            <p className="text-xs text-[#D9C4CC] mt-1 max-w-2xl">
              Escolha os produtos para a cliente, preencha os dados de entrega ou retirada e envie com mensagem personalizada assinada por {currentStore.consultantName || 'Josy'} direto para o WhatsApp.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setIsChangingPin(true)}
              className="px-3 py-2 bg-[#251E22] text-[#F0D5DD] hover:text-white hover:bg-[#32282E] border border-[#F2BAC7]/30 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
              title={`Alterar o PIN / Senha de acesso da loja ${currentStore.name}`}
            >
              <KeyRound className="w-3.5 h-3.5 text-[#F5BAC7]" />
              <span>Senha da Loja</span>
            </button>
            {isSuperAdmin && onUpdateMasterAdminPin && (
              <button
                onClick={() => setIsChangingAdmPin(true)}
                className="px-3 py-2 bg-indigo-950/80 text-indigo-200 hover:text-white hover:bg-indigo-900 border border-indigo-400/30 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                title="Alterar a senha master do ADM das Aplicações"
              >
                <Shield className="w-3.5 h-3.5 text-indigo-300" />
                <span>Senha ADM</span>
              </button>
            )}
            {isSuperAdmin && (
              <button
                onClick={() => setIsChangingDbPin(true)}
                className="px-3 py-2 bg-[#1f2937] text-cyan-200 hover:text-white hover:bg-[#374151] border border-cyan-500/30 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                title="Alterar a Senha de Acesso às configurações do Banco de Dados"
              >
                <Database className="w-3.5 h-3.5 text-cyan-400" />
                <span>Senha do BD</span>
              </button>
            )}

            <button
              onClick={onReturnToStore}
              className="px-3 py-2 bg-[#251E22] text-[#F0D5DD] hover:text-white hover:bg-[#32282E] border border-[#F2BAC7]/30 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Ver Loja</span>
            </button>

            {onLogout && (
              <button
                onClick={onLogout}
                className="px-3 py-2 bg-red-950/60 hover:bg-red-900 text-red-200 hover:text-white border border-red-700/50 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                title="Sair e bloquear acesso ao painel"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Bloquear / Sair</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Tab Controls */}
      <div className="bg-white border-b border-[#F2DEE4] sticky top-0 z-20 shadow-xs">
        <div className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-8 py-2 sm:py-2.5">
          <div className={`grid grid-cols-2 sm:grid-cols-3 ${isSuperAdmin ? 'lg:grid-cols-6' : 'lg:grid-cols-4'} gap-1.5 sm:gap-2`}>
            
            {/* Opção 1: Montar Mala */}
            <button
              onClick={() => setActiveTab('create')}
              className={`px-2.5 py-2 sm:px-3 sm:py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-1.5 transition-all cursor-pointer border ${
                activeTab === 'create'
                  ? 'bg-[#141113] text-white border-[#141113] shadow-xs'
                  : 'bg-white text-[#5A4D54] border-[#F0D5DD] hover:bg-[#FAF6F7] hover:text-[#141113]'
              }`}
              title="Montar mala para cliente com até 15 peças"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <Plus className="w-3.5 h-3.5 text-[#F5BAC7] shrink-0" />
                <span className="truncate">Montar Mala</span>
              </div>
              <span className="bg-[#B84E67] text-white text-[10px] px-1.5 py-0.5 rounded-full font-bold shrink-0">
                {selectedItems.length}/{currentStore.maxMalaItems || MAX_MALA_ITEMS}
              </span>
            </button>

            {/* Opção 2: Gerenciar Produtos */}
            <button
              onClick={() => setActiveTab('products')}
              className={`px-2.5 py-2 sm:px-3 sm:py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-1.5 transition-all cursor-pointer border ${
                activeTab === 'products'
                  ? 'bg-[#141113] text-white border-[#141113] shadow-xs'
                  : 'bg-white text-[#5A4D54] border-[#F0D5DD] hover:bg-[#FAF6F7] hover:text-[#141113]'
              }`}
              title="Gerenciar produtos, fotos, valores e descrições"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <Tag className="w-3.5 h-3.5 text-[#F5BAC7] shrink-0" />
                <span className="truncate">Produtos</span>
              </div>
              <span className="bg-[#FAF0F3] text-[#B84E67] border border-[#F2BAC7]/40 text-[10px] px-1.5 py-0.5 rounded-full font-bold shrink-0">
                {products.length}
              </span>
            </button>

            {/* Opção 3: Promoções & Datas */}
            <button
              onClick={() => setActiveTab('specialDates')}
              className={`px-2.5 py-2 sm:px-3 sm:py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-1.5 transition-all cursor-pointer border ${
                activeTab === 'specialDates'
                  ? 'bg-[#141113] text-white border-[#141113] shadow-xs'
                  : 'bg-white text-[#5A4D54] border-[#F0D5DD] hover:bg-[#FAF6F7] hover:text-[#141113]'
              }`}
              title="Janela promocional e campanhas de datas especiais"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <Sparkles className="w-3.5 h-3.5 text-[#F5BAC7] shrink-0" />
                <span className="truncate">Promoções</span>
              </div>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold shrink-0 ${
                specialCampaign?.isActive 
                  ? 'bg-emerald-600 text-white' 
                  : 'bg-zinc-200 text-zinc-700'
              }`}>
                {specialCampaign?.isActive ? 'Ativa' : 'Inativa'}
              </span>
            </button>

            {/* Opção 4: Malas & Pedidos */}
            <button
              onClick={() => setActiveTab('orders')}
              className={`px-2.5 py-2 sm:px-3 sm:py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-1.5 transition-all cursor-pointer border ${
                activeTab === 'orders'
                  ? 'bg-[#141113] text-white border-[#141113] shadow-xs'
                  : 'bg-white text-[#5A4D54] border-[#F0D5DD] hover:bg-[#FAF6F7] hover:text-[#141113]'
              }`}
              title="Visualizar malas agendadas e histórico de provadores"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <Package className="w-3.5 h-3.5 text-[#F5BAC7] shrink-0" />
                <span className="truncate">Malas & Pedidos</span>
              </div>
              <span className="bg-[#FAF0F3] text-[#B84E67] border border-[#F2BAC7]/40 text-[10px] px-1.5 py-0.5 rounded-full font-bold shrink-0">
                {orders.length}
              </span>
            </button>

            {/* Opção 5: Banco de Dados (Exclusivo ADM das Aplicações) */}
            {isSuperAdmin && (
              <button
                onClick={() => setActiveTab('supabase')}
                className={`px-2.5 py-2 sm:px-3 sm:py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-1.5 transition-all cursor-pointer border ${
                  activeTab === 'supabase'
                    ? 'bg-[#0f172a] text-cyan-200 border-cyan-500/50 shadow-xs ring-1 ring-cyan-500/40'
                    : 'bg-white text-cyan-800 border-cyan-200 hover:bg-cyan-50/50 hover:text-cyan-900'
                }`}
                title="Configurações e sincronização do Banco de Dados em nuvem"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <Database className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                  <span className="truncate font-bold">Banco de dados</span>
                </div>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold shrink-0 ${
                  isCloudConnected 
                    ? 'bg-emerald-600 text-white' 
                    : 'bg-amber-100 text-amber-900 border border-amber-300'
                }`}>
                  {isCloudConnected ? 'Conectado' : 'Configurar'}
                </span>
              </button>
            )}

            {/* Opção 6: Multi-Lojas (Exclusivo ADM das Aplicações) */}
            {isSuperAdmin && (
              <button
                onClick={() => setActiveTab('stores')}
                className={`px-2.5 py-2 sm:px-3 sm:py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-1.5 transition-all cursor-pointer border ${
                  activeTab === 'stores'
                    ? 'bg-[#141113] text-white border-[#141113] shadow-xs ring-1 ring-[#F2BAC7]/40'
                    : 'bg-white text-[#5A4D54] border-[#F0D5DD] hover:bg-[#FAF6F7] hover:text-[#141113]'
                }`}
                title="Gerenciar múltiplas lojas, links dedicados e configurações"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <Store className="w-3.5 h-3.5 text-[#F5BAC7] shrink-0" />
                  <span className="truncate font-semibold">Multi-Lojas</span>
                </div>
                <span className="bg-[#FAF0F3] text-[#B84E67] border border-[#F2BAC7]/40 text-[10px] px-1.5 py-0.5 rounded-full font-bold shrink-0">
                  {allStores.length} {allStores.length === 1 ? 'Loja' : 'Lojas'}
                </span>
              </button>
            )}

          </div>
        </div>
      </div>

      {/* CONTENT ZONE */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        
        {/* =============================================================== */}
        {/* TAB 1: MONTAR MALA PARA CLIENTE (VENDEDORA JOSY)                */}
        {/* =============================================================== */}
        {activeTab === 'create' && (
          <div className="space-y-8">
            
            {/* Success Banner if Order Just Created */}
            {createdSuccessOrder && (
              <div className="p-5 rounded-2xl bg-[#EBF7F0] border border-[#C3E8D1] shadow-sm animate-fadeIn">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-sm font-bold text-emerald-950">
                        Mala N° {createdSuccessOrder.id} montada com sucesso por {consultantDisplay}!
                      </h3>
                      <p className="text-xs text-emerald-800 mt-0.5">
                        Destinatária: <strong>{createdSuccessOrder.customerName}</strong> ({createdSuccessOrder.customerPhone}) · {createdSuccessOrder.items.length} peças
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={liveWhatsAppLink}
                      target="_blank"
                      rel="noreferrer"
                      className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-sm"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Abrir WhatsApp da Cliente</span>
                    </a>

                    <button
                      onClick={handleCopyMessage}
                      className="px-3 py-2 bg-white border border-emerald-300 text-emerald-800 rounded-lg text-xs font-medium hover:bg-emerald-50 cursor-pointer flex items-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copiedText ? 'Copiado!' : 'Copiar Texto'}</span>
                    </button>

                    <button
                      onClick={handleResetForm}
                      className="px-3 py-2 bg-stone-900 text-white rounded-lg text-xs font-medium hover:bg-stone-800 cursor-pointer"
                    >
                      Montar Nova Mala
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              
              {/* LEFT 7 COLS: STEP 1 - PRODUCT SELECTION */}
              <div className="lg:col-span-7 space-y-6">
                
                {/* Section Header */}
                <div className="bg-white rounded-2xl p-6 border border-[#F2DEE4] shadow-xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#F2DEE4] pb-4">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#B84E67]">
                        Passo 1 · Seleção de Peças por {consultantDisplay}
                      </span>
                      <h2 className="font-editorial text-xl sm:text-2xl font-medium text-[#181316]">
                        Escolher Produtos para a Mala ({selectedItems.length} de {MAX_MALA_ITEMS})
                      </h2>
                    </div>

                    <div className="text-right">
                      <span className="text-xs text-[#7A6B73] block">Consignação Total</span>
                      <span className="text-base font-bold text-[#181316] tabular-nums">
                        R$ {totalConsigned.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>

                  {/* Filter & Search Bar */}
                  <div className="space-y-3">
                    <div className="relative">
                      <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Buscar bolsa ou peça por nome, tecido, cor..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full text-xs pl-9 pr-3 py-2 bg-[#FAF6F7] border border-[#F0D5DD] rounded-lg focus:outline-none focus:border-[#B84E67]"
                      />
                    </div>

                    {/* Category pills */}
                    <div className="flex flex-wrap gap-1.5 overflow-x-auto pb-1">
                      {categories.map((cat) => (
                        <button
                          key={cat}
                          onClick={() => setCatalogCategory(cat)}
                          className={`text-[11px] px-3 py-1 rounded-full font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            catalogCategory === cat
                              ? 'bg-[#181316] text-[#F5BAC7]'
                              : 'bg-white border border-[#F0D5DD] text-[#5A4D54] hover:bg-[#FAF6F7]'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Selected Items Summary Drawer / Tray */}
                {selectedItems.length > 0 && (
                  <div className="bg-[#FAF6F7] rounded-2xl p-4 sm:p-5 border border-[#F2DEE4] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#181316] flex items-center gap-1.5">
                        <ShoppingBag className="w-4 h-4 text-[#B84E67]" />
                        <span>Peças Adicionadas na Mala ({selectedItems.length}/{MAX_MALA_ITEMS})</span>
                      </span>
                      <button
                        onClick={() => setSelectedItems([])}
                        className="text-[11px] text-[#B84E67] hover:underline cursor-pointer"
                      >
                        Limpar seleção
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1">
                      {selectedItems.map((item) => {
                        const isBagOrAcc = isBagOrAccessoryProduct(item.product);
                        const sizeOptions = getSizeOptionsForProduct(item.product);

                        return (
                          <div
                            key={item.product.id}
                            className="p-3 bg-white rounded-xl border border-[#F0D5DD] flex items-start gap-3 shadow-2xs"
                          >
                            <img
                              src={getProductImageForColor(item.product, item.selectedColor)}
                              alt={item.product.name}
                              className="w-12 h-14 object-cover rounded-lg bg-stone-100 shrink-0"
                            />
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex items-start justify-between gap-1">
                                <h4 className="text-xs font-semibold text-[#181316] break-words leading-snug">
                                  {item.product.name}
                                </h4>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveItem(item.product.id)}
                                  className="text-stone-400 hover:text-red-600 p-0.5 cursor-pointer"
                                  title="Remover da mala"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-[#7A6B73] truncate">
                                  Cor: {item.product.color || 'Padrão'}
                                </span>
                                <span className="font-semibold text-[#181316] tabular-nums shrink-0">
                                  R$ {item.product.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                </span>
                              </div>

                              {isBagOrAcc ? (
                                <div className="text-[11px] text-[#5A4D54] pt-0.5 flex items-center gap-1.5">
                                  <span className="font-medium">Medida:</span>
                                  <span className="bg-[#FDF2F4] text-[#B84E67] border border-[#F2DEE4] px-1.5 py-0.5 rounded font-bold text-[10px]">
                                    {item.product.dimensionsCm ? `CM (${item.product.dimensionsCm})` : 'CM'}
                                  </span>
                                </div>
                              ) : (
                                <div className="flex items-center justify-between gap-2 pt-0.5">
                                  <div className="flex items-center gap-1.5">
                                    <label className="text-[10px] text-[#5A4D54] font-medium">Tam:</label>
                                    <select
                                      value={clothingSizeOptions.includes(item.selectedSize) ? item.selectedSize : 'M'}
                                      onChange={(e) => handleUpdateItemSize(item.product.id, e.target.value)}
                                      className="text-[11px] py-0.5 px-1.5 bg-[#FAF6F7] border border-[#F0D5DD] rounded text-[#181316] font-semibold cursor-pointer"
                                    >
                                      {sizeOptions.map((sz) => (
                                        <option key={sz} value={sz}>{sz}</option>
                                      ))}
                                    </select>
                                  </div>

                                  <div className="flex items-center gap-1.5">
                                    <label className="flex items-center gap-1 text-[10px] text-[#5A4D54] cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={item.requestSecondarySize || false}
                                        onChange={() => handleToggleSecondarySize(item.product.id)}
                                        className="rounded text-[#B84E67]"
                                      />
                                      <span>+ Reserva</span>
                                    </label>
                                    {item.requestSecondarySize && (
                                      <select
                                        value={item.secondarySize || ''}
                                        onChange={(e) => handleUpdateSecondarySize(item.product.id, e.target.value)}
                                        className="text-[10px] py-0.5 px-1 bg-[#FDF2F4] border border-[#F2BAC7] rounded text-[#B84E67] font-semibold cursor-pointer"
                                      >
                                        {sizeOptions.map((sz) => (
                                          <option key={sz} value={sz}>{sz}</option>
                                        ))}
                                      </select>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Aviso caso existam peças reservadas sem pedido ativo */}
                {orphanedReservedProducts.length > 0 && onReleaseOrphanedProducts && (
                  <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-start gap-2 text-xs text-amber-950">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>{orphanedReservedProducts.length}</strong>{' '}
                        {orphanedReservedProducts.length === 1
                          ? 'peça está indisponível (reservada) sem pedido vinculado e não pode ser escolhida.'
                          : 'peças estão indisponíveis (reservadas) sem pedido vinculado e não podem ser escolhidas.'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onReleaseOrphanedProducts(orphanedReservedProducts.map((p) => p.id))
                      }
                      className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Liberar para Escolha ({orphanedReservedProducts.length})</span>
                    </button>
                  </div>
                )}

                {/* Product Catalog Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {filteredProducts.map((prod) => {
                    const selectedItem = selectedItems.find((it) => it.product.id === prod.id);
                    const isSelected = Boolean(selectedItem);
                    const isSold = soldProductIds.has(String(prod.id).trim());
                    const isUnavailable = (prod.inStock === false || isSold) && !isSelected;
                    const isBagOrAcc = isBagOrAccessoryProduct(prod);
                    const sizeOptions = getSizeOptionsForProduct(prod);
                    const rawSize = selectedItem
                      ? selectedItem.selectedSize
                      : (draftSizesByProductId[prod.id] ?? getDefaultSizeForProduct(prod));
                    const currentSize = isBagOrAcc
                      ? 'CM'
                      : (clothingSizeOptions.includes(rawSize) ? rawSize : 'M');

                    return (
                      <div
                        key={prod.id}
                        className={`p-3.5 rounded-2xl border transition-all flex flex-col justify-between ${
                          isSelected
                            ? 'bg-white border-[#B84E67] ring-2 ring-[#B84E67]/20 shadow-sm'
                            : isUnavailable
                            ? 'bg-amber-50/40 border-amber-200 opacity-90'
                            : 'bg-white border-[#F2DEE4] hover:border-[#D87F95]'
                        }`}
                      >
                        <div className="flex gap-3">
                          <img
                            src={prod.image}
                            alt={prod.name}
                            className={`w-16 h-20 object-cover rounded-xl bg-stone-100 shrink-0 border border-[#F0D5DD] ${
                              isUnavailable ? 'opacity-65 grayscale-[20%]' : ''
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-1.5">
                              <span className="text-[10px] uppercase font-bold text-[#B84E67] block">
                                {prod.category}
                              </span>
                              {isUnavailable && (
                                isSold ? (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-100 border border-rose-300 text-rose-900 text-[9px] font-bold shrink-0">
                                    <Check className="w-2.5 h-2.5 text-rose-700" />
                                    <span>Vendido</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900 text-[9px] font-bold shrink-0">
                                    <Clock className="w-2.5 h-2.5 text-amber-700" />
                                    <span>Indisponível</span>
                                  </span>
                                )
                              )}
                            </div>
                            <h3 className="text-xs font-semibold text-[#181316] line-clamp-2 mt-0.5">
                              {prod.name}
                            </h3>
                            <div className="text-[11px] text-[#7A6B73] mt-0.5">
                              Cor: {prod.color || 'Padrão'}
                            </div>
                            <div className="text-xs font-bold text-[#181316] mt-1">
                              R$ {prod.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </div>
                            {isUnavailable && (
                              <div className={`text-[10px] font-medium mt-1 ${isSold ? 'text-rose-800' : 'text-amber-800'}`}>
                                {isSold
                                  ? 'Peça vendida — indisponível para outra mala.'
                                  : 'Peça reservada — não pode ser escolhida para outra mala.'}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Seleção de Tamanho para a Vendedora (P, M, G1, G2, G3 ou CM) */}
                        <div className={`mt-2.5 bg-[#FAF6F7] p-2 rounded-xl border border-[#F2DEE4] flex items-center justify-between gap-2 ${isUnavailable ? 'opacity-60' : ''}`}>
                          <span className="text-[10px] font-semibold text-[#5A4D54] shrink-0">
                            {isBagOrAcc ? 'Medida:' : 'Tamanho:'}
                          </span>

                          {isBagOrAcc ? (
                            <span className="text-[11px] font-bold text-[#B84E67] bg-white border border-[#F0D5DD] px-2 py-0.5 rounded-md">
                              {prod.dimensionsCm ? `CM (${prod.dimensionsCm})` : 'CM'}
                            </span>
                          ) : (
                            <div className="flex flex-wrap items-center justify-end gap-1">
                              {sizeOptions.map((sz) => {
                                const isActiveSize = currentSize === sz;
                                return (
                                  <button
                                    key={sz}
                                    type="button"
                                    disabled={isUnavailable}
                                    onClick={() => handleUpdateItemSize(prod.id, sz)}
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors border ${
                                      isUnavailable
                                        ? 'bg-stone-100 text-stone-400 border-stone-200 cursor-not-allowed'
                                        : isActiveSize
                                        ? 'bg-[#B84E67] text-white border-[#B84E67] shadow-2xs cursor-pointer'
                                        : 'bg-white text-[#181316] border-[#F0D5DD] hover:border-[#B84E67] hover:text-[#B84E67] cursor-pointer'
                                    }`}
                                  >
                                    {sz}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div className="mt-2.5 pt-2.5 border-t border-[#F0D5DD] flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingProduct(prod);
                                setIsEditModalOpen(true);
                              }}
                              title="Substituir foto, descrição ou valor desta peça"
                              className="p-1 text-[#B84E67] hover:bg-[#FAF0F3] rounded-md transition-colors cursor-pointer border border-[#F2BAC7]/40 shrink-0"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            {onDeleteProduct && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setProductToDelete(prod);
                                }}
                                title={`Excluir apenas "${prod.name}" do catálogo`}
                                className="p-1 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer border border-stone-200 shrink-0"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                            <span className="text-[10px] text-[#5A4D54] truncate">
                              {prod.dimensionsCm ? `CM: ${prod.dimensionsCm}` : `Catálogo: ${prod.sizes.join(', ')}`}
                            </span>
                          </div>

                          {isUnavailable ? (
                            <button
                              type="button"
                              disabled
                              title="Peça indisponível (reservada) — não pode ser adicionada à mala"
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 shrink-0 bg-amber-100 text-amber-800 border border-amber-300 cursor-not-allowed"
                            >
                              <Lock className="w-3 h-3" />
                              <span>Indisponível</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleToggleProduct(prod)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1 shrink-0 ${
                                isSelected
                                  ? 'bg-[#181316] text-[#F5BAC7]'
                                  : 'bg-[#FAF6F7] text-[#181316] border border-[#F0D5DD] hover:bg-[#FDF2F4] hover:text-[#B84E67]'
                              }`}
                            >
                              {isSelected ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Na Mala</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>Adicionar</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

              </div>

              {/* RIGHT 5 COLS: STEP 2 - CLIENT DETAILS & WHATSAPP GENERATION */}
              {/* DADOS IGUAIS QUANDO O CLIENTE SOLICITA PRA RETIRADA OU ENTREGA */}
              <div className="lg:col-span-5 space-y-6">
                
                <form onSubmit={(e) => e.preventDefault()} className="bg-white rounded-2xl p-6 border border-[#F2DEE4] shadow-xs space-y-5">
                  <div className="border-b border-[#F2DEE4] pb-4">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#B84E67]">
                      Passo 2 · Dados do Pedido da Cliente
                    </span>
                    <h2 className="font-editorial text-xl sm:text-2xl font-medium text-[#181316]">
                      Destinatária & Entrega / Retirada
                    </h2>
                    <p className="text-xs text-[#7A6B73] mt-0.5">
                      Mesmos dados de agendamento que o cliente preenche no site.
                    </p>
                  </div>

                  {/* 1. Contact Info */}
                  <div className="space-y-3">
                    <label className="text-xs font-bold text-[#181316] uppercase tracking-wider block">
                      1. Contato da Cliente
                    </label>

                    <div>
                      <label className="block text-xs text-[#5A4D54] mb-1">Nome Completo da Cliente *</label>
                      <input
                        type="text"
                        required
                        placeholder="Ex: Mariana de Albuquerque"
                        value={clientName}
                        onChange={(e) => {
                          setClientName(e.target.value);
                          if (bagFormError) setBagFormError(null);
                        }}
                        className="w-full text-xs px-3.5 py-2.5 border border-[#F0D5DD] rounded-lg focus:outline-none focus:border-[#B84E67]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-[#5A4D54] mb-1">WhatsApp da Cliente *</label>
                      <input
                        type="tel"
                        required
                        placeholder="Ex: (11) 98123-4567"
                        value={clientPhone}
                        onChange={(e) => {
                          setClientPhone(e.target.value);
                          if (bagFormError) setBagFormError(null);
                        }}
                        className="w-full text-xs px-3.5 py-2.5 border border-[#F0D5DD] rounded-lg focus:outline-none focus:border-[#B84E67]"
                      />
                      <span className="text-[10px] text-[#7A6B73] mt-0.5 block">
                        Usado para disparar o link direto e a mensagem personalizada.
                      </span>
                    </div>
                  </div>

                  {/* 2. Modalidade: Retirada ou Entrega */}
                  <div className="space-y-3 pt-2 border-t border-[#F2DEE4]">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-[#181316] uppercase tracking-wider block">
                        2. Modalidade de Atendimento
                      </label>
                      <span className="text-[10px] text-[#B84E67] font-semibold bg-[#FDF2F4] px-2 py-0.5 rounded">
                        Retirada ou Entrega
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setDeliveryType('pickup')}
                        className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition-all cursor-pointer ${
                          deliveryType === 'pickup'
                            ? 'bg-[#FDF2F4] border-[#B84E67] text-[#181316] ring-1 ring-[#B84E67]'
                            : 'bg-white border-[#F0D5DD] text-[#5A4D54] hover:bg-[#FAF6F7]'
                        }`}
                      >
                        <Store className="w-4 h-4 text-[#B84E67] shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold text-xs block text-[#181316]">Retirada na Loja</span>
                          <span className="text-[10px] text-[#7A6B73] block mt-0.5">Balcão físico</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeliveryType('delivery')}
                        className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition-all cursor-pointer ${
                          deliveryType === 'delivery'
                            ? 'bg-[#FDF2F4] border-[#B84E67] text-[#181316] ring-1 ring-[#B84E67]'
                            : 'bg-white border-[#F0D5DD] text-[#5A4D54] hover:bg-[#FAF6F7]'
                        }`}
                      >
                        <MapPin className="w-4 h-4 text-[#B84E67] shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold text-xs block text-[#181316]">Entrega em Casa</span>
                          <span className="text-[10px] text-[#7A6B73] block mt-0.5">Portador leva</span>
                        </div>
                      </button>
                    </div>

                    {/* Address details if delivery */}
                    {deliveryType === 'delivery' ? (
                      <div className="bg-[#FAF6F7] p-3.5 rounded-xl border border-[#F2DEE4] space-y-3">
                        <div className="grid grid-cols-3 gap-2">
                          <div className="col-span-2">
                            <label className="block text-[11px] text-[#5A4D54] mb-1">Rua / Avenida</label>
                            <input
                              type="text"
                              placeholder="Alameda Lorena"
                              value={street}
                              onChange={(e) => setStreet(e.target.value)}
                              className="w-full text-xs px-2.5 py-1.5 bg-white border border-[#F0D5DD] rounded-lg"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-[#5A4D54] mb-1">Número</label>
                            <input
                              type="text"
                              placeholder="1420"
                              value={number}
                              onChange={(e) => setNumber(e.target.value)}
                              className="w-full text-xs px-2.5 py-1.5 bg-white border border-[#F0D5DD] rounded-lg"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[11px] text-[#5A4D54] mb-1">Bairro</label>
                            <input
                              type="text"
                              placeholder="Jardins"
                              value={neighborhood}
                              onChange={(e) => setNeighborhood(e.target.value)}
                              className="w-full text-xs px-2.5 py-1.5 bg-white border border-[#F0D5DD] rounded-lg"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-[#5A4D54] mb-1">Complemento</label>
                            <input
                              type="text"
                              placeholder="Apto 91"
                              value={complement}
                              onChange={(e) => setComplement(e.target.value)}
                              className="w-full text-xs px-2.5 py-1.5 bg-white border border-[#F0D5DD] rounded-lg"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] text-[#5A4D54] mb-1">Ponto de Referência / Instrução</label>
                          <input
                            type="text"
                            placeholder="Interfone 91 ou deixar na portaria"
                            value={deliveryInstructions}
                            onChange={(e) => setDeliveryInstructions(e.target.value)}
                            className="w-full text-xs px-2.5 py-1.5 bg-white border border-[#F0D5DD] rounded-lg"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="bg-[#FAF6F7] border border-[#F2DEE4] rounded-xl p-3 text-xs text-[#5A4D54] flex items-center gap-2">
                        <Store className="w-4 h-4 text-[#B84E67] shrink-0" />
                        <span>
                          <strong>Retirada na loja física ({currentStore.name}):</strong> A mala será separada e aguardará a cliente no balcão da loja.
                        </span>
                      </div>
                    )}
                  </div>

                  {/* 3. Schedule Date and Shift */}
                  <div className="space-y-3 pt-2 border-t border-[#F2DEE4]">
                    <label className="text-xs font-bold text-[#181316] uppercase tracking-wider block">
                      3. Data & Turno
                    </label>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] text-[#5A4D54] mb-1">Data Agendada</label>
                        <input
                          type="date"
                          value={scheduledDate}
                          onChange={(e) => setScheduledDate(e.target.value)}
                          className="w-full text-xs px-2.5 py-2 border border-[#F0D5DD] rounded-lg"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-[#5A4D54] mb-1">Turno</label>
                        <select
                          value={timeSlot}
                          onChange={(e) => setTimeSlot(e.target.value as MalaOrder['scheduledTimeSlot'])}
                          className="w-full text-xs px-2.5 py-2 border border-[#F0D5DD] rounded-lg bg-white"
                        >
                          <option value="Manhã (09h às 13h)">Manhã (09h às 13h)</option>
                          <option value="Tarde (14h às 18h)">Tarde (14h às 18h)</option>
                          <option value="Noite (18h às 20h)">Noite (18h às 20h)</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Live WhatsApp Preview Box */}
                  <div className="p-3.5 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] space-y-2 text-xs">
                    <div className="flex items-center justify-between text-emerald-950 font-bold">
                      <span className="flex items-center gap-1">
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Mensagem Inicial no WhatsApp:</span>
                      </span>
                      <span className="text-[10px] bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded-full font-bold">
                        Assinado por {consultantDisplay}
                      </span>
                    </div>

                    <div className="bg-white p-2.5 rounded-lg border border-emerald-200 text-[11px] text-emerald-950 max-h-36 overflow-y-auto whitespace-pre-line font-mono">
                      {liveWhatsAppText}
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleCopyMessage}
                        className="px-2.5 py-1 bg-white border border-emerald-300 text-emerald-800 rounded text-[11px] font-medium hover:bg-emerald-50 cursor-pointer flex items-center gap-1"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{copiedText ? 'Copiado!' : 'Copiar Texto da Mensagem'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Submit Actions - Pedido gerado automaticamente */}
                  <div className="pt-3 border-t border-[#F2DEE4] space-y-2.5">
                    {bagFormError && (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-medium flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>{bagFormError}</span>
                      </div>
                    )}

                    <a
                      href={liveWhatsAppLink}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => {
                        const saved = ensureBagOrderGenerated();
                        if (!saved) {
                          e.preventDefault();
                        }
                      }}
                      className="w-full py-3.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-2 shadow cursor-pointer text-center"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Enviar Seleção Direto para WhatsApp da Cliente</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>

                    <p className="text-[11px] text-[#7A6B73] text-center">
                      Ao enviar ou copiar a mensagem, o pedido <strong>#{createdSuccessOrder?.id || draftOrderId}</strong> é salvo automaticamente em <strong>Malas &amp; Pedidos</strong>.
                    </p>

                    {createdSuccessOrder && (
                      <div className="p-3.5 rounded-xl bg-[#EBF7F0] border border-[#C3E8D1] space-y-2.5 text-xs">
                        <div className="flex items-center gap-2 text-emerald-950 font-bold">
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                          <span>Pedido #{createdSuccessOrder.id} gerado automaticamente!</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setActiveTab('orders')}
                            className="flex-1 py-2 px-3 bg-white border border-emerald-300 text-emerald-900 rounded-lg text-xs font-semibold hover:bg-emerald-50 cursor-pointer"
                          >
                            Ver em Malas &amp; Pedidos
                          </button>
                          <button
                            type="button"
                            onClick={handleResetForm}
                            className="flex-1 py-2 px-3 bg-stone-900 text-white rounded-lg text-xs font-semibold hover:bg-stone-800 cursor-pointer"
                          >
                            Montar Nova Mala
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                </form>

              </div>

            </div>

          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 2: GERENCIAMENTO DE PRODUTOS (FOTOS, DESCRIÇÕES E VALORES) */}
        {/* =============================================================== */}
        {activeTab === 'products' && (
          <div className="space-y-6">
            
            {/* Header Toolbar */}
            <div className="bg-white rounded-2xl p-6 border border-[#F2DEE4] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#B84E67] block">
                  Edição & Catálogo Oficial
                </span>
                <h2 className="font-editorial text-2xl font-medium text-[#181316]">
                  Substituir Fotos, Descrições e Valores
                </h2>
                <p className="text-xs text-[#7A6B73] mt-1 max-w-2xl">
                  Clique em qualquer peça para substituir a foto (upload do celular/computador ou link), atualizar valores de venda e editar textos descritivos. As alterações ficam salvas no navegador e aparecem em toda a loja.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsSectionImagesModalOpen(true)}
                  className="px-3.5 py-2.5 rounded-xl border border-[#F0D5DD] bg-[#FAF6F7] hover:bg-[#FDF2F4] text-[#181316] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Substituir fotos das 3 seções principais da loja"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-[#B84E67]" />
                  <span>Fotos das Seções da Loja</span>
                </button>

                {onResetProducts && (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm('Deseja restaurar todo o catálogo para os produtos originais de fábrica?')) {
                        onResetProducts();
                      }
                    }}
                    className="px-3.5 py-2.5 rounded-xl border border-stone-300 text-stone-700 hover:bg-stone-50 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="Restaurar catálogo inicial"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-stone-500" />
                    <span>Restaurar Catálogo Padrão</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setEditingProduct(null);
                    setIsEditModalOpen(true);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-[#B84E67] hover:bg-[#A33D56] text-white text-xs font-bold flex items-center gap-2 shadow-sm transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Cadastrar Nova Bolsa / Peça</span>
                </button>
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="bg-white rounded-2xl p-4 border border-[#F2DEE4] shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  placeholder="Buscar por nome, tecido, cor ou descrição..."
                  value={productManagerSearch}
                  onChange={(e) => setProductManagerSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAF6F7] border border-[#F0D5DD] rounded-xl focus:outline-none focus:border-[#B84E67] text-[#181316]"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
                {['Todas', 'Promoções', 'Bolsas', 'Carteiras', 'Vestidos', 'Blazers & Alfaiataria', 'Camisas & Blusas', 'Calças & Shorts', 'Conjuntos & Tricot', 'Casacos'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setProductManagerCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      productManagerCategory === cat
                        ? 'bg-[#181316] text-[#F5BAC7]'
                        : 'bg-[#FAF6F7] text-stone-600 hover:bg-[#F2DEE4]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Aviso de peças reservadas sem pedido vinculado */}
            {orphanedReservedProducts.length > 0 && onReleaseOrphanedProducts && (
              <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-xs text-amber-950">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block">
                      {orphanedReservedProducts.length}{' '}
                      {orphanedReservedProducts.length === 1
                        ? 'peça marcada como Reservada/Indisponível sem nenhum pedido vinculado'
                        : 'peças marcadas como Reservada/Indisponível sem nenhum pedido vinculado'}
                    </strong>
                    <span className="text-[11px] text-amber-800">
                      Essas peças não pertencem a nenhuma mala ativa e não podem ser adicionadas pelas clientes no site.
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onReleaseOrphanedProducts(orphanedReservedProducts.map((p) => p.id))
                  }
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 shadow-xs"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Liberar para o Estoque ({orphanedReservedProducts.length})</span>
                </button>
              </div>
            )}

            {/* Products Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4">
              {managedProducts.map((prod) => (
                <div
                  key={prod.id}
                  className="bg-white rounded-2xl border border-[#F2DEE4] overflow-hidden hover:border-[#D87F95] hover:shadow-md transition-all flex flex-col justify-between group"
                >
                  <div>
                    {/* Image with overlay action */}
                    <div className="relative aspect-[3/4] bg-[#FAF3F5] overflow-hidden">
                      <img
                        src={prod.image}
                        alt={prod.name}
                        className="w-full h-full object-cover object-center group-hover:scale-102 transition-transform duration-300"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProduct(prod);
                          setIsEditModalOpen(true);
                        }}
                        className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2 text-white text-xs font-bold p-3 cursor-pointer"
                      >
                        <div className="w-10 h-10 rounded-full bg-white text-[#B84E67] flex items-center justify-center shadow-lg">
                          <Pencil className="w-5 h-5" />
                        </div>
                        <span>Substituir Foto & Dados</span>
                      </button>

                      {/* Botão rápido para excluir apenas esta peça */}
                      {onDeleteProduct && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setProductToDelete(prod);
                          }}
                          className="absolute top-2.5 left-2.5 z-20 w-8 h-8 rounded-lg bg-white/95 text-stone-500 hover:text-red-600 hover:bg-red-50 flex items-center justify-center shadow-sm border border-[#F2DEE4] cursor-pointer transition-colors"
                          title={`Excluir apenas "${prod.name}"`}
                        >
                          <Trash2 className="w-3.5 h-3.5 text-red-500" />
                        </button>
                      )}

                      {/* Stock badge / Quick Toggle */}
                      <div className="absolute top-2.5 right-2.5">
                        {(() => {
                          const isSoldProd = soldProductIds.has(String(prod.id).trim());
                          const isOutOfStock = prod.inStock === false || isSoldProd;
                          return (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const newInStock = prod.inStock === false;
                                onUpdateProduct?.({ ...prod, inStock: newInStock });
                                onShowToast?.(`"${prod.name}" marcado como ${newInStock ? 'Disponível no Estoque' : 'Reservado / Indisponível'}!`);
                              }}
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-md shadow-xs flex items-center gap-1 cursor-pointer transition-all hover:scale-105 ${
                                !isOutOfStock
                                  ? 'bg-emerald-600/90 hover:bg-emerald-700 text-white'
                                  : isSoldProd
                                  ? 'bg-rose-700/95 hover:bg-rose-800 text-white'
                                  : 'bg-amber-600/90 hover:bg-amber-700 text-white'
                              }`}
                              title={
                                isSoldProd
                                  ? 'Peça vendida (pode excluir no ícone da lixeira ao lado ou clicar para alternar estoque)'
                                  : 'Clique para alternar disponibilidade (Disponível / Reservado)'
                              }
                            >
                              {!isOutOfStock ? (
                                <>
                                  <Check className="w-3 h-3 text-white" />
                                  <span>Ativo</span>
                                </>
                              ) : isSoldProd ? (
                                <>
                                  <Check className="w-3 h-3 text-rose-100" />
                                  <span>Vendido</span>
                                </>
                              ) : (
                                <>
                                  <Clock className="w-3 h-3 text-white" />
                                  <span>Reservado</span>
                                </>
                              )}
                            </button>
                          );
                        })()}
                      </div>

                      {/* Category tag */}
                      <div className="absolute bottom-2.5 left-2.5 bg-white/90 backdrop-blur-xs text-[#B84E67] text-[10px] font-bold px-2 py-0.5 rounded-md shadow-xs border border-[#F2DEE4]">
                        {prod.category}
                      </div>

                      {/* Multi-color / photo count badge */}
                      {(() => {
                        const galleryCount = getProductGallery(prod).length;
                        if (galleryCount <= 1) return null;
                        return (
                          <div className="absolute bottom-2.5 right-2.5 bg-[#181316]/85 backdrop-blur-xs text-white text-[10px] font-semibold px-2 py-0.5 rounded-md shadow-xs flex items-center gap-1">
                            <ImageIcon className="w-3 h-3 text-[#F5BAC7]" />
                            <span>{galleryCount} fotos</span>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Content */}
                    <div className="p-4 space-y-2">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-base font-extrabold text-[#181316]">
                          R$ {prod.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                        <span className="text-[11px] text-[#7A6B73]">
                          {prod.color}
                        </span>
                      </div>

                      <h3 className="font-semibold text-xs text-[#181316] line-clamp-1" title={prod.name}>
                        {prod.name}
                      </h3>

                      <p className="text-[11px] text-[#5A4D54] line-clamp-2 leading-relaxed" title={prod.description}>
                        {prod.description}
                      </p>

                      <div className="pt-1 text-[10px] text-[#7A6B73] flex items-center gap-1">
                        <span className="font-semibold text-stone-700">Medidas:</span>
                        <span>{prod.dimensionsCm ? `CM (${prod.dimensionsCm})` : prod.sizes.join(', ')}</span>
                      </div>
                      {prod.isPromotion && (
                        <div className="mt-1">
                          <span className="bg-[#E11D48] text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                            🔥 {prod.promotionTag || 'Promoção'}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Card Bottom Action */}
                  <div className="p-3 border-t border-[#F2DEE4] bg-[#FAF9F5] flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProduct(prod);
                        setIsEditModalOpen(true);
                      }}
                      className="flex-1 py-2 px-3 bg-white hover:bg-[#FFF5F8] text-[#B84E67] border border-[#F0D5DD] hover:border-[#B84E67] rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Substituir Foto, Descrição & Valor</span>
                    </button>
                    {onDeleteProduct && (
                      <button
                        type="button"
                        onClick={() => setProductToDelete(prod)}
                        className="py-2 px-3 bg-white hover:bg-red-50 text-stone-500 hover:text-red-600 border border-[#F0D5DD] hover:border-red-300 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer shadow-2xs"
                        title={`Excluir apenas "${prod.name}" do catálogo`}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-red-500" />
                        <span className="hidden sm:inline">Excluir</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {managedProducts.length === 0 && (
              <div className="bg-white rounded-2xl p-12 text-center border border-[#F2DEE4] text-stone-500">
                <Search className="w-10 h-10 text-stone-300 mx-auto mb-2" />
                <p className="text-sm font-medium">Nenhum produto encontrado com os filtros atuais.</p>
                <button
                  type="button"
                  onClick={() => {
                    setProductManagerSearch('');
                    setProductManagerCategory('Todas');
                  }}
                  className="mt-3 text-xs text-[#B84E67] font-semibold underline cursor-pointer"
                >
                  Limpar busca e filtros
                </button>
              </div>
            )}
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 3: GERENCIAMENTO DE MALAS ATIVAS (PAINEL DA JOSY)           */}
        {/* =============================================================== */}
        {activeTab === 'orders' && (
          <div className="space-y-6">
            {/* Dashboard de Status das Malas */}
            <div className="bg-white rounded-2xl border border-[#F0D5DD] p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#B84E67] flex items-center gap-1.5">
                    <BarChart3 className="w-3.5 h-3.5" />
                    <span>Dashboard de Status das Malas</span>
                  </span>
                  <h2 className="font-editorial text-xl sm:text-2xl font-medium text-[#181316] mt-0.5">
                    Acompanhamento de Pedidos ({orderStatusSummary.activeOrders} {orderStatusSummary.activeOrders === 1 ? 'ativo' : 'ativos'} · {orderStatusSummary.totalOrders} total)
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="bg-[#FAF6F7] border border-[#F0D5DD] rounded-xl px-3.5 py-2">
                    <span className="text-[#7A6B73] block text-[10px] uppercase font-semibold">
                      Em Atendimento (Ativas)
                    </span>
                    <strong className="text-sm text-[#181316] tabular-nums block">
                      {orderStatusSummary.activeItems} {orderStatusSummary.activeItems === 1 ? 'peça' : 'peças'}
                    </strong>
                    <span className="text-[11px] text-[#7A6B73] tabular-nums">
                      R$ {orderStatusSummary.activeValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} em prova
                    </span>
                  </div>

                  <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl px-3.5 py-2">
                    <span className="text-emerald-800 block text-[10px] uppercase font-semibold">
                      Finalizadas (Faturado)
                    </span>
                    <strong className="text-sm text-emerald-900 tabular-nums block">
                      R$ {orderStatusSummary.soldValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </strong>
                    <span className="text-[11px] text-emerald-700 tabular-nums">
                      {orderStatusSummary.soldItems} {orderStatusSummary.soldItems === 1 ? 'peça vendida' : 'peças vendidas'}
                    </span>
                  </div>

                  <div className="bg-rose-50/70 border border-rose-200 rounded-xl px-3.5 py-2">
                    <span className="text-rose-800 block text-[10px] uppercase font-semibold">
                      Devolvidas
                    </span>
                    <strong className="text-sm text-rose-900 tabular-nums block">
                      {orderStatusSummary.returnedItems} {orderStatusSummary.returnedItems === 1 ? 'peça' : 'peças'}
                    </strong>
                    <span className="text-[11px] text-rose-700 tabular-nums">
                      R$ {orderStatusSummary.returnedValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} devolvido
                    </span>
                  </div>
                </div>
              </div>

              {/* Barra visual de distribuição por status */}
              {orderStatusSummary.totalOrders > 0 && (
                <div className="space-y-1.5">
                  <div className="h-2.5 w-full rounded-full bg-stone-100 overflow-hidden flex">
                    {statusOrderList.map((st) => {
                      const count = orderStatusSummary.byStatus[st].count;
                      if (count === 0) return null;
                      const pct = (count / orderStatusSummary.totalOrders) * 100;
                      return (
                        <div
                          key={st}
                          style={{ width: `${pct}%` }}
                          className={`${statusLabels[st].barColor} transition-all duration-300`}
                          title={`${statusLabels[st].shortLabel}: ${count} pedido(s)`}
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Cards clicáveis por status */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    statusFilter === 'all'
                      ? 'bg-[#181316] text-white border-[#181316] shadow-sm'
                      : 'bg-[#FAF6F7] text-[#181316] border-[#F0D5DD] hover:border-[#B84E67]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className={`text-[10px] font-bold uppercase tracking-wider ${statusFilter === 'all' ? 'text-[#F5BAC7]' : 'text-[#7A6B73]'}`}>
                      Todos Status
                    </span>
                  </div>
                  <div className="text-xl font-bold tabular-nums mt-1">{orderStatusSummary.totalOrders}</div>
                  <div className={`text-[10px] mt-0.5 tabular-nums truncate ${statusFilter === 'all' ? 'text-stone-300' : 'text-[#7A6B73]'}`}>
                    {orderStatusSummary.activeItems} ativas · {orderStatusSummary.soldItems} vend.
                  </div>
                </button>

                {statusOrderList.map((st) => {
                  const meta = statusLabels[st];
                  const data = orderStatusSummary.byStatus[st];
                  const isActive = statusFilter === st;
                  const unitLabel =
                    st === 'concluida'
                      ? data.itemsCount === 1
                        ? 'vendida'
                        : 'vendidas'
                      : st === 'devolvida'
                      ? data.itemsCount === 1
                        ? 'devolvida'
                        : 'devolvidas'
                      : data.itemsCount === 1
                      ? 'peça'
                      : 'peças';

                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(isActive ? 'all' : st)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#FDF2F4] border-[#B84E67] ring-2 ring-[#B84E67]/20 shadow-sm'
                          : 'bg-white border-stone-200 hover:border-[#D87F95] hover:bg-[#FAF6F7]/60'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dotColor}`} />
                        <span className="text-[10px] font-bold uppercase tracking-wider text-stone-700 truncate">
                          {meta.shortLabel}
                        </span>
                      </div>
                      <div className="text-xl font-bold text-[#181316] tabular-nums mt-1">
                        {data.count}
                      </div>
                      <div className="text-[10px] text-stone-500 mt-0.5 truncate tabular-nums">
                        {data.itemsCount} {unitLabel} · R$ {data.totalValue.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Column: Orders list */}
              <div className="lg:col-span-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-stone-900 uppercase tracking-wider">
                      Malas ({filteredOrders.length}{statusFilter !== 'all' ? ` de ${orders.length}` : ''})
                    </h2>
                    {statusFilter !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setStatusFilter('all')}
                        className="text-[11px] font-semibold text-[#B84E67] hover:underline cursor-pointer"
                      >
                        Limpar filtro ({statusLabels[statusFilter]?.shortLabel})
                      </button>
                    )}
                  </div>
                  <button
                    onClick={() => setActiveTab('create')}
                    className="text-xs font-semibold text-[#B84E67] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Nova Mala</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {filteredOrders.length === 0 && (
                    <div className="bg-white rounded-xl border border-dashed border-stone-300 p-6 text-center space-y-3">
                      <p className="text-sm font-medium text-stone-700">
                        {statusFilter === 'all'
                          ? 'Nenhum pedido na Mala Digital.'
                          : `Nenhuma mala com status "${statusLabels[statusFilter]?.shortLabel}".`}
                      </p>
                      <p className="text-xs text-stone-500">
                        {statusFilter === 'all'
                          ? 'Os novos pedidos feitos pela loja ou montados no painel aparecerão aqui.'
                          : 'Clique em "Todos Status" no painel acima para visualizar os demais pedidos.'}
                      </p>
                      {statusFilter !== 'all' ? (
                        <button
                          type="button"
                          onClick={() => setStatusFilter('all')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <span>Mostrar Todos os Pedidos</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveTab('create')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#B84E67] hover:bg-[#9E3E54] text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Montar Nova Mala</span>
                        </button>
                      )}
                    </div>
                  )}
                  {filteredOrders.map((order) => {
                    const isSelected = selectedOrder?.id === order.id;
                    const statusMeta = statusLabels[order.status] || { label: order.status, color: 'bg-stone-100 text-stone-700' };
                    const directLink = buildStylistToClientWhatsAppLink(order, undefined, currentStore);

                    return (
                      <div
                        key={order.id}
                        onClick={() => {
                          setSelectedOrderId(order.id);
                          setReleaseFeedback(null);
                        }}
                        className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer bg-white ${
                          isSelected
                            ? 'border-[#B84E67] ring-2 ring-[#B84E67]/15 shadow-md'
                            : 'border-stone-200 hover:border-stone-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-stone-900 tracking-wider">
                            #{order.id}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${statusMeta.color}`}>
                              {statusMeta.label}
                            </span>
                            {onDeleteOrder && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setRestoreStockOnDelete(order.status !== 'concluida');
                                  setOrderToDelete(order);
                                }}
                                className="p-1 rounded text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                                title={`Excluir pedido #${order.id}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="mt-2 flex items-center justify-between">
                          <div>
                            <div className="text-sm font-medium text-stone-900">
                              {order.customerName}
                            </div>
                            <div className="text-xs text-stone-500 flex items-center gap-1 mt-0.5">
                              {order.deliveryType === 'pickup' || order.address.toLowerCase().includes('retirada') ? (
                                <Store className="w-3 h-3 text-[#B84E67]" />
                              ) : (
                                <MapPin className="w-3 h-3 text-stone-400" />
                              )}
                              <span>{order.neighborhood || 'Loja Física'}</span>
                            </div>
                          </div>

                          {/* WhatsApp icon */}
                          <a
                            href={directLink}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            title={`Conversar com ${order.customerName} no WhatsApp`}
                            className="p-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-full border border-emerald-200 transition-colors"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                        </div>

                        <div className="mt-3 pt-2 border-t border-stone-100 flex items-center justify-between text-[11px]">
                          {(() => {
                            const m = getOrderMetrics(order);
                            if (order.status === 'devolvida') {
                              return (
                                <span className="text-rose-700 font-semibold">
                                  {m.returnedCount} {m.returnedCount === 1 ? 'devolvida' : 'devolvidas'} · R$ 0,00 faturado
                                </span>
                              );
                            }
                            if (order.status === 'concluida') {
                              return (
                                <span className="text-emerald-800 font-semibold">
                                  {m.soldCount} {m.soldCount === 1 ? 'vendida' : 'vendidas'}
                                  {m.returnedCount > 0 ? ` (${m.returnedCount} dev.)` : ''} · R${' '}
                                  {m.soldValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                </span>
                              );
                            }
                            return (
                              <span className="text-[#B84E67] font-semibold">
                                {m.rawItemsCount} {m.rawItemsCount === 1 ? 'peça' : 'peças'} · R${' '}
                                {m.rawValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                              </span>
                            );
                          })()}
                          <span className="font-medium text-stone-700 bg-stone-100 px-1.5 py-0.5 rounded text-[10px]">
                            {order.scheduledDate || order.createdAt || 'Ativa'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Detailed Order Inspection & Actions */}
              {selectedOrder && (
                <div className="lg:col-span-8 space-y-6">
                  <div className="bg-white rounded-2xl border border-stone-200 p-6 sm:p-8 shadow-sm space-y-6">
                    
                    {/* Header info */}
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-stone-200 pb-6">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-editorial text-2xl font-medium text-stone-900">
                            Mala #{selectedOrder.id}
                          </span>
                          <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${statusLabels[selectedOrder.status]?.color}`}>
                            {statusLabels[selectedOrder.status]?.label}
                          </span>
                        </div>
                        <p className="text-xs text-stone-500 mt-1">
                          Cliente: <strong>{selectedOrder.customerName}</strong> · WhatsApp: {selectedOrder.customerPhone}
                        </p>
                      </div>

                      {/* Status transition dropdown & Delete Action */}
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-stone-600 font-medium">Status:</span>
                          <select
                            value={selectedOrder.status}
                            onChange={(e) => {
                              setReleaseFeedback(null);
                              onUpdateOrderStatus(selectedOrder.id, e.target.value as MalaOrder['status']);
                            }}
                            className="text-xs bg-stone-100 border border-stone-300 rounded-lg px-2.5 py-1.5 font-medium text-stone-900 cursor-pointer focus:outline-none focus:border-stone-900"
                          >
                            <option value="solicitada">Solicitada pelo Site</option>
                            <option value="em_separacao">Em Separação no Atelier</option>
                            <option value="em_rota">Em Rota / Pronta p/ Retirada</option>
                            <option value="em_provador_48h">Em Provador {currentStore.trialHours || 48}h (Com Cliente)</option>
                            <option value="devolvida">Devolvida</option>
                            <option value="concluida">Finalizada / Faturada</option>
                          </select>
                        </div>

                        {onDeleteOrder && (
                          <button
                            type="button"
                            onClick={() => {
                              setRestoreStockOnDelete(selectedOrder.status !== 'concluida');
                              setOrderToDelete(selectedOrder);
                            }}
                            className="py-1.5 px-3 bg-white hover:bg-red-50 text-stone-600 hover:text-red-600 border border-stone-200 hover:border-red-300 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
                            title={`Excluir mala #${selectedOrder.id}`}
                          >
                            <Trash2 className="w-3.5 h-3.5 text-red-500" />
                            <span>Excluir Pedido</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Direct WhatsApp Action for Selected Customer */}
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-emerald-950 flex items-center gap-1.5 uppercase tracking-wider">
                          <MessageCircle className="w-4 h-4 text-emerald-700" />
                          <span>Falar com {selectedOrder.customerName} no WhatsApp</span>
                        </div>
                        <p className="text-xs text-emerald-800">
                          Mensagem com saudação de {consultantDisplay}, protocolo #{selectedOrder.id}, itens e modalidade de entrega/retirada.
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={buildStylistToClientWhatsAppLink(selectedOrder, undefined, currentStore)}
                          target="_blank"
                          rel="noreferrer"
                          className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 shadow"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Abrir WhatsApp</span>
                        </a>
                      </div>
                    </div>

                    {/* Customer Details Box */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 p-4 rounded-xl bg-[#FAF9F5] border border-stone-200 text-xs">
                      <div>
                        <span className="text-stone-500 block text-[11px] font-semibold uppercase tracking-wider mb-0.5">Destinatária & Contato:</span>
                        <strong className="text-stone-900 text-sm block">{selectedOrder.customerName}</strong>
                        <div className="text-stone-700 font-mono mt-0.5">{selectedOrder.customerPhone}</div>
                        <span className="text-[10px] text-stone-500 mt-1 block">Protocolo: #{selectedOrder.id}</span>
                      </div>

                      <div>
                        <span className="text-stone-500 block text-[11px] font-semibold uppercase tracking-wider mb-0.5">Modalidade & Local:</span>
                        <div className="text-stone-900 font-medium leading-snug">
                          {selectedOrder.address.toLowerCase().includes("retirada") 
                            ? "Retirada Física no Balcão da Loja"
                            : `Entrega: ${selectedOrder.address}`}
                        </div>
                        <div className="text-stone-600 mt-0.5">
                          {selectedOrder.neighborhood ? `Bairro: ${selectedOrder.neighborhood}` : ""}
                          {selectedOrder.city ? ` · ${selectedOrder.city}` : ""}
                        </div>
                        {selectedOrder.deliveryInstructions && (
                          <div className="text-[11px] text-stone-600 italic mt-1 bg-white/70 p-1.5 rounded border border-stone-200">
                            Ref: {selectedOrder.deliveryInstructions}
                          </div>
                        )}
                      </div>

                      <div>
                        <span className="text-stone-500 block text-[11px] font-semibold uppercase tracking-wider mb-0.5">Data, Turno & Prazos:</span>
                        <div className="text-stone-900 font-semibold">{selectedOrder.scheduledDate}</div>
                        <div className="text-emerald-800 font-medium">{selectedOrder.scheduledTimeSlot}</div>
                        <div className="text-[11px] text-[#B84E67] font-semibold mt-1">
                          Prazo de prova: {selectedOrder.returnDeadline || `${currentStore.trialHours || 48} horas`}
                        </div>
                      </div>
                    </div>

                    {/* Items in the Bag & Validated Stock Release */}
                    <div className="space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        {(() => {
                          const m = getOrderMetrics(selectedOrder);
                          return (
                            <div>
                              <h3 className="text-xs font-semibold text-stone-900 uppercase tracking-wider">
                                {selectedOrder.status === 'devolvida'
                                  ? `Peças Devolvidas (${selectedOrder.items.length} de ${MAX_MALA_ITEMS})`
                                  : selectedOrder.status === 'concluida'
                                  ? `Peças Finalizadas (${m.soldCount} ${m.soldCount === 1 ? 'vendida' : 'vendidas'} de ${selectedOrder.items.length})`
                                  : `Peças na Mala (${selectedOrder.items.length} de ${MAX_MALA_ITEMS})`}
                              </h3>
                              {selectedOrder.status === 'devolvida' ? (
                                <span className="text-xs text-rose-700 font-medium block mt-0.5">
                                  Faturado: R$ 0,00 · Devolvido ao catálogo: R${' '}
                                  {m.returnedValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                </span>
                              ) : selectedOrder.status === 'concluida' ? (
                                <span className="text-xs text-emerald-800 font-medium block mt-0.5">
                                  Total faturado: R${' '}
                                  {m.soldValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                  {m.returnedCount > 0 && (
                                    <span className="text-rose-700">
                                      {' '}
                                      · {m.returnedCount} {m.returnedCount === 1 ? 'devolvida' : 'devolvidas'} (-R${' '}
                                      {m.returnedValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })})
                                    </span>
                                  )}
                                </span>
                              ) : (
                                <span className="text-xs text-stone-600 font-medium block mt-0.5">
                                  Total consignado: R${' '}
                                  {m.rawValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                </span>
                              )}
                            </div>
                          );
                        })()}

                        {(() => {
                          const isReturned = selectedOrder.status === 'devolvida';
                          const hasReservedItems = selectedOrder.items.some((it) =>
                            liveReservedProductIds.has(String(it.product.id).trim())
                          );

                          return (
                            <div className="flex flex-col sm:items-end gap-1">
                              <button
                                type="button"
                                disabled={isReleasingStock}
                                onClick={async () => {
                                  if (!isReturned) {
                                    const msg =
                                      'Validação: Só é possível liberar as peças no estoque quando o status do pedido estiver como "Devolvida".';
                                    setReleaseFeedback({
                                      orderId: selectedOrder.id,
                                      type: 'error',
                                      text: msg,
                                    });
                                    onShowToast?.(msg);
                                    return;
                                  }

                                  setIsReleasingStock(true);
                                  try {
                                    if (onReleaseOrderProducts) {
                                      const result = await onReleaseOrderProducts(selectedOrder.id);
                                      setReleaseFeedback({
                                        orderId: selectedOrder.id,
                                        type: result.success ? 'success' : 'error',
                                        text: result.message,
                                      });
                                    }
                                  } finally {
                                    setIsReleasingStock(false);
                                  }
                                }}
                                className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors border ${
                                  !isReturned
                                    ? 'bg-stone-100 hover:bg-amber-50 text-stone-600 border-stone-300'
                                    : hasReservedItems
                                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700'
                                    : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-300'
                                } disabled:opacity-60`}
                                title={
                                  isReturned
                                    ? 'Devolver peças desta mala de volta para pronta entrega no site'
                                    : 'Altere o status da mala para "Devolvida" para liberar as peças'
                                }
                              >
                                {!isReturned ? (
                                  <Lock className="w-3.5 h-3.5 text-amber-600" />
                                ) : (
                                  <RefreshCw className={`w-3.5 h-3.5 ${hasReservedItems ? 'text-white' : 'text-emerald-700'} ${isReleasingStock ? 'animate-spin' : ''}`} />
                                )}
                                <span>
                                  {isReleasingStock
                                    ? 'Liberando peças...'
                                    : isReturned && !hasReservedItems
                                    ? 'Peças Já Liberadas no Estoque'
                                    : 'Liberar Peças no Estoque'}
                                </span>
                              </button>

                              {!isReturned && (
                                <span className="text-[10px] text-amber-700 font-medium">
                                  Exige status &ldquo;Devolvida&rdquo; para liberar
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </div>

                      {selectedOrder.status === 'concluida' && onToggleOrderItemResolution && (
                        <div className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-[11px] text-stone-600">
                          A cliente devolveu alguma peça desta mala? Marque como <strong>Devolvida</strong> abaixo para descontar do valor faturado e liberar a peça de volta para a loja.
                        </div>
                      )}

                      {releaseFeedback && releaseFeedback.orderId === selectedOrder.id && (
                        <div
                          className={`p-3 rounded-xl border text-xs font-medium flex items-center gap-2 ${
                            releaseFeedback.type === 'error'
                              ? 'bg-amber-50 border-amber-300 text-amber-900'
                              : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                          }`}
                        >
                          {releaseFeedback.type === 'error' ? (
                            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          )}
                          <span>{releaseFeedback.text}</span>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-96 overflow-y-auto pr-1">
                        {selectedOrder.items.map((item) => {
                          const isReservedLive = liveReservedProductIds.has(String(item.product.id).trim());
                          const isItemReturned =
                            selectedOrder.status === 'devolvida' ||
                            (selectedOrder.status === 'concluida' && item.resolution === 'devolvida');
                          return (
                            <div
                              key={item.product.id}
                              className={`flex items-start gap-3 p-3 rounded-xl border ${
                                isItemReturned
                                  ? 'border-rose-200 bg-rose-50/40'
                                  : 'border-stone-200 bg-stone-50/50'
                              }`}
                            >
                              <img
                                src={getProductImageForColor(item.product, item.selectedColor)}
                                alt={item.product.name}
                                className="w-14 h-18 object-cover rounded-lg bg-stone-200 shrink-0"
                              />
                              <div className="flex-1 min-w-0">
                                <h4 className="text-xs font-semibold text-stone-900 break-words leading-snug">
                                  {item.product.name}
                                </h4>
                                <div className="text-[11px] text-stone-500 mt-0.5">
                                  Cor: {item.selectedColor || item.product.color}
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                                  <span className="bg-stone-900 text-white px-2 py-0.5 rounded text-[10px] font-semibold">
                                    Tam. {item.selectedSize}
                                  </span>
                                  {item.requestSecondarySize && item.secondarySize && (
                                    <span className="bg-amber-100 text-amber-900 border border-amber-200 px-1.5 py-0.5 rounded text-[10px]">
                                      + Reserva {item.secondarySize}
                                    </span>
                                  )}
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                                      isReservedLive
                                        ? 'bg-amber-100 text-amber-900 border-amber-200'
                                        : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                    }`}
                                  >
                                    {isReservedLive ? 'Reservada na mala' : 'Disponível no estoque'}
                                  </span>
                                </div>
                                <div className={`text-xs font-medium mt-1 tabular-nums ${isItemReturned ? 'line-through text-stone-400' : 'text-stone-900'}`}>
                                  R$ {item.product.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                </div>
                                {selectedOrder.status === 'concluida' && onToggleOrderItemResolution && (
                                  <div className="mt-2 flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onToggleOrderItemResolution(selectedOrder.id, item.product.id, 'vendida')
                                      }
                                      className={`px-2 py-1 rounded-md text-[10px] font-semibold border cursor-pointer transition-colors ${
                                        item.resolution !== 'devolvida'
                                          ? 'bg-emerald-700 text-white border-emerald-700'
                                          : 'bg-white text-stone-600 border-stone-300 hover:bg-stone-100'
                                      }`}
                                    >
                                      Vendida
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onToggleOrderItemResolution(selectedOrder.id, item.product.id, 'devolvida')
                                      }
                                      className={`px-2 py-1 rounded-md text-[10px] font-semibold border cursor-pointer transition-colors ${
                                        item.resolution === 'devolvida'
                                          ? 'bg-rose-600 text-white border-rose-600'
                                          : 'bg-white text-stone-600 border-stone-300 hover:bg-rose-50 hover:text-rose-700'
                                      }`}
                                    >
                                      Devolvida
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 4: JANELA PROMOCIONAL & DATAS ESPECIAIS                     */}
        {/* =============================================================== */}
        {activeTab === 'specialDates' && (
          <SpecialDatesManager
            currentCampaign={specialCampaign}
            onSaveCampaign={(camp) => {
              if (onSaveSpecialCampaign) {
                onSaveSpecialCampaign(camp);
              }
            }}
            onTestLiveModal={() => {
              if (onTestLiveSpecialModal) {
                onTestLiveSpecialModal();
              }
            }}
          />
        )}

        {/* =============================================================== */}
        {/* TAB 5: INTEGRAÇÃO SUPABASE & NUVEM (SOMENTE ADM)                */}
        {/* =============================================================== */}
        {activeTab === 'supabase' && isSuperAdmin && (
          <SupabaseSyncManager
            products={products}
            onProductsUpdatedFromCloud={(cloudProducts) => {
              if (onProductsUpdatedFromCloud) {
                onProductsUpdatedFromCloud(cloudProducts);
              }
            }}
            onShowToast={(msg) => {
              if (onShowToast) {
                onShowToast(msg);
              }
            }}
          />
        )}

        {/* =============================================================== */}
        {/* TAB 6: GESTÃO MULTI-LOJAS & CONFIGURAÇÕES (SOMENTE ADM)         */}
        {/* =============================================================== */}
        {activeTab === 'stores' && isSuperAdmin && (
          <StoreManager
            onShowToast={onShowToast}
            onReturnToStore={onReturnToStore}
          />
        )}

      </div>

      {/* Modal para Alterar Senha / PIN da Loja Atual */}
      {isChangingPin && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-[#F2DEE4] space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between border-b border-[#F2DEE4] pb-3">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-[#B84E67]" />
                <h3 className="font-editorial text-lg font-medium text-[#181316]">
                  Alterar Senha da Loja
                </h3>
              </div>
              <button
                onClick={() => {
                  setIsChangingPin(false);
                  setPinChangeSuccess(false);
                  setPinChangeError(null);
                }}
                className="text-stone-400 hover:text-stone-700 text-xs font-semibold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-[#5A4D54]">
              Defina uma nova senha para proteger o painel da loja <strong>{currentStore.name}</strong> ({currentStore.consultantName || 'Consultora'}).
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (newPinValue.trim().length < 3) {
                  setPinChangeError('A senha deve ter pelo menos 3 caracteres.');
                  return;
                }
                setPinChangeError(null);
                if (onUpdatePin) {
                  onUpdatePin(newPinValue.trim());
                }
                setPinChangeSuccess(true);
                setTimeout(() => {
                  setPinChangeSuccess(false);
                  setIsChangingPin(false);
                  setNewPinValue('');
                }, 1800);
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-semibold text-[#181316] mb-1">
                  Nova Senha / PIN da Loja
                </label>
                <input
                  type="password"
                  required
                  placeholder="Digite a nova senha segura"
                  value={newPinValue}
                  onChange={(e) => {
                    setNewPinValue(e.target.value);
                    if (pinChangeError) setPinChangeError(null);
                  }}
                  className="w-full text-sm px-3.5 py-2.5 border border-[#F0D5DD] rounded-xl focus:outline-none focus:border-[#B84E67]"
                />
              </div>

              {pinChangeError && (
                <div className="text-xs text-red-700 bg-red-50 border border-red-200 p-2 rounded-lg text-center font-medium">
                  {pinChangeError}
                </div>
              )}

              {pinChangeSuccess && (
                <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 p-2 rounded-lg text-center font-medium">
                  Senha da loja alterada com sucesso!
                </div>
              )}

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsChangingPin(false)}
                  className="flex-1 py-2 text-xs text-stone-600 border border-stone-200 rounded-lg hover:bg-stone-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 text-xs font-semibold bg-[#181316] text-[#FAF6F7] rounded-lg hover:bg-[#2A2025] cursor-pointer"
                >
                  Salvar Nova Senha
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal para Alterar Senha Master do ADM das Aplicações */}
      {isSuperAdmin && isChangingAdmPin && onUpdateMasterAdminPin && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-indigo-200 space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between border-b border-[#F2DEE4] pb-3">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-indigo-700" />
                <h3 className="font-editorial text-lg font-medium text-[#181316]">
                  Senha do ADM das Aplicações
                </h3>
              </div>
              <button
                onClick={() => {
                  setIsChangingAdmPin(false);
                  setAdmPinChangeSuccess(false);
                }}
                className="text-stone-400 hover:text-stone-700 text-xs font-semibold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-[#5A4D54]">
              Altere a senha master que libera o painel Multi-Lojas e administração da plataforma.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (newAdmPinValue.trim().length < 4) return;
                onUpdateMasterAdminPin(newAdmPinValue.trim());
                setAdmPinChangeSuccess(true);
                setTimeout(() => {
                  setAdmPinChangeSuccess(false);
                  setIsChangingAdmPin(false);
                  setNewAdmPinValue('');
                }, 1500);
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-semibold text-[#181316] mb-1">
                  Nova Senha Master ADM (mínimo 4 caracteres)
                </label>
                <input
                  type="password"
                  required
                  minLength={4}
                  placeholder="Digite a nova senha master"
                  value={newAdmPinValue}
                  onChange={(e) => setNewAdmPinValue(e.target.value)}
                  className="w-full text-sm px-3.5 py-2.5 border border-[#F0D5DD] rounded-xl focus:outline-none focus:border-indigo-600"
                />
              </div>
              {admPinChangeSuccess && (
                <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 p-2 rounded-lg text-center font-medium">
                  Senha do ADM atualizada com sucesso!
                </div>
              )}
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsChangingAdmPin(false)}
                  className="flex-1 py-2 text-xs text-stone-600 border border-stone-200 rounded-lg hover:bg-stone-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 text-xs font-semibold bg-indigo-950 text-white rounded-lg hover:bg-indigo-900 cursor-pointer"
                >
                  Salvar Senha ADM
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal para Substituir Foto, Descrição e Valores */}
      {isEditModalOpen && (
        <EditProductModal
          key={editingProduct ? editingProduct.id : 'new-product'}
          product={editingProduct}
          isOpen={isEditModalOpen}
          onClose={() => {
            setIsEditModalOpen(false);
            setEditingProduct(null);
          }}
          onSaveProduct={(savedProd) => {
            if (editingProduct && onUpdateProduct) {
              onUpdateProduct(savedProd);
            } else if (onAddProduct) {
              onAddProduct(savedProd);
            }
            setIsEditModalOpen(false);
            setEditingProduct(null);
          }}
          onDeleteProduct={(id) => {
            if (onDeleteProduct) {
              onDeleteProduct(id);
            }
            setIsEditModalOpen(false);
            setEditingProduct(null);
            setProductToDelete(null);
            setActiveTab('products');
          }}
        />
      )}

      {/* Modal para Substituir Fotos das 3 Seções da Loja */}
      <StoreSectionImagesModal
        isOpen={isSectionImagesModalOpen}
        onClose={() => setIsSectionImagesModalOpen(false)}
        store={currentStore}
        onSaveImages={(images) => {
          saveStoreConfig({
            ...currentStore,
            collectionImageUrl: images.collectionImageUrl,
            heroImageUrl: images.heroImageUrl,
            malaSectionImageUrl: images.malaSectionImageUrl,
          });
          onShowToast?.('Fotos das seções da loja atualizadas com sucesso!');
        }}
        onShowToast={onShowToast}
      />

            {/* Modal para Alterar Senha do Banco de Dados */}
      {isChangingDbPin && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-[#F2DEE4] space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between border-b border-[#F2DEE4] pb-3">
              <div className="flex items-center gap-2">
                <Database className="w-5 h-5 text-cyan-600" />
                <h3 className="font-editorial text-lg font-medium text-[#181316]">
                  Nova Senha do Banco de Dados
                </h3>
              </div>
              <button
                onClick={() => {
                  setIsChangingDbPin(false);
                  setDbPinChangeSuccess(false);
                }}
                className="text-stone-400 hover:text-stone-700 text-xs font-semibold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-[#5A4D54]">
              Defina uma senha exclusiva para proteger a área de configuração e sincronização do Banco de Dados.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (newDbPinValue.trim().length < 3) {
                  return;
                }
                const clean = newDbPinValue.trim();
                setDbPin(clean);
                localStorage.setItem('jb_db_pin', clean);
                setDbPinChangeSuccess(true);
                setTimeout(() => {
                  setDbPinChangeSuccess(false);
                  setIsChangingDbPin(false);
                  setNewDbPinValue('');
                  setIsDbUnlocked(true);
                }, 1500);
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-semibold text-[#181316] mb-1">
                  Nova Senha do Banco de Dados (mínimo 3 caracteres)
                </label>
                <input
                  type="password"
                  required
                  minLength={3}
                  placeholder="Ex: nova_senha_bd_2026"
                  value={newDbPinValue}
                  onChange={(e) => setNewDbPinValue(e.target.value)}
                  className="w-full text-sm px-3.5 py-2.5 border border-[#F0D5DD] rounded-xl focus:outline-none focus:border-[#B84E67]"
                />
              </div>
              {dbPinChangeSuccess && (
                <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 p-2 rounded-lg text-center font-medium">
                  Senha do Banco de Dados atualizada com sucesso!
                </div>
              )}
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsChangingDbPin(false)}
                  className="flex-1 py-2 text-xs text-stone-600 border border-stone-200 rounded-lg hover:bg-stone-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 text-xs font-semibold text-white bg-[#141113] hover:bg-[#251E22] rounded-lg transition-colors cursor-pointer shadow-xs"
                >
                  Salvar Senha
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

            {/* Modal Seguro de Confirmação para Excluir Pedido de Mala */}
      {orderToDelete && (
        <div className="fixed inset-0 z-50 bg-stone-900/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-red-100 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-stone-900 text-base">
                  Excluir Pedido de Mala
                </h3>
                <p className="text-xs text-stone-500">
                  Protocolo #{orderToDelete.id}
                </p>
              </div>
            </div>

            <div className="bg-[#FAF9F5] p-3.5 rounded-xl border border-stone-200 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-stone-500">Cliente:</span>
                <strong className="text-stone-900">{orderToDelete.customerName}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-500">WhatsApp:</span>
                <span className="text-stone-700">{orderToDelete.customerPhone}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-500">Total de Peças:</span>
                <span className="font-bold text-[#B84E67]">{orderToDelete.items.length} itens</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-500">Status Atual:</span>
                <span className="font-semibold text-stone-700">
                  {statusLabels[orderToDelete.status]?.label || orderToDelete.status}
                </span>
              </div>
            </div>

            {/* Opção para devolver as peças da mala ao estoque ao excluir o pedido */}
            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 cursor-pointer">
              <input
                type="checkbox"
                checked={restoreStockOnDelete}
                onChange={(e) => setRestoreStockOnDelete(e.target.checked)}
                className="rounded text-emerald-600 focus:ring-emerald-500 mt-0.5"
              />
              <div className="text-xs">
                <span className="font-bold text-emerald-950 block">Liberar peças no estoque da loja</span>
                <span className="text-emerald-800 text-[11px] leading-tight block mt-0.5">
                  {orderToDelete.status === 'concluida'
                    ? 'Marque apenas se a venda foi cancelada e as peças devem voltar ao estoque.'
                    : 'Reativa automaticamente as peças desta mala para pronta entrega no site (exceto se estiverem em outro pedido ativo).'}
                </span>
              </div>
            </label>

            <p className="text-xs text-stone-600 leading-relaxed">
              Tem certeza que deseja excluir o pedido <strong className="text-stone-900">#{orderToDelete.id}</strong>? Essa ação removerá o pedido da lista de malas.
            </p>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setOrderToDelete(null)}
                className="flex-1 py-2.5 px-4 text-xs font-semibold text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-xl transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onDeleteOrder && orderToDelete) {
                    onDeleteOrder(orderToDelete.id, restoreStockOnDelete);
                    if (selectedOrderId === orderToDelete.id) {
                      const remaining = orders.filter((o) => o.id !== orderToDelete.id);
                      setSelectedOrderId(remaining[0]?.id || '');
                    }
                  }
                  setOrderToDelete(null);
                }}
                className="flex-1 py-2.5 px-4 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Sim, Excluir Pedido</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Seguro de Confirmação para Excluir Apenas a Peça Escolhida */}
      {productToDelete && (
        <div className="fixed inset-0 z-50 bg-stone-900/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-red-100 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-stone-900 text-base">
                  Excluir Peça do Catálogo
                </h3>
                <p className="text-xs text-stone-500">
                  Confirmação de exclusão individual
                </p>
              </div>
            </div>

            <div className="bg-[#FAF6F7] p-3.5 rounded-xl border border-[#F0D5DD] flex items-center gap-3">
              <img
                src={productToDelete.image}
                alt={productToDelete.name}
                className="w-14 h-16 object-cover rounded-lg bg-stone-100 shrink-0 border border-stone-200"
              />
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-bold uppercase text-[#B84E67] block">
                  {productToDelete.category}
                </span>
                <h4 className="text-xs font-bold text-stone-900 truncate" title={productToDelete.name}>
                  {productToDelete.name}
                </h4>
                <div className="text-[11px] text-stone-500">
                  Cor: {productToDelete.color}
                </div>
                <div className="text-xs font-extrabold text-[#B84E67] mt-0.5">
                  R$ {productToDelete.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </div>
              </div>
            </div>

            <p className="text-xs text-stone-600 leading-relaxed">
              Você tem certeza de que deseja excluir <strong className="text-stone-900">somente esta peça</strong> do catálogo? Ao confirmar, ela será removida imediatamente da loja e o catálogo será atualizado na página.
            </p>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setProductToDelete(null)}
                className="flex-1 py-2.5 px-4 text-xs font-semibold text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-xl transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onDeleteProduct && productToDelete) {
                    onDeleteProduct(productToDelete.id);
                  }
                  setProductToDelete(null);
                  setIsEditModalOpen(false);
                  setEditingProduct(null);
                  setActiveTab('products');
                }}
                className="flex-1 py-2.5 px-4 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Sim, Excluir Esta Peça</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
