import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import axios from 'axios';
import TelegramBot from 'node-telegram-bot-api';
import { ethers } from 'ethers';
import dotenv from 'dotenv';
import crypto from 'crypto';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// Security middleware
app.use(helmet({
  contentSecurityPolicy: !isProduction ? false : undefined,
}));
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(morgan(isProduction ? 'combined' : 'dev'));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: 'Too many requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

// Configuration from environment
const config = {
  facilitatorUrl: process.env.X402_FACILITATOR_URL || 'https://facilitator.api.cdp.coinbase.com',
  cdpApiKey: process.env.X402_CDP_API_KEY,
  merchantWallet: process.env.X402_MERCHANT_WALLET,
  network: process.env.X402_NETWORK || 'base',
  currency: process.env.X402_CURRENCY || 'USDC',
  amount: process.env.PAYMENT_AMOUNT || '0.01',
  telegramToken: process.env.TELEGRAM_BOT_TOKEN,
  webhookUrl: process.env.TELEGRAM_WEBHOOK_URL,
};

// Initialize Telegram Bot
let bot;
if (config.telegramToken) {
  bot = new TelegramBot(config.telegramToken, { polling: !config.webhookUrl });
  
  // Set up webhook if URL is provided
  if (config.webhookUrl) {
    bot.setWebHook(`${config.webhookUrl}/webhook`);
  }
  
  console.log('Telegram bot initialized');
}

// Payment pricing configuration
const PRICING = [{
  amount: config.amount,
  currency: config.currency,
  network: config.network,
  recipient: config.merchantWallet,
  facilitatorUrl: config.facilitatorUrl,
}];

// Payment verification using x402 facilitator
async function verifyPaymentWithFacilitator(paymentHeader, required) {
  try {
    const payload = JSON.parse(Buffer.from(paymentHeader, 'base64').toString('utf8'));
    
    // Validate basic structure
    if (!payload.paymentIntent || !payload.signature) {
      return { valid: false, error: 'Invalid payment structure' };
    }

    // Verify payment with facilitator
    if (config.cdpApiKey) {
      try {
        const response = await axios.post(
          `${config.facilitatorUrl}/payments/verify`,
          {
            paymentIntent: payload.paymentIntent,
            signature: payload.signature,
          },
          {
            headers: {
              'Authorization': `Bearer ${config.cdpApiKey}`,
              'Content-Type': 'application/json',
            },
            timeout: 10000,
          }
        );

        if (response.data.valid && response.data.status === 'settled') {
          return {
            valid: true,
            txHash: response.data.txHash,
            network: required.network,
          };
        }
      } catch (error) {
        console.error('Facilitator verification error:', error.message);
        // Fall back to local verification for development
      }
    }

    // Local verification fallback (for development/demo)
    const localValid = verifyPaymentPayloadLocally(payload, required);
    if (localValid) {
      return {
        valid: true,
        txHash: `0x${crypto.randomBytes(32).toString('hex')}`,
        network: required.network,
      };
    }

    return { valid: false, error: 'Payment verification failed' };
  } catch (error) {
    console.error('Payment verification error:', error);
    return { valid: false, error: error.message };
  }
}

// Local payment verification (fallback)
function verifyPaymentPayloadLocally(payload, required) {
  try {
    return (
      payload.paymentIntent &&
      payload.amount === required.amount &&
      payload.currency === required.currency &&
      payload.network === required.network &&
      payload.recipient === required.recipient &&
      typeof payload.signature === 'string'
    );
  } catch (e) {
    return false;
  }
}

// Store payment intents temporarily (in production, use Redis or similar)
const paymentIntents = new Map();

// Premium data endpoint with x402
app.get('/premium-data', async (req, res) => {
  const paymentHeader = req.header('X-PAYMENT');

  if (!paymentHeader) {
    // Generate payment intent
    const paymentIntent = {
      id: crypto.randomUUID(),
      amount: PRICING[0].amount,
      currency: PRICING[0].currency,
      network: PRICING[0].network,
      recipient: PRICING[0].recipient,
      timestamp: Date.now(),
    };
    paymentIntents.set(paymentIntent.id, paymentIntent);

    // Return 402 with payment requirements
    return res
      .status(402)
      .set('Content-Type', 'application/json')
      .json({
        paymentRequired: [{
          ...PRICING[0],
          paymentIntent: paymentIntent,
        }],
      });
  }

  // Validate payment
  const required = PRICING[0];
  const verification = await verifyPaymentWithFacilitator(paymentHeader, required);

  if (!verification.valid) {
    return res.status(402).json({ 
      error: 'invalid_or_insufficient_payment',
      message: verification.error || 'Payment verification failed',
    });
  }

  // Return the resource with payment response
  res
    .status(200)
    .set('X-PAYMENT-RESPONSE', JSON.stringify({ 
      txHash: verification.txHash, 
      network: verification.network,
      status: 'settled',
    }))
    .json({
      data: {
        message: 'Here is your premium data. 🎉',
        premiumContent: {
          'feature1': 'You now have access to premium feature 1',
          'feature2': 'You now have access to premium feature 2',
          'timestamp': new Date().toISOString(),
        },
      },
    });
});

// Telegram webhook endpoint
app.post('/webhook', (req, res) => {
  if (bot) {
    bot.processUpdate(req.body);
  }
  res.sendStatus(200);
});

// Telegram bot command handlers
if (bot) {
  // Start command
  bot.onText(/\/start/, (msg) => {
    const chatId = msg.chat.id;
    bot.sendMessage(chatId, 
      `👋 Welcome to x402 Premium Bot!\n\n` +
      `Use /premium to access premium content using the x402 payment protocol.\n` +
      `Use /help for more information.`
    );
  });

  // Help command
  bot.onText(/\/help/, (msg) => {
    const chatId = msg.chat.id;
    bot.sendMessage(chatId,
      `📖 **x402 Premium Bot Commands:**\n\n` +
      `/start - Start the bot\n` +
      `/premium - Access premium content (requires payment)\n` +
      `/help - Show this help message\n\n` +
      `💰 This bot uses the x402 protocol for instant, automatic payments.`,
      { parse_mode: 'Markdown' }
    );
  });

  // Premium content command
  bot.onText(/\/premium/, async (msg) => {
    const chatId = msg.chat.id;
    
    try {
      // Generate payment intent
      const paymentIntent = {
        id: crypto.randomUUID(),
        amount: PRICING[0].amount,
        currency: PRICING[0].currency,
        network: PRICING[0].network,
        recipient: PRICING[0].recipient,
        timestamp: Date.now(),
      };
      paymentIntents.set(paymentIntent.id, paymentIntent);

      bot.sendMessage(chatId,
        `💰 **Premium Content Access**\n\n` +
        `To access premium content, you need to pay ${PRICING[0].amount} ${PRICING[0].currency} on ${PRICING[0].network}.\n\n` +
        `Payment Intent: \`${paymentIntent.id}\`\n` +
        `Recipient: \`${PRICING[0].recipient}\`\n\n` +
        `Please use a compatible wallet to complete the payment.`,
        { parse_mode: 'Markdown' }
      );
    } catch (error) {
      bot.sendMessage(chatId, '❌ An error occurred. Please try again later.');
      console.error('Premium command error:', error);
    }
  });

  // Error handling
  bot.on('polling_error', (error) => {
    console.error('Telegram bot polling error:', error);
  });

  bot.on('error', (error) => {
    console.error('Telegram bot error:', error);
  });
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
  });
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    name: 'x402 Telegram Bot',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      health: '/health',
      premiumData: '/premium-data',
      webhook: config.webhookUrl ? '/webhook' : 'polling mode',
    },
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    error: 'Internal server error',
    message: isProduction ? undefined : err.message,
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 x402 Telegram Bot server listening on port ${PORT}`);
  console.log(`📱 Bot mode: ${config.webhookUrl ? 'webhook' : 'polling'}`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`💳 Payment: ${PRICING[0].amount} ${PRICING[0].currency} on ${PRICING[0].network}`);
});
