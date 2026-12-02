/* Copyright 2025 Supovia LLC */
import crypto from 'node:crypto'

import { fail, printJson, withJson } from '@monorepool/agentfirst/output.js'
import addKey from '@supovia/client/addKey.js'
import deleteKey from '@supovia/client/deleteKey.js'
import getKeys from '@supovia/client/getKeys.js'
import getWebsites from '@supovia/client/getWebsites.js'
import commander from 'commander'

import ensureAuth from './ensureAuth.js'
import getConfig from './getConfig.js'

// API keys: what a backend sends as SUPOVIA_API_KEY for one website.
//
// The API manages them with a browser session and an admin role only
// (supovia/api/handlers/keysHandler.js: withAccessToken + an admin check), so
// these commands need `supovia login --browser`; a key cannot mint a key.
//
// POST /api/keys stores the secret its caller sends, as the dashboard's key
// page does, so `add` generates it here. It is printed exactly once, by
// `add`; `list` never carries it.
function generateSecret() {
  return crypto.randomBytes(24).toString('hex')
}

// GET /api/keys leaves `secret` out, but the oldest key documents keep their
// value in a `key` field that it still returns. Neither may reach a terminal.
function withoutSecret({ key: legacySecret, secret, ...key }) {
  return key
}

// The API pins a key to whatever websiteId it is given, so the website is
// resolved among the ones this session's organization owns before a key is
// created for it.
async function findWebsite(websiteId) {
  const websites = await getWebsites()

  return websites.find(({ _id }) => _id === websiteId)
}

function keysCommand() {
  const command = new commander.Command('keys')
  command.description(
    'manage API keys (browser session + admin role — log in with --browser)',
  )

  // supovia keys list
  withJson(
    command
      .command('list')
      .description('list API keys, without their secrets')
      .option('--websiteId [websiteId]', 'only keys pinned to this website'),
  ).action(async options => {
    try {
      await ensureAuth()

      const config = getConfig()
      const websiteId = options.websiteId || config?.websiteId

      const parameters = {}
      if (websiteId) {
        parameters.websiteId = websiteId
      }

      const keys = (await getKeys(parameters)).map(withoutSecret)

      if (options.json) {
        printJson(keys)
      } else if (keys.length === 0) {
        console.log('No API keys found')
      } else {
        console.log(`Found ${keys.length} key(s):`)
        keys.forEach((key, index) => {
          const name = key.name || key._id
          const website = key.websiteId
            ? ` — website ${key.websiteId}`
            : ' — organization-wide'
          // A key stored without scopes predates them and has full access;
          // an empty list is a key no scoped route accepts.
          const scopes = key.scopes
            ? key.scopes.join(' ') || 'no scopes'
            : 'all scopes'
          console.log(
            `${index + 1}. ${name}${website} [${scopes}] (${key._id})`,
          )
        })
      }
    } catch (error) {
      fail(error, { json: options.json })
    }
  })

  // supovia keys add --name <name> --websiteId <websiteId>
  withJson(
    command
      .command('add')
      .description(
        'create an API key — the secret is returned exactly once, here',
      )
      .requiredOption('--name <name>', 'human label for the key')
      .option('--websiteId [websiteId]', 'the website the key is pinned to')
      .option(
        '--scopes [scopes]',
        'comma-separated scopes such as messages:write — defaults to every :read scope',
      ),
  ).action(async options => {
    try {
      await ensureAuth()

      const config = getConfig()
      const websiteId = options.websiteId || config?.websiteId

      if (!websiteId) {
        fail(
          new Error(
            '--websiteId is required (or set websiteId in supovia.json)',
          ),
          { json: options.json },
        )

        return
      }

      if (!(await findWebsite(websiteId))) {
        fail(
          new Error(`Website not found in this organization: ${websiteId}`),
          {
            json: options.json,
          },
        )

        return
      }

      const secret = generateSecret()

      const key = await addKey({
        name: options.name,
        websiteId,
        secret,
        ...(typeof options.scopes === 'string' && {
          scopes: options.scopes
            .split(',')
            .map(scope => scope.trim())
            .filter(Boolean),
        }),
      })

      if (options.json) {
        printJson({ ok: true, id: key._id, name: key.name, secret })
      } else {
        console.log(`Created key "${key.name}" (${key._id})`)
        console.log(`secret  ${secret}`)
        console.error(
          'The secret above is shown once — store it now, or export it as SUPOVIA_API_KEY.',
        )
      }
    } catch (error) {
      fail(error, { json: options.json })
    }
  })

  // supovia keys delete <keyId...>
  withJson(
    command
      .command('delete <keyIds...>')
      .description(
        'delete one or more API keys by id, revoking them immediately',
      ),
  ).action(async (keyIds, options) => {
    const deleted = []

    for (const keyId of keyIds) {
      try {
        await ensureAuth()

        // The API answers 404 for a key this organization does not have,
        // which the client's delete resolves rather than throws, so only a
        // deleted document carries its owner. A member who is not an
        // administrator is refused with 403, which throws.
        const key = await deleteKey(keyId)

        if (key?.organizationId) {
          deleted.push(keyId)
          if (!options.json) {
            console.log(`deleted ${keyId}`)
          }
        } else {
          fail(new Error(`Key not found: ${keyId}`), { json: options.json })
        }
      } catch (error) {
        fail(error, { json: options.json })
      }
    }

    if (options.json) {
      printJson({ ok: deleted.length === keyIds.length, deleted })
    }
  })

  return command
}

export default keysCommand
