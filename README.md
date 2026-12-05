# No Bailouts

![No Bailouts](https://raw.githubusercontent.com/Marc26z/no-bailouts/c8382ba62f29a92e7a81f57ab5c444355af15d05/assets/brink.webp)

**“The genesis block contains a hidden message within it. The [coinbase](https://en.bitcoin.it/wiki/Transaction#Generation) transaction input contains the text “The Times 03/Jan/2009 Chancellor on brink of second bailout for banks.”
― Andreas M. Antonopoulos, Mastering Bitcoin: Unlocking Digital**

## Purpose Of This Website

The purpose of this website is to show people how to decipher this hidden message Satoshi Nakamoto left in the Genesis Block.

## Coded With Kimmie 3
I coded it using Kimmie K3, but checked the terminal output myself.It shoudl work on Mac, Linux, or Windows with WSL installed. You cah also just use this [website](https://marc26z.github.io/no-bailouts/).



*The Following was written by Kimmie K3:*

An interactive, single-page guide to decoding the newspaper headline embedded in Bitcoin's Genesis block. Built with plain HTML, CSS, and JavaScript.

## Run locally

```sh
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000).

## The decoder

The Genesis coinbase scriptSig contains three data pushes. The final push starts with opcode `0x45`, which requests 69 bytes of ASCII text:

> The Times 03/Jan/2009 Chancellor on brink of second bailout for banks

Paste the raw scriptSig or edit it to test other direct push opcodes. Select **Decode message** to watch each hexadecimal byte pair transform into its ASCII character. All decoding runs locally in the browser.

## Verify on Blockstream

- [Genesis block](https://blockstream.info/block/000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f)
- [Genesis coinbase transaction](https://blockstream.info/tx/4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b)

## Deployment

This is a static site with no build step. GitHub Pages serves the repository root directly.

**Live site:** [https://marc26z.github.io/no-bailouts/](https://marc26z.github.io/no-bailouts/)

## Artwork

The original hand-drawn **No Bailouts** JPEG is displayed unchanged, as provided by Marc.

## License

MIT License. Copyright (c) 2026 Marc. See [LICENSE](LICENSE).
