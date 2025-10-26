# x402 Telegram Bot

A production-ready Telegram bot integrated with Coinbase's x402 payment protocol, enabling instant, automatic stablecoin payments for premium content and API access.

## Overview

This project implements a Telegram bot that uses the x402 protocol to accept payments for premium content. It integrates with Coinbase Developer Platform's x402 facilitator for secure payment verification and settlement.

### Key Features

- 🤖 **Telegram Bot Integration**: Respond to user commands and provide premium content
- 💰 **x402 Protocol**: Accept instant, automatic stablecoin payments
- 🔐 **Secure Payment Verification**: Integration with Coinbase CDP facilitator
- 🚀 **Production-Ready**: Includes error handling, rate limiting, and security middleware
- 📊 **Health Monitoring**: Health check endpoints for monitoring
- 🔄 **Webhook Support**: Supports both polling and webhook modes

## x402 Protocol

The x402 protocol (HTTP 402 Payment Required) enables instant, automatic stablecoin payments directly over HTTP. This bot implements the full x402 flow:

1. **Client requests resource** → Server responds with 402 + payment instructions
2. **Client constructs payment** → Signs payment with wallet
3. **Client retries with payment** → Server verifies with facilitator
4. **Server returns resource** → Includes payment confirmation

Learn more at [Coinbase x402 Documentation](https://docs.cdp.coinbase.com/x402/welcome).

## Prerequisites

- Node.js 18+ and npm 9+
- A Telegram Bot Token ([get one from @BotFather](https://t.me/botfather))
- (Optional) Coinbase Developer Platform API key for production payments
- A wallet address for receiving payments

## Installation

1. **Clone the repository**
```bash
git clone <repository-url>
cd sample-x402
```

2. **Install dependencies**
```bash
npm install
```

3. **Configure environment variables**
```bash
cp env.example .env
```

Edit `.env` with your configuration:
```env
# Server Configuration
PORT=3000
NODE_ENV=development

# Telegram Bot Configuration
TELEGRAM_BOT_TOKEN=your_telegram_bot_token_here
TELEGRAM_WEBHOOK_URL=  # Leave empty for polling mode

# x402 Payment Configuration
X402_FACILITATOR_URL=https://facilitator.api.cdp.coinbase.com
X402_CDP_API_KEY=your_cdp_api_key_here  # Optional for development
X402_MERCHANT_WALLET=0xYourMerchantWalletAddress
X402_NETWORK=base
X402_CURRENCY=USDC

# Payment Pricing (in USDC)
PAYMENT_AMOUNT=0.01

# Security
SESSION_SECRET=generate_a_random_secret_here

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

4. **Start the server**
```bash
# Development mode with auto-reload
npm run dev

# Production mode
npm start
```

## Usage

### Telegram Bot Commands

Once the bot is running, users can interact with it on Telegram:

- `/start` - Start the bot and see welcome message
- `/help` - Get help and command list
- `/premium` - Request premium content (triggers payment flow)

### API Endpoints

#### GET `/`
Returns basic information about the server.

**Response:**
```json
{
  "name": "x402 Telegram Bot",
  "version": "1.0.0",
  "status": "running",
  "endpoints": {
    "health": "/health",
    "premiumData": "/premium-data",
    "webhook": "polling mode"
  }
}
```

#### GET `/health`
Health check endpoint for monitoring.

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "environment": "production"
}
```

#### GET `/premium-data`
Premium content endpoint implementing x402 protocol.

**Without Payment (Returns 402):**
```bash
curl http://localhost:3000/premium-data
```

**Response (402):**
```json
{
  "paymentRequired": [{
    "amount": "0.01",
    "currency": "USDC",
    "network": "base",
    "recipient": "0x...",
    "facilitatorUrl": "https://facilitator.api.cdp.coinbase.com",
    "paymentIntent": {
      "id": "uuid",
      "amount": "0.01",
      "currency": "USDC",
      "network": "base",
      "recipient": "0x...",
      "timestamp": 1705318200000
    }
  }]
}
```

**With Payment:**
```bash
curl -H "X-PAYMENT: <base64-encoded-payment>" \
  http://localhost:3000/premium-data
```

**Response (200):**
```json
{
  "data": {
    "message": "Here is your premium data. 🎉",
    "premiumContent": {
      "feature1": "You now have access to premium feature 1",
      "feature2": "You now have access to premium feature 2",
      "timestamp": "2024-01-15T10:30:00.000Z"
    }
  }
}
```

**Headers:**
- `X-PAYMENT-RESPONSE`: Contains payment verification details
  ```json
  {
    "txHash": "0x...",
    "network": "base",
    "status": "settled"
  }
  ```

#### POST `/webhook`
Telegram webhook endpoint (only used in webhook mode).

## Development

### Local Development

1. Start the server in development mode:
```bash
npm run dev
```

2. For local testing without a Telegram bot token, the server will run without the Telegram bot features.

3. Test the x402 endpoint using the included Python client:
```bash
python3 client.py
```

### Payment Verification

The bot supports two verification modes:

1. **Production Mode**: Uses Coinbase CDP facilitator for payment verification
   - Requires `X402_CDP_API_KEY` in environment
   - Verifies payments on-chain through the facilitator

2. **Development Mode**: Local verification fallback
   - No facilitator required
   - Simulates payment verification
   - **Not secure for production use**

## Deployment

### Environment Variables

Set the following environment variables in your production environment:

- `TELEGRAM_BOT_TOKEN`: Your Telegram bot token
- `TELEGRAM_WEBHOOK_URL`: Your webhook URL (e.g., `https://yourdomain.com`)
- `X402_CDP_API_KEY`: Your Coinbase CDP API key
- `X402_MERCHANT_WALLET`: Your wallet address for receiving payments
- `NODE_ENV=production`: Sets production mode

### Webhook Setup

For production, configure the bot to use webhooks instead of polling:

1. Set `TELEGRAM_WEBHOOK_URL` to your production URL
2. Ensure HTTPS is enabled
3. The bot will automatically register the webhook on startup

### Security Considerations

- ✅ Uses Helmet for security headers
- ✅ Implements rate limiting to prevent abuse
- ✅ Supports HTTPS for webhook mode
- ✅ Validates all incoming requests
- ✅ Uses environment variables for sensitive data
- ⚠️ In production, use a proper database (Redis/PostgreSQL) instead of in-memory storage

### Monitoring

Monitor the health endpoint regularly:
```bash
curl https://yourdomain.com/health
```

## Project Structure

```
.
├── server.js          # Main server and bot implementation
├── client.py          # Python client for testing x402 flow
├── package.json       # Dependencies and scripts
├── env.example        # Environment variables template
└── README.md          # This file
```

## Troubleshooting

### Bot not responding

- Verify `TELEGRAM_BOT_TOKEN` is correct
- Check bot logs for errors
- Ensure the server is running and accessible

### Payment verification failing

- Check `X402_CDP_API_KEY` is valid
- Verify wallet address is correct
- Check facilitator URL is accessible
- Review server logs for detailed error messages

### Rate limiting issues

- Adjust `RATE_LIMIT_MAX_REQUESTS` in .env
- Consider implementing per-user rate limiting

## References

- [x402 Protocol Documentation](https://docs.cdp.coinbase.com/x402/welcome)
- [Coinbase Developer Platform](https://portal.cdp.coinbase.com/)
- [Telegram Bot API](https://core.telegram.org/bots/api)
- [Express.js Documentation](https://expressjs.com/)

## License

MIT License - see LICENSE file for details

## Support

For issues and questions:
- Check the [Coinbase x402 Documentation](https://docs.cdp.coinbase.com/x402/welcome)
- Join the [Coinbase Developer Discord](https://discord.gg/coinbase)

---

Built with ❤️ using x402 and Telegram Bot API
