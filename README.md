# DesignHub - Automated Design Template Platform

A platform where admins upload editable PSD design templates, and customers can customize them with their own text and images to generate print-ready marketing materials.

## Features

- **Admin Dashboard**: Manage categories, upload PSD templates, view orders, and track analytics
- **Template Gallery**: Customers browse templates by category (Business Cards, Certificates, Invitations, Posters)
- **Dynamic Form Generation**: PSD layers are automatically detected and converted to editable form fields
- **PSD Rendering Engine**: Uses `ag-psd` to parse and customize PSD files with customer data
- **Multi-Format Output**: Generates PNG, JPG, and PDF outputs with optional watermarking for previews
- **Payment Integration**: Supports Stripe, Mobile Money (Flutterwave), and Crypto (Coinbase Commerce) with a mock sandbox mode
- **Role-Based Access**: Separate interfaces for Admin and Customer users

## Tech Stack

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4
- **Backend**: Next.js API Routes
- **Database**: SQLite with Prisma ORM (easily switchable to PostgreSQL)
- **PSD Processing**: `ag-psd` for PSD parsing, `canvas` for rendering, `sharp` for image processing, `pdf-lib` for PDF generation
- **Authentication**: JWT-based auth with bcrypt password hashing
- **Storage**: Local file storage (configurable for S3-compatible storage)

## Getting Started

### Prerequisites

- Node.js 20+ 
- npm or yarn

### Installation

1. Clone the repository and navigate to the project directory

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables (create a `.env` file in the root):
```env
# JWT Secret for authentication
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production

# Base URL for the application
NEXTAUTH_URL=http://localhost:3000

# Optional: Payment Provider API Keys
# If not set, the system will use mock payment mode
STRIPE_SECRET_KEY=sk_test_your_stripe_key
FLUTTERWAVE_SECRET_KEY=your_flutterwave_key
COINBASE_COMMERCE_API_KEY=your_coinbase_key
```

4. Initialize the database:
```bash
npx prisma generate
npx prisma db push
```

5. Seed the database with demo data:
```bash
npm run seed
```

This creates:
- Admin user: `admin@example.com` / `admin123`
- Customer user: `customer@example.com` / `customer123`
- Demo categories: Business Cards, Certificates, Invitations, Posters & Flyers

6. Run the development server:
```bash
npm run dev
```

7. Open [http://localhost:3000](http://localhost:3000) in your browser

## Usage

### For Admin Users

1. Log in at `/login` with admin credentials
2. Navigate to `/admin` to access the dashboard
3. **Categories**: Create and manage template categories
4. **Templates**: Upload PSD files - the system automatically detects layers and creates editable fields
5. **Orders**: View customer orders, regenerate designs, and mark as delivered
6. **Analytics**: Track revenue, order status, and popular templates

### For Customers

1. Register at `/register` or log in at `/login`
2. Browse templates on the homepage
3. Select a template and fill in the dynamic form (text fields, image uploads)
4. Generate a watermarked preview
5. Complete payment (mock mode for testing, or real payment providers if configured)
6. Download high-res PNG, JPG, and PDF files from `/orders`

## Project Structure

```
src/
├── app/
│   ├── admin/              # Admin dashboard pages
│   │   ├── categories/     # Category management
│   │   ├── templates/      # Template upload & management
│   │   └── orders/         # Order management
│   ├── api/                # API routes
│   │   ├── admin/          # Admin-only endpoints
│   │   ├── auth/           # Authentication endpoints
│   │   ├── orders/         # Order creation & management
│   │   ├── payments/       # Payment processing
│   │   └── upload/         # File upload handling
│   ├── checkout/           # Checkout pages
│   ├── orders/             # Customer order history
│   ├── template/           # Template customization
│   ├── login/             # Login page
│   └── register/           # Registration page
├── lib/
│   ├── auth.ts             # Authentication utilities
│   ├── db.ts               # Prisma client
│   ├── payments.ts         # Payment provider implementations
│   ├── psdEngine.ts        # PSD parsing & rendering
│   ├── queue.ts            # Background job queue
│   └── storage.ts          # File storage service
prisma/
├── schema.prisma           # Database schema
└── seed.ts                 # Database seed script
```

## Important Notes

### Identity Document Policy

This platform is designed for **marketing and print materials only**. The system includes automatic validation that blocks creation of categories or templates matching identity document patterns (passports, driver's licenses, national IDs, visas, etc.).

### PSD Template Requirements

- PSD files should have clearly named layers for text and image replacement
- Text layers will be detected and converted to form fields
- Layers containing "IMAGE", "LOGO", or "PHOTO" in their name will be treated as image upload fields
- The system preserves original fonts, colors, and positioning from the PSD

### Payment Modes

- **Mock Mode (Default)**: Simulates payment flow without real transactions
- **Stripe**: Real card payments (requires API key)
- **Mobile Money**: Flutterwave integration (requires API key)
- **Crypto**: Coinbase Commerce integration (requires API key)

## Deployment

### Production Build

```bash
npm run build
npm start
```

### Environment Variables for Production

Ensure all environment variables are set in your production environment:
- `JWT_SECRET`: Strong, randomly generated secret
- `NEXTAUTH_URL`: Your production domain
- Payment provider API keys (if using real payments)

### Database

For production, consider switching from SQLite to PostgreSQL:
1. Update `prisma/schema.prisma`: Change `provider = "sqlite"` to `provider = "postgresql"`
2. Set `DATABASE_URL` environment variable
3. Run `npx prisma db push`

## License

This project is proprietary software. All rights reserved.
