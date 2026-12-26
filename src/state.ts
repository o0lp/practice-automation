/** Everything one sandbox holds. It is saved as a single value, so keep collections capped (see `MAX_ITEMS`). */
export type Entity = { id: number; version: number; createdAt: string; updatedAt: string };
export type Product = Entity & { name: string; category: string; price: number; stock: number; rating: number; description: string };
export type Employee = Entity & { firstName: string; lastName: string; email: string; department: string; role: string; salary: number; startDate: string; active: boolean };
export type Todo = Entity & { title: string; status: 'todo' | 'doing' | 'done'; priority: 'low' | 'medium' | 'high'; dueDate: string | null };
export type Booking = Entity & { roomId: number; guest: string; email: string; checkIn: string; checkOut: string; guests: number; total: number };
export type Room = { id: number; name: string; sleeps: number; pricePerNight: number; features: string[] };
export type Role = 'admin' | 'customer' | 'viewer';
export type User = {
  id: number; username: string; email: string; name: string; role: Role; verified: boolean;
  /** Null for the built-in users, who all share the published demo password. */
  passwordHash: string | null;
};
export type Account = { id: string; name: string; type: 'checking' | 'savings' | 'credit'; balance: number; currency: 'USD' };
export type Transaction = { id: number; accountId: string; date: string; description: string; amount: number; balanceAfter: number };
export type OrderLine = { productId: number; name: string; quantity: number; unitPrice: number; lineTotal: number };
export type Order = {
  id: number; status: 'confirmed' | 'cancelled'; placedAt: string; lines: OrderLine[]; subtotal: number; discount: number; shipping: number; tax: number; total: number;
  customer: { name: string; email: string; address: string; city: string; postcode: string; country: string }; cardLast4: string;
};
export type Mail = { id: number; to: string; subject: string; body: string; link: string | null; sentAt: string; read: boolean };
export type Job = { id: string; createdAt: number; durationMs: number; outcome: 'succeeded' | 'failed' };
export type Hook = { id: number; bin: string; receivedAt: string; method: string; query: Record<string, string>; headers: Record<string, string>; body: string };

export type State = {
  createdAt: string;
  nextId: number;
  products: Product[]; employees: Employee[]; todos: Todo[]; bookings: Booking[]; rooms: Room[];
  users: User[]; accounts: Account[]; transactions: Transaction[]; orders: Order[];
  cart: { items: { productId: number; quantity: number }[]; coupon: string | null };
  mail: Mail[]; jobs: Job[]; hooks: Hook[];
  refreshTokens: { token: string; userId: number; expiresAt: number }[];
  oneTimeTokens: { token: string; userId: number; purpose: 'verify' | 'reset' | 'mfa'; expiresAt: number }[];
  revoked: { jti: string; expiresAt: number }[];
  failedLogins: Record<string, { count: number; lockedUntil: number }>;
  idempotency: { key: string; fingerprint: string; orderId: number }[];
};

export const MAX_ITEMS = 300;
export const DEMO_PASSWORD = 'Practice123!';

const SEED_TIME = '2026-01-01T09:00:00.000Z';
const base = (id: number): Entity => ({ id, version: 1, createdAt: SEED_TIME, updatedAt: SEED_TIME });

const PRODUCTS: [string, string, number, number, number, string][] = [
  ['Canvas Backpack', 'Bags', 59.99, 25, 4.6, 'Water-resistant 20 litre backpack with a padded laptop sleeve.'],
  ['Leather Messenger Bag', 'Bags', 129, 8, 4.8, 'Full-grain leather with a brass buckle.'],
  ['Packable Tote', 'Bags', 18.5, 120, 4.1, 'Folds into its own pocket.'],
  ['Weekender Duffel', 'Bags', 89.95, 14, 4.4, 'Carry-on sized, with a shoe compartment.'],
  ['Mechanical Keyboard', 'Electronics', 94.99, 32, 4.7, 'Hot-swappable switches and a compact layout.'],
  ['Wireless Mouse', 'Electronics', 34.99, 60, 4.3, 'Six buttons and a silent click.'],
  ['USB-C Hub', 'Electronics', 45, 44, 4, 'Seven ports, including HDMI and Ethernet.'],
  ['Noise-Cancelling Headphones', 'Electronics', 249, 11, 4.9, 'Thirty hours of battery life.'],
  ['Portable Charger', 'Electronics', 39.5, 75, 4.2, '20,000 mAh with two outputs.'],
  ['Desk Lamp', 'Home', 42, 19, 4.5, 'Adjustable arm and three colour temperatures.'],
  ['Ceramic Mug', 'Home', 14.25, 200, 4.6, 'Holds 350 ml. Dishwasher safe.'],
  ['Wool Throw', 'Home', 74, 9, 4.8, 'Woven from recycled wool.'],
  ['Wall Clock', 'Home', 31.99, 27, 3.9, 'Silent sweep movement.'],
  ['Scented Candle', 'Home', 16, 88, 4.1, 'Cedar and orange, 40 hour burn.'],
  ['Linen Notebook', 'Stationery', 12.5, 150, 4.7, '192 dotted pages that lie flat.'],
  ['Fountain Pen', 'Stationery', 28, 36, 4.4, 'Medium steel nib with a converter.'],
  ['Desk Planner', 'Stationery', 21.75, 0, 4.2, 'Undated weekly pages. Currently out of stock.'],
  ['Sticky Notes', 'Stationery', 4.99, 300, 4, 'Six pads in assorted colours.'],
  ['Merino Beanie', 'Clothing', 26, 40, 4.5, 'Soft, warm and itch free.'],
  ['Rain Jacket', 'Clothing', 119, 16, 4.6, 'Taped seams and pit zips.'],
  ['Running Socks', 'Clothing', 13.99, 95, 4.3, 'Cushioned heel, pack of three.'],
  ['Cotton T-Shirt', 'Clothing', 19, 140, 4.2, 'Midweight organic cotton.'],
  ['Trail Bottle', 'Outdoors', 27.5, 52, 4.8, 'Insulated steel, 750 ml.'],
  ['Camping Lantern', 'Outdoors', 36, 1, 4.4, 'Rechargeable, with a hook. Only one left.'],
];

const FIRST = ['Amara', 'Ben', 'Chloe', 'Diego', 'Elif', 'Farah', 'George', 'Hana', 'Ivan', 'Jia', 'Kofi', 'Lena', 'Mateo', 'Nora', 'Omar', 'Priya', 'Quinn', 'Rosa', 'Sven', 'Tara'];
const LAST = ['Abara', 'Brooks', 'Castillo', 'Dubois', 'Eriksen', 'Fischer', 'Garcia', 'Haddad', 'Ito', 'Jones', 'Khan', 'Larsen', 'Moreau'];
const DEPARTMENTS = ['Engineering', 'Finance', 'Marketing', 'People', 'Sales', 'Support'];
const ROLES = ['Analyst', 'Coordinator', 'Lead', 'Manager', 'Specialist'];

function seedEmployees(): Employee[] {
  return Array.from({ length: 100 }, (_, i) => {
    const firstName = FIRST[i % FIRST.length]!;
    const lastName = LAST[(i * 7) % LAST.length]!;
    return {
      ...base(i + 1),
      firstName,
      lastName,
      email: `${firstName}.${lastName}${i + 1}@example.com`.toLowerCase(),
      department: DEPARTMENTS[(i * 5 + Math.floor(i / 6)) % DEPARTMENTS.length]!,
      role: ROLES[(i * 3) % ROLES.length]!,
      salary: 42000 + ((i * 7919) % 78) * 1000,
      startDate: new Date(Date.UTC(2015 + (i % 11), (i * 5) % 12, 1 + ((i * 11) % 28))).toISOString().slice(0, 10),
      active: i % 9 !== 0,
    };
  });
}

const user = (id: number, username: string, name: string, role: Role): User =>
  ({ id, username, email: `${username}@example.com`, name, role, verified: true, passwordHash: null });

export function seed(now = new Date()): State {
  return {
    createdAt: now.toISOString(),
    nextId: 1001,
    products: PRODUCTS.map(([name, category, price, stock, rating, description], i) => ({ ...base(i + 1), name, category, price, stock, rating, description })),
    employees: seedEmployees(),
    todos: [
      { ...base(1), title: 'Write the first test', status: 'done', priority: 'high', dueDate: '2026-01-05' },
      { ...base(2), title: 'Choose reliable locators', status: 'doing', priority: 'high', dueDate: '2026-01-12' },
      { ...base(3), title: 'Replace fixed sleeps with waits', status: 'todo', priority: 'medium', dueDate: '2026-01-19' },
      { ...base(4), title: 'Run the suite in parallel', status: 'todo', priority: 'medium', dueDate: null },
      { ...base(5), title: 'Add the suite to CI', status: 'todo', priority: 'low', dueDate: '2026-02-02' },
    ],
    rooms: [
      { id: 1, name: 'Garden Single', sleeps: 1, pricePerNight: 80, features: ['Wi-Fi', 'Garden view'] },
      { id: 2, name: 'Harbour Double', sleeps: 2, pricePerNight: 140, features: ['Wi-Fi', 'Sea view', 'Balcony'] },
      { id: 3, name: 'Family Suite', sleeps: 5, pricePerNight: 230, features: ['Wi-Fi', 'Kitchen', 'Two bathrooms'] },
    ],
    bookings: [
      { ...base(1), roomId: 2, guest: 'Amara Abara', email: 'amara@example.com', checkIn: '2030-06-10', checkOut: '2030-06-14', guests: 2, total: 560 },
    ],
    users: [
      user(1, 'standard', 'Sam Standard', 'customer'),
      user(2, 'admin', 'Ada Admin', 'admin'),
      user(3, 'viewer', 'Vic Viewer', 'viewer'),
      user(4, 'locked', 'Lou Locked', 'customer'),
      user(5, 'slow', 'Sloane Slow', 'customer'),
      user(6, 'twofactor', 'Toni Twofactor', 'customer'),
    ],
    accounts: [
      { id: 'CHK-1001', name: 'Everyday Checking', type: 'checking', balance: 2500, currency: 'USD' },
      { id: 'SAV-2001', name: 'Rainy Day Savings', type: 'savings', balance: 10000, currency: 'USD' },
      { id: 'CRD-3001', name: 'Travel Credit Card', type: 'credit', balance: -340.75, currency: 'USD' },
    ],
    transactions: [
      { id: 1, accountId: 'CHK-1001', date: '2026-01-02T10:00:00.000Z', description: 'Salary', amount: 3200, balanceAfter: 3200 },
      { id: 2, accountId: 'CHK-1001', date: '2026-01-03T18:30:00.000Z', description: 'Rent', amount: -700, balanceAfter: 2500 },
      { id: 3, accountId: 'SAV-2001', date: '2026-01-01T08:00:00.000Z', description: 'Opening balance', amount: 10000, balanceAfter: 10000 },
      { id: 4, accountId: 'CRD-3001', date: '2026-01-04T12:15:00.000Z', description: 'Flight booking', amount: -340.75, balanceAfter: -340.75 },
    ],
    orders: [],
    cart: { items: [], coupon: null },
    mail: [], jobs: [], hooks: [], refreshTokens: [], oneTimeTokens: [], revoked: [], failedLogins: {}, idempotency: [],
  };
}

export const money = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

/** Adds to a log-like list and drops the oldest entries past the limit. */
export function pushCapped<T>(list: T[], item: T, limit: number) {
  list.push(item);
  if (list.length > limit) list.splice(0, list.length - limit);
}
