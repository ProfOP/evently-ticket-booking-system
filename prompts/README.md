# AI history inventory

The Incubyte assessment requires complete history from every AI tool and session used. This folder contains the prompt source files and the native OpenAI Codex thread export. Two history exports are still missing and must be supplied by the candidate; the assessment history requirement is **not complete** until they are added.

| Tool/session | File or location | Completeness | Redactions / action |
| --- | --- | --- | --- |
| ChatGPT, assessment planning, prompts, review, connectivity investigation, and continuation prompt | Not available in this workspace | **Missing** | Candidate must add a native export, a complete allowed copy, or an accessible share link. Include the initial assessment discussion, project review, connectivity discussion, final improvement phase, and the continuation/handover prompt. Do not create or summarize it. |
| OpenAI Codex, Evently implementation thread | `openai-codex-conversation.json` | Partial for the final work: the export was written at 17:55 on 12 December 2026, before the final launcher implementation and verification session | Local demo administrator password and local paths are redacted where present. Messages and failed attempts are retained. Refresh or add the final launcher conversation if the native thread is still available. |
| OpenAI Codex, interrupted Windows launcher session | Not exported separately | **Missing / manual action** | The session ended when the usage limit was reached. If the native thread can still be opened, export it in full and add it here. Do not reconstruct it from memory or summarize it. |
| DeepSeek V4.1 Flash Free, OpenCode continuation session (`ses_d9526fe24ffd735YyXaGKglKgh`) | OpenCode local session store; not yet copied into `prompts/` | **Missing / manual action** | The session is still active in OpenCode. Use OpenCode's export/share feature to save the complete conversation, or paste a complete copy and name the tool. Redact only credentials, personal information, and local paths. Do not summarize or edit technical discussion. |

## Prompt source files

- `assessment-implementation-prompt.txt` is the original user-supplied implementation prompt.
- `final-engineering-improvement-prompt.txt` is the original user-supplied final engineering and QA prompt.
- The continuation/handover prompt that started the final OpenCode session is currently only in that session; export it with the session.

## Candidate action before submission

Add the complete ChatGPT conversation and the OpenCode/DeepSeek session without summarizing them. If the interrupted Codex launcher thread is accessible, export it too. Put the files in this folder, update this inventory, commit them, regenerate `Yash-Pandey.bundle`, and run `git bundle verify Yash-Pandey.bundle`. Personal information, credentials, and local paths may be redacted under the official assessment policy. Preserve all ordinary technical discussion and failed attempts.
