"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from "react";
import { toast } from "sonner";
import {
  CartShopGroup,
  CartStatePayload,
  CartValidation,
  GuestCartItemRecord,
  HybridCartItem,
  Product,
} from "@/types";
import { useAuthStore } from "@/lib/stores/useAuthStore";
import { productService } from "@/services/product.service";
import {
  buildGuestCartState,
  cartService,
  clearGuestCartStorage,
  clearPendingSyncAttempt,
  computeGuestPayloadHash,
  createEmptyCartState,
  deduplicateGuestItems,
  generateSyncId,
  readGuestCartStorage,
  readPendingSyncAttempt,
  writeGuestCartStorage,
  writePendingSyncAttempt,
} from "@/services/cart.service";
import { ApiError } from "@/lib/api/errors";

export type {
  CartShopGroup,
  CartValidationState,
  CartValidationIssue,
  HybridCartItem,
} from "@/types";
export type CartItem = HybridCartItem;

export type CartMode = "guest" | "customer" | "restricted";

export interface CartShopInfo {
  id: string;
  name: string;
  logo?: string | null;
  city?: string;
  deliveryInfo?: string;
  deliveryFee?: number | null;
}

export interface CartContextType {
  mode: CartMode;
  items: HybridCartItem[];
  shopGroups: CartShopGroup[];
  validation: CartValidation;
  itemsCount: number;
  subtotal: number;
  currency: string;
  /** Single shop metadata only when cart contains exactly 1 shop */
  activeShop: CartShopInfo | null;
  isLoading: boolean;
  isSyncing: boolean;
  syncError: string | null;
  cartError: string | null;
  isClearing: boolean;
  isAddingProductId: string | null;
  isItemUpdating: (itemId: string) => boolean;
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  addToCart: (
    product: Product,
    shop?: CartShopInfo,
    quantity?: number,
  ) => Promise<boolean>;
  updateQuantity: (itemId: string, quantity: number) => Promise<void>;
  removeFromCart: (itemId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  refreshCart: () => Promise<void>;
  retryGuestSync: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

function extractFriendlyCartError(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.statusCode === 401) {
      return "Your session expired. Please sign in again to manage your cart.";
    }
    if (err.statusCode === 403) {
      return "Shopping cart actions are available for customer accounts only.";
    }
    return err.message || fallback;
  }
  return err instanceof Error ? err.message : fallback;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const hasCheckedSession = useAuthStore((s) => s.hasCheckedSession);

  const mode: CartMode = useMemo(() => {
    if (!hasCheckedSession) return "guest";
    if (!isAuthenticated || !user) return "guest";
    if (user.role === "CUSTOMER") return "customer";
    return "restricted";
  }, [hasCheckedSession, isAuthenticated, user]);

  const customerUserId = mode === "customer" ? (user?.id ?? null) : null;

  const [cart, setCart] = useState<CartStatePayload>(() =>
    createEmptyCartState(),
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [cartError, setCartError] = useState<string | null>(null);
  const [isClearing, setIsClearing] = useState(false);
  const [isAddingProductId, setIsAddingProductId] = useState<string | null>(
    null,
  );
  const [updatingItemIds, setUpdatingItemIds] = useState<
    Record<string, number>
  >({});
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Refs for race-free async transitions and per-item serialized mutations
  const modeRef = useRef<CartMode>(mode);
  const prevCustomerIdRef = useRef<string | null>(null);
  const guestProductCacheRef = useRef<Map<string, Product>>(new Map());
  const guestRecordsRef = useRef<GuestCartItemRecord[]>([]);
  const cartRef = useRef<CartStatePayload>(cart);
  const itemQueuesRef = useRef<Map<string, Promise<void>>>(new Map());
  const pendingSyncRef = useRef<{ syncId: string; payloadHash: string } | null>(
    null,
  );
  const syncedCustomerRef = useRef<string | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const markItemUpdating = useCallback((itemId: string, delta: 1 | -1) => {
    if (!isMountedRef.current) return;
    setUpdatingItemIds((prev) => {
      const nextCount = (prev[itemId] || 0) + delta;
      if (nextCount <= 0) {
        const clone = { ...prev };
        delete clone[itemId];
        return clone;
      }
      return { ...prev, [itemId]: nextCount };
    });
  }, []);

  const enqueueForItem = useCallback(
    (itemId: string, task: () => Promise<void>): Promise<void> => {
      const prev = itemQueuesRef.current.get(itemId) ?? Promise.resolve();
      const next = prev
        .catch(() => undefined)
        .then(async () => {
          markItemUpdating(itemId, 1);
          try {
            await task();
          } finally {
            markItemUpdating(itemId, -1);
          }
        });
      itemQueuesRef.current.set(itemId, next);
      next.finally(() => {
        if (itemQueuesRef.current.get(itemId) === next) {
          itemQueuesRef.current.delete(itemId);
        }
      });
      return next;
    },
    [markItemUpdating],
  );

  // Hydrate guest `{ productId, quantity }` records using public product APIs
  const hydrateGuestRecords = useCallback(
    async (records: GuestCartItemRecord[], showLoader = false) => {
      const deduped = deduplicateGuestItems(records);
      guestRecordsRef.current = deduped;

      if (deduped.length === 0) {
        if (isMountedRef.current && modeRef.current === "guest") {
          setCart(createEmptyCartState());
          setCartError(null);
          setIsLoading(false);
        }
        return;
      }

      if (showLoader && isMountedRef.current) {
        setIsLoading(true);
      }

      const productMap = new Map<string, Product>();
      const failedIds = new Set<string>();

      const results = await Promise.allSettled(
        deduped.map((rec) =>
          productService.getPublicProductById(rec.productId),
        ),
      );

      results.forEach((result, idx) => {
        const productId = deduped[idx].productId;
        if (result.status === "fulfilled" && result.value?.data?.id) {
          productMap.set(productId, result.value.data);
          guestProductCacheRef.current.set(productId, result.value.data);
        } else {
          // Only fall back to cached product on transient network error if not 404/400
          const reason = result.status === "rejected" ? result.reason : null;
          const isMissing =
            reason instanceof ApiError &&
            (reason.statusCode === 404 || reason.statusCode === 400);
          const cached = !isMissing
            ? guestProductCacheRef.current.get(productId)
            : undefined;
          if (cached) {
            productMap.set(productId, cached);
          } else {
            failedIds.add(productId);
          }
        }
      });

      if (!isMountedRef.current || modeRef.current !== "guest") return;
      const nextState = buildGuestCartState(deduped, productMap, failedIds);
      setCart(nextState);
      setCartError(null);
      setIsLoading(false);
    },
    [],
  );

  // Authoritative authenticated cart fetch (CUSTOMER only; never writes to localStorage)
  const fetchAuthenticatedCart = useCallback(async (showLoader = false) => {
    if (modeRef.current !== "customer") return;
    if (showLoader && isMountedRef.current) {
      setIsLoading(true);
    }
    try {
      const res = await cartService.getCart();
      if (!isMountedRef.current || modeRef.current !== "customer") return;
      setCart(res.data);
      setCartError(null);
    } catch (err) {
      if (!isMountedRef.current || modeRef.current !== "customer") return;
      setCartError(
        extractFriendlyCartError(err, "Unable to load your shopping cart."),
      );
    } finally {
      if (isMountedRef.current && showLoader) {
        setIsLoading(false);
      }
    }
  }, []);

  // Idempotent guest-to-customer sync using stable UUID syncId across retries
  const runGuestSyncAndLoad = useCallback(
    async (userId: string, forceRetry = false) => {
      const guestItems = readGuestCartStorage();

      if (guestItems.length === 0) {
        pendingSyncRef.current = null;
        clearPendingSyncAttempt();
        syncedCustomerRef.current = userId;
        if (isMountedRef.current) {
          setSyncError(null);
          setIsSyncing(false);
        }
        await fetchAuthenticatedCart(true);
        return;
      }

      if (!forceRetry && syncedCustomerRef.current === userId) {
        await fetchAuthenticatedCart(false);
        return;
      }

      const payloadHash = computeGuestPayloadHash(guestItems);
      const existingAttempt =
        pendingSyncRef.current ?? readPendingSyncAttempt();

      // Reuse exact same syncId if retrying identical guest cart payload
      const syncId =
        existingAttempt && existingAttempt.payloadHash === payloadHash
          ? existingAttempt.syncId
          : generateSyncId();

      const attempt = { syncId, payloadHash };
      pendingSyncRef.current = attempt;
      writePendingSyncAttempt(attempt);

      if (isMountedRef.current) {
        setIsSyncing(true);
        setSyncError(null);
      }

      try {
        await cartService.syncGuestCart({ syncId, items: guestItems });
        // Clear guest storage and sync attempt ONLY after server confirms success
        clearGuestCartStorage();
        guestRecordsRef.current = [];
        pendingSyncRef.current = null;
        clearPendingSyncAttempt();
        syncedCustomerRef.current = userId;

        if (!isMountedRef.current || modeRef.current !== "customer") return;
        setSyncError(null);
        await fetchAuthenticatedCart(false);

        const count = guestItems.reduce((sum, i) => sum + i.quantity, 0);
        toast.success("Bag synced to your account", {
          description: `${count} saved ${count === 1 ? "item" : "items"} merged into your cart.`,
        });
      } catch (err) {
        if (!isMountedRef.current || modeRef.current !== "customer") return;
        const msg = extractFriendlyCartError(
          err,
          "Could not sync your saved guest items. Your items remain safe—please retry.",
        );
        setSyncError(msg);
        // Still load existing DB cart so user can inspect their account bag
        await fetchAuthenticatedCart(false);
      } finally {
        if (isMountedRef.current) {
          setIsSyncing(false);
        }
      }
    },
    [fetchAuthenticatedCart],
  );

  // React to auth & role transitions cleanly
  useEffect(() => {
    if (!hasCheckedSession) return;

    const prevCustomerId = prevCustomerIdRef.current;

    if (mode === "customer" && customerUserId) {
      prevCustomerIdRef.current = customerUserId;
      void runGuestSyncAndLoad(customerUserId, false);
      return;
    }

    // Handle logout from CUSTOMER session without deleting DB cart
    if (prevCustomerId && mode !== "customer") {
      prevCustomerIdRef.current = null;
      syncedCustomerRef.current = null;
      pendingSyncRef.current = null;
      clearPendingSyncAttempt();
      itemQueuesRef.current.clear();
      setUpdatingItemIds({});
      setSyncError(null);
      setCartError(null);
      setIsSyncing(false);
      setIsLoading(false);
      setCart(createEmptyCartState());
      guestRecordsRef.current = [];
      guestProductCacheRef.current.clear();
      return;
    }

    if (mode === "restricted") {
      setSyncError(null);
      setCartError(null);
      setIsSyncing(false);
      setIsLoading(false);
      setCart(createEmptyCartState());
      return;
    }

    // Clean initial guest hydration (never writes prices to localStorage)
    const saved = readGuestCartStorage();
    void hydrateGuestRecords(saved, saved.length > 0);
  }, [
    hasCheckedSession,
    mode,
    customerUserId,
    runGuestSyncAndLoad,
    hydrateGuestRecords,
  ]);

  const retryGuestSync = useCallback(async () => {
    if (modeRef.current !== "customer" || !customerUserId) return;
    await runGuestSyncAndLoad(customerUserId, true);
  }, [customerUserId, runGuestSyncAndLoad]);

  const refreshCart = useCallback(async () => {
    if (modeRef.current === "customer") {
      await fetchAuthenticatedCart(true);
      return;
    }
    if (modeRef.current === "guest") {
      const saved = readGuestCartStorage();
      await hydrateGuestRecords(saved, true);
    }
  }, [fetchAuthenticatedCart, hydrateGuestRecords]);

  const addToCart = useCallback(
    async (
      product: Product,
      _shopArg?: CartShopInfo,
      quantity = 1,
    ): Promise<boolean> => {
      const safeQty = Math.max(1, Math.floor(Number(quantity) || 1));

      if (modeRef.current === "restricted") {
        toast.error("Customer account required", {
          description:
            "Please sign in with a customer account to add items to a shopping bag.",
        });
        return false;
      }

      if (
        product.stock <= 0 ||
        product.status !== "ACTIVE" ||
        product.availability === "OUT_OF_STOCK"
      ) {
        toast.error("Item unavailable", {
          description: `"${product.name}" is currently out of stock or unavailable.`,
        });
        return false;
      }

      setIsAddingProductId(product.id);

      try {
        if (modeRef.current === "customer") {
          const res = await cartService.addItem(product.id, safeQty);
          if (!isMountedRef.current) return false;
          setCart(res.data);
          setCartError(null);
          setIsDrawerOpen(true);
          return true;
        }

        // Guest mode: persist ONLY `{ productId, quantity }`
        const current = readGuestCartStorage();
        const existingIdx = current.findIndex(
          (r) => r.productId === product.id,
        );
        let nextRecords: GuestCartItemRecord[];

        if (existingIdx > -1) {
          const maxStock = product.stock > 0 ? product.stock : 99;
          const mergedQty = Math.min(
            maxStock,
            current[existingIdx].quantity + safeQty,
          );
          if (
            mergedQty === current[existingIdx].quantity &&
            current[existingIdx].quantity >= maxStock
          ) {
            toast.info("Maximum available stock reached", {
              description: `Only ${maxStock} unit(s) of "${product.name}" are available.`,
            });
            setIsDrawerOpen(true);
            return false;
          }
          nextRecords = current.map((rec, idx) =>
            idx === existingIdx
              ? { productId: rec.productId, quantity: mergedQty }
              : rec,
          );
        } else {
          const maxStock = product.stock > 0 ? product.stock : safeQty;
          nextRecords = [
            ...current,
            { productId: product.id, quantity: Math.min(maxStock, safeQty) },
          ];
        }

        writeGuestCartStorage(nextRecords);
        guestProductCacheRef.current.set(product.id, product);
        // Any modification before login starts a fresh sync attempt identity
        pendingSyncRef.current = null;
        clearPendingSyncAttempt();

        await hydrateGuestRecords(nextRecords, false);
        if (isMountedRef.current) {
          setIsDrawerOpen(true);
        }
        return true;
      } catch (err) {
        const msg = extractFriendlyCartError(
          err,
          "Unable to add this item to your cart.",
        );
        if (isMountedRef.current) {
          setCartError(msg);
        }
        toast.error("Could not add to cart", { description: msg });
        return false;
      } finally {
        if (isMountedRef.current) {
          setIsAddingProductId((curr) => (curr === product.id ? null : curr));
        }
      }
    },
    [hydrateGuestRecords],
  );

  const removeFromCart = useCallback(
    async (itemId: string): Promise<void> => {
      if (modeRef.current === "restricted") return;

      await enqueueForItem(itemId, async () => {
        if (modeRef.current === "customer") {
          try {
            const res = await cartService.removeItem(itemId);
            if (!isMountedRef.current) return;
            setCart(res.data);
            setCartError(null);
          } catch (err) {
            const msg = extractFriendlyCartError(
              err,
              "Unable to remove item from cart.",
            );
            toast.error("Remove failed", { description: msg });
            await fetchAuthenticatedCart(false);
          }
          return;
        }

        const nextRecords = guestRecordsRef.current.filter(
          (r) => r.productId !== itemId,
        );
        writeGuestCartStorage(nextRecords);
        pendingSyncRef.current = null;
        clearPendingSyncAttempt();
        await hydrateGuestRecords(nextRecords, false);
      });
    },
    [enqueueForItem, fetchAuthenticatedCart, hydrateGuestRecords],
  );

  const updateQuantity = useCallback(
    async (itemId: string, quantity: number): Promise<void> => {
      if (modeRef.current === "restricted") return;

      const targetQty = Math.floor(Number(quantity));
      if (!Number.isFinite(targetQty) || targetQty <= 0) {
        await removeFromCart(itemId);
        return;
      }

      await enqueueForItem(itemId, async () => {
        if (modeRef.current === "customer") {
          try {
            const res = await cartService.updateItem(itemId, targetQty);
            if (!isMountedRef.current) return;
            setCart(res.data);
            setCartError(null);
          } catch (err) {
            const msg = extractFriendlyCartError(
              err,
              "Unable to update item quantity.",
            );
            toast.error("Quantity update failed", { description: msg });
            await fetchAuthenticatedCart(false);
          }
          return;
        }

        const cachedProduct = guestProductCacheRef.current.get(itemId);
        const maxStock =
          cachedProduct && cachedProduct.stock > 0 ? cachedProduct.stock : null;
        const clampedQty =
          maxStock !== null ? Math.min(maxStock, targetQty) : targetQty;

        if (maxStock !== null && targetQty > maxStock) {
          toast.info("Stock limit reached", {
            description: `Only ${maxStock} unit(s) available for this item.`,
          });
        }

        const nextRecords = guestRecordsRef.current.map((rec) =>
          rec.productId === itemId
            ? { productId: rec.productId, quantity: clampedQty }
            : rec,
        );
        writeGuestCartStorage(nextRecords);
        pendingSyncRef.current = null;
        clearPendingSyncAttempt();
        await hydrateGuestRecords(nextRecords, false);
      });
    },
    [
      enqueueForItem,
      removeFromCart,
      fetchAuthenticatedCart,
      hydrateGuestRecords,
    ],
  );

  const clearCart = useCallback(async (): Promise<void> => {
    if (modeRef.current === "restricted") return;

    setIsClearing(true);
    try {
      if (modeRef.current === "customer") {
        const res = await cartService.clearCart();
        if (!isMountedRef.current) return;
        setCart(
          res.data.items.length === 0 ? res.data : createEmptyCartState(),
        );
        setCartError(null);
        toast.success("Shopping bag cleared");
        return;
      }

      clearGuestCartStorage();
      guestRecordsRef.current = [];
      pendingSyncRef.current = null;
      clearPendingSyncAttempt();
      if (isMountedRef.current) {
        setCart(createEmptyCartState());
        setCartError(null);
        toast.success("Shopping bag cleared");
      }
    } catch (err) {
      const msg = extractFriendlyCartError(
        err,
        "Unable to clear your shopping bag.",
      );
      toast.error("Could not clear bag", { description: msg });
    } finally {
      if (isMountedRef.current) {
        setIsClearing(false);
      }
    }
  }, []);

  const isItemUpdating = useCallback(
    (itemId: string) => Boolean(updatingItemIds[itemId]),
    [updatingItemIds],
  );

  const activeShop: CartShopInfo | null = useMemo(() => {
    if (cart.shopGroups.length !== 1) return null;
    const only = cart.shopGroups[0];
    return {
      id: only.shopId,
      name: only.shopName,
      logo: only.shopLogo ?? null,
      city: only.shopCity,
    };
  }, [cart.shopGroups]);

  const value = useMemo<CartContextType>(
    () => ({
      mode,
      items: cart.items,
      shopGroups: cart.shopGroups,
      validation: cart.validation,
      itemsCount: cart.itemsCount,
      subtotal: cart.subtotal,
      currency: cart.currency,
      activeShop,
      isLoading,
      isSyncing,
      syncError,
      cartError,
      isClearing,
      isAddingProductId,
      isItemUpdating,
      isDrawerOpen,
      openDrawer: () => setIsDrawerOpen(true),
      closeDrawer: () => setIsDrawerOpen(false),
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      refreshCart,
      retryGuestSync,
    }),
    [
      mode,
      cart,
      activeShop,
      isLoading,
      isSyncing,
      syncError,
      cartError,
      isClearing,
      isAddingProductId,
      isItemUpdating,
      isDrawerOpen,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      refreshCart,
      retryGuestSync,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within a CartProvider");
  return ctx;
}
