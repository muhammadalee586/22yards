import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { CartItem, Product } from '@/types';

interface CartState {
  items: CartItem[];
  hasHydrated: boolean;
  isDrawerOpen: boolean;
  setHasHydrated: (hydrated: boolean) => void;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (product: Product, quantity: number) => void;
  removeItem: (productId: number) => void;
  restoreItem: (item: CartItem, index?: number) => void;
  updateQuantity: (productId: number, quantity: number) => void;
  clearCart: () => void;
  getTotalPrice: () => number;
  getTotalItems: () => number;
}

function clampToStock(quantity: number, product: Product): number {
  if (typeof product.stock === 'number' && product.stock > 0) {
    return Math.min(quantity, product.stock);
  }
  return quantity;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      hasHydrated: false,
      isDrawerOpen: false,
      setHasHydrated: (hydrated) => set({ hasHydrated: hydrated }),
      openDrawer: () => set({ isDrawerOpen: true }),
      closeDrawer: () => set({ isDrawerOpen: false }),
      addItem: (product, quantity) => {
        if (!product.is_available || product.stock <= 0) return;
        const currentItems = get().items;
        const existingItem = currentItems.find(item => item.product.id === product.id);

        if (existingItem) {
          const nextQty = clampToStock(existingItem.quantity + quantity, product);
          set({
            items: currentItems.map(item =>
              item.product.id === product.id
                ? { ...item, product, quantity: nextQty }
                : item
            ),
          });
        } else {
          set({
            items: [...currentItems, { product, quantity: clampToStock(quantity, product) }],
          });
        }
      },
      removeItem: (productId) => {
        set({
          items: get().items.filter(item => item.product.id !== productId),
        });
      },
      restoreItem: (item, index) => {
        const currentItems = get().items;
        const existingItem = currentItems.find(i => i.product.id === item.product.id);
        if (existingItem) {
          set({
            items: currentItems.map(i =>
              i.product.id === item.product.id
                ? { ...i, quantity: clampToStock(i.quantity + item.quantity, item.product) }
                : i
            ),
          });
          return;
        }
        const nextItems = [...currentItems];
        const targetIndex =
          typeof index === 'number' && index >= 0 && index <= nextItems.length
            ? index
            : nextItems.length;
        nextItems.splice(targetIndex, 0, item);
        set({ items: nextItems });
      },
      updateQuantity: (productId, quantity) => {
        if (quantity <= 0) {
          get().removeItem(productId);
          return;
        }
        set({
          items: get().items.map(item =>
            item.product.id === productId
              ? { ...item, quantity: clampToStock(quantity, item.product) }
              : item
          ),
        });
      },
      clearCart: () => set({ items: [] }),
      getTotalPrice: () => {
        return get().items.reduce((total, item) => total + (parseFloat(item.product.price) || 0) * item.quantity, 0);
      },
      getTotalItems: () => {
        return get().items.reduce((total, item) => total + item.quantity, 0);
      },
    }),
    {
      name: 'cart-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ items: state.items }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
