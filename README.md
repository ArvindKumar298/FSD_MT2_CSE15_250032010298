# E-Commerce Management System REST API

Backend REST API built with **Node.js**, **Express**, and **MongoDB (Mongoose)** supporting Product Management, Shopping Cart Management, and Order Management.

## Prerequisites

- Node.js (v18+)
- MongoDB running locally (default: `mongodb://127.0.0.1:27017/ecommerce_db`) or a MongoDB Atlas URI in `.env`

## Setup & Run

```bash
npm install
npm start
```

For development with auto-reload:

```bash
npm run dev
```

To populate sample products into MongoDB (pass `--reset` to replace existing products):

```bash
npm run seed
```

## API Endpoints

### Health Check

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Check API server status, MongoDB connection state, and uptime |

### Module 1: Product Management (`/api/products`)

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/products` | Add a new product |
| `GET` | `/api/products` | Retrieve all products (supports `?category=`, `?minPrice=`, `?maxPrice=`, `?inStock=true`, `?search=`, `?page=`, `?limit=`) |
| `GET` | `/api/products/:id` | Retrieve product by ID |
| `PUT` | `/api/products/:id` | Update product details |
| `DELETE` | `/api/products/:id` | Delete a product |

**Sample `POST /api/products` body:**
```json
{
  "productName": "Wireless Mouse",
  "category": "Electronics",
  "price": 29.99,
  "stock": 50,
  "description": "Ergonomic 2.4GHz wireless optical mouse"
}
```

### Module 2: Shopping Cart Management (`/api/cart`)

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/cart` | Add a product to cart |
| `GET` | `/api/cart/:userName` | Retrieve cart items of a user |
| `PUT` | `/api/cart/:id` | Update product quantity |
| `DELETE` | `/api/cart/user/:userName` | Clear all items from a user's cart |
| `DELETE` | `/api/cart/:id` | Remove an item from cart |

**Sample `POST /api/cart` body:**
```json
{
  "userName": "alice",
  "productId": "<PRODUCT_OBJECT_ID>",
  "quantity": 2
}
```

### Module 3: Order Management (`/api/orders`)

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/orders` | Place a new order (from `products` array or user's cart if `products` omitted) |
| `GET` | `/api/orders` | Retrieve all orders (supports `?userName=`, `?orderStatus=`, `?page=`, `?limit=`) |
| `GET` | `/api/orders/:id` | Retrieve order by ID |
| `PUT` | `/api/orders/:id/status` | Update order status (`Shipped` or `Delivered`) |

**Sample `POST /api/orders` body (explicit products):**
```json
{
  "userName": "alice",
  "products": [
    {
      "productId": "<PRODUCT_OBJECT_ID>",
      "quantity": 2
    }
  ]
}
```

**Sample `PUT /api/orders/:id/status` body:**
```json
{
  "orderStatus": "Shipped"
}
```

## Running Tests

```bash
npm test
```
