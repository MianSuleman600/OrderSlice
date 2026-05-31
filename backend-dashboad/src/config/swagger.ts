// src/config/swagger.ts

import swaggerJSDoc from "swagger-jsdoc";

const swaggerOptions = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "OrderSlice Backend API",
      version: "1.0.0",
      description: `
## Authentication

This API uses **httpOnly cookie-based auth**.

### How to test in Swagger UI
1. Call **POST /customer/auth/login** (or admin/owner)
2. The server sets \`access_token\` and \`refresh_token\` httpOnly cookies
3. Swagger UI automatically sends cookies on subsequent requests
4. When your access token expires, call **POST /auth/refresh**

> **Note:** Swagger UI sends cookies automatically when you use the
> "Try it out" feature on the same origin. If testing cross-origin,
> use Postman (see below).

### Postman setup
- Set \`withCredentials: true\` (Postman does this automatically for cookie jars)
- After login, the cookie jar stores \`access_token\` — all subsequent calls use it automatically

---

### Customer registration flow
1. **POST** \`/customer/auth/register\` → account created, 6-digit OTP sent to email
2. **POST** \`/customer/auth/verify-otp\` → verify code, receive session cookies (auto login)
3. If the code expired: **POST** \`/customer/auth/resend-otp\` → fresh code sent, repeat step 2

### Password reset flow
1. **POST** \`/auth/forgot-password\` → reset link sent to email
2. Click link → extract \`access_token\` from URL query param
3. **POST** \`/auth/reset-password\` → provide token + new password

### Logout options
- \`POST /auth/logout\` — clears current device session (default)
- \`POST /auth/logout?scope=global\` — revokes ALL sessions across all devices
      `,
    },
    servers: [
      {
        url: "http://localhost:4000/api/v1",
        description: "Development server",
      },
    ],
    tags: [
      { name: "Auth – Admin",    description: "Admin portal authentication" },
      { name: "Auth – Owner",    description: "Owner portal authentication (invite-only register)" },
      { name: "Auth – Customer", description: "Customer portal authentication + OTP email verification" },
      { name: "Categories",      description: "Menu category management" },
      { name: "Menu Items",      description: "Menu item and variant management" },
      { name: "Inventory",       description: "Inventory item management" },
      { name: "Recipes",         description: "Recipe builder and management" },
      { name: "Orders",          description: "Order management and processing" },
    ],

    // ── Security — applied globally to all protected routes ───────────────
    security: [{ cookieAuth: [] }],

    paths: {

      // ═══════════════════════════════════════════════════════════════════════
      // AUTH — ADMIN
      // ═══════════════════════════════════════════════════════════════════════

      "/admin/auth/login": {
        post: {
          tags: ["Auth – Admin"],
          summary: "Admin login",
          security: [],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema:  { $ref: "#/components/schemas/LoginRequest" },
                example: { email: "admin@orderslice.com", password: "Admin@123" },
              },
            },
          },
          responses: {
            "200": { $ref: "#/components/responses/LoginSuccess" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "429": { $ref: "#/components/responses/TooManyRequests" },
          },
        },
      },

      "/admin/auth/logout": {
        post: {
          tags: ["Auth – Admin"],
          summary: "Admin logout — clears session cookies",
          description: "Add `?scope=global` to revoke all sessions across all devices.",
          parameters: [{ $ref: "#/components/parameters/LogoutScope" }],
          responses: {
            "200": { $ref: "#/components/responses/LogoutSuccess" },
          },
        },
      },

      "/admin/auth/refresh": {
        post: {
          tags: ["Auth – Admin"],
          summary: "Silently rotate access + refresh tokens",
          description: "Uses the `refresh_token` httpOnly cookie. Call this when you receive a 401 on any protected endpoint.",
          security: [],
          responses: {
            "200": { $ref: "#/components/responses/RefreshSuccess" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "429": { $ref: "#/components/responses/TooManyRequests" },
          },
        },
      },

      "/admin/auth/me": {
        get: {
          tags: ["Auth – Admin"],
          summary: "Get current admin user",
          responses: {
            "200": { $ref: "#/components/responses/MeSuccess" },
            "401": { $ref: "#/components/responses/Unauthorized" },
          },
        },
      },

      "/admin/auth/forgot-password": {
        post: {
          tags: ["Auth – Admin"],
          summary: "Send password reset email",
          description: "Always returns 200 — never reveals whether the email exists (enumeration prevention).",
          security: [],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForgotPasswordRequest" },
              },
            },
          },
          responses: {
            "200": { $ref: "#/components/responses/AlwaysOk" },
            "429": { $ref: "#/components/responses/TooManyRequests" },
          },
        },
      },

      "/admin/auth/reset-password": {
        post: {
          tags: ["Auth – Admin"],
          summary: "Reset password using token from email link",
          security: [],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ResetPasswordRequest" },
              },
            },
          },
          responses: {
            "200": { description: "Password reset successfully. Sign in with your new password." },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
          },
        },
      },

      "/admin/auth/change-password": {
        post: {
          tags: ["Auth – Admin"],
          summary: "Change password (requires current password)",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ChangePasswordRequest" },
              },
            },
          },
          responses: {
            "200": { description: "Password changed successfully." },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
          },
        },
      },

      // ═══════════════════════════════════════════════════════════════════════
      // AUTH — OWNER
      // ═══════════════════════════════════════════════════════════════════════

      "/owner/auth/register": {
        post: {
          tags: ["Auth – Owner"],
          summary: "Register as owner (requires invite token)",
          description: "Invite-only. The email must exactly match the address the invite was sent to. Account is immediately active — no OTP step.",
          security: [],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema:  { $ref: "#/components/schemas/RegisterOwnerRequest" },
                example: {
                  email:       "owner@myshop.com",
                  password:    "Owner@123!",
                  inviteToken: "tok_xxxxxxxxxxxxxxxx",
                },
              },
            },
          },
          responses: {
            "201": { description: "Account created. You may now sign in." },
            "400": { $ref: "#/components/responses/BadRequest" },
            "409": { $ref: "#/components/responses/Conflict" },
            "429": { $ref: "#/components/responses/TooManyRequests" },
          },
        },
      },

      "/owner/auth/login": {
        post: {
          tags: ["Auth – Owner"],
          summary: "Owner login",
          security: [],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema:  { $ref: "#/components/schemas/LoginRequest" },
                example: { email: "owner@myshop.com", password: "Owner@123!" },
              },
            },
          },
          responses: {
            "200": { $ref: "#/components/responses/LoginSuccess" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "429": { $ref: "#/components/responses/TooManyRequests" },
          },
        },
      },

      "/owner/auth/logout": {
        post: {
          tags: ["Auth – Owner"],
          summary: "Owner logout",
          parameters: [{ $ref: "#/components/parameters/LogoutScope" }],
          responses: {
            "200": { $ref: "#/components/responses/LogoutSuccess" },
          },
        },
      },

      "/owner/auth/refresh": {
        post: {
          tags: ["Auth – Owner"],
          summary: "Silently rotate owner tokens",
          security: [],
          responses: {
            "200": { $ref: "#/components/responses/RefreshSuccess" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "429": { $ref: "#/components/responses/TooManyRequests" },
          },
        },
      },

      "/owner/auth/me": {
        get: {
          tags: ["Auth – Owner"],
          summary: "Get current owner (includes shopId + shopName)",
          responses: {
            "200": { $ref: "#/components/responses/MeSuccess" },
            "401": { $ref: "#/components/responses/Unauthorized" },
          },
        },
      },

      "/owner/auth/forgot-password": {
        post: {
          tags: ["Auth – Owner"],
          summary: "Send password reset email",
          description: "Always returns 200 — never reveals whether the email exists.",
          security: [],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForgotPasswordRequest" },
              },
            },
          },
          responses: {
            "200": { $ref: "#/components/responses/AlwaysOk" },
            "429": { $ref: "#/components/responses/TooManyRequests" },
          },
        },
      },

      "/owner/auth/reset-password": {
        post: {
          tags: ["Auth – Owner"],
          summary: "Reset owner password using token from email link",
          security: [],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ResetPasswordRequest" },
              },
            },
          },
          responses: {
            "200": { description: "Password reset successfully." },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
          },
        },
      },

      "/owner/auth/change-password": {
        post: {
          tags: ["Auth – Owner"],
          summary: "Change owner password",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ChangePasswordRequest" },
              },
            },
          },
          responses: {
            "200": { description: "Password changed successfully." },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
          },
        },
      },

      // ═══════════════════════════════════════════════════════════════════════
      // AUTH — CUSTOMER
      //
      // Registration flow:
      //   1. POST /register        → account created, OTP emailed
      //   2. POST /verify-otp      → verify 6-digit code → auto login
      //   3. POST /resend-otp      → (if code expired) send fresh code
      // ═══════════════════════════════════════════════════════════════════════

      "/customer/auth/register": {
        post: {
          tags: ["Auth – Customer"],
          summary: "Self-service customer registration",
          description: `Creates the account and immediately sends a **6-digit verification code** to the provided email address.

**Next step:** POST \`/customer/auth/verify-otp\` with the code.

If the code expires (1 hour), call \`/customer/auth/resend-otp\` to get a fresh one.`,
          security: [],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema:  { $ref: "#/components/schemas/RegisterCustomerRequest" },
                example: {
                  email:    "customer@email.com",
                  password: "Customer@123!",
                  fullName: "Ali Hassan",
                  phone:    "+923001234567",
                },
              },
            },
          },
          responses: {
            "201": {
              description: "Account created. Check email for your 6-digit verification code.",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      message: { type: "string",  example: "Account created successfully. A 6-digit verification code has been sent to your email." },
                      data: {
                        type: "object",
                        properties: {
                          id:    { type: "string", format: "uuid" },
                          email: { type: "string", format: "email" },
                        },
                      },
                    },
                  },
                },
              },
            },
            "409": { $ref: "#/components/responses/Conflict" },
            "422": { $ref: "#/components/responses/UnprocessableEntity" },
            "429": { $ref: "#/components/responses/TooManyRequests" },
          },
        },
      },

      "/customer/auth/verify-otp": {
        post: {
          tags: ["Auth – Customer"],
          summary: "Verify email with 6-digit OTP code",
          description: `Accepts the 6-digit code delivered to the customer's inbox.

**On success:**
- Email is marked as verified
- Customer status is promoted from \`unverified\` → \`active\`
- \`access_token\` + \`refresh_token\` cookies are set — **user is immediately logged in**

**Error 400 — code expired:** Call \`POST /customer/auth/resend-otp\` to get a fresh code.

**Error 400 — wrong code:** Check the most recent email and try again (10 attempts allowed per 15 min window).`,
          security: [],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema:  { $ref: "#/components/schemas/VerifyOtpRequest" },
                example: { email: "customer@email.com", otp: "483921" },
              },
            },
          },
          responses: {
            "200": {
              description: "Email verified. Session cookies set — user is now signed in.",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      message: { type: "string",  example: "Email verified successfully. You are now signed in." },
                      data: {
                        type: "object",
                        properties: {
                          user: { $ref: "#/components/schemas/AuthUserResponse" },
                        },
                      },
                    },
                  },
                },
              },
            },
            "400": {
              description: "Invalid or expired OTP. See `message` for details.",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/ErrorResponse" },
                  examples: {
                    expired: {
                      summary: "Code expired",
                      value: { success: false, error: "Your verification code has expired. Please request a new one.", code: 400 },
                    },
                    invalid: {
                      summary: "Wrong code",
                      value: { success: false, error: "Invalid verification code. Please check and try again.", code: 400 },
                    },
                  },
                },
              },
            },
            "429": { $ref: "#/components/responses/TooManyRequests" },
          },
        },
      },

      "/customer/auth/resend-otp": {
        post: {
          tags: ["Auth – Customer"],
          summary: "Resend a fresh 6-digit OTP",
          description: `Issues a **new** 6-digit verification code to the given email address.

**When to call:**
- The previous code expired (codes are valid for 1 hour)
- The user never received the original email
- The user accidentally deleted the email

**Security:**
- Always returns 200 — never reveals whether the email exists or the account's current status
- Rate limited to **5 resends per hour** per IP + email combination
- Silently skips accounts that don't exist or are already verified`,
          security: [],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema:  { $ref: "#/components/schemas/ResendOtpRequest" },
                example: { email: "customer@email.com" },
              },
            },
          },
          responses: {
            "200": { $ref: "#/components/responses/AlwaysOk" },
            "429": { $ref: "#/components/responses/TooManyRequests" },
          },
        },
      },

      "/customer/auth/resend-verification": {
        post: {
          tags: ["Auth – Customer"],
          summary: "Resend verification email (legacy alias for /resend-otp)",
          description: "Deprecated. Use `POST /customer/auth/resend-otp` instead. Behaviour is identical.",
          deprecated: true,
          security: [],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema:  { $ref: "#/components/schemas/ResendOtpRequest" },
                example: { email: "customer@email.com" },
              },
            },
          },
          responses: {
            "200": { $ref: "#/components/responses/AlwaysOk" },
            "429": { $ref: "#/components/responses/TooManyRequests" },
          },
        },
      },

      "/customer/auth/login": {
        post: {
          tags: ["Auth – Customer"],
          summary: "Customer login",
          description: "Email must be verified before login is allowed. If you receive a 403 with `email not verified`, call `/resend-otp` first.",
          security: [],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/LoginRequest" },
                example: { email: "customer@email.com", password: "Customer@123!" },
              },
            },
          },
          responses: {
            "200": { $ref: "#/components/responses/LoginSuccess" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "429": { $ref: "#/components/responses/TooManyRequests" },
          },
        },
      },

      "/customer/auth/logout": {
        post: {
          tags: ["Auth – Customer"],
          summary: "Customer logout",
          parameters: [{ $ref: "#/components/parameters/LogoutScope" }],
          responses: {
            "200": { $ref: "#/components/responses/LogoutSuccess" },
          },
        },
      },

      "/customer/auth/refresh": {
        post: {
          tags: ["Auth – Customer"],
          summary: "Silently rotate customer tokens",
          security: [],
          responses: {
            "200": { $ref: "#/components/responses/RefreshSuccess" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "429": { $ref: "#/components/responses/TooManyRequests" },
          },
        },
      },

      "/customer/auth/me": {
        get: {
          tags: ["Auth – Customer"],
          summary: "Get current customer (includes customerId)",
          responses: {
            "200": { $ref: "#/components/responses/MeSuccess" },
            "401": { $ref: "#/components/responses/Unauthorized" },
          },
        },
      },

      "/customer/auth/forgot-password": {
        post: {
          tags: ["Auth – Customer"],
          summary: "Send customer password reset email",
          description: "Always returns 200 — never reveals whether the email exists.",
          security: [],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForgotPasswordRequest" },
              },
            },
          },
          responses: {
            "200": { $ref: "#/components/responses/AlwaysOk" },
            "429": { $ref: "#/components/responses/TooManyRequests" },
          },
        },
      },

      "/customer/auth/reset-password": {
        post: {
          tags: ["Auth – Customer"],
          summary: "Reset customer password",
          security: [],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ResetPasswordRequest" },
              },
            },
          },
          responses: {
            "200": { description: "Password reset successfully." },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
          },
        },
      },

      "/customer/auth/change-password": {
        post: {
          tags: ["Auth – Customer"],
          summary: "Change customer password",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ChangePasswordRequest" },
              },
            },
          },
          responses: {
            "200": { description: "Password changed successfully." },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
          },
        },
      },

      // ═══════════════════════════════════════════════════════════════════════
      // CATEGORIES
      // ═══════════════════════════════════════════════════════════════════════

      "/categories": {
        post: {
          tags: ["Categories"],
          summary: "Create a category",
          parameters: [{ $ref: "#/components/parameters/ShopId" }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CreateCategoryRequest" },
              },
            },
          },
          responses: {
            "201": { description: "Category created",      content: { "application/json": { schema: { $ref: "#/components/schemas/CategoryResponse" } } } },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
          },
        },
        get: {
          tags: ["Categories"],
          summary: "List categories (cursor pagination)",
          parameters: [
            { $ref: "#/components/parameters/ShopId" },
            { in: "query", name: "cursor", schema: { type: "string" } },
            { in: "query", name: "limit",  schema: { type: "integer", default: 10 } },
          ],
          responses: {
            "200": { description: "Paginated category list", content: { "application/json": { schema: { $ref: "#/components/schemas/CategoryListResponse" } } } },
            "401": { $ref: "#/components/responses/Unauthorized" },
          },
        },
      },

      "/categories/{categoryId}": {
        get: {
          tags: ["Categories"],
          summary: "Get category by ID",
          parameters: [
            { $ref: "#/components/parameters/ShopId" },
            { $ref: "#/components/parameters/CategoryId" },
          ],
          responses: {
            "200": { description: "Category details", content: { "application/json": { schema: { $ref: "#/components/schemas/CategoryResponse" } } } },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        patch: {
          tags: ["Categories"],
          summary: "Update category",
          parameters: [
            { $ref: "#/components/parameters/ShopId" },
            { $ref: "#/components/parameters/CategoryId" },
          ],
          requestBody: {
            required: true,
            content: { "application/json": { schema: { $ref: "#/components/schemas/CreateCategoryRequest" } } },
          },
          responses: {
            "200": { description: "Category updated", content: { "application/json": { schema: { $ref: "#/components/schemas/CategoryResponse" } } } },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        delete: {
          tags: ["Categories"],
          summary: "Delete category",
          parameters: [
            { $ref: "#/components/parameters/ShopId" },
            { $ref: "#/components/parameters/CategoryId" },
          ],
          responses: {
            "200": { description: "Category deleted" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },

      // ═══════════════════════════════════════════════════════════════════════
      // MENU ITEMS
      // ═══════════════════════════════════════════════════════════════════════

      "/menu-items": {
        post: {
          tags: ["Menu Items"],
          summary: "Create a menu item",
          description: "If `hasVariants` is `true`, provide a `variants` array (min 1). If `false`, `sellingPrice` is required.",
          parameters: [{ $ref: "#/components/parameters/ShopId" }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CreateMenuItemRequest" },
                examples: {
                  simpleItem: {
                    summary: "Simple item (no variants)",
                    value: { categoryId: "3fa85f64-5717-4562-b3fc-2c963f66afa6", name: "Classic Burger", sellingPrice: 12.99, hasVariants: false, isActive: true },
                  },
                  variantItem: {
                    summary: "Item with size variants",
                    value: {
                      categoryId: "3fa85f64-5717-4562-b3fc-2c963f66afa6",
                      name: "Pepperoni Pizza",
                      hasVariants: true,
                      isActive: true,
                      variants: [
                        { sizeName: "Small",  sellingPrice: 9.99  },
                        { sizeName: "Medium", sellingPrice: 13.99 },
                        { sizeName: "Large",  sellingPrice: 17.99 },
                      ],
                    },
                  },
                },
              },
            },
          },
          responses: {
            "201": { description: "Menu item created", content: { "application/json": { schema: { $ref: "#/components/schemas/MenuItemResponse" } } } },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "409": { $ref: "#/components/responses/Conflict" },
          },
        },
        get: {
          tags: ["Menu Items"],
          summary: "List menu items (cursor pagination)",
          parameters: [
            { $ref: "#/components/parameters/ShopId" },
            { in: "query", name: "cursor",     schema: { type: "string" } },
            { in: "query", name: "limit",      schema: { type: "integer", default: 20 } },
            { in: "query", name: "categoryId", schema: { type: "string", format: "uuid" } },
            { in: "query", name: "isActive",   schema: { type: "boolean" } },
            { in: "query", name: "search",     schema: { type: "string" } },
          ],
          responses: {
            "200": { description: "Paginated menu item list", content: { "application/json": { schema: { $ref: "#/components/schemas/MenuItemListResponse" } } } },
            "401": { $ref: "#/components/responses/Unauthorized" },
          },
        },
      },

      "/menu-items/{menuItemId}": {
        get: {
          tags: ["Menu Items"],
          summary: "Get menu item by ID",
          parameters: [{ $ref: "#/components/parameters/ShopId" }, { $ref: "#/components/parameters/MenuItemId" }],
          responses: {
            "200": { description: "Menu item detail", content: { "application/json": { schema: { $ref: "#/components/schemas/MenuItemDetailResponse" } } } },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        patch: {
          tags: ["Menu Items"],
          summary: "Update menu item header fields",
          parameters: [{ $ref: "#/components/parameters/ShopId" }, { $ref: "#/components/parameters/MenuItemId" }],
          requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/UpdateMenuItemRequest" } } } },
          responses: {
            "200": { description: "Menu item updated", content: { "application/json": { schema: { $ref: "#/components/schemas/MenuItemResponse" } } } },
            "404": { $ref: "#/components/responses/NotFound" },
            "409": { $ref: "#/components/responses/Conflict" },
          },
        },
        delete: {
          tags: ["Menu Items"],
          summary: "Delete menu item",
          parameters: [{ $ref: "#/components/parameters/ShopId" }, { $ref: "#/components/parameters/MenuItemId" }],
          responses: {
            "204": { description: "Menu item deleted" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },

      "/menu-items/{menuItemId}/variants": {
        post: {
          tags: ["Menu Items"],
          summary: "Add a variant to a menu item",
          parameters: [{ $ref: "#/components/parameters/ShopId" }, { $ref: "#/components/parameters/MenuItemId" }],
          requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/VariantRequest" } } } },
          responses: {
            "201": { description: "Variant added", content: { "application/json": { schema: { $ref: "#/components/schemas/VariantResponse" } } } },
            "400": { $ref: "#/components/responses/BadRequest" },
            "409": { $ref: "#/components/responses/Conflict" },
          },
        },
      },

      "/menu-items/{menuItemId}/variants/{variantId}": {
        patch: {
          tags: ["Menu Items"],
          summary: "Update a variant",
          parameters: [{ $ref: "#/components/parameters/ShopId" }, { $ref: "#/components/parameters/MenuItemId" }, { $ref: "#/components/parameters/VariantId" }],
          requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/UpdateVariantRequest" } } } },
          responses: {
            "200": { description: "Variant updated", content: { "application/json": { schema: { $ref: "#/components/schemas/VariantResponse" } } } },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        delete: {
          tags: ["Menu Items"],
          summary: "Delete a variant",
          parameters: [{ $ref: "#/components/parameters/ShopId" }, { $ref: "#/components/parameters/MenuItemId" }, { $ref: "#/components/parameters/VariantId" }],
          responses: {
            "204": { description: "Variant deleted" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },

      // ═══════════════════════════════════════════════════════════════════════
      // INVENTORY
      // ═══════════════════════════════════════════════════════════════════════

      "/inventory": {
        post: {
          tags: ["Inventory"],
          summary: "Create an inventory item",
          parameters: [{ $ref: "#/components/parameters/ShopId" }],
          requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CreateInventoryItemRequest" } } } },
          responses: {
            "201": { description: "Inventory item created", content: { "application/json": { schema: { $ref: "#/components/schemas/InventoryItemResponse" } } } },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
          },
        },
        get: {
          tags: ["Inventory"],
          summary: "List inventory items",
          parameters: [
            { $ref: "#/components/parameters/ShopId" },
            { in: "query", name: "cursor",   schema: { type: "string" } },
            { in: "query", name: "limit",    schema: { type: "integer", default: 20 } },
            { in: "query", name: "category", schema: { type: "string" } },
            { in: "query", name: "isActive", schema: { type: "boolean" } },
          ],
          responses: {
            "200": { description: "Inventory item list", content: { "application/json": { schema: { $ref: "#/components/schemas/InventoryListResponse" } } } },
            "401": { $ref: "#/components/responses/Unauthorized" },
          },
        },
      },

      "/inventory/stats": {
        get: {
          tags: ["Inventory"],
          summary: "Get inventory statistics",
          parameters: [{ $ref: "#/components/parameters/ShopId" }],
          responses: {
            "200": { description: "Inventory stats", content: { "application/json": { schema: { $ref: "#/components/schemas/InventoryStatsResponse" } } } },
          },
        },
      },

      "/inventory/{itemId}": {
        get: {
          tags: ["Inventory"],
          summary: "Get inventory item by ID",
          parameters: [{ $ref: "#/components/parameters/ShopId" }, { $ref: "#/components/parameters/ItemId" }],
          responses: {
            "200": { description: "Inventory item detail", content: { "application/json": { schema: { $ref: "#/components/schemas/InventoryItemResponse" } } } },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        patch: {
          tags: ["Inventory"],
          summary: "Update inventory item",
          parameters: [{ $ref: "#/components/parameters/ShopId" }, { $ref: "#/components/parameters/ItemId" }],
          requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CreateInventoryItemRequest" } } } },
          responses: {
            "200": { description: "Updated", content: { "application/json": { schema: { $ref: "#/components/schemas/InventoryItemResponse" } } } },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },

      // ═══════════════════════════════════════════════════════════════════════
      // RECIPES
      // ═══════════════════════════════════════════════════════════════════════

      "/recipes": {
        post: {
          tags: ["Recipes"],
          summary: "Upsert recipe (create or update)",
          parameters: [{ $ref: "#/components/parameters/ShopId" }],
          requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/UpsertRecipeRequest" } } } },
          responses: {
            "201": { description: "Recipe created", content: { "application/json": { schema: { $ref: "#/components/schemas/RecipeResponse" } } } },
            "200": { description: "Recipe updated", content: { "application/json": { schema: { $ref: "#/components/schemas/RecipeResponse" } } } },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
          },
        },
        get: {
          tags: ["Recipes"],
          summary: "List all recipes",
          parameters: [{ $ref: "#/components/parameters/ShopId" }],
          responses: {
            "200": { description: "Recipe list", content: { "application/json": { schema: { $ref: "#/components/schemas/RecipeListResponse" } } } },
          },
        },
      },

      "/recipes/{recipeId}": {
        get: {
          tags: ["Recipes"],
          summary: "Get full recipe detail",
          parameters: [{ $ref: "#/components/parameters/ShopId" }, { $ref: "#/components/parameters/RecipeId" }],
          responses: {
            "200": { description: "Recipe detail", content: { "application/json": { schema: { $ref: "#/components/schemas/RecipeDetailResponse" } } } },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        patch: {
          tags: ["Recipes"],
          summary: "Partial update (settings only)",
          parameters: [{ $ref: "#/components/parameters/ShopId" }, { $ref: "#/components/parameters/RecipeId" }],
          requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/UpdateRecipeRequest" } } } },
          responses: {
            "200": { description: "Recipe updated" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        delete: {
          tags: ["Recipes"],
          summary: "Delete recipe",
          parameters: [{ $ref: "#/components/parameters/ShopId" }, { $ref: "#/components/parameters/RecipeId" }],
          responses: {
            "204": { description: "Recipe deleted" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },

      // ═══════════════════════════════════════════════════════════════════════
      // ORDERS
      // ═══════════════════════════════════════════════════════════════════════

      "/orders": {
        post: {
          tags: ["Orders"],
          summary: "Create a new order",
          parameters: [{ $ref: "#/components/parameters/ShopId" }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CreateOrderRequest" },
                examples: {
                  dineIn: {
                    summary: "Dine-in cash order",
                    value: {
                      tableNumber: "12",
                      orderType:   "dine_in",
                      paymentType: "cash",
                      items: [
                        { menuItemId: "3fa85f64-5717-4562-b3fc-2c963f66afa6", quantity: 2, price: 12.99 },
                      ],
                    },
                  },
                },
              },
            },
          },
          responses: {
            "201": { description: "Order created", content: { "application/json": { schema: { $ref: "#/components/schemas/OrderResponse" } } } },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
          },
        },
        get: {
          tags: ["Orders"],
          summary: "List orders",
          parameters: [
            { $ref: "#/components/parameters/ShopId" },
            { in: "query", name: "cursor",    schema: { type: "string" } },
            { in: "query", name: "limit",     schema: { type: "integer", default: 20 } },
            { in: "query", name: "status",    schema: { type: "string", enum: ["new","accepted","preparing","ready","dispatched","delivered","cancelled"] } },
            { in: "query", name: "orderType", schema: { type: "string", enum: ["delivery","takeaway","dine_in","online"] } },
            { in: "query", name: "sortBy",    schema: { type: "string", enum: ["createdAt","updatedAt","totalAmount"], default: "createdAt" } },
            { in: "query", name: "sortOrder", schema: { type: "string", enum: ["asc","desc"], default: "desc" } },
            { in: "query", name: "fromDate",  schema: { type: "string", format: "date-time" } },
            { in: "query", name: "toDate",    schema: { type: "string", format: "date-time" } },
          ],
          responses: {
            "200": { description: "Paginated order list", content: { "application/json": { schema: { $ref: "#/components/schemas/OrderListResponse" } } } },
            "401": { $ref: "#/components/responses/Unauthorized" },
          },
        },
      },

      "/orders/{orderId}": {
        get: {
          tags: ["Orders"],
          summary: "Get order by ID",
          parameters: [{ $ref: "#/components/parameters/ShopId" }, { $ref: "#/components/parameters/OrderId" }],
          responses: {
            "200": { description: "Order details", content: { "application/json": { schema: { $ref: "#/components/schemas/OrderResponse" } } } },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        patch: {
          tags: ["Orders"],
          summary: "Update order status",
          parameters: [{ $ref: "#/components/parameters/ShopId" }, { $ref: "#/components/parameters/OrderId" }],
          requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/UpdateOrderStatusRequest" } } } },
          responses: {
            "200": { description: "Status updated", content: { "application/json": { schema: { $ref: "#/components/schemas/OrderResponse" } } } },
            "422": { $ref: "#/components/responses/UnprocessableEntity" },
          },
        },
        delete: {
          tags: ["Orders"],
          summary: "Cancel or delete an order",
          parameters: [{ $ref: "#/components/parameters/ShopId" }, { $ref: "#/components/parameters/OrderId" }],
          responses: {
            "204": { description: "Order deleted" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },
    },

    // ─────────────────────────────────────────────────────────────────────────
    // COMPONENTS
    // ─────────────────────────────────────────────────────────────────────────
    components: {

      // ── Security schemes ──────────────────────────────────────────────────
      securitySchemes: {
        cookieAuth: {
          type: "apiKey",
          in:   "cookie",
          name: "access_token",
          description: "httpOnly cookie set automatically after a successful login or OTP verification. Call any `/auth/login` or `/customer/auth/verify-otp` endpoint first.",
        },
      },

      // ── Shared parameters ──────────────────────────────────────────────────
      parameters: {
        ShopId: {
          in: "header",
          name: "x-shop-id",
          required: true,
          schema: { type: "string", format: "uuid" },
          description: "Tenant Shop UUID — injected automatically by the shop context middleware for owner routes.",
        },
        LogoutScope: {
          in:       "query",
          name:     "scope",
          required: false,
          schema:   { type: "string", enum: ["local", "global"], default: "local" },
          description: "`local` (default) revokes only the current device session. `global` revokes ALL sessions for this user across all devices.",
        },
        CategoryId: { in: "path", name: "categoryId", required: true, schema: { type: "string", format: "uuid" } },
        MenuItemId:  { in: "path", name: "menuItemId", required: true, schema: { type: "string", format: "uuid" } },
        VariantId:   { in: "path", name: "variantId",  required: true, schema: { type: "string", format: "uuid" } },
        ItemId:      { in: "path", name: "itemId",     required: true, schema: { type: "string", format: "uuid" } },
        RecipeId:    { in: "path", name: "recipeId",   required: true, schema: { type: "string", format: "uuid" } },
        OrderId:     { in: "path", name: "orderId",    required: true, schema: { type: "string", format: "uuid" } },
      },

      // ── Shared responses ──────────────────────────────────────────────────
      responses: {
        LoginSuccess: {
          description: "Login successful. `access_token` + `refresh_token` httpOnly cookies are set.",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  message: { type: "string",  example: "Logged in successfully" },
                  data: {
                    type: "object",
                    properties: {
                      user: { $ref: "#/components/schemas/AuthUserResponse" },
                    },
                  },
                },
              },
            },
          },
        },
        RefreshSuccess: {
          description: "Tokens rotated. New `access_token` + `refresh_token` cookies set silently.",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  message: { type: "string",  example: "Session refreshed successfully" },
                },
              },
            },
          },
        },
        LogoutSuccess: {
          description: "Logged out. Session cookies cleared.",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  message: { type: "string",  example: "Logged out successfully" },
                },
              },
            },
          },
        },
        MeSuccess: {
          description: "Current authenticated user.",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean" },
                  data:    { type: "object", properties: { user: { $ref: "#/components/schemas/AuthUserResponse" } } },
                },
              },
            },
          },
        },
        AlwaysOk: {
          description: "Request accepted. Always returns 200 — no account state is revealed.",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  message: { type: "string",  example: "If an unverified account with that email exists, a new verification code has been sent." },
                },
              },
            },
          },
        },
        Unauthorized: {
          description: "Unauthorized — missing, expired, or invalid `access_token` cookie.",
          content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } },
        },
        Forbidden: {
          description: "Forbidden — wrong role, unverified email, or suspended account.",
          content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } },
        },
        BadRequest: {
          description: "Validation error — check the `error` field for details.",
          content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } },
        },
        NotFound: {
          description: "Resource not found.",
          content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } },
        },
        Conflict: {
          description: "Conflict — duplicate resource or unique constraint violation.",
          content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } },
        },
        UnprocessableEntity: {
          description: "Unprocessable — invalid state transition or business rule violation.",
          content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } },
        },
        TooManyRequests: {
          description: "Rate limit exceeded. Check `Retry-After` header for when to retry.",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: false },
                  message: { type: "string",  example: "Too many failed login attempts — please try again in 15 minutes" },
                },
              },
            },
          },
        },
      },

      // ── Schemas ───────────────────────────────────────────────────────────
      schemas: {

        ErrorResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: false },
            error:   { type: "string",  example: "Something went wrong" },
            code:    { type: "integer", example: 400 },
          },
        },

        // ── Auth request schemas ─────────────────────────────────────────────

        LoginRequest: {
          type: "object",
          required: ["email", "password"],
          properties: {
            email:    { type: "string", format: "email", example: "owner@myshop.com" },
            password: { type: "string", minLength: 1,   example: "Owner@123!" },
          },
        },

        RegisterOwnerRequest: {
          type: "object",
          required: ["email", "password", "inviteToken"],
          properties: {
            email:       { type: "string", format: "email" },
            password:    { type: "string", description: "Min 8 chars · 1 uppercase · 1 lowercase · 1 number · 1 special character" },
            inviteToken: { type: "string", description: "Token received in the invite email" },
          },
        },

        RegisterCustomerRequest: {
          type: "object",
          required: ["email", "password", "fullName"],
          properties: {
            email:    { type: "string", format: "email" },
            password: { type: "string", description: "Min 8 chars · 1 uppercase · 1 lowercase · 1 number · 1 special character" },
            fullName: { type: "string", example: "Ali Hassan", minLength: 2, maxLength: 100 },
            phone:    { type: "string", example: "+923001234567", description: "International format (E.164)" },
          },
        },

        VerifyOtpRequest: {
          type: "object",
          required: ["email", "otp"],
          properties: {
            email: { type: "string", format: "email",  example: "customer@email.com" },
            otp:   { type: "string", pattern: "^\\d{6}$", minLength: 6, maxLength: 6, example: "483921", description: "6-digit code from verification email" },
          },
        },

        ResendOtpRequest: {
          type: "object",
          required: ["email"],
          properties: {
            email: { type: "string", format: "email", example: "customer@email.com" },
          },
        },

        ForgotPasswordRequest: {
          type: "object",
          required: ["email"],
          properties: {
            email: { type: "string", format: "email" },
          },
        },

        ResetPasswordRequest: {
          type: "object",
          required: ["accessToken", "newPassword"],
          properties: {
            accessToken: { type: "string", description: "Token extracted from the `access_token` query param in the reset-password redirect URL" },
            newPassword: { type: "string", description: "Min 8 chars · 1 uppercase · 1 lowercase · 1 number · 1 special character" },
          },
        },

        ChangePasswordRequest: {
          type: "object",
          required: ["oldPassword", "newPassword"],
          properties: {
            oldPassword: { type: "string", description: "Current password — used to re-authenticate before the change is applied" },
            newPassword: { type: "string", description: "Must differ from current password. Min 8 chars · 1 uppercase · 1 lowercase · 1 number · 1 special character" },
          },
        },

        // ── Auth response schemas ────────────────────────────────────────────

        AuthUserResponse: {
          type: "object",
          properties: {
            id:            { type: "string", format: "uuid" },
            email:         { type: "string", format: "email" },
            role:          { type: "string", enum: ["admin", "owner", "customer"] },
            fullName:      { type: "string", nullable: true },
            emailVerified: { type: "boolean" },
            shopId:        { type: "string", format: "uuid", description: "Owner only — tenant shop identifier" },
            shopName:      { type: "string",                 description: "Owner only" },
            customerId:    { type: "string", format: "uuid", description: "Customer only" },
          },
        },

        // ── Shared enums ─────────────────────────────────────────────────────

        OrderStatusEnum: {
          type: "string",
          enum: ["new","accepted","preparing","ready","dispatched","delivered","cancelled"],
        },
        OrderTypeEnum: {
          type: "string",
          enum: ["delivery","takeaway","dine_in","online"],
        },
        PaymentTypeEnum: {
          type: "string",
          enum: ["cash","card","online"],
          nullable: true,
        },

        // ── Categories ───────────────────────────────────────────────────────

        CreateCategoryRequest: {
          type: "object",
          required: ["name"],
          properties: {
            name:        { type: "string", example: "Burgers" },
            description: { type: "string", nullable: true },
            imageUrl:    { type: "string", nullable: true },
            isActive:    { type: "boolean", default: true },
          },
        },
        CategoryResponse: {
          type: "object",
          properties: {
            id:          { type: "string", format: "uuid" },
            shopId:      { type: "string", format: "uuid" },
            name:        { type: "string" },
            description: { type: "string", nullable: true },
            imageUrl:    { type: "string", nullable: true },
            isActive:    { type: "boolean" },
            createdAt:   { type: "string", format: "date-time" },
            updatedAt:   { type: "string", format: "date-time" },
          },
        },
        CategoryListResponse: {
          type: "object",
          properties: {
            success: { type: "boolean" },
            data: {
              type: "object",
              properties: {
                items:       { type: "array", items: { $ref: "#/components/schemas/CategoryResponse" } },
                nextCursor:  { type: "string", nullable: true },
                hasNextPage: { type: "boolean" },
              },
            },
          },
        },

        // ── Menu Items ───────────────────────────────────────────────────────

        VariantRequest: {
          type: "object",
          required: ["sizeName", "sellingPrice"],
          properties: {
            sizeName:      { type: "string", example: "Large" },
            sellingPrice:  { type: "number", example: 17.99 },
            originalPrice: { type: "number", nullable: true },
            isAvailable:   { type: "boolean", default: true },
          },
        },
        UpdateVariantRequest: {
          type: "object",
          properties: {
            sizeName:      { type: "string" },
            sellingPrice:  { type: "number" },
            originalPrice: { type: "number", nullable: true },
            isAvailable:   { type: "boolean" },
          },
        },
        VariantResponse: {
          type: "object",
          properties: {
            id:            { type: "string", format: "uuid" },
            menuItemId:    { type: "string", format: "uuid" },
            shopId:        { type: "string", format: "uuid" },
            sizeName:      { type: "string" },
            sellingPrice:  { type: "number" },
            originalPrice: { type: "number", nullable: true },
            isAvailable:   { type: "boolean" },
            createdAt:     { type: "string", format: "date-time" },
            updatedAt:     { type: "string", format: "date-time" },
          },
        },
        CreateMenuItemRequest: {
          type: "object",
          required: ["categoryId", "name", "hasVariants"],
          properties: {
            categoryId:      { type: "string", format: "uuid" },
            name:            { type: "string" },
            description:     { type: "string", nullable: true },
            imageUrl:        { type: "string", nullable: true },
            displayPrepTime: { type: "integer", default: 20 },
            displayPriority: { type: "integer", default: 0 },
            itemBadge:       { type: "string", enum: ["featured","bestseller","new"], nullable: true },
            isActive:        { type: "boolean", default: true },
            trackInventory:  { type: "boolean", default: false },
            hasVariants:     { type: "boolean" },
            sellingPrice:    { type: "number", description: "Required when `hasVariants` is false" },
            originalPrice:   { type: "number", nullable: true },
            variants:        { type: "array", items: { $ref: "#/components/schemas/VariantRequest" }, description: "Required (min 1) when `hasVariants` is true" },
          },
        },
        UpdateMenuItemRequest: {
          type: "object",
          properties: {
            categoryId:      { type: "string", format: "uuid" },
            name:            { type: "string" },
            description:     { type: "string", nullable: true },
            imageUrl:        { type: "string", nullable: true },
            displayPrepTime: { type: "integer" },
            displayPriority: { type: "integer" },
            itemBadge:       { type: "string", enum: ["featured","bestseller","new"], nullable: true },
            isActive:        { type: "boolean" },
            trackInventory:  { type: "boolean" },
            sellingPrice:    { type: "number" },
            originalPrice:   { type: "number", nullable: true },
          },
        },
        MenuItemCore: {
          type: "object",
          properties: {
            id:              { type: "string", format: "uuid" },
            shopId:          { type: "string", format: "uuid" },
            categoryId:      { type: "string", format: "uuid" },
            name:            { type: "string" },
            description:     { type: "string", nullable: true },
            imageUrl:        { type: "string", nullable: true },
            sellingPrice:    { type: "number" },
            originalPrice:   { type: "number", nullable: true },
            hasVariants:     { type: "boolean" },
            isActive:        { type: "boolean" },
            trackInventory:  { type: "boolean" },
            displayPrepTime: { type: "integer" },
            displayPriority: { type: "integer" },
            itemBadge:       { type: "string", nullable: true },
            category:        { type: "object", properties: { id: { type: "string", format: "uuid" }, name: { type: "string" } } },
            variants:        { type: "array", items: { $ref: "#/components/schemas/VariantResponse" } },
            createdAt:       { type: "string", format: "date-time" },
            updatedAt:       { type: "string", format: "date-time" },
          },
        },
        MenuItemResponse: {
          type: "object",
          properties: {
            success: { type: "boolean" },
            message: { type: "string" },
            data:    { $ref: "#/components/schemas/MenuItemCore" },
          },
        },
        MenuItemDetailResponse: {
          type: "object",
          properties: {
            success: { type: "boolean" },
            data: {
              allOf: [
                { $ref: "#/components/schemas/MenuItemCore" },
                {
                  type: "object",
                  properties: {
                    recipes: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          id:        { type: "string", format: "uuid" },
                          variantId: { type: "string", nullable: true },
                          isActive:  { type: "boolean" },
                        },
                      },
                    },
                  },
                },
              ],
            },
          },
        },
        MenuItemListResponse: {
          type: "object",
          properties: {
            success: { type: "boolean" },
            data: {
              type: "object",
              properties: {
                items:       { type: "array", items: { $ref: "#/components/schemas/MenuItemCore" } },
                nextCursor:  { type: "string", nullable: true },
                hasNextPage: { type: "boolean" },
              },
            },
          },
        },

        // ── Inventory ─────────────────────────────────────────────────────────

        CreateInventoryItemRequest: {
          type: "object",
          required: ["name", "sku", "category", "unit"],
          properties: {
            name:         { type: "string", example: "Mozzarella Cheese" },
            sku:          { type: "string", example: "CHE-MOZ-001" },
            category:     { type: "string", example: "dairy" },
            unit:         { type: "string", example: "kg" },
            currentStock: { type: "number", default: 0 },
            reorderPoint: { type: "number", default: 0 },
            parLevel:     { type: "number", default: 0 },
            costPerUnit:  { type: "number", default: 0 },
            isActive:     { type: "boolean", default: true },
          },
        },
        InventoryItemResponse: {
          type: "object",
          properties: {
            id:            { type: "string", format: "uuid" },
            shopId:        { type: "string", format: "uuid" },
            name:          { type: "string" },
            sku:           { type: "string" },
            category:      { type: "string" },
            unit:          { type: "string" },
            currentStock:  { type: "number" },
            reservedStock: { type: "number" },
            reorderPoint:  { type: "number" },
            parLevel:      { type: "number" },
            costPerUnit:   { type: "number" },
            isActive:      { type: "boolean" },
            createdAt:     { type: "string", format: "date-time" },
            updatedAt:     { type: "string", format: "date-time" },
          },
        },
        InventoryListResponse: {
          type: "object",
          properties: {
            success: { type: "boolean" },
            data: {
              type: "object",
              properties: {
                items:       { type: "array", items: { $ref: "#/components/schemas/InventoryItemResponse" } },
                nextCursor:  { type: "string", nullable: true },
                hasNextPage: { type: "boolean" },
              },
            },
          },
        },
        InventoryStatsResponse: {
          type: "object",
          properties: {
            success: { type: "boolean" },
            data: {
              type: "object",
              properties: {
                totalItems:      { type: "integer" },
                lowStockItems:   { type: "integer" },
                outOfStockItems: { type: "integer" },
                totalValue:      { type: "number" },
              },
            },
          },
        },

        // ── Recipes ───────────────────────────────────────────────────────────

        RecipeIngredientRequest: {
          type: "object",
          required: ["inventoryItemId", "quantity", "unit"],
          properties: {
            inventoryItemId: { type: "string", format: "uuid" },
            quantity:        { type: "number", example: 0.15 },
            unit:            { type: "string", example: "kg" },
            wastageFactor:   { type: "number", minimum: 1, maximum: 2, default: 1 },
            isCritical:      { type: "boolean", default: true },
            sortOrder:       { type: "integer", default: 0 },
          },
        },
        UpsertRecipeRequest: {
          type: "object",
          required: ["menuItemId", "ingredients"],
          properties: {
            menuItemId:      { type: "string", format: "uuid" },
            variantId:       { type: "string", format: "uuid", nullable: true },
            yieldQuantity:   { type: "number", default: 1 },
            prepTimeMinutes: { type: "integer", nullable: true },
            instructions:    { type: "string", nullable: true },
            internalNotes:   { type: "string", nullable: true },
            isActive:        { type: "boolean", default: true },
            ingredients:     { type: "array", minItems: 1, items: { $ref: "#/components/schemas/RecipeIngredientRequest" } },
          },
        },
        UpdateRecipeRequest: {
          type: "object",
          properties: {
            yieldQuantity:   { type: "number" },
            prepTimeMinutes: { type: "integer", nullable: true },
            instructions:    { type: "string", nullable: true },
            internalNotes:   { type: "string", nullable: true },
            isActive:        { type: "boolean" },
            ingredients:     { type: "array", items: { $ref: "#/components/schemas/RecipeIngredientRequest" } },
          },
        },
        RecipeIngredientResponse: {
          type: "object",
          properties: {
            id:              { type: "string", format: "uuid" },
            inventoryItemId: { type: "string", format: "uuid" },
            quantity:        { type: "number" },
            unit:            { type: "string" },
            wastageFactor:   { type: "number" },
            isCritical:      { type: "boolean" },
            sortOrder:       { type: "integer" },
          },
        },
        RecipeVariantResponse: {
          type: "object",
          nullable: true,
          properties: {
            id:       { type: "string", format: "uuid" },
            sizeName: { type: "string" },
          },
        },
        RecipeResponse: {
          type: "object",
          properties: {
            success: { type: "boolean" },
            message: { type: "string" },
            data: {
              type: "object",
              properties: {
                recipe: {
                  type: "object",
                  properties: {
                    id:              { type: "string", format: "uuid" },
                    shopId:          { type: "string", format: "uuid" },
                    menuItemId:      { type: "string", format: "uuid" },
                    variantId:       { type: "string", format: "uuid", nullable: true },
                    variant:         { $ref: "#/components/schemas/RecipeVariantResponse" },
                    yieldQuantity:   { type: "number" },
                    prepTimeMinutes: { type: "integer", nullable: true },
                    instructions:    { type: "string", nullable: true },
                    internalNotes:   { type: "string", nullable: true },
                    isActive:        { type: "boolean" },
                    ingredients:     { type: "array", items: { $ref: "#/components/schemas/RecipeIngredientResponse" } },
                    createdAt:       { type: "string", format: "date-time" },
                    updatedAt:       { type: "string", format: "date-time" },
                  },
                },
                created: { type: "boolean", description: "`true` = new recipe was created, `false` = existing recipe was updated" },
              },
            },
          },
        },
        RecipeListResponse: {
          type: "object",
          properties: {
            success: { type: "boolean" },
            data: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id:          { type: "string", format: "uuid" },
                  menuItemId:  { type: "string", format: "uuid" },
                  variantId:   { type: "string", format: "uuid", nullable: true },
                  variant:     { $ref: "#/components/schemas/RecipeVariantResponse" },
                  ingredients: { type: "array", items: { type: "object" } },
                  createdAt:   { type: "string", format: "date-time" },
                },
              },
            },
          },
        },
        RecipeDetailResponse: {
          type: "object",
          properties: {
            success: { type: "boolean" },
            data: {
              type: "object",
              properties: {
                id:              { type: "string", format: "uuid" },
                menuItemId:      { type: "string", format: "uuid" },
                variantId:       { type: "string", format: "uuid", nullable: true },
                variant:         { $ref: "#/components/schemas/RecipeVariantResponse" },
                yieldQuantity:   { type: "number" },
                prepTimeMinutes: { type: "integer", nullable: true },
                instructions:    { type: "string", nullable: true },
                internalNotes:   { type: "string", nullable: true },
                isActive:        { type: "boolean" },
                ingredients:     { type: "array", items: { $ref: "#/components/schemas/RecipeIngredientResponse" } },
                modifiers: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      id:              { type: "string", format: "uuid" },
                      name:            { type: "string" },
                      type:            { type: "string", enum: ["add","remove","replace"] },
                      quantityDelta:   { type: "number" },
                      priceAdjustment: { type: "number" },
                      isActive:        { type: "boolean" },
                    },
                  },
                },
                createdAt: { type: "string", format: "date-time" },
                updatedAt: { type: "string", format: "date-time" },
              },
            },
          },
        },

        // ── Orders ────────────────────────────────────────────────────────────

        CreateOrderRequest: {
          type: "object",
          required: ["orderType", "items"],
          properties: {
            customerId:  { type: "string", format: "uuid", nullable: true },
            tableNumber: { type: "string", nullable: true },
            orderType:   { $ref: "#/components/schemas/OrderTypeEnum" },
            paymentType: { $ref: "#/components/schemas/PaymentTypeEnum" },
            notes:       { type: "string", nullable: true },
            items: {
              type: "array",
              minItems: 1,
              items: {
                type: "object",
                required: ["menuItemId", "quantity", "price"],
                properties: {
                  menuItemId: { type: "string", format: "uuid" },
                  variantId:  { type: "string", format: "uuid", nullable: true },
                  quantity:   { type: "integer", minimum: 1 },
                  price:      { type: "number" },
                  notes:      { type: "string", nullable: true },
                },
              },
            },
          },
        },
        UpdateOrderStatusRequest: {
          type: "object",
          required: ["status"],
          properties: {
            status: { $ref: "#/components/schemas/OrderStatusEnum" },
          },
        },
        OrderItemResponse: {
          type: "object",
          properties: {
            id:         { type: "string", format: "uuid" },
            menuItemId: { type: "string", format: "uuid" },
            variantId:  { type: "string", format: "uuid", nullable: true },
            quantity:   { type: "integer" },
            price:      { type: "number" },
            notes:      { type: "string", nullable: true },
          },
        },
        OrderData: {
          type: "object",
          properties: {
            id:          { type: "string", format: "uuid" },
            shopId:      { type: "string", format: "uuid" },
            customerId:  { type: "string", format: "uuid", nullable: true },
            tableNumber: { type: "string", nullable: true },
            status:      { $ref: "#/components/schemas/OrderStatusEnum" },
            orderType:   { $ref: "#/components/schemas/OrderTypeEnum" },
            paymentType: { $ref: "#/components/schemas/PaymentTypeEnum" },
            notes:       { type: "string", nullable: true },
            items:       { type: "array", items: { $ref: "#/components/schemas/OrderItemResponse" } },
            totalAmount: { type: "number" },
            createdAt:   { type: "string", format: "date-time" },
            updatedAt:   { type: "string", format: "date-time" },
          },
        },
        OrderResponse: {
          type: "object",
          properties: {
            success: { type: "boolean" },
            message: { type: "string" },
            data:    { $ref: "#/components/schemas/OrderData" },
          },
        },
        OrderListResponse: {
          type: "object",
          properties: {
            success: { type: "boolean" },
            data: {
              type: "object",
              properties: {
                orders:     { type: "array", items: { $ref: "#/components/schemas/OrderData" } },
                total:      { type: "integer" },
                nextCursor: { type: "string", nullable: true },
                limit:      { type: "integer" },
              },
            },
          },
        },
      },
    },
  },

  apis: [],
};

export const swaggerSpec = swaggerJSDoc(swaggerOptions);