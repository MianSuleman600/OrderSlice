"""Chapter 3 (SRS) and Chapter 4 (Design) content"""

# ══════════════════════════════════════════════════════════════════════════════
# CHAPTER 3: SOFTWARE REQUIREMENTS SPECIFICATION
# ══════════════════════════════════════════════════════════════════════════════
heading1('CHAPTER 3: SOFTWARE REQUIREMENTS SPECIFICATION')

heading2('3.1 Introduction')
body('This chapter presents the Software Requirements Specification (SRS) for OrderSlice. The SRS defines what the system must do (functional requirements) and the quality attributes it must exhibit (non-functional requirements). The requirements were elicited through structured interviews with four local pizza business owners in Faisalabad, informal user testing sessions with potential customers, and a review of competing platforms. The chapter also presents use case diagrams, detailed use case descriptions, and user stories that capture system behaviour from the perspective of each user role.')

heading2('3.2 System Overview')
body('OrderSlice consists of five major subsystems that operate together as an integrated platform:')
body('(1) Customer PWA: A mobile-first Progressive Web Application that allows registered customers to browse shops, view menus with real-time stock availability, build their cart, and place orders using JazzCash, EasyPaisa, or cash on delivery. Customers receive real-time push notifications at each stage of order fulfilment.')
body('(2) Kitchen Display System (KDS): A web application installed on a screen in the kitchen of each registered shop. The KDS receives new orders in real time via Socket.io, displays order details including item quantities and customisations, and allows kitchen staff to update order status (accepted, preparing, ready). The KDS audibly alerts staff when a new order arrives.')
body('(3) Shop Admin Panel: A web dashboard for shop owners and their managers. Functions include menu management (add/edit/remove items and modifiers), ingredient inventory management (set stock levels, view consumption history), order history and analytics, and payment gateway configuration.')
body('(4) Platform Admin Panel: A superadmin web dashboard for the OrderSlice platform operator. Functions include shop onboarding and approval, platform-wide settings, commission configuration, and aggregate reporting.')
body('(5) Backend API: A Node.js/Express 5 RESTful API that serves all four frontend applications. The API implements business logic for order processing, inventory reservation, payment gateway integration, real-time event emission, and push notification dispatch. The API is backed by a PostgreSQL database managed via Prisma ORM.')

heading2('3.3 Stakeholders and User Classes')
add_table(
    ['Stakeholder', 'Role', 'Primary Goals'],
    [
        ['Customer', 'End user who orders food via the PWA', 'Browse menus, place orders, track delivery, pay digitally'],
        ['Kitchen Staff', 'Receives and fulfils orders via KDS', 'See new orders instantly, update order status, reduce errors'],
        ['Shop Owner / Manager', 'Manages shop operations via Admin Panel', 'Manage menu, track inventory, view orders and revenue'],
        ['Platform Admin', 'Operates the OrderSlice platform', 'Onboard shops, configure system, view aggregate reports'],
        ['Delivery Rider', 'Delivers orders (future scope)', 'Receive dispatch notifications, confirm delivery'],
    ]
)
caption('Table 3.1: Stakeholders and Their Roles')

heading2('3.4 Functional Requirements')
heading3('3.4.1 Customer Module')
add_table(
    ['ID', 'Requirement', 'Priority'],
    [
        ['FR-C-01', 'The system shall allow customers to register using mobile number and password', 'High'],
        ['FR-C-02', 'The system shall send an OTP via SMS for mobile number verification during registration', 'High'],
        ['FR-C-03', 'The system shall allow customers to log in using verified mobile number and password', 'High'],
        ['FR-C-04', 'The system shall allow customers to browse a list of registered shops sorted by proximity and rating', 'High'],
        ['FR-C-05', 'The system shall display each shop\'s menu with real-time availability status per item', 'High'],
        ['FR-C-06', 'The system shall allow customers to add items to a cart, selecting modifiers (toppings, size, crust)', 'High'],
        ['FR-C-07', 'The system shall compute cart total server-side; no price shall ever be sourced from the client browser', 'Critical'],
        ['FR-C-08', 'The system shall allow customers to place orders with an idempotency key to prevent duplicate submissions', 'Critical'],
        ['FR-C-09', 'The system shall support JazzCash mobile wallet payment', 'High'],
        ['FR-C-10', 'The system shall support EasyPaisa mobile wallet payment', 'High'],
        ['FR-C-11', 'The system shall support Cash on Delivery as a payment option', 'High'],
        ['FR-C-12', 'The system shall send real-time push notifications at each order status change', 'High'],
        ['FR-C-13', 'The system shall display order tracking status in real time via Socket.io', 'High'],
        ['FR-C-14', 'The system shall allow customers to view order history with item details and total amount', 'Medium'],
        ['FR-C-15', 'The system shall prevent customers from ordering items that are out of stock', 'Critical'],
        ['FR-C-16', 'The system shall allow customers to reset their password via OTP-verified mobile number', 'Medium'],
    ]
)
caption('Table 3.2: Functional Requirements – Customer Module')

heading3('3.4.2 Kitchen Display System Module')
add_table(
    ['ID', 'Requirement', 'Priority'],
    [
        ['FR-K-01', 'The KDS shall display all new orders for the shop in real time without page refresh', 'Critical'],
        ['FR-K-02', 'The KDS shall emit an audible alert when a new order is received', 'High'],
        ['FR-K-03', 'The KDS shall display order number, items, quantities, modifiers, and customer notes for each order', 'Critical'],
        ['FR-K-04', 'The KDS shall allow kitchen staff to update order status to "accepted", "preparing", or "ready"', 'Critical'],
        ['FR-K-05', 'The KDS shall display order elapsed time to highlight orders waiting too long', 'High'],
        ['FR-K-06', 'The KDS shall show a prioritised queue sorted by order time (oldest first)', 'High'],
        ['FR-K-07', 'The KDS shall be accessible only to authenticated kitchen staff of the respective shop', 'Critical'],
        ['FR-K-08', 'The KDS shall function on a standard wall-mounted display (landscape, 1080p)', 'Medium'],
    ]
)
caption('Table 3.3: Functional Requirements – Kitchen Module')

heading3('3.4.3 Shop Admin Module')
add_table(
    ['ID', 'Requirement', 'Priority'],
    [
        ['FR-S-01', 'The admin panel shall allow shop owners to add, edit, and remove menu categories and items', 'High'],
        ['FR-S-02', 'The admin panel shall allow shop owners to configure item modifiers (toppings, sizes, crusts) with individual prices', 'High'],
        ['FR-S-03', 'The admin panel shall allow shop owners to define recipes for each menu item specifying ingredient quantities and wastage factors', 'High'],
        ['FR-S-04', 'The admin panel shall allow shop owners to set current stock levels for each ingredient', 'Critical'],
        ['FR-S-05', 'The admin panel shall display real-time ingredient consumption derived from accepted orders', 'High'],
        ['FR-S-06', 'The admin panel shall alert shop owners when ingredient stock falls below a configured threshold', 'High'],
        ['FR-S-07', 'The admin panel shall allow configuration of JazzCash and EasyPaisa payment credentials (stored encrypted)', 'High'],
        ['FR-S-08', 'The admin panel shall display order history with filtering by date range and status', 'Medium'],
        ['FR-S-09', 'The admin panel shall provide a revenue report summarising daily, weekly, and monthly earnings', 'Medium'],
        ['FR-S-10', 'The admin panel shall allow shop owners to manage their delivery areas and estimated delivery times', 'Medium'],
    ]
)
caption('Table 3.4: Functional Requirements – Shop Admin Module')

heading3('3.4.4 Platform Admin Module')
add_table(
    ['ID', 'Requirement', 'Priority'],
    [
        ['FR-P-01', 'The platform admin shall be able to create and approve shop registrations', 'Critical'],
        ['FR-P-02', 'The platform admin shall be able to suspend or deactivate shops', 'High'],
        ['FR-P-03', 'The platform admin shall be able to view platform-wide order volume and revenue reports', 'High'],
        ['FR-P-04', 'The platform admin shall be able to configure system-wide settings (delivery radius, commission rates)', 'High'],
        ['FR-P-05', 'The platform admin shall be able to manage admin user accounts and roles', 'High'],
        ['FR-P-06', 'The platform admin shall be able to view audit logs of critical system actions', 'Medium'],
    ]
)
caption('Table 3.5: Functional Requirements – Platform Admin Module')

heading2('3.5 Non-Functional Requirements')
add_table(
    ['ID', 'Category', 'Requirement'],
    [
        ['NFR-01', 'Performance', 'The API shall respond to 95% of order placement requests within 500ms under normal load (≤100 concurrent users)'],
        ['NFR-02', 'Performance', 'Real-time order events shall be propagated to connected clients within 200ms of the status change event'],
        ['NFR-03', 'Security', 'All API endpoints shall require JWT authentication except public endpoints (menu browse, shop list)'],
        ['NFR-04', 'Security', 'Payment gateway credentials shall be stored encrypted using AES-256; no plaintext credentials shall appear in logs or API responses'],
        ['NFR-05', 'Security', 'All HTTP traffic shall be served over HTTPS (TLS 1.2+); HTTP requests shall be redirected to HTTPS'],
        ['NFR-06', 'Security', 'The system shall implement Helmet.js HTTP security headers (CSP, HSTS, X-Frame-Options, X-XSS-Protection)'],
        ['NFR-07', 'Reliability', 'The system shall use idempotency keys on order placement to prevent duplicate orders in case of network retry'],
        ['NFR-08', 'Reliability', 'Background jobs (notifications, inventory updates) shall use BullMQ with automatic retry on failure (max 3 retries)'],
        ['NFR-09', 'Usability', 'The Customer PWA shall achieve a Google Lighthouse performance score of ≥70 on a simulated 4G mobile connection'],
        ['NFR-10', 'Usability', 'The system shall support Urdu text rendering (Unicode) in product names and descriptions'],
        ['NFR-11', 'Maintainability', 'The backend API shall be structured in clearly separated domain modules (auth, orders, inventory, payments, notifications)'],
        ['NFR-12', 'Portability', 'The entire system shall be deployable on any Linux-based server using Docker Compose without manual dependency installation'],
        ['NFR-13', 'Scalability', 'The architecture shall support horizontal scaling of the API tier by stateless JWT authentication (no server-side session state)'],
        ['NFR-14', 'Data Integrity', 'Inventory reservation shall use database transactions to guarantee atomicity; partial reservations shall not be committed'],
        ['NFR-15', 'Compliance', 'Customer passwords shall be hashed using bcrypt with a minimum cost factor of 12; plaintext passwords shall never be logged'],
    ]
)
caption('Table 3.6: Non-Functional Requirements')

heading2('3.6 Use Case Diagrams')
body('The following use case diagrams illustrate the interactions between each actor type and the OrderSlice system. Each diagram is presented for a specific user role, with associated use cases grouped by functional area.')
body('')
body('Figure 3.1 – Customer Use Case Diagram: The Customer actor interacts with the system through six primary use case groups: Authentication (Register, Login, Reset Password, OTP Verification); Shop Discovery (Browse Shops, Search, View Shop Details); Menu and Cart (Browse Menu, View Product Details, Add to Cart, Remove from Cart, Apply Modifiers); Order Management (Place Order, Track Order, View Order History, Cancel Order); Payment (Pay via JazzCash, Pay via EasyPaisa, Cash on Delivery); and Notifications (Receive Push Notification, View Notification History).')
body('[Figure 3.1: Customer Use Case Diagram — Place diagram image here]')
body('')
body('Figure 3.2 – Kitchen Staff Use Case Diagram: The Kitchen Staff actor interacts with the Kitchen Display System through three use case groups: Authentication (Login as Kitchen Staff); Order Management (View Order Queue, Accept Order, Update Order Status to Preparing, Mark Order as Ready, View Order Details, Flag Order Issue); and Alerts (Receive New Order Alert).')
body('[Figure 3.2: Kitchen Staff Use Case Diagram — Place diagram image here]')
body('')
body('Figure 3.3 – Shop Admin Use Case Diagram: The Shop Admin actor interacts with the Shop Admin Panel through five use case groups: Authentication; Menu Management (Manage Categories, Manage Items, Manage Modifiers, Define Recipes); Inventory Management (Set Stock Levels, View Consumption, View Low-Stock Alerts); Order Management (View Orders, View Revenue Reports); and Settings (Configure Payment Gateways, Configure Delivery Zones).')
body('[Figure 3.3: Shop Admin Use Case Diagram — Place diagram image here]')
body('')
body('Figure 3.4 – Platform Admin Use Case Diagram: The Platform Admin actor interacts with the Platform Admin Panel through three use case groups: Shop Management (Onboard Shop, Approve Shop, Suspend Shop); System Configuration (Configure Commission Rates, Configure System Settings, Manage Admin Users); and Reporting (View Platform Reports, View Audit Logs).')
body('[Figure 3.4: Platform Admin Use Case Diagram — Place diagram image here]')

heading2('3.7 Use Case Descriptions')
heading3('Use Case UC-01: Place Order')
add_table(
    ['Field', 'Description'],
    [
        ['Use Case ID', 'UC-01'],
        ['Use Case Name', 'Place Order'],
        ['Actor', 'Customer'],
        ['Preconditions', '1. Customer is authenticated. 2. Cart contains at least one item. 3. All cart items are in stock at the time of placement.'],
        ['Trigger', 'Customer taps "Place Order" on the checkout screen'],
        ['Main Flow', '1. Customer selects delivery address and payment method. 2. System validates cart items against current inventory. 3. System generates idempotency key (UUID v4). 4. System computes final order total server-side. 5. System initiates payment (if digital). 6. System creates Order record in DB. 7. System calls reserveOrderInventoryInTx() to reserve ingredients. 8. System emits socket event to KDS of the relevant shop. 9. System dispatches push notification to customer. 10. Customer sees order confirmation screen with order ID.'],
        ['Alternative Flow A', 'If any cart item is out of stock at step 2: System returns error listing unavailable items; customer is directed to update cart.'],
        ['Alternative Flow B', 'If payment fails at step 5: Order is not created; customer sees payment failure message with retry option.'],
        ['Alternative Flow C', 'If duplicate request with same idempotency key arrives: System returns existing order ID without creating duplicate.'],
        ['Postconditions', 'Order record created with status "new". Inventory reserved for all required ingredients. KDS notified. Customer notified.'],
        ['Business Rules', 'Price is always derived from the database; no price from the client is accepted.'],
    ]
)

heading3('Use Case UC-02: Update Order Status (Kitchen Staff)')
add_table(
    ['Field', 'Description'],
    [
        ['Use Case ID', 'UC-02'],
        ['Use Case Name', 'Update Order Status'],
        ['Actor', 'Kitchen Staff'],
        ['Preconditions', 'Kitchen staff is authenticated. Order exists in status "new" or "preparing".'],
        ['Trigger', 'Kitchen staff taps status update button on KDS'],
        ['Main Flow', '1. Kitchen staff views order queue on KDS. 2. Staff taps "Accept" on a new order. 3. System updates order status to "accepted". 4. System emits socket event to Customer PWA. 5. Customer receives push notification "Your order has been accepted". 6. Staff taps "Start Preparing". 7. System updates status to "preparing". 8. Staff taps "Ready". 9. System updates status to "ready". 10. Dispatcher is notified for rider assignment.'],
        ['Alternative Flow', 'If staff marks order as unable to fulfil: System prompts for reason. System updates status to "cancelled". Inventory reservation is released. Customer is notified and refund is initiated (for digital payments).'],
        ['Postconditions', 'Order status updated. Customer notified at each stage. Inventory consumed when status reaches "accepted".'],
    ]
)

heading3('Use Case UC-03: Inventory Reservation')
add_table(
    ['Field', 'Description'],
    [
        ['Use Case ID', 'UC-03'],
        ['Use Case Name', 'Reserve Inventory for Order'],
        ['Actor', 'System (automated, triggered by order placement)'],
        ['Preconditions', 'Order record has been created. Recipe ingredients are defined for all ordered items.'],
        ['Trigger', 'Successful order placement (UC-01 step 7)'],
        ['Main Flow', '1. System retrieves recipe for each ordered item and modifier combination. 2. System computes required quantity per ingredient: quantity × servings × modifier_adjustment × wastage_factor. 3. System opens a database transaction. 4. For each ingredient, system checks: available = currentStock − reservedStock ≥ required_quantity. 5. If all checks pass, system increments reservedStock for each ingredient. 6. Transaction is committed. 7. System returns success to order placement flow.'],
        ['Alternative Flow', 'If any ingredient check fails at step 4: Transaction is rolled back. Order placement returns "insufficient stock" error. Customer is informed which item cannot be fulfilled.'],
        ['Postconditions', 'reservedStock incremented for all required ingredients. Available quantity reduced for real-time display to other customers.'],
        ['Business Rules', 'The entire reservation must succeed atomically; partial reservations are not permitted.'],
    ]
)

heading2('3.8 User Stories')
body('The following user stories capture the system behaviour from the perspective of each user role, using standard Agile format.')
body('US-01 (Customer): As a customer, I want to browse nearby pizza shops sorted by rating so that I can quickly find the best option near me.')
body('US-02 (Customer): As a customer, I want to see which menu items are currently available so that I do not order something that will be cancelled.')
body('US-03 (Customer): As a customer, I want to customise my pizza (select size, crust, add/remove toppings) and see the updated price in real time so that I know exactly what I am paying.')
body('US-04 (Customer): As a customer, I want to pay using JazzCash so that I can complete the transaction without a bank card.')
body('US-05 (Customer): As a customer, I want to receive a push notification when my order is accepted, being prepared, and ready for delivery so that I am always informed of progress.')
body('US-06 (Customer): As a customer, I want to track my order status in real time on the order tracking screen so that I do not need to call the shop.')
body('US-07 (Kitchen Staff): As a kitchen staff member, I want new orders to appear on the KDS screen instantly without me having to refresh the page so that I never miss an order.')
body('US-08 (Kitchen Staff): As a kitchen staff member, I want to see a clear visual and audible alert for new orders so that I am immediately aware when work arrives.')
body('US-09 (Kitchen Staff): As a kitchen staff member, I want to see all item details including modifiers and special instructions for each order so that I prepare exactly what the customer requested.')
body('US-10 (Shop Owner): As a shop owner, I want to see a real-time count of each ingredient\'s available stock so that I can restock before items run out.')
body('US-11 (Shop Owner): As a shop owner, I want to receive an alert when an ingredient falls below a minimum threshold so that I can proactively manage supply.')
body('US-12 (Shop Owner): As a shop owner, I want to configure my JazzCash and EasyPaisa credentials securely so that customers can pay digitally without my credentials being exposed.')
body('US-13 (Platform Admin): As a platform admin, I want to approve new shop registrations so that only verified businesses can operate on the platform.')
body('US-14 (Platform Admin): As a platform admin, I want to view aggregate daily order volume and revenue reports so that I can monitor platform health.')

heading2('3.9 Summary')
body('This chapter has presented the complete Software Requirements Specification for OrderSlice. Sixteen functional requirements were defined for the Customer module, eight for the Kitchen Display System, ten for the Shop Admin module, and six for the Platform Admin module, totalling forty functional requirements. Fifteen non-functional requirements covering performance, security, reliability, usability, maintainability, portability, scalability, data integrity, and compliance were specified. Use case diagrams for all four actor types were described, and three critical use cases — Place Order, Update Order Status, and Inventory Reservation — were described in detail using structured templates. Fourteen user stories were presented to capture system behaviour from the user perspective. The following chapter translates these requirements into a concrete system architecture and design.')
add_page_break()

# ══════════════════════════════════════════════════════════════════════════════
# CHAPTER 4: SYSTEM DESIGN
# ══════════════════════════════════════════════════════════════════════════════
heading1('CHAPTER 4: SYSTEM DESIGN')

heading2('4.1 Introduction')
body('This chapter presents the complete system design of OrderSlice. The design translates the requirements established in Chapter 3 into a concrete architectural blueprint that guided the implementation described in Chapter 5. The chapter covers the high-level system architecture, the database entity-relationship design, sequence diagrams for the three most critical system flows, activity diagrams for the customer and kitchen workflows, the RESTful API endpoint catalogue, the security architecture, and the containerised deployment architecture.')
body('The design philosophy followed throughout is the principle of "simplest thing that could possibly work reliably." Architectural decisions were made to minimise operational complexity while meeting all stated requirements. Where a simple solution met the requirements, it was preferred over a more sophisticated alternative, with documented rationale for each key decision.')

heading2('4.2 System Architecture Overview')
body('OrderSlice employs a three-tier architecture: a presentation tier comprising four web applications (Customer PWA, KDS, Shop Admin, Platform Admin); a logic tier comprising the Node.js/Express 5 backend API; and a data tier comprising PostgreSQL (primary data store) and Redis (job queue and caching). Nginx operates as a reverse proxy at the network edge, terminating TLS and routing requests to the appropriate application tier.')

heading3('4.2.1 High-Level Architecture Diagram')
body('Figure 4.1 illustrates the high-level system architecture of OrderSlice. The diagram shows the four client applications on the left, each communicating with the central backend API via HTTPS/WSS. The backend API connects to the PostgreSQL database for persistent data and Redis for background job processing. Firebase Cloud Messaging is shown as an external service receiving push notification dispatch requests from the backend. JazzCash and EasyPaisa are shown as external payment gateways. Nginx is shown at the network edge routing all incoming traffic.')
body('[Figure 4.1: High-Level System Architecture Diagram — The architecture shows: (1) Four frontend clients (Customer PWA, KDS, Shop Admin, Platform Admin) connecting via HTTPS REST and WSS to the Express API. (2) The Express API module is divided into domain modules: Auth, Orders, Inventory, Payments, Notifications, Reports. (3) The API connects to PostgreSQL/Prisma for data persistence and to Redis/BullMQ for async job processing. (4) External integrations: Firebase FCM for push notifications, JazzCash and EasyPaisa APIs for payment processing. (5) Nginx reverse proxy sits at the network edge routing traffic to the correct service container.]')

heading3('4.2.2 Component Interaction Diagram')
body('Figure 4.2 illustrates the component interaction model, focusing on the data flow path during an order placement event — the most complex interaction in the system. The sequence of component interactions is:')
body('(a) Customer PWA → Nginx (HTTPS POST /api/orders): The customer submits an order with idempotency key, cart contents, and payment method.')
body('(b) Nginx → Express API Router → Orders Controller: The request is routed to the PlaceOrder handler after JWT authentication middleware validates the customer token.')
body('(c) Orders Controller → Cart Service: Cart is re-fetched server-side and priced from the database. Client-submitted prices are discarded.')
body('(d) Orders Controller → Payment Service: Payment is initiated with the shop\'s decrypted JazzCash/EasyPaisa credentials.')
body('(e) Orders Controller → Inventory Service (reserveOrderInventoryInTx): A database transaction atomically reserves ingredients.')
body('(f) Orders Controller → PostgreSQL (via Prisma): Order record is committed.')
body('(g) Orders Controller → NotificationEmitter → Socket.io: An event is emitted to the shop\'s KDS room.')
body('(h) Orders Controller → BullMQ Job Queue → FCM Worker: A background job is enqueued to dispatch the push notification to the customer\'s device.')
body('[Figure 4.2: Component Interaction Diagram — Place diagram here]')

heading3('4.2.3 Technology Architecture Decisions')
body('Decision 1 – Modular Monolith over Micro-services: The backend is structured as a single deployable Node.js process with clear domain module boundaries, following the recommendation of Nguyen and Petersen (2020) reviewed in Chapter 2. This eliminates inter-service network overhead and simplifies deployment for a single-operator platform, while the module boundary discipline ensures the codebase can be decomposed into micro-services in a future phase without architectural rework.')
body('Decision 2 – Socket.io for Real-time: WebSocket via Socket.io was chosen over server-sent events or polling for bidirectional real-time communication. Socket.io provides automatic reconnection, room-based event targeting, and graceful fallback to long-polling, which is important for Pakistani mobile networks where persistent WebSocket connections may be interrupted.')
body('Decision 3 – Supabase Auth for Identity: Rather than implementing a custom JWT issuance and verification system, Supabase Auth was used as an external identity provider. This reduces the attack surface of the authentication system and delegates the complexity of secure token storage, OTP delivery, and refresh token management to a mature, audited service.')
body('Decision 4 – BullMQ for Background Jobs: Push notification dispatch is handled asynchronously via BullMQ to prevent notification failures from blocking the order placement response. BullMQ provides automatic retry with exponential backoff and a built-in job dashboard for monitoring.')

heading2('4.3 Database Design')
heading3('4.3.1 Entity-Relationship Diagram')
body('The OrderSlice database schema comprises 18 entities. Figure 4.3 presents the Entity-Relationship Diagram (ERD). The central entities and their relationships are described below.')
body('[Figure 4.3: Entity-Relationship Diagram — showing all 18 entities with their attributes and relationships. Key entities: User, Shop, Product, ProductModifier, Recipe, RecipeIngredient, InventoryItem, Order, OrderItem, OrderItemModifier, Payment, Notification, AdminUser, AuditLog, ShopSetting, PlatformSetting, DeliveryZone, Cart. Place ER diagram image here.]')

heading3('4.3.2 Core Entity Descriptions')
add_table(
    ['Entity', 'Key Fields', 'Purpose'],
    [
        ['User', 'id (UUID), phoneNumber (unique), hashedPassword, role, isVerified', 'Represents customer accounts. Role determines access scope.'],
        ['Shop', 'id, name, ownerId (FK→AdminUser), isActive, deliveryRadius', 'Represents a registered pizza vendor on the platform.'],
        ['Product', 'id, shopId (FK), name, basePrice, categoryId, isAvailable', 'A menu item offered by a shop. isAvailable is computed from inventory.'],
        ['ProductModifier', 'id, productId (FK), name, type (ADD/REMOVE/REPLACE), priceAdjustment', 'A customisation option for a product (e.g., extra cheese +PKR 50).'],
        ['InventoryItem', 'id, shopId (FK), name, unit, currentStock, reservedStock, minThreshold', 'An ingredient tracked in the shop\'s inventory ledger.'],
        ['RecipeIngredient', 'id, productId (FK), inventoryItemId (FK), quantity, wastageFactor [1.0-2.0], isCritical', 'Defines how much of an ingredient is consumed per serving of a product.'],
        ['Order', 'id (UUID), customerId (FK), shopId (FK), status, totalAmount, idempotencyKey (unique), paymentMethod', 'An order placed by a customer. idempotencyKey prevents duplicates.'],
        ['OrderItem', 'id, orderId (FK), productId (FK), productName (snapshot), unitPrice (snapshot), quantity', 'A line item within an order. Name and price are snapshotted at order time.'],
        ['OrderItemModifier', 'id, orderItemId (FK), modifierName (snapshot), priceAdjustment (snapshot)', 'A modifier applied to an order item, snapshotted at order time.'],
        ['Payment', 'id, orderId (FK), gateway, gatewayTransactionId, status, amount, gatewayResponse (JSON)', 'Records payment attempt and result for each order.'],
        ['GatewayConfig', 'id, shopId (FK), gateway, encryptedMerchantId, encryptedSecretKey, encryptedHashKey', 'Stores AES-256 encrypted payment gateway credentials per shop.'],
    ]
)
caption('Table 4.1: Core Database Tables and Their Purpose')

heading3('4.3.3 Key Design Decisions in the Schema')
body('Price Snapshotting: The OrderItem entity stores productName and unitPrice as snapshot fields (copied from the Product entity at the time of order placement). This ensures that historical orders display the correct price even if the product price is later updated. This pattern prevents order history from being retroactively modified by pricing changes.')
body('Idempotency Key: The Order entity has a unique constraint on idempotencyKey. When the frontend submits an order, it includes a client-generated UUID v4 as the idempotency key. If the same key is received twice (due to a network retry), the server returns the existing order rather than creating a duplicate, satisfying NFR-07.')
body('Inventory Separation: The InventoryItem entity maintains two separate stock fields: currentStock (the physical quantity available in the store) and reservedStock (the quantity committed to accepted but not yet prepared orders). Available quantity for display and validation purposes is computed as currentStock − reservedStock. This two-field design allows soft reservations without immediately reducing the physical stock count.')
body('Wastagefactor Range: The RecipeIngredient wastageFactor field is constrained to [1.0, 2.0] by application-level validation. A value of 1.0 means no waste (100% of ingredient quantity reaches the final product). A value of 2.0 means 100% preparation waste (only 50% of the stated quantity is actually usable). This range was established through consultation with kitchen staff during requirements elicitation.')

heading2('4.4 Sequence Diagrams')
heading3('4.4.1 Sequence Diagram: Place Order Flow')
body('Figure 4.4 illustrates the complete sequence of interactions involved in placing an order. The diagram covers nine lifelines: Customer Browser, Next.js Customer App, Nginx, Express API, Auth Middleware, Orders Controller, Inventory Service, Prisma/PostgreSQL, BullMQ, and Socket.io Server.')
body('The sequence proceeds as follows:')
body('(1) Customer fills checkout form and taps "Place Order". The Customer App generates a UUID v4 idempotency key.')
body('(2) Customer App sends POST /api/orders to Nginx with JWT token in Authorization header.')
body('(3) Nginx forwards request to Express API. Auth Middleware intercepts, extracts JWT, verifies with Supabase, and attaches User object to request context.')
body('(4) Orders Controller receives validated request. Zod schema validates request body shape.')
body('(5) Orders Controller calls Cart Service to re-price cart from database. Client-submitted prices are discarded.')
body('(6) Orders Controller calls Payment Service to initiate payment. Payment Service retrieves decrypted gateway credentials and calls JazzCash/EasyPaisa API.')
body('(7) On payment success, Orders Controller calls reserveOrderInventoryInTx() on Inventory Service.')
body('(8) Inventory Service opens a Prisma transaction. For each recipe ingredient, it reads current and reserved stock, checks availability, and increments reservedStock. Transaction commits or rolls back atomically.')
body('(9) On successful reservation, Orders Controller creates Order and OrderItem records via Prisma.')
body('(10) Orders Controller calls NotificationEmitter which emits a Socket.io event to the shop\'s room, causing the KDS to display the new order immediately.')
body('(11) Orders Controller enqueues a BullMQ job for FCM push notification dispatch.')
body('(12) Orders Controller returns 201 Created with order details to the Customer App.')
body('[Figure 4.4: Sequence Diagram – Place Order Flow — Place diagram image here]')

heading3('4.4.2 Sequence Diagram: Inventory Reservation')
body('Figure 4.5 shows a detailed view of the inventory reservation sub-flow (step 7-8 of the Place Order sequence). The diagram emphasises the transactional boundary.')
body('The reservation flow: (1) Inventory Service calls prisma.$transaction() to open a database transaction. (2) For each OrderItem, the service fetches the associated RecipeIngredient records. (3) For each RecipeIngredient, the service computes required quantity = orderItem.quantity × recipeIngredient.quantity × modifierAdjustment × wastageFactor. (4) The service reads the InventoryItem record and computes available = currentStock − reservedStock. (5) If available < required, the service throws an InsufficientStockError, which causes Prisma to roll back the transaction. (6) If all checks pass, the service calls prisma.inventoryItem.update() for each ingredient, incrementing reservedStock by the required quantity. (7) The transaction is committed. (8) The service returns a reservation receipt listing all reserved quantities.')
body('[Figure 4.5: Sequence Diagram – Inventory Reservation — Place diagram image here]')

heading3('4.4.3 Sequence Diagram: Payment Processing')
body('Figure 4.6 illustrates the payment processing sequence for a JazzCash mobile wallet payment. The sequence demonstrates how the encrypted credentials are used without being exposed outside the server process.')
body('Sequence: (1) Orders Controller calls PaymentService.initiatePayment(shopId, amount, method). (2) PaymentService calls GatewayConfigRepository.getDecryptedConfig(shopId, "jazzcash"). (3) Repository fetches encrypted credential record from DB. (4) Repository decrypts credentials using AES-256 with server-side encryption key from environment. (5) Repository returns decrypted credentials to PaymentService. (6) PaymentService constructs JazzCash API request with HMAC-SHA256 signature. (7) PaymentService sends HTTPS POST to JazzCash API endpoint. (8) JazzCash responds with transaction reference and redirect URL. (9) PaymentService stores payment record in DB with status "pending". (10) PaymentService returns payment redirect URL to Orders Controller. (11) Orders Controller returns redirect URL to Customer App for customer to complete payment on JazzCash\'s hosted page.')
body('[Figure 4.6: Sequence Diagram – Payment Processing — Place diagram image here]')

heading2('4.5 Activity Diagrams')
heading3('4.5.1 Activity Diagram: Customer Order Journey')
body('Figure 4.7 shows the complete activity diagram for a customer\'s journey from app launch to order delivery. The diagram illustrates six activity swimlanes: Customer, Customer App (PWA), Backend API, Inventory System, Kitchen System, and Payment Gateway.')
body('Activity flow: The customer opens the PWA (Splash Screen → Login). After authentication, the customer browses the marketplace and selects a shop. The customer browses the shop menu — items with zero available inventory are shown as greyed-out and non-orderable. The customer adds items to the cart, selecting modifiers. The customer proceeds to checkout, enters delivery address, and selects payment method. If digital payment: the PWA redirects to the JazzCash/EasyPaisa hosted payment page; on successful payment, the customer is redirected back to the order confirmation screen. The backend API processes the order, reserves inventory, emits a Socket.io event to the KDS, and enqueues a push notification. The customer tracks order status in real time as it transitions through new → accepted → preparing → ready → dispatched → delivered.')
body('[Figure 4.7: Activity Diagram – Customer Order Journey — Place diagram image here]')

heading3('4.5.2 Activity Diagram: Kitchen Order Processing')
body('Figure 4.8 shows the activity diagram for kitchen staff processing an order through the KDS. The diagram has three swimlanes: Kitchen Display System, Kitchen Staff, and Backend API/Database.')
body('Activity flow: A new order arrives — the KDS emits an audible beep and displays the order card in the "New Orders" column with elapsed time counter. Kitchen staff review the order details (items, quantities, modifiers, special notes). Staff tap "Accept" — the KDS sends PATCH /api/orders/:id/status to the backend. The backend updates status to "accepted" and emits a Socket.io event to the Customer PWA. The order card moves to the "Preparing" column. Staff begin preparation. When complete, staff tap "Ready" — backend updates status to "ready" and notifies the customer. The dispatcher is alerted to assign a rider. The order moves to "Ready for Pickup" column.')
body('[Figure 4.8: Activity Diagram – Kitchen Order Processing — Place diagram image here]')

heading2('4.6 API Design and Endpoint Catalogue')
heading3('4.6.1 API Design Principles')
body('The OrderSlice API follows REST conventions with the following design principles: (1) Resource-oriented URLs using nouns not verbs (e.g., /orders not /createOrder). (2) Standard HTTP methods: GET for reads, POST for creates, PUT/PATCH for updates, DELETE for deletes. (3) Consistent JSON response envelope: { success: boolean, data: T | null, error: string | null }. (4) HTTP status codes used semantically: 200 OK, 201 Created, 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found, 409 Conflict (duplicate idempotency key), 422 Unprocessable Entity, 500 Internal Server Error. (5) All request bodies validated with Zod schemas before reaching controllers. (6) Pagination using cursor-based pagination for list endpoints.')

heading3('4.6.2 Order Management Endpoints')
add_table(
    ['Method', 'Endpoint', 'Auth Required', 'Description'],
    [
        ['POST', '/api/orders', 'Customer JWT', 'Place a new order. Validates cart, reserves inventory, initiates payment.'],
        ['GET', '/api/orders', 'Customer JWT', 'List customer\'s own orders with pagination.'],
        ['GET', '/api/orders/:id', 'Customer/Admin JWT', 'Get order details including items, status, and payment.'],
        ['PATCH', '/api/orders/:id/status', 'Kitchen/Admin JWT', 'Update order status. Kitchen staff can transition new→accepted→preparing→ready.'],
        ['POST', '/api/orders/:id/cancel', 'Customer/Admin JWT', 'Cancel an order. Releases inventory reservation. Initiates refund if applicable.'],
        ['GET', '/api/shops/:shopId/orders', 'Shop Admin JWT', 'List all orders for a shop with filtering by status, date range.'],
    ]
)
caption('Table 4.2: API Endpoints – Order Management')

heading3('4.6.3 Inventory Management Endpoints')
add_table(
    ['Method', 'Endpoint', 'Auth Required', 'Description'],
    [
        ['GET', '/api/shops/:shopId/inventory', 'Shop Admin JWT', 'List all inventory items with current and reserved stock levels.'],
        ['POST', '/api/shops/:shopId/inventory', 'Shop Admin JWT', 'Create a new inventory item (ingredient).'],
        ['PUT', '/api/shops/:shopId/inventory/:itemId', 'Shop Admin JWT', 'Update inventory item (name, unit, current stock, min threshold).'],
        ['GET', '/api/shops/:shopId/inventory/low-stock', 'Shop Admin JWT', 'List ingredients whose available quantity is below their min threshold.'],
        ['GET', '/api/products/:productId/recipe', 'Shop Admin JWT', 'Get the recipe (ingredient list with quantities) for a product.'],
        ['PUT', '/api/products/:productId/recipe', 'Shop Admin JWT', 'Update the recipe for a product.'],
    ]
)
caption('Table 4.3: API Endpoints – Inventory Management')

heading3('4.6.4 Authentication Endpoints')
add_table(
    ['Method', 'Endpoint', 'Auth Required', 'Description'],
    [
        ['POST', '/api/auth/register', 'None', 'Register a new customer account. Triggers OTP via Supabase Auth.'],
        ['POST', '/api/auth/verify-otp', 'None', 'Verify OTP and activate customer account.'],
        ['POST', '/api/auth/login', 'None', 'Login with phone number and password. Returns JWT access and refresh tokens.'],
        ['POST', '/api/auth/refresh', 'Refresh JWT', 'Issue a new access token using a valid refresh token.'],
        ['POST', '/api/auth/logout', 'Any JWT', 'Invalidate the current session.'],
        ['POST', '/api/auth/forgot-password', 'None', 'Initiate password reset flow. Sends OTP to registered phone number.'],
        ['POST', '/api/auth/reset-password', 'None', 'Complete password reset with OTP verification and new password.'],
        ['GET', '/api/auth/me', 'Any JWT', 'Return the authenticated user\'s profile and role.'],
    ]
)
caption('Table 4.4: API Endpoints – Authentication')

heading3('4.6.5 Payment Gateway Endpoints')
add_table(
    ['Method', 'Endpoint', 'Auth Required', 'Description'],
    [
        ['POST', '/api/shops/:shopId/payment-config', 'Shop Admin JWT', 'Save JazzCash or EasyPaisa credentials (encrypted before storage).'],
        ['GET', '/api/shops/:shopId/payment-config', 'Shop Admin JWT', 'Check which gateways are configured (returns "isSet" flags only, never decrypted credentials).'],
        ['POST', '/api/payments/jazzcash/callback', 'HMAC signature', 'JazzCash payment result callback. Verified by HMAC hash. Updates payment status.'],
        ['POST', '/api/payments/easypaisa/callback', 'HMAC signature', 'EasyPaisa payment result callback. Updates payment status.'],
        ['GET', '/api/orders/:orderId/payment', 'Customer JWT', 'Check payment status for an order.'],
    ]
)
caption('Table 4.5: API Endpoints – Payment Gateway')

heading2('4.7 Security Architecture')
heading3('4.7.1 Authentication and Authorisation')
body('OrderSlice implements a two-layer security model: authentication (verifying who the user is) via Supabase Auth with JWT tokens, and authorisation (verifying what the user may do) via a custom role-based access control (RBAC) middleware. Every protected API endpoint is guarded by the authenticate() middleware, which: (1) Extracts the Bearer token from the Authorization header. (2) Calls the Supabase Auth verification endpoint to validate the token signature and expiry. (3) Maps the verified Supabase identity to an internal User record, attaching the user\'s role (customer, kitchen, shopAdmin, platformAdmin) to the request context. (4) Downstream middleware and controller logic uses the attached role to determine whether the action is permitted.')
body('Role-based access rules: Customers may only access their own orders and carts. Kitchen staff may only access orders for their assigned shop. Shop admins may only access resources belonging to their shop. Platform admins have read access to all resources and write access to system configuration.')

heading3('4.7.2 Payment Credential Security')
body('Payment gateway credentials (merchant IDs, secret keys, hash keys) are stored in the GatewayConfig table using AES-256-CBC encryption. The encryption key is derived from the SERVER_ENCRYPTION_KEY environment variable, which is never stored in the database or committed to source control. The saveGatewayConfig() function encrypts each credential field individually using Node.js\'s built-in crypto module before writing to the database. The getDecryptedGatewayConfig() function decrypts credentials only within the server process; decrypted values are used transiently for API call construction and are never serialised to logs, API responses, or any persistent storage. The public-facing GET /api/shops/:shopId/payment-config endpoint returns only boolean "isSet" flags, confirming that credentials exist without revealing their values.')

heading3('4.7.3 HTTP Security Headers')
body('The Helmet.js middleware is applied globally to all API routes, setting the following HTTP security headers: Content-Security-Policy (restricts allowed content sources); HTTP Strict Transport Security (forces HTTPS for all future requests); X-Frame-Options: DENY (prevents clickjacking); X-Content-Type-Options: nosniff (prevents MIME-type sniffing); Referrer-Policy: no-referrer (prevents referrer leakage); Permissions-Policy (restricts access to sensitive browser APIs).')

heading3('4.7.4 Input Validation')
body('All API request bodies are validated using Zod schema definitions before reaching the controller layer. The Zod schemas enforce type safety, required fields, string length limits, numeric range constraints, and enum membership. Invalid requests are rejected with a 400 Bad Request response and a structured error message listing all validation failures. This ensures that no malformed data reaches the business logic layer or the database, preventing SQL injection via malformed numeric inputs and XSS via unvalidated string fields stored and later rendered.')

heading2('4.8 Deployment Architecture')
body('Figure 4.9 illustrates the deployment architecture of OrderSlice using Docker Compose. The deployment consists of six Docker containers: (1) nginx: Nginx reverse proxy, exposing ports 80 and 443, terminating TLS, and routing requests to backend, customer-app, shop-dashboard, and shop-admin containers. (2) backend: Node.js/Express API server. (3) customer-app: Next.js Customer PWA server (SSR). (4) shop-dashboard: Next.js KDS server. (5) shop-admin: Next.js Shop Admin Panel server. (6) postgres: PostgreSQL database (only accessible within the Docker network, not exposed externally). (7) redis: Redis instance for BullMQ job queuing (only accessible within the Docker network).')
body('All containers are defined in a single docker-compose.yml file. Environment variables (database URL, encryption keys, JWT secrets, Firebase credentials) are injected via a .env file that is excluded from version control. The Nginx container mounts SSL certificates for HTTPS termination. The postgres and redis containers use named Docker volumes for data persistence across container restarts.')
body('[Figure 4.9: Deployment Architecture Diagram — showing Docker containers, network topology, and data flow. Place diagram image here.]')

heading2('4.9 Summary')
body('This chapter has presented the complete system design of OrderSlice across seven dimensions: high-level architecture, component interaction, database schema, sequence diagrams, activity diagrams, API endpoint catalogue, security architecture, and deployment architecture. The modular monolith architecture, atomic inventory reservation via database transactions, Socket.io real-time event propagation, AES-256 encrypted credential storage, Zod input validation, and Docker Compose containerised deployment represent the key design decisions that transform the requirements of Chapter 3 into an implementable system. The following chapter documents the actual implementation of these design decisions, including UI screenshots of all four application interfaces.')
add_page_break()

print("Chapters 3 and 4 complete.")
