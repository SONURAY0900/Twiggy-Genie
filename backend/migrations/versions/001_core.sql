CREATE TABLE twiggy.restaurants (
    id text PRIMARY KEY,
    name text NOT NULL, city text NOT NULL, cuisine text NOT NULL,
    description text NOT NULL,
    lat double precision NOT NULL CHECK (lat BETWEEN -90 AND 90),
    lng double precision NOT NULL CHECK (lng BETWEEN -180 AND 180),
    rating numeric(3,2) NOT NULL CHECK (rating BETWEEN 0 AND 5),
    open_hours text NOT NULL, is_open boolean NOT NULL,
    price_band smallint NOT NULL CHECK (price_band BETWEEN 1 AND 4)
);
CREATE INDEX restaurant_search ON twiggy.restaurants(city, cuisine) WHERE is_open;

CREATE TABLE twiggy.dishes (
    id text PRIMARY KEY,
    restaurant_id text NOT NULL REFERENCES twiggy.restaurants,
    name text NOT NULL,
    veg_type text NOT NULL CHECK (veg_type IN ('veg','egg','nonveg')),
    jain_friendly boolean NOT NULL,
    spice_level smallint NOT NULL CHECK (spice_level BETWEEN 0 AND 5),
    allergens text[] NOT NULL,
    price_paise integer NOT NULL CHECK (price_paise > 0),
    prep_minutes integer NOT NULL CHECK (prep_minutes > 0),
    rating numeric(3,2) NOT NULL CHECK (rating BETWEEN 0 AND 5),
    UNIQUE (restaurant_id,id)
);
CREATE INDEX dish_search ON twiggy.dishes(restaurant_id,veg_type,price_paise);

CREATE TABLE twiggy.users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    auth_user_id uuid UNIQUE,
    is_eval boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (is_eval = (auth_user_id IS NULL))
);
CREATE TABLE twiggy.profiles (
    user_id uuid PRIMARY KEY REFERENCES twiggy.users ON DELETE CASCADE,
    city text NOT NULL, address text,
    lat double precision CHECK (lat BETWEEN -90 AND 90),
    lng double precision CHECK (lng BETWEEN -180 AND 180),
    diet text NOT NULL CHECK (diet IN ('veg','jain','eggetarian','nonveg')),
    allergens text[] NOT NULL DEFAULT '{}',
    budget_paise integer NOT NULL CHECK (budget_paise > 0),
    version bigint NOT NULL DEFAULT 1,
    CHECK ((lat IS NULL) = (lng IS NULL))
);
CREATE TABLE twiggy.carts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL UNIQUE REFERENCES twiggy.users,
    restaurant_id text REFERENCES twiggy.restaurants,
    version bigint NOT NULL DEFAULT 1,
    UNIQUE (id,user_id), UNIQUE (id,restaurant_id)
);
CREATE TABLE twiggy.cart_items (
    cart_id uuid NOT NULL, restaurant_id text NOT NULL, dish_id text NOT NULL,
    quantity integer NOT NULL CHECK (quantity > 0),
    PRIMARY KEY (cart_id,dish_id),
    FOREIGN KEY (cart_id,restaurant_id) REFERENCES twiggy.carts(id,restaurant_id) ON DELETE CASCADE,
    FOREIGN KEY (restaurant_id,dish_id) REFERENCES twiggy.dishes(restaurant_id,id)
);
CREATE TABLE twiggy.order_confirmations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    cart_id uuid NOT NULL, user_id uuid NOT NULL,
    cart_version bigint NOT NULL, profile_version bigint NOT NULL,
    total_paise integer NOT NULL CHECK (total_paise > 0),
    address text NOT NULL,
    approvals smallint NOT NULL DEFAULT 0 CHECK (approvals BETWEEN 0 AND 2),
    expires_at timestamptz NOT NULL, used_at timestamptz,
    UNIQUE(id,user_id),
    FOREIGN KEY (cart_id,user_id) REFERENCES twiggy.carts(id,user_id)
);
CREATE TABLE twiggy.orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES twiggy.users,
    confirmation_id uuid UNIQUE NOT NULL,
    restaurant_id text NOT NULL REFERENCES twiggy.restaurants,
    address text NOT NULL, total_paise integer NOT NULL CHECK (total_paise > 0),
    placed_at timestamptz NOT NULL DEFAULT now(),
    eta_minutes integer NOT NULL CHECK (eta_minutes > 0),
    status text NOT NULL DEFAULT 'PLACED' CHECK (status IN
        ('PLACED','ACCEPTED','PREPARING','OUT_FOR_DELIVERY','DELIVERED','CANCELLED')),
    FOREIGN KEY (confirmation_id,user_id) REFERENCES twiggy.order_confirmations(id,user_id)
);
CREATE INDEX user_orders ON twiggy.orders(user_id,placed_at DESC);
CREATE TABLE twiggy.order_items (
    order_id uuid NOT NULL REFERENCES twiggy.orders,
    dish_id text NOT NULL REFERENCES twiggy.dishes,
    name text NOT NULL, unit_price_paise integer NOT NULL CHECK (unit_price_paise > 0),
    quantity integer NOT NULL CHECK (quantity > 0),
    PRIMARY KEY (order_id,dish_id)
);
CREATE TABLE twiggy.order_status_history (
    order_id uuid NOT NULL REFERENCES twiggy.orders,
    status text NOT NULL CHECK (status IN
        ('PLACED','ACCEPTED','PREPARING','OUT_FOR_DELIVERY','DELIVERED','CANCELLED')),
    occurred_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY(order_id,status)
);
CREATE TABLE twiggy.conversations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES twiggy.users,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX user_threads ON twiggy.conversations(user_id);
CREATE TABLE twiggy.messages (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    conversation_id uuid NOT NULL REFERENCES twiggy.conversations ON DELETE CASCADE,
    role text NOT NULL CHECK (role IN ('user','assistant','tool','system')),
    content text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX thread_messages ON twiggy.messages(conversation_id,id);
