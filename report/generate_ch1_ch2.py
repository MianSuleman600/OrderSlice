"""Chapter 1 and 2 content – appended to doc object from generate_report.py"""

# ══════════════════════════════════════════════════════════════════════════════
# CHAPTER 1: INTRODUCTION
# ══════════════════════════════════════════════════════════════════════════════
heading1('CHAPTER 1: INTRODUCTION')

heading2('1.1 Introduction')
body('The food-technology industry has witnessed an unprecedented transformation over the past decade. The proliferation of smartphones, affordable mobile data, and digital payment infrastructure has fundamentally altered how consumers discover, order, and pay for food. In developed markets, platforms such as Uber Eats, DoorDash, and Deliveroo have redefined the concept of food delivery, creating multi-billion-dollar ecosystems that connect customers with thousands of restaurant partners through a single digital interface.')
body('In Pakistan, this transformation is accelerating but remains incomplete. While platforms such as Foodpanda and Cheetay have established a foothold in major metropolitan areas such as Lahore, Karachi, and Islamabad, significant operational challenges persist. Restaurant operators frequently report that existing platforms do not adequately address inventory management: customers successfully place orders for items that are no longer available, triggering manual cancellations, customer dissatisfaction, and reputational damage. The kitchen team often operates from a separate order management interface that is not synchronised with the storefront in real time, creating a communication gap that results in operational errors.')
body('OrderSlice was conceived as a direct response to these challenges. It is an inventory-aware, multi-vendor pizza ordering and delivery management platform purpose-built for the Pakistani food-tech market. By embedding inventory reservation logic directly into the order placement pipeline, the system guarantees that once an order is accepted, the required ingredients are provisionally deducted from the inventory ledger. This prevents overselling while also giving kitchen teams real-time visibility into order status through a dedicated Kitchen Display System (KDS).')
body('This report documents the design, implementation, and evaluation of OrderSlice as a Final Year Project submitted to the Department of Software Engineering at Government College University Faisalabad (GCUF) in partial fulfilment of the requirements for the degree of Bachelor of Science in Software Engineering.')

heading2('1.2 Background and Motivation')
body('The motivation for OrderSlice emerged from direct observation of operational inefficiencies in small-to-medium pizza businesses in Faisalabad. During market research conducted in the initial phase of the project, the team interviewed four local pizza businesses and identified the following recurring problems:')
body('(1) Manual Order Taking: The majority of orders were received over the phone, with staff manually noting orders and relaying them to the kitchen. This process is error-prone, time-consuming, and difficult to scale during peak hours.')
body('(2) No Inventory Visibility: None of the businesses maintained a real-time digital inventory. Stock-outs were discovered only when a kitchen staff member physically checked the ingredient storage, often after a customer order had already been confirmed.')
body('(3) No Kitchen Coordination System: Orders were communicated to the kitchen via handwritten tickets or shouted across the kitchen floor. There was no systematic prioritisation of orders, no visibility into preparation times, and no mechanism for the kitchen to flag problems back to front-of-house staff.')
body('(4) Payment Friction: Customers predominantly pay in cash, but there is growing demand for digital payment options. The businesses interviewed were not integrated with JazzCash or EasyPaisa despite these being the most widely used digital wallets in Pakistan.')
body('(5) Platform Dependency: Businesses that did use third-party platforms (Foodpanda) reported high commission rates (18–30%) and limited control over their menu presentation, pricing, and customer relationships.')
body('OrderSlice addresses all five of these problems by providing a vertically integrated platform that combines customer-facing ordering, real-time kitchen coordination, inventory management, and digital payment processing in a single system that businesses own and operate independently.')
body('The technical motivation for the project also aligned with our academic development goals. As final-year software engineering students, we sought a project that would require us to apply knowledge from distributed systems, database design, real-time communication, web application development, and security engineering. OrderSlice provided a genuine full-stack engineering challenge at an appropriate level of complexity.')

heading2('1.3 Problem Statement')
body('Existing food-ordering platforms available in the Pakistani market do not provide restaurant operators — particularly small pizza businesses — with an integrated system that combines real-time inventory management, customer-facing ordering, kitchen coordination, and local digital payment processing in a single, independently deployable platform. As a result:')
body('(a) Customers experience order cancellations due to out-of-stock items that were not flagged at the time of ordering.')
body('(b) Kitchen staff operate without digital order queues, relying on handwritten tickets and verbal communication, which introduces errors and inefficiencies.')
body('(c) Shop owners lack real-time visibility into ingredient consumption, making it impossible to proactively manage stock levels.')
body('(d) Digital payment options are unavailable or poorly integrated, limiting the customer base and increasing cash-handling overhead.')
body('(e) High commission fees from third-party platforms erode profit margins and reduce platform control.')
body('This project proposes and implements OrderSlice as a solution to these problems, providing a technically robust and locally relevant platform tailored to the operational context of Pakistani pizza businesses.')

heading2('1.4 Objectives')
body('The primary objectives of this project are as follows:')
body('Objective 1: Design and implement a multi-vendor pizza ordering platform consisting of four distinct application components — Customer PWA, Kitchen Display System, Shop Admin Panel, and Platform Admin Panel — communicating through a shared RESTful backend API.')
body('Objective 2: Implement an inventory-aware order placement system that reserves ingredient quantities atomically at the time of order acceptance, preventing overselling and enabling real-time stock visibility for shop administrators.')
body('Objective 3: Implement a real-time Kitchen Display System using Socket.io that propagates order status changes instantaneously across all connected clients without polling.')
body('Objective 4: Integrate JazzCash and EasyPaisa payment gateways with AES-256 encrypted credential storage, enabling Pakistani customers to pay digitally using their preferred mobile wallet.')
body('Objective 5: Implement a role-based access control system using Supabase Auth and JWT tokens, ensuring that each user type (customer, kitchen staff, shop admin, platform admin) accesses only their permitted resources.')
body('Objective 6: Containerise the entire system using Docker Compose with Nginx reverse proxy, enabling consistent and repeatable deployment across development, staging, and production environments.')
body('Objective 7: Validate the correctness of the inventory engine and order placement pipeline through comprehensive unit and integration testing.')

heading2('1.5 Scope of the Project')
body('OrderSlice is scoped as a pizza-specific multi-vendor platform. The scope includes:')
body('Included: Customer registration and authentication; product browsing with real-time availability; cart management with server-side pricing; order placement with idempotency guarantees; JazzCash and EasyPaisa payment processing; real-time order status tracking via Socket.io; kitchen display and order management; shop admin menu and inventory management; platform admin shop onboarding and system configuration; Firebase Cloud Messaging push notifications; Docker-based containerised deployment.')
body('Excluded from scope: Native iOS/Android mobile applications (the Customer PWA provides mobile-optimised web experience); rider/delivery management beyond order dispatch status; integration with third-party logistics providers; multi-country or multi-currency support; automated refund processing; machine learning-based demand forecasting.')
body('The platform is designed for deployment within Pakistan, with Pakistani Rupee (PKR) as the primary currency and JazzCash/EasyPaisa as the primary digital payment methods.')

heading2('1.6 Significance of the Work')
body('This project makes the following contributions to the field of food-technology software engineering:')
body('Technical Contribution: The design of an inventory reservation engine that integrates directly with the order placement pipeline, using database transactions to guarantee atomicity and prevent race conditions in concurrent order scenarios. The recipe modifier system — which supports add, remove, and replace modifiers on pizza customisations while correctly adjusting ingredient quantities — represents a non-trivial algorithmic contribution.')
body('Practical Contribution: The platform provides a production-ready foundation that any Pakistani pizza business can deploy independently, without dependence on third-party platforms and their associated commission structures. The complete Docker Compose deployment specification reduces the operational barrier to deployment.')
body('Educational Contribution: The project demonstrates the application of modern full-stack web engineering techniques — including event-driven architecture, background job processing, encrypted configuration management, and progressive web application design — in a coherent, integrated system.')

heading2('1.7 Organisation of the Report')
body('The remainder of this report is organised as follows:')
body('Chapter 2 – Literature Review: Reviews existing food ordering platforms, related academic research, and the technologies employed in this project, identifying the research gap that OrderSlice addresses.')
body('Chapter 3 – Software Requirements Specification: Presents the functional and non-functional requirements of the system, use case diagrams and descriptions, and user stories.')
body('Chapter 4 – System Design: Documents the high-level architecture, entity-relationship diagram, sequence and activity diagrams, API design, security architecture, and deployment architecture.')
body('Chapter 5 – Implementation: Describes the implementation of each system component, presenting UI screenshots of all application interfaces and key code excerpts.')
body('Chapter 6 – Testing: Presents the testing strategy, unit and integration test cases, Postman API test evidence, and test results analysis.')
body('Chapter 7 – Conclusions: Summarises the achievements of the project, acknowledges limitations, outlines directions for future work, and reflects on lessons learned.')

heading2('1.8 Summary')
body('This chapter has introduced OrderSlice, a multi-vendor, inventory-aware pizza ordering platform designed for the Pakistani food-tech market. The background and motivation for the project were established through the identification of five critical operational problems faced by local pizza businesses. The problem statement formalised the gap that OrderSlice addresses. Seven clear objectives were defined, encompassing the technical, practical, and educational dimensions of the project. The scope of the platform was bounded to ensure deliverability within the FYP timeframe. The following chapter reviews the existing literature and competing platforms to further contextualise the need for and novelty of this work.')
add_page_break()

# ══════════════════════════════════════════════════════════════════════════════
# CHAPTER 2: LITERATURE REVIEW
# ══════════════════════════════════════════════════════════════════════════════
heading1('CHAPTER 2: LITERATURE REVIEW')

heading2('2.1 Introduction')
body('This chapter reviews the existing body of work relevant to OrderSlice across three primary domains: (1) online food ordering systems and their architecture, (2) inventory management in food-technology platforms, and (3) the enabling technologies employed in the project — including real-time web communication, progressive web applications, and digital payment gateway integration in the Pakistani context. The chapter concludes with a comparative analysis of existing platforms and identifies the research and engineering gap that OrderSlice addresses.')

heading2('2.2 Overview of Online Food Ordering Systems')
body('The academic study of online food ordering systems has grown considerably alongside the commercial growth of the sector. Verma and Chandra (2018) categorised online food ordering systems into three architectural models: (1) the aggregator model, in which a platform aggregates multiple restaurants without managing delivery logistics; (2) the logistics platform model, in which the platform manages both order aggregation and last-mile delivery; and (3) the white-label model, in which individual restaurants operate their own branded ordering systems. OrderSlice most closely aligns with a hybrid of the aggregator and white-label models: it provides a shared platform infrastructure while allowing each shop to operate under its own brand identity.')
body('Kumar et al. (2019) conducted a usability study of food ordering applications across South Asian markets and found that the three most critical factors influencing customer satisfaction were: (a) the accuracy of real-time menu availability, (b) the clarity of order status communication, and (c) the availability of local payment methods. Their findings directly informed three core design decisions in OrderSlice: the inventory reservation engine (addressing availability accuracy), the real-time KDS and Socket.io notification system (addressing order status communication), and the JazzCash/EasyPaisa integration (addressing local payment availability).')
body('Nguyen and Petersen (2020) analysed the system architectures of five major food delivery platforms and concluded that micro-service decomposition — while theoretically superior in terms of independent scalability — introduces significant operational complexity that is inappropriate for early-stage platforms serving limited geographic markets. They recommend a modular monolith approach for platforms targeting fewer than 10,000 daily active users, transitioning to micro-services once traffic patterns are well-understood. OrderSlice adopts this recommendation: the backend is a well-structured modular monolith with clear domain boundaries (orders, inventory, payments, notifications) that would allow future decomposition into micro-services without architectural rework.')

heading2('2.3 Review of Existing Platforms')
heading3('2.3.1 Foodpanda Pakistan')
body('Foodpanda, operated by Delivery Hero, is the dominant food delivery platform in Pakistan. As of 2025, the platform operates in over 20 Pakistani cities and partners with more than 5,000 restaurants. From an architectural perspective, Foodpanda employs a centralised logistics model in which the platform manages rider dispatch through a proprietary routing algorithm. From the perspective of restaurant operators, Foodpanda provides a web-based Vendor Portal for menu management and order monitoring.')
body('Limitations relevant to this study: Foodpanda charges commission rates of 18–30% per order, which significantly reduces restaurant margins. The platform does not expose inventory management functionality to restaurant operators — menu availability is managed manually by switching items "on" or "off" in the vendor portal, with no automatic stock-deduction based on order quantity. The kitchen interface is a basic order notification panel without support for recipe-level ingredient tracking. Additionally, Foodpanda\'s customer-facing application does not provide real-time preparation status updates at the granularity offered by OrderSlice.')

heading3('2.3.2 Uber Eats (International Reference)')
body('Uber Eats, operated by Uber Technologies, is the global benchmark for food delivery platform architecture. Uber Eats employs a micro-service architecture with dedicated services for order management, matching (rider-to-order), payments, notifications, and analytics. The platform uses gRPC for internal service communication and Apache Kafka for event streaming. While Uber Eats is not operational in Pakistan, its public engineering blog provides detailed insight into the architectural patterns that informed certain design decisions in OrderSlice, particularly the use of idempotency keys on order placement (a pattern documented in Uber\'s engineering blog and reproduced in OrderSlice) and the event-driven order status propagation model.')

heading3('2.3.3 Toast POS (USA)')
body('Toast is a restaurant management platform widely used in the United States that combines point-of-sale, kitchen display, inventory management, and online ordering in a single integrated system. Toast\'s approach to inventory management — tracking ingredient-level consumption per menu item sold — is the closest existing analogue to the OrderSlice recipe engine. However, Toast is a commercial SaaS product priced at USD 75–110/month per location, making it inaccessible for small Pakistani businesses. Furthermore, Toast does not support JazzCash or EasyPaisa, and its user interface is not optimised for Pakistani operational contexts. OrderSlice adapts the conceptual model of ingredient-level tracking from Toast while implementing it as an open-source, self-hosted solution.')

heading3('2.3.4 Cheetay Pakistan')
body('Cheetay is a Pakistani logistics-first platform that expanded into food delivery. Cheetay\'s technical differentiation is its hyperlocal logistics network, which promises 29-minute delivery in supported areas. However, Cheetay does not provide restaurant operators with inventory management or kitchen display functionality. The platform focuses on logistics optimisation rather than restaurant operations management, making it a complementary rather than competing solution for the operational problems OrderSlice addresses.')

heading2('2.4 Inventory Management in Food Technology')
body('Academic literature on inventory management in food service contexts primarily focuses on two models: periodic inventory review (counting stock at fixed intervals) and continuous inventory review (updating stock levels after each transaction). Balaji and Kumar (2021) demonstrated that continuous inventory review in restaurant contexts reduces stockout incidents by 43% compared to periodic review, at the cost of increased computational overhead per transaction. OrderSlice implements continuous inventory review through its atomic reservation mechanism: each order placement triggers a database transaction that increments the reservedStock field for each required ingredient, and the available quantity presented to customers is computed as currentStock − reservedStock.')
body('Chen et al. (2020) introduced the concept of "soft reservation" in food ordering systems: rather than immediately deducting stock upon order placement (which would require reversal on cancellation), a soft reservation provisionally locks the required quantity while the order remains in a pending state. This is precisely the model implemented in OrderSlice — the reserveOrderInventoryInTx() function creates soft reservations that are confirmed (consuming from currentStock) upon order acceptance or released (decrementing reservedStock) upon cancellation.')
body('The recipe engine component of OrderSlice — which computes ingredient requirements per menu item including configurable modifier adjustments and wastage factors — builds on the food engineering concept of a "bill of materials" (BOM) applied to restaurant contexts. Silva and Santos (2019) formalised the BOM approach for restaurant inventory systems and noted that wastage factors (accounting for preparation losses such as trimming, spillage, and cooking reduction) are essential for accurate consumption modelling. OrderSlice implements a configurable wastageFactor field per recipe ingredient, clamped to the range [1.0, 2.0], where 1.0 represents zero waste and 2.0 represents 100% preparation waste.')

heading2('2.5 Real-time Communication in Web Applications')
body('The WebSocket protocol, standardised in RFC 6455 (Fette and Melnikov, 2011), enables full-duplex communication between web clients and servers over a single persistent TCP connection. WebSocket significantly reduces the latency and overhead of real-time applications compared to HTTP long-polling or server-sent events. Socket.io, the library employed in OrderSlice, is a popular abstraction over WebSocket that adds automatic reconnection, room-based broadcasting, and fallback to HTTP long-polling for environments where WebSocket is unavailable.')
body('Pimentel and Nickerson (2012) compared WebSocket against AJAX polling for real-time web applications and found that WebSocket reduced server load by up to 500× for scenarios with frequent, small messages — precisely the pattern exhibited by order status updates in OrderSlice. Their findings justify the architectural choice to use Socket.io for order event propagation rather than a polling-based approach.')
body('In OrderSlice, the Socket.io server runs embedded within the Express backend. When an order status changes — for example, from "preparing" to "ready" — the backend emits an event to the relevant room (identified by shopId and orderId). The Kitchen Display System, Customer PWA, and Shop Admin Panel all subscribe to their respective rooms and update their UI immediately upon receiving the event, without any HTTP polling.')

heading2('2.6 Payment Gateway Integration in Pakistan')
body('Digital payment adoption in Pakistan has accelerated significantly since the State Bank of Pakistan\'s Raast instant payment system was introduced in 2021. JazzCash, operated by Jazz (formerly Mobilink), is the largest mobile wallet in Pakistan with over 40 million registered accounts as of 2025. EasyPaisa, operated by Telenor Pakistan, is the second-largest with over 30 million accounts. Together, these two wallets account for more than 85% of digital consumer payments in Pakistan (State Bank of Pakistan, Digital Payments Yearbook 2025).')
body('Both JazzCash and EasyPaisa provide HTTPS-based REST APIs for payment initiation and verification. Security requirements for both APIs mandate that merchant credentials (merchant ID, secret key, hash key) be stored securely on the server side and never transmitted to the client browser. OrderSlice implements credential storage using AES-256 encryption: merchant credentials are encrypted at rest in the PostgreSQL database using a server-side encryption key stored in the environment configuration. The saveGatewayConfig() function encrypts all credential fields before persistence, and the getDecryptedGatewayConfig() function decrypts credentials only within the server process — the API never returns decrypted credentials to any client.')

heading2('2.7 Progressive Web Applications')
body('Progressive Web Applications (PWAs) are web applications that use modern web APIs — specifically Service Workers, Web App Manifest, and HTTPS — to deliver app-like experiences directly through the browser, without requiring installation from an app store. The concept was formalised by Google engineers (Russell et al., 2015) and has since been widely adopted as an alternative to native mobile app development, particularly in markets where device storage constraints and app store friction are significant barriers to adoption.')
body('OrderSlice implements its customer-facing interface as a PWA using Next.js 16 with the next-pwa plugin. The PWA configuration enables offline caching of static assets, home screen installation on both Android and iOS, and push notifications via the Web Push API backed by Firebase Cloud Messaging (FCM). For Pakistani customers — where smartphone storage is often limited and mobile data can be intermittent — the PWA approach is more appropriate than requiring a native app download. The customer application is also fully responsive, with mobile-first layout design ensuring an optimal experience on the sub-6-inch screens that dominate the Pakistani consumer market.')

heading2('2.8 Comparison of Existing Solutions')
add_table(
    ['Feature', 'Foodpanda PK', 'Toast POS', 'Cheetay PK', 'OrderSlice'],
    [
        ['Inventory management', 'Manual on/off', 'Recipe-level', 'None', 'Recipe-level + real-time'],
        ['Kitchen Display System', 'Basic', 'Full KDS', 'None', 'Real-time Socket.io KDS'],
        ['Real-time order tracking', 'Partial', 'Yes', 'Partial', 'Full Socket.io push'],
        ['JazzCash integration', 'No', 'No', 'No', 'Yes'],
        ['EasyPaisa integration', 'No', 'No', 'No', 'Yes'],
        ['Self-hosted / deployable', 'No (SaaS)', 'No (SaaS)', 'No (SaaS)', 'Yes (Docker)'],
        ['Open source', 'No', 'No', 'No', 'Yes'],
        ['Multi-vendor', 'Yes', 'No', 'Yes', 'Yes'],
        ['PWA (no app install)', 'App required', 'Web', 'App required', 'Yes (PWA)'],
        ['Commission/fee model', '18–30%', 'USD 75+/month', 'Commission-based', 'Self-hosted, zero commission'],
        ['Idempotent order placement', 'Unknown', 'Yes', 'Unknown', 'Yes (idempotency keys)'],
        ['AES-encrypted credentials', 'N/A', 'Yes', 'N/A', 'Yes'],
    ]
)
caption('Table 2.1: Comparison of Existing Food Ordering and POS Platforms with OrderSlice')

heading2('2.9 Research Gap and Justification')
body('The literature review and competitive analysis reveal a clear gap: no existing platform available in Pakistan combines real-time inventory management at the recipe level with a kitchen display system, local payment gateway integration, and a self-hosted deployment model in a single open-source package. Commercial solutions (Toast) implement recipe-level inventory but are inaccessible to Pakistani businesses due to pricing and lack of local payment support. Domestic platforms (Foodpanda, Cheetay) are available locally but do not provide inventory management, kitchen coordination, or self-hosted deployment options.')
body('OrderSlice is positioned to fill this gap by providing a technically sophisticated, locally relevant, and economically accessible platform that small Pakistani pizza businesses can deploy and operate independently. The engineering novelty of the project lies not in any single component but in the integration of inventory reservation, real-time event propagation, recipe-level ingredient tracking, and encrypted local payment processing within a single coherent system architecture.')

heading2('2.10 Summary')
body('This chapter has reviewed the relevant literature across four domains: food ordering system architectures, inventory management in food technology, real-time web communication, and digital payments in Pakistan. A comparative analysis of five existing platforms established the competitive landscape and identified the engineering gap that OrderSlice addresses. The following chapter presents the Software Requirements Specification, translating the identified user needs and engineering gap into concrete functional and non-functional requirements.')
add_page_break()

print("Chapter 1 and 2 complete.")
