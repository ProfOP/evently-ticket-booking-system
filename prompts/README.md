# AI history inventory

The Incubyte assessment requires complete history from every AI tool and session used. This folder contains the two prompts supplied to the Codex workspace plus the native Codex conversation export. The missing ChatGPT history is an outstanding candidate action; the assessment history requirement is **not complete** until it is added.

| Tool/session | File or location | Completeness | Redactions / action |
| --- | --- | --- | --- |
| ChatGPT, assessment planning and prompt preparation | Not available in this workspace | Missing | Candidate must add a native export, a complete allowed copy, or an accessible share link. Include the initial assessment discussion, project review, connectivity discussion, and final improvement phase. Do not create or summarize it. |
| OpenAI Codex, Evently implementation thread | `openai-codex-conversation.json` | Full item list available from the connected native thread export; refresh before final packaging if further work occurs | Local demo administrator password and local paths are redacted where present. Messages and failed attempts are retained. |

## Prompt source files

- `assessment-implementation-prompt.txt` is the original user-supplied implementation prompt.
- `final-engineering-improvement-prompt.txt` is the original user-supplied final engineering and QA prompt.

## Candidate action before submission

Add the complete ChatGPT conversation without summarizing it. If it is supplied after the current bundle is created, put it in this folder, update this inventory, commit it, regenerate `Yash-Pandey.bundle`, and run `git bundle verify Yash-Pandey.bundle`. Personal information, credentials, and local paths may be redacted under the official assessment policy. Preserve all ordinary technical discussion.
