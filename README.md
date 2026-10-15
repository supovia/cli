# supovia

Command-line access to your customer-support data on
[app.supovia.com](https://app.supovia.com): help-center documents, support
conversations and their messages, customers, and the websites (support
workspaces) they belong to.

## Install

```bash
npm install -g supovia   # global install
npx supovia --help       # or run without installing
```

Requires Node.js 18 or newer.

## Quick start

```bash
supovia login            # browser session, another device, or API key
supovia websites list    # your support workspaces with their ids
supovia conversations list -n 5
```

```
Found 2 website(s):
1. Example Docs (example.com) (64a1f2c9e4b0a1b2c3d4e5f6)
2. Example App (64a1f2c9e4b0a1b2c3d4e5f7)

Found 5 conversation(s):
1. Jane - Hi, how do I invite a teammate?... (64a1f2c9e4b0a1b2c3d4e5f8)
...
```

## A note on customer data

Conversations, messages, and customers are real customer text and identities.
Keep raw exports local, and never paste message bodies, customer emails, phone
numbers, or other identities into public places — issue trackers, commit
messages, documentation, or third-party tools.

## Signing up

No account yet? Create one from the terminal — the generated password prints
exactly once, and the session is stored so every other command works
immediately:

```bash
supovia signup --email founder@example.com --json
```

## Authentication

There are three ways to authenticate, and one environment variable:

```bash
supovia login              # on a terminal, asks: this browser, another device, or API key
supovia login --browser    # browser flow via app.supovia.com
supovia login --device     # approve the login from a phone or another computer
supovia login --with-key   # masked prompt for an API key secret
supovia logout             # clears the stored session and any stored key
```

`supovia login --browser` starts a temporary localhost server, opens your
browser to app.supovia.com, and receives the session tokens on the redirect
back. If the browser does not open, the login URL is printed so you can visit
it by hand. The same screen shows a one-time code too, so the login can also be
approved from another device, as below.

`supovia login --device` is for a terminal whose browser you cannot use: a
remote desktop without copy and paste, an SSH session, a server. It prints a
link, a QR code and a one-time code such as `WDJB-MJHT`. Scan the QR code with
your phone, or open app.supovia.com/cli on any device where you are signed in
to Supovia and type the code; check that the code matches the terminal and
approve. The terminal logs itself in within a couple of seconds. Nothing is
typed or pasted on the remote machine. The code works once and expires after
ten minutes, and the session only ever travels encrypted to the terminal that
asked for it.

`supovia login --with-key` prompts (masked) for an API key secret created in
the Supovia dashboard, verifies it with one authenticated request, and stores
it. The secret is never accepted as a command-line argument. New keys default
to read-only scopes, so write commands need the matching write scope on the
key — or a browser session.

Alternatively export `SUPOVIA_API_KEY=<key secret>` and skip `login`
entirely: the key is read from the environment at request time. Precedence
when several credentials exist: stored browser session, then stored key, then
the environment variable.

Everything lands in `~/.supovia/`; `supovia logout` clears it (an exported
`SUPOVIA_API_KEY` naturally stays in effect, and `logout` says so).

Headless behavior is deterministic: with no credentials and no terminal, any
command fails immediately with exit code 1 and instructions on stderr — the
CLI never opens a browser from a non-interactive context
(`supovia login --device` still works there). On a terminal, a
command run without credentials starts the browser login on its own.

## JSON output and errors

Every list, get, read, and mutation subcommand accepts `--json`: plain,
parseable `JSON.stringify` output on stdout with no colors. Mutations print a
small result object such as `{ "ok": true, "updated": [...] }`.

Errors go to stderr and set exit code 1 in both modes; with `--json` the
error is a single-line JSON object (`{"error":{"message":"..."}}`) so stdout
stays clean for parsing.

`supovia schema` prints the whole command tree — subcommands, options,
arguments — as JSON, and `supovia schema docs list` prints just that
subtree. Use it to discover the surface without scraping `--help` text.

## Commands

Resource groups share the same three read shapes: `list` prints one-line
summaries (newest first, default 10 rows, `-n` to change), `get [id]` prints
the raw record — or the raw array when the id is omitted — and `read <id>`
formats a single record for the terminal.

### Session

```bash
supovia login    # browser, another device or API key; lands in ~/.supovia/
supovia logout   # clear the stored session and any stored key
supovia schema   # the whole command tree as JSON
```

### Websites

```bash
supovia websites list                        # all websites: name, domain, id
supovia websites get <websiteIdOrVanityId>       # raw record for one website
supovia websites read <websiteIdOrVanityId>      # formatted view
supovia websites add --name "Acme" --organizationId <orgId>
supovia websites update <websiteIdOrVanityId...> --domain acme.com
supovia websites update <websiteIdOrVanityId...> --color-primary '#386FA4' --color-secondary '#FFD60A'
```

`get`, `read`, and `update` use a Website id or public vanity id; the display
name is not a route key. `update` accepts one or more such identifiers and any of `--domain`,
`--whitelabelDocsUrl`, `--iframeUrl`, `--defaultLocale`, `--vanity-id`,
`--logo`, `--color-primary`, `--color-secondary`,
`--customerAgentEnabled [true|false]`, and `--customerAgentPrompt`. The same
change is applied to every website named, so double-check the target list.
`add` requires both `--name` and `--organizationId`.

`--iframeUrl` is the page the operator dashboard embeds beside a conversation.
It is a template: `{customer.<field>}` (`_id`, `userId`, `email`, `phone`, …),
`{customer.metadata.<key>}`, `{conversation._id}`, `{conversation.pageUrl}`
(the newest page of the website's own `--domain` the customer was on or linked
to) and `{conversation.pageUrls}` (all of them, newest first), with
`{customer.userId|email|phone}` taking the first that has a value. Values are
URL-encoded and the host must be literal. A missing value in the path hides the
embed; a query parameter whose value is missing is dropped, and a list
placeholder repeats its parameter:

```bash
supovia websites update acme --iframeUrl 'https://crm.acme.com/support?url={conversation.pageUrls}&email={customer.email}'
```

### Documents (help center)

```bash
supovia docs list                            # documents (--websiteId, -l/--locale, -s/--slug)
supovia docs get <idOrSlug>                  # raw record by id or slug (-l for a locale, -n limits lists)
supovia docs read <idOrSlug>                 # formatted article (-l selects a translation)
supovia docs add --title "How to invite teammates" --content "<p>...</p>" --websiteId <id>
```

`-s/--slug` filters by the original slug shared by every translation of an
article. `docs add` creates a live help-center document; run without flags it
prompts interactively for title, content, and website id. Content is stored
as HTML.

### Conversations

```bash
supovia conversations list                   # newest conversations (--websiteId, --customerId, -k/--key, -n)
supovia conversations get <conversationId>   # raw record
supovia conversations read <conversationId>  # full thread with sender labels and timestamps
supovia conversations update <conversationId...> --resolved         # mark resolved
supovia conversations update <conversationId...> --resolved false   # reopen
supovia conversations resolve <conversationId...>                   # shorthand for --resolved
```

`update` and `resolve` accept multiple ids and change shared support state —
resolve only conversations you mean to. There is no conversation delete.

### Messages

```bash
supovia messages list                        # newest messages (--websiteId, --conversationId, -k/--key, -n)
supovia messages get <messageId>             # raw record
supovia messages read <messageId>            # formatted message
supovia messages send --conversationId <id> --content-file ./reply.md
supovia messages send --conversationId <id> --note --content-file ./note.md
```

For a whole thread prefer `supovia conversations read` — it orders the
messages and labels the senders.

`send` posts a public operator reply by default. `--note` posts a private
internal note; mention `@supovia` in the note to ask the product agent to act.
The agent answers privately unless explicitly asked to contact the customer.
The JSON receipt reports `hasNote`. Sending twice creates two messages.

### Customers

```bash
supovia customers list                       # customers (--websiteId, --email, -n)
supovia customers get <customerId>           # raw record
supovia customers read <customerId>          # formatted profile
```

### API keys

A key authenticates a backend against one website: the backend sends the
key's secret as `SUPOVIA_API_KEY`. Keys are managed with a browser session
and an admin role (`supovia login --browser`); an API key cannot list, create
or delete keys.

```bash
supovia keys list [--websiteId <id>]         # name, website, scopes, id; never a secret
supovia keys add --name <name> --websiteId <id> [--scopes messages:write,conversations:read]
supovia keys delete <keyId...>               # revokes the key immediately
```

`keys add` prints the secret exactly once and no command reads it back, so
send it straight to your secret store. A new key gets every `:read` scope
unless `--scopes` says otherwise, and adding the same name twice creates two
keys.

### Skills

```bash
supovia skills list       # names and descriptions of the bundled agent guides
supovia skills get supovia   # print a bundled SKILL.md to stdout
```

## Configuration

A `supovia.json` in the working directory (or any directory beneath it)
supplies the default `--websiteId`:

```json
{ "websiteId": "64a1f2c9e4b0a1b2c3d4e5f6" }
```

CLI options always override the config file. `SUPOVIA_API_URL` overrides the
API endpoint (default `https://api.supovia.com`) — only needed against a
non-production deployment.

## Usage with AI agents

Install the Supovia agent skills — `supovia` (this CLI) and
`support-operations` (the MCP-based support workflow) — for Claude Code,
Cursor, Codex, and any other agent that supports the Skills standard:

```bash
npx skills add supovia/skills
```

The same guides ship inside the npm package, version-matched to the installed
CLI:

```bash
supovia skills list          # what is bundled
supovia skills get supovia   # the CLI guide matching this version
```

Or paste this into your `AGENTS.md` / `CLAUDE.md`:

```markdown
## Customer support

Use the `supovia` CLI for Supovia customer-support data: help-center
documents, support conversations and messages, customers, and websites. Run
`npx supovia skills get supovia` for the full guide, and `supovia --help` for
the command reference. Log in once with `supovia login`. Conversations and
messages are customer data — never paste message bodies or customer
identities into public contexts.
```

Prefer a connector? The Supovia MCP server at `https://mcp.supovia.com/mcp`
exposes a privacy-bounded support surface as tools for Claude, ChatGPT, and
any MCP-capable host — see
[supovia.com/developers](https://www.supovia.com/developers/).

## License

[Apache-2.0](LICENSE)
