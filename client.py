import base64, json, requests
import os
from dotenv import load_dotenv

# Load environment variables if .env exists
if os.path.exists('.env'):
    load_dotenv()

BASE = os.getenv('SERVER_URL', 'http://localhost:3000')

def main():
    print("🚀 x402 Payment Client Test\n")
    
    # 1) Try to access paid resource
    print("1. Requesting premium data...")
    r = requests.get(f"{BASE}/premium-data", timeout=10)
    
    if r.status_code != 402:
        print(f"❌ Unexpected status: {r.status_code}")
        print(f"Response: {r.text}")
        return

    print("✅ Received 402 Payment Required\n")
    
    # 2) Parse payment requirements
    info = r.json()
    payment_info = info["paymentRequired"][0]
    payment_intent = payment_info["paymentIntent"]
    
    print("📋 Payment Information:")
    print(f"   Amount: {payment_info['amount']} {payment_info['currency']}")
    print(f"   Network: {payment_info['network']}")
    print(f"   Recipient: {payment_info['recipient']}")
    print(f"   Payment Intent ID: {payment_intent['id']}\n")

    # 3) Construct a payment payload
    print("2. Constructing payment payload...")
    
    # Note: In a real implementation, you would:
    # - Sign the payment with your wallet
    # - Use proper EIP-712 signing
    # - Include a real transaction signature
    
    payload = {
        "paymentIntent": payment_intent,
        "amount": payment_info['amount'],
        "currency": payment_info['currency'],
        "network": payment_info['network'],
        "recipient": payment_info['recipient'],
        "signature": "0xFAKESIGNATURE_USE_REAL_WALLET_SIGNATURE_IN_PRODUCTION",  # Replace with real signature
    }
    
    # Base64 encode the payment payload
    b64 = base64.b64encode(json.dumps(payload).encode("utf-8")).decode("utf-8")
    
    print("✅ Payment payload created\n")

    # 4) Retry with X-PAYMENT header
    print("3. Sending payment...")
    r2 = requests.get(
        f"{BASE}/premium-data", 
        headers={"X-PAYMENT": b64}, 
        timeout=10
    )
    
    print(f"Status: {r2.status_code}\n")
    
    if r2.status_code == 200:
        # Check payment response header
        payment_response = r2.headers.get('X-PAYMENT-RESPONSE')
        if payment_response:
            response_data = json.loads(payment_response)
            print("✅ Payment Response:")
            print(f"   Transaction Hash: {response_data.get('txHash')}")
            print(f"   Network: {response_data.get('network')}")
            print(f"   Status: {response_data.get('status')}\n")
        
        # Print premium content
        print("📦 Premium Content:")
        data = r2.json().get('data', {})
        for key, value in data.items():
            print(f"   {key}: {value}")
    else:
        print(f"❌ Payment failed: {r2.text}")

if __name__ == "__main__":
    main()
