# Build Prompt: Automated Design Template Platform

Use this document as the complete specification. Build every module described
below in one pass — admin dashboard, customer portal, PSD automation engine,
order management, payments, and database — so the result is a working,
end-to-end system rather than a partial scaffold.

## 1. Project Purpose

Build a platform where an admin uploads editable PSD design templates,
customers pick a document type, the system loads the matching template,
the customer fills in the required fields (text + image uploads), and the
system generates a customized, ready-to-download design from that PSD
template automatically.

## 2. Explicit Scope Boundary — Read This First

This platform is for **branded marketing and print materials only**:

- Business cards
- Certificates (course completion, achievement, appreciation)
- Invitations (weddings, parties, corporate events)
- Posters and flyers
- Company/employee badges (generic name-badge style, not access-control credentials)
- Membership cards (club/gym/loyalty style, not government-issued credentials)
- Other custom marketing templates the admin defines

**Out of scope — do not build support for these, and add a hard validation
rule that rejects any admin-created category matching them:** passports,
driver's licenses, national ID cards, visas, birth certificates, school/student
ID cards intended to impersonate an institution, or any other government-issued
or government-format identity document. Do not implement a "watermarked/low-quality
free preview vs. clean paid copy" gating pattern for identity-style documents.
The free/paid quality gating described below applies only to the in-scope
marketing/print categories above.

If a future admin attempts to create a category or upload a template whose
name or metadata matches an identity-document pattern (e.g. contains
"passport", "driver license", "driving licence", "national id", "visa"),
the system should block creation and show an explanation rather than silently
allowing it.

## 3. Recommended Technology Stack

- **Frontend:** Next.js (React, App Router) + TypeScript + Tailwind CSS
- **Backend:** Node.js API routes within Next.js, or a separate Express/Fastify
  service if you prefer a decoupled API — pick one and be consistent
- **Database:** PostgreSQL, accessed via Prisma ORM
- **File storage:** S3-compatible object storage (AWS S3, Cloudflare R2, or
  Supabase Storage) for PSD source files, generated previews, and final outputs
- **PSD parsing/rendering engine:** `ag-psd` (TypeScript/JS, reads and writes
  PSD files, supports text-layer editing and smart-object/image replacement,
  runs in Node — no paid Photoshop API needed). Use `sharp` for final raster
  post-processing (resizing, format conversion to PNG/JPG) and `pdf-lib` or
  a headless-Chromium print pipeline to produce the PDF output.
- **Auth:** NextAuth.js (or Auth.js) with email/password + optional OAuth,
  supporting two roles: `admin` and `customer`
- **Payments:** Stripe for card payments, a mobile-money provider (e.g.
  Flutterwave or a regional aggregator) for mobile payment, and a crypto
  payment processor (e.g. Coinbase Commerce) — implement all three behind a
  single `PaymentProvider` interface so the admin can enable/disable each one
- **Background jobs:** a queue (BullMQ + Redis) for PSD generation jobs, so
  large template renders don't block the request/response cycle
- **Deployment target:** containerized (Docker) app deployable to any
  standard Node hosting (Vercel for the frontend/API, a small worker
  container for the PSD render queue, managed Postgres + Redis + S3 bucket)

## 4. Database Schema

Implement via Prisma migrations. Minimum required tables/models:

```prisma
model User {
  id            String   @id @default(cuid())
  name          String
  email         String   @unique
  passwordHash  String
  role          Role     @default(CUSTOMER)
  createdAt     DateTime @default(now())
  orders        Order[]
}

enum Role {
  ADMIN
  CUSTOMER
}

model Category {
  id          String     @id @default(cuid())
  name        String     // e.g. "Business Card", "Certificate"
  slug        String     @unique
  description String?
  templates   Template[]
  createdAt   DateTime   @default(now())
}

model Template {
  id             String        @id @default(cuid())
  name           String
  categoryId     String
  category       Category      @relation(fields: [categoryId], references: [id])
  psdFileUrl     String        // storage path to the source .psd
  previewImageUrl String?
  status         TemplateStatus @default(ACTIVE)
  fields         TemplateField[]
  orders         Order[]
  createdAt      DateTime      @default(now())
  updatedAt      DateTime      @updatedAt
}

enum TemplateStatus {
  ACTIVE
  INACTIVE
}

model TemplateField {
  id           String     @id @default(cuid())
  templateId   String
  template     Template   @relation(fields: [templateId], references: [id])
  label        String     // e.g. "Full Name"
  psdLayerName String     // e.g. "NAME_TEXT" — must match a layer in the PSD
  fieldType    FieldType
  required     Boolean    @default(true)
  sortOrder    Int        @default(0)
}

enum FieldType {
  TEXT
  DATE
  IMAGE_UPLOAD
}

model Order {
  id              String       @id @default(cuid())
  userId          String
  user            User         @relation(fields: [userId], references: [id])
  templateId      String
  template        Template     @relation(fields: [templateId], references: [id])
  submittedData   Json         // { psdLayerName: value } map, incl. uploaded file URLs
  status          OrderStatus  @default(PENDING)
  generatedPngUrl String?
  generatedJpgUrl String?
  generatedPdfUrl String?
  generatedPsdUrl String?      // only if admin allows editable-PSD download for this template
  isPaid          Boolean      @default(false)
  payment         Payment?
  createdAt       DateTime     @default(now())
  updatedAt       DateTime     @updatedAt
}

enum OrderStatus {
  PENDING
  PROCESSING
  READY_FOR_REVIEW
  APPROVED
  DELIVERED
  CANCELLED
}

model Payment {
  id            String        @id @default(cuid())
  orderId       String        @unique
  order         Order         @relation(fields: [orderId], references: [id])
  amount        Decimal
  currency      String        @default("USD")
  method        PaymentMethod
  providerRef   String?       // provider's transaction id
  status        PaymentStatus @default(PENDING)
  createdAt     DateTime      @default(now())
}

enum PaymentMethod {
  CARD
  MOBILE_MONEY
  CRYPTO
}

enum PaymentStatus {
  PENDING
  SUCCEEDED
  FAILED
  REFUNDED
}
```

## 5. Feature Modules to Build

### 5.1 Admin Dashboard (`/admin`, role-gated)

- **Categories:** CRUD for document categories (name, slug, description).
- **Template upload:** upload a `.psd` file; on upload, parse it with `ag-psd`,
  list every text and image layer found, and let the admin map each layer to
  a form field (label, field type, required flag, sort order) instead of
  hand-typing layer names blind. Show a rejection message if the category
  name matches the identity-document blocklist from Section 2.
- **Template management:** list, edit, replace the PSD file, activate/deactivate,
  delete (soft-delete if it has existing orders).
- **Orders view:** filterable/sortable table of all orders (status, customer,
  template, date, payment status); detail view showing submitted data and
  generated files; actions to approve, edit submitted data, regenerate output,
  download final files, and mark as delivered (triggers an email to the customer
  with a download link).
- **Payment settings:** toggle which payment methods are enabled and enter
  provider API keys (stored server-side only, never exposed to the client).
- **Analytics:** basic counts — orders by status, revenue by period, most-used
  templates — on a dashboard landing page.

### 5.2 Customer Portal (`/`, public + authenticated areas)

- **Step 1 — Browse:** a template gallery grouped by category, each card
  showing the template's preview image; only `ACTIVE` templates are shown.
- **Step 2 — Load template:** selecting a template fetches its field
  definitions and renders a dynamic form generated from `TemplateField` rows
  (text inputs, date pickers, image upload widgets with client-side crop for
  photo/logo fields).
- **Step 3 — Fill form:** client-side validation against `required`/`fieldType`;
  image uploads go straight to object storage and return a URL used in the
  submission payload.
- **Step 4 — Preview:** submit the filled data to a preview endpoint that
  queues a low-cost, watermarked preview render (fast PNG) so the customer
  sees the result before paying. This watermarking applies to the in-scope
  marketing templates only, per Section 2.
- **Step 5 — Checkout & submit:** customer chooses a payment method, pays,
  and the order is created/updated to `PROCESSING`; a background job renders
  the full-quality, non-watermarked PNG/JPG/PDF (and PSD, if the template
  allows it) once payment succeeds.
- **Customer dashboard:** order history with status and download links once
  `DELIVERED`.

### 5.3 PSD Automation Engine (background worker)

Implement as a queued job (`generateDesign(orderId)`):

1. Load the template's source PSD from storage with `ag-psd`.
2. For each `TemplateField`, locate the layer by `psdLayerName`:
   - `TEXT`/`DATE` fields: replace the text layer's string content, preserving
     the original font, size, color, and alignment set in the template.
   - `IMAGE_UPLOAD` fields: replace the layer's pixel data with the customer's
     uploaded image, scaled/cropped to fit the original layer's bounding box.
3. Flatten and export:
   - PNG preview (watermarked, lower resolution) for the pre-payment preview step.
   - High-resolution PNG/JPG via `sharp` for the paid, final output.
   - PDF via `pdf-lib` (or a headless-Chromium render of the flattened image)
     for the paid, final output.
   - Re-saved editable `.psd` only if `Template` is flagged as allowing it.
4. Upload all outputs to storage, save their URLs on the `Order`, and update
   `status`.
5. Handle and log failures (missing layer, corrupt PSD, unsupported layer
   type) with a clear error surfaced to the admin's order detail view.

### 5.4 Payments

- Implement a `PaymentProvider` interface with `createCheckout(order)` and
  a webhook handler `handleWebhook(payload)` for each of Stripe, the chosen
  mobile-money provider, and the crypto processor.
- On a successful webhook, mark the `Payment` as `SUCCEEDED`, set
  `Order.isPaid = true`, and enqueue the full-quality render job.
- On failure, mark `FAILED` and keep the order in `PENDING` so the customer
  can retry.

## 6. Non-Functional Requirements

- **Responsive design:** the customer portal and admin dashboard must both
  work cleanly down to mobile widths (this is a customer-facing storefront).
- **Security:** role-based access control on every admin route/API; signed,
  expiring URLs for private storage objects; server-side validation of every
  field submission against the template's field definitions (don't trust the
  client); rate-limit the preview/generation endpoints.
- **Performance:** PSD generation must run off the request thread (queue +
  worker), with the customer-facing UI polling or subscribing (e.g. via
  websockets or short polling) for job completion.
- **Auditability:** log every template upload, category creation, and order
  status change with the acting admin's user id and a timestamp.

## 7. Build Order (so nothing gets left out)

1. Project scaffold (Next.js + TypeScript + Tailwind), Prisma schema + migrations,
   auth with the two roles.
2. Storage integration (upload/download helpers) and the `ag-psd` layer-inspection
   utility (upload a PSD, list its layers) — verify this works before building
   UI around it.
3. Admin: categories CRUD → template upload + field mapping → template list/edit/status.
4. Customer: gallery → dynamic form renderer → preview generation (watermarked).
5. Payments: provider interface, Stripe first (most standardized), then the
   mobile-money and crypto providers behind the same interface.
6. Full-quality generation job triggered on payment success; order status
   lifecycle end-to-end.
7. Admin order management screen (approve, edit, regenerate, deliver) and the
   customer order-history/download screen.
8. Analytics dashboard.
9. Polish pass: responsive layout check, empty/error states, the
   identity-document blocklist validation from Section 2, deployment config
   (Dockerfile, environment variable list, README with setup steps).

Deliver runnable source code for all of the above, the Prisma schema/migrations,
seed data for at least two example categories/templates so the app is
demoable immediately after setup, and a README covering environment variables,
local setup, and deployment.
