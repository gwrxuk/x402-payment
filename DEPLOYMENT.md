# Deployment Guide

This guide covers deploying the x402 Telegram Bot to production environments.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Platform-Specific Deployment](#platform-specific-deployment)
- [Environment Configuration](#environment-configuration)
- [Security Best Practices](#security-best-practices)
- [Monitoring & Logging](#monitoring--logging)
- [Scaling](#scaling)
- [Backup & Recovery](#backup--recovery)

## Prerequisites

Before deploying, ensure you have:

1. ✅ **Coinbase Developer Platform Account**
   - Sign up at https://portal.cdp.coinbase.com/
   - Create an API key for x402 facilitator

2. ✅ **Telegram Bot**
   - Create bot via @BotFather on Telegram
   - Secure your bot token

3. ✅ **Wallet for Receiving Payments**
   - Set up a wallet on Base network
   - Save wallet address for configuration

4. ✅ **Domain & HTTPS**
   - For webhook mode, you need a domain with HTTPS

## Platform-Specific Deployment

### Heroku

1. **Install Heroku CLI**
```bash
heroku login
```

2. **Create Heroku App**
```bash
heroku create your-bot-name
```

3. **Set Environment Variables**
```bash
heroku config:set TELEGRAM_BOT_TOKEN=your_token
heroku config:set X402_CDP_API_KEY=your_api_key
heroku config:set X402_MERCHANT_WALLET=your_wallet
heroku config:set NODE_ENV=production
```

4. **Deploy**
```bash
git push heroku main
```

5. **Set Webhook (after deployment)**
```bash
heroku config:set TELEGRAM_WEBHOOK_URL=https://your-app.herokuapp.com
```

### Railway

1. **Connect Repository**
   - Go to https://railway.app
   - Create new project
   - Connect your GitHub repository

2. **Configure Environment Variables**
   - Add all required variables in Railway dashboard
   - Enable "Auto Deploy" for automatic deployments

3. **Deploy**
   - Railway automatically detects and deploys

### DigitalOcean App Platform

1. **Create App**
   - Go to DigitalOcean App Platform
   - Connect your repository

2. **Configure Build & Run**
   - Build Command: (leave empty, npm install is automatic)
   - Run Command: `npm start`

3. **Set Environment Variables**
   - Add all required env vars in the dashboard

4. **Deploy**
   - Click "Deploy"

### Docker Deployment

1. **Create Dockerfile**
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3000
CMD ["node", "server.js"]
```

2. **Build & Run**
```bash
docker build -t x402-telegram-bot .
docker run -d -p 3000:3000 --env-file .env x402-telegram-bot
```

### AWS EC2 / VPS

1. **SSH into Server**
```bash
ssh user@your-server-ip
```

2. **Install Node.js**
```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs
```

3. **Clone & Setup**
```bash
git clone <your-repo>
cd sample-x402
npm install --production
```

4. **Setup PM2**
```bash
npm install -g pm2
pm2 start server.js --name x402-bot
pm2 save
pm2 startup
```

5. **Setup Nginx (for HTTPS)**
```nginx
server {
    listen 80;
    server_name yourdomain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

6. **Setup SSL with Certbot**
```bash
sudo apt-get install certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com
```

## Environment Configuration

### Required Variables

```env
# Server
NODE_ENV=production
PORT=3000

# Telegram
TELEGRAM_BOT_TOKEN=your_token_from_botfather
TELEGRAM_WEBHOOK_URL=https://yourdomain.com

# x402
X402_FACILITATOR_URL=https://facilitator.api.cdp.coinbase.com
X402_CDP_API_KEY=your_cdp_api_key
X402_MERCHANT_WALLET=0xYourWalletAddress
X402_NETWORK=base
X402_CURRENCY=USDC
PAYMENT_AMOUNT=0.01

# Security
SESSION_SECRET=generate_random_secret_here

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

### Generating Session Secret

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Security Best Practices

### 1. Environment Variables
- ✅ Never commit `.env` files
- ✅ Use platform secrets management
- ✅ Rotate keys regularly

### 2. HTTPS Only
- ✅ Always use HTTPS in production
- ✅ Enable HSTS headers
- ✅ Regular SSL certificate renewal

### 3. Rate Limiting
- ✅ Configure appropriate limits based on usage
- ✅ Monitor for abuse patterns
- ✅ Consider per-user rate limiting

### 4. Database
- ⚠️ **Important**: Replace in-memory storage with persistent database
  - Use Redis for payment intents
  - Use PostgreSQL for user data
  - Implement proper session management

### 5. Monitoring & Alerts
- ✅ Set up health check monitoring
- ✅ Configure alerting for errors
- ✅ Monitor payment verification failures

### 6. Access Control
- ✅ Restrict server access with firewall
- ✅ Use SSH keys instead of passwords
- ✅ Regular security updates

## Monitoring & Logging

### Health Checks

```bash
# Add to your monitoring service
curl https://yourdomain.com/health
```

### Application Logs

**With PM2:**
```bash
pm2 logs x402-bot
```

**View Error Logs:**
```bash
pm2 logs x402-bot --err
```

### Key Metrics to Monitor

1. **Server Health**
   - Response time
   - Error rate
   - Uptime

2. **Payment Processing**
   - Verification success rate
   - Payment delays
   - Failed verification attempts

3. **Telegram Bot**
   - Response time
   - Command usage
   - User engagement

### Recommended Monitoring Tools

- **Application Monitoring**: Datadog, New Relic, or Sentry
- **Uptime Monitoring**: Pingdom, UptimeRobot
- **Log Aggregation**: Papertrail, LogDNA, or CloudWatch

## Scaling

### Horizontal Scaling

If using multiple instances:

1. **Use Shared State**
   - Implement Redis for payment intents
   - Use shared session store

2. **Load Balancer**
   - Configure sticky sessions
   - Health check on `/health`

3. **Database**
   - Use managed database service
   - Implement connection pooling

### Vertical Scaling

- Monitor memory usage
- Adjust worker processes
- Consider Node.js clustering

## Backup & Recovery

### Payment Intent Storage

**Current**: In-memory (lost on restart)  
**Production**: Use Redis or PostgreSQL

### Backup Strategy

1. **Code**: Use Git version control
2. **Environment**: Document all env vars securely
3. **Database**: Regular automated backups
4. **Configuration**: Version control infrastructure as code

### Disaster Recovery Plan

1. **Document**: Recovery procedures
2. **Test**: Regular backup restoration tests
3. **Monitor**: 24/7 monitoring with alerting
4. **Communicate**: User communication plan

## Post-Deployment Checklist

- [ ] Health check endpoint working
- [ ] Telegram bot responding to commands
- [ ] Payment verification working
- [ ] HTTPS configured and valid
- [ ] Webhook registered (if using webhook mode)
- [ ] Monitoring configured
- [ ] Logging working correctly
- [ ] Rate limiting active
- [ ] Error tracking setup
- [ ] Backup strategy in place

## Troubleshooting

### Bot Not Responding
1. Check Telegram bot token
2. Verify webhook URL (if using webhooks)
3. Check bot logs for errors
4. Verify server is accessible

### Payment Issues
1. Verify CDP API key is valid
2. Check wallet address format
3. Review facilitator logs
4. Test with small amounts first

### High Error Rate
1. Check application logs
2. Monitor external dependencies (facilitator)
3. Review rate limiting configuration
4. Check for resource constraints

## Getting Help

- [Coinbase x402 Docs](https://docs.cdp.coinbase.com/x402/welcome)
- [Coinbase Developer Discord](https://discord.gg/coinbase)
- [Telegram Bot API Docs](https://core.telegram.org/bots/api)

---

Good luck with your deployment! 🚀
