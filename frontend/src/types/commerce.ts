export type Item = {
  dish_id: string;
  name: string;
  quantity: number;
  price: number;
  allergens: string[];
};
export type Cart = {
  items: Item[];
  version: number;
  total: number;
  eta_minutes: number;
  over_budget: boolean;
  max_total: number | null;
  restaurant_id: string | null;
};
export type Preview = Cart & {
  address: string;
  confirmation_id?: string;
  expires_at: string;
  requires_second_approval: boolean;
};
export type Dish = {
  id: string;
  name: string;
  price: number;
  spice_level: number;
  eta_minutes: number;
  rating: number;
  veg_type: string;
  allergens: string[];
  jain_friendly: boolean;
};
export type Restaurant = {
  id: string;
  name: string;
  cuisine: string;
  rating: number;
  min_price: number;
  eta_minutes: number;
  matches: number;
};
export type Order = {
  order_id: string;
  total: number;
  eta_minutes: number;
  placed_at: string;
  status: string;
  estimated_delivery?: string;
  address?: string;
  items?: { name: string; quantity: number; unit_price_paise: number }[];
  history?: { status: string; occurred_at: string }[];
};
