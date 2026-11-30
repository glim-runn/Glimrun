# X Article: Glim launch

Cover image: x-article-cover.png (5:2)

---

TITLE
Your question. Never your identity.

SUBTITLE (first line of the article, in bold)
Glim is private AI inference, priced in the open: 39 models behind one wallet sign-in and one API key, at the maker's list price plus 10%.

---

Every time you ask an AI something, you send more than the question.

The request carries your account, your IP address, your device and often your location. Most services keep a copy of what you wrote, tie it to who you are, and price the whole thing behind a subscription you can't see inside.

We built Glim to change three things about that: who the model sees, what gets kept, and what you pay.

## Who the model sees

[IMAGE: x-article-1-how-a-request-travels.png]

A request to Glim makes four stops.

**You.** You sign in by signing one message with your wallet. No email, no password, no form. The signature costs nothing and sends no transaction. We store your wallet address only as a SHA-256 hash.

**Glim.** Our server checks your balance, holds the worst-case cost of the call, and strips your identity: wallet, IP address, user agent and device details stay with us.

**The provider.** The request goes out under Glim's pooled account, to OpenRouter, or to Anthropic for Claude models. The provider sees the prompt and Glim as the caller.

**The model.** Claude, GPT, Gemini, Grok, DeepSeek, Qwen, Kimi, Mistral, Llama and more answer the question without knowing who asked.

[IMAGE: x-article-2-what-the-model-sees.png]

To be precise about what this does and doesn't do: the provider can still read the content of your request, because it has to in order to answer it, and it handles that content under its own policy. What it no longer gets is you. Don't send anything you wouldn't share with the model's provider. A Sealed tier, where the provider can't read the content either, is on our roadmap and is not running yet.

## What gets kept

[IMAGE: x-article-5-what-we-keep.png]

We keep the minimum needed to run your account, and we say exactly what it is:

- your wallet address, as a hash
- your deposits: transaction hash, amount, block
- your API keys, as hashes, until you revoke them
- usage rows (model, token counts, cost) for 90 days, then only daily totals
- content-free error logs, for 7 days

We never store your prompts or the model's replies. A generated image is held in memory for up to an hour so you can download it, then discarded. Your IP address is used for rate limiting, in memory only. Your chat history lives in your own browser, and you can export or wipe it at any time.

The full policy is at glim.run/privacy.html.

## What you pay

[IMAGE: x-article-3-priced-in-the-open.png]

Glim's pricing is one rule: the maker's list price plus a 10% fee.

Both numbers are shown before you send and printed on every receipt. Claude Sonnet 5.5 costs $2.00 per million input tokens at list, so it costs $2.20 on Glim. Gemini 4 Hydrogen is $1.50 at list and $1.65 on Glim. No subscription, no tiers, no minimum.

Providers change their prices, so we check them every day and update ours to match. If a provider ever reports a higher real cost than our catalog shows, we charge that cost plus the fee instead. Glim never sells below cost, and never hides a markup.

## Pay for what you used

[IMAGE: x-article-4-pay-for-what-you-used.png]

Every call works like a card hold at a hotel.

Before the model starts, Glim holds the worst case: the cost if the reply ran to the full 16,000-token limit. When the reply ends, we charge what it actually used and release the rest straight back to your balance.

Here is a real call. Claude Fable 5.2 read 352 tokens and wrote 106. At list that is $0.007056. With the 10% fee it came to $0.007762. The hold of $0.707098 was released down to exactly that.

If a call fails, or you stop it before it finishes, the hold is released in full and nothing is charged.

## Getting started

1. **Sign in** at glim.run with any browser wallet (MetaMask, Rabby, Coinbase Wallet).
2. **Top up** in Glim Console. Every account gets its own deposit address. Send USDC on HyperEVM to it, and it is credited after 12 confirmations, usually within a few minutes.
3. **Ask** in Glim Chat, or create an API key.

Send only USDC, and only on HyperEVM. Other tokens, or USDC on another network, can't be credited.

## For developers

Glim is OpenAI-compatible. Point the SDK you already use at our base URL and change models by changing one string:

```python
from openai import OpenAI

client = OpenAI(base_url="https://glim.run/v1", api_key="glim_...")

r = client.chat.completions.create(
    model="claude-sonnet-5.5",   # or gpt-6.2-sol, gemini-4-hydrogen, grok-4.7, deepseek-v4-pro
    messages=[{"role": "user", "content": "Hi"}],
)
```

Streaming works. Image models are available through the images endpoint. Every response carries a receipt with the cost and the list price. The docs are at glim.run/docs.html.

## What's next

Video and music models are coming. So are the Sealed tier and Glim Code, our coding agent. The roadmap at glim.run/roadmap.html shows what runs today and what we're building next.

## About $GLIM

$GLIM is not live, and nothing here is an offer to buy any token. When it launches, the contract address will be announced by @glimrun. Until then, any token calling itself $GLIM is not ours.

---

AI should cost what it costs, and it shouldn't need to know who you are.

Try it at glim.run.
