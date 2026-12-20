# Free LLM Backup Service Findings

## Google Gemini API

Official pricing documentation accessed on 2026-08-24 states that the Gemini API Free tier provides limited access to certain models with free input and output tokens. The same documentation states that free-tier content may be used to improve Google products, whereas the paid tier lists content as not used to improve products. This is a material privacy consideration for student-uploaded study content.

Source: <https://ai.google.dev/gemini-api/docs/pricing>

## Groq API

Official Groq documentation accessed on 2026-08-24 lists Free Plan rate limits by model. Example entries include OpenAI gpt-oss-120b, gpt-oss-20b, and Qwen 3.6 27B at 30 RPM, 1,000 RPD, 8,000 TPM, and 200,000 TPD. Limits apply at the organization level, and a 429 response is returned when they are exceeded. Long multi-stage PDF summaries may reach token limits quickly.

Source: <https://console.groq.com/docs/rate-limits>

## Preliminary assessment

Gemini has the clearest free access for a quality fallback but requires an explicit privacy decision because free-tier content may be used for product improvement. Groq offers fast, OpenAI-compatible inference and documented free-plan limits, but its token limits make it better for compact or one-pass summaries than the current multi-stage long-document workflow.

## OpenRouter free models

Official OpenRouter documentation accessed on 2026-08-24 confirms that free model variants use IDs ending in `:free` and are subject to platform free-model request limits. The documentation also notes that provider-side fallback routing and explicit fallback models are available, but free-model requests can still be rate limited. A negative account balance can also cause errors, including for free models.

Source: <https://openrouter.ai/docs/api_reference/limits>

## Cloudflare Workers AI

Official Cloudflare documentation accessed on 2026-08-24 states that Workers AI is included in the Workers Free plan with 10,000 Neurons per day at no charge. Limits reset at 00:00 UTC, and operations fail after an allocation is exceeded. Adoption would require a Cloudflare Worker deployment or an external gateway rather than a drop-in API key alone.

Source: <https://developers.cloudflare.com/workers-ai/platform/pricing/>

## Updated assessment

For this project, Gemini is the strongest free-tier quality candidate if the owner accepts its free-tier data-use terms. Groq is the simplest OpenAI-compatible backup for shorter or batched work, but its organization-level token limits require careful throttling for long PDFs. OpenRouter offers broad model selection and provider fallback but is less predictable as a no-cost production fallback. Cloudflare Workers AI provides a fixed daily allowance but adds a second deployment surface and operational complexity.

## Decision table

| Option | Fit for AI Study Buddy summaries | Main benefit | Main limitation | Recommendation |
|---|---|---|---|---|
| Gemini API Free tier | Strongest quality-oriented backup for source-grounded summaries | Free input and output tokens for eligible models; broad context capability | Free-tier content may be used to improve Google products | Best option only if the owner accepts the data-use terms |
| Groq Free plan | Useful for short summaries or smaller fallback batches | OpenAI-compatible API and fast inference | Free-plan model limits include 8K TPM and 200K TPD for listed 20B/120B and Qwen models; long multi-stage PDFs require throttling | Best privacy-neutral technical alternative for smaller documents |
| OpenRouter Free models | Secondary routing option | Model choice and documented fallback-model support | Free-model limits and provider capacity are variable; account state can still block requests | Keep as an optional tertiary fallback, not the sole production plan |
| Cloudflare Workers AI | Fixed daily allowance | 10,000 free Neurons per day | Requires an additional Worker deployment and can fail after the daily allowance | Not recommended for the first backup integration |
| Ollama self-hosted | Best data control | Can run entirely offline | Needs separately managed hardware or persistent compute; not suitable for the current managed autoscale deployment | Suitable only when self-hosting and operational responsibility are intentional |

## Recommended path

The recommended next implementation is a server-side **Gemini API fallback adapter**, used only when the primary provider is unavailable. It should accept only the extracted text needed for a summary, retain the existing deterministic source-only fallback as the final safety net, and apply a per-user request throttle. The owner must first decide whether the free-tier data-use terms are acceptable for student-uploaded materials.

If that privacy trade-off is not acceptable, use **Groq** for concise summaries with a strict source-size cap and queue or defer long-document AI summaries; retain the deterministic guide for documents that exceed free-plan token limits.

## Sources

1. Google Gemini API pricing: <https://ai.google.dev/gemini-api/docs/pricing>
2. Groq rate limits: <https://console.groq.com/docs/rate-limits>
3. OpenRouter limits: <https://openrouter.ai/docs/api_reference/limits>
4. Cloudflare Workers AI pricing: <https://developers.cloudflare.com/workers-ai/platform/pricing/>
5. Ollama: <https://ollama.com/>

## Gemini structured-output implementation note

Official Gemini generate-content documentation was reviewed on 2026-08-24. For the active v1beta response format used by this project, a schema-constrained JSON response is configured in `generationConfig.responseFormat.text` with `mimeType: "APPLICATION_JSON"` and a JSON `schema`. The API discovery document lists the accepted enum values as `MIME_TYPE_UNSPECIFIED`, `APPLICATION_JSON`, and `TEXT_PLAIN`; ordinary MIME strings such as `application/json` are rejected for this nested field. This contract is used for grounded quiz JSON.

Sources: <https://ai.google.dev/gemini-api/docs/generate-content/structured-output> and <https://generativelanguage.googleapis.com/$discovery/rest?version=v1beta>
