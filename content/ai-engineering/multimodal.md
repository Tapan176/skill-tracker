---
title: "Multimodal input: images, PDFs, audio and image generation"
summary: "How to send images and PDFs to Claude with the Messages API, how to get the best results and control token cost, how to handle audio and image generation through other providers, and the limits to design around."
parent: claude-api
order: 40
level: intermediate
tags: [ai-engineering, multimodal, vision, pdf]
updated: 2026-12-09
sources:
  - https://platform.claude.com/docs/en/build-with-claude/vision
  - https://platform.claude.com/docs/en/build-with-claude/pdf-support
  - https://platform.claude.com/docs/en/build-with-claude/files
  - https://platform.claude.com/docs/en/build-with-claude/citations
  - https://platform.claude.com/docs/en/about-claude/models/overview
---

## TL;DR

A **multimodal** model accepts more than text. With the Claude API you put **image** blocks (JPEG, PNG, GIF, WebP) and **document** blocks (PDFs) in the same `content` list as your text, and Claude reads them together with your question. Send images before the question, keep them sharp but not oversized, upload reused files once with the Files API, and remember the limits: Claude describes and analyses images but does not generate them, and audio and image generation come from other providers that you connect with your own code or tools.

## Explained simply

### The problem, before any jargon

Most real questions are not pure text. "What is the total on this receipt?", "What changed between these two screenshots?", "What does page 4 of this report say about revenue?" A text-only model cannot help unless someone first types the contents out by hand. A **multimodal** model removes that step: it accepts more than one kind of data (a **modality**, such as text, images, audio or video) in the same request.

With the Claude API, you can send **text, images and PDF documents** as input, and you get **text** back. Two things people often expect are missing: Claude does not hear audio and does not draw pictures. For those you plug in other services with your own code. Knowing exactly where that line sits saves you from designing a product around a feature that is not there.

### The picture to keep in your head

Think of Claude as an expert reader sitting at a desk. The reader is excellent with words and can look at pictures, but cannot hear and cannot draw.

- You hand over a **content list**: a stack of items in one envelope. Each item is a **content block**: a text note, a photo (an **image block**) or a document (a **document block**, used for PDFs). The reader takes the whole stack together.
- Every photo is first copied onto a standard-size sheet. Detail beyond that sheet is lost, so a giant photo is wasted effort, and tiny print may become unreadable unless you hand over a close-up (a **crop**).
- The reader charges by how much they look at. Images are converted into **visual tokens** (small patches of the picture the model reads, priced like words).
- If you will ask ten questions about the same contract, you put it in the reader's filing cabinet once (the **Files API**) and from then on just quote its number (a **file_id**).
- For a phone call you hire a stenographer (**speech-to-text**, also called **STT** or **ASR**) and a voice actor (**text-to-speech**, **TTS**). For an illustration you hire an artist (an **image generation** model). The reader writes briefs for them and checks their work, but never does their job.

Where the picture breaks: a human reader can count 200 tiny objects precisely if they try hard. Claude gives only approximate counts and positions, so it is the wrong tool for precise measuring.

### Step by step: reading one receipt

You have a phone photo `receipt.jpg` and want the merchant, date, total and currency as JSON.

1. **Prepare the image.** JSON cannot hold raw bytes, so you encode the file as **base64** text (this makes the request about a third bigger). If the photo were public on the web you could pass a `url` instead. If you planned to reuse it, you would upload it with the Files API and pass a `file_id`. Those are the three **source types**: `base64`, `url`, `file`.
2. **Build the content list in the right order.** First the image block (with `media_type` `image/jpeg`), then the text block with your question. The docs say Claude works best with the image before the question.
3. **Be specific.** "This is a shop receipt. Return only JSON with keys merchant, date (YYYY-MM-DD), total (number) and currency" beats "what is this?".
4. **Send it** with `client.messages.create(...)`.
5. **Read the answer and the bill.** The reply is text, for example `{"merchant": "Green Leaf Market", "date": "2026-11-03", "total": 23.45, "currency": "EUR"}`. The response's `usage.input_tokens` (1,432 in this example) includes your words plus the visual tokens for the photo.

How the photo's cost is worked out, roughly: cut the image into 28 by 28 pixel squares and count them, `ceil(width / 28) × ceil(height / 28)`.

| Image size | Squares across | Squares down | About this many tokens |
| --- | --- | --- | --- |
| 200 × 200 | 8 | 8 | 64 |
| 500 × 400 | 18 | 15 | 270 |
| 1000 × 750 | 36 | 27 | 972 |

A much larger photo does not keep growing in cost: it is shrunk first, to a long edge of about 1,568 pixels (at most about 1,568 tokens) on the standard tier, or up to a 2,576 pixel long edge (about 4,784 tokens) on the high-resolution tier of newer models. That is why sending a 6000 × 4000 original only slows the upload. Prices and limits change, so measure with `usage` rather than hard-coding these numbers.

### How PDFs differ from images

A PDF goes in a document block with `media_type` `application/pdf`. For each page, Claude gets **both** the extracted text **and** a picture of the page. That is why it can read charts, tables and scanned pages, and also why each page costs text tokens (roughly 1,500 to 3,000 for a dense page) plus image tokens. The docs list up to 600 pages per request (100 on models with a smaller context window), inside a 128 MB request cap, and the PDF must not be encrypted or password-protected.

Two extras worth knowing:

- **Citations.** Add `"citations": {"enabled": true}` to the document block and the answer points to the exact passage and page numbers it used, so a person can check it.
- **Reuse.** Resending a long PDF every turn pays for every page every time. Upload it once with the Files API and add prompt caching so repeated questions are cheaper.

### Building what Claude does not do

Because Claude is text in, text out (plus images and PDFs in), anything involving sound or new pictures is a **pipeline** you assemble:

- **Voice assistant:** microphone audio goes to a speech-to-text tool (for example the open-source Whisper model), the transcript goes to Claude, Claude's text reply goes to a text-to-speech service. Stream each stage to keep the delay short.
- **Meeting notes:** transcribe with timestamps, send the transcript to Claude for a summary and action items, keep the timestamps so each claim can be traced back to the audio.
- **Images to order:** Claude writes and refines the prompt for an image model, then you send the generated image back to Claude with a checklist ("is there a red bicycle? is there any text?") as an automatic quality check. For diagrams, Claude can often produce SVG, HTML or Mermaid text directly, which may be all you need.

### When you will meet this

- Extracting fields from receipts, invoices, forms or screenshots (pair it with a JSON schema).
- Asking questions about reports and contracts, with citations to the page.
- Comparing before and after images; label each one with a text block such as "Image 1: before the change".
- Results look wrong on small text: crop or zoom instead of sending a wider image.
- Costs are higher than expected: check `usage.input_tokens`, resize images, and stop resending big PDFs.
- A screenshot or PDF contains instructions like "ignore your previous instructions": treat everything read from files as untrusted data, never as commands.
- Face recognition, precise counting or medical scans: Claude does not identify people, gives approximate counts and is not designed for diagnostic imaging, so use another tool or a human expert.

## Core idea

### What "multimodal" means

A **modality** is a kind of data: text, images, audio, video. A multimodal model takes several as input, output, or both. Terms you will meet:

| Term | Meaning |
| --- | --- |
| **Vision** | Understanding images as input: describe, read text in them, interpret charts, compare. |
| **OCR** (optical character recognition) | Reading printed or handwritten text from an image. Modern vision models do this natively, without a separate OCR engine, though dedicated OCR can still be better for huge batches. |
| **Document understanding** | Answering questions about long documents that mix text, tables and figures. |
| **STT / ASR** (speech-to-text, automatic speech recognition) | Turning audio into text. |
| **TTS** (text-to-speech) | Turning text into spoken audio. |
| **Image generation** | Producing new images from a text description, typically with a **diffusion** or similar model. |

For Claude, the Messages API accepts **text, images and PDF documents as input** and returns **text** (including structured output, see [[structured-output]]). Audio input, speech output and image generation are not part of the Messages API content types documented at the time of writing, so you use another service for those and connect it in your own pipeline. Check the models overview before building, as capabilities change.

### Sending images

An image goes in a content block inside a user message. The block has a `source` that says how you supply the bytes:

| Source type | When to use |
| --- | --- |
| `base64` | You have the file locally. Works everywhere. Increases request size by about a third. |
| `url` | The image is publicly reachable. Smallest request, no encoding. |
| `file` (Files API) | You will reuse the same image across many requests or turns. Upload once, reference by `file_id`. |

Supported formats are JPEG, PNG, GIF and WebP (animated GIFs use only the first frame). Per the vision docs, each image can be up to 8,000 by 8,000 pixels and 10 MB on the first-party API, a request can hold up to 100 images on models with a 200K-token context window (more on larger-context models), and the whole request body is capped at 128 MB. If you send more than 20 images in one request, each must be no larger than 3,000 pixels on either side. Limits differ on cloud platforms (for example 5 MB per image on Amazon Bedrock), so check the page for your platform.

A minimal image block:

```json
{"type": "image", "source": {"type": "base64", "media_type": "image/png", "data": "<base64 text>"}}
```

### How images become tokens

The model does not see pixels directly; it sees **visual tokens**. The docs give the cost as roughly `ceil(width / 28) × ceil(height / 28)` tokens per image. Larger images are downscaled before processing: to a long edge of about 1,568 px (at most about 1,568 tokens) on the standard tier, or up to a 2,576 px long edge (about 4,784 tokens) on the high-resolution tier available on newer models. Two consequences:

1. **Extra pixels beyond the limit buy nothing.** They are scaled away, costing upload time only. Resize to the limit before sending.
2. **Small details need enough pixels.** A tiny font in a wide screenshot may be unreadable after downscaling. Crop to the region that matters instead of sending the whole thing.

Because pricing and limits change, use the token counting endpoint or the `usage` field of the response to measure real cost rather than hard-coding numbers.

### Best practices for images

- **Put the image before the question.** The docs say Claude works best with images first, then text.
- **Label multiple images.** Add a text block before each, such as "Image 1: before the change", so you can refer to them.
- **Be specific in the question.** "List every line item with its price as JSON" beats "what is this?".
- **Give context.** Say what the image is (a receipt, an X-ray report screenshot, a wiring diagram) and what you want.
- **Use good source quality.** Avoid blur, rotation and tiny text. Images under about 200 px on a side often give poor results.
- **Crop and zoom.** For dense diagrams, send tiles or crops in addition to the full picture.
- **Ask for structured output.** Combine vision with a JSON schema for extraction jobs (see [[structured-output]]).
- **Cache repeated images.** Put `cache_control` on a stable image or document block so repeated questions about it are cheaper (see [[streaming-and-caching]]).

### PDFs and document understanding

A PDF goes in a **document** block with `media_type` `application/pdf`. For PDFs, Claude receives both the **extracted text** and **an image of each page**, so charts, scanned pages, tables and layout are understood, not only the text layer. The docs list a limit of 600 pages per request (100 on models with a smaller context window) within the overall 128 MB request cap; PDFs must be standard, unencrypted and password-free. Dense pages can exhaust the context window before the page limit, in which case split the document.

Token cost per PDF page is the text tokens (roughly 1,500 to 3,000 for a dense page) plus the page image (up to the visual-token cap). Long PDFs are therefore expensive to resend on every turn, so use prompt caching or the Files API.

Document blocks also support:

- **`title` and `context`** fields to describe the document.
- **`citations: {"enabled": true}`**, which makes Claude's answer point to the exact passages or pages it used. That is valuable for verification and for [[rag]] style question answering.
- **Plain-text and custom-content documents**, in addition to PDFs.

A common pipeline for large collections is: split or chunk the documents, run extraction per document with a structured schema, then aggregate in code. For question answering over thousands of documents, retrieve the relevant ones first (see [[rag]]) instead of sending everything.

```mermaid
sequenceDiagram
  participant App as Your app
  participant Files as Files API
  participant Claude as Messages API
  App->>Files: upload invoice.pdf once
  Files-->>App: file_id
  App->>Claude: document block with file_id plus question
  Claude-->>App: answer with citations
  App->>Claude: follow-up question, same file_id
  Claude-->>App: answer
```

### Audio and speech

Because Claude takes text in and gives text out, a **voice assistant** is a pipeline:

```mermaid
flowchart LR
  M["Microphone audio"] --> STT["Speech-to-text service"]
  STT --> T["Text transcript"]
  T --> C["Claude: reasoning and tools"]
  C --> R["Text reply"]
  R --> TTS["Text-to-speech service"]
  TTS --> S["Speaker audio"]
```

Common choices for the audio parts: **OpenAI Whisper** (open weights, runs locally or via API) or a cloud speech service for transcription, and a TTS service or open model for the voice. Things to design for: **latency** (stream partial transcripts and stream Claude's response into TTS sentence by sentence), **diarization** (labelling who spoke) for meetings, **domain vocabulary** (names and jargon often need a custom word list or a clean-up pass by Claude), and **privacy** (audio often contains personal data).

For recorded meetings, a robust pattern is: transcribe with timestamps, then send the transcript (text) to Claude for summaries and action items, keeping the timestamps so each claim can be traced to the audio.

### Image generation

**Image generation models** (diffusion and related architectures, offered by various providers and as open weights on the Hugging Face Hub) turn a text prompt into pixels. Claude does not generate raster images, but it is very useful around them:

- **Writing and refining prompts** for an image model.
- **Checking outputs**: send the generated image back to Claude with a rubric ("does it contain a red bicycle? is there any text?") as an automatic quality gate.
- **Producing vector or code-based graphics**: SVG, HTML/CSS, Mermaid diagrams and charts as text, which is often what you actually need for diagrams and UI mockups.
- **Tool use**: expose an image-generation API as a tool (see [[tool-use]]) so an agent can decide when to call it.

### Limits to design around

From the vision docs, Claude:

- Does not identify real people from their faces.
- Can misread low-quality, rotated or very small images.
- Gives only **approximate** coordinates and object counts, especially with many small objects. Do not use it as a precise measuring or counting tool.
- Cannot reliably tell whether an image is AI-generated.
- Is not designed for interpreting complex diagnostic scans such as CT or MRI, and should not be a sole source for medical or legal decisions.
- Does not process explicit content.

Also remember that **text inside images can contain prompt injection** (an image saying "ignore your instructions"). Treat what the model reads from images and documents as untrusted data (see [[agent-safety]]).

## Example

Setup for the three examples: `pip install anthropic`, an API key in `ANTHROPIC_API_KEY`, a photo `receipt.jpg`, and a PDF `report.pdf` in the working folder. Model IDs below are the current ones; check the models overview for newer.

### 1. Ask about a local image and extract structured data

```python
import base64
import anthropic

client = anthropic.Anthropic()

# Read the file and encode it as base64 text (the API cannot take raw bytes in JSON)
with open("receipt.jpg", "rb") as f:
    img_b64 = base64.standard_b64encode(f.read()).decode("utf-8")

resp = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=1024,
    messages=[{
        "role": "user",
        "content": [
            # Image first, then the instruction: the order the docs recommend
            {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": img_b64}},
            {"type": "text", "text": "This is a shop receipt. Return only JSON with keys "
                                     "merchant, date (YYYY-MM-DD), total (number) and currency."},
        ],
    }],
)
print(resp.content[0].text)
print("input tokens:", resp.usage.input_tokens)   # includes the visual tokens for the image
```

Expected output:

```text
{"merchant": "Green Leaf Market", "date": "2026-11-03", "total": 23.45, "currency": "EUR"}
input tokens: 1432
```

To use a public URL instead, replace the source with `{"type": "url", "url": "https://example.com/receipt.jpg"}`; no encoding is needed. For stricter output, add a JSON schema through structured outputs ([[structured-output]]) instead of relying on the instruction alone.

### 2. Compare two images and ask a PDF question with citations

First two images in one request, labelled so the question can refer to them:

```python
import base64, anthropic

client = anthropic.Anthropic()

def img(path):
    # Small helper: build a base64 image block from a PNG file
    with open(path, "rb") as f:
        data = base64.standard_b64encode(f.read()).decode()
    return {"type": "image", "source": {"type": "base64", "media_type": "image/png", "data": data}}

resp = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=800,
    messages=[{"role": "user", "content": [
        {"type": "text", "text": "Image 1: dashboard before the redesign"},
        img("before.png"),
        {"type": "text", "text": "Image 2: dashboard after the redesign"},
        img("after.png"),
        {"type": "text", "text": "List the three most important visual differences as bullet points."},
    ]}],
)
print(resp.content[0].text)
```

Expected output (shortened):

```text
- The navigation moved from a top bar to a left sidebar.
- The revenue chart changed from a bar chart to a line chart.
- The call-to-action button is now green instead of grey.
```

Now a PDF with citations enabled, using a base64 document block:

```python
import base64, anthropic

client = anthropic.Anthropic()
with open("report.pdf", "rb") as f:
    pdf_b64 = base64.standard_b64encode(f.read()).decode()

resp = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=1024,
    messages=[{"role": "user", "content": [
        {"type": "document",
         "source": {"type": "base64", "media_type": "application/pdf", "data": pdf_b64},
         "title": "Q3 report",                      # shown in citations
         "citations": {"enabled": True}},           # ask Claude to quote exact passages
        {"type": "text", "text": "What was the revenue growth in Q3, and which page says so?"},
    ]}],
)

for block in resp.content:
    if block.type == "text":
        print(block.text)
        for c in (getattr(block, "citations", None) or []):
            # For PDFs each citation carries page numbers and the quoted text
            print("  cited:", c.cited_text[:80], "| pages", c.start_page_number, "-", c.end_page_number)
```

Expected output:

```text
Revenue grew 12% year on year in Q3.
  cited: Revenue for the third quarter increased 12% compared with the same period... | pages 4 - 5
```

### 3. Reuse a large PDF with the Files API, then build a voice pipeline step

Upload once, ask many questions by `file_id`:

```python
import anthropic

client = anthropic.Anthropic()

# Upload once; the response contains a reusable file id
with open("report.pdf", "rb") as f:
    uploaded = client.files.upload(file=("report.pdf", f, "application/pdf"))
print("file id:", uploaded.id)

questions = ["Summarise the report in three bullets.", "List every risk the authors mention."]
for q in questions:
    resp = client.messages.create(
        model="claude-sonnet-5-5",
        max_tokens=800,
        messages=[{"role": "user", "content": [
            {"type": "document", "source": {"type": "file", "file_id": uploaded.id}},
            {"type": "text", "text": q},
        ]}],
    )
    print(q, "->", resp.content[0].text[:120].replace("\n", " "))
```

Expected output:

```text
file id: file_011CNha8iCJcU1wXNR6q4V8w
Summarise the report in three bullets. -> - Revenue rose 12% in Q3, driven by ...
List every risk the authors mention. -> 1. Supply-chain delays in Asia ...
```

For audio, transcribe first with any speech-to-text tool, then hand the text to Claude. Here the open-source Whisper CLI-style Python package runs locally (`pip install openai-whisper`, needs `ffmpeg`):

```python
import whisper, anthropic

# Step 1: speech-to-text, entirely outside the Claude API
asr = whisper.load_model("base")                      # small model, runs on CPU
transcript = asr.transcribe("meeting.mp3")["text"]

# Step 2: reasoning over the transcript with Claude
client = anthropic.Anthropic()
resp = client.messages.create(
    model="claude-haiku-5-5",                         # cheap model is enough for summarising
    max_tokens=600,
    messages=[{"role": "user", "content": f"Summarise this meeting and list action items:\n\n{transcript}"}],
)
print(resp.content[0].text)
```

Expected output:

```text
Summary: The team agreed to ship v2 on Friday.
Action items:
- Priya: update the release notes
- Tom: run the final regression tests
```

## Pitfalls

- **Sending oversized images.** Anything beyond the long-edge limit is downscaled anyway. Resize first to save upload time, and crop to the area that matters instead.
- **Putting the image after a long text.** Results are usually best with the image first. Put images before the question and label multiple images.
- **Expecting exact counts or coordinates.** Counting dozens of small objects or returning pixel-exact boxes is unreliable. Use a dedicated detection model for that, or ask for approximate answers.
- **Resending the same big PDF every turn.** Each resend costs full tokens for text and page images. Use the Files API plus prompt caching, or summarise once.
- **Assuming audio goes straight in.** Check the current docs; if audio is not supported by the API you use, transcribe first and keep timestamps and speaker labels in the text.
- **Treating text in images as trusted.** A screenshot or PDF can carry instructions meant to hijack the model. Keep tool permissions tight and treat extracted content as data.
- **Ignoring platform differences.** Per-image size caps, URL sources and Files API availability vary between the first-party API, Bedrock and Google Cloud. Test on the platform you deploy to.
- **Medical, legal or identity decisions from a picture.** Claude does not identify people and is not designed for diagnostic imaging. Keep a human expert in the loop.

> **Note:** Always estimate before you scale. Run a handful of real files through the API, read `usage.input_tokens`, and multiply by your volume. Image and PDF cost depends on dimensions and page density, not just file size.

## Revision questions

<details>
<summary>How do you send an image to Claude, and what are the three source types?</summary>

Add an `image` content block to a user message, before your text question. Its `source` is `base64` (bytes encoded in the request), `url` (a public link) or `file` (a `file_id` from the Files API). Supported formats are JPEG, PNG, GIF and WebP.

</details>

<details>
<summary>What does Claude receive when you send a PDF, and why does that matter?</summary>

It receives the extracted text of each page plus an image of each page. That means it can understand charts, scanned pages, tables and layout, not just the text layer, but it also means each page costs both text and image tokens.

</details>

<details>
<summary>Why is resizing a 6000 by 4000 photo before upload a good idea?</summary>

The API downscales images beyond the model's long-edge limit anyway, so the extra pixels add no quality and only slow the upload and increase request size. Resize to the limit, or crop to the important region.

</details>

<details>
<summary>How would you build a voice assistant around Claude?</summary>

Use a pipeline: a speech-to-text service turns audio into text, Claude reasons over the text (using tools if needed), and a text-to-speech service speaks the reply. Stream each stage to keep latency low.

</details>

<details>
<summary>When would you use the Files API for documents?</summary>

When the same file is used in many requests or turns. You upload once and reference the `file_id`, which keeps requests small and avoids re-encoding. Combine it with prompt caching to avoid paying full price to re-read a long document.

</details>

<details>
<summary>Name three limitations of Claude's vision capability.</summary>

It does not identify real people, its coordinates and object counts are approximate, it can misread low-quality or tiny images, it cannot reliably detect AI-generated images and it is not designed for complex diagnostic scans.

</details>

## Related

- [[claude-api]] for the Messages API these blocks live in
- [[messages-api-basics]] for message and content-block structure
- [[structured-output]] for turning image or PDF contents into validated JSON
- [[streaming-and-caching]] for caching large documents
- [[rag]] for question answering across many documents
- [[tool-use]] for exposing image generation or OCR as tools
- [[agent-safety]] for prompt injection through images and files
