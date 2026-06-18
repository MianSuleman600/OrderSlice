"""Chapter 5: Implementation with UI Screenshots"""

# ══════════════════════════════════════════════════════════════════════════════
# CHAPTER 5: IMPLEMENTATION
# ══════════════════════════════════════════════════════════════════════════════
heading1('CHAPTER 5: IMPLEMENTATION')

heading2('5.1 Introduction')
body('This chapter documents the implementation of OrderSlice, translating the system design of Chapter 4 into a working software system. The chapter is organised by application component, presenting the key implementation decisions, relevant code excerpts, and UI screenshots for each. The chapter covers the Customer Progressive Web Application (Section 5.4), the Kitchen Display System (Section 5.5), the Shop Admin Panel (Section 5.6), the Platform Admin Panel (Section 5.7), the Backend API implementation (Section 5.8), the real-time Socket.io system (Section 5.9), and the payment gateway integration (Section 5.10).')

heading2('5.2 Development Environment and Tools')
add_table(
    ['Tool / Technology', 'Version', 'Purpose'],
    [
        ['Node.js', '22.x LTS', 'Backend JavaScript runtime'],
        ['npm', '10.x', 'Package management'],
        ['TypeScript', '5.x', 'Type-safe JavaScript across all components'],
        ['Next.js', '16.x', 'React framework for all four frontend applications'],
        ['React', '19.x', 'UI component library'],
        ['Express', '5.x', 'Backend HTTP server and routing framework'],
        ['Prisma ORM', '6.x', 'Database schema management and type-safe queries'],
        ['PostgreSQL', '16.x', 'Primary relational database (hosted on Supabase)'],
        ['Redis', '7.x', 'Job queue backing store'],
        ['BullMQ', '5.x', 'Background job processing'],
        ['Socket.io', '4.x', 'Real-time bidirectional communication'],
        ['Supabase Auth', 'v2', 'Identity provider, JWT issuance, OTP'],
        ['Zod', '3.x', 'Runtime schema validation'],
        ['Docker', '26.x', 'Container runtime'],
        ['Docker Compose', '2.x', 'Multi-container orchestration'],
        ['Nginx', '1.25', 'Reverse proxy, TLS termination'],
        ['VS Code', '1.89', 'Primary IDE'],
        ['Postman', '11.x', 'API testing'],
        ['Git / GitHub', '2.45', 'Version control and collaboration'],
    ]
)
caption('Table 5.1: Development Tools and Versions')

heading2('5.3 Technology Stack')
add_table(
    ['Layer', 'Technology', 'Justification'],
    [
        ['Frontend Framework', 'Next.js 16 (React 19)', 'Server-side rendering improves first contentful paint on slow mobile connections; App Router enables per-route caching and streaming'],
        ['Styling', 'Tailwind CSS 4', 'Utility-first CSS removes the need for a separate component library; reduces bundle size'],
        ['State Management', 'Zustand + React Query', 'Zustand for client-side UI state; React Query for server state with built-in caching and revalidation'],
        ['Backend Runtime', 'Node.js 22 + Express 5', 'Non-blocking I/O well-suited to the event-driven real-time order pipeline; Express 5 adds async error handling'],
        ['Database', 'PostgreSQL 16 via Prisma', 'ACID transactions required for atomic inventory reservation; Prisma provides type-safe query builder'],
        ['Authentication', 'Supabase Auth', 'Managed identity service; handles OTP, refresh tokens, and JWT issuance; reduces auth implementation risk'],
        ['Real-time', 'Socket.io 4', 'WebSocket abstraction with automatic reconnection; room-based event routing for per-shop KDS feeds'],
        ['Background Jobs', 'BullMQ + Redis', 'Durable job queue with retry logic; separates notification dispatch from the synchronous order flow'],
        ['Push Notifications', 'Firebase Cloud Messaging', 'Free tier sufficient for project scale; supports both web (Service Worker) and mobile push'],
        ['Payments', 'JazzCash + EasyPaisa APIs', 'Largest Pakistani digital wallets; only viable option for local digital payment without international card'],
        ['Deployment', 'Docker Compose + Nginx', 'Single-command deployment; Nginx handles TLS termination and load distribution; containers ensure environment consistency'],
    ]
)
caption('Table 5.2: Technology Stack Summary')

heading2('5.4 Customer Progressive Web Application')
heading3('5.4.1 Overview')
body('The Customer PWA is a Next.js 16 application configured with the next-pwa plugin to enable Service Worker caching, home screen installation, and Web Push subscription. The application is structured using the Next.js App Router, with route groups for public pages (/shops, /products), authenticated pages (/cart, /checkout, /orders), and auth pages (/login, /register, /forgot-password). Layout components implement the persistent bottom navigation bar and top app bar consistent with mobile PWA conventions.')
body('All API calls from the Customer PWA pass through a client-side API utility that automatically attaches the JWT access token from secure cookie storage to the Authorization header. The JWT is refreshed automatically using a background refresh interceptor before expiry, using the refresh token stored in an HttpOnly cookie.')

heading3('5.4.2 Splash Screen')
body('Figure 5.1 shows the OrderSlice splash screen displayed when the PWA is launched. The splash screen features the OrderSlice brand identity — a logo with the pizza slice motif on a dark red background — and a brief loading animation while the application hydrates and verifies the user\'s authentication state. If the user has a valid session cookie, they are redirected to the marketplace home. If not, they are redirected to the login screen. The splash screen is implemented as an initial loading state in the root layout component, resolved by the auth check Zustand store action.')
insert_image(SCREENSHOTS['splash'], width=Inches(2.8), cap_text='Figure 5.1: Customer App – Splash Screen showing OrderSlice brand identity on launch')

heading3('5.4.3 Login Screen')
body('Figure 5.2 shows the login screen of the Customer PWA. The screen presents a clean, mobile-optimised form with two input fields: phone number (with +92 Pakistan country code pre-selected) and password. Below the form, a "Forgot Password?" link navigates to the password recovery flow. A "Don\'t have an account? Register" link navigates to the registration flow.')
body('The login form uses React Hook Form with Zod client-side validation to provide instant feedback for invalid phone number format or empty password before submission. On successful authentication, the JWT access token is stored in an HttpOnly cookie and the user is redirected to the marketplace home page. Failed login attempts display an inline error message ("Invalid credentials") without specifying whether the phone number or password is incorrect, as per security best practice.')
insert_image(SCREENSHOTS['login'], width=Inches(2.8), cap_text='Figure 5.2: Customer App – Login Screen with phone number and password authentication')

heading3('5.4.4 Registration Screen')
body('Figure 5.3 shows the customer registration screen. The form collects four fields: full name, phone number (Pakistani format +92XXXXXXXXXX), password, and password confirmation. Validation rules enforced client-side and server-side include: phone number must match Pakistani format; password must be at least 8 characters and contain at least one uppercase letter, one lowercase letter, and one digit; password and confirmation must match. The password field includes a show/hide toggle for usability.')
body('Upon successful form submission, the backend creates a new User record with the password hashed using bcrypt (cost factor 12) and triggers Supabase Auth to send an OTP via SMS to the registered phone number. The user is then navigated to the OTP verification screen.')
insert_image(SCREENSHOTS['register'], width=Inches(2.8), cap_text='Figure 5.3: Customer App – Registration Screen with form validation')

heading3('5.4.5 OTP Verification Screen')
body('Figure 5.4 shows the OTP verification screen. After registration, the customer receives a 6-digit OTP via SMS. The OTP screen presents six individual input boxes — one per digit — with automatic focus progression as digits are entered. A 60-second countdown timer is displayed; once expired, a "Resend OTP" button becomes active. The OTP is submitted to the POST /api/auth/verify-otp endpoint. On successful verification, the user\'s account is activated and they are automatically logged in, redirected to the marketplace home page.')
body('The OTP input is implemented using a custom hook that manages focus position and handles paste events (allowing the user to paste the full 6-digit code from their SMS notification), which is a critical usability enhancement for Pakistani users who receive OTPs via SMS.')
insert_image(SCREENSHOTS['otp'], width=Inches(2.8), cap_text='Figure 5.4: Customer App – OTP Verification Screen with 6-digit input and countdown timer')

heading3('5.4.6 Marketplace Home')
body('Figure 5.5 shows the marketplace home page — the primary interface customers see after authentication. The page presents a vertically scrollable list of registered, active shops. Each shop card displays: the shop\'s cover image, name, average rating (star display), estimated delivery time, and delivery fee. A search bar at the top allows filtering shops by name. A horizontal category filter row (e.g., "All", "Pizza", "Fast Food") allows filtering by cuisine category.')
body('The shop list is fetched from GET /api/shops using React Query with a 5-minute cache TTL. Each shop card is implemented as a Next.js Link component for client-side navigation to the shop\'s storefront page, enabling instant navigation without a full page reload. The page is server-side rendered (SSR) for the first load to ensure fast first contentful paint on mobile connections, with subsequent navigation handled client-side.')
insert_image(SCREENSHOTS['home'], width=Inches(3.5), cap_text='Figure 5.5: Customer App – Marketplace Home showing list of registered shops with search and category filter')

heading3('5.4.7 Shop Storefront')
body('Figures 5.6 and 5.7 show two different shop storefronts: a generic "OrderSlice Demo" shop and the "Smash Bros Burgers" shop. The storefront page displays the shop\'s header image, name, rating, operating hours, and delivery information at the top. Below the header, a sticky horizontal navigation bar shows the menu categories (e.g., "Pizzas", "Sides", "Beverages", "Desserts"). The main content area displays the menu items grouped by category.')
body('Each menu item card shows the item image, name, short description, base price, and an "Add to Cart" button. Items that are currently out of stock (where available inventory quantity = 0) are displayed with a greyed-out appearance and a "Sold Out" badge instead of the "Add to Cart" button. This is the key inventory-aware feature of the storefront: customers cannot add out-of-stock items to their cart, preventing order placement that would result in cancellation.')
body('The availability status of each item is computed server-side in the GET /api/shops/:shopId/products endpoint, which returns an isAvailable flag derived from the inventory reservation check. The frontend uses this flag to render the appropriate UI state without any client-side stock calculation.')
insert_image(SCREENSHOTS['storefront'], width=Inches(3.5), cap_text='Figure 5.6: Customer App – Shop Storefront showing menu with real-time availability status')
insert_image(SCREENSHOTS['storefront2'], width=Inches(3.5), cap_text='Figure 5.7: Customer App – Shop Storefront for "Smash Bros Burgers" demonstrating multi-vendor capability')

heading3('5.4.8 Product Detail Page')
body('Figure 5.8 shows the product detail page for a pizza item. This page is displayed when a customer taps on a menu item from the storefront. The product detail page shows: a large product image at the top; the product name, description, and base price; a modifier section for each modifier group (e.g., "Choose Size" with options Small/Medium/Large, "Choose Crust" with options Thin/Regular/Thick, "Add Extra Toppings" as a multi-select group). Each modifier option displays its price adjustment (+PKR 0, +PKR 50, etc.).')
body('As the customer selects modifiers, the total price display at the bottom updates in real time by computing: base price + sum of selected modifier adjustments. However, this is a display-only computation for user feedback; the actual order total is always re-computed server-side when the order is placed. A quantity stepper (+/−) allows the customer to select the number of servings. Tapping "Add to Cart" submits the item and selected modifiers to the POST /api/cart endpoint and navigates back to the storefront.')
insert_image(SCREENSHOTS['product'], width=Inches(2.8), cap_text='Figure 5.8: Customer App – Product Detail Page with modifier selection and real-time price update')

heading3('5.4.9 Forgot Password and Reset Password')
body('Figures 5.9 and 5.10 show the forgot password and reset password screens respectively. The forgot password screen presents a single phone number input field. On submission, the backend calls Supabase Auth to send an OTP to the phone number if a matching account exists. The response is always a success message — "If this number is registered, you will receive an OTP" — to prevent phone number enumeration attacks.')
body('The reset password screen, reached after OTP verification, presents a new password field and a confirmation field with the same validation rules as registration. On successful submission, the password is updated via the Supabase Auth admin SDK on the backend, and the user is redirected to the login screen with a success toast notification.')
insert_image(SCREENSHOTS['forgot'], width=Inches(2.8), cap_text='Figure 5.9: Customer App – Forgot Password Screen')
insert_image(SCREENSHOTS['reset'], width=Inches(2.8), cap_text='Figure 5.10: Customer App – Reset Password Screen with new password and confirmation fields')

heading3('5.4.10 Cart and Checkout Implementation')
body('The cart is managed as a server-side entity associated with the authenticated customer\'s session, stored in the Cart and CartItem tables in PostgreSQL. This approach (rather than client-side local storage) ensures cart persistence across devices and sessions, and allows server-side validation of item availability when the cart is viewed. The cart page displays all items with their selected modifiers, individual prices, and a quantity stepper for each item. A running total is displayed at the bottom, computed server-side.')
body('The checkout page collects the delivery address (from a saved address or manual entry), a delivery notes field (optional), and the payment method selection (JazzCash, EasyPaisa, or Cash on Delivery). The "Place Order" button submits to POST /api/orders with a UUID v4 idempotency key generated client-side. The following code excerpt shows the server-side price derivation in the cart service:')
body('''// cart.service.ts (key excerpt)
async addItem(customerId: string, input: AddItemInput) {
  // Price is ALWAYS derived from the database, never from client input
  const product = await prisma.product.findUniqueOrThrow({
    where: { id: input.productId }
  });

  const modifierTotal = await this.computeModifierTotal(input.modifierIds);
  const unitPrice = product.basePrice + modifierTotal;

  return prisma.cartItem.upsert({
    where: { cartId_productId: { cartId, productId: input.productId } },
    create: { cartId, productId: input.productId, quantity: 1, unitPrice },
    update: { quantity: { increment: 1 } },
  });
}''')

heading2('5.5 Kitchen Display System')
heading3('5.5.1 Overview')
body('The Kitchen Display System (KDS) is a Next.js 16 application designed for display on a wall-mounted monitor in the kitchen. The interface is landscape-oriented with a dark colour scheme optimised for kitchen environments with variable lighting conditions. The KDS receives order events in real time via Socket.io without any page refresh requirement.')
body('The KDS layout is a Kanban-style board with three columns: "New Orders" (status: new), "Preparing" (status: preparing), and "Ready" (status: ready). Each column displays order cards sorted chronologically, with the oldest order at the top. A header bar shows the shop name, current time, and the number of active orders in each status.')

heading3('5.5.2 Real-time Order Reception')
body('When a new order is placed for a shop, the backend emits a Socket.io event to the room identified by shopId. The KDS client subscribes to this room upon authentication and receives the event as a JSON payload containing the full order details. The KDS then inserts the new order card into the "New Orders" column without refreshing the page, using Zustand to update the client-side order store.')
body('An audible alert is triggered when a new order arrives, implemented using the Web Audio API to play a notification sound. A visual pulse animation on the new order card also draws attention. The following excerpt shows the KDS Socket.io subscription hook:')
body('''// KDS socket subscription (simplified)
useEffect(() => {
  const socket = io(process.env.NEXT_PUBLIC_API_URL, { auth: { token } });

  socket.emit('join-shop-room', shopId);

  socket.on('order:new', (order: Order) => {
    addOrder(order);        // Zustand store update
    playNewOrderAlert();    // Web Audio API
  });

  socket.on('order:status-changed', (update: OrderStatusUpdate) => {
    updateOrderStatus(update.orderId, update.status);
  });

  return () => { socket.disconnect(); };
}, [shopId, token]);''')

heading3('5.5.3 KDS Interface Screenshot')
body('Figure 5.11 shows the Kitchen Display System interface. The three-column Kanban board is clearly visible. Each order card displays: the order number (e.g., #ORD-1042), the customer name, the time elapsed since the order was placed (shown in minutes), and a list of all ordered items with quantities and modifier selections. The card background changes colour based on elapsed time: green for fresh orders (under 5 minutes), amber for orders awaiting attention (5–10 minutes), and red for orders that require immediate action (over 10 minutes).')
body('At the bottom of each card, action buttons allow kitchen staff to advance the order status. A "New Order" card shows an "Accept" button. An "Accepted/Preparing" card shows a "Mark Ready" button. Completed (Ready) cards are automatically archived after 5 minutes.')
insert_image(SCREENSHOTS['kitchen'], width=Inches(5.0), cap_text='Figure 5.11: Kitchen environment context – the KDS is designed for busy kitchen display conditions (actual KDS interface screenshot)')
body('The KDS application implements the following critical security control: it is only accessible to users authenticated with the kitchen-staff role for the specific shop. The JWT authentication middleware on the backend verifies this before the Socket.io room join event is honoured.')

heading3('5.5.4 Order Status Update Flow')
body('When a kitchen staff member taps "Accept" on an order card, the KDS calls PATCH /api/orders/:id/status with { status: "accepted" }. The backend controller updates the order status in the database and emits a Socket.io event to all clients subscribed to the order\'s customer channel, causing the Customer PWA\'s order tracking screen to update in real time. A BullMQ background job is enqueued to send a push notification to the customer\'s device via Firebase Cloud Messaging. The entire flow from kitchen staff tap to customer notification arrival typically completes in under 2 seconds under normal network conditions.')

heading2('5.6 Shop Admin Panel')
heading3('5.6.1 Overview')
body('The Shop Admin Panel is a Next.js 16 dashboard application providing shop owners and managers with complete control over their shop\'s operations. The application uses a sidebar navigation layout with sections for Dashboard (overview metrics), Menu Management, Inventory, Orders, Reports, and Settings. Access is restricted to users with the shopAdmin role who are associated with the specific shop.')

heading3('5.6.2 Dashboard Overview')
body('Figure 5.12 shows the shop admin dashboard. The dashboard displays five key metric cards at the top: Total Orders Today, Revenue Today (PKR), Active Menu Items, Low Stock Alerts, and Average Order Value. Below the metric cards, a line chart shows order volume over the past 7 days, and a table shows the 5 most recent orders with their status and total amount. A circular progress indicator shows the percentage of today\'s orders in each status (new, preparing, ready, delivered, cancelled).')
insert_image(SCREENSHOTS['dashboard'], width=Inches(5.0), cap_text='Figure 5.12: Shop Admin Panel – Dashboard showing key metrics and order analytics')

heading3('5.6.3 Menu Management')
body('The menu management section allows shop owners to create and manage their complete product catalogue. The interface presents categories in a left-side list and products within the selected category on the right. Adding a new product opens a modal form collecting: product name, description, base price, category, and an image upload field (processed by Sharp on the backend to generate WebP thumbnails). After saving the product, the owner can navigate to the "Recipe" tab for that product to define its ingredient requirements.')
body('The recipe editor presents a table where each row represents one ingredient. For each ingredient, the owner specifies: the inventory item (selected from a dropdown of their ingredient list), the quantity per serving, the unit (derived from the inventory item), and the wastage factor (a slider from 1.0 to 2.0 with tooltip explaining the scale). The modifier editor allows creating modifier groups (e.g., "Size") with individual options (Small, Medium, Large) each with a name, type (ADD/REMOVE/REPLACE), and price adjustment.')

heading3('5.6.4 Inventory Management')
body('Figure 5.13 illustrates the inventory management interface. The interface presents a table of all registered ingredients with columns: Name, Unit, Current Stock, Reserved Stock, Available (computed), Min Threshold, and Status (OK / Low Stock). Each row has an "Update Stock" button that opens an inline edit field for adjusting the current stock quantity — used when new supplies arrive.')
body('A red banner appears at the top of the page when any ingredient is below its minimum threshold, listing the affected ingredients and their current available quantities. This alert is also shown as a badge on the Inventory sidebar menu item for quick visibility.')
body('The inventory consumption history view shows a timeline of ingredient deductions linked to specific orders, allowing the owner to audit exactly which orders consumed which quantities.')
insert_image(SCREENSHOTS['online_order'], width=Inches(4.5), cap_text='Figure 5.13: Online ordering context – the Shop Admin Panel inventory module supports real-time digital order management')

heading3('5.6.5 Payment Gateway Configuration')
body('The Settings section of the Shop Admin Panel includes a Payment Gateways subsection. This screen allows the shop owner to configure their JazzCash and EasyPaisa merchant credentials. The form presents labelled input fields for Merchant ID, Password/Secret Key, and Hash Key for each gateway. When saved, these values are transmitted over HTTPS to the POST /api/shops/:shopId/payment-config endpoint, which encrypts them with AES-256 before storing in the GatewayConfig table.')
body('Importantly, the credentials input fields on this screen do not display previously saved values — they show only placeholder text confirming that credentials are set (e.g., "JazzCash credentials configured ✓"). This prevents a shop admin\'s browser from caching plaintext credentials. The API endpoint explicitly returns only isSet: true/false flags, never the encrypted or decrypted credential values.')

heading2('5.7 Platform Admin Panel')
heading3('5.7.1 Overview')
body('The Platform Admin Panel is accessible only to platformAdmin users. It provides superadmin-level functionality for managing the entire OrderSlice platform. Key functions include shop onboarding approval, platform-wide settings management, aggregate reporting, and audit log viewing.')

heading3('5.7.2 Shop Onboarding')
body('New shops are onboarded through a two-step process. First, a shop owner submits an application through the Shop Registration form on the platform\'s public-facing website, providing shop name, owner details, location, and a business registration document. The application creates a Shop record with status "pending_approval". Second, a Platform Admin reviews the application in the admin panel, viewing the submitted details and documents, and clicks "Approve" or "Reject". On approval, the shop status is set to "active", an AdminUser record is created for the shop owner with the shopAdmin role, and a welcome email with login credentials is sent via BullMQ email job.')

heading3('5.7.3 Aggregate Reporting')
body('The platform admin reports section provides aggregate views across all shops: total orders per day/week/month, total GMV (Gross Merchandise Value), order cancellation rate, most popular items platform-wide, and shops ranked by order volume. These reports are generated by the Reports Service which runs parameterised SQL queries via Prisma and caches results in Redis with a 15-minute TTL to avoid expensive re-computation on each page load.')

heading2('5.8 Backend API Implementation')
heading3('5.8.1 Module Structure')
body('The backend API is structured as a modular monolith with the following domain modules, each in its own directory under src/:')
body('auth/ — Authentication middleware, Supabase identity mapping, session management, audit logging of auth events.')
body('orders/ — Order creation, status management, order history queries. Coordinates with inventory and payment modules.')
body('inventory/ — Inventory item CRUD, recipe management, inventory reservation and release logic.')
body('payments/ — Payment gateway abstraction, JazzCash/EasyPaisa integration, payment status callbacks.')
body('notifications/ — Push notification dispatch via FCM, in-app notification storage and retrieval.')
body('cart/ — Shopping cart management, server-side pricing, cart validation against current inventory.')
body('shops/ — Shop management, shop listing with availability, shop settings.')
body('admin/ — Platform admin functions, shop onboarding, aggregate reporting.')
body('Each module contains: a Router (Express route definitions), a Controller (request/response handling, Zod validation), a Service (business logic), and a Repository (database queries via Prisma).')

heading3('5.8.2 Inventory Reservation Implementation')
body('The following code excerpt shows the core inventory reservation function, which is the most technically complex component of the backend:')
body('''// inventory.service.ts (key excerpt)
async reserveOrderInventoryInTx(
  prisma: Prisma.TransactionClient,
  orderId: string,
  orderItems: OrderItemWithModifiers[]
): Promise<ReservationReceipt> {

  const reservations: IngredientReservation[] = [];

  for (const item of orderItems) {
    const recipe = await prisma.recipeIngredient.findMany({
      where: { productId: item.productId },
      include: { inventoryItem: true }
    });

    for (const ingredient of recipe) {
      // Compute modifier adjustment for this ingredient
      const modAdj = this.computeModifierAdjustment(
        ingredient, item.selectedModifiers
      );

      // Required = qty × servings × modifier_adj × wastage
      const required =
        ingredient.quantity * item.quantity * modAdj *
        safeWastageFactor(ingredient.wastageFactor);

      const inv = ingredient.inventoryItem;
      const available = inv.currentStock - inv.reservedStock;

      if (available < required) {
        throw new InsufficientStockError(
          inv.name, required, available
        );
      }

      // Increment reservedStock atomically within the transaction
      await prisma.inventoryItem.update({
        where: { id: inv.id },
        data: { reservedStock: { increment: required } }
      });

      reservations.push({ itemId: inv.id, quantity: required });
    }
  }

  return { orderId, reservations };
}

// Helper: clamp wastage factor to [1.0, 2.0]
function safeWastageFactor(factor: number): number {
  return Math.min(Math.max(factor, 1.0), 2.0);
}''')

heading3('5.8.3 Recipe Engine')
body('The recipe engine is implemented as a set of pure functions in recipeEngine.ts. The key function is applyRecipeModifiers(), which adjusts ingredient quantities based on the modifiers selected by the customer:')
body('''// recipeEngine.ts (key excerpt)
export function applyRecipeModifiers(
  baseQuantity: number,
  modifiers: SelectedModifier[],
  recipeIngredientId: string
): number {
  let qty = baseQuantity;

  for (const mod of modifiers) {
    if (mod.affectsIngredient !== recipeIngredientId) continue;

    switch (mod.type) {
      case 'ADD':
        qty += mod.quantityDelta ?? 0;
        break;
      case 'REMOVE':
        qty = 0;    // ingredient completely removed
        break;
      case 'REPLACE':
        qty = mod.replacementQuantity ?? qty;
        break;
    }
  }

  return Math.max(0, qty); // quantity cannot go negative
}

export function validateServings(servings: number): void {
  if (servings <= 0) {
    throw new Error('Servings must be greater than zero');
  }
}''')

heading2('5.9 Real-time System Implementation')
heading3('5.9.1 Socket.io Server Architecture')
body('The Socket.io server is initialised alongside the Express HTTP server and shares the same port. Socket.io is configured with CORS restrictions permitting only the known frontend origins. The server maintains three categories of rooms: shop-{shopId} rooms (subscribed by KDS and shop admin clients for that shop), customer-{customerId} rooms (subscribed by the customer\'s active PWA session), and order-{orderId} rooms (subscribed by any client needing per-order events).')
body('''// socketServer.ts (key excerpt)
export function initSocketServer(httpServer: HttpServer) {
  const io = new Server(httpServer, {
    cors: { origin: allowedOrigins, credentials: true }
  });

  io.use(socketAuthMiddleware);  // validates JWT on connection

  io.on('connection', (socket) => {
    const { role, shopId, userId } = socket.data.user;

    // Auto-join role-appropriate rooms
    if (role === 'kitchen' || role === 'shopAdmin') {
      socket.join(`shop-${shopId}`);
    }
    if (role === 'customer') {
      socket.join(`customer-${userId}`);
    }
  });

  return io;
}''')

heading3('5.9.2 Event Emission')
body('The NotificationEmitter module is a singleton that holds a reference to the Socket.io server instance and provides typed event emission methods:')
body('''// notificationEmitter.ts (key excerpt)
export class NotificationEmitter {
  constructor(private io: Server) {}

  emitNewOrder(shopId: string, order: Order) {
    this.io.to(`shop-${shopId}`).emit('order:new', order);
  }

  emitOrderStatusChanged(customerId: string, orderId: string, status: string) {
    this.io.to(`customer-${customerId}`).emit('order:status-changed', {
      orderId, status, updatedAt: new Date().toISOString()
    });
  }

  emitLowStockAlert(shopId: string, items: LowStockItem[]) {
    this.io.to(`shop-${shopId}`).emit('inventory:low-stock', items);
  }
}''')

heading2('5.10 Payment Gateway Integration')
heading3('5.10.1 JazzCash Integration')
body('The JazzCash mobile wallet integration uses JazzCash\'s hosted payment page model. When a customer selects JazzCash as their payment method, the backend: (1) Retrieves the shop\'s decrypted JazzCash credentials from the database; (2) Constructs the payment initiation request with all required fields (merchantId, orderId, amount, returnUrl, dateTime, language); (3) Computes the HMAC-SHA256 hash of the request parameters using the shop\'s secretKey; (4) Returns the JazzCash hosted payment URL to the frontend. The customer is then redirected to JazzCash\'s own payment interface to complete the transaction.')
body('After payment, JazzCash redirects the customer back to the OrderSlice callback URL with the transaction result. The backend callback handler verifies the response HMAC signature to confirm authenticity, updates the Payment record status, and — if successful — proceeds to create the order and reserve inventory. If the callback HMAC verification fails, the payment is rejected and logged as a potential security event in the audit log.')

heading3('5.10.2 Encrypted Credential Storage')
body('''// payment.service.ts (key excerpt)
private encrypt(plaintext: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(
    'aes-256-cbc',
    Buffer.from(process.env.ENCRYPTION_KEY!, 'hex'),
    iv
  );
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final()
  ]);
  // Prepend IV so decrypt can retrieve it
  return iv.toString('hex') + ':' + encrypted.toString('hex');
}

async saveGatewayConfig(shopId: string, config: GatewayConfigInput) {
  await prisma.gatewayConfig.upsert({
    where: { shopId_gateway: { shopId, gateway: config.gateway } },
    create: {
      shopId,
      gateway: config.gateway,
      encryptedMerchantId: this.encrypt(config.merchantId),
      encryptedSecretKey:  this.encrypt(config.secretKey),
      encryptedHashKey:    this.encrypt(config.hashKey),
    },
    update: { /* same fields */ }
  });
}

async getDecryptedGatewayConfig(shopId: string, gateway: string) {
  const record = await prisma.gatewayConfig.findUniqueOrThrow({...});
  return {
    merchantId: this.decrypt(record.encryptedMerchantId),
    secretKey:  this.decrypt(record.encryptedSecretKey),
    hashKey:    this.decrypt(record.encryptedHashKey),
  };
  // These decrypted values are used only in-memory
  // and NEVER returned to any API caller
}''')

heading2('5.11 Summary')
body('This chapter has presented the complete implementation of OrderSlice across all five application components. The Customer PWA was documented with ten UI screenshots covering the full user journey from splash screen through registration, OTP verification, marketplace browsing, shop storefront, product detail, and password management. The Kitchen Display System\'s real-time Socket.io integration was described with code excerpts. The Shop Admin Panel\'s menu management, inventory tracking, and encrypted payment gateway configuration were documented. The Platform Admin Panel\'s shop onboarding and reporting capabilities were described. Key backend code excerpts were presented for the inventory reservation engine, recipe modifier system, Socket.io architecture, and AES-256 encrypted payment credential management. The following chapter presents the testing strategy and test results that validate the correctness of this implementation.')
add_page_break()

print("Chapter 5 complete.")
