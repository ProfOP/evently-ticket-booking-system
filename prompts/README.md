# AI history inventory

The Incubyte assessment requires complete history from every AI tool and session used. This folder contains the prompt source files, the available native exports, the rendered Codex export, and the conversation share links.

| Tool/session | File or location | Completeness | Redactions / notes |
| --- | --- | --- | --- |
| ChatGPT — assessment planning, prompts, review, connectivity investigation, and continuation prompt | [Share link](https://chatgpt.com/share/e/6b1dbdec-701c-834d-83a0-5d7f5c719add) | **Available as a share link** (HTTP 200 verified 13 December 2026) | No native ChatGPT JSON export was supplied. If the conversation continued after the link was generated, refresh the share link so it includes the later messages. |
| OpenAI Codex — Evently implementation thread | `openai-codex-conversation.json`; [share link](https://chatgpt.com/s/cx_6b1dbdd53040819180419ed78fb79a56) | **Available**; the native export was written at 17:55 on 12 December 2026, before the final launcher continuation | Local demo administrator password and Windows user paths are redacted. Messages, commands, and failed attempts are retained. |
| OpenAI Codex — rendered conversation | `codex.txt`; [share link](https://chatgpt.com/s/cx_6b1dbdd53040819180419ed78fb79a56) | **Available with redactions** | Embedded browser screenshots were removed, the Gmail page dump was replaced with a redaction marker, the personal email address was replaced with `<EMAIL>`, personal browser tab titles were replaced with `<PERSONAL_EMAIL_TAB>`, and local user paths were replaced with `<USER_HOME>`. Ordinary technical discussion and failed attempts remain. |
| OpenAI Codex — interrupted Windows launcher session | Represented in the Codex share link and the handover prompt; not exported as a separate native thread | **Represented, not a separate export** | The session ended when the usage limit was reached. The unfinished working tree was handed to DeepSeek/OpenCode. The interrupted state is described accurately rather than reconstructed. |
| DeepSeek V4.1 Flash Free — OpenCode continuation session (`ses_d9526fe24ffd735YyXaGKglKgh`) | `finalizing-evently-one-click-windows-launcher.json` | **Available** | Windows user paths were replaced with `<USER_HOME>`, personal email references with `<EMAIL>`, the personal Gmail URL with `<GMAIL_INBOX_URL>`, and the local fresh-workspace test administrator password with `<REDACTED_ADMIN_PASSWORD>`. Technical discussion, commands, and failed attempts are retained. |

## Prompt source files

- `assessment-implementation-prompt.txt` is the original user-supplied implementation prompt.
- `final-engineering-improvement-prompt.txt` is the original user-supplied final engineering and QA prompt.
- `conversation-share-links.md` lists the ChatGPT, Codex, and OpenCode references in one place.

## Redaction policy

Only credentials, personal information, and local user paths were redacted. Conversations were not summarized, rewritten, or replaced. Unsuccessful attempts and ordinary debugging discussion remain in the exports. The native JSON files remain valid JSON after redaction.

The public repository intentionally excludes the official assessment PDF and its extracted text. Those files are reference material, not application source, and are retained locally by the candidate.

## Completeness statement

The available AI history is published in this folder with the redactions above. The ChatGPT history is available through the supplied share link rather than a native export; the candidate should confirm that the link is accessible from a signed-out browser and refresh it if the conversation continued. The DeepSeek/OpenCode continuation is included as a native JSON export. No conversation was fabricated.
