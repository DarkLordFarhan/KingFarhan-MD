# KingFarhan MD v2.0

A powerful WhatsApp Multi-Device Bot built with Baileys featuring 50+ commands.

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| PHONE_NUMBER | Yes | Your WhatsApp number with country code (no +) |
| OWNER_NUMBER | No | Owner number for owner-only commands (defaults to PHONE_NUMBER) |
| BOT_NAME | No | Bot display name (default: KingFarhan MD) |
| PREFIX | No | Command prefix (default: .) |

## Commands (50+)

### General
| Command | Description |
|---------|-------------|
| .ping | Check latency |
| .alive | Bot status and uptime |
| .menu | Full command menu |
| .help [cmd] | Command help |
| .owner | Owner information |
| .runtime | Runtime stats |
| .restart | Restart bot (owner) |

### Media
| Command | Description |
|---------|-------------|
| .sticker | Image/video → sticker |
| .toimg | Sticker → image |
| .tomp3 | Video → audio |
| .tts [text] | Text to speech |
| .ytmp3 [url] | YouTube audio |
| .ytmp4 [url] | YouTube video |
| .tiktok [url] | TikTok download |
| .instagram [url] | Instagram download |
| .facebook [url] | Facebook video |
| .pinterest [url] | Pinterest download |

### AI & Tools
| Command | Description |
|---------|-------------|
| .ai [question] | AI assistant |
| .gpt [prompt] | GPT response |
| .imagine [prompt] | AI image generation |
| .translate [lang] [text] | Translate text |
| .weather [city] | Weather info |
| .calc [expr] | Calculator |
| .define [word] | Dictionary |
| .news [topic] | Latest news |

### Group Management (Admin)
| Command | Description |
|---------|-------------|
| .tagall [msg] | Mention all members |
| .kick @user | Remove member |
| .add [number] | Add member |
| .promote @user | Make admin |
| .demote @user | Remove admin |
| .mute | Mute group |
| .unmute | Unmute group |
| .setname [name] | Change group name |
| .setdesc [desc] | Change group description |
| .link | Get invite link |
| .revoke | Reset invite link |
| .warn @user [reason] | Warn member |
| .antilink on/off | Anti-link filter |

### User
| Command | Description |
|---------|-------------|
| .getpp [@user] | Get profile picture |
| .block @user | Block user |
| .unblock @user | Unblock user |
| .broadcast [msg] | Broadcast (owner) |

### Fun
| Command | Description |
|---------|-------------|
| .quote | Random quote |
| .joke | Random joke |
| .fact | Random fact |
| .flip | Coin flip |
| .roll [sides] | Roll dice |
| .8ball [question] | Magic 8-ball |
| .ship @u1 @u2 | Love compatibility |

## Deploy to Render.com

1. Push code to GitHub
2. Create Background Worker on Render
3. Set `PHONE_NUMBER` environment variable
4. Deploy — check logs for pair code

## Pairing

1. Check deployment logs for your 8-character pair code
2. WhatsApp → Settings → Linked Devices → Link a Device
3. Tap "Link with phone number instead"
4. Enter the pair code

## License

MIT © KingFarhan MD
