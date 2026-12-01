# Intercept from official Zed to AGY ACP


## #1     02:38:20.481 META

```json
{"event": "session_start", "proxy_pid": 58193, "child_pid": 58269, "argv": ["/home/shukoi/.local/bin/agy", "--dangerously-skip-permissions", "acp"], "resolved_binary": "/home/shukoi/.local/bin/agy", "cwd": "/media/shukoi/DATA/img/mcps/mcp-web-research", "log_file": "/home/shukoi/.local/state/acp-spy/acp-20261128T023820Z-58193-41411ac7.jsonl", "config": {"high_water_bytes": 1048576, "low_water_bytes": 262144, "max_line_bytes": 33554432, "redact_secrets": false, "capture_raw_b64": false, "fail_mode": "open"}}
```

## #2     02:38:20.481 IN  (Zed->agy) REQUEST initialize id=a3f2b7bc-dbb6-4c87-8850-2fa105d1ab64 (501B)

```json
{
  "jsonrpc": "2.0",
  "id": "a3f2b7bc-dbb6-4c87-8850-2fa105d1ab64",
  "method": "initialize",
  "params": {
    "protocolVersion": 1,
    "clientCapabilities": {
      "fs": {
        "readTextFile": true,
        "writeTextFile": true
      },
      "terminal": true,
      "session": {
        "compaction": {},
        "configOptions": {
          "boolean": {}
        },
        "notices": {}
      },
      "auth": {
        "terminal": true
      },
      "elicitation": {
        "form": {},
        "url": {}
      },
      "_meta": {
        "terminal_output": true,
        "terminal-auth": true
      }
    },
    "clientInfo": {
      "name": "zed",
      "title": "Zed",
      "version": "1.30.2+stable.398.610ea4b8de1c6e887f03563f067278002f41256e"
    }
  }
}
```

## #3     02:38:20.769 OUT (agy->Zed) RESPONSE id=a3f2b7bc-dbb6-4c87-8850-2fa105d1ab64 [288.3 ms for initialize] (1282B)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "protocolVersion": 1,
    "agentCapabilities": {
      "loadSession": true,
      "load_session": true,
      "promptCapabilities": {
        "image": true,
        "audio": false,
        "embeddedContext": true
      },
      "sessionCapabilities": {
        "resume": {},
        "close": {},
        "load": {},
        "list": {},
        "additionalDirectories": {}
      },
      "session_capabilities": {
        "resume": {},
        "close": {},
        "load": {},
        "list": {},
        "additionalDirectories": {}
      },
      "auth": {
        "logout": {}
      },
      "_meta": {
        "antigravity": {
          "tier": true,
          "systemPrompt": {
            "append": true
          }
        }
      }
    },
    "agentInfo": {
      "name": "Antigravity ACP Server",
      "version": "1.5.18"
    },
    "authMethods": [
      {
        "id": "oauth-personal",
        "name": "Log in with Google",
        "description": "Log in with your Google account"
      },
      {
        "id": "oauth-business",
        "name": "Log in with Gemini Enterprise",
        "description": "Log in with your Gemini Enterprise account"
      },
      {
        "id": "gemini-api-key",
        "name": "Gemini API key",
        "description": "Use an API key with Gemini Developer API"
      },
      {
        "id": "agent-platform",
        "name": "Gemini Enterprise Agent Platform",
        "description": "Use Gemini Enterprise Agent Platform (formerly Vertex AI) with Application Default Credentials"
      },
      {
        "id": "terminal-login",
        "name": "Log in from the terminal",
        "description": "Log in with your Google account by pasting a code in a terminal; works over SSH",
        "type": "terminal",
        "args": [
          "--login"
        ]
      }
    ]
  },
  "id": "a3f2b7bc-dbb6-4c87-8850-2fa105d1ab64"
}
```

## #4     02:38:21.001 IN  (Zed->agy) REQUEST session/new id=ef8c9931-da96-4ad6-90f8-247facae83be (449B)

```json
{
  "jsonrpc": "2.0",
  "id": "ef8c9931-da96-4ad6-90f8-247facae83be",
  "method": "session/new",
  "params": {
    "cwd": "/media/shukoi/DATA/img/mcps/mcp-web-research",
    "additionalDirectories": [
      "/media/shukoi/DATA/img/command-code-gateway",
      "/media/shukoi/DATA/img/go-projects/agy-gateway",
      "/media/shukoi/DATA/img/stsa",
      "/media/shukoi/DATA/img/python-projects/acp-spy"
    ],
    "mcpServers": [
      {
        "type": "http",
        "name": "web-research",
        "url": "http://localhost:3031/mcp",
        "headers": []
      }
    ]
  }
}
```

## #5     02:38:24.846 OUT (agy->Zed) RESPONSE id=ef8c9931-da96-4ad6-90f8-247facae83be [3844.4 ms for session/new] (2519B)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "models": {
      "availableModels": [
        {
          "modelId": "gemini-4-hydrogen-high",
          "name": "Gemini 4 Hydrogen (High)"
        },
        {
          "modelId": "gemini-4-hydrogen-xhigh",
          "name": "Gemini 4 Hydrogen (XHigh)"
        },
        {
          "modelId": "gemini-4-hydrogen-medium",
          "name": "Gemini 4 Hydrogen (Medium)"
        },
        {
          "modelId": "gemini-4-hydrogen-low",
          "name": "Gemini 4 Hydrogen (Low)"
        },
        {
          "modelId": "gemini-3.8-flash-high",
          "name": "Gemini 3.8 Flash (High)"
        },
        {
          "modelId": "gemini-3.8-flash-medium",
          "name": "Gemini 3.8 Flash (Medium)"
        },
        {
          "modelId": "gemini-3.8-flash-low",
          "name": "Gemini 3.8 Flash (Low)"
        },
        {
          "modelId": "claude-sonnet-4-6",
          "name": "Claude Sonnet 4.6 (Thinking)"
        },
        {
          "modelId": "claude-opus-4-6-thinking",
          "name": "Claude Opus 4.6 (Thinking)"
        },
        {
          "modelId": "gpt-oss-120b-medium",
          "name": "GPT-OSS 120B (Medium)"
        }
      ],
      "currentModelId": "gemini-4-hydrogen-high"
    },
    "modes": {
      "currentModeId": "default",
      "availableModes": [
        {
          "id": "default",
          "name": "Default",
          "description": "Ask before edits and commands, per your permission settings."
        },
        {
          "id": "accept-edits",
          "name": "Accept edits",
          "description": "Approve file edits in the workspace without asking."
        },
        {
          "id": "plan",
          "name": "Plan",
          "description": "Plan carefully before executing a task."
        }
      ]
    },
    "configOptions": [
      {
        "id": "model",
        "name": "Model",
        "category": "model",
        "type": "select",
        "currentValue": "gemini-4-hydrogen",
        "options": [
          {
            "value": "gemini-4-hydrogen",
            "name": "Gemini 4 Hydrogen"
          },
          {
            "value": "gemini-3.8-flash",
            "name": "Gemini 3.8 Flash"
          },
          {
            "value": "claude-sonnet-4-6",
            "name": "Claude Sonnet 4.6 (Thinking)"
          },
          {
            "value": "claude-opus-4-6-thinking",
            "name": "Claude Opus 4.6 (Thinking)"
          },
          {
            "value": "gpt-oss-120b-medium",
            "name": "GPT-OSS 120B (Medium)"
          }
        ]
      },
      {
        "id": "thought_level",
        "name": "Thinking Level",
        "category": "thought_level",
        "type": "select",
        "currentValue": "high",
        "options": [
          {
            "value": "low",
            "name": "Low"
          },
          {
            "value": "medium",
            "name": "Medium"
          },
          {
            "value": "high",
            "name": "High"
          },
          {
            "value": "xhigh",
            "name": "Extra"
          }
        ]
      },
      {
        "id": "mode",
        "name": "Mode",
        "category": "mode",
        "type": "select",
        "currentValue": "default",
        "options": [
          {
            "value": "default",
            "name": "Default",
            "description": "Ask before edits and commands, per your permission settings."
          },
          {
            "value": "accept-edits",
            "name": "Accept edits",
            "description": "Approve file edits in the workspace without asking."
          },
          {
            "value": "plan",
            "name": "Plan",
            "description": "Plan carefully before executing a task."
          }
        ]
      }
    ],
    "_meta": {
      "antigravity": {
        "tier": {
          "name": "Antigravity Starter Quota",
          "id": "free-tier",
          "upgradeUri": "https://antigravity.google/g1-upgrade"
        }
      }
    }
  },
  "id": "ef8c9931-da96-4ad6-90f8-247facae83be"
}
```

## #6     02:38:24.863 OUT (agy->Zed) NOTIFICATION session/update (available_commands_update) (6392B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "available_commands_update",
      "availableCommands": [
        {
          "name": "goal",
          "description": "Run until the specified goal is completely finished."
        },
        {
          "name": "compact",
          "description": "Compact the conversation now (summarize history to free up the context window)."
        },
        {
          "name": "schedule",
          "description": "Run an instruction on a recurring schedule or as a one-time timer."
        },
        {
          "name": "browser",
          "description": "Invoke a browser agent for web tasks."
        },
        {
          "name": "plan",
          "description": "Plan carefully before executing a task."
        },
        {
          "name": "grill-me",
          "description": "Interview me to align on a plan."
        },
        {
          "name": "learn",
          "description": "Reflect on recent successes or corrections to capture reusable skills or rules."
        },
        {
          "name": "agy-customizations",
          "description": "Comprehensive guide and reference for the Antigravity Customization System. Use to explain how customizations work, their loading priority, discovery mechanisms, and to guide the creation of skills, rules, plugins, hooks, and MCP servers."
        },
        {
          "name": "antigravity-guide",
          "description": "Provides a comprehensive guide, quick reference, and sitemap for Google Antigravity (AGY), including the Antigravity CLI (agy), Antigravity 2.0, Antigravity IDE, Python SDK, slash commands, keybindings, and customizations (skills, rules, MCP, sidecars). Activate this skill when the user asks questions about how to use, configure, or customize Antigravity, AGY, the agy CLI, the Antigravity IDE, or Antigravity 2.0."
        },
        {
          "name": "copywriting",
          "description": "When the user wants to write or rewrite page copy (homepage, landing, pricing, feature), or asks which headline, promise, or message to lead with. Diagnoses the input first (blank brief, real voice, or point edit) and changes only what it calls for. Claims must be supportable; a declined claim names the evidence that would unlock it. No AI tells like 'it's not X, it's Y' or 'no X, no Y, no Z'. For editing, see copy-editing. For emails, see emails. For the offer, see offers."
        },
        {
          "name": "frontend-design",
          "description": "Guidance for distinctive, intentional visual design when building new UI or reshaping an existing one. Helps with aesthetic direction, typography, and making choices that don't read as templated defaults."
        },
        {
          "name": "modern-web-guidance",
          "description": "Search tool for modern web development best practices. MANDATORY: Execute FIRST for all HTML/CSS and clientside JS tasks. Do NOT skip — web APIs evolve rapidly and training weights contain obsolete patterns.\nTrigger immediately for: modals/dialogs/popovers, tables, dark mode, anchor positioning, container queries, view transitions, scroll-driven animations, parallax/reveals, forms, validation, autofill, accessibility, custom selects, scrollbars, CWV (LCP, INP, CLS), content-visibility, fetch priority, image optimization, security, passkeys, HTML sanitization, web components, dates/timezones, built-in AI, WebAssembly, standard HTML/CSS/DOM in frameworks, etc.\nDO NOT trigger for: backend (SQL, ORMs, API routes), infra/scripts (CI/CD, Docker, Actions, Python/Go, Git), or tooling/trivial (Vite, tsconfig, ESLint, tests, copy/renames, 3P docs), etc."
        },
        {
          "name": "ponytail",
          "description": "Forces the laziest solution that actually works, simplest, shortest, most minimal. Channels a senior dev who has seen everything: question whether the task needs to exist at all (YAGNI), reach for the standard library before custom code, native platform features before dependencies, one line before fifty. Supports intensity levels: lite, full (default), ultra. Use whenever the user says \"ponytail\", \"be lazy\", \"lazy mode\", \"simplest solution\", \"minimal solution\", \"yagni\", \"do less\", or \"shortest path\", and whenever they complain about over-engineering, bloat, boilerplate, or unnecessary dependencies.\n"
        },
        {
          "name": "ponytail-audit",
          "description": "Whole-repo audit for over-engineering. Like ponytail-review, but scans the entire codebase instead of a diff: a ranked list of what to delete, simplify, or replace with stdlib/native equivalents. Use when the user says \"audit this codebase\", \"audit for over-engineering\", \"what can I delete from this repo\", \"find bloat\", \"ponytail-audit\", or \"/ponytail-audit\". One-shot report, does not apply fixes."
        },
        {
          "name": "ponytail-debt",
          "description": "Harvest every `ponytail:` comment in the codebase into a debt ledger, so the deliberate shortcuts and deferrals ponytail leaves behind get tracked instead of rotting into \"later means never\". Use when the user says \"ponytail debt\", \"/ponytail-debt\", \"what did ponytail defer\", \"list the shortcuts\", \"ponytail ledger\", or \"what did we mark to do later\". One-shot report, changes nothing."
        },
        {
          "name": "ponytail-help",
          "description": "Quick-reference card for all ponytail modes, skills, and commands. One-shot display, not a persistent mode. Trigger: /ponytail-help, \"ponytail help\", \"what ponytail commands\", \"how do I use ponytail\"."
        },
        {
          "name": "ponytail-review",
          "description": "Code review focused exclusively on over-engineering. Finds what to delete: reinvented standard library, unneeded dependencies, speculative abstractions, dead flexibility. One line per finding: location, what to cut, what replaces it. Use when the user says \"review for over-engineering\", \"what can we delete\", \"is this over-engineered\", \"simplify review\", or invokes /ponytail-review. Complements correctness-focused review, this one only hunts complexity."
        },
        {
          "name": "run-workflow",
          "description": "How to write and run a dynamic workflow script with the `run_workflow` tool: a Python script that orchestrates many agents with `agent`, `parallel`, `pipeline`, and `phase`. Use when a task splits into many independent or staged pieces of agent work (fan out over files, modules, bugs, or review angles, then aggregate), or when the user asks for a workflow. Don't use for a single delegated task (use a subagent) or for legacy workflow files (see migrate-workflows)."
        },
        {
          "name": "swarm",
          "description": "(Preview & Quota Heavy) Run a swarm: several agents working in parallel on one task, each in its own conversation, collaborating through a shared message board. Use when the work splits into pieces that can be done at the same time, or when a second pair of eyes should check the first pair's work."
        }
      ]
    }
  }
}
```

## #7     02:38:24.863 OUT (agy->Zed) NOTIFICATION session/update (usage_update) (172B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "usage_update",
      "used": 0,
      "size": 1048576
    }
  }
}
```

## #8     03:26:18.734 IN  (Zed->agy) REQUEST session/set_config_option id=9a33f7d4-2e2c-40ee-9870-af99cb3f0beb (207B)

```json
{
  "jsonrpc": "2.0",
  "id": "9a33f7d4-2e2c-40ee-9870-af99cb3f0beb",
  "method": "session/set_config_option",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "configId": "model",
    "value": "gemini-3.8-flash"
  }
}
```

## #9     03:26:18.737 OUT (agy->Zed) RESPONSE id=9a33f7d4-2e2c-40ee-9870-af99cb3f0beb [3.0 ms for session/set_config_option] (1152B)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "configOptions": [
      {
        "id": "model",
        "name": "Model",
        "category": "model",
        "type": "select",
        "currentValue": "gemini-3.8-flash",
        "options": [
          {
            "value": "gemini-4-hydrogen",
            "name": "Gemini 4 Hydrogen"
          },
          {
            "value": "gemini-3.8-flash",
            "name": "Gemini 3.8 Flash"
          },
          {
            "value": "claude-sonnet-4-6",
            "name": "Claude Sonnet 4.6 (Thinking)"
          },
          {
            "value": "claude-opus-4-6-thinking",
            "name": "Claude Opus 4.6 (Thinking)"
          },
          {
            "value": "gpt-oss-120b-medium",
            "name": "GPT-OSS 120B (Medium)"
          }
        ]
      },
      {
        "id": "thought_level",
        "name": "Thinking Level",
        "category": "thought_level",
        "type": "select",
        "currentValue": "high",
        "options": [
          {
            "value": "low",
            "name": "Low"
          },
          {
            "value": "medium",
            "name": "Medium"
          },
          {
            "value": "high",
            "name": "High"
          }
        ]
      },
      {
        "id": "mode",
        "name": "Mode",
        "category": "mode",
        "type": "select",
        "currentValue": "default",
        "options": [
          {
            "value": "default",
            "name": "Default",
            "description": "Ask before edits and commands, per your permission settings."
          },
          {
            "value": "accept-edits",
            "name": "Accept edits",
            "description": "Approve file edits in the workspace without asking."
          },
          {
            "value": "plan",
            "name": "Plan",
            "description": "Plan carefully before executing a task."
          }
        ]
      }
    ]
  },
  "id": "9a33f7d4-2e2c-40ee-9870-af99cb3f0beb"
}
```

## #10    03:26:18.738 OUT (agy->Zed) NOTIFICATION session/update (config_option_update) (1235B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "config_option_update",
      "configOptions": [
        {
          "id": "model",
          "name": "Model",
          "category": "model",
          "type": "select",
          "currentValue": "gemini-3.8-flash",
          "options": [
            {
              "value": "gemini-4-hydrogen",
              "name": "Gemini 4 Hydrogen"
            },
            {
              "value": "gemini-3.8-flash",
              "name": "Gemini 3.8 Flash"
            },
            {
              "value": "claude-sonnet-4-6",
              "name": "Claude Sonnet 4.6 (Thinking)"
            },
            {
              "value": "claude-opus-4-6-thinking",
              "name": "Claude Opus 4.6 (Thinking)"
            },
            {
              "value": "gpt-oss-120b-medium",
              "name": "GPT-OSS 120B (Medium)"
            }
          ]
        },
        {
          "id": "thought_level",
          "name": "Thinking Level",
          "category": "thought_level",
          "type": "select",
          "currentValue": "high",
          "options": [
            {
              "value": "low",
              "name": "Low"
            },
            {
              "value": "medium",
              "name": "Medium"
            },
            {
              "value": "high",
              "name": "High"
            }
          ]
        },
        {
          "id": "mode",
          "name": "Mode",
          "category": "mode",
          "type": "select",
          "currentValue": "default",
          "options": [
            {
              "value": "default",
              "name": "Default",
              "description": "Ask before edits and commands, per your permission settings."
            },
            {
              "value": "accept-edits",
              "name": "Accept edits",
              "description": "Approve file edits in the workspace without asking."
            },
            {
              "value": "plan",
              "name": "Plan",
              "description": "Plan carefully before executing a task."
            }
          ]
        }
      ]
    }
  }
}
```

## #11    03:26:18.761 OUT (agy->Zed) NOTIFICATION session/update (available_commands_update) (6392B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "available_commands_update",
      "availableCommands": [
        {
          "name": "goal",
          "description": "Run until the specified goal is completely finished."
        },
        {
          "name": "compact",
          "description": "Compact the conversation now (summarize history to free up the context window)."
        },
        {
          "name": "schedule",
          "description": "Run an instruction on a recurring schedule or as a one-time timer."
        },
        {
          "name": "browser",
          "description": "Invoke a browser agent for web tasks."
        },
        {
          "name": "plan",
          "description": "Plan carefully before executing a task."
        },
        {
          "name": "grill-me",
          "description": "Interview me to align on a plan."
        },
        {
          "name": "learn",
          "description": "Reflect on recent successes or corrections to capture reusable skills or rules."
        },
        {
          "name": "agy-customizations",
          "description": "Comprehensive guide and reference for the Antigravity Customization System. Use to explain how customizations work, their loading priority, discovery mechanisms, and to guide the creation of skills, rules, plugins, hooks, and MCP servers."
        },
        {
          "name": "antigravity-guide",
          "description": "Provides a comprehensive guide, quick reference, and sitemap for Google Antigravity (AGY), including the Antigravity CLI (agy), Antigravity 2.0, Antigravity IDE, Python SDK, slash commands, keybindings, and customizations (skills, rules, MCP, sidecars). Activate this skill when the user asks questions about how to use, configure, or customize Antigravity, AGY, the agy CLI, the Antigravity IDE, or Antigravity 2.0."
        },
        {
          "name": "copywriting",
          "description": "When the user wants to write or rewrite page copy (homepage, landing, pricing, feature), or asks which headline, promise, or message to lead with. Diagnoses the input first (blank brief, real voice, or point edit) and changes only what it calls for. Claims must be supportable; a declined claim names the evidence that would unlock it. No AI tells like 'it's not X, it's Y' or 'no X, no Y, no Z'. For editing, see copy-editing. For emails, see emails. For the offer, see offers."
        },
        {
          "name": "frontend-design",
          "description": "Guidance for distinctive, intentional visual design when building new UI or reshaping an existing one. Helps with aesthetic direction, typography, and making choices that don't read as templated defaults."
        },
        {
          "name": "modern-web-guidance",
          "description": "Search tool for modern web development best practices. MANDATORY: Execute FIRST for all HTML/CSS and clientside JS tasks. Do NOT skip — web APIs evolve rapidly and training weights contain obsolete patterns.\nTrigger immediately for: modals/dialogs/popovers, tables, dark mode, anchor positioning, container queries, view transitions, scroll-driven animations, parallax/reveals, forms, validation, autofill, accessibility, custom selects, scrollbars, CWV (LCP, INP, CLS), content-visibility, fetch priority, image optimization, security, passkeys, HTML sanitization, web components, dates/timezones, built-in AI, WebAssembly, standard HTML/CSS/DOM in frameworks, etc.\nDO NOT trigger for: backend (SQL, ORMs, API routes), infra/scripts (CI/CD, Docker, Actions, Python/Go, Git), or tooling/trivial (Vite, tsconfig, ESLint, tests, copy/renames, 3P docs), etc."
        },
        {
          "name": "ponytail",
          "description": "Forces the laziest solution that actually works, simplest, shortest, most minimal. Channels a senior dev who has seen everything: question whether the task needs to exist at all (YAGNI), reach for the standard library before custom code, native platform features before dependencies, one line before fifty. Supports intensity levels: lite, full (default), ultra. Use whenever the user says \"ponytail\", \"be lazy\", \"lazy mode\", \"simplest solution\", \"minimal solution\", \"yagni\", \"do less\", or \"shortest path\", and whenever they complain about over-engineering, bloat, boilerplate, or unnecessary dependencies.\n"
        },
        {
          "name": "ponytail-audit",
          "description": "Whole-repo audit for over-engineering. Like ponytail-review, but scans the entire codebase instead of a diff: a ranked list of what to delete, simplify, or replace with stdlib/native equivalents. Use when the user says \"audit this codebase\", \"audit for over-engineering\", \"what can I delete from this repo\", \"find bloat\", \"ponytail-audit\", or \"/ponytail-audit\". One-shot report, does not apply fixes."
        },
        {
          "name": "ponytail-debt",
          "description": "Harvest every `ponytail:` comment in the codebase into a debt ledger, so the deliberate shortcuts and deferrals ponytail leaves behind get tracked instead of rotting into \"later means never\". Use when the user says \"ponytail debt\", \"/ponytail-debt\", \"what did ponytail defer\", \"list the shortcuts\", \"ponytail ledger\", or \"what did we mark to do later\". One-shot report, changes nothing."
        },
        {
          "name": "ponytail-help",
          "description": "Quick-reference card for all ponytail modes, skills, and commands. One-shot display, not a persistent mode. Trigger: /ponytail-help, \"ponytail help\", \"what ponytail commands\", \"how do I use ponytail\"."
        },
        {
          "name": "ponytail-review",
          "description": "Code review focused exclusively on over-engineering. Finds what to delete: reinvented standard library, unneeded dependencies, speculative abstractions, dead flexibility. One line per finding: location, what to cut, what replaces it. Use when the user says \"review for over-engineering\", \"what can we delete\", \"is this over-engineered\", \"simplify review\", or invokes /ponytail-review. Complements correctness-focused review, this one only hunts complexity."
        },
        {
          "name": "run-workflow",
          "description": "How to write and run a dynamic workflow script with the `run_workflow` tool: a Python script that orchestrates many agents with `agent`, `parallel`, `pipeline`, and `phase`. Use when a task splits into many independent or staged pieces of agent work (fan out over files, modules, bugs, or review angles, then aggregate), or when the user asks for a workflow. Don't use for a single delegated task (use a subagent) or for legacy workflow files (see migrate-workflows)."
        },
        {
          "name": "swarm",
          "description": "(Preview & Quota Heavy) Run a swarm: several agents working in parallel on one task, each in its own conversation, collaborating through a shared message board. Use when the work splits into pieces that can be done at the same time, or when a second pair of eyes should check the first pair's work."
        }
      ]
    }
  }
}
```

## #12    03:26:21.157 IN  (Zed->agy) REQUEST session/set_config_option id=50528873-a9e9-4c78-9b33-6dcb5f3149fe (202B)

```json
{
  "jsonrpc": "2.0",
  "id": "50528873-a9e9-4c78-9b33-6dcb5f3149fe",
  "method": "session/set_config_option",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "configId": "thought_level",
    "value": "low"
  }
}
```

## #13    03:26:21.159 OUT (agy->Zed) RESPONSE id=50528873-a9e9-4c78-9b33-6dcb5f3149fe [1.5 ms for session/set_config_option] (1151B)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "configOptions": [
      {
        "id": "model",
        "name": "Model",
        "category": "model",
        "type": "select",
        "currentValue": "gemini-3.8-flash",
        "options": [
          {
            "value": "gemini-4-hydrogen",
            "name": "Gemini 4 Hydrogen"
          },
          {
            "value": "gemini-3.8-flash",
            "name": "Gemini 3.8 Flash"
          },
          {
            "value": "claude-sonnet-4-6",
            "name": "Claude Sonnet 4.6 (Thinking)"
          },
          {
            "value": "claude-opus-4-6-thinking",
            "name": "Claude Opus 4.6 (Thinking)"
          },
          {
            "value": "gpt-oss-120b-medium",
            "name": "GPT-OSS 120B (Medium)"
          }
        ]
      },
      {
        "id": "thought_level",
        "name": "Thinking Level",
        "category": "thought_level",
        "type": "select",
        "currentValue": "low",
        "options": [
          {
            "value": "low",
            "name": "Low"
          },
          {
            "value": "medium",
            "name": "Medium"
          },
          {
            "value": "high",
            "name": "High"
          }
        ]
      },
      {
        "id": "mode",
        "name": "Mode",
        "category": "mode",
        "type": "select",
        "currentValue": "default",
        "options": [
          {
            "value": "default",
            "name": "Default",
            "description": "Ask before edits and commands, per your permission settings."
          },
          {
            "value": "accept-edits",
            "name": "Accept edits",
            "description": "Approve file edits in the workspace without asking."
          },
          {
            "value": "plan",
            "name": "Plan",
            "description": "Plan carefully before executing a task."
          }
        ]
      }
    ]
  },
  "id": "50528873-a9e9-4c78-9b33-6dcb5f3149fe"
}
```

## #14    03:26:21.159 OUT (agy->Zed) NOTIFICATION session/update (config_option_update) (1234B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "config_option_update",
      "configOptions": [
        {
          "id": "model",
          "name": "Model",
          "category": "model",
          "type": "select",
          "currentValue": "gemini-3.8-flash",
          "options": [
            {
              "value": "gemini-4-hydrogen",
              "name": "Gemini 4 Hydrogen"
            },
            {
              "value": "gemini-3.8-flash",
              "name": "Gemini 3.8 Flash"
            },
            {
              "value": "claude-sonnet-4-6",
              "name": "Claude Sonnet 4.6 (Thinking)"
            },
            {
              "value": "claude-opus-4-6-thinking",
              "name": "Claude Opus 4.6 (Thinking)"
            },
            {
              "value": "gpt-oss-120b-medium",
              "name": "GPT-OSS 120B (Medium)"
            }
          ]
        },
        {
          "id": "thought_level",
          "name": "Thinking Level",
          "category": "thought_level",
          "type": "select",
          "currentValue": "low",
          "options": [
            {
              "value": "low",
              "name": "Low"
            },
            {
              "value": "medium",
              "name": "Medium"
            },
            {
              "value": "high",
              "name": "High"
            }
          ]
        },
        {
          "id": "mode",
          "name": "Mode",
          "category": "mode",
          "type": "select",
          "currentValue": "default",
          "options": [
            {
              "value": "default",
              "name": "Default",
              "description": "Ask before edits and commands, per your permission settings."
            },
            {
              "value": "accept-edits",
              "name": "Accept edits",
              "description": "Approve file edits in the workspace without asking."
            },
            {
              "value": "plan",
              "name": "Plan",
              "description": "Plan carefully before executing a task."
            }
          ]
        }
      ]
    }
  }
}
```

## #15    03:26:21.169 OUT (agy->Zed) NOTIFICATION session/update (available_commands_update) (6392B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "available_commands_update",
      "availableCommands": [
        {
          "name": "goal",
          "description": "Run until the specified goal is completely finished."
        },
        {
          "name": "compact",
          "description": "Compact the conversation now (summarize history to free up the context window)."
        },
        {
          "name": "schedule",
          "description": "Run an instruction on a recurring schedule or as a one-time timer."
        },
        {
          "name": "browser",
          "description": "Invoke a browser agent for web tasks."
        },
        {
          "name": "plan",
          "description": "Plan carefully before executing a task."
        },
        {
          "name": "grill-me",
          "description": "Interview me to align on a plan."
        },
        {
          "name": "learn",
          "description": "Reflect on recent successes or corrections to capture reusable skills or rules."
        },
        {
          "name": "agy-customizations",
          "description": "Comprehensive guide and reference for the Antigravity Customization System. Use to explain how customizations work, their loading priority, discovery mechanisms, and to guide the creation of skills, rules, plugins, hooks, and MCP servers."
        },
        {
          "name": "antigravity-guide",
          "description": "Provides a comprehensive guide, quick reference, and sitemap for Google Antigravity (AGY), including the Antigravity CLI (agy), Antigravity 2.0, Antigravity IDE, Python SDK, slash commands, keybindings, and customizations (skills, rules, MCP, sidecars). Activate this skill when the user asks questions about how to use, configure, or customize Antigravity, AGY, the agy CLI, the Antigravity IDE, or Antigravity 2.0."
        },
        {
          "name": "copywriting",
          "description": "When the user wants to write or rewrite page copy (homepage, landing, pricing, feature), or asks which headline, promise, or message to lead with. Diagnoses the input first (blank brief, real voice, or point edit) and changes only what it calls for. Claims must be supportable; a declined claim names the evidence that would unlock it. No AI tells like 'it's not X, it's Y' or 'no X, no Y, no Z'. For editing, see copy-editing. For emails, see emails. For the offer, see offers."
        },
        {
          "name": "frontend-design",
          "description": "Guidance for distinctive, intentional visual design when building new UI or reshaping an existing one. Helps with aesthetic direction, typography, and making choices that don't read as templated defaults."
        },
        {
          "name": "modern-web-guidance",
          "description": "Search tool for modern web development best practices. MANDATORY: Execute FIRST for all HTML/CSS and clientside JS tasks. Do NOT skip — web APIs evolve rapidly and training weights contain obsolete patterns.\nTrigger immediately for: modals/dialogs/popovers, tables, dark mode, anchor positioning, container queries, view transitions, scroll-driven animations, parallax/reveals, forms, validation, autofill, accessibility, custom selects, scrollbars, CWV (LCP, INP, CLS), content-visibility, fetch priority, image optimization, security, passkeys, HTML sanitization, web components, dates/timezones, built-in AI, WebAssembly, standard HTML/CSS/DOM in frameworks, etc.\nDO NOT trigger for: backend (SQL, ORMs, API routes), infra/scripts (CI/CD, Docker, Actions, Python/Go, Git), or tooling/trivial (Vite, tsconfig, ESLint, tests, copy/renames, 3P docs), etc."
        },
        {
          "name": "ponytail",
          "description": "Forces the laziest solution that actually works, simplest, shortest, most minimal. Channels a senior dev who has seen everything: question whether the task needs to exist at all (YAGNI), reach for the standard library before custom code, native platform features before dependencies, one line before fifty. Supports intensity levels: lite, full (default), ultra. Use whenever the user says \"ponytail\", \"be lazy\", \"lazy mode\", \"simplest solution\", \"minimal solution\", \"yagni\", \"do less\", or \"shortest path\", and whenever they complain about over-engineering, bloat, boilerplate, or unnecessary dependencies.\n"
        },
        {
          "name": "ponytail-audit",
          "description": "Whole-repo audit for over-engineering. Like ponytail-review, but scans the entire codebase instead of a diff: a ranked list of what to delete, simplify, or replace with stdlib/native equivalents. Use when the user says \"audit this codebase\", \"audit for over-engineering\", \"what can I delete from this repo\", \"find bloat\", \"ponytail-audit\", or \"/ponytail-audit\". One-shot report, does not apply fixes."
        },
        {
          "name": "ponytail-debt",
          "description": "Harvest every `ponytail:` comment in the codebase into a debt ledger, so the deliberate shortcuts and deferrals ponytail leaves behind get tracked instead of rotting into \"later means never\". Use when the user says \"ponytail debt\", \"/ponytail-debt\", \"what did ponytail defer\", \"list the shortcuts\", \"ponytail ledger\", or \"what did we mark to do later\". One-shot report, changes nothing."
        },
        {
          "name": "ponytail-help",
          "description": "Quick-reference card for all ponytail modes, skills, and commands. One-shot display, not a persistent mode. Trigger: /ponytail-help, \"ponytail help\", \"what ponytail commands\", \"how do I use ponytail\"."
        },
        {
          "name": "ponytail-review",
          "description": "Code review focused exclusively on over-engineering. Finds what to delete: reinvented standard library, unneeded dependencies, speculative abstractions, dead flexibility. One line per finding: location, what to cut, what replaces it. Use when the user says \"review for over-engineering\", \"what can we delete\", \"is this over-engineered\", \"simplify review\", or invokes /ponytail-review. Complements correctness-focused review, this one only hunts complexity."
        },
        {
          "name": "run-workflow",
          "description": "How to write and run a dynamic workflow script with the `run_workflow` tool: a Python script that orchestrates many agents with `agent`, `parallel`, `pipeline`, and `phase`. Use when a task splits into many independent or staged pieces of agent work (fan out over files, modules, bugs, or review angles, then aggregate), or when the user asks for a workflow. Don't use for a single delegated task (use a subagent) or for legacy workflow files (see migrate-workflows)."
        },
        {
          "name": "swarm",
          "description": "(Preview & Quota Heavy) Run a swarm: several agents working in parallel on one task, each in its own conversation, collaborating through a shared message board. Use when the work splits into pieces that can be done at the same time, or when a second pair of eyes should check the first pair's work."
        }
      ]
    }
  }
}
```

## #16    03:26:26.965 IN  (Zed->agy) REQUEST session/prompt id=80a4a47d-fd81-4168-81e9-07d6590e368e (228B)

```json
{
  "jsonrpc": "2.0",
  "id": "80a4a47d-fd81-4168-81e9-07d6590e368e",
  "method": "session/prompt",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "prompt": [
      {
        "type": "text",
        "text": "[CASE-01-text] Reply with exactly: ACK-01"
      }
    ]
  }
}
```

## #17    03:26:28.021 OUT (agy->Zed) NOTIFICATION session/update (session_info_update) (190B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "session_info_update",
      "title": "System Test Response ACK"
    }
  }
}
```

## #18    03:26:35.375 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (195B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "ACK-"
      }
    }
  }
}
```

## #19    03:26:35.375 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (193B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "01"
      }
    }
  }
}
```

## #20    03:26:35.521 OUT (agy->Zed) NOTIFICATION session/update (usage_update) (176B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "usage_update",
      "used": 17596,
      "size": 1048576
    }
  }
}
```

## #21    03:26:35.531 OUT (agy->Zed) RESPONSE id=80a4a47d-fd81-4168-81e9-07d6590e368e [8566.8 ms for session/prompt] (225B)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "stopReason": "end_turn",
    "usage": {
      "inputTokens": 17592,
      "outputTokens": 4,
      "cachedReadTokens": 0,
      "cachedWriteTokens": 0,
      "thoughtTokens": 0,
      "totalTokens": 17596
    }
  },
  "id": "80a4a47d-fd81-4168-81e9-07d6590e368e"
}
```

## #22    03:26:58.034 IN  (Zed->agy) REQUEST session/prompt id=8bc8882f-8e1c-4956-8385-87aa92583c78 (251B)

```json
{
  "jsonrpc": "2.0",
  "id": "8bc8882f-8e1c-4956-8385-87aa92583c78",
  "method": "session/prompt",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "prompt": [
      {
        "type": "text",
        "text": "[CASE-02-thought] Solve 17*23 step by step, tampilkan reasoning."
      }
    ]
  }
}
```

## #23    03:27:02.073 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (262B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "Berikut adalah penalaran dan langkah-langkah penyelesaian perkalian **1"
      }
    }
  }
}
```

## #24    03:27:02.074 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (267B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "7 × 23**:\n\n### Pendekatan 1: Metode Aljabar (Selisih Kuadrat / Difference"
      }
    }
  }
}
```

## #25    03:27:02.239 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (262B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": " of Squares)\n**Penalaran:**\nKedua angka, 17 dan 23, simetris terhadap"
      }
    }
  }
}
```

## #26    03:27:02.423 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (233B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": " angka 20:\n- $17 = 20 - 3$\n- $23 = 20 + "
      }
    }
  }
}
```

## #27    03:27:02.628 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (262B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "3$\n\nBentuk ini sesuai dengan identitas aljabar:\n$$(a - b)(a + b) = a"
      }
    }
  }
}
```

## #28    03:27:02.787 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (241B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "^2 - b^2$$\n\nDengan $a = 20$ dan $b = 3$:\n1. Hit"
      }
    }
  }
}
```

## #29    03:27:03.033 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (236B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "ung $a^2$:\n   $$20^2 = 400$$\n2. Hitung $b^2"
      }
    }
  }
}
```

## #30    03:27:03.155 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (236B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "$:\n   $$3^2 = 9$$\n3. Kurangkan:\n   $$400 -"
      }
    }
  }
}
```

## #31    03:27:03.312 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (254B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": " 9 = 391$$\n\n---\n\n### Pendekatan 2: Metode Distributif (Peng"
      }
    }
  }
}
```

## #32    03:27:03.620 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (305B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "uraian Nilai Tempat)\n**Penalaran:**\nUraikan salah satu bilangan menjadi puluhan dan satuan agar perkalian mental"
      }
    }
  }
}
```

## #33    03:27:03.926 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (251B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": " lebih mudah:\n$$17 \\times 23 = 17 \\times (20 + 3)$$\n\n1."
      }
    }
  }
}
```

## #34    03:27:04.131 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (255B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": " Kalikan dengan puluhan:\n   $$17 \\times 20 = 340$$\n2. Kalikan"
      }
    }
  }
}
```

## #35    03:27:04.336 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (258B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": " dengan satuan:\n   $$17 \\times 3 = 51$$\n3. Jumlahkan kedua hasil"
      }
    }
  }
}
```

## #36    03:27:04.439 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (250B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": " parsial:\n   $$340 + 51 = 391$$\n\n---\n\n**Hasil Akhir:**"
      }
    }
  }
}
```

## #37    03:27:04.643 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (216B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "\n$$17 \\times 23 = 391$$"
      }
    }
  }
}
```

## #38    03:27:04.747 OUT (agy->Zed) NOTIFICATION session/update (usage_update) (176B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "usage_update",
      "used": 18060,
      "size": 1048576
    }
  }
}
```

## #39    03:27:04.756 OUT (agy->Zed) RESPONSE id=8bc8882f-8e1c-4956-8385-87aa92583c78 [6722.5 ms for session/prompt] (230B)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "stopReason": "end_turn",
    "usage": {
      "inputTokens": 2144,
      "outputTokens": 375,
      "cachedReadTokens": 15541,
      "cachedWriteTokens": 0,
      "thoughtTokens": 0,
      "totalTokens": 18060
    }
  },
  "id": "8bc8882f-8e1c-4956-8385-87aa92583c78"
}
```

## #40    03:29:15.426 IN  (Zed->agy) REQUEST session/prompt id=b4fc6481-1f43-463a-be2a-399bfc530bbb (307B)

```json
{
  "jsonrpc": "2.0",
  "id": "b4fc6481-1f43-463a-be2a-399bfc530bbb",
  "method": "session/prompt",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "prompt": [
      {
        "type": "text",
        "text": "[CASE-03-read] Read /media/shukoi/DATA/img/go-projects/agy-gateway/go.mod in this workspace and tell me the module name."
      }
    ]
  }
}
```

## #41    03:29:20.877 OUT (agy->Zed) NOTIFICATION session/update (usage_update) (176B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "usage_update",
      "used": 18215,
      "size": 1048576
    }
  }
}
```

## #42    03:29:20.882 OUT (agy->Zed) NOTIFICATION session/update (tool_call) (574B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "tool_call",
      "toolCallId": "call_2737784179388677306",
      "name": "read_file",
      "args": {
        "EndLine": 10,
        "Path": "/media/shukoi/DATA/img/go-projects/agy-gateway/go.mod",
        "StartLine": 1
      },
      "status": "in_progress",
      "kind": "read",
      "title": "File ../../go-projects/agy-gateway/go.mod",
      "locations": [
        {
          "path": "/media/shukoi/DATA/img/go-projects/agy-gateway/go.mod"
        }
      ],
      "rawInput": {
        "EndLine": 10,
        "Path": "/media/shukoi/DATA/img/go-projects/agy-gateway/go.mod",
        "StartLine": 1
      }
    }
  }
}
```

## #43    03:29:20.885 OUT (agy->Zed) NOTIFICATION session/update (tool_call_update) (579B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "tool_call_update",
      "toolCallId": "call_2737784179388677306",
      "name": "read_file",
      "args": {
        "EndLine": 10,
        "Path": "/media/shukoi/DATA/img/go-projects/agy-gateway/go.mod",
        "StartLine": 1
      },
      "status": "completed",
      "kind": "read",
      "title": "File ../../go-projects/agy-gateway/go.mod",
      "locations": [
        {
          "path": "/media/shukoi/DATA/img/go-projects/agy-gateway/go.mod"
        }
      ],
      "rawInput": {
        "EndLine": 10,
        "Path": "/media/shukoi/DATA/img/go-projects/agy-gateway/go.mod",
        "StartLine": 1
      }
    }
  }
}
```

## #44    03:29:24.326 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (202B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "Nama module"
      }
    }
  }
}
```

## #45    03:29:24.327 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (236B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": " di [go.mod](file:///media/shukoi/DATA/img/go"
      }
    }
  }
}
```

## #46    03:29:24.328 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (256B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "-projects/agy-gateway/go.mod#L1) adalah:\n\n```\nagy-gateway\n```"
      }
    }
  }
}
```

## #47    03:29:24.419 OUT (agy->Zed) NOTIFICATION session/update (usage_update) (176B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "usage_update",
      "used": 18465,
      "size": 1048576
    }
  }
}
```

## #48    03:29:24.426 OUT (agy->Zed) RESPONSE id=b4fc6481-1f43-463a-be2a-399bfc530bbb [9000.7 ms for session/prompt] (229B)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "stopReason": "end_turn",
    "usage": {
      "inputTokens": 4818,
      "outputTokens": 93,
      "cachedReadTokens": 31769,
      "cachedWriteTokens": 0,
      "thoughtTokens": 0,
      "totalTokens": 36680
    }
  },
  "id": "b4fc6481-1f43-463a-be2a-399bfc530bbb"
}
```

## #49    03:31:04.967 IN  (Zed->agy) REQUEST session/prompt id=e4dc8153-f326-42fd-9b96-0594d5450daf (280B)

```json
{
  "jsonrpc": "2.0",
  "id": "e4dc8153-f326-42fd-9b96-0594d5450daf",
  "method": "session/prompt",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "prompt": [
      {
        "type": "text",
        "text": "[CASE-04-edit] Buat file /tmp/probe/hello.txt berisi \"hi\". Tanya saya dulu sebelum menulis."
      }
    ]
  }
}
```

## #50    03:31:11.226 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (202B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "Apakah Anda"
      }
    }
  }
}
```

## #51    03:31:11.226 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (261B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": " mengizinkan saya untuk membuat file `/tmp/probe/hello.txt` dengan isi"
      }
    }
  }
}
```

## #52    03:31:11.227 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (201B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": " `\"hi\"`?"
      }
    }
  }
}
```

## #53    03:31:11.237 OUT (agy->Zed) NOTIFICATION session/update (usage_update) (176B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "usage_update",
      "used": 18584,
      "size": 1048576
    }
  }
}
```

## #54    03:31:11.244 OUT (agy->Zed) RESPONSE id=e4dc8153-f326-42fd-9b96-0594d5450daf [6277.0 ms for session/prompt] (229B)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "stopReason": "end_turn",
    "usage": {
      "inputTokens": 2183,
      "outputTokens": 24,
      "cachedReadTokens": 16377,
      "cachedWriteTokens": 0,
      "thoughtTokens": 0,
      "totalTokens": 18584
    }
  },
  "id": "e4dc8153-f326-42fd-9b96-0594d5450daf"
}
```

## #55    03:31:15.703 IN  (Zed->agy) REQUEST session/prompt id=d21d7111-6623-4607-8264-ea40cdcb2d26 (189B)

```json
{
  "jsonrpc": "2.0",
  "id": "d21d7111-6623-4607-8264-ea40cdcb2d26",
  "method": "session/prompt",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "prompt": [
      {
        "type": "text",
        "text": "ya"
      }
    ]
  }
}
```

## #56    03:31:20.152 OUT (agy->Zed) NOTIFICATION session/update (usage_update) (176B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "usage_update",
      "used": 18684,
      "size": 1048576
    }
  }
}
```

## #57    03:31:20.160 OUT (agy->Zed) NOTIFICATION session/update (tool_call) (487B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "tool_call",
      "toolCallId": "call_9587217137894174939",
      "name": "write_file",
      "args": {
        "Content": "hi",
        "Overwrite": true,
        "Path": "/tmp/probe/hello.txt"
      },
      "status": "in_progress",
      "kind": "edit",
      "title": "File ../../../../../../tmp/probe/hello.txt",
      "locations": [
        {
          "path": "/tmp/probe/hello.txt"
        }
      ],
      "rawInput": {
        "Content": "hi",
        "Overwrite": true,
        "Path": "/tmp/probe/hello.txt"
      }
    }
  }
}
```

## #58    03:31:20.165 OUT (agy->Zed) NOTIFICATION session/update (tool_call_update) (580B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "tool_call_update",
      "toolCallId": "call_9587217137894174939",
      "name": "write_file",
      "args": {
        "Content": "hi",
        "Overwrite": true,
        "Path": "/tmp/probe/hello.txt"
      },
      "status": "completed",
      "kind": "edit",
      "title": "File ../../../../../../tmp/probe/hello.txt",
      "locations": [
        {
          "path": "/tmp/probe/hello.txt"
        }
      ],
      "rawInput": {
        "Content": "hi",
        "Overwrite": true,
        "Path": "/tmp/probe/hello.txt"
      },
      "rawOutput": {},
      "content": [
        {
          "type": "diff",
          "path": "/tmp/probe/hello.txt",
          "newText": "hi"
        }
      ]
    }
  }
}
```

## #59    03:31:23.726 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (201B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "File telah"
      }
    }
  }
}
```

## #60    03:31:23.729 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (247B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": " berhasil dibuat di [`/tmp/probe/hello.txt`](file:///tmp"
      }
    }
  }
}
```

## #61    03:31:23.730 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (229B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "/probe/hello.txt) dengan isi `\"hi\"`."
      }
    }
  }
}
```

## #62    03:31:23.819 OUT (agy->Zed) NOTIFICATION session/update (usage_update) (176B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "usage_update",
      "used": 18918,
      "size": 1048576
    }
  }
}
```

## #63    03:31:23.833 OUT (agy->Zed) RESPONSE id=d21d7111-6623-4607-8264-ea40cdcb2d26 [8130.3 ms for session/prompt] (229B)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "stopReason": "end_turn",
    "usage": {
      "inputTokens": 4406,
      "outputTokens": 64,
      "cachedReadTokens": 33132,
      "cachedWriteTokens": 0,
      "thoughtTokens": 0,
      "totalTokens": 37602
    }
  },
  "id": "d21d7111-6623-4607-8264-ea40cdcb2d26"
}
```

## #64    03:31:29.355 IN  (Zed->agy) REQUEST session/prompt id=8e00064c-45e3-41e1-aaae-361c62397b99 (233B)

```json
{
  "jsonrpc": "2.0",
  "id": "8e00064c-45e3-41e1-aaae-361c62397b99",
  "method": "session/prompt",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "prompt": [
      {
        "type": "text",
        "text": "[CASE-05-exec] Jalankan uname -a di workspace."
      }
    ]
  }
}
```

## #65    03:31:34.470 OUT (agy->Zed) NOTIFICATION session/update (usage_update) (176B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "usage_update",
      "used": 19038,
      "size": 1048576
    }
  }
}
```

## #66    03:31:34.476 OUT (agy->Zed) NOTIFICATION session/update (tool_call) (446B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "tool_call",
      "toolCallId": "call_15308777120579027757",
      "name": "run_command",
      "args": {
        "CommandLine": "uname -a",
        "WaitMsBeforeAsync": 5000,
        "toolSummary": "Run uname -a"
      },
      "status": "in_progress",
      "kind": "execute",
      "title": "uname -a",
      "rawInput": {
        "CommandLine": "uname -a",
        "WaitMsBeforeAsync": 5000,
        "toolSummary": "Run uname -a"
      }
    }
  }
}
```

## #67    03:31:34.490 OUT (agy->Zed) NOTIFICATION session/update (tool_call_update) (1072B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "tool_call_update",
      "toolCallId": "call_15308777120579027757",
      "name": "run_command",
      "args": {
        "CommandLine": "uname -a",
        "WaitMsBeforeAsync": 5000,
        "toolSummary": "Run uname -a"
      },
      "status": "completed",
      "kind": "execute",
      "title": "uname -a",
      "rawInput": {
        "CommandLine": "uname -a",
        "WaitMsBeforeAsync": 5000,
        "toolSummary": "Run uname -a"
      },
      "rawOutput": {
        "output": "Created At: 2026-11-28T10:31:34+07:00\nCompleted At: 2026-11-28T10:31:34+07:00\nCommand exited with code 0.\n\nCommand output:\nLinux shukoi 7.0.0-44-generic #44~24.04.1-Ubuntu SMP PREEMPT_DYNAMIC Tue Nov 10 20:33:11 UTC 2 x86_64 x86_64 x86_64 GNU/Linux\r\n",
        "exit_code": 0
      },
      "content": [
        {
          "type": "content",
          "content": {
            "type": "text",
            "text": "Created At: 2026-11-28T10:31:34+07:00\nCompleted At: 2026-11-28T10:31:34+07:00\nCommand exited with code 0.\n\nCommand output:\nLinux shukoi 7.0.0-44-generic #44~24.04.1-Ubuntu SMP PREEMPT_DYNAMIC Tue Nov 10 20:33:11 UTC 2 x86_64 x86_64 x86_64 GNU/Linux\r\n"
          }
        }
      ]
    }
  }
}
```

## #68    03:31:36.337 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (199B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "Hasil ek"
      }
    }
  }
}
```

## #69    03:31:36.342 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (235B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "sekusi `uname -a`:\n\n```bash\nLinux shukoi "
      }
    }
  }
}
```

## #70    03:31:36.435 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (230B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "7.0.0-44-generic #44~24.04.1-Ubuntu SMP"
      }
    }
  }
}
```

## #71    03:31:36.546 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (237B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": " PREEMPT_DYNAMIC Tue Nov 10 20:33:11 UTC 2 x86"
      }
    }
  }
}
```

## #72    03:31:36.649 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (223B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "_64 x86_64 x86_64 GNU/Linux\n```"
      }
    }
  }
}
```

## #73    03:31:36.683 OUT (agy->Zed) NOTIFICATION session/update (usage_update) (176B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "usage_update",
      "used": 19281,
      "size": 1048576
    }
  }
}
```

## #74    03:31:36.692 OUT (agy->Zed) RESPONSE id=8e00064c-45e3-41e1-aaae-361c62397b99 [7337.3 ms for session/prompt] (230B)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "stopReason": "end_turn",
    "usage": {
      "inputTokens": 4383,
      "outputTokens": 124,
      "cachedReadTokens": 33812,
      "cachedWriteTokens": 0,
      "thoughtTokens": 0,
      "totalTokens": 38319
    }
  },
  "id": "8e00064c-45e3-41e1-aaae-361c62397b99"
}
```

## #75    03:31:49.453 IN  (Zed->agy) REQUEST session/prompt id=0c1e5de5-154d-4e25-8d1c-03589f1678e6 (287B)

```json
{
  "jsonrpc": "2.0",
  "id": "0c1e5de5-154d-4e25-8d1c-03589f1678e6",
  "method": "session/prompt",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "prompt": [
      {
        "type": "text",
        "text": "[CASE-06-parallel] Read go.mod dan README.md dalam satu langkah, beri satu baris dari masing-masing."
      }
    ]
  }
}
```

## #76    03:31:53.734 OUT (agy->Zed) NOTIFICATION session/update (usage_update) (176B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "usage_update",
      "used": 19472,
      "size": 1048576
    }
  }
}
```

## #77    03:31:53.741 OUT (agy->Zed) NOTIFICATION session/update (tool_call) (573B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "tool_call",
      "toolCallId": "call_14212486540056749912",
      "name": "read_file",
      "args": {
        "EndLine": 1,
        "Path": "/media/shukoi/DATA/img/go-projects/agy-gateway/go.mod",
        "StartLine": 1
      },
      "status": "in_progress",
      "kind": "read",
      "title": "File ../../go-projects/agy-gateway/go.mod",
      "locations": [
        {
          "path": "/media/shukoi/DATA/img/go-projects/agy-gateway/go.mod"
        }
      ],
      "rawInput": {
        "EndLine": 1,
        "Path": "/media/shukoi/DATA/img/go-projects/agy-gateway/go.mod",
        "StartLine": 1
      }
    }
  }
}
```

## #78    03:31:53.744 OUT (agy->Zed) NOTIFICATION session/update (tool_call_update) (578B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "tool_call_update",
      "toolCallId": "call_14212486540056749912",
      "name": "read_file",
      "args": {
        "EndLine": 1,
        "Path": "/media/shukoi/DATA/img/go-projects/agy-gateway/go.mod",
        "StartLine": 1
      },
      "status": "completed",
      "kind": "read",
      "title": "File ../../go-projects/agy-gateway/go.mod",
      "locations": [
        {
          "path": "/media/shukoi/DATA/img/go-projects/agy-gateway/go.mod"
        }
      ],
      "rawInput": {
        "EndLine": 1,
        "Path": "/media/shukoi/DATA/img/go-projects/agy-gateway/go.mod",
        "StartLine": 1
      }
    }
  }
}
```

## #79    03:31:53.747 OUT (agy->Zed) NOTIFICATION session/update (tool_call) (549B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "tool_call",
      "toolCallId": "call_14212486540056752009",
      "name": "read_file",
      "args": {
        "EndLine": 1,
        "Path": "/media/shukoi/DATA/img/mcps/mcp-web-research/README.md",
        "StartLine": 1
      },
      "status": "in_progress",
      "kind": "read",
      "title": "File README.md",
      "locations": [
        {
          "path": "/media/shukoi/DATA/img/mcps/mcp-web-research/README.md"
        }
      ],
      "rawInput": {
        "EndLine": 1,
        "Path": "/media/shukoi/DATA/img/mcps/mcp-web-research/README.md",
        "StartLine": 1
      }
    }
  }
}
```

## #80    03:31:53.754 OUT (agy->Zed) NOTIFICATION session/update (tool_call_update) (554B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "tool_call_update",
      "toolCallId": "call_14212486540056752009",
      "name": "read_file",
      "args": {
        "EndLine": 1,
        "Path": "/media/shukoi/DATA/img/mcps/mcp-web-research/README.md",
        "StartLine": 1
      },
      "status": "completed",
      "kind": "read",
      "title": "File README.md",
      "locations": [
        {
          "path": "/media/shukoi/DATA/img/mcps/mcp-web-research/README.md"
        }
      ],
      "rawInput": {
        "EndLine": 1,
        "Path": "/media/shukoi/DATA/img/mcps/mcp-web-research/README.md",
        "StartLine": 1
      }
    }
  }
}
```

## #81    03:31:55.210 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (203B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "Berikut satu"
      }
    }
  }
}
```

## #82    03:31:55.211 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (250B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": " baris dari masing-masing file:\n\n- [go.mod](file:///media"
      }
    }
  }
}
```

## #83    03:31:55.214 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (243B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "/shukoi/DATA/img/go-projects/agy-gateway/go.mod#L1):"
      }
    }
  }
}
```

## #84    03:31:55.459 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (259B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "\n  ```\n  module agy-gateway\n  ```\n\n- [README.md](file:///media/"
      }
    }
  }
}
```

## #85    03:31:55.460 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (241B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "shukoi/DATA/img/mcps/mcp-web-research/README.md#L1"
      }
    }
  }
}
```

## #86    03:31:55.589 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (249B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "):\n  ```markdown\n  # 🎭 MCP Web Research Server\n  ```"
      }
    }
  }
}
```

## #87    03:31:55.625 OUT (agy->Zed) NOTIFICATION session/update (usage_update) (176B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "usage_update",
      "used": 19764,
      "size": 1048576
    }
  }
}
```

## #88    03:31:55.634 OUT (agy->Zed) RESPONSE id=0c1e5de5-154d-4e25-8d1c-03589f1678e6 [6180.7 ms for session/prompt] (230B)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "stopReason": "end_turn",
    "usage": {
      "inputTokens": 4536,
      "outputTokens": 205,
      "cachedReadTokens": 34495,
      "cachedWriteTokens": 0,
      "thoughtTokens": 0,
      "totalTokens": 39236
    }
  },
  "id": "0c1e5de5-154d-4e25-8d1c-03589f1678e6"
}
```

## #89    03:32:20.620 IN  (Zed->agy) REQUEST session/prompt id=53453724-bdf5-4cf2-9915-4419791ef571 (281B)

```json
{
  "jsonrpc": "2.0",
  "id": "53453724-bdf5-4cf2-9915-4419791ef571",
  "method": "session/prompt",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "prompt": [
      {
        "type": "text",
        "text": "[CASE-07-mcp] Pakai tool MCP web-research untuk cari \"acp protocol\", kasih satu judul hasil."
      }
    ]
  }
}
```

## #90    03:32:25.025 OUT (agy->Zed) NOTIFICATION session/update (usage_update) (176B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "usage_update",
      "used": 19895,
      "size": 1048576
    }
  }
}
```

## #91    03:32:25.033 OUT (agy->Zed) NOTIFICATION session/update (tool_call) (466B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "tool_call",
      "toolCallId": "call_5423200771919501665",
      "name": "mcp_web-research_googleSearch",
      "args": {
        "limit": 1,
        "query": "acp protocol",
        "toolSummary": "Search ACP protocol"
      },
      "status": "in_progress",
      "kind": "other",
      "title": "Run mcp_web-research_googleSearch",
      "rawInput": {
        "limit": 1,
        "query": "acp protocol",
        "toolSummary": "Search ACP protocol"
      }
    }
  }
}
```

## #92    03:32:26.074 OUT (agy->Zed) NOTIFICATION session/update (tool_call_update) (471B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "tool_call_update",
      "toolCallId": "call_5423200771919501665",
      "name": "mcp_web-research_googleSearch",
      "args": {
        "limit": 1,
        "query": "acp protocol",
        "toolSummary": "Search ACP protocol"
      },
      "status": "completed",
      "kind": "other",
      "title": "Run mcp_web-research_googleSearch",
      "rawInput": {
        "limit": 1,
        "query": "acp protocol",
        "toolSummary": "Search ACP protocol"
      }
    }
  }
}
```

## #93    03:32:28.028 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (196B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "Salah"
      }
    }
  }
}
```

## #94    03:32:28.028 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (268B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": " satu judul hasil pencarian:\n\n**\"Agent Client Protocol: Introduction\"**  "
      }
    }
  }
}
```

## #95    03:32:28.059 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (232B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "\n(URL: https://agentclientprotocol.com/)"
      }
    }
  }
}
```

## #96    03:32:28.091 OUT (agy->Zed) NOTIFICATION session/update (usage_update) (176B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "usage_update",
      "used": 20398,
      "size": 1048576
    }
  }
}
```

## #97    03:32:28.106 OUT (agy->Zed) RESPONSE id=53453724-bdf5-4cf2-9915-4419791ef571 [7486.1 ms for session/prompt] (229B)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "stopReason": "end_turn",
    "usage": {
      "inputTokens": 5571,
      "outputTokens": 67,
      "cachedReadTokens": 34655,
      "cachedWriteTokens": 0,
      "thoughtTokens": 0,
      "totalTokens": 40293
    }
  },
  "id": "53453724-bdf5-4cf2-9915-4419791ef571"
}
```

## #98    03:33:41.986 IN  (Zed->agy) REQUEST session/prompt id=641317de-7444-4cba-97b2-93b4e8975ab3 (310693B)

```json
{
  "jsonrpc": "2.0",
  "id": "641317de-7444-4cba-97b2-93b4e8975ab3",
  "method": "session/prompt",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "prompt": [
      {
        "type": "text",
        "text": "[CASE-08-image] "
      },
      {
        "type": "image",
        "data": "iVBORw0KGgoAAAANSUhEUgAABLAAAAJ2CAIAAADAIuwLAAOM9ElEQVR4Ae3AA6AkWZbG8f937o3IzKdyS2Oubdu2bdu2bdu2bWmMnpZKr54yMyLu+Xa3anqmhztr1a92Xcfzk5k8J9uAbcA2V1111VVXXXXVVVddddVVV/0vRuWqq6666qqrrrrqqquuuuqq/4+oXHXVVVddddVVV1111VVXXfX/EZWrrrrqqquuuuqqq6666qqr/j+ictVVV1111VVXXXXVVVddddX/R1Suuuqqq6666qqrrrrqqquu+v+IylVXXXXVVVddddVVV1111VX/H1G56qqrrrrqqquuuuqqq6666v8jKlddddVVV1111VVXXXXVVVf9f0Tlqquuuuqqq6666qqrrrrqqv+PqFx11VVXXXXVVVddddVVV131/xGVq6666qqrrrrqqquuuuqqq/4/onLVVVddddVVV1111VVXXXXV/0dUrrrqqquuuuqqq6666qqrrvr/iMpVV1111VVXXXXVVVddddVV/x9Rueqqq6666qqrrrrqqquuuur/I6ok7meb+0UE98tMrrrqqquuuuqqq6666qqrrvo/hcpVV1111VVXXXXVVVddddVV/x9Rueqqq6666qqrHkASYJurrrrqqquu+j+OylVXXXXVVVddddVVV1111VX/H1G56qqrrrrqqqvuJ4nLJPGfyTZXXXXVVVdd9d+MylVXXXXVVVf9PyOJ50cSYJurrrrqqquu+n+BylVXXXXVVVf9TyaePwcAyb9GREiKCEkRwf1s27admVxmm38NC0DmuVgAMlddddVVV131Pw+Vq6666qqrrvpfQcLmWZQYAPFsJkA8N3O/TMPGvKCEBHAFbE+ZLRNsDJgXzAJSPI+weB7JVVddddVVV/0PReWqq6666qqr/mcSz8nqC+ApaeaKkGpfS1EIsjhPb2yWTEDhrutms1m/mNe+r4tuNu/m837ex3J/L5hE4nrmzC3jyHochmk8ODgYhrZer4dhmKaRyzI1TOMwtHEYpjZNmdkYxmHKBiFFs+zEtgUgkHiWNEobQBJXXXXVVVdd9T8Ilauuuuqqq67630BAa05IgCj0fV0sFrPZou/7+Xy+vb253fen5t12329tby7m89rVEkW1RFdLV6OjK+rDnbIyQUJsbVw7NtbjOEzj2QsXM7NN0+Q82F9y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cWiT3STXQCKUBYUEID324Q85f/HSPWfvu/vcpd2jdQoiZrPZNE4R0dqU9omTJ4Cjg/3ZcpnTOKqMbsvD1bS3e32pJ/pZ1/fXHj85L7Wv/b3l3L2XDoGtYHuj316UmlPnYWc2297Y6GYLrdZgEFddddVVV/2/RuWqq6666qr/92qws7P16Ec/8uSpE8P6wpkzp2656YYnnj75tFvvLMF111/zmMc86h3f9Z2uv/6a0nf7h/u/+du/+we//yePf8ITL+0dLTa3Z5tbi+0d6sxRopsphBJsWyHhnIbNxfzkqRPXnjq+s5g94+lPO3fuwt7e0X3nL7n00S3qRl+q+lJ25mWnW9x0+viNp45df/L4dt+f2Zmvl8PefXddOBruuufue+47d/b8+aNxvHv34HDi0Js579psrr5G7U2IWTgkyQFBSEBEgaIWTJXWR2xXdjovajacXVZp7agZGV1GFxGZabAyDGQCgHrH5iqnobXVujtad+v00Tic78dLFw5Obc9PbG9szPud+Wwx49pZf2HN/Pi1963Gvb29g/39KFWSJAlAqKCQjs0X/Q6bzVtaPP6+g0vrabk8CmljYxMYxmFnZ6erne02Tap9lNqm1nJKDXccHa5qsH3yVLc4sXV8qy626mKrztbrW1fjsLVRTu1sntjeqJ6K89j21vHjbGxuHuztjkY8t+Sqq6666qr/V6hcddVVV131/5y45tqTJ04eu+aak24rtfXxjcWpE8e2NuYb81Lq/Ibrb3jpl3rpG2+46cTpE0992pP/6i//5ld//def8uRbs+na629UP5vNN9TPo3aqVZKkDE0yUJTFiNyaz248cfyak6ee/tQn33777Xfed3aixGxhFZEMy5PbJ3c2+jPHNk/M64vdctNNp45td+XoYO/i+XNnd/fuuvvcud29p9x62z3nLi6HcbF1fKj91M+7hVqUVtWiOKqkQhRUVQIysSwJJoWCKdSqp3lV37krnlWNeFbItKwCGVggtRIABKQtIJWldBSKFm7j1Hz9zbfkejg8XB7sHu55eeFSt7M5O7G9cbhebS26rY0+o57ePF3KsJXspoc2AYRSGQogpILWy4OOOL29vbVz8lD33be/3N0ry+WyjWObWsM7Ozur5WoYh9Vqla0RJWq0BMXk4cLe/sbIfOf01uaxjY1ZX2alm51fry4td7fUjm3Ojy364izOnY3FscWwPYvzoaHZXHXVVVdd9f8clauuuuqqq/7fCZ4puWxja+vBD7tlsR3HTs4ZTx3defejH/KQWx/76DvvvG9Kbcw2hiHrbP70Z9z+h3/0Zz/3s79w993nxnGaLbYH58ntnehnEVXR0dVmgwFm5ejoaGfe33Dq2tM7mw86cw0HR3//x3/61Kfdymy2sXOs1WoFTVuUY/PFdhc3nTzxqIc/+OZrTx6fde3oYL23e8+Fi3931+6T7rznKU9/ysH+/mRKnZedrez7qF2p/Xw+c420Wyak0pHrvpbtefRdaS2bGyRw/PgJkZBBFrQx7ze3tjbni3Eau9liGKZsjC2lKpW0x7FNTgAKMLZpaFMEKkhOJeHVepd0WaBZbblxsbXd5foZR0fXpne2Fqfj+IlFf83SDyqLOLW9On7m7nP37S2PLh0dTGr9Yk4oIqQoJZQRXZmpPupB15+4dHjvfd35vXru4mFXu435bHm0zmkclke1644dOzafz++77z6vp/l8cXAwMU27q4O6pDtdb7zmull0l+6778SZaw7vOji+s7Ex07zq8OL5arVpOrPg+q1yblbXR6MlQJZwctVVV1111f9DVK666qqrrvp/79jx7RtuuK50ybRkaJ249szpW26+8bGPesQ99104Wi5vve2O3/29P376bU/7y7/+q9vuuleqG8dOzhebdTaPviulRu2IEiHSAMppGLY2u2uO7Zw4tr3ourvvuvf8bbefvfeSuk33vbqun5W2Xm0v+usXm6c2Nh/1iIdsbSyObc2Lc/fi7u233fr0pzz59nO7T1/64jAeTp7m81K6brboZgvb09iUQzRVdbWLqEUonMc2j5VQX1RqbG9tAaZxP7vJLJfLFBYWJiBwhPPYxoZUJAGZ2TCXZWM5rNfrbEwlJClRC0sB2Cl3dgVshzm/Gvda3rdcX7M46E742Gw+n89nfTz42mv2jw4P1lt7y8OV2zqncRprLVV99MJR0Jmun4cXtBObs4Xi4tGq5bjc322tZbZ+MQeOjo6ixKyv0bzVLcbGOE67B6u9raFc2B2HcX+1PuRoe3vjlhtOXnvyeOfBTCNZnJ2HnUXZXMwuHE3mqquuuuqq/+eoXHXVVVdd9f9Ucr8zZ0494pEPq6UM63XfssjXnjl1y4033PPQW9ZT3re7d/b8ud/5/T966jNuve/sWdfZzs6JxWKzm81rnUXto5ZQWLKnIiSqplPb852drY3FTG198Wh19x33nrvnfDrq5onS136mWeeTO1s3Ht9+0IljJ7c3bn7QDQdHR7t7F+66Z/nUp99+z31n77jrnr3VsCo9Xb+9uUMhpChRJRvVruvqbNbX2pXCZUVmZ3srM6dpmrJdOjgKCUg3O20DdlsdLefDNCXr0W1ol/aPpvWQmYtxChVJUqgEl0VE13Ubi8Vs1rVxHYWCMifbkLaBhgE7eaac2rg8PLxvtertkxubO9Niez47eezEye2ta48f31se7ub64tHBweFhm6at+QwIsivRl3pqvnFqsyzXPrlRn3r73ed29w+naZqo/Sycw3o5DkMttdvYmtZjy7W73hnDOJ07Oto9OBrW64P1/lLDqRObt9x03bWnjtVxZVrFk1QjdrZ3dnaWsXvYzGXGXHXVVVdd9f8Slauuuuqqq/4/E8DOzs4NN1xXaozjuh8zulKHcWdrc953fV9KqZT6xKc//dz53ehms35j89jpvu9L10cURaBiAQkhZwg5H3LdtRub8+Vyec+9F26/+9zY5I3tYWquXdfXWdWmppd4yC23nD52y6njp04cO3+4d3HvwpOedtvt957/hyc+vVFbxNjNTZQSs9mslAKZmUEirrnmTK11MesiimnZGpCKKXM9TkfL5ThMFy5cVFhSSIDCkqSQtDF4aLEYGce2f+lwGAa3bO1SISRRous6SQDKkydOzGaz+azruuikImWOtt0moNm2G2k7BWSEayon2jjsDgerttw9Kic2N6OL7b7vZovtzXlX54uNbrkxPzg86IoAoXC7Zmc2TXlso1s3Tm5vVE85LFfn9mfdvCnHcZrNZvfdd9911147m81Iu4211NaZEpdWh6vValytk/HYyY0bzpw8dWw7cuw8OafRDpC82FgsFgspMFddddVVV/3/RuWqq6666qr/lwKSZ0kZIDPdJinmfXfdNadf6iVe7M57z915/tJ6aLP51rU3bk+JQ6XM1FVFUQmkJIAwrbVpWD32EY8ItQfdcFPmdOf+4f7upclZZouMGmO0cTx9/MRDrjn14GuOX7dZrz+9vVH8lFuf8vt/8zd3nbt47/mDCweDu76pWlFKv7Ozs7e/e7Rabi42JB87duzk8Z2u62qt0zSNw+pob2+1OhrGYT20KT2ppuUoOGKxDQkkV6SdgIhKN9AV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tKFuUTdqedoz7r500NwXCUfDkIGRQQW11oZhyLHVWmrXtalBAzKbbUk8P1J1unjq3La3ut2DC/deuOfxf/eX843F6TMnX+1VXum2Z9z21Kc9dd7Vhz76UfTbt95z7onPuHs1tQfdcGpq02bfzU5u9aV/6pPvPb+3e/HoYHFis25s9MePbR07XrpY1DKv2uw1D2916rvSlZh3fVcUEV2d9X2fWZ5+2zPuvXBud+9o/2i1zpiUzfI0xawgRThq7Mw3z2xtntjsX/zht9x45ngZj6aj3RxWbThimFprTZw7f/j028+evbC8uMqhaR4aShw67z5/8ezuHXefu2/vYFosNh9yy3XHtxbXnj610Zfz99y2Xh0tD4/Gad3GsbUWJQAgIAzEpGriYPTuarq0ng7GcbG5tb9aHa6ONisR3tycnzi2sz8Mh+vBNlddddVVV/3fROWqq6666qr/c7quW6/XEfGQB9/0sIded+N1x7uSy8P9P/7jPzx7/vzYNNX5Ybd552rR3bfqds4vNrdOb5aSEbabsW0kb856e5qGg3nHNK5e8sHXPujMsWfcec8Tn/z0O3TvXhwM0/DXT35ye9odY2yvW/GwXnS1m3VH1p885Z5zS1866h9y/ezG0ycpJ5YM9104v9iOa2+cDXV7LKe7u/L8weq+3YOpEYvNLAKKLClsCbe8cPHcfDEvEalUqERklMwmhSSekySVUJvmLK8/vn1qh2c8/Um3Pu1pB/uXXurRj3zUwx5a4NLuhYO9S9dec/r4ztZdF/Yf9+Rb9w73zpzYeciND1J6zKHlem842BsOxkh2Npez2WJzczbf6HCZ2vH5YmPe950XXWx1Ojaviy6ObWwc395pk0vpos6ecfvdf/oXf//kp9+emm3ubLRuOLpkT7mxubByahPZrj914obTJ24+ffxB15++Zmc+HO6uloc5LD0ux6FNLdejdo/WT3v6xXvvni6teu9s7R+uxoi+cPf6cHX27KWLdyz3js7s7FxzavvaG645eeL4fNYdXrowrpfjuM7MxH3taqlp2wnIRHRyjPji4fIJt997cdShos27w67uzLply5PbG+vVwWzW7RxbbB9tHA5rzFVXXXXVVf9HUbnqqquuuur/HEnAsWPHrrnmmsc86uEnji+ODvZuv+MZt95+x6WDgyxbwzQtW5kOR+65WJhuuuZEr+3NjprGKQMqCCUYJfYi2mBObs22H/nwE1s7//CkJ991z727B4f3XNq/sHcw1kjNMtdsLGZdSer5i7uHR3fu7bV7L64fcuPqxLHNY8c3+61T07Scz7qbrt9CJ6+55tht99z3tNt8+9kLhw3UhYoSSQrZZOaULTPnG5u1FsBp29OEJIW4LFsCgIUVVd7sdGzRzbs2tsOjXDOrL/GSL7aI8hd/8Wd///d/f9NNN91w3bXr9fLSpYuXDi8NU9vc3Dy2syOTSkeOka7SohfBoqvzRem7vtTi3JrN+1IWnTZndavXzqLf6MvWxnxat42t7a6f7+4dPfEptz7xKbfdfvfZfuOYSje2sVR1HavDS/NFv93P5rV7xI1nbr7mxE1nTp3YmrXlHsMhw6HH8eBwGpuWI3efvfSMu88+/c77zu8etcXW5pljHWWc2tLTk257+kbx1sbOyc3Nl3j4w05uHzt24mQ3n+1dvGCm8BRkQkEYQ5EygcB0XZ9ZDg9X91w4vOfSwZFipcKsW5P7q9WlI+/My6x0qtpczLd3Ni/s7y/Hiauuuuqqq/5vonLVVVddddX/IQFAa2OpOn369EMfdPNLPvYx15w48YwL5//0z//yznvupd/e2dnZ2JgHE1Me7R/clQdPeNLW1os9ms2+c5uXEko5LQNOO2ynpJCKlM6HPORBLbBo95wdow7Mzu1PLs5sWxvza49vLjp5GPePjh5/x93nVqu7jg5vuObMg1Znbji5udknw+FWN3vQtTvLMTfKtMFqq/eTz+3vjVOJLonMNlmpMKHSWXC0nM/nkkqJzCKlQiEBaUcJpwFEyyy129raPHH8+Gw2G1fr9Xrcms0Ojo4m6YlPefLG1tbxkydvuuXmxz3ucXfeeefB/v5q8mLRb21uwiochiilm8+6+axzxGzWz2ez2Ww2L50UoUXfbSy6rb5uzrSYzzdmZT6bbW7v1Nn8/IX9Jz711r/4m8fffvfZw/V02A66+SKTWtlUzZxO7Syuvebk6Z2Nl3nIg7arZn1jeZHVYa6PptVyNfn8Skej7j27e+sdd589f+lg1eYnT5287gYWi7F5eXgY2do4zjcW15w6dnpr/tCHPqSTJE3roxKM2QBJYQOpiHRGShEgR+03Lh0cXdi9dGn/YHl4xKzf3NrqZpur1bBari71HNucn9qaR+eNzfnx1fz8xnzYO2jmqquuuuqq/4uoXHXVVVdd9X9F8EwtW9/3x44du+aaa07ubB4d7N16+2133XtuNfn4qe0z15ze3DmxWq1Wy1VO6/391ROf/NRbrr+2xomNSl9LmOfVMq1Ip4pQXnP61MHBwd7hkUpdbJ3cvDRcuLSc2nT62NYN15w8tbV1YnPzGXfedefFS7df2N0bhkvLcX3YptWJW67tthfC46LvxtXyzFa//ZDrrz19Sk+67cl33btaDy6zo7E1y6VvIj12glREdF0HlFrslKLUki2VrWUCtk1A1BKz2Wxjc6MrxS3bMJWtbau78+67nvb0O17u5V7uxKlrFps7957fXQ5jKXVrMa9d55ahAGqtbRpLV7tau65E7UotpdRSSo2czWbz+XzR166LWRfzru+60s3mWzsnL+0fPPGpt/72H/7p02+/92hoTXUaWmmrvu/7IEpszTZuPHP84Q++7saTx24+tunl/mp1OK3XbVznNI3TuGr14rLdeW7v9tvvue/8+cV889iJ7TPX33jDgx50z7nzq/39LIeaxpuvP3Nic3HmxObJzUUpdVgth+XR1KZm2+YySba5XwAOKw7X09kLl85d2huGcWytlzf7srHZHdnr5epgxe7RbLFYLLpZ14625/2xrc2Do9UwTo2rrrrqqqv+76Fy1VVXXXXV/wkBgMBQa9QSj3rUI178xR5z5sT28nDvz//6b/72iU+hm0ftN+b1YbdcM62H/UsX93YvjsujS3sHf/hnf/GoRzz0ptPHZ6dPp6cIWmtAKaVNUwpjY8M4jsPR/tFyvR6WtOHm6685df1D/uEptz356Xfu7++PR5duOP2Qm6+5prTlsDy+crtvd/fOu++9dOFg/+z+3u6p9XLnlptOnDx2fPfi7oljOzubG9M4bm+P9HVzoz7tjnt3D6eY98um1WRjxDSlGab1UGf9bDHvare5tSVpvV4Pw5BuaRsjgIjo+357e/v48RNS1FrsFGU9uSyOlcXOsunCwXr/cU9eZddtHO8PLvSLeV+LbduzrneuSra+748dO76naapVkiQgImotUUpEkThz5kzkeOrEsW422z9c/vXfP+GP/uJvnn77vctG1kWqAmOmpnE+705tzx/1kJtvPrNz45njZ7YXw6Xzbb3WNIU8JPtHw97B0T276799+sU77ru0Xq4WG7OTp44/+EEPPnnmlKJr48b5e8cZec01Jx778IdsdvL66OK5e1a7504e3ymEnQ1LUkgZkFyWoouioohYj7rrvt0Ll9bLMVfjdGxzdvKa07ONvnRV62F7tgWc2z267rrrKTnv6rpSIruiTNSYuEIAmKuuuuqqq/7Xo3LVVVddddX/FQkFBH2N4yeOnzlz5sTxE0He+rSn3Hb73fee3yvzbUWfLXN99NCbbjw6vnHvvNx3z90XL126uHvh3IULL/Hwh5aj1anN2fb2RpQiKTMVsjMzMyBKRAEvl0frw7XMYtZv9GVjVhadlxo7xuKp0/iwm6/fmvfzzW573t1x77lxyLvP3bd76b69gxMXlzc++BZOH986Wre+qKv1RN/1m4uNWX98c+u2e3efft/ucmx2TC3rrA8jGwkgHX1wWZRQCLCdNgAtFKWU2Wy2tbFBTqEq1VQcLsflajhYjfvL8WnPuHPIdu78pXvOnZ9vbIe8PDq6eOFibChKzgJJfd/v7Gxv5XpvbWVDaQyl1IiIkGop2XJ759hsvunQE57whL/5hyfddte5o0lTdE01qcDm5mxno7vh9LGH3XjmJR91807JBROrg65EdJGpceRo5I5zu097xp13nL10x4V16TZuvPG6a04eu+GaU9dfe3qxMds/PFpeOjetDzuNffGpYxtlGi7uHV66eKGeOJaZtZSppcUVkoAUzba9XI+S19O0u7u+/a69w6M25WqxNTt57Ykz157uZvXw4GjvwsWx2QrgYDWUWcxpfaftjcWF2WG2dDbMVVddddVV/7dQueqqq6666v8EIbDA0NXu2mvPPOjBD7rmmmtKqU996tNvu+veS4fDdSePUedTy9XR8pqTxzauO3nd6WNP3549+UlPPX/+4jPuvCeH8fCu2246vXP9ddefOHlia2trNpuFJEmSMxtIktnfPdjbOwjHxny+6EqXU/UwrfeHNcN4MKznN545eXrr2tNb/fUb/TW13L17cPfupfOHR+s71+dXw737w0s+6hFnjm3Mu5wXd0WLvtx8zYl5v1hsnjtceznsH42tNc+aJckgXriQgMyhdpsbGxsnjh9f7Z4r5oqL+wfLw8OL+wcXDw4uHhys1uNqnNbjdGJzc71e7+3t3V2cW4vY7txPKmxubBxTv90ODsaD4ql6goLUddF1JUosNhapmM/ne4dH5y9e+rvHP+mOe86tG9RZc22KpKJUKTs7Ow998C0v8chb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vzAlW5s7x7a2+9odjHupMJHYxLlL+y49sL+/f+78OQAyyLl0cnvjhuuuPXHyxKMe+cjDo4P9/f1zd58/deLYamidyrGt7XO7R6s2rlpbN/ddQAiapahtGo8OD1ebM1DI864uNjaO1vvJVVddddVV/5dQueqqq6666v+EdfrEvCfbIx/28Ec/6tG33HjTbbc9/YlPetJtt9126dJu2bhmGIatrbAdFKnbP5ruPLt746ljW92Jjb70cmaLStfnicXiaOiPbXSPuOX6u85devxTnn7XfedPntq5dGn/7Nmz9126MEXsHR50XXf+D//gwQ9+0M7OzjhOs3vOPvIRJ3eOX3Ps+N7BYZ67NPzxXzzu7nt2b7rm5I1njt987cmNrUXkcnnpXOehjxxWR+thKhsb5/dX++tcp52yW1WL8ejh1586XLXV8uDe80dT6TTvSRsnSpNCYQA3224tSvT0XSkq5W8f9/jD8/eslrlz7Ni1x07d8rCHvsIrvORDb54/6PoTvfrxaHX7uYu3PfXpZ++597577w7n5s72xpbns/nNpxand45f3D68d39vtrW5uzy6cOHSajmlmNJTshrG2+6+e/tge7le33fffXeduwShftF3sbt/0C825rOuesqjo1nk5ixe8sUecfOZnZ0eT6sarFfN9GvX84frUX30m/Ot48dOnAzn+vBg5nGr6w7a+mgYLyxX913Yu3iwvvfCpf2DVd/PT5w+dvLkyd3di/fdd9+l/YOzZ88eLtfjMKzX6zvuuKMhp+eLrY3NjRPHj+9s9jed3Di2qJuLme2983cBG5WN7Y2jixfP7BzvYjo6PDpYHt57Ye/uixezyDVKiYhQiMvGaTw82N86drzva9+VvkaBxhUByVVXXXXVVf/rUbnqqquuuur/Crecd92xY9ub2xvpNgyDU/v7hxHdrF9IAiRFCbIetenc7tE99104tdltnNiRsuIwOU606GGny7IxW5SdMzuPvOfcxd2j9X0XL547f93e4dH5C3ubJ7b3l4eHw/i3T3vq1tZOmMP1dHA4Lg+P1qu22Dh+3+HFgwvL5XgnsL01Ww7jsdaFFFGcGoZ2eHg0DMNsll1f+75mawilO8DDdhePvOnMeuRJd166e3d/KqKry2ngfhaAjCTjaZyGaZVT6yc2CmfOnJldd83DH3zTzddf97CHPPS6a46fOdltdHVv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4sYbb7zppptOnjh53fXXnThx4vrrrz927Nh11123tbU1m80Wi8XW1tZ8PgcyMzNba6UUSYDtzLTNZba5zDZgW1IpJSIiQhIP0FrLTEm11og4ffr0gx/84Jd5mZc5PDx8xjOece+999511127u7tPetKTLly4cP78+dbaOI78b2Mb2NjY2NjYeNVXfdXt7e3rrrvummuuefCDH7y9vX3y5MmdnZ2dnR1JESGp7/vWGpdFBGCbF6C1ZltSKaXWCszn85MnT0ra29s7ffr0LbfccnBw8Iqv+IpPfepTH//4x99xxx133nnnarXKTF404zjefPPNr/Zqr3bixInWGv/RbLfWhmGYpunMmTOtNf7LzWazY8eOXXPNNceOHXvYwx52ww033Hjjjddff/1111138uTJ06dPd10HRERrbb1eZ6bt1hqQmUBE8AK01mxLKqV0XTeO49bWVt/3tdbMPHHixI033ri3t/dqr/Zqt91229Oe9rS77rrr1ltvvXjx4vnz520Pw8BVVz1Aa+38+fMXL15cLpd7e3tv/MZv/HIv93J930dEZvKf79ixYzfddNOLv/iL33bbbcMw8O8myTYAzGazvu+vv/76hz/84dddd9211167vb19+vTp7e3t6667bj6fb29vz+fz7e3t1towDEDXdRHB85DEZbZt2wYyE7DNZbYBICK6rpOUmZnZWrvmmmse9rCHLZfLu++++4477jh79uzh4eE999yzu7v7tKc97ezZswcHB621cRwl8b+NbUnA6dOnH/zgBz/qUY/a2dm56aabrr/++pMnT545c+aaa67pui4iAEm2a60RwWWSbGcmL4Bt213XbW1t1Vr39/eBM2fOHBwcPOhBD3r4wx/+Sq/0Svfee+/f/d3f3XnnnXfeeec4jplpm//TDg4OuF/XdTfccMMtt9xy5vSZ666/bmtr67rrrrvmmmtOnz69s7Ozs7MjaT6fd13X932tNSKmacrM1pptQFJESJIkifvZBmzznCRN0zRNE1BKKaXs7OwMw3DdddedP39+f39/f3//woULe3t7d91119133/3Upz71rrvu2tvbW6/Xq9WK/3yllK7rTp48+UZv9EbXXXcdLxrb3M82L5rNzc177rnnL/7iLw4ODngRRETf95ubm6dPn365l3u5W2655eEPf/gNN9zwUi/1Un3fS1oul33fR0RE2JZkG7DNfzwqV71Qs9nsxV/8xV/v9V7vtV7rtba3t1trwM7OzuHhIf+ZSinr9fq+++576lOf+t3f/d1/8Rd/MZ/P1+s1//NExGw2q7WePHmytfbQhz70ZV7mZW666aZrr732oQ996PXXX9913cbGRmvt4OBgY2ODyzLTdkTMZjNgHMfM5LKIkARIkiQJsJ2ZrbWIACRJAmy31mzbjojZbCZpmqb1er2xsTGfz2+88cZSyiu/8isvl8sLFy484QlPuP3225/whCc86UlPOn/+/Pnz5w8PDw8ODvgfSZJtntNisbjuuuse8pCHXHfddS//8i//Mi/zMg996ENtd10XEZJsZyZQSlmv15kZEYCk1lophReslBIRtsdxlNT3vaTMBHZ2dnZ2dm688UbbL/7iL37fffc95SlP+ZM/+ZMnPelJt9122x133LFarTKT+0myzfOzs7Nz5syZra2t+XzOfyjbmTmO4zAM4zguFotSSmuN/1o33XTTQx7ykJd6qZd66EMf+jIv8zIPetCDlsvlYrGYpqmUkpnjOO7u7h47diwijo6Ouq4DIoIXQUREBDCOI7C5uVlrrbVKysxjx47t7OzYfpmXeZnlcnnx4sW//uu/fvKTn/z4xz/+iU984oULF86dO7dcLrnqqgeYzWar1eopT3nKpUuX1uv1bDZ7+MMfvrOzExGZyX+yS5cuXXfddS/90i999uzZvb09XgS2JfGCXXPNNYvFYmdnZ3Nz88Ve7MVuvPHGRzziETfeeONjH/tYICIASVyWmcMw2C6l1FojQpJt25lpOzO5X0QAkiRJiggAkARIAiRl5jiOtkspmWl7sVjs7OxExI033vhSL/VS8/n8/Pnzt91227333vs3f/M3f/mXf3nu3LmLFy/u7u621mzzv82NN944m81e+qVf+tVe7dUe9rCHPepRjzp16tTR0VEppdZaSiml7O3tSYoIYJom25IASREhiRcqM6dpGsexlFJK6ft+sVjccMMNj33sY4Fbb731xV/8xf/u7/7u7//+7++888677757uVza5v+ura2txWKxs7OzWCyOHTv24Ac/+MVf/MUf/KAHX3/D9Q996EO3trYuXry4s7NjOzOnabIdEbaBUoqk1WplW1IpBbBtu7UWEZIiQpIkwDZgmweIiIiotc7n81rrOI4XL16U9LCHPcy2bduZedddd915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rnoetdbFYvGSL/mSr/Ear/H6r//6W1tbwDRN/OezvVqt7r333r/+67/+iZ/4ib/6q7/KTC6TBNjmv1xmzmazzDx27NhNN93U9/0NN9zw2Mc+9mEPe9hLvdRLnTlz5sSJE8vl0rZt20BrDYgI/oex3VoDjh8/vrGxUUp56EMf+ohHPOLhD3/4M57xjKc//elPf/rTDw8PDw4O+O/Wdd04jvP5/MYbbzxx4sRDH/rQV3zFV3zxF3/xW265ZWNjYz6ft9YA26012/wXkhQRmQmcOHHiMY95zHXXXXfmzJnNzc0/+ZM/edKTnnTvvffyf53truskXXfddQ972MMe+tCHvtzLvdwrvuIr7uzslFJqreM4juMoCYgI/iWSgIjgP1Rm1lqBra2thz70oQ95yEMe9ahHvdiLvdjv/M7v/O3f/u0Tn/jEixcvDsPAVVdd1lq79dZb/+Zv/uZhD3vYddddN5vN+E9me2dn58yZM13X8S+RZLvWulgs+r6fzWYnT5586EMfevPNNz/0oQ99+MMf/uhHP3pjY0MSUErhfpIA2/zPEBFcVkrZ2NiYzWY7OzvXXnvtS77kS/7DP/zDox71qL/7u7/727/927vvvvvs2bPTNEmyzX+3zJzNZpl57Nixm266aWdn52Vf9mVf67Ve61GPetRisej7vu97/ltlZt/3N99884033vjgBz94Y2Pjj/7oj/7hH/7h0qVLtvnfxjbQdd3Jkyevv/76EydOvMzLvMxDH/rQl3mZlzlz5szm5mYpJSIA28A4joBt/nNI4t9KErBarW688caHP/zhj3zkI1/6pV/6L//yL6+77rqnPOUp+/v7995779HRUWuN/7tKKS/5ki/5ci/3cu/wDu9www03zGazzMxM25IA24AkXrCIyEz+I1G56nnY3tnZeZmXeZm3fdu3PXXq1MbGxjRNy+Wy73tAEv+hMjMiANur1eree++97777fuRHfuQv/uIvlstl13XjOPLfbZqmvu8f8pCHvNIrvdIrv/Irv/iLv/hNN900DMM4jseOHZPUWuMySfzP1vf9crkErrvuuvvuu6/v+5d+6Zd++Zd/+YODg9/4jd/4lV/5lb/92789ODjgv1trTdKNN974Mi/zMm/5lm/54i/+4jfddNMwDEAppZRSSsnMzLTN/STxX6WUAqzX667rrrvuumuuueaxj33sYx7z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T5069WIv9mKv93qv9xqv8RqZ2XXdbDbLTP4zzedzScvl8s/+7M9+6Zd+6dd//dePjo5aa/wP03XdhQsXnvCEJ1y4cAHIzIiotY7jyP8Dtksptda9vb3Nzc1XeIVXuPvuu7/t277t4sWLkvj3sS2Jy9br9XXXXfc2b/M2r/AKrwDM5/PZbLa/v19K4X8tSREBjOMYEfP5/GVe5mX6vj9x4sRTn/rUUkpmDsPQdR3/0STx75aZmQns7Oy82qu92hu+4Ru+yqu8yg033LC5uXl4eNh1XUQAtvm/wnZrrdY6m82GYXjUox71fu/3fr//+7//Az/wA+M42uaq/08k2QYyc29v79prr+U/k6S+7xeLhSTbgG1JPCfb586d29vbu+6660op6/Wa/2dKKcMwHDt27KVe6qXW6/VTnvKUv/u7v8tM/hNcc801r/Ear/GWb/mWj3nMY0op0zRFhG3+l1uv17PZ7JprrnmFV3iFcRy7rlutVn3f8z+JpLvvvvvChQt33XXX9ddfL4n/Z9brdWut1voqr/Iqd911197e3lOe8pT9/X3+lyilzGaz137t137IQx5yww03rNfrWuswDPwPReV/OUk8QERIighJ3M82zykiaq3b29sv+ZIv+a7v+q4PetCDTp06BRwcHACS+JfY5l8vImqtR0dHtv/6r//6x3/8x//oj/7orrvu4n6SbPM/xjiOZ8+eveOOOx72sIcdO3as1lpKGceR50cS/x0kAba5n21eMNu8AJK4zDawXq+B7e3tYRiuueaa133d17377rv/4i/+4rbbbjs4OAAk8W9lez6fr1ara6655rVf+7Xf+q3f+sEPfvCxY8eA1lqt1TYgiedkm38rSfxHkMSLzLakra2thz/84cMwvNzLvVxEnD59emtra5omwDYgCbDNZbYlcT/bvMgk2c7MUEiSZBuQxAtmGwC6rpPUWrvxxhtvuummt3u7t3vEIx5x/fXX932/Xq+7rgMkZaZt/reRxPOQJAmwDSwWi1LKy77sy9Zaz50797jHPe4pT3lKKSUzbXPV/xK2+beyDUTEer3e398HWmu1Vknczzb/QSJid3d3Pp9L4n62uZ8k2621/f39P/qjP7r22mv7vu/7vrXG/SKC/0ySeNHY5n62ecFs8yKQxP0yE7juuuse+9jHvsqrvErXdX/1V3/VWuNfIol/iaRSynw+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l3Z3dzPTNvfb39/n+Wmt8ZwkcT9JQGbefvvtd95559///d//+Z//+fXXX/+Kr/iKD33oQ48dO7Zer233fQ/Y5j+OJMA2l63Xa9unT59+8IMf/A//8A/8byOJf0lEZOY0TUApJSIA25kJREREZCaXSbLNvxGV/0Nsz2azN3qjNzp16tSZM2fm83kphf9at9xyy+u+7uteunTpj/7oj/b39/m/wrYk4OLFi5cuXbrnnnuuv/76xWIBrNfr3d3do6OjcRyf/OQnP+UpT7lw4cLjH//4ZzzjGbfddts4jpIAICIk2ebfITOB1hr3+8M//EPgxIkTL/3SL727u7tcLg8PD3d2doBSCv+ZSilcduLEiVOnTj31qU/lebTWbr755sc+9rFbW1u11ojgP5ntYRgiwvZyubz33nt///d//1d+5Vf++I//eBzHcRwzk/84pZTMvPPOO++9994/+7M/e83XfM29vb2XfdmXfdjDHraxsdFaa63xP4+khz/84Y961KMe/OAHd10HRERmAqUU/oNIAmaz2dHR0ZOf/OTf+Z3f+aEf+qGnP/3pfd/zH0QSMI7jPffc88u//Mv33HPPYrF4xVd8xTNnzkiapsl2a62Uwn+0U6dOPfaxj73hhhvuuecervrf78SJE8ePH3/FV3zFV33VV73llltKKbYl8Z9suVweHR3t7e2N48i/Uq316OjoCU94wku91EuVUubz+dHR0e233z6bze66665777334sWLT3jCE2699da//uu/vueee1prQCkFkGSbfx/bPMDe3t7+/v7Tnva0Usp11133lm/5lq21a6+99sEPfnCtdRiGzIyIUgr/mU6cOHHy5ElesI2Nje3t7Vd91Ve95pprZrMZIEkS/8m2trYy8/Dw8NKlS7u7u0984hN/7dd+7Td+4zf29vaGYRiGgX+JbV6w1tq5c+f29vb+9m//9qVf+qXf4i3eota6ubl53XXXdV0nyTb/C7XWWmvrYX3vvfdubm5GBNBaG8dxuVzedtttt9566x133HHHHXc8+clPvuOOO57whCe01oCu64Bpmmzzb2Wb+9mOiNlsZvtpT3vaU5/61D/90z991KMedffdd7/iK77iYx7zmIc85CGz2Wy5XNrmP5ntUydPnThxgv+LbGempNlsVkrhfpkJTNM0jmNmdl0XEUBm8m9H5f8QScCjH/3onZ2dYRhKKfyXO3bs2Bu8wRvcc889d9111+Me97jM5P8E25KACxcu3Hrrrf/wD/+wvb29ubm5Wq1uv/32v//7v3/GM57xO7/zO/fdd9+9996bmV3X7e/vj+MI2AaA1hr/OSLi4sWLv/Vbv/XUpz71ZV/2ZV/v9V7v9V//9ReLBVBK4T9NRHDZ9ddff+ONN2ambR5AUmZec801L/uyL1trjQj+SxweHm5tbQ3DcP78+S/5ki956lOf+qQnPWkYBtv8R1ssFuv1er1ec9lv/uZv3nbbbX//93//ru/6rg972MPm8zn/I9VaH/GIR7zO67xO13WZGRFARPAvsc2/RkRExF133fWLv/iL3/RN3zQMw2w2y0xJtvkPIgm49957/+Iv/gKotb7Ga7zGqVOn1uv1arXq+x6wzf0k8e9j+9SpU4997GNPnTp17NixS5cuAZJsc9X/QsePH++67vVf//Xf+Z3f+aabbiql2Oa/xNOf/vS777774OCAf71xHM+fP//Xf/3Xt9xyy87Ozmq1uu+++26//fbf+73fe9KTnvQP//APe3t7e3t7XdeN49ha47LWGv9pbE/TJOnpT3/6N33TN/3u7/7uW77lW77hG77hLbfcEhGZ2XUd/8muv/766667jhdsNpvdeOONL/ESL/HQhz4UkCSJ/xySbHPZMAzz+VzS3t7eD/7gD/7Kr/zKE57whL7vh2HgP0Lf98MwrFar1Wr1D//wD/fdd99f/uVfvu3bvm2t9fTp07XWWut6veZ+kvhfYhiGe+655y/+4i9uvPHGzc1NIDP/9m//9m/+5m9+67d+62lPe9o4juv1erlcrtdr2wAwjiP/0TJzvV4DkhaLxeHh4V//9V8/7WlPe9KTnvSqr/qqb/Imb3LLLbcAkvhPIIn7ZeYNN95w3XXX8X9RKaWUAkzTNI4jIInL+r63vV6vh2HY3t6ezWb8e1H5v0XSNddcc3h4WErhv8Pe3t4NN9zwCq/wCnt7e3feeefFixf5v8K2JGC9Xv/1X//17u6u7bNnz953333PeMYzzp49e+uttw7DsF6vuUwS//kkRURrDei67rbbbtvf3z9//vylS5de53Ve58YbbwRKKfwnO3HixMmTJzOT57Szs9N13Q033LC1tRUR/Ffp+/7s2bN/9Ed/9Fu/9Vt//Md/vFqtMtM2/9EkHR4ecr+tra2jo6MnPvGJ0zRl5hu90Ru9xEu8xKlTp/gfZmNj49SpUy/90i99yy23ZCb/mcZxPHfu3O///u//9m//9jAMwDAMtgFJ/IdaLBZHR0e/93u/d91111177bWPfOQjNzY2bPOfYJqmruuOHTt2yy233HrrrQcHB5mZmVz1v9Dx48dPnz79bu/2bo997GMf/OAHb2xs2OY/k21JXPakJz3p3nvv5d/q8PDw7/7u76677rrHP/7xT33qU5/+9Kcf7B88+SlP3tvbu3jx4t7eHiBpmiZga2trGIZhGPjPlJnr9ToihmF44hOf+DM/8zOr1er1Xu/1HvOYx+zs7KzXa0mAbf4TRMTx48ePHz/OZZIA2xGRmVx25syZV33VV93Z2dne3h6GQRL/JVpr991331/8xV/83u/93s///M/fddddklpr/AdprfV9bzszz507d/78+f39/XEc3/qt3/olX/IlT58+LYn/nVpr99xzz+///u/fcsst0zQ94QlPePrTn75are6888577713HMdz585xmSRJtm3zn0ZSrbW1No4jcPbs2cc//vF33nnn7u7uG77hGz760Y/e2NjgP5ntU6dOnTx5ksskAbb5PyEzd3d39/b2zp07t7e3d+edd3K/s2fPLpfLvb295XJ55513/vVf/3VEZCb/dlT+z1kulxFhm/8Oto+Ojl7qpV4K+Ju/+Zs//uM/Pjo66vt+GAb+N5ME2AZ2d3f/8A//8PGPf3xEPOUpT7lw4cLu7i7Pwzb/oSTx/GSmJGCaplLKpUuX/viP//hJT3rSMAxv/dZvfc011wzD0Pc9/6EkAba5bHt7+yVf8iVbazyn9Xr9iEc84pGPfOQtt9ySmfwnkxQRtpfL5V/8xV/83M/93K/8yq8MwwDY5t/KNiAJsM1lkngAScDBwQFwdHT0d3/3d3fccccwDBHxci/3crXWrusiQpJt7meb/w6bm5uv9mqvdvPNN29tbUUE95PEf6jW2u7u7u/8zu/85E/+5F133SWJf4kk/q2Wy2UppZTy67/+6zs7O33fP+QhD9nZ2RnHEZDEfxzbkjY3N1/5lV/57//+75/85CeXUlprXPU/WNd1EWG7tZaZtoEbb7zxMY95zMu//Mu/0iu90g033LCzs1NrHceRF8w2IAmwzb+SbWCaJkl93995552Pe9zjSilAa437SeJFcPfdd9sex1HS7bff/tSnPnW5XLbWeIBhGLjs4OAAkATY5kVjG5AE2AYkAYAk2zw/mQkcHR393d/93aVLl/b29lar1cu8zMtsb28Pw2BbEg9gm/8IXdedOnXqxhtvPHHixGq1mqYpM4FSyjAMkmwfP378dV/3da+//vqIAGxzmST+Q0mS1HXdOI6llPvuu++P/uiPfvu3f/vP/uzPzp49O02TpNYa/0Fsj+MoCZBk+7777vurv/qr1Wo1TdPDH/7whz70oaWU1hr/C913332Pf/zjf/Inf/K+++677bbbzp49u16vuZ8kSVxmG5AE2OY/miRgmiYgIrjszjvv3N3d/cVf/MXDw8O3equ3euhDH3rNNdeUUtbrNf8JSimSTpw4MZvNrr322nvvvVcSYJsHsG3bNv+TRESt1fY0Ta21cRy3tramabp48eLdd999dHQUEefPn79w4cK5c+duv/32s2fPShqGYbVajeN4++237+3t7e3t1Vol2ZbEvwuVq/5D2W6tLRaLl3qpl3r3d3934Ld+67eGYeD/Cttnz569cOFCZkqybZv/MTJTUmaePXv2p37qp2az2Vu/9VufOnXKtiT+05w+ffrYsWOnTp06e/YsDzCfzx/zmMfceOON/OeTZHu9Xq9Wq6c//ek/+qM/+hu/8RulFP4LSeJ+u7u7P/dzP5eZt9xyy3XXXRcRkmzz38e2JODMmTMv9VIvdfPNN/d9z38a2+M4/sPf/8MP/dAPPelJT9rb2+N+kviPZhtorQFnz579gz/4g1tuueW6667b3NzkP4ftvu8f+tCHPupRj/qTP/mTWmtrjav+55EkyfY4jtxPkqSIeLmXe7l3eed3eflXePmtra1SiqTWmiTb/OeQZLvv+/39/UuXLj3hCU+49957+dezDYzjePfdd997772SWmvjOPI/TGvtrrvu+tVf/dVa67XXXnvTTTdFhCRJ/CewLenkyZMv93Iv91d/9Vf7+/utNSAiuGxra+uhD33oDTfcUGsdx5H/TLYltdZms9kdd9zxxCc+8Vu+5Vue/vSnHxwcDMNgOzP5j2Ob+0kChmG47bbbnvKUp9x9990f/uEffs011xw7dkySbf73kGR7HMe77rrrGc94Bs9DkiT+ux0eHt5+++1/9Ed/tLW1dd11163X61or/zkkRUSt9dprr7355psvXbq0Xq9t87/BNE2r1QqotUbEzs7OMAznz58/f/784x73uDvuuOPP//zPH/e4x9155522gYiQlJm2uSwiaq2SMrO1lpn8u1C56j+a7dbaYrF4pVd6pXvuuef8+fN/8zd/w/8trTXAdiklM23zP4Zt25L+/u///sd+7Mce8YhHvOzLvuxisSil8B9NEpfNZrPt7e2HP/zhe3t76/WaB3jEIx5x/fXXt9Yk8Z8pIoZhODo6eupTn/oTP/ETT3jCE4ZhyExJ/HdYLBar1epP/uRPvu7rvu5DP/RDH/rQh0rKzIjgv9uJEyde5mVe5qEPfehsNmut8Z8jM++4444//KM//Ou//mtga2trf3+f/wS2eYDWGvCMZzzjp37qp6677ro3fuM3ts1/NNuSZrPZQx7ykMc+9rHXXnvt2bNnuep/JNu2AUDSbDa7/vrrH/7wh1933XWPeMQjHvnIR77Yi73YYrEAMtM295PEf45a63w+393d/dM//dMnPvGJ9957L2BbEi8ySYDtcRx5fiLCtm3+M0myzQu1Xq+f+tSn/tEf/dEjH/nIWuupU6e6ruv7PjP5jzaOY631+PHjL/VSL/W4xz3u/PnzXDaOI2D7lltueehDH3rDDTdM07Rer2ut/GeynZnAn//5n//mb/7mHXfckZnL5TIiMpP/TJKAYRhms9nf/u3f/viP//jBwcHbvM3bdF3XWuN/FUm2x3EEJNnmMkkRAdjmf4DlcvnUpz617/tHPOIRr/Iqr3LTTTdJmqaJ/2iSJHVdd/311z/2sY+9/fbb7733Xv6XiIi+72231qZpuu222/7u7/7uz//8z5/+9Kc//elPr7WeO3funnvuKaW01oDMBABJkmzbnqYJyEz+A1C56j+B7dba9vb2y7/8y99333133HHH+fPn+T9BEtB13TiOtm1L4n62+Z/Btu2/+7u/+4M/+APbr/qqrxoRklprpRT+ox0dHZVSbrnllnvvvfdpT3uaJNvATTfddObMma7r1uv1bDbjfpL4jyaptXZwcPCHf/iHf/iHf3jXXXdlJv99MnO9Xj/taU8rpTz2sY8FbrzxRkmz2Yz/PrYlPexhD7vuuuu2tramaeI/h+1xHH/nd37n937v946OjrhMEv8lWmt7e3t///d//7jHPe666657iZd4CaC11nVdZvIfx3bf9ydOnHjlV37l3/zN39zf3+eq/5F2dnZ2dnZOnz69s7Nz7NixG2+88RGPeMSNN974Ei/xEn3fz2YzSZlpu5QCSJLEf5pSysHBwd133/1Xf/VX9957L5CZgG3uJ4kXyrakiKi1AtM0ZaYkLpPE/ySS7rnnnl/91V89fer0S7/MS3ddJ8k2/9Faa5IknTx58uTJk3fddRcwn89XqxWXXXPNNTfccEOtdblcllJqrfxnGsdxd3f38PDwL/7iL37v937v7Nmz4zgCmcl/PknAbDY7PDz87d/+7euuu+6VX/mVb7nlFkm2+V9Fkm3AdimllNJas83/GH3fr1ar5XL55Cc/+Wd+5meOHTt26tSpiKi18p8jM0spN99889bW1r333sv/HqvVam9v79y5c3t7e3/yJ3/yd3/3d3//939/4cKFg4MDwHYpxTbPKSL6vl8ul4Bt/sNQ+T9KEs+Pbf5L2B7H8TGPecylS5f+4i/+4rbbbjt79uzR0RH/+9kehoHLbAOSbAOSeB62+W/SWvvTP/3Tm2++eb1eAzs7O5cuXSql8B9BEvc7ffr02bNnX+IlXuIv//Ivga7rhmEAMvPBD37wsWPHhmHgAWxzP0n8RxjHcbVa/c7v/M7f/d3fPe5xj+M5SQJs819lvV5LAp785Cf/yZ/8yS233PLwhz/86OjItiT+O5RSbL/CK7zCwx72sMViAYzjWErhP8HR0dEznvGM3/qt3/q7v/u7UgqX2eY/gSTbgG3uN44j8Id/+Ic333zzS7zESwC2JdnmfpL4d7ANdF33Ei/xEk94whN+67d+i6uen9lsZntra2u5XM7nc+4niX8NSfxLbHO/YRg2Nzd3dnYWi8XDH/7w66677hGPeMT111//0Ic+9Pjx4ydOnABKKbYB27Z5ANtcJon/aOM4dl23Xq9/7/d+b3d3t7XG87DN/STxPCRx2TRNgG1JgCTuJwmwLYn/BJJsS+Iy27wAtu+444777rvvZV7mZV78JV68lMJ/jo2NjWEYtre3b7zxxq7rAGC1WgF930/T9KAHPejFX/zFh2EAIsI2/5m6rsvMX/mVX/mN3/iNZzzjGUBEAJnJfw7bPKflctl13TRNv/Zrv3bjjTe+0Ru90cMe9rCIyEz+V5EEAJmZmREB2OY5SeJfYpv/aOv1WhJwcHDwx3/8x6/6qq/6qEc96kEPetA0TZL4DyUpMzNza2vroQ99qG0gIjKTB5AkSRL/A2Rma62UUkoppdx1111/9md/9nu/93u/+qu/yv0kcVlm8jxaa8vlkv94VK76T9N13WKxeLEXe7F3fMd3/KEf+qH77rsPiIjM5P8W2/xPddtttz3+8Y9/8Rd/8Yc97GE7OzsRwX+CYRhms9nGxkbf99xva2vruuuu29jYkFRrtc39JPEfLTPHcfzjP/7jP/iDP+B/mL/8y788derUK7/yKx87dqy1xn+fWuvOzs7DH/7w2WzWWpumqZTCf7TW2sWLF3//93//rrvu4r/PNE2333773//937/yK7/ymTNnaq2tNf4TbG1tXXfddYvFYm9vj6uex87Ozsu8zMu867u+63q9rrVyP0n8a0QE/5JxHOfz+fb29nw+v+mmm2az2WKxmM1m8/l8c3NzZ2dnY2NjsVhwWWZK4jlJ4j/fcrnc399/whOe8NSnPnUcR/6tJPE8bEvif6RhGB73uMf99V//9eu+7utKss39JPEfoZQSEX3fX3vttYAk20Df98MwdF33oAc96NSpU621WmtE8J/s3nvv/bM/+7Of+ImfuP3223kASYBt/vNN0wSUUu69995f/uVfPn78+IkTJ7a3t2ut/G9mm/+plsvl3/7t3950003XX399RNiWxH8o2621jY2NjcXGbDYDbPM/WK2167ppmo6Ojv70T//053/+53/nd35nd3eX/35UrvpP03VdZp44ceK1Xuu17rzzzvvuu+8pT3lKZnLVfwlJtu+8887HPe5xf/RHf/SgBz1IUt/3mcl/tPV6vVgsjh07Np/PI2KaJuDUqVMPf/jDd3Z2IiIi+E92++23/8M//MPTn/70Cxcu8D/MuXPnnva0p/35n//5Ix7xiBtvvJH/DhHRWuv7/tSpUw9/+MNns5lt25K4n23+I2TmpUuXfuu3fuvpT386/4UkAba5zPbtt9/+D//wD3/7t3/7Gq/xGpubmwcHB13X8R/t+PHjD3vYw7a3t3d3d8dxtM1ltrkKTp48+bIv+7I33XTT0dGRbe4niX8NSfxLpmmaz+fb29vz+fzYsWMRUWuVNJ/PJUXE0dER0FrjstZaREjiv9Z8Pv/zP//zP/iDP7h06RL/+STxP8bv/d7vXX/99W/4hm84jmMphf8Ekmaz2XXXXccDTNPUdd3JkydvuummkydPjuNYa40ISbb5T/NXf/VXv/3bv/34xz+e50cSYJv/ZNM0AaWUxz3ucb/zO79z5syZ13qt12qtlVK4TJJtrvoPMgzDn//5n1977bWv//qvP5vNbPMfR1Jm2ra9tbW1vbO9WCwA2/wPNk3TOI633XbbE57whF/8hV/887/489tuu21ra4v/flSu+s8hSVJmllJuvvnmN37jN77vvvv29vbuu+8+LpME2Oaq/2S33Xbbn//5n7/pm77p1tbWfD7nP8E4jqWUzc3NrutqreM4Ajs7OzfccMPm5mZE2LbNf6b9/f0f//Efv+uuu1pr/A+zXC4vXrz4S7/0S8eOHbvxxhsBICJsZyb/JSQBpZSdnZ3ZbAZkZkTwHyQixnGMCEl33XXXk570pL/6q7+apikzuZ8k/mtN03T77bf/9V//9Uu+5Etubm7yn2Nra+v6669fLBZd143jyFUPYHtjY2Nzc/PEiRNd19lurXFZRPCvIYl/iW0AkBQRgG3b6/W6lFJKGYah6zpAEv+1IsK2bWAcxz/4gz/4m7/5G/7/ue+++/7sz/7svvvui4iTJ0/yH621Jgno+54HyMyTJ09ef/318/m8tRYRkgDb/EeTZJvL/uZv/uYv//IvgWma+G81TROwWq3+9m//9uabb37xF3/xnZ2dxWIhSRIgyTZX/Ucopdx9991/8zd/84xnPONhD3tYKcV2RNjmP4JtLrO9sbExm80iIjP5H+zw8PD8+fN/8id/8mu/9mu//Mu/zGUHBweAJP47EVz1n8M2l9kehuGxj33sq7zKq7z0S7/0jTfeKEmSJEkRIUkS/3tIkiRJEi8CSZIkSeK/w6VLl+68887VanVwcNBas23btm3+g7TWbG9ubvZ9L0kScPLkyePHj7fWJPGfo9Y6jmNr7eDg4ClPecrv/d7vnT17tu97SZIkSeIBJEmSJEmSJEmSJEmSJEmSJEmSJEmSJIl/n8c//vG/8Au/8LSnPe3ChQur1SozJfFfKDMl3XTTTY961KOOHz8eEUDXdZIkcZkkSfybRERmttY2Nzd3d3ef+MQnLpfLcRxt27Zt27Zt27b5DyVJEgBIksRlti9evPjbv/3bZ8+e3djYKKVIkiRJEv9Bpmna2Nh4iZd4ia2tLa56TpIkAbVW27YjIiIiQpIkSZIkSZIkSZIkSZIkSZIkiReBJEmSANu2uazWCrTWFotFRESEJEkRAdi2DQC2bXOZbdu2bdu2zb9DrVUSsLe396d/+qePe9zj7rzzTv7jSJIkSRIPIEmSJEmSJHGZJEn8u0mSJEmSJEmSJEmSJEmSJEmSJNVabf/93/390dER95PEfxDbXCZpe3vbNvcbx/HFXuzFjh8/DkREREjiP8fR0VEp5Td+4zee8YxnPO5xjxuGgeckSZIkSZIkSZIkSZIkSZIkSZIkSZIkSZIkSZIkSZIkSfxLpmnquu7uu+++9dZb77vvPttAREji/yhJkiRJkiSJyyRJ4j+UJEmSJLXWbGfmpUuXLl68aDsiIkKSJEmSJEmSJIl/DduAbUl93584ccJ2ZgKSJEmSJElSREjiv8k0TV3XHRwcrNfrc+fO/cRP/MT3f//3/9Ef/RH/EkmAJEmSJEmSJIn/eARX/WeSxGXDMLzKq7zKW7zFW5w5c2ZnZ6frOsB2Ztq2zVX/CSQB6/V6tVrde++94zi21vhPUGsFuq6rtY7jaBvo+/6GG26otfKfZrlcttamabrzzjv/9m//9ujoaL1e2+Z/nmEYDg8Pn/zkJ1+8eLGUIqnWmpn8V7E9m81uuOGGEydOdF0nSVIphf8IEZGZkjJzb2/v8Y9//N/8zd9kJs/Jtm3+ay2Xy4sXLz7jGc+4++67I4L/BOM4llKuvfba7e1trrrqBchMYLVaXbhw4Ud/9Ef/7u/+7uDgICL4/8R2Zu7v7992+23r9Zr/aLYz03Yppe/7xWIxm82432KxuP7667e2tiRJAmzzn6OUct999z35yU9+0pOexP8kmTkMw6233voHf/AHy+VymiZAEmCbq/7jtNb29vb+9m//dpqm1lpEZCb/QWwDEQFIms/npRRJ/A8zm80ODg76vv+Hf/iHH/iBH/iN3/iNxz3ucZcuXeIBJPHfjOCq/xKr1erYsWMv93Iv90Zv9EY33XRTKSUzbXPVf75xHA8ODp7+9Kcvl0vb/CeYzWaz2azv+77vM9M2MJ/Pb7jhhq7rANv8J4iIzc3N7e3tv/u7v/urv/qrzARaa/wPExFAa+3JT37y05/+9I2NDUnjOPJfa7FYPOpRj7r++uv7vrcNSJLEv1tm2q61TtN04cKFJz/5yX/xF3/BC2Xbtm3btm3btm3btm3btm3btm3btm3btm3btm3btm3bPIAkAFitVhcvXnz84x//9Kc/nf8c4ziWUh7ykIecOnVKElf9zxYREREREcG/km3btm3zrzRNk+2Dg4M/+IM/+LM/+7Pz58/blsT/M7bPnTv3hCc84fDwkMsk8R+ntWa71tp13c7OzmKx4LLZbLa9vf2whz3s+PHjkiJCEv85bEfEuXPnfv/3f//222+3Ddi2bZvLbNu2bZv/Qq21zLz11lt/8zd/8/bbbx+GITMl2eaq/1C29/b2/vqv/3pvbw+otdq2bdu2bf6DlFK2t7e3t7dt8z+Mbdv33HPPb/zGb/zwD//w3/7t367X61IKL4Bt27Zt81+H4Kr/En3ft9ZOnz79tm/7to997GM3Njb4P8d2RPA/jCRgtVrde++90zTxn6PWKqnW2nUdl0nq+76Uwn+m7e3tjY2Nw8PDu++++6677gKAzOR/GElARNx5551Pe9rTxnHc399vrfFfazab3XjjjSdOnLANSOI/jm0gM/f29m6//fb9/X3+x1iv1/fdd9/58+drrfwnGMcxIq655pqdnR3AtiTbXHXVA0zTlJlPfvKTf+u3fuv8+fPjOPL/jG0gM/f392+//fbVasV/jswESimLxWI2m0kC+r7f2Ni4/vrrt7a2JAG2+c/RWrvzzjsf97jH3XHHHfzPU2s9ODj4u7/7u7/4i79YLpfjOGYmV/1Hs217b2/v9ttvb62tViv+c0iaz+fz+Zz/eS5durRer3/zN3/zz//8z8+ePTuOo6TM5H8WKv+H2OZ/qr7vbZdSaq1v9mZvtl6v//zP//yuu+7i/xxJmcn9IsK2be4nCbDNZaWUrutms9lisdjZ2dnc3Fyv19xvmqblcrm3t7dcLqdpAiQBEcFlmdlaWywWkpbLpaTMBCICsA1IAlar1Xq9lsR/glKK7TNnzhwcHHC/ra2tra2tUopt/nMcHR2N43jvvffeeuutly5d4l9im/9MkngBJK1Wq6c97Wn33nvvwcHBzs5Oa00S/1Vms1kp5aVf+qVvuukm21xmm/8gpZRhGCT92Z/92fnz523zAtgGJPGfyTb3s/1Xf/VXr/qqr5qZkmzzH+rUqVMXLly46aabSimtNaCUkplc9Twk8V/FNg8gictscz9JvMhsS7LNZbZ5kdnuuu4pT3nK7//+7z/hCU84OjrKTEmZyX++zOQySZIigvtFhKRhGICI6LpuGIbFYrGzs7O5uSnJdmZmZmbazszW2jRNwzAMw5CZQGa21rhfKaXWul6vuUySbR5gNptlZikFkMR/HElARNgupQCSJAH7+/sR8bCHPWyxWJRS+M+0ubl56dKlX/qlXzp79uzu7i7PyTbPyTb/0STxPGwDrbWIWK/Xf/qnf/pSL/VSL/mSLzmOY63VNv87ZSb367puHMfZbGZ7GAZAkqTM5LKu62qty+WylLKzs7OxsXH8+HEAyEzbmcllZ8+enaZpGIbMzEzbmQnY5n62AUkR0VoDuq7ruu7o6AhYLpd7e3u11lLKNE3z+by1xv1s828liftFRNd1tgHbPIDtzLTNf4dhGFprf/3Xf/1Lv/RLf/7nf85ltnlOtrmfJO5nm/8iVK76LyFJUt/3tdZHPepRr//6r3/77bfv7+/v7+/zf0hrjcs2NjYyMzNbazs7OxsbG1tbWxsbGxsbG/P5fGtra7FYZGYppe/7rutKKbPZbGNjYzabTdPE/aZpGobh6OhovV4Dq9Xq4OBguVweHR2N47her6dpWq/X995779HREWC7lBIR4zgCkiTZBpbL5Wq1igj+c9iezWYbGxtcVmvtum6xWNRabfOfZr1e33nnnRcuXDg6OgIASfwPk5mSgL29vYsXL955550PechDaq38F5rNZqdPn+66ThIA2JbEfxBJmblare69994LFy4ArTX+Z5im6dy5c3fdddfu7u7x48f5j9Za67pua2vr9OnTi8VitVplJldddT/bmXnPPff82Z/92Z/92Z/dcccd4zhKAmzzn8m2bUBSRNRa+76fzWa11htvvLHrutls1vd93/dd1/V933Vd3/ez2WyxWMxms62tLe534cIF7re3t9daG4ZhHMd77713mqZpmlpr4zgeHR3t7+8vl8v1eh0Rs9ms67rDw8PWGvebpuns2bPr9Zr/ZBsbG7PZrJTSWuu67tixY7Zrrfwn29/fv+OOO5785CcfHR3xP4kk25kZEa21Jz/5yU996lMf85jH1Fr5v2IcR2C9Xs/n81tuueXEiRNd181ms67r+r7v+77v+tpVSbPZbGNjo+u6ra0tAMhM25nJZQcHB9M0DcMwTdPZs2enaWqtTdN07ty5aZrW6/U4jvfddx8QEV3XtdaAcRzHcQSA5XJ58eJFoJQyTZMk/hNIms/n8/mc/0mmaRrH8alPfeov//Iv/93f/d0wDPzPReUqkGSb/xIR8dCHPnQcx1d6pVdarVaPf/zj+b9Cku3ZbLaxsTGOY621lFJKufnmm2+44YaHPvSh119//YMe9KCNjY3Nzc35fH7y5Mmu67quq7VGBFBrjYiIiAggM1tr0zRlZmYCq9Vqf39/tVrdfffdZ8+evf3228+dO3f33XefOHHivvvum6bp4sWLW1tbwzCM4wjY5jJJBwcHBwcHkmzzH621VkqZzWbb29uSgPl8Pp/P5/N5RGQm/zkkLZfLJz3pSffcc884joAk/keyLQm45557nvSkJ1133XXb29v8F9ra2rr55ptns1lEcD/bkviPkJnA/v7+0572tAsXLgC2ecFs8x9NEs9PZl68ePHs2bPL5fL48eP8R2ut9X1/6tSpm2666cyZM3feeWdrrZTSWuOq/3kk8W9l2zaXSeJFdnBw8ITHP+Gnf/qnf/d3f7fve0mAbf6TSdrZ2bFtG+j7/tSpU7fccsvp06cf9ahHnTlz5uabbz59+vR8Pu+6ruu6vu/7vq+1RoQkwLYk7ifJ9jAM0zQNwzCO41133bW3t3f+/Pm9vb277rrrrrvuetrTnnb33XfP5/NpmoZhGIahlBIRmZmZtsdxvPvuu1erlST+o0UE99vZ2dnY2IiIcRyPHTt25syZzOy6bpom/jOtVqt77733iU98YmZyP9tcJgmwzX8HSbZtt9ae8IQn3HHHHbXWWiv/m3Vd13VdRGQmMJvNaq3XXHPNDTfc8OAHP/jMmTM333zz6dOnb7rpplrrbDartfZ9X2stpURErVUSkJm2M5PLbLfWhmGYpunSpUt7e3vnz53f29+79957z58/f/ttt589d7bv+3Ech2ForUVEa20cx8wEgPV6feHCBR7ANveTxH+EUsrm5ubW1pYk2/zPkJn33HPPH/zBH/zmb/7m7u5uRPAisM1/AypXPY/WWkRwmST+o2XmyZMn3/md3/n8+fN333337u4u/3vYlsTzY7vruhtuuOEhD3nIy77sy+7s7Jw+fXpnZ+fmm2+utdZaa63b29vcT1Ippe/7Wqvt1to4jpJKKREBZGZrzbakWqvtjY2NjY0N4JZbblmtVoeHh+v1+ujoSNLe3t7Zs2fvuOOOS5cuPeEJT7jtttvuvffeg4OD1WrFZavVarlc8p/Ddiml7/uNjY2u66Zp6vu+7/tSim3+05RS1uv1nXfeeeHCBf7Hsy3p4sWLd95553q93t7e5r/QbDY7c+ZMrVUS/wls214ul/fcc49tQJJt/meIiKOjo7Nnz15//fX8R7MdEdvb26dPn97Z2bn77rtba7XW1hpX/T8jyTYPYDsz/+zP/uzbvu3b/v7v/z4ihmGQZJv/Eq/8yq98zTXX3HLLLddee+31118/n883Nzdns9lsNpvP5xsbG7PZbG9vr+u6vu9LKRHRWhvHUVKtNSIyE7ANZGYpZTabdV1XSqm1njlz5rrrriullFLOnj07TdM4jq21e+6559y5c3fcccf58+f/9m//9ty5c+fOncvMaZqAS5cuZSb/yRaLxWw2iwhgY2Pj2LFjQK11HEfuJ4n/aE9/+tPvu+++zOR/Ktu2be/u7t52222nT58+ceKEJP5Hsi2JF6y1durUqQc96EEv9mIvdsstt5w8efLM6TPbO9u2d3Z25vP55ubmbDYDSimz2azWGhFAZvIClFJKKZkZEeM4njx58tSpUw9/+MNLKQcHB6vV6vDwcL1er1ar8+fP33HHHefOnbvzzjuf/vSn33rrravV6uDggMtWqxWXScpM/hNIWiwW8/lckm3+B5imaRzHP/zDP/yzP/uzZzzjGUBrjf+5qFx1Wa21tbZcLltrs9mM/0zjOF5zzTWz2ewt3/Itd3d3f+M3fqPWOgwD/0vYlgTY7roO2NraOnHixCMf+ciHPexhD33oQ0+cOHHTTTedOXPm9OnTtiVFRERI4gEkAYBtSaUULpNk2zZQSuF+kgBJgO2+77e3t1trtjPTNnDbbbft7e299Eu/9N7e3hOf+MSLFy/efffdu7u7586d29vbK6VM01RK4T/a0dHRfD4fx3FjY2Nzc/PixYu11r7vJfGfqdYaERcuXOB/CdvjON53333TNPFfKyI2NjYiYnt7+/DwkP9omWm7lPJiL/ZipRSeH9v8Z5LE/Wxzv1rrOI7XXnvtYrGwzX+O3d3dW2655VGPetTjH/94ICK46v8WSbYl8ULVWjMzMyNiHMdxHH/pl37p137115785Cfv7+9nJmCb/wi2I6LWGhHL5bLrunEcNzY2brjhhkc84hEPfehDb7jhhmuvvfbaa6+95ppruq7b2tqazWaz2cw2AEgCTpw4wQPUWrlMEiCJ+5VSgGmagFprRJw5c8Y2YPtBD3qQbS57+MMfvre3d+7cub29vVd8xVe85557nv70p99zzz1333330dHRM57xjP39ff4TSOJ+GxsbGxsby+US2NnZOXbs2JkzZ/b29rqu4362uZ8k/iPcfffd99xzT9d1koZh4H6S+B9AEmB7Pp/ffvvtT3va0x70oAdlZimF/6lms1nf9wcHB5lZSmmtLRaLzc3Nm2+++brrrrvxxhtvuOGGBz3oQQ9+8IM3NzdPnDgxn8/n87ltAJDEc8pMHsA2IAkopXDZNE1ArbXWygMcP36cB9jb23vEIx6xt7e3Xq/vvvvupz/96ffcc8+9995733333X777efOndvf3wdqrZkpif9okjY3NzNTEs/Jtm3b/BeyPU3T0dHRb//2b//pn/4p/wtQueqyUkpESMrM1lpmRgRgG5DEf5xSSkRsbW29xEu8xGu/9mvffffdT37yk+fz+Wq14n88SbZtz2az2Wx2/Pjxvu8f/vCHv+RLvuTLv/zL33zzzQ95yEP6vh+GwTbQWpNUa5UE2AZs8x9BUq2V+0l6zGMeYzszW2t7e3t33HHHk5/85DvuuOPv/u7vNjc3JZVS+M8hyTbQdZ2kruu6rgNs858mM1tr0zRN08T/Esvlcr1eZ6Yk/gv1fb+1tdV13TiO/CdorUk6ceLEy73cy73ES7wEz49t/jNJ4n62uV9rbbVa3XzzzcePH+c/gSTbXNZ1XUS01qZp4qr/f6ZpWq/XpZSIWK1WFy5cuOuuu37+53/+L/7iLy5cuDAMA/9xbAOttcyMiBMnTiwWi2PHjt14440v9mIv9hIv8RIv93Ivt7W1NZ/Pu66rtQKZ2VqzDUji3y0ieH4iYmNj4/jx4zfeeGNmllIuXrx4zz33XLx48Y//+I+f8pSnnD59+tSpU/xXkTSbzba2tlprkjKT+0UE/9Ge9KQnPelJT5Jkm//BVqvV7u7ubbfddnBwcOzYMf5Hsg0Mw9Bay8zFYtF13cbGxo033nj99de/5Eu+5Mu+7MuePHnyuuuu29ra2traKqWsVivbtgFJ/EeLCACQFBGnTp06ceJEa63v++VyeXBwsFwu/+Iv/uLWW2/9+7//+2c84xk33XRTKSUzbUviP01EtNb47ybp3Llzf/EXf3Hfffft7u7yvwCVq2CapmEYgK7rJEVEZvKfQ1LXdev1Grj22mtf5mVe5vz58+v1+o477uB/iVKK7ZtvvvllXuZlXvzFX/ylXuqlHv7wh3ddNwzDYrGQFBG11swESimAbUm2JdmWZJv/aJk5TVNElFJqrSdOnNjY2LjpppvW6/U7vMM7rFar06dPb25uHh4e8h9Nkm3bkvq+7/u+7/uu6/hPNgzDMAzDMAzDAEjif7y9vb3VapWZEZGZ/FeZz+fHjh2bz+er1Soi+I+WmaWU06dPv9IrvVIphefHNv+ZJHE/29yv7/txHPu+39rass1/jogAFotFKWUcx3Ecuer/n1LKbDZbLBb7+/vnzp173OMe9z3f8z2Pf/zj77nnHv5zdF03n8/7vn/FV3zFxz72sa/xGq/x4Ac/uNba932tNSKA1pok21wmif9k4ziu12uglFJKmc/nJ06c6LruzJkzD3rQg1pre3t7Z86c4b/Q5ubmiRMnxnGczWb8J3vGM57x+Mc/XtIwDPzPdscddzz1qU/d2dnhf6qIsJ2ZmQlcf/31j3rUo17zNV/zEY94xIMf/OCNjY3NzU1JEVFrnaZpHEcuk8R/iVprKSUiDg8PZ7PZbDYDTp06dXBwcOnSpYODg4c+9KFd1x0dHdVabfMfzbYkSZL4H6CUcv78+d/8zd986lOfyv8OVK6CUsodd9zR9/3GxsZsNqu1SuI/h+2u64ZhyMzNzc2bbrrpDd7gDe65556LFy8ul0v+N3j5l3/5l33Zl33pl37p48ePP/ShDz1+/Pj29jbQWiulAMMwRERE2OYySbYB24Bt/hNERETYXq/Xmbm9vd33/fb2NjBN03K5tH3hwoXZbMZ/NEm2bUdEKSUiSim1Vtv8Z2qtjeM4TdM4jvwvsVwu1+t1ZvJfq+/7jY2Nvu+HYZjNZvyHsh0RETGfz8+cOTNNE8+Pbf4zSeJ+trlfKaXruswchqGUIon/aLYlAbXWiOCq/08kScpMLlutVuv1+ulPf/pf/dVf/c7v/M7v/d7vDcNQSmmt8R9KEvDwhz/8VV7lVR71qEc95CEPufHGG6+55pq+74FSStd1pRTul5m2+S/RdZ0k29M0TdN0eHgoaTabdV135syZw8PDW265pdY6DAP/Vebz+dbWlm1J/CewHRG2gYsXL07TFBE8J9uAJP7HODw8vOeeew4ODra2tvgfybbtjY2NF3/xF3/xF3/xxz72sQ960INuvvnmjY2NY8eOlVL6vq+1cr/Wmm3+S0gCpmlar9fTNNkGMjMzT548ubm5eeLEidbafD6XlJkR0VrjP5rtiJBkm/8BLly48JSnPOVP//RP1+s1/ztQ+X+stWZ7d3f3T//0T/f29kopr/qqrzqfzzOzlMJ/mtZaKaXruvV6fd111508efI1XuM1zp49+3u/93ur1UqSJNu2+R+glJKZtmez2ZkzZx7zmMe85Vu+5SMe8YhHPOIRm5ubPEApBQBst9aAiOB5SOI5SbItiQeQBNjmOdnmBbBtG+i6DhjHEZBk23bf9/ynkWQ7MyXZtm3bNv/5bN97772r1UoS/xu01o6OjmqttvkvNI7jtddcW0rZ3t5er9eAJJ6Tbf6tSimS1us1EBE8P5L4zySJ+9nmAaZpAmqttvnPERE333zzjTfeGBFc9X+UJJ6HpIjoum4Yhmmapmm64447/uZv/uYnf/Inf+d3fgcAbEviP4Ltrutms9nOzs4jH/nIl3u5l3vlV37ll3mZl1ksFqWUUkpmZiZge5omSYAkLpPEv4kkXmS2bQOlFMC27YiIiNbafD7PzGEY+C90/Pjxra0tSaUU2/wniIjM3N/fH4ZhHMdSCs+Pbf7H2N/fPzo6igjAtiT+B5BUSgGmabL9iEc84rrrrnvJl3zJN3mTN3n5l395nlNmDsNgm/tJ4n6S+NeQxIvMNmBbUtd1krjfer0Gaq21VmCaplorIInnxzb/VrYlScpMnpMkSZL4L3RwcHDffffdddddq9WK/x2o/D9mexiG3d3dn/mZn/nzP//z48eP33TTTddcc01m2uY/TWZGBJf1fT8Mw2u/9msfHh4+/vGPv/vuu1trtvkfo7UGSLrmmmve6I3e6O3e7u0e+tCHbmxsLBaLiBiGgRfMNs/DNv/nSMpM25Js27Ztm/9kESGp7/vNzc31es3/Bpubm13XRURmSuK/ymKx6PouImzb5jlJ4t9BEv9LSOI/QWZGBPeLiMzkqv8fbNturfV9D9x1111/8id/8m3f9m1PeMITIoL/BOM4njx58mVf9mU/4AM+4Oabb77xxhu7rmutZWZrzTZXvQClFP4zDcNwdHQ0DAPQWuN/vMxcr9dHR0eLxYL/MWxP08Rlp06desVXfMW3equ3epVXeRVJ/A9jmxdBZpZSbPOfIDMlRYRt/gd44hOe+Pd///er1Yr/Naj8P3Z0dPTEJz7x677u626//fZz585duHDh137t11prr/AKr5CZpRT+8x0cHEi67rrrXv7lX/4N3/ANf+VXfuXs2bPDMPA/QCmltTabzW688caXfMmXfJM3eZNXfMVX3Nzc3N7eltRaa61x1WUR0VqzLYn/Qq21Wutisdja2rpw4QL/G+zs7GxsbNRaW2u1Vv6r7OzsbGxslFJaa1z1nyAiuOr/q2EYWmsHBwfPeMYzfud3fuenf/qn77jjDv5zlFJe7/Ve7w3e4A0e85jHPOQhD9na2pI0jqNt21z1AkiKCEn854iIzFwul3t7e6vViv8lbB8dHe3t7Z08eZL/SWxvb2+/wiu8wmu8xmu8+qu/+qlTpyT1fZ+ZXPWcbEuSZJv/AZ705Cf99V//Nf+bUPl/7GlPe9qv/uqv/umf/unu7u58Pq+1/uqv/uqpU6ce85jHbG1ttdZKKYAk/tPs7+/fcMMNBwcHD3nIQ97lXd7ltttuK6Xs7u7u7e3x3y0zgRtvvPFlXuZl3uRN3uRVXuVVzpw5c3BwkJkAEBGSuOo5RYQk2601/pPZBmaz2ebmJv9LLBaL2WzGf7nNzc3ZbAZM08RVV131b2XbdkTwnM6fP/9Xf/VXf/u3f/vzP//zd91119HR0Ww2G8eRf6uIsJ2ZgCTu97qv+7qv/dqv/Wqv9mo33njjiRMnWmvjOE7TBEQEV71gkvhPI2kcx/V6fXR0NI6jJC6zzf9swzAsl8vWGv/dbEvisptvvvnFX/zF3/RN3/TVX/3VH/KQh6zXa9uAJNtc9T+MJNtcdscdd5w/f57/Taj8PzOO4zAMmXn33Xd/3/d93y//8i/v7u5GxGq1Gsfxrrvu+p3f+Z3rr7/+Ld/yLYdh2NnZmaaJ/xy2gRMnTiyXy4jo+/4Rj3jEO7zDO3z/93//fffdN5vN1us1/01KKZlp+0EPetDLvdzLvdd7vddNN9108uTJzNzc3LQNALZ5HrYBSYBtXjSS+I8giedkm8sk8V8iImxP0zRNE//JbEva2dlZr9f8L5GZi8XCtiT+C61Wq1tuuQWYpqnWCtgGJAG2+Y8jiefHNv8XSYoI2ydOnLjxxhsPDg646v8i24Dt1tp6vZZUa42I1tqlS5d+//d//+d//ud/+7d/e71ec9l6vZbEv0mtFchMLrMNHD9+/LGPfez7vd/7vcRLvMTp06f7vl+tVoDtWqttwDYgiedkm/84kvhfKCIkSeI/ge3MtH3HHXcsl0v+98jMixcuZmZmllL47yOp67phGG6++eaXeqmX+oAP+IBHPvKRp06dWq/XgCTbgCT+S0jiP5oknpNtQBJgm38fSTyApIiQxH+yiGitDcPwD//wD09+8pMvXrzI85DEv5Vt/hNR+X9mGIZa6xOe8ISf+qmf+r3f+70LFy4AmQm01tbr9R133PEbv/EbN99886Mf/ehpmvgvtF6vX+qlXurOO++8cOHC0572tFJKa43/Dq014MVe7MVe5VVe5R3e4R0e+tCHbm1tSZIESLINSOKq59Fam6ZpmqZhGPhPJqmUcubMmfl8zv8Ss9nszJkzpZRSCv+Faq1d10WEJK76jybJ9mw2m81mXdeN48hV/xfZltT3/Ww2G4ahtfaMZzzjSU960s///M/feuutz3jGM7quW6/X/Lu11iTZ5rKIOH369Gu91mu91Vu91UMe8pDjx49HxNHRUdd13E8SYJurnh/bgG3b/Jewzf8emRkR/Leqtdq+6aabXvmVX/mt3/qtH/nIR25ubmamJK7632C5XN59991HR0f8L0Pl/5nMfMITnvDzP//zP/VTP3Xvvfd2XTeOI/drrd1xxx2XLl266aabtra2br755q2tLf6rzGazhz/84a/yKq9yzz333HPPPZnZWuO/VimltTabzW688cY3eZM3efVXf/WXfdmXba0BkiTZ5qoXahiG1towDMMw8J8sImaz2c0337y5ucn9JNnmf6rNzc2bb755NptJss1/lb7vu66rtUrKTK76DyXJ9nw+n8/n8/lcku1xHLnq/xZJrbVxHDPznnvuefrTn/4nf/Inf//3f//nf/7nh4eHwzDwHyQzASAiSinXXHPNa7/2a7/FW7zFq77qq07T1Pe97czkeUjiqudHUilFEle9ULYl8d+h67rrrrvujd/4jV/5lV/5NV/zNW3bnqap1iqJq/4Hy0xJ+/v7T3/60/f29koprbWu66Zp4n8BKv/P3H333T/xEz/xMz/zM/feey+QmfP53PZ6veayYRgODw9/8Rd/8eTJk2/+5m++tbXFZbYl8Z9psViM4/jIRz7yHd7hHf7sz/7sCU94QimltcZ/ocwEbrzxxpd5mZd50zd900c+8pGXLl3a3NyMCElc9SKYpgkYx3EYBkBSa62UYpv/BH3fnz59ejabAZJsA5Js8z+DbUCSJNuz2ez06dNd15VSpmniv0pEdF1XawWGYeCq/2iSuMw2kJlc9X9LRNiepunSpUuHh4f/8A//8Ku/+qu///u/f+HChdVqxX+OUkrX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4Ojo6PDwcLVcrYd1KWU2m5VSTp8+vbGxsbm5OZ/PX+zFXmxzc/PYsWNbW1uS+r7v+z4zbWdmRPBfa5omIDPPnTv3tKc9bX9/f2trq7VWSuE/miQgM0+cOPFSL/VSb/iGb/hTP/VTh4eH/A+TmTfddNNbvuVbPuxhDzt27FhmApL4L7S/v79arVprkrjqP80wDMMwDMNgm6v+T5B0/Pjxl3/5l7/33nuf8IQnPO5xj1utVrb5T1BrHYZhsVi8yqu8yqu/2qtfe+21Xde11vgv1FrLzMzMzIODg7Nnz95xxx1nz569ePHiarU6ODhYLpeXLl3iftdcc02tte/7Wustt9xy5syZm2+++fTp033fl1IycxzHWmtElFJs2wZs819rf39/uVy21mqttvmPZltSRNRar7/++htuuOHpT386IIn72eZ/mOuuu+7aa68FSimZyX+5l3/5l3/t137t06dPr9dr/qu01tbrtW1Jku69995Lly6dPXv20qVLT3/601er1cHBwWq1uueee7jf5uZm13V939dajx8/fubMmZtvvvnMmTP7+/uLxWJra2uxWGSmpIjg/x9JBwcHh4eHkiTxvwyV/0Naa6UULjt37txP/dRP/dzP/dztt98OlFKAcRwl2ZbEi6aUslqtnvGMZ/zmb/7mIx7xiK2treuvv357e3sYBv7zZWZEvPRLv/Rtt9129913/8Vf/MXZs2f5jzabzR784Ac/+tGPPnPmTGstMyOC/2S2Z7PZ3t7euXPn9vb2/uzP/uypT33q0572tP39/fV6vVqtDg8P1+u1be63v7/fdV3f913XlVIkcdl8Pt/Z2Tl9+vTOzs4tt9zyiEc84hGPeETf99ddd918PgciggewzX+mzJRke29v7957710ul/xnigigtTabzd7iLd7iL/7iLw4PDy9dumSb+0niv9UNN9zwYi/2Yq/8yq9cSslMICL4r3V4eLherzMzMyVxP0lc9R9nHMdxHG1z1f8hpZTTp0+/wiu8wqVLl5bL5a233rpcLvlPICkiuq571KMe9aqv9qpbW1v7+/uz2ay1xn+0iMhMnpOkW2+99SlPecpf/MVfPOUpT9nb21utVkdHR+v1+ujoCLCdmbZba7aBWmvf913XdV3XWpvNZhsbG/P5/MSJEzfccMPDH/7wG2+88SEPecjJkydPnTolSRL3s52ZXCaJ/0xHR0fDMEzTNJvN+M9USjl+/PjJkyef9rSnSeJ/tpMnT548eRKwbVsS/yVsSwJe6ZVe6ZGPfORsNgMyk/8EtiXxABGxWq1uvfXWxz/+8c94xjP+9m//9ujoaG9vb7lcrlYrwLbt1ppt25mZmbXWvu9rrev1ejabbW5uzufz2Wx27bXXPvShD73++usf/ehHX3fddddee62kiOD/k8xcLper1aq1xv8+VP4PycxSCvAP//APv/3bv/2bv/mbt91228HBAdBa4zLbgG1AEveTxPPTWiulTNP0V3/1V7/xG78xn8+vv/76YRhKKZlpm/9kmdlae6mXeqmjo6NnPOMZwzAcHBy01gBJ/EcYhuGlX/qlH/GIRywWC0mlFP7T7O/vnzlzBjh37twTn/jEpzzlKU9/+tOf9rSnPfWpT33qU5969uxZ/jUkSZIUEREBPPKRj/zTP/3Ta6+99vjx4zfffPNNN9108uTJRzziERFx/fXXHx4ebm9vHx0d8Z+s67phGPb39x/3uMdJysxSCv85JNm2feLEicVi8cZv/Mbnzp3b3d2VVGsdx5EHsM1/lVrrOI7z+VzSS73US73qq75q3/fXXHPNarWyLYn/WtM0nTt37mEPe9g0TV3XcT/b/LtJkpSZtrlfRHCZbf7vkgRk5jAM4zgeHh621iTZ5qrLjo6Ozp8//3d/93ettdlsxn+ErnYv+3Iv23VdrbXrOkn857BdSlmv1+v1+uabb36N13iNJzzhCefPn5+maRxH/qNN0wS8zMu8zEMe8pDFYrFer/u+5z+HpMPDw+PHj2fmhQsX7r777nvuuefJT37yk5/85LvvvvspT3nKhQsXdnd3+be67rrrnva0pz35yU8+fvz49ddff+zYsYc85CHXXXfd6dOnH/7wh2dma00SEBGAbUAS/zlWq9U999wzTZPtzOR+EcH9JPHvYBuQ9NjHPvYpT3nKn//5n/OcJHE/2/wPcObMmUc/+tEnTpywLYn/EpIA4E3f9E2vueaara2tWus4jjyAJP4j2LZtu5TS9/3e3t5tt932D//wD7feeutTn/rUpz71qRcuXLj33ntXq1Vm8q/X9/3Ozs4TnvCEnZ2d66677vTp0zfddNPp06dvvPHG66+//sYbb6y11lozc71eT9O0tbXF/STxf4Xtzc3NjY0N2/zvQ+X/kL7vgVtvvfVJT3rSr/3arz3+8Y+/dOkS/z7TNAGZGRG///u/f+rUqYc//OEPfehDbUdEZtrmP1mt9dprr33N13zNu+6664d+6IcuXboEdF03TRP/ETLzlltueehDH9p1XWbyn2l7e/vg4ODee+99xjOe8ad/+qd/+Zd/+Sd/8ie7u7v8m9i2DbTWgIh40pOeJGkcx9ba6dOnX/zFX/yhD33owx/+8Jd/+ZdfrVZbW1sRwQNI4j+apIjgsvV6ffvtt584ceLEiRO2+c/U9/1sNnvN13zN1to3f/M3nzt3Dui6bpom/juM4whsbm4eO3bszd7szV7mZV5mNpsNw8B/k2madnd3W2u2bXM/Sfy72Y4ISYeHh/v7+5ubm7anabItif8rJPE8IgJorQ3DME3T7u5ua63v+/V6zVWXPelJT/q7v/u7X/3VX93b2yul8B/h5ptvPloevdIrvdKDHvSgw8ND25L4zxERmcllZ86cee3Xfu2LFy/+2q/9Gv8JMvP48eMPe9jDTpw4AQC2M5P/BK012+v1end39xnPeMaf/umf/v7v//5TnvKUZzzjGa21ruu6ruPfStK99957zz33PP7xjwci4sSJEw9+8IMf+9jH3nLLLa/92q993XXXbW9v11qBzAQigv9My+Xy8PBQUmbyn+z6668/ceKEJEm2+Z+q7/vrrrvuwQ9+cGaWUvgvFBHb29sPechDrr322lprZtrmP0FrDViv10dHR5Luu+++P/mTP/md3/mdf/iHf7hw4cLBwQH/PsMwnDt37uLFi6WUYRgWi8WpU6e2t7df/uVf/iVf8iVf4iVe4syZMxsbG5ubmxsbG7XWYRj4vygzj46Olsulbf73ofJ/yDRNR0dHv/7rv/5Hf/RHj3/84y9dusR/nMy88847//zP//zkyZPv+I7vePz48dlsFhGZaZv/TF3X2b7xxhtf53Ve52lPe9re3t7Fixf5j/PQhz70kY985LXXXhsRmcl/psPDw/Pnz//SL/3ST/3UTz3taU9bLpfDMPAfJDPX6zUQEV3XnT9//g/+4A/++I//+OTJk5ubmy/x4i/xdm//dq/yKq+ysbHBfyZJtiUBh4eHj3/842+66abjx4/zn0YSEBG2H/awhw3D8IxnPOO3f/u3b7/9dv77zGaz9Xq9s7Pzvu/7vq/4iq/40Ic+9ODgYBzHUook/su11u655x7bXdfxnyAzgf39/ac//ekXLlwYhmG5XK7X6/l8zv8VkngeEQG01oZhmKbpCU94Qq11miauul9E3HPPPf/wD/+wu7ubmfxHePKTn3x4eNh13ZkzZ2qt0zTZlsR/smuuueblX/7l77zzzqc97WlPfOITM5P/aNdee+3Lv/zLX3/99YBt2/znGMfx5MmTFy9e/I3f+I2f+7mfu+uuu+644471et1aA6ZpmqZJkm3+9WwDgKRa6ziO6/X6b//2bx/3uMcdO3bsZ3/2Zx/x8Ee867u968u//Mt3XRcRmcl/suVyeeHChb7vbUviP9NDH/rQ66+/fmtra7Vatda4n23+J2mtnTlz5mEPe1it1Tb/VSSVUs6cOfPSL/3S11xzTSnFNv85xnHc2toqpRwdHf3sz/7s7/zO7/zJn/zJNE3DMIzjyH+Q1lprDVgul3fffffZs2fvuuuuP/iDP9jc3HzQgx70ju/4ji/zMi+TmbPZLCL4P+rw8PDg4MA2//tQ+T8kIsZxfNrTnvbUpz710qVL/Eez/ZSnPMX2wx/+8Bd7sRe79tprZ7NZRLTW+M8kKSJKKddff/0bvMEbXLp06fd+7/eWyyWXSbLNv5JtQBLwsi/7smfOnLGdmfwnyMyI4LInPelJv/zLv/wrv/Irz3jGM5bLZUT0fQ9M05SZ/AfJzMwspYzjCNx1112llPV6/ZIv9ZKv8AqvwH8+25Jsr9fr22+/fX9/PzMjgv9k0zSdOHHihhtueMu3fEvbv/Irv3LvvfdK4r/Der1+8Rd/8Vd/9Vd/0zd90/l8fnh4mJmS+G8yTdPu7i5QSmmt8R9tmqa+71er1d133/2rv/qrR0dH+/v7R0dHm5ub/F8hiecREUBrbRiGaZr29vbW6zWwsbFxdHTEVZcdHR0dHBxM0zQMA/8RVqvVn/7pnz7kIQ+5/vrrH/nIR25ubk7TxH++1tqJEyde7uVe7uLFi3feeefe3h7/0Y4dO/bQhz70+PHjtm3zHy0iMpPL/viP//hv/uZvfu/3fu9P/uRP1uv1arWyDQC2+beSxP0iYpom4ODgAJimablcXrx4cXd398Vf4sUf9rCHnTlzBmitlVL4z7RarQ4PD0sptiXxn+naa689ceLEfD4fhqG1ZpvLbAOS+G9iG5DEZadOndrc3FwsFpnJA0jiP5mkEydOPOQhD6m1Zib/aWqtq9XqyU9+8l/8xV/89E//9F133XV4eDgMA/9xJNVaSymSMnOapvV6vV6vV6tV3/eZ+cQnPvHhD3/49ddfX2tdr9f8H7VarVarlW3+96Hyf86dd9559913RwSXZSb/cc6fPy/ph37oh971Xd/1mmuuOTg4WCwWEWGb/zTTNGXmMAzXXHPNS77kSw7DcO+99/7t3/5trdV2a00S/0q2AdsPf/jDX/VVX3VjY0NSZkriP1pmllLOnz//93//93/8x3/8y7/8y094whMASZmZmVwmiedhm3+r1howjiPQWrv33ntbaxHBfzJJrbVSyjRNm5ubf/3Xf/2qr/qqj33sYyOC/0y2SykHBwenT5/u+/6+++67ePHiX/zFX9x1111AKSUiWmuZyX8a21y2WCy2t7df+ZVf+a3e6q1OnTrV9z2XSeK/yaVLl+64447VajUMQymF/2ittVrr5ubmpUuXbr/99r/4i7/o+77v+2EYWmu2M5P/5STxAtjmOR0dHXHVZev1OiIODg5KKfwHkXT27Nlf//VfP378+EMf+tDMPHny5O7urm3uZ5t/N0m2I4LLMrPv+4c97GHjOP7pn/7pX/3VX63X68zkP8g111zziEc84syZM13X2eY/lG1JgG3bT3va037/93//V37lV/7u7/5uGAYAkGSbfx/bgCQgM21zP9vAer2+8847j46Ozp49e80110iyzX+ycRzvvvvu8+fPnzx5kv9ky+XymmuueamXeqnf+73fy0yek23+W9nuuq6U8pIv+ZIPfvCDF4vFcrmstXI/29xPEv/Ruq47duzYi73Yiz3oQQ/a2trKTNuAJP5D2Z7NZrfddtvv/u7v/sAP/MDZs2eXy+UwDPxHm6ZpHEceQNIwDOM4Pv7xj3+TN3mTaZoyc7VaSeL/oogYx/Gee+5prfG/D8H/IZnJ85Akif8IkoBz5879+Z//+T/8wz/cdddds9ms1sp/stYa97vhhhte+qVf+rVe67XOnDkzTdM4jrb5t+r7/tprr73uuuvm87ltSfwnKKWs1+v1ev23f/u3P/qjP/qMZzyj6zr+m0jiP59tSbYvXLhw++2333rrravViv9ktrlfa+31Xu/13vM93/PlXu7ldnZ2AKCUIon/TKUULjtz5sxbvuVbvtmbvdlDH/rQ2WwGAKWUiOC/yb333nvvvfceHh72fc9/Akm2NzY2HvrQh546daqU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fD7/lV/5lZ/7uZ972tOednBwIGmaJi6TxHOyDUgCbHPVVVddddVVV1111fNB5aqrrvovMZvN5vP5gx/84Ec96lGz2UwSYJurXqhxHIdhyMwf/MEf/Lmf+7m//uu/3t/fty2Jq6666qqrrrrqqqv+XahcddVV/yWmaTpz5sxjHvOYBz3oQev1OiIk2eaqFyoz77rrrr/927/9vu/7vqc+9an7+/u2JXHVVVddddVVV1111b8Xlauuuuq/yiu+4iu+5Eu+5NHRUa0VsM1zss39JPH/SWZGBM/j4sWLf/RHf/St3/qtd95558HBgW1JtnkASVx11VVXXXXVVVdd9a9G4aqrrvovERGLxWJzc7Pv++3tbUld13FZay0zM9N2RPA8JPHfQRL/VVprmTmbzba3tw8ODjJzd3f37//+77/v+77vt3/7t5/+9Kfv7e3xPCTxnCRx1VVXXXXVVVddddWLhMJVV131X8I2sLu721o7PDxcLpeZOU3T5uampNbaOI4RIcm2bUncTxL/HSTxXyIzM7OUMo7j7u5ua+2+++77oz/6o5/5mZ/54z/+46c//el7e3u8YJK4nySuuuqqq6666qqrrnqRIK666qr/ErPZbJqm1lrXdWfOnHnt137tN37jN36Jl3iJ06dP11prrbYzs7XGZRHB/STx30ES/1X29vZOnz4dEefPn79w4cIP/uAP/viP//h9993XWpumyTYvmCTuJwmwzf1sc9VVV1111VVXXXXV84G46qqr/vNJkpSZXHbs2LGTJ09ubW09+MEPfsxjHvPiL/7iL/3SL33s2LFaK/eLCO4nif8OkvgPZdt2RPA8VqtVKeWpT33qn/3Zn/3e7/3eU5/61Kc97WlHR0e8CCRxP0mAbe5nm6uuuuqqq6666qqrng8KV1111X8+Sba533q93t3dve+++570pCedP3/+woULFy5cuPvuu6dp2t7eBnZ2dmwDrTWglFJKiQhJtgHbgCT+M0niP1pmZmbXdbPZ7OLFi9M0ZWZm3nvvvX/+53/+J3/yJ3/6p3/68z//82fPnp2miReNJO4niauuuuqqq6666qqrXiQUrrrqqv9W58+ff9zjHvcHf/AH9913H9CmVmstpfR9b9v2NE2tNdu2AdvcTxL/mSTxH0pSKSUiMnMcx9lsNo7jpUuXzp8//3M/93O/+Zu/+au/+qtPfvKT1+s1/xqSuJ8krrrqqquuuuqqq656kSCuuuqq/1aSANt93+/s7Fx77bUPe9jDbrnllgc96EEPf/jDH/nIR9Zat7a2aq0RAWRmZnKZJP4zSeI/lO1pmgBJEfGMZzzjSU960p/+6Z8+6UlPesITnrC3t3fp0iVAEpfZts2/RBL3kwTY5n62ueqqq6666qqrrrrq+UBcddVV/60kScpMoOu6cRzPnDmzvb19+vTpBz3oQddee+2JEyce9KAHXXfddddff30p5dprr+V+kvj3sQ1I4l8iif8IBwcH991332233Xbffffdeuutt9122z/8wz/cdttth4eH3E8Sl9m2zb9EEveTBNjmfra56qqrrrrqqquuuur5QFx11VX/I81mM+73mq/5mtdff/0jH/nIG2644cEPfvB8Pt/Y2JjNZrPZrNY6m80iorU2TVNrDYgISbYllVIiQhL3k5SZtm1zmST+JZIkSbIN2AYyMzOBiAAyEyilRARgOzMz8+jo6ODgwPZtt912cHDwpCc96c/+7M+e9KQnnT9/fr1er1YrwDb3k8T9bPMvkcT9JAG2uZ9trrrqqquuuuqqq656PhBXXXXV/3iLxaLWWmuttT7iEY+4+eabH/OYx9x8883XXnvt9vb2yZMnt7e3W2td13VdJ6m1ZruUEhFcZhuwzf0kAZIA2zyAJEASIMk2YNs2l0kCJNm23VrLTEld1wGZmZld161Wq8PDw9Vq9bjHPe7ee+99/OMf/6QnPempT33q4eHh3t5ea00Sl9nmASRxP9v8SyRxP0mAbe5nm6uuuuqqq6666qqrng/EVVdd9b+EpK7r+r7f2dk5efLkzs7O5ubm9tb2yVMnt7a2brzxxp2dnZMnT25vb586dWo2my0Wi77vZ7MZ95PEZbZtZ2ZEcD9JvGhsc1kpJSIycxiGYRjOnj07juPR0dF6vb799tsvXrx49913X7x48fbbb5+m6c4777zvvvuGYWitAV3XTdNkm+chifvZ5l8iiRfMNlddddVVV1111VVXPR+Iq6666n+5iOi67kEPetDp06dvvPHG06dP33TTTYvFYmdnZ7FYXHPNNaUUSREhqZQiqe/7xWLRdR0gqZTSdV3XdVxmu7VmOzNtT9PUWpumKTOnacrMaZoyMzNtj+O4Xq8PDw+H9XDnXXceHh7u7e0tl8unPvWp99xzz9Oe9rT9/X0AiAhJfd8vl0teKEnczzb/Ekm8YLa56qqrrrrqqquuuur5QFx11VX/h0gCIqLruvl83nXdy77sy25ubG7vbG9sbCwWi83NzZ2dncVisbW1tVgsdnZ2NjY2uq5bLBbb29td143jyP3uu+8+7re3t7dcLvf29o6Ojm6//fblcrm3t7dcLu+777577rnnvvvuG4ahtTZNU2uttWbbNmBbEs+Pbf6jSQJsc9VVV1111VVXXXXVvwBx1VVX/Z8TEbXWUkopRdJsNlssFrPZbBiG2Wy2sbExm81aa7PZbGNjo+u6cRy7rlvMFwq11mxz2f7+PpdFRGttGIbVarVer4FhGJbL5Xq9HsdxHMdxHCVlZmvNtm3ANpdJ4vmxzX80SYBtrrrqqquuuuqqq676FyCuuuqq/1skRQTQWuN+EQFkJiAJsA1EBGAbiIjWGi+Crutaa5nJZREhCbBt2zbPSRLPj22uuuqqq6666qqrrvpvQ+Wqq676vygzeYDMBGazmW3bmQnYti2p73tgmib+JZKAcRwBSVyWmVwmyTZXXXXVVVddddVVV/3vgLjqqqv+b5EE2OY/jSSeH9uSeJHZ5qqrrrrqqquuuuqq/zYUrrrqqquuuuqqq6666qqrrvr/iMpVV1111VVXXXXVVVddddVV/x9Rueqqq6666qqrrrrqqquuuur/IypXXXXVVVddddVVV1111VVX/X9E5aqrrrrqqquuuuqqq6666qr/j6hcddVVV1111VVXXXXVVVdd9f8Rlauuuuqqq6666qqrrrrqqqv+P6Jy1VVXXXXVVVddddVVV1111f9HVK666qqrrrrqqquuuuqqq676/4jKVVddddVVV1111VVXXXXVVf8fUbnqqquuuuqqq6666qqrrrrq/yMqV1111VVXXXXVVVddddVVV/1/ROWqq6666qqrrrrqqquuuuqq/4+oXHXVVVddddVVV1111VVXXfX/EZWrrrrqqquuuuqqq6666qqr/j+ictVVV1111VVXXXXVVVddddX/R1Suuuqqq6666qqrrrrqqquu+v+IylVXXXXVVVddddVVV1111VX/H1G56qqrrrrqqquuuuqqq6666v8jKlddddVVV1111VVXXXXVVVf9f0Tlqquuuuqqq6666qqrrrrqqv+PqFz1IpPE/Wzz30GSbUm2+W8lyTb/JpJsc9X/UZIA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4fz583/+538eEaWUiJimqZQyDMO1117LA0zT9NSnPvVv//Zv7777bh5A0v7+Pv9pbHO/iJAkKSL4fyYzd3Z2XuIlXuLkyZOllPV6ffbs2VufceulS5duuummra2t2Wy2vb19yy23HD9+/O677+Y/XymFy17t1V7t7/7u757xjGcMw7Ber/nfr9baWpumCai19n1fSnmJF3+JJz7xiU960pOWyyX/GpIA24AkwDb/eqdOnbr55ptPnz5tW9LR0dETn/jE/f39m2666fjx45l5zTXXPOpRjzpz5szu7i4gyTb/bjfeeONNN93UWuu6zvbh4eEf/dEf/eVf/uXjH//4/f19YHt7u+u6jY2N3/md39nc3NzY2HjSk560Xq8l8T/STTfd9Iqv+IoPechD+r6PiK7rDg8P/+Zv/uY3fuM3/vRP/3R3d3e1Wq1WK2A+n//FX/zF7/7u7z72sY99m7d5m1tuucX2OI6z2eyRj3zky77sy/7d3/3dn//5n/Mfbb1e8wAPfehDX+3VXu2OO+74y7/8S/47lFIe+9jHPvaxj53NZuM4TtN09913/8Vf/MVsNrvllluAUsoNN9zwCq/wCufPn3/a057GVf9TSYoIntMwDNyv1nrm9Jk3eZM3+fM///Pbbrvtzjvv5AEkRQT/QWyXUi5duvSbv/mbW1tb3O/g4OD06dOv+7qve/z48Yc97GFARADnzp37gz/4g9/4jd/IzIjgfoeHh5cuXWqt8R9HUkS01iTZ5r/bcrkEgOPHj7/My7zMh33Yhx07dqzvey570pOe9Gu/9ms/+7M/e/78+Wma+B+Byv8wkk6dOnXTTTdFRGbWWltru7u7T3rSkx7zmMe01gCnT506derUqYhorfGfKSK4zDb/k0jiAWzzALPZ7FGPetRrv/Zrnzx5suu6aZpaa7fddtutt976hCc84cKFC7b5t4qI1hogiQfIzPV6vbe3d/Hixf39fV6wiIgI27b5d7N96dKl++67bzabrdfrYRjOnj177733zudz4MEPfnDXdbY3NzdPnjx5+vTps2fP8h9he3v72muvPX36dGZ2XWd7uVzededdB4cHr/u6rzufz5fLZWbedNNND3nIQ26//fZhGPh3W61W6/U6MzPTNgBkZtd1PMAwDBcuXLjrrrvOnj3Lc4oIrvqPJkmSbdvA9ddff+ONN15zzTWZ2XXdOI6XLl267777nvrUp776q796RGSm7Qc96EGPfOQj77nnHtv8RyulTNMkicsys5QCHD9+/OVf/uXPnj37x3/8x4Ak21xm23Zm2radmbb5n62UImm9Xg/D0Pf9bDbruu7o6Oj6G65/qZd6qb/5m795+tOf3lrjMkmSJEmSJElSRERERACllNYa/xEe8pCHnDlzBmitdV03TdPTnva03d3d7e1twPaxY8d2dnYe8fBH3HXXXV3XHRwc8B/h1KlTm5ub6/V6sVhM07Rerx//+Mf/zd/8zaVLl5bLJXDp0qXMBGazWd/3x44dOzg4KKVM08T/PKWURz7ykS//8i/f931ESIqI1Wr1V3/1V3/0R39011133XfffYCkiIiI++6776677hrHcWdn5/Ve7/VuueUW29M07ezs3HLLLY985COf+tSnXrx4kf9QFy5c4H6nT5/e2dl5mZd5mac85SlPetKTDg4OuEyS7YiQFBGSJEmSJEkS/24RkZlA13U333zzzTffXEoZhmEYhnPnzv3t3/7t6dOnX/IlX3JjY2OapmPHjj384Q/f3t62LYmr/qeSxHO6ePEi9ztz5sw4jQ960INe67Ve60lPetK5c+fW6zUPIIn/OKWUaZruu+++3d1d7jcMw97e3qMf9ehLly7ZBiTZXq/Xd9555zOe8YyNjY2joyPuJ8k2/6dJAoCXfdmXfbu3e7uHPexh8/l8vV7XUi9cvPAHf/AHP//zP/+MZzwjImqtwzDw34/gf5jNzc3rr79+Z2dnNpt1XZeZz3jGM578pCffeuutly5dOjg4AKY2bW1tPehBDzpz5owk7idJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRFhKSIkCQpIiRFhG3b/I+XmbaBG2+88cVf/MVf4sVf4sSJEzs7O5ubm8Cdd975h3/4h7feeuulS5f4T5CZi8VisViM48gDSJIkSRIA2LbNfxzbwzAcHByM4yhpGIa777774sWLx48fn81mtdb5fL63t1drPXbsGP9Brr322htuuOGGG244duxY13UHBwePf/zjn37r0/f29p7xjGesVqvjx4/XWh/60IfubO/Y5t9BkiRJ4ziO49hasw1kpu3ZbLZcLiMiIiIiImxLkiRJkiTul5n8nzZNU0REhCRJkiRJsm07MyOC/2iSSikRwWXXXHPNIx7xiM3NTWB/f7/ruic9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4H+DUsrNN998+vTpvu8jgvv96Z/+6X333ccLdccddzz+8Y/f29uLiGma+r4/derUjTfeeOzYsY2NjYjgP87e3t5Tn/rU3//937/rrrtsT9O0ubn54Ac/+I3e6I0e8YhHzGYz27aBzLSdmbZt27Zt2zb/bq21iDh9+vSrv/qrHz9+vJSysbFh+7bbbvvzP//zo6Ojpz/96U95ylMkHTt2DNjY2HixF3uxm266iav+V5nNZnfcccfv/M7v/PVf//Xe3h4QEYvF4sVe7MXe/M3f/MSJE6UUSUBERARg23ZE8J/MNhAR/P/2kIc85A3f8A3f6q3e6tprr93e3h7HcRiGpz3tab/8y7/827/92xcvXlytVvzPQuV/gIjITEm2T548efz48cVisVwuu64bx/HSpUv33XefpPPnz587d47LMrOUcubMmYc85CHnzp0bhiEiWmv8fxURtiNiZ2fnNV/zNa+99trMHIYBuO+++/7mb/7mz/7sz/b29mzzn6a1NpvNrr/++oc97GGtNe4XEdzvCU94giTANv/Jtre3t7a2tre3I4L/IJJsc9lDH/rQa6+91valS5dKKYeHh3fcccf+/v40TXfcccfh4eEwDECtdXNz84YbbuCq/0y2I0LSi73Yi/V9bzszeYBSyrFjx4ZheMhDHsJ/mlJK13UnT57s+972PffcU0q59957L126BOzt7Z07d+7SpUu2p2kqpRw7duwhD3nI0572tLNnz0qKiNYa/xEkAZl5eHh44cKFv/7rv97a2nrDN3zD1Wq1WCxuuummzc3Nv/zLvzx79qwk29zPtu3MtG2b/yUWi8WTnvSkG2+88VGPelTXdZubm5Jms9lLvdRL3XXXXU95ylNs2wZsS5IkSZIkSZIASfw72AYWi8UNN9xwzbXX7OzsRERm3nbbbc94xjNaa6WUo6Ojv/mbv3mZl3mZG264wfbW1taZM2ce8pCHPOlJTwIk2ebf4bZn3Hb33Xdvb28DOzs758+fv+mmm1791V/91KlTv/u7v/uEJzxhd3f30qVLPCfb/M9z8803nzp1KiJsA5mZmcCTnvSkw8NDXqhpmp785CffddddN91003w+r7VK6vt+a2trNptJ4j+O7dbab/3Wbz3ykY+86aabFovFOI4bGxsPfehDX+EVXuG+++7767/+a0m2I0JSREiSJEmSJEn8+0REZnZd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uSwieB62Adv8j9F13eHh4Ww229zctN1aO3369Iu92Ittb29funSptcb9bLfWbrjhhkc96lG11o2NjdlsJqm1NgzDPffc01oDJNnmP9OTn/zkn/iJn/iQD/mQnZ0dSX3fX3/99S//8i9/7ty5zc1NwDb/y/V9X2u9ePHier3e2toqUYZhuPnmm1/v9V7vj/7ojw4PD8dx5AFqrQ972MNe8zVfc2tra2pTLbVlO9w7PDo6uu+++3Z3d/mPIykUXDZNE5CZFy9e/Iu/+Itf+IVfeK3Xeq0zZ84AtdQHPehBr/iKr/gXf/EXt95663q9zkz++1H5H+CGG2549KMf3XWdJCAz77vvvsc//vG33nprRGTmNE2lFEmZmZld1z3mMY956Zd+6VOnTgGllGPHjt1www0333zz3/zN3wC2JfH/VWZKmqbpqU996t/8zd8cP378pptusl1K2djYeLEXe7Hbbrvtzjvv3Nvbk2Sb/yCXLl06ODiYpsl2RHCZbduAJC6zDUiyDUjif7xSSmZub28/+tGPvu6667qusy3pwoUL//AP//D4xz/+rrvu4rLMBEoppZTW2s033/zKr/zKs9lsNptFxHw+v+GGGx7+8IefP39+GAb+TWzznGzbts39nM5M2/zHsT0Mw+7u7r333nv8+PFrrrlmPp8fHR0dP378lV/5lZ/ylKeM43jp0iXu1/f9yZMnX+zFXuwVX/EVT506VUoZhqHWenBw8PSnP329XvN/Qillc3NzNps95jGPOXPmDCApIs6fP/8P//APt91226233goAmdlaK6VEhO2tra3Xfd3XfcVXfMVSSt/3Ozs7D3nIQ2644YZ77rlnmqZhGPjXk2Q7InhOknhOd9xxx5/92Z+9zMu8zLFjx06cOBEROzs78/kc6Pue/yVsR0RrTZKkiJBkOyKAzLx06dLv/M7vnD59+uEPf3hmRsTOzs5LvuRLXrhwISIAQJIkSZIk8a/X9/3JkydvuummWx50y8bGhiQgM//qr/7qN379N/YP9ltrpRTbwzBExDiOfd9vbGy85mu+5uu+7uvOZrOjo6OdnZ1HPvKRT3rSk7quG4aBf42u64ZhqLWePn36pV7qpaZpuv3225/85CeP45iZXHZwcABI6rruxIkTGxsbtVbbkvb29vb29vgfab1e/83f/M111133Oq/zOn3fZ2bXdQ95yENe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/v5qtZLEfycq/63m8/m111576tSpruskAeM4Xrhw4Z577lkul7xgR0dHe/t7R0dH29vb2bK1trW1derUqYc+9KFPetKTlssl/79J4rLDw8N77rnn7//+77e2tq699tq+74dh2NnZuemmmx760Ic+8YlPHMdxHEf+I2xsbGTmYrG44YYbSikRwWWttczc2Ni45557/uAP/mBra2u9XvO/iu3rrrvuxhtvBABJwMWLF++8886LFy+uVitegHEc9/b29vb2xnHsum4cx4g4derUDTfc8PSnP/3SpUv8LxEREQEMw/C0pz3t7//+76+//vpHPOIR29vbtdZSStd18/n8xhtvLKVwv4jo+z4iMrPrurvuuuvP/uzP/uRP/uSee+4BSimtNf73O3Xq1KMe/ajZbBYRmTlN06VLl+68885xHAHbgG3u11oDSin33HPP0299+sMf8fDMrLXOZrPrr7/+1KlTx48f393d5T/fU5/61L/927997GMf+1Iv9VIRIck2kJm2bdvmfyHb3G9jY+Pv//7vu657xVd8xeuvv77WarvrOkmSJNm2bRuwzb9eKeXkyZMv9mIvBgCtNeAJT3jCnXfeCbTWbGcml9nmfvv7+0996lOvu+66Uopt29dcc82jH/3oP/qjP7p48WJrjRdNZkrisnPnzt1www3b29vHjx+/5ZZbMnOaJkDSMAy2u65bLpe1Vkm2z50791u/9Vt//dd/Lck2/5Nk5jRNq9Xqtttu++mf/unt7e3rr79+tVotFovZbLZYLGaz2WMf+9jWWmuttWbbdtd1tdbZbFZrrbXec889ly5d+pmf+Zk/+IM/4L9WZh4eHj7+8Y//kz/5kzd/8zfv+962bUm2ucy27cy0zb9e13WPecxjHvSgB3FZZkqKiLvuuuuOO+7IzFIKz8+lS5ee8IQn3HvvvTfddNNsNgO2trZuuOGGxWJx6tSpo6Oj9XqdmfxbtdYkRcTOzs5rvuZrXrp0aTabbW1trVYr7jcMQ2ttHMfrr7/+x3/8x/mfpO/722677Q/+4A8e+tCHvtiLvdhytTw6OrJ97NixEydOvNiLvZjt1loppe97YBzH1WqVmcClS5duu+22n/3Zn/2Hf/iHcRwlAbZt859smqY777zzb//2b//hH/7hYQ972ObmZkTwf8s0TU984hN/7ud+7tSpU8ePH7/uuuv29vZqrV3XPexhD7vlllsyU1LXdZIyExinMSL6rp/a9Md//Me//Mu/fOuttw7DwH8aSdwvIs6ePftXf/VXj33sY8+eO3v8+PGIyMxrr732NV/zNR/3uMf97d/+rSTbkvhvQ+W/1fb29kMf+tDTp0/XWiUBEXHx4sXz588fHh7yAkja29u799579/b25vO5pGixtbV18803P/zhD3/yk5/MVfdbrVb33XffX/3VX91000193584caLv+2EYtre3X//1X7/W+id/8icRwb+eJJ5TZkbExsaGJNu2uSwzJUmSZBvITP73sC3pEY94xCMe8QgeYHd39+677z5//nxm8gKs1+uzZ8+ePXt2GIa+77uuG8cxIh796Ec/9alPvXjxYtd10zTxP5skLiulAMMwPPGJTyylANM07ezsdF03n8+naZIUEYCkiMjMYRgys7V2dHT0F3/xF3/6p39677332gYyU5Jt/teKCGBra+vlXu7lFotFrXWapuVyee+99z7hCU9Yr9e8YBFx/vz522+/vdZ6eHg4n89rrddff/3DHvawJz/5ybu7u/zni4jbbrvt937v9xbzxaMe/ahSyjRNkiJCkiRJ/C93dHQUEU972tN+7/d+7/Vf//VPnz7d9/00TRHBf4TFYnHdddc95CEPufHGG1tr3O8JT3jC7bffLqm1xgtwcHDwuMc97lGPetTp06cjwvaZM2ce+9jHPuhBD7rtttv4N+m6rpQiKTOBiNjc3IyIS5cubW5uRsQwDLPZrLW2t7d37733fsd3fMff//3fRwRgm/9hMnOaptVq9YxnPOOnf/qnd3d3X/u1X3u5XG5sbPR9X2uVNJvNaq1Aa832er0+ODgopfR9v7e39/u///s//uM//rSnPe3EiRNHR0fr9Zr/KraHYXjc4x53+vTpl37pl37oQx/aWpMkif8IpZTW2qMe9aiXeImX4H62n/zkJ99xxx37+/u8YBcuXHjCE56wu7u7Xq9PnTo1juNisbjmmmte+ZVf+cKFC+fPn48I/n1sZ2YppbU2m80i4vDwsJQSEVy2sbGxXq/X6/UwDPwP01obhuGv/uqvrr/++qOjo1d/9Ve/5pprhmHY2Niwbdu27WEY1ut1a+306dOZmZn33HPP7/3e7/3VX/3V3/3d361WK0mAbf7zSbJ9xx13/OVf/uUv/dIvvfM7v/POzo5tnock/tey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tL+/f9999+3v7/d9f3h4CGSmJO5nm3+TzJT09Kc//elPf/pP/uRPvu3bvu0NN9zwqEc96sYbb1yv15JKKRGRmefOnbtw4cKlS5d+53d+5wlPeMITn/jE5XIJZGZmcpkkLrPNv15rbXd39+zZs7fffvvp06fPnz9/8eLFY8eOjeNYSmmt8ZwknT179qd+6qdms9lrvMZr7O7unjhxgvvdd999ly5dyszM5F/p7NmzN9988+bmZmvtjjvu4H6Pe9zjgNVqBWSmJEmAbUASYHsYhj/7sz87derUzs5OrbW1dnh4eM0112xtbfFv0lo7PDw8Ojq67bbbZrMZANgGDg8Pa63DMLTWuN/GxsZqtbp06dLZs2eHYeB/mNVqBezu7v7cz/3cn/zJn7zqq77qq73aq73ES7zE9vb2iRMntra2Dg8PuWwcx7/6q7+66667/uxP/+xv/+5vn/KUp3DZ0dER/z62W2v33Xffvffeu1gsJEXEMAx33nnnbDZrrY3jCEgCMhOIiIODg6c+9am/+qu/GhE333wzD9BaWy6X/EebzWZHR0eXLl06f/78crmstQ7DcN999126dAmQxH8QSUBE7O/vHx0d3XfffY973OP+6I/+6P3f//03NzePHz++ubl56tQp260127feeus999zz53/+53/5F3/5hCc+4XGPexz/oSJif3//vvvu29jYmKap1nrx4sXDw8O77roLAKZpAiSN43jrrbceP378d3/3d0spW1tbpZSu63Z2dl7+5V/+hhtu2N3dba3ZlsR/A8R/k4jIzNls9ohHPGJvb4/7TdN0eHh4dHQ0jiMPIInLbHPZxsbGzs5OrXVjYyMzJU3TdHR0dOnSpfV6zQsgiecnMyOi1nr8+PGdnR3ut7e3d9999/E/jKT5fH7y5Mn5fD6bzQ4PD2ezWdd1z3jGMzJzuVzyPCIiIh72sIdN0wSM49j3/blz56ZpOjg44EVmG4gI29vb213XnThxorWWmV3XAREREa0124AkSZnZWpum6Z577uGyzLRtmxeZ7YiYz+fHjx8/duwYD/CUpzxlHEf+c0iazWbHjh3r+77ve+537ty51Wq1Xq8l2eb5iYiu67quu+GGG3iAw8PDc+fOrddr/n0iopSSmddee+3m5ib3q7U+5SlP4bJxHPm3ksRltnkekiSVUq6//vr5fB4Rx48f534HBwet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uwDJv0NrrZRy8uRJ7tdasy3J9kMf+tAXe7EXe8YznnHbbbe11sZx5DlFiRMnTvAAEcH9bPP8SOJfMpvNaq2ZuV6vp2mSdNttt91xxx2lFC7LTNuZyWVPfepTh2EAMpMHkMS/ZGtr69KlS13XvcmbvMljH/vY6667rpQSEa21e+655ylPecre3t56vZ7P59vb2/P5vOu6m266ablcPv7xj3/a0542jiP/JpkpqZSytbWVmdyvlBIR/IeS9KAHPehhD3vYfD7f2toCVqvV7u4ucN111w3DEBFbW1uz2UxSa00SV0Hl/x/bpZTt7e2tra3FYlFKiYj5fH7hwoUnPvGJF85fuPOuO7nf8ePHb7rppptuumlra+vpT3/62bNnM5P/OBHRsv3d3/3dvffeO00Tz8/jHve43d1dSbb5TxARrbXFYvESL/ESL/ZiL3bTTTft7OxIWi6Xd91119///d//1V/91b333rter/nXkMRlf/d3fzeO4/7+ftd1wzBsbW0Nw3DNNde81mu91mw2K6VIAi5evPj3f//3t9566zAM3M/22bNnh2HgX0+SbUl937/qq77qYx/72K2tLdvz+by1dvHixTvuuOPJT37ynXfeeddddw3DAGxsbDzkIQ95+MMffsMNN5w8eXI+n5dS5vP5fD5/qZd6qQsXLvziL/7iMAzTNEmKiMzk3y0ihmF4+tOf/vSnP325XC4Wi+3t7fl8/vCHP/z666+fz+d935dSjh079pCHPOSVX/mVz549e88996zXa6C1xv8AknihSikRcezYsdd5ndd51Vd91a2trYjouu78+fNPetKT/v7v//4f/uEfWmu2x3HkX882z8/Zs2f/4R/+4clPevLB4cHGxgb3s12i7B/sX7p0if8EtgHbPA9Jtnl+bPMfZ7VanT59+oYbbrj++uuBzLx06dK5c+euv/76jY2Nvu8l3XLLLY94xCP+6q/+ar1e858jM7uu67ouIsZxXK/Xp06devSjH33PPffcfffdkvjPZDszbXPZzs7O677u6778y7/8yZMnj46O+r6XNAzDuXPn/uEf/uEf/uEfdi/u3nvfvdzvxIkT11133cMe9rAbbrjhb//mb2+//faIyEz+g3RdV2s9derUTTfdVEoppezu7t5+++3Hjh07ffp013WZecMNNzzykY+87rrr7rrrLv4TZGatdTab2W6ttdb6vj927NhDHvKQV3qlV/rN3/zNixcv8gARwf9YAYLkioQWE9FqwhSU7DL7nGY5BST/euJZ6kTnUjIiq+iDCcDgqUx5ZhYveebk3529cNfuan/iCASgwBUMKiFHSSjZIluZpjLxrxEgcJIAJJdpQhNKixaMBYeecN89v/akW6edY2tyNpud2JgdL+URp848aGvzlq2dRZeV4Zri7tROEodw8JRb7z5aARC8yAIECASmwil48Wu3X+K6E6f73GTVq48SR4fjXnfs7+698y9uvfMJ9x5OUftczfPoYdcev+747NHthofOusXOTs2DkkcnunrTTn3xm048+tbdJ1ziACb+I/V933UdME1TZr7sy77sNE1/+Id/ePvttwO2JfGC2eY/mu3ZbPZ3f/d3f/7nf75cLrmstWbbNpc9/elPP3v2rG3+9S5dugScOnXqoQ996I033ri5uRkRtp/0pCf91m/91j/8wz/s7u6ePXt2Z2fn9OnTOzs7p06deo3XeI3d3d0f+7EfO3fuXGby71BK4T9fRNxyyy0PetCDuq6bzWbANE1PfOIT5/P5Nddc0/f9mTNnHvrQhz7sYQ8bhuHOO+/kKgAq/8+UUlprtdZrrrlmY2Oj73ug67r1en3vvff+3d/93dOe9rT9/X3u11o7derUqVOnrr322mc84xnnzp0rpfAfx3aJ8qQnPelxj3vcOI48P0dHR5Js85+m7/sXe7EXe/VXf/VrrrlmPp9HxDAM58+f/7u/+7tf+7Vfu3jx4nq95l9JEpfddtttFy5cGMcxItbrda0VeOQjH/myL/uyi8ViNptJGsfx3LlzT3ziE//u7/7u4OCA+9k+ODjouo5/vYhorWXmTTfd9NIv/dKnT59erVbr9frw8HBra+u+++77pV/6pX/4h384ODjY39/PzO3t7fV6/Rd/8RcnTpx427d925d6qZc6efLkfD4vpfR9f80117z0S7/0n/3Zn919992ZubGxcXR0xH+QzLzvvvv+9m//9ilPeUpE9H1fStnY2Hibt3mbV3j5V7ju+utsl1KOHTv2kIc85Pjx43fffXfXddM08b9ErfXmm29++Zd/+Uc84hE33HDDwcGB7YsXL95xxx2/9mu/9sQnPvHixYsRMY4j/6EuXLjw93//93/4h394cHCwsbEBALZtS5qmaZomSbb5P2djY+PFX/zFb7rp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p07dfPPNXdcNwzCbzV7sxV7s7d/+7R/ykIf8/d///ZOf/OQnP/nJe3t7mQlkJpfZ5n+kiMjMrut2dnYe85jHnDlzptZ67733Hj9+/M4777z33nt3d3eXy+VNN9106dKl2WzWdV1rbXt7+8EPfjAPYFsS/x9R+X9pmqZxHO+6664nPvGJD3/4w4GTJ0+eOHFiGIYHPehBt9xyy/nz55/61Kc+4xnP+L3f+729vb3WGv85bO/v77/BG7zBG7zBG0jifsMw1Fr39vbuu+++e+6552lPexogyTb/ESLC9ku/9Etfd911XdfZ3t7ezsyIuO+++2677bZxHHkASTw/tnl+JPEikMR/KNvcr7U2n883Nze7rgMiIjPPnj17/vz5S5cuDcMA2Ob5ycyu6+6+++71em1bUkRkZmttsVhERGuNF8A295PEi6C1duzYsVOnTi2Xy52dneuuu25nZ+eVXumVHvGIR5w4ccJ2KaW1duHChb/4i7946lOfahvITNv8D/agBz3oQQ960I033rher5fLJTCbzf7u7/7uN3/zN/f392ut4zjynyYzH/GIRzzsYQ9767d+a0mSIkISME1TZv7Mz/zMr/7qr9577738TyWJf6XVaiXpZV7mZV7qpV6q1rq/v79YLFar1VOf+tR77rnn/PnzwNOf/vRz587N53NJkmaz2Yu/+Is/5SlPueeee0optdbWGs/JNv8+EfG4xz3uhhtueIVXeIXZbLa1tdX3/Q033PBar/Vat99++4ULFwDb/CeQFBEPfvCDd3Z2pmmynZmXLl160pOetF6vud/NN998/fXXz+dzSYAkQBIQEa211Wr1D//wD3t7e6UU2zwPSfxLbK9Wq77vH/rQh77yK79yRETE/v5+3/e33377uXPnZrPZwcHBarV6whOe8HIv93K11tVqtV6vH/rQhz7kIQ954hOfKMk2D2Cb+0niX0/SNddcs7e3d+eddwK33HLLYrEopQzD8NCHPvQN3/AN/+Zv/maapt3dXduSJAGZadt2Ztq2zX+bBDCYhADAxrbdbOPEmZm2bZv/OI6WuEadeePk/El3Dr/2N393sj38tR56/VZfy3J5Tccyu9d68A17T3rGravZiKUhpCIrbFtuZJMb/wrJ8yXjGm0r2hQeEBYtGHmWBAU2JIxwfsQxtwIQqXGYpY5HnJzNxSH/WuaKY8dOLPrFejXOEgo5jucvHh4u1xMAo2h2CkwKlJAQqEzi7guX7j17fmP2oE6rjC4bQL/or7/++Nm79jHPJQBI/i22trb+7u/+bpqmv/7rv37Zl33ZWuvGxoakG2644c3e7M2e8pSnPOEJT8hMLrMdERERERFh2zYvlG3uJ4l/iaRa6/u93/udP39+Y2OD+0XEbDYbhuHSpUvv/M7vfO+990pqrfFv0lr7jd/4jRd/8Re/7rrrdnZ2gMPDw8x82Zd92cc+9rF7e3t/+Zd/+XM/93N/8id/cuedd65WK9t939uepon/kTJzPp+fPn36EY94xKMe9ahaq6SdnZ0nPelJT3va086fPw+sVqunPe1pt95660033STJ9mMf+9jbbrvt2LFjmblarYZh4P8vKv9vSOIy21z2Z3/2Z8DOzs5NN910sH8wX8wjYjabdV1XS93e3r7llltuuummJz/5yY9//OPvvPNO2/xHkwREhKRSiqSIACKi1joMw3w+5z/BsWPHbAPHjh3jfhHRdZ1t2/znsy2J/zSZKYl/t4iQJIn7RURrjX8H29xP0smTJ1/5lV/5hhtu6Ps+IrqukzSfz6+99tpa6zAMtg8PD//mb/7md3/3dw8ODgDANv+DjeP46Ec/GhjHkQfY2tq65pprzp8/P44j/5kk9X1vG8jMzGytcVlrrbU2TdM0Tfwfslgspmna2NiYzWaLxWKaplLKcrlcLpd33XXX7u7uYrFYLpcXL158+tOffunSpZMnT47jWEp50IMedObMmb7vW2vTNPGf4OjoKDOf/OQnP/GJT3zUox5VShnHMSJOnz792q/92k972tNWq9VqtQIk2eY/jiTuV2sFMpPn8bCHPexlX/ZlX+mVXkkSIAmQBETEfD7/y7/8y+Vy+cQnPnG9XvPvsLGxAezs7GxsbMxms4iYpqnv+/vuu++ee+7JTODixYvPeMYz7rvvvgc/+MFArfVBD3rQQx7ykNbafD5fr9e2+Y9gW5IkYLVa7e7u3nbbbU95ylOOHTt2/Pjxrusi4vjx4+/yLu/yjd/4jffdd998Pud/OoG5TOY/VRigJF1mF1Mql3CXedzFiw/a2zpxZntR7akdl158c/vWY6cuDcsLOQWgBGRw2sG/hwMlD+Qa2cOEgEyRPFsACGQyiSQhpCioIJqlLEmYwr+JAcJEiTYlCqJM09SECQMCkQKDQDyTEimFhRUlUY0S3WS1TC6TAhr/cbquA57xjGf82q/92i233HLNNdeUUvb29o4fP/6IRzziVV7lVQ4PD++4447WWigASZIkSZIkif9QEQG01o4fP24bsA1IKqWUUkopABARrTX+TY6Ojv7iL/7iZ3/2Z0spL/VSLxURx44dAyIC2NnZAc6cOfOar/mav/Ebv/Hnf/7nt95668bGxuHhoSTb/M9TSrF9zTXXPPzhD+cB7rrrrnvuuUeSbWC9Xt92223nzp275ZZbImJra+u66657mZd5mcc97nF7e3uAJP6fovL/2KVLl5785CcDj3rUox72sIedPHlyPp9HRGutdnW7btdar7/++uuuu+666677h3/4hyc96UkHBwf8h5Jk27btzAQkAeMwttbW6/V6vQYk2ZbEf5DZbHbixAmg6zrbtrls1s8e8pCHPPShD3384x+fmfxb2eb5sc1ltrnMdmZGhG3bmckD2OZfQxLPTymFfytJABARmQlI4t/Htm1AUtd1s9lse3v71KlT0zS11lprrbVSSq0VGMfx4oWLf/4Xf/7Hf/zHt99+O2DbNv+zrdfrM2fOAHt7e13Xcb+HPexhL/uyL3vvvfeeP38+M/lPY3uapsyMiIiotUqKCKC1lpnz+XyxWPAfxzYvlCRAkiQeQJIkSYBt/q3W63VEnDp16hGPeMT29vYwDH3f33fffc94xjPOnj07DMP29vZyubxw4cKtt946DIPtzOy67kEPetAjH/nIP//zP7948WJmRgQvmG3+JbYz07ZtSUApZXd396/+6q9+53d+59SpU6dPn56mqeu6W265pZb6+7//+7feeutqtZLE/WxL4j9Oa62UIikzeR6nT59+7GMf++hHP1oSIAmQBEja2tq67777NjY2NjY21us1/w7L5fIhD3nIIx/5yBMnTmxtbUVEZj796U+/9957j46O+r4fx/HChQvPeMYz9vb2Wmt939daH/rQhz74wQ/e2toax9E2/6EiQtJsNtvb23viE5/4O7/zO2fOnDl+/PhsNmut3XDDDTs7O7/8y7981113rVYr24Ak/qcx9xNYAKAEEIAFYJH8B5AByNxo1uhFc0nWcBH+Yff8gy9svMSxk33T5LYZ9aVO7dx+fv3E83cc5CDzQOm0k38PByT3k5FB3C95HsYAEFCcxS0cGAITTdEUCMy/ggMllyWBg/ulSJECIEAwgXhBZILEiQMHmMtkrghI/gNExGw2O3v27O/93u+9/Mu//HXXXbe9vW17Nps94hGPeK3Xeq2nPvWpd9xxB/9VIiIzh2GwHRGSuCwiWmuttdYa/1a2uWy9Xq/X61//9V8Hzp07d8stt9xyyy3XXXed7WEYbF9zzTXXX3/9gx70oEc96lG//du//du//dv/8A//UGvNTNv8+0jifrZtZ6Zt/h1aa621a6655o3f+I0BSYCkpzzlKU9/+tNns5mkYRgODg7+/u///sVe7MVuueWWUkrXdddcc83rvd7rPf7xjwdKKZnJ/1NU/h+TdPvtt997771Pf/rTX/VVX/XFX/zFT548OZ/PJZUoUaLv+q7vbrnllu3t7Wuvvbbrun/4h384ODjgP5pt4NKlS9xvGIZa697e3oULFwDb/Idar9e1VmAcR0kRwWW1qy/zMi9z8eLFpzzlKev1GpBk2zb3k8R/hMyUxP8GtnkASfz7ZCb36/u+tTZN0ziOQCllsVhk5jiOwzCM47harf70z/70N3/zN5/85CcPwyDJNv/jZebh4SFge5qmWitQa33EIx6xv7//N3/zN7bPnTvHf5qIOHfuHM/PNE2Zec8999x99938x7HNi8w2/9Faa9ddd91DH/rQEydObG1tHR0d1VrX6/XTn/50YHNzc7VaRcR6vT44ODh37tyJEydKKa21Wustt9xy5syZzLx48SL/oSKC+43j+Ku/+quPecxjXvEVX7HrunEca63XXnftG77hG/7ET/zEfffdB0iynZm2gdYa/z62bQOZGRGSMpPLMlMSYHscR9vDMEgCJAGSAEmHh4ettb7vNzY2Ll68yL+D7Vd4hVe47rrrNjc3Z7PZOI6S/vzP//zo6GhnZ8d2ZrbWDg8Pz58/f3h4uLGxERG11tls9mIv9mJPf/rT77vvPv7jREQpBei6DhjH8fd///cf/ehHP/rRjwamaaq19n3/yq/8ytM0/fZv/zYA2JbE/zQmIMA8fyn+PQIEguDZusyW0zwpzhW4cHvjL+66+9XOPPj4xg5azyZfH/1jNo895uTe/tll9tTa9X2lgQSWQhL/EcKEgcDBC1YogRutQvHUO4uTTPoFMZvK1FRTYP51HJAAREQttWc6AgALiwAaFAAM4gVKk8YGaikBYUoJkisCEsy/S5vaYrGIiAsXLvz+7//+Nddcs729ffz48XEct7a2XvmVX/lv/uZvfu/3fo/7lVIiopQSEfwnyMzW2jAM6/V6vV7b5jJJs9lsGIZLly4BQGby7/P0pz/9x3/8x5/61Ke+9mu/9kMf+tBXfdVXve6662qt8/k8M6dpOn78+I033njzzTffcMMN3/AN33DrrbdO09RaAyTxP8xsNnvEIx7xsIc9bL1eA9kSuOuuu+65556u60op0zSt1+tnPOMZ586dy0zA9mKxeNhDH3b69OlLly611jKT/6eo/L9hG5AE2AYkAcMw3HrrrZcuXfqLv/iLl37pl370ox/96Ec/WlJmpnO9Xs/62XXXXnfdtdcdHh6u1+u//uu/7rpuHEf+I0ja2dn5sR/7sSc96UnDMHC/aZoWi8V6vb5w4cLu7q5tIDMl2ebfreu61prt5XJ577333nzzzTs7O0dHR5I2Nzcf+chHPvaxjz137tztt98eEa01HsA2/0scHBzM5/PWGmBb0s7OzmKxaK0BpZTM5PmxnZmr1WoYBkm2AUkRAdjmP87e3h5QSum67ujoaJqmzc3N/f19YD6fnzt37jd/8zd/4Rd+YXd3dxgGwDb/G5RStra2Dg4O7r777pMnT544cUJSKWU2mz3iEY941Vd91d/5nd85d+5cRMzn86OjI/4T3HPPPU9/+tP/+q//er1e8wCSaq333nvv/v6+JO5nm3+lg4ODw8PDiMjMiCil1FojAoiI1hr/SpL4t+q6bj6fv8IrvML1119fay2lnD17lsuuv/76Usr29vZyuWytXX/99ffcc88jHvEIwHbXddddd91jH/PYJzzhCfxHK6VIklRKWa/Xd9xxxx/94R8tFos3f/M3P3fu3DRN11xzzcu93Ms98YlPvO222/b3920Dtm1Lss2/gyRgmqZpmlprEVFKsV1K6fs+IiLCdtd1oRiGYbFYcD/b4zi21iLC9okTJ8ZxXC6X/DuUUra3t+fz+S233BIRy+UyIiKi7/uHPOQh4zhGxOHhoe1HPepRh4eHu7u7tdbTp09vbW096EEPeqmXeqlnPOMZ/McppQARERGZGRGZee7cuT/6oz+6+eabX/M1X/P666+/4447Tp8+/aqv+qr33HPPH/7hH+7t7e3t7WVmKYWrnBFj9dDTqnOCC43dJVpOf3DbXdsP3jpTun4aj3d65Qc96O6O+w7PPv4w7UlyDkMsSkkpJIn/EsZALTXtIdscNorm4Uojk9qVurH2+s5zF5v5N+u6DpjNZoyHSOCWOU1tH4AIsvFMBkAA2DazWa2lAGRmg0rtulJqa02SATAA5t/r2PFjy+XS9jRNf/iHf3j69Ok3eIM3ODw83NjYsL2xsfHyL/fyb/zGb/ybv/mbLdvR0ZGkiJAUEfwnaK3Z/umf/ul/+Id/uHDhAs/PE5/4RMC2JP4dJF28ePH3fu/3nvzkJz/4wQ++7bbb3viN3/iGG26YpklS13VbW1vDMJw4ceJVXuVVjo6OvvZrv3a1WnGZbe4nif9ufd9fd911D3nIQ6ZpOn36tO10Sjo8PLzpppv6vt/e3rYtaTabRURrDciWD3vow46Ojk6ePHnHHXfs7u5K4v8pKv+P2QYk2b548eJqtbrvvvv++q//+pVe6ZVuueWWW265ZT6fh4L7XXvttWfOnOm6ThL/cfb395/xjGf87d/+7Ww2436ttfl8vl6vL1y40Pc9IAmwzX+E1lrf94973OP+7u/+7q677nqjN3qjRz/60X3fD8Mwm80e/OAHv8EbvMFP/MRPlFL436zWenh4uF6veYDTp09vb2/zL4mIU6dObW9vR4RtLjs6OhqGobXGf5xa6/7+/p133nnXXXcdHh7OZrOXf/mXP3HiBJdtbm7eeOON8/k8M23zv8dsNtvb2/u7v/u73//933/pl37phz70oTfeeKPtUspisXjkIx9555133nHHHavVar1e85/j7rvvfupTn/q3f/u3PKf9/f3FYrFarZbLpST+I0REZkbEfD4vpURErRVorfH82OZ+kviPMJvNbrjhhgc/+MGbm5utNaCUMpvNXuqlXuqGG25orR0/fnwYhuVyubOzc/PNN0vKTEnA8ePHH/6Ih19zzTX33Xcf/6EkAZK4363PuPVxj3vcYx/72NlstrGxkZk7OzuPecxjnva0pz3hCU8AZrPZMAy2Jdnm38F2KaW1tre3t7m5WWsFbM/n8+uuve4fyj+UUoZhsP30W5/+R3/0R2fPnuV+r/Var7W5uVlrlZSZrTXbrTX+fbque6mXeqnjx48DQGaWUl7sxV5sZ2fnlV7plRaLhaTlcrmzs3PzzTefOHFisVjYPjo6OnXq1Iu/+Iv/4R/+4YULF4Zh4D+CJECSJNvc77777vvt3/7tF3/xF6+1LhaL1tqJEyce/ehHv8zLvMxf//Vfd12XmaUUrhJWZqTCgGCCCXY7/nL/0o37B6+ws33KwTTuhB+x0b3UNWfO3XEvkJnpFhT+Q6VI8S9qmZKA+bw7fXx7Xi03gOYpYjnm0UDyr6TkMpuDg4NpnCRxWS1lPp9vbW0eZ7ULNi/ExsbGbDYrEWSDYme2PDo6XC6X2UL8Z9nb23vSk570m7/5my/90i89m80iouu6Bz34Qa/2aq/2F3/xF6219Xo9jqOkcRzHceQ/QSllf3//tttu+9u//dtnPOMZXGYbsM1le3t7mcm/myRJ0zTdfvvtly5d2t/ff9zjHvdSL/VSL/dyL/diL/Zi8/kcqLUCN9544+u93uv97M/+7MHBwX333cf/PMePH3+Jl3iJG2+8cXt7GwBsA2/2Zm/2Cq/wCq21EydOjOO4Wq1Onjx5zTXXhCKdXHbjjTc+6lGPuvPOOw8PD6dp4v8pKv/v2eayo6Oj5XK5Wq3uu+++xzzmMS/2Yi/26Ec/+tprruV+D33oQ5/whCfM5/OjoyNJtvl3a62t1+sLFy7s7u6WUgAgMyX1fb9er20vl0tAUmbyH2RYD8vl8k/++E/+9M/+9NKlS9dff/3W1tYtt9wC9H1/7NixRz3qUTfffPOlS5fOnz/P/1q11osXLx4eHkqyLQm46aabTp48WUpprUni+VksFq2166+//uTJk5K4397e3nK5zExAEvezzb9VKWUcx1tvvfWP//iP77vvvtlsFhEv+ZIvef3119ve2dl55CMf+Uqv9Ep/9Ed/dPvtt/O/R0T83d/93c///M//+Z//+fnz5w8ODm655ZZSyjAM8/n8sY997D333HPXXXf9wz/8wzAM/OdorZ09e/auu+7ieezv70sCbEvi3y0iMjMiFotFREiSFBGZyf0kAZIk8QCSJEkCbPNvVUq59tprH/zgB29vbx8dHWVmrXVzc/NRj3rUwx/+8FrrbDazvV6vbddaIyIzuez06dMPf/jDT58+fd999/EfqpQiiQd48pOfvLOz84QnPOExj3nMyZMnj46ONjY2XvzFX3xvb+/uu+8upezu7m5ubgIRwb9brbW1du7cuWuvvRaQZHt7e/shD33I/A/nq9UKGMfxqU996vnz5//2b/+W+z3sYQ978IMfvLm5aTszbdu2zb/D1tbWwx/+8Ic//OHb29vcT9LNN9983XXXAbPZTNI4jkBE2La9Xq+BkydPvsRLvMSxY8f6vh+Ggf9QkniApz/96cMwPPnJTy6lPOhBD1qtVidOnHjsYx/7Rm/0Rvv7+13XZSb/cwU0/msox85jtSUeYL/j986du+HavUec2DlBcVuFp4dubbz8zTc9eX3UBVMba9fRMlPZWmbybxeQAIASgstkXpCVh94lYHMxv+m6M4tOagOL+TiOS6Zl8wom/jUE4oo0Fy/tHx4t2zQRAdS+39nZOHnq1LWn1ruXjtxSBSfP1/HjJzY2N0strDL6WZva0XB48eLuajVNLQDxbAnBf4zVavWUpzzlZ3/2Zx/2sIcdO3Zsc3Oz67pbbrnlNV/zNf/wD/9QEv/5aq3DMJw/f/6OO+649957uV9mAoBt/oPYliRJ0jiOf/3Xf/3EJz7x9ttvf9KTnvRGb/RGL/VSL3XDDTdERK0VuPHGG1/6pV/6vvvuu++++/ifZ71ev8qrvMqLv/iLz/pZyyYJkPTqr/7q0zTVWvuuVygixnEE0hkKLjtz5swrv/IrP/GJT3zqU59aSrFt2zb/vxD8P2M7Ingetm3bPjo6Onfu3N/93d/96Z/+6d/8zd/wALPZ7Lrrrjtz5szGxgb/QaZpsj2bzWazWWZmZmbazszMtM1lkmzzH+doeXTHHXf87d/97fnz56dp+sM//MO/+Iu/ODo6ysxa62KxOHbs2Eu/9Etfd911/G9Waz04OFitVgAQEcDp06e3t7drrbxgfd8Dp06d2tnZAUopXLZcLtfrtW3+42SmpHEcL168+JSnPOUf/uEfHve4x912220RASwWixtvvPH1Xu/1HvGIR8xmM/73sP1nf/Znf/AHf3BwcPBXf/VXf/RHf3RwcDCbzdbrdWtte3v7sY997Iu92IvN53P+0xw7dmw+nwOllFJKKaWUUkrhfhsbG5L4DxIRQES01jIzM1trvMgiArBt27Zt/iW2bdvmsmuuueb666+fz+fTNLXWMjMiuq7r+35jY0PS4eHhOI4bGxs7Ozt93wOAbdu11u2t7Qc96EHb29uAJEmZads2l9m2zb/bNE1PecpTfv/3f//8+fNAZmbmtdde+xIv8RLb29vr9RqQBAC2+XfLzL29PQAopQDz+fy6667r+14SABwcHNx2221///d//8QnPvGJT3ziE5/4xAsXLrTWJAG2bWembf71bHPZyZMnX+IlXqLrOmCaplIKYBuYzWZd161Wq9VqVUrpuq6U0vf9fD7vum4+n0/TdO211954443XXnst/8lWq9Xu7u6v/dqvPeMZzxiGITPHcbzxxhtf+qVf+vrrr6+12uZ/GoFIIsFgno8wMsG/UYLBkGDxLCmuMM+0jrjL/N2li0+4tLtLm2SvlieCl772mkd0szPDUIaBUmzZJuU0/0bBC2CRwiK4IiAMBiBoG3A8xuuPLRZFjYnI/Rz2POznegnJv5IgQNFg73B9MI5roIqolH5jNj+xMb9uZ7FwYmoBg8Fg7pedOTXvj3e1l2wjTeZg8KXluE4kBQAJCcl/pIg4f/78r//6r9966617e3utNaDrumPHjr3DO7zDIx7xiFprRJRSaq0RwX8OSaWU2Ww2TdM0TdM0TdOUmZmZmbZt8x+qlDJNE7BcLv/wD//w+7//+7/qq77qV37lV46OjqZpAmqttdaHPvShx44dk8T/PCdPnnzsYx97ww03HC2PJAGSJPVdv7m5WUqZ2iSJy8ZxbK0BQJRYrVaPfexjX/IlX3KxWEQEYJv/dwj+/yml2LZt23bf9/P5vO97IDMzMyIuXbr05Cc/+QlPeMKFixe4TKFaa6211hoRkviPUGtdLBaz2azve9u2bXOZbe5n2zYgif8Im5ub0zR1XbdcLpfL5b333vv4xz/+cY973DAMh4eH0zSVUl7iJV7ilV7plba3tyXxv9Ph4eETnvCE/f391WpVSpF05syZcRwf9rCHPeYxj+m6LiIiotYqCZDU9/1isZD0Mi/zMtddd92ZM2ck1VprrXfeeedf/uVf3n333TwPSZIkSZIkSZIkXmTr9frg4EAS8Fd/9Vd//Md/fO7cuYg4PDxcrVanT59++MMffvPNNx87doz/JSSNwziOI3B0dHT27Nlf+ZVf+Yd/+IfFYmHb9smTJ1/+5V/+MY95zLXXXhsR/Cc4Ojpar9dARERERESEbe63XC4B27Zt86/39Kc//a677pJUSimllFIi4lGPetS11147TdPGxgYPEBGttUc/+tEv9VIvxQOcPXt2vV5HhG0ewLZt27Z5AWzbzszMfPCDH/ySL/mSh4eH0zQBtvu+r7UCkubz+WKxiIjMbK3Zjohaa2YC6/V6a3vrUY961IMe9CAgIiICsG3btm3+g7TW7rjjjj/90z99+tOffvfdd4/juLOzM5vNTp069VZv9VY33XTTer2OCEmSbEsCJEmSJEmSJEmSJEmSJEmSJEmSJEkCpmna39//sz/7s6c85Snr9TozT5w4cdNNNz384Q9/2MMetrm5uVgsgMwEWmur1Wq1Ws1ms3EcJbXWxnHk38E2l2XmmTNnXuqlXmqxWOzs7LTWuq7LzFprRJRSIiIiSikRUUoppZRSJGVma22aJuCxj33siRMnSilARPCfQ9Le3t5v/uZv/v3f//0dd9wREbYlXXfdda/+6q/+Yi/2YmfPnuV/IAEkAAkWgAwGIyMTRvxbiRQJCSlSQJSMrkW4ymGe6ejAY5v/xdNv/53bnvr0tmJWOzzD18qv0de3uvGG5d137V24ICMHIAf/0VLsrZfLcQro6GEGlfv18BInePVHXv/St1y/IbLESuNt64t/c/eT/+hxf7wC868kCBAjPGN3fMbuXm5vLEuZqBOlBo990PWv+JDrdhozGAfNosxCXaEEQBT6Bae3eMUH3/wqD31wn5qmRJlR9tv8wrKuG4mTZ0qeKSH5D5CZ6/X68PDwp3/6p//u7/7u0qVLpZRjx47dfPPNL/uyL/uoRz3Ktm3bmWmb/wSlFGAcx8PDQ9u2bdu2bdu2bdu2bQO2bdu2zYtGUtd1kmzXWruuG8dxHEcAGMfR9pOe9KSnPvWpj3/84zNzmqZxHG1HRETwP89111334Ac/+Jprrjl27Nj29nYoJGVma20Yh2maSpRaqm2g67qNjY35fD61aWqTJEkPfehDT548OZvNSimS+P+Iyv8/koBTp06VUpbL5cHBgW0eYHNzc71ej+N4cHDAA4zjOI7jOI7jOPIfpO/71XJ1eHi4v7/Pi8A2/9EktdbuueeeJzzhCTfddFPXdaWUUsr29vZDH/rQl3iJl3jc4x538eJF/hdqrZ09e/a22257mZd5mdlsZnt3d3c2m73Yi73YuXPnnv70py+Xy2EYWmsRISkz1+s1cMstt7zaq73agx/84KOjo9lsBozjaPtJT3rS/v4+/6Eigud0dHR05513PvGJTwS2t7clbWxsvOIrvuLFixd/9Vd/VZJt/scrpXC/+Xx+2223/emf/ukNN9xw880311pbaxsbGzfccMMrvMIrLJfLe++9l/8EGxsbXdcB4zjyPGzz75aZmWm7lML9Hv7wh7/US73U7/3e7x0cHPR9z/2GYTh27Ng111yztbXFA5w9e/a+++4DMpMHkMQLJck2APR9f9NNN11//fWz2SwzSymZ+aQnPuni7sXVatV1XUSM42i71hoRmTmbzc6cOXPmzJlSSkRsbGw85jGP+Yd/+Id/+Id/aK1J4j9Haw04f/78X//1X1933XUv9mIvdnBwsLGxcebMmVd4hVfY3t7e3NyUJAnITP59WmuHh4e33nqr7cwcx3G5XGbmNddc8/qv//pHR0d/+qd/ymWz2Wwcx8yUVGsFSimZmZkRwb9DRLTWtra2Njc3b7rpplOnTh0dHUkCbr/99vvuu892RGTmMAyS+r4vpWRm3/fHjx9/0IMeFBFd10l61CMf9biHPu7v//7vbfOfxvY4jgcHB3//939/0003Pfaxjz137lxr7fjx4y/zMi8zm822trb4n0ZgHihFCgCDCQjzbycQgMEGsEDgCAcEYJ6ln9Qf2I8/PPirC/c89KZbrum72qbNtV/m9JnZvNvarPNZTwYWBP+RkvudPn36+Na927BknBiN+2AudsyLX8/rPebRL3fNye3paO6xwZHVnzpz5z1Pv2d/XEPyryQAFIil887dS3/+hCc/9syxE4voMot848780dcsXuGW/q9vG+7AUzYuC9gQ+wM74mUefPzFT85PaxXTKjYXLX1+f/UXT7jvzour0UzO5D9Xa+2JT3ziX//1X7/0S7/0/v4+MAzDmTNnXvqlX3q1Wtm2bTsz+c9Ra93c3Dxx4sQ999zDc7Jt2zaX2eZfQ5LtxWKxs7OzsbFxdHR03333ZWbf98Mw8ACXLl26dOlSRAC2uezE8RMbGxsR0Vrjf5Ljx4+/yqu8ysmTJ21LSuf58+fvvPPOc+fOrVarWmspxbakUoqkcRw3NjYe9ahHnTp1KjNrqdvb2w972MNe6qVe6k//9E/5f4rK/0sbGxuPfOQj5/P52bNn77vvvqOjo+Vyyf0ODw9tb25ubmxs8ADDMAzDMAzDOI6S+I+QmaWWjY2NjY2NcRwBoLUmqdbaWgNs2+Y/TURM03TXXXc97nGPe/jDH/7Yxz6267rZbLa1tfWgBz3oFV/xFe+99969vb3WGv8LXbp06fbbb3/605/+6Ec/emtra7lcbm1t3XzzzY9+9KOf9rSnPfGJT7xw4UJmZmYppe/7Ukop5dGPfvTLvdzLnTlz5uDgABiGYblcPvWpT33Sk550dHQESOI/Qdd1rbX1en3bbbf95m/+5vHjx+fzed/3EfHQhz70pV7qpZ761Kc+4QlPODo64n+VzFytVo973ONe/MVf/Oabb37wgx88TdN8Pj958uTLv/zL337b7U9/+tN3d3f5jzaOI5fNZjMeYD6fr9fr1WrFv9t6vb5w4cI999xz8uTJ2WzGZadPnX7sYx/7uMc9brVa2eZ+kh7+8Ie//Mu//Cu8witkJve77bbbbr311mma+NcrpbTWJN14443XXnvtDTfcMI5ja43L/uRP/+Qf/uEf7r777q7rImKapsystUZEZj7qUY96hVd4hVtuuWWapr7vJb34i7/4b/7mby4Wi6OjI/6TXbx48S/+4i8e/OAHP/zhD+/7PiJsP/zhD7c9n89ba5L4d4uIzDw8PHz605/+9Kc//UEPelBmZmYpZTabvcZrvMbdd9/99Kc//fz587ZLKbaHYai1llL4DyKp67rW2jXXXPOQhzzk2muv3djYODw8LKUcHR393d/93e/+7u9evHgxIjJzGAZJfd9HhO0bb7zxxV7sxR70oAcBs9nM9mMe+5g//bM/3d7ePn/+fGbyn2kYhr/5m7+57rrr3uRN3oTLDg8Pb7nllr7vu647Ojrif7DkAQwQBhAE/wEs7he44sDBMwlobkMpTzs4+KO773zJ665ZzOfHliPpG85c40rUhmDZ0sqWmY3/WI5I1nsHsTw6Bg0XKD0nFpwOHnuif50Xe8xLnrn2+sjt8QhPrdCYXzjU4556/razTPy7rOGuc/t/+A9PufE1X2HRphJTL64/3r1MnF4uH9G3Jx67d7qYNCimmtFcD6/0yIe/xSu9+IufzNOcZ5zYOTku29mj8Y//4Ym3nl0NJvlPN47j4x//+GPHjr3yK7/yYx7zmM3NTWBjY+Omm27q+942//laa9M0RQQvwDRNtvk3OX369Eu91Es96EEP+ru/+zvgnnvumaYJKKVsbGz0fb+3t7e5ublYLKZp4gH29veWy2Vm8j9JRFx77bWv+Zqvee211zo9TANw1113/dZv/dZf/MVfPOMZz+i6LiJsS6q1ShqG4eVf/uV3dnZ2dnZCUWpZ1MXDHvawl37pl/6Lv/iLiGit8f8Olf9n+r4fhuH06dM33njjK7zCKxweHh4dHR0dHT3jGc+4884777zzTqDv+83NzVtuueWVXumVeIBxHMdxHMdxHMdSCv8RxnGstd54442Pecxjtra2ACAzJfV9v16vJd1+++27u7u7u7u2+U8QEa219Xp9xx13POEJT3jwgx/cdV0ppdZ68uTJl3u5l/ubv/mbixcvnj9/nv+dzp49+/d///fXXnvtxsbG5ubmMAxHR0fHjh17h3d4h2c84xl/8zd/c/HixWEY+r4/fvz4Nddcc+LEiUc96lHb29vr9Xpzc3O9XrfWnvzkJz/96U/f39/nP1mtdRzHs2fP/t3f/d1LvMRLHDt27Jprrlmv17Yf/OAHv/mbv/ldd921XC5t87/HarWSNI7jn/7pnz70oQ+9/vrra62ttcPDwxtvvPElX+olL+5e/K3f+i3+o91www2PeMQjLly4cPr0aR6g67rDw8ODg4PDw8N/+Id/4N/nvvvu+5u/+ZvHPOYx11133Ww2A2648YbX3X7dU6dO/d3f/d1dd93F/a699tpXf/VXf9CDHmSbBzh79uy9997bWuNfr9baWlssFo985CO3t7cjAogIQNITn/jEP/qjPwJqraWUcRxtl1JKKa21/f39rute7dVeLTNns9k4jsePHz916tT29vbR0RH/+Z7+9Kc/6UlPespTnvKyL/uyrbXjx4+P42h7vV7XWvmPY/vw8PAf/uEfHvGIR8zn82PHjo3juL+/f+bMmdd93dc9duzYH//xH+/u7q5Wq/l8vlqtZrPZiRMn+A8iKSKA48ePP/ShD+37vrW2tbV1cHCwXq+f/vSn//7v//5sNouIzByGQVLf9xFh+7bbbqu1cr+IWCwWp0+fPnXq1MHBQWttGAb+0/R9f9ttt91zzz1/9md/9ohHPGJ7e9u2bUm2+R8qIbjM4vlwAAJB8iJT8jxS4MABAcFzsVvf3Tfx53cfvuJDdq+54aaNaN3UNO+tsY1rZQZ9OML82xggIYCEFGGCFAnIcWy+eNipM6958l5fd81FHW5sz67fWlw76x80X7zY9dedEFueGFcEq5gfxdYv/d7v/9UT9w5BdI0GyYvOADgBwX7qr+84+1IX9hfXdR2Bp0K78Vj/Oi/50EW2x5w7fPw9e6PqrGWf04n54uZrTj/6QQ9+5GbcMB/y4EJsboy7+3ct46ln95529mA/Gfkv0lq74447fu7nfu666647efLk9vZ2RCyXy62trf39ff4zLZfLra2tl3iJlyilvPRLvzTPz+Mf//izZ8/efffdkjKTf6VTp069wiu8wqu8yqu813u911133fWkJz3piU984hOf+MT9/f31ej2fz/u+f4mXeIl3eId3eOmXfmke4KlPfeo999xjW5Jt/rtJsl1KOXbs2DXXXFNrTWdrLSLOnj37F3/xF7/2a7+2v79fay2lAJJKKRExDMN6vb7pppuOHTv20Ic+dBzHruu2trYe9rCH8f8Xlf9naq3DMBwcHJw8eXJzc/O6666bzWYXL15cLBaPfvSjuezcuXM7OzunT5/e2dm55pprlstlVzunb7vttn/4h3/Y3d0FbPMfYWdn5+Dg4OVf/uUf/vCHZyYAtNYk9X2/Xq8l/emf/unjH//4S5cu2eY/wTRNAHDx4sW//Mu/vPbaa1/+5V9+sVi01lprkl7zNV8T+M3f/E0uk8T9bPM/3t133/0Xf/EXD3/4w2utJ0+e7LruxIkTx48fPzo66vv+QQ960Pnz5++6666tra2TJ0+ePn06Ik6cODGbzRaLRSnl6OhotVo98YlP/Pu///txHAFJ/OdorUVEay0i1uv1H//xH584ceL06dNd10XEbDYDXvVVXvVP/vRP7rzzzq2trYODA/6XsD0Mw+233/57v/d7i8XilV/5lYdh2NjYkPRiL/Zily5detKTnnTfffdFxHq95j/IqVOnXv3VXv3Rj3703t7exsYG9zs6Ojp27Nh99933F3/xF//wD//Av8/Tnva0n/3Zn53P5ydPnpzNZkdHR13XnThx4mVf9mWPHz++v7/P/R72sIft7OwcP348MyV1XXdwcPCnf/qnf/EXf3HhwgWeh22eH0ncb71eA4vF4kEPetAtt9xy2223nTlzpuu6S5cuPfWpT33Sk550cHDAA0gCJAFHR0cv+RIveffddz/oQQ+qtc7n86Ojo5d4iZd40pOedO+99wInTpy4ePEi/9Eyk8vW6/XjHve47e3tG2644brrrrNdSrFt27Zt27ZtA7ZtS+JfKSKAo6Ojv/zLv9ze3n74wx9+xx13XHvttcePH1+tVjfddFMp5VGPetR999138eLFY8eOcb9XeIVXqLVm5jAMmZmZEdF1Hf9KrbXWGvByL/dyj3jEI2xLOn/+PPDEJz7xqU996jAMy+USAGwDtrms67rbbrvt1ltv3d7evuGGGw4ODoAXe7EXe8mXfMmnP/3ptgFJ/OdYLpfAn/3Zn63X60/+5E8+c+bMarUCMlMS/9OY+yX/fQISEZCs0yvHPeTv3HXnpjh+7NS1lXTalhRRaFwWEPybOXm2lBMSQkbL4YZ5fYuXfvTU1zKrW5v9qfl8u8ZGjRmOwCXGUu87PLpj7+Av7r7zD5507mySdBkd2XgRCYAEwOCc4O5LTY2f+eO/bS/1qFd5zC2n+m48vCimM9G90Us98p4Ley977mISXWbfplMbGzeePH7D6WOKFVs9sdnUH8TitsPVHzz+GfetOYTGf517773393//91/hFV7huuuui4iu60opBwcHtm3bts1/gp2dnUuXLr3ma77m9ddfDwCSJEWEpIgAfumXfukXfuEXbNdabfOvVEqJiBd/8Re/9tprb7nllhtvvPHBD37wK77iK3K/aZoe9ahHPfaxj53P513XOX3+wvknPvGJT3jCE+677z5Akm3+u9kupdx0000v/dIv/djHPhawDdj+h3/4h7/5m785f/58REzTBNgGIiIixnF83OMe97jHPe4N3/ANgcwEHvzgB589e/ZlX/Zlf/d3f5f/j6j8P5OZwMmTJ3d2dlar1WKxmM1mN95446lTp7islFJKGcdxf39/tVoNw7C5udl13Z133vn4xz/+jjvuaK1Jss1/hGEYSik33njjjTfe2HVdRACZKanv+/V6LelP//RP+fexzQtmm/vdddddt9122y233JKZ11xzTSllPp8/4hGPeNKTnnTTTTedPXt2vV7zv83R0dHtt9/+R3/0R9M0vdzLvVxm2uayBz/4wREREavVynYppdZqu7WWmev1erVa7e7uPvWpT33Sk5505513ttb4z2S7tcZlq9XqrrvuetKTnnTmzJlHPOIRESFpe3v75V7+5dbD+uzZswcHB/yvkpl7e3tPetKTzpw58/CHP/yaa65Zr9e2t7e3H/SgB73My7zMH/zBH1y8eHE2m63Xa/4jnDlz5tSpU7c86JbWmm3ut1wut7e377jjjsPDw1/4hV/g32e5XP7d3/3dS73US505c+aGG26wPZ/PF4vFsWPHtra2ZrMZAEREZrbWVqtVZs5ms8PDw7/7u7/78z//8yc96UmHh4f8m8xms/V6vbGx8eAHP/jaa6/d2NiYzWaS9vb2/vIv/3J/f1+SbZ6fYRjuve/eJz7xiddcc03XdUBmXnfddQ9+8IOBvu8PDw/5T2Cb+z3jGc9orb3u677u1tbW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b0bEbDazPU3T5uampNlsVkrh38E2l91777233XbbNE0nT548PDyMiFtvvfWuu+46OjriP4ht7mcbuOeee+6777577733uuuue/EXf/EHP/jB58+f39ra2tnZiYjMPDw8PDg4ODw8vO2221ar1R133PGMZzzjnnvu4QFs8yKTxPNz7733/u3f/u3FixcB28vl8s4779zf3+c5tdb29vZuvfXWv/u7v3vGM55x6tSpnZ2dw8PDo6Oj66+/fpom/sfY2Ni4ePHin//5n3M/SbfdfhvPY7lcttb+7M/+rNZ6eHjI/STNZrPZbMa/SUScO3fu8Y9//Gq1kgTYbq0BpRRJkrhfrTUiDg4O7r33Xv6DrFarW2+99ezZs0984hNf/dVf/dixY9dcc81sNtva2uJ+tu+9995nPOMZZ8+e/Yd/+Ifz58/v7u4Cy+VSEv9WpZRSym233Xb+/Hnud/vtt992222ttYjgedgGFovFpUuXnvKUp/zt3/7txYsXa62ApMc97nG11lrr4eEh/3q11ic84Qnb29u2+74/Ojq67bbbhmGwbZvnsVqtbr311p/5mZ/Z2dnhfqWUUsrBwcGtt966v78PtNZs8++wXq+57KlPfeq99977pCc96WVe5mVe+qVferlcSpIUEaUUSVx2eHi4XC739/ePjo5uvfXWJz3pSbu7uxHBv9J8Pp/NZsDdd9/9+7//++M4ZmYp5eLFi49//OOXyyVgmwewzWW21+v14x//+Mc//vH7+/uz2ay1Jun8+fObm5sR0VrjX2k2m63X6/vuve8P/uAPgNYacM899+zu7vL8ZCZw1113/dzP/dyjHvWoxz/+8VxWSgGmafr7v//7e++91zb/vQSABYAHuG2Vf3z+8DGnp501q8r+lOeHoz9r3uVfSTxLmADDwWzjR+649yWuuX66sMqL6706f9LFYQIBEiTRZEOa3N+bpsLvdXm4WN+js9vjAAnUKGPq9ovnn3HhXOPfZTT3Huaf3nHhZ269+1gbNhZbwzA0XGrJlqO5cHS4HqbV0XI1Ts+46469o/HcAefgCFYwNZoShMAgsPk3Mc+ShjsOxosHu08/f3TLubz+Lq7Z5sbT2yePb22NoAECUI29vaOLF4/OHa7+9El3P+PspTv3xgkaJFck/z6z2ezcuXNPfOITF4uF7YgYx/HChQuLxQKwzfPzD//wDz/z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SSTxn0kSYBuQBNjmv5Yk7meb/08kcT/b/FeRxAtmG5AE2OY/hyT+J5HEfzdJ/FvZ5qp/H0nczzb/VpK4n23+NSRxP9v83xURpZSIAGwDkngmgquuuuqqq6666qqrrrrqqqv+D5HEZRFRay2lSOL5oHLVfznbXHXV/WxzFdjmqheNbf6r2Ob/Otv8a9jmqqueH9v8T2Kbq/5vsc1VV/1LJHGZJEm11ogAbPN8ULnqqquuuuqqq6666qqrrrrq/xBJQCklInhhKFz1X04S/xLbXPX/gyT+9Wzzf4sk/qvY5n8zSfxHsM2/RBL/U9nmP4Iknh/bPD+S+PexzVX/F0niX882/zkk8fzY5qr/nSTxnGxz1VWXSZIUEYAkoJQiCZDEc5LEMxFcddVVV1111VVXXXXVVVdd9X+IJC6zzQuDuOqqq6666qqrrrrqqquuuup/LUmAJEASEBGSuEwSIIn7SeKZqFx11VVXXXXVVVddddVVV131f4gkXiRUrrrqqquuuuqqq6666qqrrvpfSBL3k8S/GpWrrrrqqquuuuqqq6666qqr/j+ictVVV1111VVXXXXVVVddddX/WpK4X0Twr0Dlqquuuuqqq6666qqrrrrqqv+PqFx11VVXXXXVVVddddVVV131v5MkSfwbUbnqqquuuuqqq6666qqrrrrqfxtJkiTxb0flqquuuuqqq6666qqrrrrqqv9VJEmSxL8Llauuuuqqq6666qqrrrrqqqv+l5DEfxgqV1111VVXXXXVVVddddVVV/1/ROWqq6666qqrrrrqqquuuuqq/4+oXHXVVVddddVVV1111VVXXfX/EZWrrrrqqquuuuqqq6666qqr/j+ictVVV1111VVXXXXVVVddddX/EraBiJDEC2AbiAj+BVSuuuqqq6666qqrrrrqqquu+v+IylVXXXXVVVddddVVV1111VX/H1G56qqrrrrqqquuuuqqq6666v8jKlddddVVV1111VVXXXXVVVf9f0Tlqquuuuqqq6666qqrrrrqqv+PqFx11VVXXXXVVVddddVVV131/xGVq6666qqrrrrqqquuuuqqq/4/onLVVVddddVVV1111VVXXXXV/0dUrrrqqquuuuqqq6666qqrrvr/iMpVV1111VVXXXXVVVddddVV/x9Rueqqq6666qqrrrrqqquuuur/IypXXXXVVVddddVVV1111VVX/X9E5aqrrrrqqquuuuqqq6666qr/j6hcddVVV1111VVXXXXVVVdd9X+ObUASLxCVq6666qqrrrrqqquuuuqqq/4/onLVVVddddVVV1111VVXXXXV/wmZCUQE97PNC0Tlqquuuuqqq6666qqrrrrqqv+PqFx11VVXXXXVVVddddVVV131f45tQBIvEJWrrrrqqquuuuqqq6666qqr/j+ictVVV1111VVXXXXVVVddddX/R1Suuuqqq6666qqrrrrqqquu+v+IylVXXXXVVVddddVVV1111VX/H1G56qqrrrrqqquuuuqqq6666v8jKlddddVVV1111VVXXXXVVVf9f0Tlqquuuuqqq6666qqrrrrqqv+PqFx11VVXXXXVVVddddVVV131/xGVq6666qqrrrrqqquuuuqqq/4/onLVVVddddVVV1111VVXXXXV/0dUrrrqqquuuuqqq6666qqrrvr/iMpVV1111VVXXXXVVVddddVV/x9Rueqqq6666qqrrrrqqquuuur/IypXXXXVVVddddVVV1111VVX/R+SmUAphX8Blauuuuqqq6666qqrrrrqqqv+P6Jy1VVXXXXVVVddddVVV1111f9HVK666qqrrrrqqquuuuqqq676/4jKVVddddVVV1111VVXXXXVVf8fUbnqqquuuuqqq6666qqrrrrq/yP+EYcGGoaGm+eVAAAAAElFTkSuQmCC",
        "mimeType": "image/png",
        "uri": "zed:///agent/pasted-image?name=Kage+Radar+BG.webp"
      },
      {
        "type": "text",
        "text": "  What is in this image?"
      }
    ]
  }
}
```

## #99    03:33:46.788 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (206B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "Gambar tersebut"
      }
    }
  }
}
```

## #100   03:33:46.881 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (290B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": " menampilkan logo dan teks identitas untuk sebuah platform/sistem bernama **\"Kage Radar\"** dengan"
      }
    }
  }
}
```

## #101   03:33:47.061 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (263B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": " latar belakang hitam:\n\n1. **Lambang/Emblem (Bagian Atas):**\n   - Ber"
      }
    }
  }
}
```

## #102   03:33:47.313 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (279B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "bentuk lencana melingkar bergaya perunggu/emas tembaga.\n   - Menampilkan burung garuda/"
      }
    }
  }
}
```

## #103   03:33:47.587 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (292B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "elang bersayap terbuka dengan perisai di dadanya.\n   - Di dalam perisai terdapat simbol timbangan ke"
      }
    }
  }
}
```

## #104   03:33:47.894 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (290B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "adilan.\n   - Latar belakang lingkaran dihiasi garis-garis kisi radar dan bidikan sasaran.\n\n2. **"
      }
    }
  }
}
```

## #105   03:33:47.998 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (268B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "Judul Utama (Tengah):**\n   - Tulisan tebal berukuran besar: **\"Kage Radar\""
      }
    }
  }
}
```

## #106   03:33:48.202 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (264B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "** berwarna putih.\n\n3. **Subjudul/Tagline (Bawah):**\n   - Teks kapital"
      }
    }
  }
}
```

## #107   03:33:48.406 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (252B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": ": **\"AI KEPATUHAN NASIONAL UNTUK SEKTOR KEUANGAN INDONESIA\""
      }
    }
  }
}
```

## #108   03:33:48.612 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (278B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "**.\n   - Kata **\"INDONESIA\"** memiliki aksen warna merah pada huruf **\"I\"** dan or"
      }
    }
  }
}
```

## #109   03:33:48.793 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (260B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "anye kemerahan pada huruf **\"O\"**, mencerminkan identitas nasional."
      }
    }
  }
}
```

## #110   03:33:48.907 OUT (agy->Zed) NOTIFICATION session/update (usage_update) (176B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "usage_update",
      "used": 21932,
      "size": 1048576
    }
  }
}
```

## #111   03:33:48.921 OUT (agy->Zed) RESPONSE id=641317de-7444-4cba-97b2-93b4e8975ab3 [6935.0 ms for session/prompt] (230B)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "stopReason": "end_turn",
    "usage": {
      "inputTokens": 3343,
      "outputTokens": 243,
      "cachedReadTokens": 18346,
      "cachedWriteTokens": 0,
      "thoughtTokens": 0,
      "totalTokens": 21932
    }
  },
  "id": "641317de-7444-4cba-97b2-93b4e8975ab3"
}
```

## #112   03:34:01.098 IN  (Zed->agy) REQUEST session/prompt id=7bf7d3ff-7ae7-4cb9-af45-0947d90ff2fa (268B)

```json
{
  "jsonrpc": "2.0",
  "id": "7bf7d3ff-7ae7-4cb9-af45-0947d90ff2fa",
  "method": "session/prompt",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "prompt": [
      {
        "type": "text",
        "text": "[CASE-09-cancel] Kerjakan tugas panjang: hitung 500 bilangan prima satu per satu."
      }
    ]
  }
}
```

## #113   03:34:06.659 IN  (Zed->agy) NOTIFICATION session/cancel (106B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/cancel",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86"
  }
}
```

## #114   03:34:06.673 OUT (agy->Zed) RESPONSE id=7bf7d3ff-7ae7-4cb9-af45-0947d90ff2fa [5575.4 ms for session/prompt] (98B)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "stopReason": "cancelled"
  },
  "id": "7bf7d3ff-7ae7-4cb9-af45-0947d90ff2fa"
}
```

## #115   03:34:21.187 IN  (Zed->agy) REQUEST session/prompt id=7985ec56-7ed6-44b6-adfe-4bbdc48b4722 (195B)

```json
{
  "jsonrpc": "2.0",
  "id": "7985ec56-7ed6-44b6-adfe-4bbdc48b4722",
  "method": "session/prompt",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "prompt": [
      {
        "type": "text",
        "text": "/compact"
      }
    ]
  }
}
```

## #116   03:34:32.453 OUT (agy->Zed) NOTIFICATION session/update (usage_update) (176B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "usage_update",
      "used": 23906,
      "size": 1048576
    }
  }
}
```

## #117   03:34:32.458 OUT (agy->Zed) RESPONSE id=7985ec56-7ed6-44b6-adfe-4bbdc48b4722 [11271.2 ms for session/prompt] (230B)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "stopReason": "end_turn",
    "usage": {
      "inputTokens": 2330,
      "outputTokens": 979,
      "cachedReadTokens": 20597,
      "cachedWriteTokens": 0,
      "thoughtTokens": 0,
      "totalTokens": 23906
    }
  },
  "id": "7985ec56-7ed6-44b6-adfe-4bbdc48b4722"
}
```

## #118   03:34:44.360 IN  (Zed->agy) REQUEST session/set_config_option id=c6938d82-b2da-4f54-8fe5-984831100aaa (208B)

```json
{
  "jsonrpc": "2.0",
  "id": "c6938d82-b2da-4f54-8fe5-984831100aaa",
  "method": "session/set_config_option",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "configId": "model",
    "value": "gemini-4-hydrogen"
  }
}
```

## #119   03:34:44.362 OUT (agy->Zed) RESPONSE id=c6938d82-b2da-4f54-8fe5-984831100aaa [2.3 ms for session/set_config_option] (1185B)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "configOptions": [
      {
        "id": "model",
        "name": "Model",
        "category": "model",
        "type": "select",
        "currentValue": "gemini-4-hydrogen",
        "options": [
          {
            "value": "gemini-4-hydrogen",
            "name": "Gemini 4 Hydrogen"
          },
          {
            "value": "gemini-3.8-flash",
            "name": "Gemini 3.8 Flash"
          },
          {
            "value": "claude-sonnet-4-6",
            "name": "Claude Sonnet 4.6 (Thinking)"
          },
          {
            "value": "claude-opus-4-6-thinking",
            "name": "Claude Opus 4.6 (Thinking)"
          },
          {
            "value": "gpt-oss-120b-medium",
            "name": "GPT-OSS 120B (Medium)"
          }
        ]
      },
      {
        "id": "thought_level",
        "name": "Thinking Level",
        "category": "thought_level",
        "type": "select",
        "currentValue": "low",
        "options": [
          {
            "value": "low",
            "name": "Low"
          },
          {
            "value": "medium",
            "name": "Medium"
          },
          {
            "value": "high",
            "name": "High"
          },
          {
            "value": "xhigh",
            "name": "Extra"
          }
        ]
      },
      {
        "id": "mode",
        "name": "Mode",
        "category": "mode",
        "type": "select",
        "currentValue": "default",
        "options": [
          {
            "value": "default",
            "name": "Default",
            "description": "Ask before edits and commands, per your permission settings."
          },
          {
            "value": "accept-edits",
            "name": "Accept edits",
            "description": "Approve file edits in the workspace without asking."
          },
          {
            "value": "plan",
            "name": "Plan",
            "description": "Plan carefully before executing a task."
          }
        ]
      }
    ]
  },
  "id": "c6938d82-b2da-4f54-8fe5-984831100aaa"
}
```

## #120   03:34:44.363 OUT (agy->Zed) NOTIFICATION session/update (config_option_update) (1268B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "config_option_update",
      "configOptions": [
        {
          "id": "model",
          "name": "Model",
          "category": "model",
          "type": "select",
          "currentValue": "gemini-4-hydrogen",
          "options": [
            {
              "value": "gemini-4-hydrogen",
              "name": "Gemini 4 Hydrogen"
            },
            {
              "value": "gemini-3.8-flash",
              "name": "Gemini 3.8 Flash"
            },
            {
              "value": "claude-sonnet-4-6",
              "name": "Claude Sonnet 4.6 (Thinking)"
            },
            {
              "value": "claude-opus-4-6-thinking",
              "name": "Claude Opus 4.6 (Thinking)"
            },
            {
              "value": "gpt-oss-120b-medium",
              "name": "GPT-OSS 120B (Medium)"
            }
          ]
        },
        {
          "id": "thought_level",
          "name": "Thinking Level",
          "category": "thought_level",
          "type": "select",
          "currentValue": "low",
          "options": [
            {
              "value": "low",
              "name": "Low"
            },
            {
              "value": "medium",
              "name": "Medium"
            },
            {
              "value": "high",
              "name": "High"
            },
            {
              "value": "xhigh",
              "name": "Extra"
            }
          ]
        },
        {
          "id": "mode",
          "name": "Mode",
          "category": "mode",
          "type": "select",
          "currentValue": "default",
          "options": [
            {
              "value": "default",
              "name": "Default",
              "description": "Ask before edits and commands, per your permission settings."
            },
            {
              "value": "accept-edits",
              "name": "Accept edits",
              "description": "Approve file edits in the workspace without asking."
            },
            {
              "value": "plan",
              "name": "Plan",
              "description": "Plan carefully before executing a task."
            }
          ]
        }
      ]
    }
  }
}
```

## #121   03:34:44.382 OUT (agy->Zed) NOTIFICATION session/update (available_commands_update) (6392B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "available_commands_update",
      "availableCommands": [
        {
          "name": "goal",
          "description": "Run until the specified goal is completely finished."
        },
        {
          "name": "compact",
          "description": "Compact the conversation now (summarize history to free up the context window)."
        },
        {
          "name": "schedule",
          "description": "Run an instruction on a recurring schedule or as a one-time timer."
        },
        {
          "name": "browser",
          "description": "Invoke a browser agent for web tasks."
        },
        {
          "name": "plan",
          "description": "Plan carefully before executing a task."
        },
        {
          "name": "grill-me",
          "description": "Interview me to align on a plan."
        },
        {
          "name": "learn",
          "description": "Reflect on recent successes or corrections to capture reusable skills or rules."
        },
        {
          "name": "agy-customizations",
          "description": "Comprehensive guide and reference for the Antigravity Customization System. Use to explain how customizations work, their loading priority, discovery mechanisms, and to guide the creation of skills, rules, plugins, hooks, and MCP servers."
        },
        {
          "name": "antigravity-guide",
          "description": "Provides a comprehensive guide, quick reference, and sitemap for Google Antigravity (AGY), including the Antigravity CLI (agy), Antigravity 2.0, Antigravity IDE, Python SDK, slash commands, keybindings, and customizations (skills, rules, MCP, sidecars). Activate this skill when the user asks questions about how to use, configure, or customize Antigravity, AGY, the agy CLI, the Antigravity IDE, or Antigravity 2.0."
        },
        {
          "name": "copywriting",
          "description": "When the user wants to write or rewrite page copy (homepage, landing, pricing, feature), or asks which headline, promise, or message to lead with. Diagnoses the input first (blank brief, real voice, or point edit) and changes only what it calls for. Claims must be supportable; a declined claim names the evidence that would unlock it. No AI tells like 'it's not X, it's Y' or 'no X, no Y, no Z'. For editing, see copy-editing. For emails, see emails. For the offer, see offers."
        },
        {
          "name": "frontend-design",
          "description": "Guidance for distinctive, intentional visual design when building new UI or reshaping an existing one. Helps with aesthetic direction, typography, and making choices that don't read as templated defaults."
        },
        {
          "name": "modern-web-guidance",
          "description": "Search tool for modern web development best practices. MANDATORY: Execute FIRST for all HTML/CSS and clientside JS tasks. Do NOT skip — web APIs evolve rapidly and training weights contain obsolete patterns.\nTrigger immediately for: modals/dialogs/popovers, tables, dark mode, anchor positioning, container queries, view transitions, scroll-driven animations, parallax/reveals, forms, validation, autofill, accessibility, custom selects, scrollbars, CWV (LCP, INP, CLS), content-visibility, fetch priority, image optimization, security, passkeys, HTML sanitization, web components, dates/timezones, built-in AI, WebAssembly, standard HTML/CSS/DOM in frameworks, etc.\nDO NOT trigger for: backend (SQL, ORMs, API routes), infra/scripts (CI/CD, Docker, Actions, Python/Go, Git), or tooling/trivial (Vite, tsconfig, ESLint, tests, copy/renames, 3P docs), etc."
        },
        {
          "name": "ponytail",
          "description": "Forces the laziest solution that actually works, simplest, shortest, most minimal. Channels a senior dev who has seen everything: question whether the task needs to exist at all (YAGNI), reach for the standard library before custom code, native platform features before dependencies, one line before fifty. Supports intensity levels: lite, full (default), ultra. Use whenever the user says \"ponytail\", \"be lazy\", \"lazy mode\", \"simplest solution\", \"minimal solution\", \"yagni\", \"do less\", or \"shortest path\", and whenever they complain about over-engineering, bloat, boilerplate, or unnecessary dependencies.\n"
        },
        {
          "name": "ponytail-audit",
          "description": "Whole-repo audit for over-engineering. Like ponytail-review, but scans the entire codebase instead of a diff: a ranked list of what to delete, simplify, or replace with stdlib/native equivalents. Use when the user says \"audit this codebase\", \"audit for over-engineering\", \"what can I delete from this repo\", \"find bloat\", \"ponytail-audit\", or \"/ponytail-audit\". One-shot report, does not apply fixes."
        },
        {
          "name": "ponytail-debt",
          "description": "Harvest every `ponytail:` comment in the codebase into a debt ledger, so the deliberate shortcuts and deferrals ponytail leaves behind get tracked instead of rotting into \"later means never\". Use when the user says \"ponytail debt\", \"/ponytail-debt\", \"what did ponytail defer\", \"list the shortcuts\", \"ponytail ledger\", or \"what did we mark to do later\". One-shot report, changes nothing."
        },
        {
          "name": "ponytail-help",
          "description": "Quick-reference card for all ponytail modes, skills, and commands. One-shot display, not a persistent mode. Trigger: /ponytail-help, \"ponytail help\", \"what ponytail commands\", \"how do I use ponytail\"."
        },
        {
          "name": "ponytail-review",
          "description": "Code review focused exclusively on over-engineering. Finds what to delete: reinvented standard library, unneeded dependencies, speculative abstractions, dead flexibility. One line per finding: location, what to cut, what replaces it. Use when the user says \"review for over-engineering\", \"what can we delete\", \"is this over-engineered\", \"simplify review\", or invokes /ponytail-review. Complements correctness-focused review, this one only hunts complexity."
        },
        {
          "name": "run-workflow",
          "description": "How to write and run a dynamic workflow script with the `run_workflow` tool: a Python script that orchestrates many agents with `agent`, `parallel`, `pipeline`, and `phase`. Use when a task splits into many independent or staged pieces of agent work (fan out over files, modules, bugs, or review angles, then aggregate), or when the user asks for a workflow. Don't use for a single delegated task (use a subagent) or for legacy workflow files (see migrate-workflows)."
        },
        {
          "name": "swarm",
          "description": "(Preview & Quota Heavy) Run a swarm: several agents working in parallel on one task, each in its own conversation, collaborating through a shared message board. Use when the work splits into pieces that can be done at the same time, or when a second pair of eyes should check the first pair's work."
        }
      ]
    }
  }
}
```

## #122   03:34:48.497 IN  (Zed->agy) REQUEST session/prompt id=b888dbba-8709-469a-9ff1-6916da8da806 (215B)

```json
{
  "jsonrpc": "2.0",
  "id": "b888dbba-8709-469a-9ff1-6916da8da806",
  "method": "session/prompt",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "prompt": [
      {
        "type": "text",
        "text": "[CASE-11-model] Reply ACK-11"
      }
    ]
  }
}
```

## #123   03:34:55.283 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (197B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "ACK-11"
      }
    }
  }
}
```

## #124   03:34:55.439 OUT (agy->Zed) NOTIFICATION session/update (usage_update) (176B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "usage_update",
      "used": 20952,
      "size": 1048576
    }
  }
}
```

## #125   03:34:55.446 OUT (agy->Zed) RESPONSE id=b888dbba-8709-469a-9ff1-6916da8da806 [6949.8 ms for session/prompt] (227B)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "stopReason": "end_turn",
    "usage": {
      "inputTokens": 20913,
      "outputTokens": 39,
      "cachedReadTokens": 0,
      "cachedWriteTokens": 0,
      "thoughtTokens": 31,
      "totalTokens": 20952
    }
  },
  "id": "b888dbba-8709-469a-9ff1-6916da8da806"
}
```

## #126   03:35:10.349 IN  (Zed->agy) REQUEST session/set_config_option id=f669d7d6-b89b-4e6b-bde9-284875f1ca55 (194B)

```json
{
  "jsonrpc": "2.0",
  "id": "f669d7d6-b89b-4e6b-bde9-284875f1ca55",
  "method": "session/set_config_option",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "configId": "mode",
    "value": "plan"
  }
}
```

## #127   03:35:10.351 OUT (agy->Zed) RESPONSE id=f669d7d6-b89b-4e6b-bde9-284875f1ca55 [1.6 ms for session/set_config_option] (1182B)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "configOptions": [
      {
        "id": "model",
        "name": "Model",
        "category": "model",
        "type": "select",
        "currentValue": "gemini-4-hydrogen",
        "options": [
          {
            "value": "gemini-4-hydrogen",
            "name": "Gemini 4 Hydrogen"
          },
          {
            "value": "gemini-3.8-flash",
            "name": "Gemini 3.8 Flash"
          },
          {
            "value": "claude-sonnet-4-6",
            "name": "Claude Sonnet 4.6 (Thinking)"
          },
          {
            "value": "claude-opus-4-6-thinking",
            "name": "Claude Opus 4.6 (Thinking)"
          },
          {
            "value": "gpt-oss-120b-medium",
            "name": "GPT-OSS 120B (Medium)"
          }
        ]
      },
      {
        "id": "thought_level",
        "name": "Thinking Level",
        "category": "thought_level",
        "type": "select",
        "currentValue": "low",
        "options": [
          {
            "value": "low",
            "name": "Low"
          },
          {
            "value": "medium",
            "name": "Medium"
          },
          {
            "value": "high",
            "name": "High"
          },
          {
            "value": "xhigh",
            "name": "Extra"
          }
        ]
      },
      {
        "id": "mode",
        "name": "Mode",
        "category": "mode",
        "type": "select",
        "currentValue": "plan",
        "options": [
          {
            "value": "default",
            "name": "Default",
            "description": "Ask before edits and commands, per your permission settings."
          },
          {
            "value": "accept-edits",
            "name": "Accept edits",
            "description": "Approve file edits in the workspace without asking."
          },
          {
            "value": "plan",
            "name": "Plan",
            "description": "Plan carefully before executing a task."
          }
        ]
      }
    ]
  },
  "id": "f669d7d6-b89b-4e6b-bde9-284875f1ca55"
}
```

## #128   03:35:10.351 OUT (agy->Zed) NOTIFICATION session/update (current_mode_update) (178B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "current_mode_update",
      "currentModeId": "plan"
    }
  }
}
```

## #129   03:35:10.352 OUT (agy->Zed) NOTIFICATION session/update (config_option_update) (1265B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "config_option_update",
      "configOptions": [
        {
          "id": "model",
          "name": "Model",
          "category": "model",
          "type": "select",
          "currentValue": "gemini-4-hydrogen",
          "options": [
            {
              "value": "gemini-4-hydrogen",
              "name": "Gemini 4 Hydrogen"
            },
            {
              "value": "gemini-3.8-flash",
              "name": "Gemini 3.8 Flash"
            },
            {
              "value": "claude-sonnet-4-6",
              "name": "Claude Sonnet 4.6 (Thinking)"
            },
            {
              "value": "claude-opus-4-6-thinking",
              "name": "Claude Opus 4.6 (Thinking)"
            },
            {
              "value": "gpt-oss-120b-medium",
              "name": "GPT-OSS 120B (Medium)"
            }
          ]
        },
        {
          "id": "thought_level",
          "name": "Thinking Level",
          "category": "thought_level",
          "type": "select",
          "currentValue": "low",
          "options": [
            {
              "value": "low",
              "name": "Low"
            },
            {
              "value": "medium",
              "name": "Medium"
            },
            {
              "value": "high",
              "name": "High"
            },
            {
              "value": "xhigh",
              "name": "Extra"
            }
          ]
        },
        {
          "id": "mode",
          "name": "Mode",
          "category": "mode",
          "type": "select",
          "currentValue": "plan",
          "options": [
            {
              "value": "default",
              "name": "Default",
              "description": "Ask before edits and commands, per your permission settings."
            },
            {
              "value": "accept-edits",
              "name": "Accept edits",
              "description": "Approve file edits in the workspace without asking."
            },
            {
              "value": "plan",
              "name": "Plan",
              "description": "Plan carefully before executing a task."
            }
          ]
        }
      ]
    }
  }
}
```

## #130   03:35:10.364 OUT (agy->Zed) NOTIFICATION session/update (available_commands_update) (6392B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "available_commands_update",
      "availableCommands": [
        {
          "name": "goal",
          "description": "Run until the specified goal is completely finished."
        },
        {
          "name": "compact",
          "description": "Compact the conversation now (summarize history to free up the context window)."
        },
        {
          "name": "schedule",
          "description": "Run an instruction on a recurring schedule or as a one-time timer."
        },
        {
          "name": "browser",
          "description": "Invoke a browser agent for web tasks."
        },
        {
          "name": "plan",
          "description": "Plan carefully before executing a task."
        },
        {
          "name": "grill-me",
          "description": "Interview me to align on a plan."
        },
        {
          "name": "learn",
          "description": "Reflect on recent successes or corrections to capture reusable skills or rules."
        },
        {
          "name": "agy-customizations",
          "description": "Comprehensive guide and reference for the Antigravity Customization System. Use to explain how customizations work, their loading priority, discovery mechanisms, and to guide the creation of skills, rules, plugins, hooks, and MCP servers."
        },
        {
          "name": "antigravity-guide",
          "description": "Provides a comprehensive guide, quick reference, and sitemap for Google Antigravity (AGY), including the Antigravity CLI (agy), Antigravity 2.0, Antigravity IDE, Python SDK, slash commands, keybindings, and customizations (skills, rules, MCP, sidecars). Activate this skill when the user asks questions about how to use, configure, or customize Antigravity, AGY, the agy CLI, the Antigravity IDE, or Antigravity 2.0."
        },
        {
          "name": "copywriting",
          "description": "When the user wants to write or rewrite page copy (homepage, landing, pricing, feature), or asks which headline, promise, or message to lead with. Diagnoses the input first (blank brief, real voice, or point edit) and changes only what it calls for. Claims must be supportable; a declined claim names the evidence that would unlock it. No AI tells like 'it's not X, it's Y' or 'no X, no Y, no Z'. For editing, see copy-editing. For emails, see emails. For the offer, see offers."
        },
        {
          "name": "frontend-design",
          "description": "Guidance for distinctive, intentional visual design when building new UI or reshaping an existing one. Helps with aesthetic direction, typography, and making choices that don't read as templated defaults."
        },
        {
          "name": "modern-web-guidance",
          "description": "Search tool for modern web development best practices. MANDATORY: Execute FIRST for all HTML/CSS and clientside JS tasks. Do NOT skip — web APIs evolve rapidly and training weights contain obsolete patterns.\nTrigger immediately for: modals/dialogs/popovers, tables, dark mode, anchor positioning, container queries, view transitions, scroll-driven animations, parallax/reveals, forms, validation, autofill, accessibility, custom selects, scrollbars, CWV (LCP, INP, CLS), content-visibility, fetch priority, image optimization, security, passkeys, HTML sanitization, web components, dates/timezones, built-in AI, WebAssembly, standard HTML/CSS/DOM in frameworks, etc.\nDO NOT trigger for: backend (SQL, ORMs, API routes), infra/scripts (CI/CD, Docker, Actions, Python/Go, Git), or tooling/trivial (Vite, tsconfig, ESLint, tests, copy/renames, 3P docs), etc."
        },
        {
          "name": "ponytail",
          "description": "Forces the laziest solution that actually works, simplest, shortest, most minimal. Channels a senior dev who has seen everything: question whether the task needs to exist at all (YAGNI), reach for the standard library before custom code, native platform features before dependencies, one line before fifty. Supports intensity levels: lite, full (default), ultra. Use whenever the user says \"ponytail\", \"be lazy\", \"lazy mode\", \"simplest solution\", \"minimal solution\", \"yagni\", \"do less\", or \"shortest path\", and whenever they complain about over-engineering, bloat, boilerplate, or unnecessary dependencies.\n"
        },
        {
          "name": "ponytail-audit",
          "description": "Whole-repo audit for over-engineering. Like ponytail-review, but scans the entire codebase instead of a diff: a ranked list of what to delete, simplify, or replace with stdlib/native equivalents. Use when the user says \"audit this codebase\", \"audit for over-engineering\", \"what can I delete from this repo\", \"find bloat\", \"ponytail-audit\", or \"/ponytail-audit\". One-shot report, does not apply fixes."
        },
        {
          "name": "ponytail-debt",
          "description": "Harvest every `ponytail:` comment in the codebase into a debt ledger, so the deliberate shortcuts and deferrals ponytail leaves behind get tracked instead of rotting into \"later means never\". Use when the user says \"ponytail debt\", \"/ponytail-debt\", \"what did ponytail defer\", \"list the shortcuts\", \"ponytail ledger\", or \"what did we mark to do later\". One-shot report, changes nothing."
        },
        {
          "name": "ponytail-help",
          "description": "Quick-reference card for all ponytail modes, skills, and commands. One-shot display, not a persistent mode. Trigger: /ponytail-help, \"ponytail help\", \"what ponytail commands\", \"how do I use ponytail\"."
        },
        {
          "name": "ponytail-review",
          "description": "Code review focused exclusively on over-engineering. Finds what to delete: reinvented standard library, unneeded dependencies, speculative abstractions, dead flexibility. One line per finding: location, what to cut, what replaces it. Use when the user says \"review for over-engineering\", \"what can we delete\", \"is this over-engineered\", \"simplify review\", or invokes /ponytail-review. Complements correctness-focused review, this one only hunts complexity."
        },
        {
          "name": "run-workflow",
          "description": "How to write and run a dynamic workflow script with the `run_workflow` tool: a Python script that orchestrates many agents with `agent`, `parallel`, `pipeline`, and `phase`. Use when a task splits into many independent or staged pieces of agent work (fan out over files, modules, bugs, or review angles, then aggregate), or when the user asks for a workflow. Don't use for a single delegated task (use a subagent) or for legacy workflow files (see migrate-workflows)."
        },
        {
          "name": "swarm",
          "description": "(Preview & Quota Heavy) Run a swarm: several agents working in parallel on one task, each in its own conversation, collaborating through a shared message board. Use when the work splits into pieces that can be done at the same time, or when a second pair of eyes should check the first pair's work."
        }
      ]
    }
  }
}
```

## #131   03:35:15.041 IN  (Zed->agy) REQUEST session/set_config_option id=553db60f-a6eb-4c2e-9253-aa4edc632b3f (207B)

```json
{
  "jsonrpc": "2.0",
  "id": "553db60f-a6eb-4c2e-9253-aa4edc632b3f",
  "method": "session/set_config_option",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "configId": "model",
    "value": "gemini-3.8-flash"
  }
}
```

## #132   03:35:15.043 OUT (agy->Zed) RESPONSE id=553db60f-a6eb-4c2e-9253-aa4edc632b3f [2.3 ms for session/set_config_option] (1148B)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "configOptions": [
      {
        "id": "model",
        "name": "Model",
        "category": "model",
        "type": "select",
        "currentValue": "gemini-3.8-flash",
        "options": [
          {
            "value": "gemini-4-hydrogen",
            "name": "Gemini 4 Hydrogen"
          },
          {
            "value": "gemini-3.8-flash",
            "name": "Gemini 3.8 Flash"
          },
          {
            "value": "claude-sonnet-4-6",
            "name": "Claude Sonnet 4.6 (Thinking)"
          },
          {
            "value": "claude-opus-4-6-thinking",
            "name": "Claude Opus 4.6 (Thinking)"
          },
          {
            "value": "gpt-oss-120b-medium",
            "name": "GPT-OSS 120B (Medium)"
          }
        ]
      },
      {
        "id": "thought_level",
        "name": "Thinking Level",
        "category": "thought_level",
        "type": "select",
        "currentValue": "low",
        "options": [
          {
            "value": "low",
            "name": "Low"
          },
          {
            "value": "medium",
            "name": "Medium"
          },
          {
            "value": "high",
            "name": "High"
          }
        ]
      },
      {
        "id": "mode",
        "name": "Mode",
        "category": "mode",
        "type": "select",
        "currentValue": "plan",
        "options": [
          {
            "value": "default",
            "name": "Default",
            "description": "Ask before edits and commands, per your permission settings."
          },
          {
            "value": "accept-edits",
            "name": "Accept edits",
            "description": "Approve file edits in the workspace without asking."
          },
          {
            "value": "plan",
            "name": "Plan",
            "description": "Plan carefully before executing a task."
          }
        ]
      }
    ]
  },
  "id": "553db60f-a6eb-4c2e-9253-aa4edc632b3f"
}
```

## #133   03:35:15.044 OUT (agy->Zed) NOTIFICATION session/update (config_option_update) (1231B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "config_option_update",
      "configOptions": [
        {
          "id": "model",
          "name": "Model",
          "category": "model",
          "type": "select",
          "currentValue": "gemini-3.8-flash",
          "options": [
            {
              "value": "gemini-4-hydrogen",
              "name": "Gemini 4 Hydrogen"
            },
            {
              "value": "gemini-3.8-flash",
              "name": "Gemini 3.8 Flash"
            },
            {
              "value": "claude-sonnet-4-6",
              "name": "Claude Sonnet 4.6 (Thinking)"
            },
            {
              "value": "claude-opus-4-6-thinking",
              "name": "Claude Opus 4.6 (Thinking)"
            },
            {
              "value": "gpt-oss-120b-medium",
              "name": "GPT-OSS 120B (Medium)"
            }
          ]
        },
        {
          "id": "thought_level",
          "name": "Thinking Level",
          "category": "thought_level",
          "type": "select",
          "currentValue": "low",
          "options": [
            {
              "value": "low",
              "name": "Low"
            },
            {
              "value": "medium",
              "name": "Medium"
            },
            {
              "value": "high",
              "name": "High"
            }
          ]
        },
        {
          "id": "mode",
          "name": "Mode",
          "category": "mode",
          "type": "select",
          "currentValue": "plan",
          "options": [
            {
              "value": "default",
              "name": "Default",
              "description": "Ask before edits and commands, per your permission settings."
            },
            {
              "value": "accept-edits",
              "name": "Accept edits",
              "description": "Approve file edits in the workspace without asking."
            },
            {
              "value": "plan",
              "name": "Plan",
              "description": "Plan carefully before executing a task."
            }
          ]
        }
      ]
    }
  }
}
```

## #134   03:35:15.064 OUT (agy->Zed) NOTIFICATION session/update (available_commands_update) (6392B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "available_commands_update",
      "availableCommands": [
        {
          "name": "goal",
          "description": "Run until the specified goal is completely finished."
        },
        {
          "name": "compact",
          "description": "Compact the conversation now (summarize history to free up the context window)."
        },
        {
          "name": "schedule",
          "description": "Run an instruction on a recurring schedule or as a one-time timer."
        },
        {
          "name": "browser",
          "description": "Invoke a browser agent for web tasks."
        },
        {
          "name": "plan",
          "description": "Plan carefully before executing a task."
        },
        {
          "name": "grill-me",
          "description": "Interview me to align on a plan."
        },
        {
          "name": "learn",
          "description": "Reflect on recent successes or corrections to capture reusable skills or rules."
        },
        {
          "name": "agy-customizations",
          "description": "Comprehensive guide and reference for the Antigravity Customization System. Use to explain how customizations work, their loading priority, discovery mechanisms, and to guide the creation of skills, rules, plugins, hooks, and MCP servers."
        },
        {
          "name": "antigravity-guide",
          "description": "Provides a comprehensive guide, quick reference, and sitemap for Google Antigravity (AGY), including the Antigravity CLI (agy), Antigravity 2.0, Antigravity IDE, Python SDK, slash commands, keybindings, and customizations (skills, rules, MCP, sidecars). Activate this skill when the user asks questions about how to use, configure, or customize Antigravity, AGY, the agy CLI, the Antigravity IDE, or Antigravity 2.0."
        },
        {
          "name": "copywriting",
          "description": "When the user wants to write or rewrite page copy (homepage, landing, pricing, feature), or asks which headline, promise, or message to lead with. Diagnoses the input first (blank brief, real voice, or point edit) and changes only what it calls for. Claims must be supportable; a declined claim names the evidence that would unlock it. No AI tells like 'it's not X, it's Y' or 'no X, no Y, no Z'. For editing, see copy-editing. For emails, see emails. For the offer, see offers."
        },
        {
          "name": "frontend-design",
          "description": "Guidance for distinctive, intentional visual design when building new UI or reshaping an existing one. Helps with aesthetic direction, typography, and making choices that don't read as templated defaults."
        },
        {
          "name": "modern-web-guidance",
          "description": "Search tool for modern web development best practices. MANDATORY: Execute FIRST for all HTML/CSS and clientside JS tasks. Do NOT skip — web APIs evolve rapidly and training weights contain obsolete patterns.\nTrigger immediately for: modals/dialogs/popovers, tables, dark mode, anchor positioning, container queries, view transitions, scroll-driven animations, parallax/reveals, forms, validation, autofill, accessibility, custom selects, scrollbars, CWV (LCP, INP, CLS), content-visibility, fetch priority, image optimization, security, passkeys, HTML sanitization, web components, dates/timezones, built-in AI, WebAssembly, standard HTML/CSS/DOM in frameworks, etc.\nDO NOT trigger for: backend (SQL, ORMs, API routes), infra/scripts (CI/CD, Docker, Actions, Python/Go, Git), or tooling/trivial (Vite, tsconfig, ESLint, tests, copy/renames, 3P docs), etc."
        },
        {
          "name": "ponytail",
          "description": "Forces the laziest solution that actually works, simplest, shortest, most minimal. Channels a senior dev who has seen everything: question whether the task needs to exist at all (YAGNI), reach for the standard library before custom code, native platform features before dependencies, one line before fifty. Supports intensity levels: lite, full (default), ultra. Use whenever the user says \"ponytail\", \"be lazy\", \"lazy mode\", \"simplest solution\", \"minimal solution\", \"yagni\", \"do less\", or \"shortest path\", and whenever they complain about over-engineering, bloat, boilerplate, or unnecessary dependencies.\n"
        },
        {
          "name": "ponytail-audit",
          "description": "Whole-repo audit for over-engineering. Like ponytail-review, but scans the entire codebase instead of a diff: a ranked list of what to delete, simplify, or replace with stdlib/native equivalents. Use when the user says \"audit this codebase\", \"audit for over-engineering\", \"what can I delete from this repo\", \"find bloat\", \"ponytail-audit\", or \"/ponytail-audit\". One-shot report, does not apply fixes."
        },
        {
          "name": "ponytail-debt",
          "description": "Harvest every `ponytail:` comment in the codebase into a debt ledger, so the deliberate shortcuts and deferrals ponytail leaves behind get tracked instead of rotting into \"later means never\". Use when the user says \"ponytail debt\", \"/ponytail-debt\", \"what did ponytail defer\", \"list the shortcuts\", \"ponytail ledger\", or \"what did we mark to do later\". One-shot report, changes nothing."
        },
        {
          "name": "ponytail-help",
          "description": "Quick-reference card for all ponytail modes, skills, and commands. One-shot display, not a persistent mode. Trigger: /ponytail-help, \"ponytail help\", \"what ponytail commands\", \"how do I use ponytail\"."
        },
        {
          "name": "ponytail-review",
          "description": "Code review focused exclusively on over-engineering. Finds what to delete: reinvented standard library, unneeded dependencies, speculative abstractions, dead flexibility. One line per finding: location, what to cut, what replaces it. Use when the user says \"review for over-engineering\", \"what can we delete\", \"is this over-engineered\", \"simplify review\", or invokes /ponytail-review. Complements correctness-focused review, this one only hunts complexity."
        },
        {
          "name": "run-workflow",
          "description": "How to write and run a dynamic workflow script with the `run_workflow` tool: a Python script that orchestrates many agents with `agent`, `parallel`, `pipeline`, and `phase`. Use when a task splits into many independent or staged pieces of agent work (fan out over files, modules, bugs, or review angles, then aggregate), or when the user asks for a workflow. Don't use for a single delegated task (use a subagent) or for legacy workflow files (see migrate-workflows)."
        },
        {
          "name": "swarm",
          "description": "(Preview & Quota Heavy) Run a swarm: several agents working in parallel on one task, each in its own conversation, collaborating through a shared message board. Use when the work splits into pieces that can be done at the same time, or when a second pair of eyes should check the first pair's work."
        }
      ]
    }
  }
}
```

## #135   03:35:17.321 IN  (Zed->agy) REQUEST session/prompt id=1462a0b7-e4e2-4854-bb1f-28bfc791699d (214B)

```json
{
  "jsonrpc": "2.0",
  "id": "1462a0b7-e4e2-4854-bb1f-28bfc791699d",
  "method": "session/prompt",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "prompt": [
      {
        "type": "text",
        "text": "[CASE-12-mode] Reply ACK-12"
      }
    ]
  }
}
```

## #136   03:35:23.331 OUT (agy->Zed) NOTIFICATION session/update (usage_update) (176B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "usage_update",
      "used": 21502,
      "size": 1048576
    }
  }
}
```

## #137   03:35:23.338 OUT (agy->Zed) NOTIFICATION session/update (tool_call) (1946B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "tool_call",
      "toolCallId": "call_16917601123573910948",
      "name": "write_file",
      "args": {
        "ArtifactMetadata": {
          "RequestFeedback": true,
          "Summary": "Implementation plan to acknowledge test case CASE-12-mode by replying with ACK-12.",
          "UserFacing": true
        },
        "Content": "# Implementation Plan - [CASE-12-mode] Reply ACK-12\n\n## Goal Description\nThe objective is to acknowledge test case `[CASE-12-mode]` by providing the exact string response `ACK-12`.\n\n## Proposed Changes\nNo files or repository resources will be modified.\n\n## Verification Plan\n### Automated Tests\nNone required.\n\n### Manual Verification\nConfirm that the response matches the required output: `ACK-12`.\n",
        "Overwrite": true,
        "Path": "/home/shukoi/.gemini/antigravity-cli/brain/24c99bcf-c533-4b62-be15-197a37b1bc86/plan_case_12_mode.md"
      },
      "status": "in_progress",
      "kind": "edit",
      "title": "File ../../../../../../home/shukoi/.gemini/antigravity-cli/brain/24c99bcf-c533-4b62-be15-197a37b1bc86/plan_case_12_mode.md",
      "locations": [
        {
          "path": "/home/shukoi/.gemini/antigravity-cli/brain/24c99bcf-c533-4b62-be15-197a37b1bc86/plan_case_12_mode.md"
        }
      ],
      "rawInput": {
        "ArtifactMetadata": {
          "RequestFeedback": true,
          "Summary": "Implementation plan to acknowledge test case CASE-12-mode by replying with ACK-12.",
          "UserFacing": true
        },
        "Content": "# Implementation Plan - [CASE-12-mode] Reply ACK-12\n\n## Goal Description\nThe objective is to acknowledge test case `[CASE-12-mode]` by providing the exact string response `ACK-12`.\n\n## Proposed Changes\nNo files or repository resources will be modified.\n\n## Verification Plan\n### Automated Tests\nNone required.\n\n### Manual Verification\nConfirm that the response matches the required output: `ACK-12`.\n",
        "Overwrite": true,
        "Path": "/home/shukoi/.gemini/antigravity-cli/brain/24c99bcf-c533-4b62-be15-197a37b1bc86/plan_case_12_mode.md"
      }
    }
  }
}
```

## #138   03:35:23.344 OUT (agy->Zed) NOTIFICATION session/update (tool_call_update) (2531B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "tool_call_update",
      "toolCallId": "call_16917601123573910948",
      "name": "write_file",
      "args": {
        "ArtifactMetadata": {
          "RequestFeedback": true,
          "Summary": "Implementation plan to acknowledge test case CASE-12-mode by replying with ACK-12.",
          "UserFacing": true
        },
        "Content": "# Implementation Plan - [CASE-12-mode] Reply ACK-12\n\n## Goal Description\nThe objective is to acknowledge test case `[CASE-12-mode]` by providing the exact string response `ACK-12`.\n\n## Proposed Changes\nNo files or repository resources will be modified.\n\n## Verification Plan\n### Automated Tests\nNone required.\n\n### Manual Verification\nConfirm that the response matches the required output: `ACK-12`.\n",
        "Overwrite": true,
        "Path": "/home/shukoi/.gemini/antigravity-cli/brain/24c99bcf-c533-4b62-be15-197a37b1bc86/plan_case_12_mode.md"
      },
      "status": "completed",
      "kind": "edit",
      "title": "File ../../../../../../home/shukoi/.gemini/antigravity-cli/brain/24c99bcf-c533-4b62-be15-197a37b1bc86/plan_case_12_mode.md",
      "locations": [
        {
          "path": "/home/shukoi/.gemini/antigravity-cli/brain/24c99bcf-c533-4b62-be15-197a37b1bc86/plan_case_12_mode.md"
        }
      ],
      "rawInput": {
        "ArtifactMetadata": {
          "RequestFeedback": true,
          "Summary": "Implementation plan to acknowledge test case CASE-12-mode by replying with ACK-12.",
          "UserFacing": true
        },
        "Content": "# Implementation Plan - [CASE-12-mode] Reply ACK-12\n\n## Goal Description\nThe objective is to acknowledge test case `[CASE-12-mode]` by providing the exact string response `ACK-12`.\n\n## Proposed Changes\nNo files or repository resources will be modified.\n\n## Verification Plan\n### Automated Tests\nNone required.\n\n### Manual Verification\nConfirm that the response matches the required output: `ACK-12`.\n",
        "Overwrite": true,
        "Path": "/home/shukoi/.gemini/antigravity-cli/brain/24c99bcf-c533-4b62-be15-197a37b1bc86/plan_case_12_mode.md"
      },
      "rawOutput": {},
      "content": [
        {
          "type": "diff",
          "path": "/home/shukoi/.gemini/antigravity-cli/brain/24c99bcf-c533-4b62-be15-197a37b1bc86/plan_case_12_mode.md",
          "newText": "# Implementation Plan - [CASE-12-mode] Reply ACK-12\n\n## Goal Description\nThe objective is to acknowledge test case `[CASE-12-mode]` by providing the exact string response `ACK-12`.\n\n## Proposed Changes\nNo files or repository resources will be modified.\n\n## Verification Plan\n### Automated Tests\nNone required.\n\n### Manual Verification\nConfirm that the response matches the required output: `ACK-12`.\n"
        }
      ]
    }
  }
}
```

## #139   03:35:25.696 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (197B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "I have"
      }
    }
  }
}
```

## #140   03:35:25.697 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (256B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": " created the implementation plan artifact for **[CASE-12-mode]**:"
      }
    }
  }
}
```

## #141   03:35:25.790 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (246B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": " [plan_case_12_mode.md](file:///home/shukoi/.gemini/ant"
      }
    }
  }
}
```

## #142   03:35:25.847 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (228B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "igravity-cli/brain/24c99bcf-c533-4b62"
      }
    }
  }
}
```

## #143   03:35:25.993 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (223B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "-be15-197a37b1bc86/plan_case_12_"
      }
    }
  }
}
```

## #144   03:35:26.199 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (275B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "mode.md).\n\nPlease review the plan and let me know if you would like me to proceed."
      }
    }
  }
}
```

## #145   03:35:26.201 OUT (agy->Zed) NOTIFICATION session/update (usage_update) (176B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "usage_update",
      "used": 21689,
      "size": 1048576
    }
  }
}
```

## #146   03:35:26.211 OUT (agy->Zed) RESPONSE id=1462a0b7-e4e2-4854-bb1f-28bfc791699d [8889.8 ms for session/prompt] (231B)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "stopReason": "end_turn",
    "usage": {
      "inputTokens": 23623,
      "outputTokens": 332,
      "cachedReadTokens": 19236,
      "cachedWriteTokens": 0,
      "thoughtTokens": 0,
      "totalTokens": 43191
    }
  },
  "id": "1462a0b7-e4e2-4854-bb1f-28bfc791699d"
}
```

## #147   03:39:27.020 IN  (Zed->agy) REQUEST session/set_config_option id=de8efea1-764a-4506-b524-522946a5c72a (203B)

```json
{
  "jsonrpc": "2.0",
  "id": "de8efea1-764a-4506-b524-522946a5c72a",
  "method": "session/set_config_option",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "configId": "thought_level",
    "value": "high"
  }
}
```

## #148   03:39:27.022 OUT (agy->Zed) RESPONSE id=de8efea1-764a-4506-b524-522946a5c72a [2.1 ms for session/set_config_option] (1149B)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "configOptions": [
      {
        "id": "model",
        "name": "Model",
        "category": "model",
        "type": "select",
        "currentValue": "gemini-3.8-flash",
        "options": [
          {
            "value": "gemini-4-hydrogen",
            "name": "Gemini 4 Hydrogen"
          },
          {
            "value": "gemini-3.8-flash",
            "name": "Gemini 3.8 Flash"
          },
          {
            "value": "claude-sonnet-4-6",
            "name": "Claude Sonnet 4.6 (Thinking)"
          },
          {
            "value": "claude-opus-4-6-thinking",
            "name": "Claude Opus 4.6 (Thinking)"
          },
          {
            "value": "gpt-oss-120b-medium",
            "name": "GPT-OSS 120B (Medium)"
          }
        ]
      },
      {
        "id": "thought_level",
        "name": "Thinking Level",
        "category": "thought_level",
        "type": "select",
        "currentValue": "high",
        "options": [
          {
            "value": "low",
            "name": "Low"
          },
          {
            "value": "medium",
            "name": "Medium"
          },
          {
            "value": "high",
            "name": "High"
          }
        ]
      },
      {
        "id": "mode",
        "name": "Mode",
        "category": "mode",
        "type": "select",
        "currentValue": "plan",
        "options": [
          {
            "value": "default",
            "name": "Default",
            "description": "Ask before edits and commands, per your permission settings."
          },
          {
            "value": "accept-edits",
            "name": "Accept edits",
            "description": "Approve file edits in the workspace without asking."
          },
          {
            "value": "plan",
            "name": "Plan",
            "description": "Plan carefully before executing a task."
          }
        ]
      }
    ]
  },
  "id": "de8efea1-764a-4506-b524-522946a5c72a"
}
```

## #149   03:39:27.022 OUT (agy->Zed) NOTIFICATION session/update (config_option_update) (1232B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "config_option_update",
      "configOptions": [
        {
          "id": "model",
          "name": "Model",
          "category": "model",
          "type": "select",
          "currentValue": "gemini-3.8-flash",
          "options": [
            {
              "value": "gemini-4-hydrogen",
              "name": "Gemini 4 Hydrogen"
            },
            {
              "value": "gemini-3.8-flash",
              "name": "Gemini 3.8 Flash"
            },
            {
              "value": "claude-sonnet-4-6",
              "name": "Claude Sonnet 4.6 (Thinking)"
            },
            {
              "value": "claude-opus-4-6-thinking",
              "name": "Claude Opus 4.6 (Thinking)"
            },
            {
              "value": "gpt-oss-120b-medium",
              "name": "GPT-OSS 120B (Medium)"
            }
          ]
        },
        {
          "id": "thought_level",
          "name": "Thinking Level",
          "category": "thought_level",
          "type": "select",
          "currentValue": "high",
          "options": [
            {
              "value": "low",
              "name": "Low"
            },
            {
              "value": "medium",
              "name": "Medium"
            },
            {
              "value": "high",
              "name": "High"
            }
          ]
        },
        {
          "id": "mode",
          "name": "Mode",
          "category": "mode",
          "type": "select",
          "currentValue": "plan",
          "options": [
            {
              "value": "default",
              "name": "Default",
              "description": "Ask before edits and commands, per your permission settings."
            },
            {
              "value": "accept-edits",
              "name": "Accept edits",
              "description": "Approve file edits in the workspace without asking."
            },
            {
              "value": "plan",
              "name": "Plan",
              "description": "Plan carefully before executing a task."
            }
          ]
        }
      ]
    }
  }
}
```

## #150   03:39:27.036 OUT (agy->Zed) NOTIFICATION session/update (available_commands_update) (6392B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "available_commands_update",
      "availableCommands": [
        {
          "name": "goal",
          "description": "Run until the specified goal is completely finished."
        },
        {
          "name": "compact",
          "description": "Compact the conversation now (summarize history to free up the context window)."
        },
        {
          "name": "schedule",
          "description": "Run an instruction on a recurring schedule or as a one-time timer."
        },
        {
          "name": "browser",
          "description": "Invoke a browser agent for web tasks."
        },
        {
          "name": "plan",
          "description": "Plan carefully before executing a task."
        },
        {
          "name": "grill-me",
          "description": "Interview me to align on a plan."
        },
        {
          "name": "learn",
          "description": "Reflect on recent successes or corrections to capture reusable skills or rules."
        },
        {
          "name": "agy-customizations",
          "description": "Comprehensive guide and reference for the Antigravity Customization System. Use to explain how customizations work, their loading priority, discovery mechanisms, and to guide the creation of skills, rules, plugins, hooks, and MCP servers."
        },
        {
          "name": "antigravity-guide",
          "description": "Provides a comprehensive guide, quick reference, and sitemap for Google Antigravity (AGY), including the Antigravity CLI (agy), Antigravity 2.0, Antigravity IDE, Python SDK, slash commands, keybindings, and customizations (skills, rules, MCP, sidecars). Activate this skill when the user asks questions about how to use, configure, or customize Antigravity, AGY, the agy CLI, the Antigravity IDE, or Antigravity 2.0."
        },
        {
          "name": "copywriting",
          "description": "When the user wants to write or rewrite page copy (homepage, landing, pricing, feature), or asks which headline, promise, or message to lead with. Diagnoses the input first (blank brief, real voice, or point edit) and changes only what it calls for. Claims must be supportable; a declined claim names the evidence that would unlock it. No AI tells like 'it's not X, it's Y' or 'no X, no Y, no Z'. For editing, see copy-editing. For emails, see emails. For the offer, see offers."
        },
        {
          "name": "frontend-design",
          "description": "Guidance for distinctive, intentional visual design when building new UI or reshaping an existing one. Helps with aesthetic direction, typography, and making choices that don't read as templated defaults."
        },
        {
          "name": "modern-web-guidance",
          "description": "Search tool for modern web development best practices. MANDATORY: Execute FIRST for all HTML/CSS and clientside JS tasks. Do NOT skip — web APIs evolve rapidly and training weights contain obsolete patterns.\nTrigger immediately for: modals/dialogs/popovers, tables, dark mode, anchor positioning, container queries, view transitions, scroll-driven animations, parallax/reveals, forms, validation, autofill, accessibility, custom selects, scrollbars, CWV (LCP, INP, CLS), content-visibility, fetch priority, image optimization, security, passkeys, HTML sanitization, web components, dates/timezones, built-in AI, WebAssembly, standard HTML/CSS/DOM in frameworks, etc.\nDO NOT trigger for: backend (SQL, ORMs, API routes), infra/scripts (CI/CD, Docker, Actions, Python/Go, Git), or tooling/trivial (Vite, tsconfig, ESLint, tests, copy/renames, 3P docs), etc."
        },
        {
          "name": "ponytail",
          "description": "Forces the laziest solution that actually works, simplest, shortest, most minimal. Channels a senior dev who has seen everything: question whether the task needs to exist at all (YAGNI), reach for the standard library before custom code, native platform features before dependencies, one line before fifty. Supports intensity levels: lite, full (default), ultra. Use whenever the user says \"ponytail\", \"be lazy\", \"lazy mode\", \"simplest solution\", \"minimal solution\", \"yagni\", \"do less\", or \"shortest path\", and whenever they complain about over-engineering, bloat, boilerplate, or unnecessary dependencies.\n"
        },
        {
          "name": "ponytail-audit",
          "description": "Whole-repo audit for over-engineering. Like ponytail-review, but scans the entire codebase instead of a diff: a ranked list of what to delete, simplify, or replace with stdlib/native equivalents. Use when the user says \"audit this codebase\", \"audit for over-engineering\", \"what can I delete from this repo\", \"find bloat\", \"ponytail-audit\", or \"/ponytail-audit\". One-shot report, does not apply fixes."
        },
        {
          "name": "ponytail-debt",
          "description": "Harvest every `ponytail:` comment in the codebase into a debt ledger, so the deliberate shortcuts and deferrals ponytail leaves behind get tracked instead of rotting into \"later means never\". Use when the user says \"ponytail debt\", \"/ponytail-debt\", \"what did ponytail defer\", \"list the shortcuts\", \"ponytail ledger\", or \"what did we mark to do later\". One-shot report, changes nothing."
        },
        {
          "name": "ponytail-help",
          "description": "Quick-reference card for all ponytail modes, skills, and commands. One-shot display, not a persistent mode. Trigger: /ponytail-help, \"ponytail help\", \"what ponytail commands\", \"how do I use ponytail\"."
        },
        {
          "name": "ponytail-review",
          "description": "Code review focused exclusively on over-engineering. Finds what to delete: reinvented standard library, unneeded dependencies, speculative abstractions, dead flexibility. One line per finding: location, what to cut, what replaces it. Use when the user says \"review for over-engineering\", \"what can we delete\", \"is this over-engineered\", \"simplify review\", or invokes /ponytail-review. Complements correctness-focused review, this one only hunts complexity."
        },
        {
          "name": "run-workflow",
          "description": "How to write and run a dynamic workflow script with the `run_workflow` tool: a Python script that orchestrates many agents with `agent`, `parallel`, `pipeline`, and `phase`. Use when a task splits into many independent or staged pieces of agent work (fan out over files, modules, bugs, or review angles, then aggregate), or when the user asks for a workflow. Don't use for a single delegated task (use a subagent) or for legacy workflow files (see migrate-workflows)."
        },
        {
          "name": "swarm",
          "description": "(Preview & Quota Heavy) Run a swarm: several agents working in parallel on one task, each in its own conversation, collaborating through a shared message board. Use when the work splits into pieces that can be done at the same time, or when a second pair of eyes should check the first pair's work."
        }
      ]
    }
  }
}
```

## #151   03:40:36.504 IN  (Zed->agy) REQUEST session/prompt id=fe27b7b2-4366-463d-a5da-ea31e9f9d36a (256B)

```json
{
  "jsonrpc": "2.0",
  "id": "fe27b7b2-4366-463d-a5da-ea31e9f9d36a",
  "method": "session/prompt",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "prompt": [
      {
        "type": "text",
        "text": "[CASE-13-thought] Solve 17*23 step by step, anda wajib berfikir keras"
      }
    ]
  }
}
```

## #152   03:40:44.159 OUT (agy->Zed) NOTIFICATION session/update (agent_thought_chunk) (546B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_thought_chunk",
      "content": {
        "type": "text",
        "text": "The task requires a rigorous, step-by-step multiplication of 17 by 23 under an intensive reasoning framework. Initial approach points toward breaking the calculation down via standard distributive expansion rather than immediate mental estimation to ensure absolute accuracy. Proceeding to split 23 into 20 and 3 before computing the partial products.\n\n"
      }
    }
  }
}
```

## #153   03:40:46.820 OUT (agy->Zed) NOTIFICATION session/update (agent_thought_chunk) (400B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_thought_chunk",
      "content": {
        "type": "text",
        "text": "Computing partial products yields $17 \\times 20 = 340$ and $17 \\times 3 = 51$, summing to 391. Cross-checking via difference of squares yields $20^2 - 3^2 = 400 - 9 = 391$, confirming both methods align.\n\n"
      }
    }
  }
}
```

## #154   03:40:52.341 OUT (agy->Zed) NOTIFICATION session/update (usage_update) (176B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "usage_update",
      "used": 24067,
      "size": 1048576
    }
  }
}
```

## #155   03:40:52.347 OUT (agy->Zed) NOTIFICATION session/update (tool_call) (3901B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "tool_call",
      "toolCallId": "call_7917877831877999444",
      "name": "write_file",
      "args": {
        "ArtifactMetadata": {
          "RequestFeedback": true,
          "Summary": "Implementation plan for computing 17 * 23 step-by-step using multiple mathematical and verification methods.",
          "UserFacing": true
        },
        "Content": "# Implementation Plan - [CASE-13-thought] Solve 17 * 23 Step by Step\n\n## Goal Description\nPerform an in-depth, rigorous step-by-step mathematical calculation of the product $17 \\times 23$ using multiple computational approaches (algebraic, distributive, columnar, and parity/modulo checking) to guarantee deterministic ground truth.\n\n## Proposed Strategy & Methods\n\n### 1. Algebraic Difference of Squares\n- Identify the midpoint: $\\frac{17 + 23}{2} = 20$.\n- Express factors as offsets from midpoint: $(20 - 3) \\times (20 + 3)$.\n- Apply identity $(a - b)(a + b) = a^2 - b^2$:\n  $$20^2 - 3^2 = 400 - 9 = 391$$\n\n### 2. Distributive Expansion\n- Decompose $23$ into $(20 + 3)$:\n  $$17 \\times (20 + 3) = (17 \\times 20) + (17 \\times 3)$$\n  - Term 1: $17 \\times 20 = 340$\n  - Term 2: $17 \\times 3 = 51$\n  - Sum: $340 + 51 = 391$\n\n### 3. Verification & Digital Root (Casting Out Nines)\n- Digital root of $17$: $1 + 7 = 8$\n- Digital root of $23$: $2 + 3 = 5$\n- Product root: $8 \\times 5 = 40 \\implies 4 + 0 = 4$\n- Digital root of $391$: $3 + 9 + 1 = 13 \\implies 1 + 3 = 4$ (Matches)\n- Modulo 10 check: $(17 \\pmod{10} \\times 23 \\pmod{10}) = (7 \\times 3) \\pmod{10} = 21 \\pmod{10} = 1 \\equiv 391 \\pmod{10}$ (Matches)\n\n## Verification Plan\n- Multi-method consensus: All analytical branches must yield exactly $391$.\n",
        "Overwrite": true,
        "Path": "/home/shukoi/.gemini/antigravity-cli/brain/24c99bcf-c533-4b62-be15-197a37b1bc86/plan_case_13_thought.md"
      },
      "status": "in_progress",
      "kind": "edit",
      "title": "File ../../../../../../home/shukoi/.gemini/antigravity-cli/brain/24c99bcf-c533-4b62-be15-197a37b1bc86/plan_case_13_thought.md",
      "locations": [
        {
          "path": "/home/shukoi/.gemini/antigravity-cli/brain/24c99bcf-c533-4b62-be15-197a37b1bc86/plan_case_13_thought.md"
        }
      ],
      "rawInput": {
        "ArtifactMetadata": {
          "RequestFeedback": true,
          "Summary": "Implementation plan for computing 17 * 23 step-by-step using multiple mathematical and verification methods.",
          "UserFacing": true
        },
        "Content": "# Implementation Plan - [CASE-13-thought] Solve 17 * 23 Step by Step\n\n## Goal Description\nPerform an in-depth, rigorous step-by-step mathematical calculation of the product $17 \\times 23$ using multiple computational approaches (algebraic, distributive, columnar, and parity/modulo checking) to guarantee deterministic ground truth.\n\n## Proposed Strategy & Methods\n\n### 1. Algebraic Difference of Squares\n- Identify the midpoint: $\\frac{17 + 23}{2} = 20$.\n- Express factors as offsets from midpoint: $(20 - 3) \\times (20 + 3)$.\n- Apply identity $(a - b)(a + b) = a^2 - b^2$:\n  $$20^2 - 3^2 = 400 - 9 = 391$$\n\n### 2. Distributive Expansion\n- Decompose $23$ into $(20 + 3)$:\n  $$17 \\times (20 + 3) = (17 \\times 20) + (17 \\times 3)$$\n  - Term 1: $17 \\times 20 = 340$\n  - Term 2: $17 \\times 3 = 51$\n  - Sum: $340 + 51 = 391$\n\n### 3. Verification & Digital Root (Casting Out Nines)\n- Digital root of $17$: $1 + 7 = 8$\n- Digital root of $23$: $2 + 3 = 5$\n- Product root: $8 \\times 5 = 40 \\implies 4 + 0 = 4$\n- Digital root of $391$: $3 + 9 + 1 = 13 \\implies 1 + 3 = 4$ (Matches)\n- Modulo 10 check: $(17 \\pmod{10} \\times 23 \\pmod{10}) = (7 \\times 3) \\pmod{10} = 21 \\pmod{10} = 1 \\equiv 391 \\pmod{10}$ (Matches)\n\n## Verification Plan\n- Multi-method consensus: All analytical branches must yield exactly $391$.\n",
        "Overwrite": true,
        "Path": "/home/shukoi/.gemini/antigravity-cli/brain/24c99bcf-c533-4b62-be15-197a37b1bc86/plan_case_13_thought.md"
      }
    }
  }
}
```

## #156   03:40:52.349 OUT (agy->Zed) NOTIFICATION session/update (tool_call_update) (5435B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "tool_call_update",
      "toolCallId": "call_7917877831877999444",
      "name": "write_file",
      "args": {
        "ArtifactMetadata": {
          "RequestFeedback": true,
          "Summary": "Implementation plan for computing 17 * 23 step-by-step using multiple mathematical and verification methods.",
          "UserFacing": true
        },
        "Content": "# Implementation Plan - [CASE-13-thought] Solve 17 * 23 Step by Step\n\n## Goal Description\nPerform an in-depth, rigorous step-by-step mathematical calculation of the product $17 \\times 23$ using multiple computational approaches (algebraic, distributive, columnar, and parity/modulo checking) to guarantee deterministic ground truth.\n\n## Proposed Strategy & Methods\n\n### 1. Algebraic Difference of Squares\n- Identify the midpoint: $\\frac{17 + 23}{2} = 20$.\n- Express factors as offsets from midpoint: $(20 - 3) \\times (20 + 3)$.\n- Apply identity $(a - b)(a + b) = a^2 - b^2$:\n  $$20^2 - 3^2 = 400 - 9 = 391$$\n\n### 2. Distributive Expansion\n- Decompose $23$ into $(20 + 3)$:\n  $$17 \\times (20 + 3) = (17 \\times 20) + (17 \\times 3)$$\n  - Term 1: $17 \\times 20 = 340$\n  - Term 2: $17 \\times 3 = 51$\n  - Sum: $340 + 51 = 391$\n\n### 3. Verification & Digital Root (Casting Out Nines)\n- Digital root of $17$: $1 + 7 = 8$\n- Digital root of $23$: $2 + 3 = 5$\n- Product root: $8 \\times 5 = 40 \\implies 4 + 0 = 4$\n- Digital root of $391$: $3 + 9 + 1 = 13 \\implies 1 + 3 = 4$ (Matches)\n- Modulo 10 check: $(17 \\pmod{10} \\times 23 \\pmod{10}) = (7 \\times 3) \\pmod{10} = 21 \\pmod{10} = 1 \\equiv 391 \\pmod{10}$ (Matches)\n\n## Verification Plan\n- Multi-method consensus: All analytical branches must yield exactly $391$.\n",
        "Overwrite": true,
        "Path": "/home/shukoi/.gemini/antigravity-cli/brain/24c99bcf-c533-4b62-be15-197a37b1bc86/plan_case_13_thought.md"
      },
      "status": "completed",
      "kind": "edit",
      "title": "File ../../../../../../home/shukoi/.gemini/antigravity-cli/brain/24c99bcf-c533-4b62-be15-197a37b1bc86/plan_case_13_thought.md",
      "locations": [
        {
          "path": "/home/shukoi/.gemini/antigravity-cli/brain/24c99bcf-c533-4b62-be15-197a37b1bc86/plan_case_13_thought.md"
        }
      ],
      "rawInput": {
        "ArtifactMetadata": {
          "RequestFeedback": true,
          "Summary": "Implementation plan for computing 17 * 23 step-by-step using multiple mathematical and verification methods.",
          "UserFacing": true
        },
        "Content": "# Implementation Plan - [CASE-13-thought] Solve 17 * 23 Step by Step\n\n## Goal Description\nPerform an in-depth, rigorous step-by-step mathematical calculation of the product $17 \\times 23$ using multiple computational approaches (algebraic, distributive, columnar, and parity/modulo checking) to guarantee deterministic ground truth.\n\n## Proposed Strategy & Methods\n\n### 1. Algebraic Difference of Squares\n- Identify the midpoint: $\\frac{17 + 23}{2} = 20$.\n- Express factors as offsets from midpoint: $(20 - 3) \\times (20 + 3)$.\n- Apply identity $(a - b)(a + b) = a^2 - b^2$:\n  $$20^2 - 3^2 = 400 - 9 = 391$$\n\n### 2. Distributive Expansion\n- Decompose $23$ into $(20 + 3)$:\n  $$17 \\times (20 + 3) = (17 \\times 20) + (17 \\times 3)$$\n  - Term 1: $17 \\times 20 = 340$\n  - Term 2: $17 \\times 3 = 51$\n  - Sum: $340 + 51 = 391$\n\n### 3. Verification & Digital Root (Casting Out Nines)\n- Digital root of $17$: $1 + 7 = 8$\n- Digital root of $23$: $2 + 3 = 5$\n- Product root: $8 \\times 5 = 40 \\implies 4 + 0 = 4$\n- Digital root of $391$: $3 + 9 + 1 = 13 \\implies 1 + 3 = 4$ (Matches)\n- Modulo 10 check: $(17 \\pmod{10} \\times 23 \\pmod{10}) = (7 \\times 3) \\pmod{10} = 21 \\pmod{10} = 1 \\equiv 391 \\pmod{10}$ (Matches)\n\n## Verification Plan\n- Multi-method consensus: All analytical branches must yield exactly $391$.\n",
        "Overwrite": true,
        "Path": "/home/shukoi/.gemini/antigravity-cli/brain/24c99bcf-c533-4b62-be15-197a37b1bc86/plan_case_13_thought.md"
      },
      "rawOutput": {},
      "content": [
        {
          "type": "diff",
          "path": "/home/shukoi/.gemini/antigravity-cli/brain/24c99bcf-c533-4b62-be15-197a37b1bc86/plan_case_13_thought.md",
          "newText": "# Implementation Plan - [CASE-13-thought] Solve 17 * 23 Step by Step\n\n## Goal Description\nPerform an in-depth, rigorous step-by-step mathematical calculation of the product $17 \\times 23$ using multiple computational approaches (algebraic, distributive, columnar, and parity/modulo checking) to guarantee deterministic ground truth.\n\n## Proposed Strategy & Methods\n\n### 1. Algebraic Difference of Squares\n- Identify the midpoint: $\\frac{17 + 23}{2} = 20$.\n- Express factors as offsets from midpoint: $(20 - 3) \\times (20 + 3)$.\n- Apply identity $(a - b)(a + b) = a^2 - b^2$:\n  $$20^2 - 3^2 = 400 - 9 = 391$$\n\n### 2. Distributive Expansion\n- Decompose $23$ into $(20 + 3)$:\n  $$17 \\times (20 + 3) = (17 \\times 20) + (17 \\times 3)$$\n  - Term 1: $17 \\times 20 = 340$\n  - Term 2: $17 \\times 3 = 51$\n  - Sum: $340 + 51 = 391$\n\n### 3. Verification & Digital Root (Casting Out Nines)\n- Digital root of $17$: $1 + 7 = 8$\n- Digital root of $23$: $2 + 3 = 5$\n- Product root: $8 \\times 5 = 40 \\implies 4 + 0 = 4$\n- Digital root of $391$: $3 + 9 + 1 = 13 \\implies 1 + 3 = 4$ (Matches)\n- Modulo 10 check: $(17 \\pmod{10} \\times 23 \\pmod{10}) = (7 \\times 3) \\pmod{10} = 21 \\pmod{10} = 1 \\equiv 391 \\pmod{10}$ (Matches)\n\n## Verification Plan\n- Multi-method consensus: All analytical branches must yield exactly $391$.\n"
        }
      ]
    }
  }
}
```

## #157   03:40:56.122 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (252B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "I have generated the implementation plan artifact for **[CASE"
      }
    }
  }
}
```

## #158   03:40:56.122 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (248B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "-13-thought]**: [plan_case_13_thought.md](file:///home/sh"
      }
    }
  }
}
```

## #159   03:40:56.227 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (237B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "ukoi/.gemini/antigravity-cli/brain/24c99bcf-c5"
      }
    }
  }
}
```

## #160   03:40:56.407 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (222B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "33-4b62-be15-197a37b1bc86/plan_"
      }
    }
  }
}
```

## #161   03:40:56.568 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (300B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "case_13_thought.md).\n\nPlease review the plan and confirm if you would like me to proceed with the execution"
      }
    }
  }
}
```

## #162   03:40:56.623 OUT (agy->Zed) NOTIFICATION session/update (agent_message_chunk) (192B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "agent_message_chunk",
      "content": {
        "type": "text",
        "text": "."
      }
    }
  }
}
```

## #163   03:40:56.665 OUT (agy->Zed) NOTIFICATION session/update (usage_update) (176B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "usage_update",
      "used": 24345,
      "size": 1048576
    }
  }
}
```

## #164   03:40:56.678 OUT (agy->Zed) RESPONSE id=fe27b7b2-4366-463d-a5da-ea31e9f9d36a [20174.3 ms for session/prompt] (234B)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "stopReason": "end_turn",
    "usage": {
      "inputTokens": 25112,
      "outputTokens": 1613,
      "cachedReadTokens": 21687,
      "cachedWriteTokens": 0,
      "thoughtTokens": 861,
      "totalTokens": 48412
    }
  },
  "id": "fe27b7b2-4366-463d-a5da-ea31e9f9d36a"
}
```

## #165   03:41:50.361 IN  (Zed->agy) REQUEST session/set_config_option id=0dee889e-66a7-499c-b9f1-c349374dd178 (202B)

```json
{
  "jsonrpc": "2.0",
  "id": "0dee889e-66a7-499c-b9f1-c349374dd178",
  "method": "session/set_config_option",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "configId": "thought_level",
    "value": "low"
  }
}
```

## #166   03:41:50.364 OUT (agy->Zed) RESPONSE id=0dee889e-66a7-499c-b9f1-c349374dd178 [2.3 ms for session/set_config_option] (1148B)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "configOptions": [
      {
        "id": "model",
        "name": "Model",
        "category": "model",
        "type": "select",
        "currentValue": "gemini-3.8-flash",
        "options": [
          {
            "value": "gemini-4-hydrogen",
            "name": "Gemini 4 Hydrogen"
          },
          {
            "value": "gemini-3.8-flash",
            "name": "Gemini 3.8 Flash"
          },
          {
            "value": "claude-sonnet-4-6",
            "name": "Claude Sonnet 4.6 (Thinking)"
          },
          {
            "value": "claude-opus-4-6-thinking",
            "name": "Claude Opus 4.6 (Thinking)"
          },
          {
            "value": "gpt-oss-120b-medium",
            "name": "GPT-OSS 120B (Medium)"
          }
        ]
      },
      {
        "id": "thought_level",
        "name": "Thinking Level",
        "category": "thought_level",
        "type": "select",
        "currentValue": "low",
        "options": [
          {
            "value": "low",
            "name": "Low"
          },
          {
            "value": "medium",
            "name": "Medium"
          },
          {
            "value": "high",
            "name": "High"
          }
        ]
      },
      {
        "id": "mode",
        "name": "Mode",
        "category": "mode",
        "type": "select",
        "currentValue": "plan",
        "options": [
          {
            "value": "default",
            "name": "Default",
            "description": "Ask before edits and commands, per your permission settings."
          },
          {
            "value": "accept-edits",
            "name": "Accept edits",
            "description": "Approve file edits in the workspace without asking."
          },
          {
            "value": "plan",
            "name": "Plan",
            "description": "Plan carefully before executing a task."
          }
        ]
      }
    ]
  },
  "id": "0dee889e-66a7-499c-b9f1-c349374dd178"
}
```

## #167   03:41:50.365 OUT (agy->Zed) NOTIFICATION session/update (config_option_update) (1231B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "config_option_update",
      "configOptions": [
        {
          "id": "model",
          "name": "Model",
          "category": "model",
          "type": "select",
          "currentValue": "gemini-3.8-flash",
          "options": [
            {
              "value": "gemini-4-hydrogen",
              "name": "Gemini 4 Hydrogen"
            },
            {
              "value": "gemini-3.8-flash",
              "name": "Gemini 3.8 Flash"
            },
            {
              "value": "claude-sonnet-4-6",
              "name": "Claude Sonnet 4.6 (Thinking)"
            },
            {
              "value": "claude-opus-4-6-thinking",
              "name": "Claude Opus 4.6 (Thinking)"
            },
            {
              "value": "gpt-oss-120b-medium",
              "name": "GPT-OSS 120B (Medium)"
            }
          ]
        },
        {
          "id": "thought_level",
          "name": "Thinking Level",
          "category": "thought_level",
          "type": "select",
          "currentValue": "low",
          "options": [
            {
              "value": "low",
              "name": "Low"
            },
            {
              "value": "medium",
              "name": "Medium"
            },
            {
              "value": "high",
              "name": "High"
            }
          ]
        },
        {
          "id": "mode",
          "name": "Mode",
          "category": "mode",
          "type": "select",
          "currentValue": "plan",
          "options": [
            {
              "value": "default",
              "name": "Default",
              "description": "Ask before edits and commands, per your permission settings."
            },
            {
              "value": "accept-edits",
              "name": "Accept edits",
              "description": "Approve file edits in the workspace without asking."
            },
            {
              "value": "plan",
              "name": "Plan",
              "description": "Plan carefully before executing a task."
            }
          ]
        }
      ]
    }
  }
}
```

## #168   03:41:50.386 OUT (agy->Zed) NOTIFICATION session/update (available_commands_update) (6392B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "available_commands_update",
      "availableCommands": [
        {
          "name": "goal",
          "description": "Run until the specified goal is completely finished."
        },
        {
          "name": "compact",
          "description": "Compact the conversation now (summarize history to free up the context window)."
        },
        {
          "name": "schedule",
          "description": "Run an instruction on a recurring schedule or as a one-time timer."
        },
        {
          "name": "browser",
          "description": "Invoke a browser agent for web tasks."
        },
        {
          "name": "plan",
          "description": "Plan carefully before executing a task."
        },
        {
          "name": "grill-me",
          "description": "Interview me to align on a plan."
        },
        {
          "name": "learn",
          "description": "Reflect on recent successes or corrections to capture reusable skills or rules."
        },
        {
          "name": "agy-customizations",
          "description": "Comprehensive guide and reference for the Antigravity Customization System. Use to explain how customizations work, their loading priority, discovery mechanisms, and to guide the creation of skills, rules, plugins, hooks, and MCP servers."
        },
        {
          "name": "antigravity-guide",
          "description": "Provides a comprehensive guide, quick reference, and sitemap for Google Antigravity (AGY), including the Antigravity CLI (agy), Antigravity 2.0, Antigravity IDE, Python SDK, slash commands, keybindings, and customizations (skills, rules, MCP, sidecars). Activate this skill when the user asks questions about how to use, configure, or customize Antigravity, AGY, the agy CLI, the Antigravity IDE, or Antigravity 2.0."
        },
        {
          "name": "copywriting",
          "description": "When the user wants to write or rewrite page copy (homepage, landing, pricing, feature), or asks which headline, promise, or message to lead with. Diagnoses the input first (blank brief, real voice, or point edit) and changes only what it calls for. Claims must be supportable; a declined claim names the evidence that would unlock it. No AI tells like 'it's not X, it's Y' or 'no X, no Y, no Z'. For editing, see copy-editing. For emails, see emails. For the offer, see offers."
        },
        {
          "name": "frontend-design",
          "description": "Guidance for distinctive, intentional visual design when building new UI or reshaping an existing one. Helps with aesthetic direction, typography, and making choices that don't read as templated defaults."
        },
        {
          "name": "modern-web-guidance",
          "description": "Search tool for modern web development best practices. MANDATORY: Execute FIRST for all HTML/CSS and clientside JS tasks. Do NOT skip — web APIs evolve rapidly and training weights contain obsolete patterns.\nTrigger immediately for: modals/dialogs/popovers, tables, dark mode, anchor positioning, container queries, view transitions, scroll-driven animations, parallax/reveals, forms, validation, autofill, accessibility, custom selects, scrollbars, CWV (LCP, INP, CLS), content-visibility, fetch priority, image optimization, security, passkeys, HTML sanitization, web components, dates/timezones, built-in AI, WebAssembly, standard HTML/CSS/DOM in frameworks, etc.\nDO NOT trigger for: backend (SQL, ORMs, API routes), infra/scripts (CI/CD, Docker, Actions, Python/Go, Git), or tooling/trivial (Vite, tsconfig, ESLint, tests, copy/renames, 3P docs), etc."
        },
        {
          "name": "ponytail",
          "description": "Forces the laziest solution that actually works, simplest, shortest, most minimal. Channels a senior dev who has seen everything: question whether the task needs to exist at all (YAGNI), reach for the standard library before custom code, native platform features before dependencies, one line before fifty. Supports intensity levels: lite, full (default), ultra. Use whenever the user says \"ponytail\", \"be lazy\", \"lazy mode\", \"simplest solution\", \"minimal solution\", \"yagni\", \"do less\", or \"shortest path\", and whenever they complain about over-engineering, bloat, boilerplate, or unnecessary dependencies.\n"
        },
        {
          "name": "ponytail-audit",
          "description": "Whole-repo audit for over-engineering. Like ponytail-review, but scans the entire codebase instead of a diff: a ranked list of what to delete, simplify, or replace with stdlib/native equivalents. Use when the user says \"audit this codebase\", \"audit for over-engineering\", \"what can I delete from this repo\", \"find bloat\", \"ponytail-audit\", or \"/ponytail-audit\". One-shot report, does not apply fixes."
        },
        {
          "name": "ponytail-debt",
          "description": "Harvest every `ponytail:` comment in the codebase into a debt ledger, so the deliberate shortcuts and deferrals ponytail leaves behind get tracked instead of rotting into \"later means never\". Use when the user says \"ponytail debt\", \"/ponytail-debt\", \"what did ponytail defer\", \"list the shortcuts\", \"ponytail ledger\", or \"what did we mark to do later\". One-shot report, changes nothing."
        },
        {
          "name": "ponytail-help",
          "description": "Quick-reference card for all ponytail modes, skills, and commands. One-shot display, not a persistent mode. Trigger: /ponytail-help, \"ponytail help\", \"what ponytail commands\", \"how do I use ponytail\"."
        },
        {
          "name": "ponytail-review",
          "description": "Code review focused exclusively on over-engineering. Finds what to delete: reinvented standard library, unneeded dependencies, speculative abstractions, dead flexibility. One line per finding: location, what to cut, what replaces it. Use when the user says \"review for over-engineering\", \"what can we delete\", \"is this over-engineered\", \"simplify review\", or invokes /ponytail-review. Complements correctness-focused review, this one only hunts complexity."
        },
        {
          "name": "run-workflow",
          "description": "How to write and run a dynamic workflow script with the `run_workflow` tool: a Python script that orchestrates many agents with `agent`, `parallel`, `pipeline`, and `phase`. Use when a task splits into many independent or staged pieces of agent work (fan out over files, modules, bugs, or review angles, then aggregate), or when the user asks for a workflow. Don't use for a single delegated task (use a subagent) or for legacy workflow files (see migrate-workflows)."
        },
        {
          "name": "swarm",
          "description": "(Preview & Quota Heavy) Run a swarm: several agents working in parallel on one task, each in its own conversation, collaborating through a shared message board. Use when the work splits into pieces that can be done at the same time, or when a second pair of eyes should check the first pair's work."
        }
      ]
    }
  }
}
```

## #169   03:41:58.473 IN  (Zed->agy) REQUEST session/set_config_option id=2454875b-93aa-4293-9f2d-5a21af7724fa (197B)

```json
{
  "jsonrpc": "2.0",
  "id": "2454875b-93aa-4293-9f2d-5a21af7724fa",
  "method": "session/set_config_option",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "configId": "mode",
    "value": "default"
  }
}
```

## #170   03:41:58.475 OUT (agy->Zed) RESPONSE id=2454875b-93aa-4293-9f2d-5a21af7724fa [1.6 ms for session/set_config_option] (1151B)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "configOptions": [
      {
        "id": "model",
        "name": "Model",
        "category": "model",
        "type": "select",
        "currentValue": "gemini-3.8-flash",
        "options": [
          {
            "value": "gemini-4-hydrogen",
            "name": "Gemini 4 Hydrogen"
          },
          {
            "value": "gemini-3.8-flash",
            "name": "Gemini 3.8 Flash"
          },
          {
            "value": "claude-sonnet-4-6",
            "name": "Claude Sonnet 4.6 (Thinking)"
          },
          {
            "value": "claude-opus-4-6-thinking",
            "name": "Claude Opus 4.6 (Thinking)"
          },
          {
            "value": "gpt-oss-120b-medium",
            "name": "GPT-OSS 120B (Medium)"
          }
        ]
      },
      {
        "id": "thought_level",
        "name": "Thinking Level",
        "category": "thought_level",
        "type": "select",
        "currentValue": "low",
        "options": [
          {
            "value": "low",
            "name": "Low"
          },
          {
            "value": "medium",
            "name": "Medium"
          },
          {
            "value": "high",
            "name": "High"
          }
        ]
      },
      {
        "id": "mode",
        "name": "Mode",
        "category": "mode",
        "type": "select",
        "currentValue": "default",
        "options": [
          {
            "value": "default",
            "name": "Default",
            "description": "Ask before edits and commands, per your permission settings."
          },
          {
            "value": "accept-edits",
            "name": "Accept edits",
            "description": "Approve file edits in the workspace without asking."
          },
          {
            "value": "plan",
            "name": "Plan",
            "description": "Plan carefully before executing a task."
          }
        ]
      }
    ]
  },
  "id": "2454875b-93aa-4293-9f2d-5a21af7724fa"
}
```

## #171   03:41:58.475 OUT (agy->Zed) NOTIFICATION session/update (current_mode_update) (181B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "current_mode_update",
      "currentModeId": "default"
    }
  }
}
```

## #172   03:41:58.476 OUT (agy->Zed) NOTIFICATION session/update (config_option_update) (1234B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "config_option_update",
      "configOptions": [
        {
          "id": "model",
          "name": "Model",
          "category": "model",
          "type": "select",
          "currentValue": "gemini-3.8-flash",
          "options": [
            {
              "value": "gemini-4-hydrogen",
              "name": "Gemini 4 Hydrogen"
            },
            {
              "value": "gemini-3.8-flash",
              "name": "Gemini 3.8 Flash"
            },
            {
              "value": "claude-sonnet-4-6",
              "name": "Claude Sonnet 4.6 (Thinking)"
            },
            {
              "value": "claude-opus-4-6-thinking",
              "name": "Claude Opus 4.6 (Thinking)"
            },
            {
              "value": "gpt-oss-120b-medium",
              "name": "GPT-OSS 120B (Medium)"
            }
          ]
        },
        {
          "id": "thought_level",
          "name": "Thinking Level",
          "category": "thought_level",
          "type": "select",
          "currentValue": "low",
          "options": [
            {
              "value": "low",
              "name": "Low"
            },
            {
              "value": "medium",
              "name": "Medium"
            },
            {
              "value": "high",
              "name": "High"
            }
          ]
        },
        {
          "id": "mode",
          "name": "Mode",
          "category": "mode",
          "type": "select",
          "currentValue": "default",
          "options": [
            {
              "value": "default",
              "name": "Default",
              "description": "Ask before edits and commands, per your permission settings."
            },
            {
              "value": "accept-edits",
              "name": "Accept edits",
              "description": "Approve file edits in the workspace without asking."
            },
            {
              "value": "plan",
              "name": "Plan",
              "description": "Plan carefully before executing a task."
            }
          ]
        }
      ]
    }
  }
}
```

## #173   03:41:58.496 OUT (agy->Zed) NOTIFICATION session/update (available_commands_update) (6392B)

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "24c99bcf-c533-4b62-be15-197a37b1bc86",
    "update": {
      "sessionUpdate": "available_commands_update",
      "availableCommands": [
        {
          "name": "goal",
          "description": "Run until the specified goal is completely finished."
        },
        {
          "name": "compact",
          "description": "Compact the conversation now (summarize history to free up the context window)."
        },
        {
          "name": "schedule",
          "description": "Run an instruction on a recurring schedule or as a one-time timer."
        },
        {
          "name": "browser",
          "description": "Invoke a browser agent for web tasks."
        },
        {
          "name": "plan",
          "description": "Plan carefully before executing a task."
        },
        {
          "name": "grill-me",
          "description": "Interview me to align on a plan."
        },
        {
          "name": "learn",
          "description": "Reflect on recent successes or corrections to capture reusable skills or rules."
        },
        {
          "name": "agy-customizations",
          "description": "Comprehensive guide and reference for the Antigravity Customization System. Use to explain how customizations work, their loading priority, discovery mechanisms, and to guide the creation of skills, rules, plugins, hooks, and MCP servers."
        },
        {
          "name": "antigravity-guide",
          "description": "Provides a comprehensive guide, quick reference, and sitemap for Google Antigravity (AGY), including the Antigravity CLI (agy), Antigravity 2.0, Antigravity IDE, Python SDK, slash commands, keybindings, and customizations (skills, rules, MCP, sidecars). Activate this skill when the user asks questions about how to use, configure, or customize Antigravity, AGY, the agy CLI, the Antigravity IDE, or Antigravity 2.0."
        },
        {
          "name": "copywriting",
          "description": "When the user wants to write or rewrite page copy (homepage, landing, pricing, feature), or asks which headline, promise, or message to lead with. Diagnoses the input first (blank brief, real voice, or point edit) and changes only what it calls for. Claims must be supportable; a declined claim names the evidence that would unlock it. No AI tells like 'it's not X, it's Y' or 'no X, no Y, no Z'. For editing, see copy-editing. For emails, see emails. For the offer, see offers."
        },
        {
          "name": "frontend-design",
          "description": "Guidance for distinctive, intentional visual design when building new UI or reshaping an existing one. Helps with aesthetic direction, typography, and making choices that don't read as templated defaults."
        },
        {
          "name": "modern-web-guidance",
          "description": "Search tool for modern web development best practices. MANDATORY: Execute FIRST for all HTML/CSS and clientside JS tasks. Do NOT skip — web APIs evolve rapidly and training weights contain obsolete patterns.\nTrigger immediately for: modals/dialogs/popovers, tables, dark mode, anchor positioning, container queries, view transitions, scroll-driven animations, parallax/reveals, forms, validation, autofill, accessibility, custom selects, scrollbars, CWV (LCP, INP, CLS), content-visibility, fetch priority, image optimization, security, passkeys, HTML sanitization, web components, dates/timezones, built-in AI, WebAssembly, standard HTML/CSS/DOM in frameworks, etc.\nDO NOT trigger for: backend (SQL, ORMs, API routes), infra/scripts (CI/CD, Docker, Actions, Python/Go, Git), or tooling/trivial (Vite, tsconfig, ESLint, tests, copy/renames, 3P docs), etc."
        },
        {
          "name": "ponytail",
          "description": "Forces the laziest solution that actually works, simplest, shortest, most minimal. Channels a senior dev who has seen everything: question whether the task needs to exist at all (YAGNI), reach for the standard library before custom code, native platform features before dependencies, one line before fifty. Supports intensity levels: lite, full (default), ultra. Use whenever the user says \"ponytail\", \"be lazy\", \"lazy mode\", \"simplest solution\", \"minimal solution\", \"yagni\", \"do less\", or \"shortest path\", and whenever they complain about over-engineering, bloat, boilerplate, or unnecessary dependencies.\n"
        },
        {
          "name": "ponytail-audit",
          "description": "Whole-repo audit for over-engineering. Like ponytail-review, but scans the entire codebase instead of a diff: a ranked list of what to delete, simplify, or replace with stdlib/native equivalents. Use when the user says \"audit this codebase\", \"audit for over-engineering\", \"what can I delete from this repo\", \"find bloat\", \"ponytail-audit\", or \"/ponytail-audit\". One-shot report, does not apply fixes."
        },
        {
          "name": "ponytail-debt",
          "description": "Harvest every `ponytail:` comment in the codebase into a debt ledger, so the deliberate shortcuts and deferrals ponytail leaves behind get tracked instead of rotting into \"later means never\". Use when the user says \"ponytail debt\", \"/ponytail-debt\", \"what did ponytail defer\", \"list the shortcuts\", \"ponytail ledger\", or \"what did we mark to do later\". One-shot report, changes nothing."
        },
        {
          "name": "ponytail-help",
          "description": "Quick-reference card for all ponytail modes, skills, and commands. One-shot display, not a persistent mode. Trigger: /ponytail-help, \"ponytail help\", \"what ponytail commands\", \"how do I use ponytail\"."
        },
        {
          "name": "ponytail-review",
          "description": "Code review focused exclusively on over-engineering. Finds what to delete: reinvented standard library, unneeded dependencies, speculative abstractions, dead flexibility. One line per finding: location, what to cut, what replaces it. Use when the user says \"review for over-engineering\", \"what can we delete\", \"is this over-engineered\", \"simplify review\", or invokes /ponytail-review. Complements correctness-focused review, this one only hunts complexity."
        },
        {
          "name": "run-workflow",
          "description": "How to write and run a dynamic workflow script with the `run_workflow` tool: a Python script that orchestrates many agents with `agent`, `parallel`, `pipeline`, and `phase`. Use when a task splits into many independent or staged pieces of agent work (fan out over files, modules, bugs, or review angles, then aggregate), or when the user asks for a workflow. Don't use for a single delegated task (use a subagent) or for legacy workflow files (see migrate-workflows)."
        },
        {
          "name": "swarm",
          "description": "(Preview & Quota Heavy) Run a swarm: several agents working in parallel on one task, each in its own conversation, collaborating through a shared message board. Use when the work splits into pieces that can be done at the same time, or when a second pair of eyes should check the first pair's work."
        }
      ]
    }
  }
}
```


