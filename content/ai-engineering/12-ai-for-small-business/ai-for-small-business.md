---
id: ai-ai-for-small-business
title: AI for Small Businesses — System Design Playbook
slug: /ai-engineering/ai-for-small-business
track: ai-engineering
prerequisites: []
minutes: 17
tags: []
---

# AI for Small Businesses — System Design Playbook

> Small businesses need results in **hours, not months**. No PhD, no dev team, no $500K ML budget. This guide maps the right tools to real use cases — with the actual prompts, architecture, and cost you need.

---

## The Four Tiers — Pick the Right Level

```mermaid
flowchart LR
    A([Your Use Case]) --> B{How often does it run?}
    B -->|Once / batch| C[Tier 3: Python Script]
    B -->|Daily / recurring| D{Does it touch customer-facing content?}
    D -->|Yes, public-facing| E{Budget for no-code tool?}
    D -->|No, internal only| F[Tier 2: Zapier / Make]
    E -->|Yes| G[Tier 1: No-Code Builder]
    E -->|No| F
    C --> H["⚡ $0.01–0.05 one-time"]
    F --> I["⚡ $5–30/month"]
    G --> J["⚡ $0–20/month"]

    style C fill:#dbeafe,stroke:#3b82f6
    style F fill:#dcfce7,stroke:#22c55e
    style G fill:#fef9c3,stroke:#eab308
    style H fill:#dbeafe,stroke:#3b82f6
    style I fill:#dcfce7,stroke:#22c55e
    style J fill:#fef9c3,stroke:#eab308
```

| Tier | Tools | Setup time | Monthly cost | Best for |
|------|-------|-----------|-------------|---------|
| **1 — No code** | Tidio, Typebot, Voiceflow | 2–4 hours | $0–20 | Website chat, FAQ bot |
| **2 — Automation** | Zapier / Make + LLM step | 1 day | $20–60 | Email drafts, review replies, reports |
| **3 — Script** | Python 50–200 lines + API | 1–3 days | $5–30 API | Bulk generation, batch processing |
| **4 — Custom app** | RAG + database + UI | 1–4 weeks | $50–200 | Multi-user, needs memory/history |

**Rule of thumb:** 80% of small business AI needs are solved by Tier 1 or Tier 2.

---

## Cost Reality Check

| Volume | Model | Tokens | Monthly cost |
|--------|-------|--------|-------------|
| Bakery FAQ bot (200 questions/day) | Claude Haiku | 3M/month | **$0.75** |
| 500 product descriptions (one-time) | Haiku | 150K total | **$0.04** |
| 30 review responses/day | GPT-4o-mini | 1.5M/month | **$0.30** |
| 50 email draft replies/day | GPT-4o-mini | 2.5M/month | **$0.50** |
| Zapier automation (100 tasks free, 750 for $20) | — | — | **$0–20** |

> The API cost is almost never the bottleneck. It's the **time to set it up**.

---

## Use Case 1: Restaurant / Café / Food & Beverage

### The Problem
Staff spend hours answering "Do you have vegan options?", "Can I book for 8 people?", "What time do you close?" and writing Google review responses.

### Architecture — Website FAQ Chatbot

```mermaid
flowchart TD
    V([Website visitor]) -->|types question| W[Tidio / Typebot widget]
    W -->|system prompt + question| API[Claude Haiku API]
    API -->|answer| W
    W -->|displays response| V

    subgraph System Prompt loaded once
      SP1[Business name, hours, address]
      SP2[Full menu with prices & allergens]
      SP3[Booking policy, group sizes]
      SP4[Top 20 FAQs]
      SP5[Fallback: 'Call us at 555-0100']
    end

    style API fill:#f3e8ff,stroke:#9333ea
    style W fill:#fef9c3,stroke:#eab308
```

**Tier:** 1 (no-code, 2 hours) | **Cost:** $0–5/month

**The exact system prompt to paste:**
```
You are the friendly assistant for [Restaurant Name].

HOURS: Mon–Thu 11am–9pm, Fri–Sat 11am–10pm, Sun 12pm–8pm
ADDRESS: [address]
PHONE: [phone] (for reservations over 6 people, always give the phone number)

MENU (key items):
- Margherita Pizza — $14, vegan-friendly, gluten-free crust available +$3
- House Burger — $16, can be made vegetarian with Beyond patty
- [add your top 10 items with prices]

BOOKING: We accept walk-ins. For parties over 6, call directly.
ALLERGENS: Ask staff about specific allergens — we can't guarantee cross-contamination.

If you don't know the answer, say: "Great question — give us a call at [phone] and we'll help you!"
Keep all replies under 3 sentences. Be warm and friendly.
```

### Architecture — Review Response Pipeline

```mermaid
sequenceDiagram
    participant G as Google / Yelp
    participant Z as Zapier
    participant LLM as GPT-4o-mini
    participant GM as Gmail (Draft)
    participant O as Owner

    G->>Z: New review posted (trigger)
    Z->>LLM: Review text + brand voice prompt
    LLM->>Z: Drafted response
    Z->>GM: Create Gmail draft
    GM->>O: Opens Gmail, sees draft
    O->>G: Edits if needed → posts response
    Note over O,G: Saves 10 min per review<br/>Never auto-posts
```

**Zapier prompt template:**
```
You write Google review responses for [Restaurant Name], a casual Italian restaurant in [City].

Brand voice: warm, genuine, grateful — never corporate or defensive.

Rules:
- Always thank the reviewer by name if given
- Reference 1 specific thing they mentioned
- For negative reviews: apologize genuinely, offer to make it right, give the owner's direct email
- Keep it under 80 words
- Never use: "We appreciate your feedback", "Thank you for taking the time"

Review to respond to:
{{review_text}}
Rating: {{star_rating}}/5
```

---

## Use Case 2: Retail / E-commerce (Small)

### The Problem
Writing 500 product descriptions manually takes weeks. Customer emails pile up. SEO meta descriptions are copy-pasted lazily.

### Architecture — Bulk Product Description Generator

```mermaid
flowchart LR
    CSV[products.csv\nname, category, material,\ndimensions, color, price] --> Script[Python script\n~80 lines]
    Script -->|one row at a time| API[Claude Haiku\n$0.25/1M tokens]
    API --> Script
    Script --> OUT[products_with_descriptions.csv]
    OUT --> Shop[Shopify / WooCommerce\nCSV import]

    style CSV fill:#dbeafe,stroke:#3b82f6
    style OUT fill:#dcfce7,stroke:#22c55e
    style API fill:#f3e8ff,stroke:#9333ea
```

**The 80-line script:**
```python
import anthropic, csv, time

client = anthropic.Anthropic(api_key="YOUR_KEY")

PROMPT = """Write a compelling 100-word product description for an e-commerce store.

Product: {name}
Category: {category}
Material: {material}
Dimensions: {dimensions}
Color: {color}
Price: {price}

Rules:
- Lead with the lifestyle benefit, not the spec
- Include 1 sensory detail (how it feels / looks / sounds)
- End with a soft call-to-action
- Never start with "Introducing" or "This product"
- Tone: friendly, confident, modern"""

with open('products.csv') as f_in, open('products_with_descriptions.csv', 'w') as f_out:
    reader = csv.DictReader(f_in)
    writer = csv.DictWriter(f_out, fieldnames=reader.fieldnames + ['description'])
    writer.writeheader()
    for row in reader:
        response = client.messages.create(
            model="claude-haiku-4-5",
            max_tokens=200,
            messages=[{"role": "user", "content": PROMPT.format(**row)}]
        )
        row['description'] = response.content[0].text
        writer.writerow(row)
        time.sleep(0.1)  # stay under rate limit
        print(f"Done: {row['name']}")
```

**Cost for 500 products:** 500 × (150 input + 200 output) tokens = 175K tokens → **$0.04 total**

---

## Use Case 3: Small Law Firm / Solo Attorney

### The Problem
Drafting NDAs, retainer letters, and client intake summaries takes 45–90 minutes each. Client data is **privileged** — it cannot go to consumer AI tools.

### The Critical Constraint — Where the Data Goes

```mermaid
flowchart TD
    PHI[Client Data\nname, matter, privileged details] --> SAFE{HIPAA/Privilege safe?}
    SAFE -->|✅ YES| AZ[Azure OpenAI\nBAA available]
    SAFE -->|✅ YES| OLLAMA[Ollama on laptop\nMistral 7B / Llama 3\nnothing leaves device]
    SAFE -->|✅ YES| AWS[AWS Bedrock\nBAA available]
    SAFE -->|❌ NO| CHAT[ChatGPT.com\nconsumer free tier]
    SAFE -->|❌ NO| STD[Standard Anthropic API\nno BAA by default]

    style AZ fill:#dcfce7,stroke:#22c55e
    style OLLAMA fill:#dcfce7,stroke:#22c55e
    style AWS fill:#dcfce7,stroke:#22c55e
    style CHAT fill:#fee2e2,stroke:#ef4444
    style STD fill:#fee2e2,stroke:#ef4444
```

> **Solo attorney best path:** Ollama (free) + Mistral 7B on your MacBook. Zero cost, zero data leaves your device, works offline.

### Architecture — NDA Drafting Assistant

**Tier:** 1–2 | **Cost:** $0 (Ollama) | **Setup:** 1 hour

**System prompt (Ollama / local model):**
```
You are a legal drafting assistant for [Firm Name].

You draft professional legal documents from client notes provided by the attorney.
You do NOT give legal advice — you only draft documents for the attorney's review.
The attorney must review and approve every output before it is sent to any client.

FIRM STANDARD NDA CLAUSES:
1. Definition of Confidential Information: [paste your standard clause]
2. Obligations of Receiving Party: [paste your standard clause]
3. Exclusions: [paste your standard clause]
4. Term: Default 2 years unless specified
5. Governing Law: [Your state], [Your county] County courts

When drafting, flag any blanks the attorney must fill in with [ATTORNEY: ___].
```

---

## Use Case 4: Medical / Dental / Healthcare Practice

### HIPAA Architecture Decision Tree

```mermaid
flowchart TD
    START([AI use case in healthcare]) --> PHI_CHECK{Does it process PHI?\npatient name, DOB,\ndiagnosis, medications}
    PHI_CHECK -->|No PHI involved| OPEN[Any provider OK\nStandard OpenAI / Anthropic API]
    PHI_CHECK -->|Yes, PHI involved| BAA{Provider with\nsigned BAA?}
    BAA -->|Yes| SECURE[✅ Compliant\nAzure OpenAI\nAWS Bedrock\nOllama on-prem]
    BAA -->|No| BLOCK[❌ ILLEGAL\nFine: $100–$50,000\nper violation]

    OPEN --> EX1["Examples:\n• Website FAQ bot\n• Appointment reminders\n• Generic health content"]
    SECURE --> EX2["Examples:\n• SOAP note generation\n• Patient intake summary\n• Prescription summaries"]
    BLOCK --> EX3["Never send PHI to:\n• ChatGPT.com\n• Standard Claude.ai\n• Standard API without BAA"]

    style SECURE fill:#dcfce7,stroke:#22c55e
    style BLOCK fill:#fee2e2,stroke:#ef4444
    style OPEN fill:#dbeafe,stroke:#3b82f6
```

### Architecture — Voice Note → SOAP Note

```mermaid
sequenceDiagram
    participant D as Doctor
    participant A as iOS Shortcuts
    participant W as Whisper API (Azure)
    participant L as Azure OpenAI GPT-4o
    participant EHR as EHR System

    D->>A: Records 60-second voice note post-appointment
    A->>W: Sends audio file (PHI-safe — Azure)
    W->>A: Returns transcript
    A->>L: Transcript + SOAP format prompt
    L->>A: Structured SOAP note
    A->>D: Displays note for review
    D->>EHR: Edits if needed → copies into patient record
    Note over D,EHR: 60 seconds of work instead of 10 minutes typing
```

**Transcription + SOAP prompt:**
```
Convert this doctor's voice note into a structured SOAP note.

Format exactly as:
SUBJECTIVE: (patient-reported symptoms and history in this visit)
OBJECTIVE: (observations, vitals, examination findings)
ASSESSMENT: (diagnosis or differential)
PLAN: (treatment, medications, follow-up)

Flag anything unclear with [UNCLEAR: ...] for the doctor to fill in.
Never invent or assume clinical information not stated.

Voice note transcript:
{transcript}
```

**Cost:** Whisper Azure ~$0.006/minute × 1 min = **$0.006 per note**. GPT-4o ~$0.03 per note. Total: **$0.036/appointment**.

---

## Use Case 5: Real Estate Agency (Small)

### Architecture — Full AI Workflow

```mermaid
flowchart TD
    subgraph Inputs
      NOTES[Agent's property notes\nbeds/baths/sqft/features/price]
      PHOTOS[Property photos]
      COMPS[Comparable sales data]
    end

    subgraph AI Layer
      LIST[Listing Generator\nGPT-4o + prompt template\n→ MLS description in 30s]
      LEAD[Lead Follow-up Personalizer\nZapier: new lead → AI drafts\npersonal email referencing inquiry]
      REPORT[Market Report\nPython: scrape comps → AI summarizes\n→ monthly PDF for clients]
    end

    subgraph Outputs
      MLS[MLS Listing]
      EMAIL[Personalized email drafts\nin Gmail for agent review]
      PDF[Monthly market report PDF]
    end

    NOTES --> LIST --> MLS
    LEAD --> EMAIL
    COMPS --> REPORT --> PDF

    style LIST fill:#fef9c3,stroke:#eab308
    style LEAD fill:#dcfce7,stroke:#22c55e
    style REPORT fill:#dbeafe,stroke:#3b82f6
```

**Property listing prompt:**
```
Write a compelling MLS listing from these agent notes.

NOTES: {agent_notes}

Requirements:
- 150–180 words exactly
- First sentence: lifestyle hook (not "This home features...")
- Include: beds/baths/sqft naturally in the copy
- Highlight the 3 best features with emotional language
- End with neighborhood appeal + call-to-action
- Avoid: "stunning", "beautiful", "dream home", "rare find", "won't last long"

Format:
HEADLINE: (8 words max, compelling hook)
BODY: (the full listing copy)
```

---

## Use Case 6: Local Service Business (HVAC, Plumber, Electrician)

### Architecture — Voice Note → Invoice → Email

```mermaid
flowchart LR
    VOICE[Technician records\n60-second voice note\nin truck after job] -->|iPhone Shortcuts\nor Android app| WHISPER[Whisper API\ntranscription\n$0.006/min]
    WHISPER -->|raw transcript| GPT[GPT-4o-mini\nformats into:\n• job report\n• itemized invoice\n• parts list]
    GPT -->|structured output| ZAPIER[Zapier]
    ZAPIER -->|PDF via DocuSeal| CUST[Customer email\nwith PDF invoice]
    ZAPIER -->|copy| OWNER[Owner's Gmail]

    style VOICE fill:#fef9c3,stroke:#eab308
    style GPT fill:#f3e8ff,stroke:#9333ea
    style CUST fill:#dcfce7,stroke:#22c55e
```

**What the technician says (raw):**
> "Fixed the main shutoff valve, 2 hours work, parts: 1 ball valve $45, 2 couplings $12 each, labor $280, customer was happy, follow up in 6 months"

**Invoice formatting prompt:**
```
Convert this technician's voice note into a professional job report and invoice.

Business: [Business Name]
Technician: {tech_name}
Date: {today}

Voice note transcript:
{transcript}

Output as JSON:
{
  "job_summary": "2-3 sentence professional description of work performed",
  "line_items": [{"description": "...", "quantity": 1, "unit_price": 45.00}],
  "subtotal": 0,
  "tax": 0,
  "total": 0,
  "follow_up_note": "any follow-up mentioned",
  "customer_message": "1 sentence friendly note to customer"
}

Calculate totals correctly. Flag any unclear amounts with null.
```

**Total cost per job:** Whisper $0.006 + GPT-4o-mini $0.01 = **$0.016 per invoice**. At 10 jobs/day: $5/month.

---

## Use Case 7: Freelancer / Consultant / Agency

### Architecture — Proposal System

```mermaid
flowchart TD
    BRIEF[Client brief\n2–3 sentences] --> SYS[Saved system prompt\nin Claude.ai / ChatGPT]

    subgraph System Prompt once
      RATE[Your rate card]
      DELIV[Standard deliverable definitions]
      TONE[Tone: confident, specific, no fluff]
      EX[2 past proposal excerpts as style examples]
    end

    SYS --> DRAFT[Full proposal draft\nin 30 seconds]
    DRAFT --> REVIEW[Freelancer reviews\n15–20 min editing]
    REVIEW --> SEND[Sent to client]

    SYS --> RATE
    SYS --> DELIV
    SYS --> TONE
    SYS --> EX

    style DRAFT fill:#fef9c3,stroke:#eab308
    style SYS fill:#f3e8ff,stroke:#9333ea
```

**Time saved:** 3 hours → 20 minutes. **Cost:** $0 (Claude.ai free tier handles 6–10 proposals/month).

**The system prompt to save:**
```
You write project proposals for [Your Name / Agency Name], a [your niche] freelancer/agency.

RATE CARD:
- Discovery call: free
- Website design (5-page): $3,500–5,000, 4–6 weeks
- Monthly retainer (10 hrs): $2,200/month
- [add your services]

STANDARD DELIVERABLES (use these exact descriptions):
- Discovery Session: 90-min stakeholder interview + competitive audit + written brief
- [add your deliverables]

PROPOSAL STRUCTURE — always use this exact structure:
1. Executive Summary (3 sentences: problem → solution → outcome)
2. Scope of Work (bulleted deliverables)
3. Timeline (table: phase, deliverables, weeks)
4. Investment (table: item, price)
5. Next Steps (2 bullet points, specific)

TONE: specific, confident, no buzzwords. Lead with the client's problem, not your credentials.
```

---

## Use Case 8: Education / Tutoring / Coaching

### Architecture — Personalized Learning Content Generator

```mermaid
flowchart LR
    STUDENT[Student profile\ngrade, subject, weak areas\nlearning style] --> PROMPT[Tutor system prompt\nwith curriculum context]
    PROMPT --> LLM[Claude Sonnet\nor GPT-4o]
    LLM --> Q[Practice questions\ntargeted to weak areas]
    LLM --> EX[Explanations\nin student's language]
    LLM --> PLAN[Weekly study plan\nprioritizing gaps]

    style LLM fill:#f3e8ff,stroke:#9333ea
    style Q fill:#dcfce7,stroke:#22c55e
    style EX fill:#dbeafe,stroke:#3b82f6
    style PLAN fill:#fef9c3,stroke:#eab308
```

**Tutor prompt (saves per student, reuse each session):**
```
You are a patient, encouraging tutor for {student_name}, a {grade} student.

CURRENT UNIT: {unit}
KNOWN WEAK AREAS: {weak_areas}
LEARNING STYLE: {learning_style — visual/verbal/example-first/etc}
WHAT THEY'VE MASTERED: {mastered_topics}

Rules:
- Use analogies to things the student already knows
- When they get something wrong, never say "wrong" — say "close, let's try it this way"
- After explaining, ask a check question to confirm understanding
- Keep vocabulary appropriate for {grade} level
- If a concept needs 3 different explanations before they get it, that's normal — be patient
```

---

## Use Case 9: Content Creator / Social Media

### The One-to-Many Content System

```mermaid
flowchart TD
    SOURCE[One long-form piece\nblog post / podcast / video] --> AI[LLM repurposing prompt]

    AI --> TW[Twitter/X thread\n8 tweets, hook-first]
    AI --> LI[LinkedIn post\n200 words, professional]
    AI --> IG[Instagram caption\n150 chars + hashtags]
    AI --> EM[Email newsletter\n100-word paragraph]
    AI --> TK[TikTok script\n60-second, hook-first]
    AI --> DECK[Slide deck outline\n5 slides + bullets]

    style SOURCE fill:#dbeafe,stroke:#3b82f6
    style AI fill:#f3e8ff,stroke:#9333ea
```

**The repurposing prompt:**
```
You are a content strategist for [Creator Name], a [niche] creator with [audience description].

Brand voice: [3 adjectives — e.g. "direct, nerdy, optimistic"]
Audience: [who they are and what they care about]

From the content below, generate ALL of the following in one response:

1. TWITTER THREAD (8 tweets)
   - Tweet 1: hook that makes people stop scrolling (a surprising stat, contrarian take, or strong opinion)
   - Tweets 2–7: one idea per tweet, short sentences, no filler
   - Tweet 8: summary + CTA
   - Format: 1/ ... 2/ ... etc

2. LINKEDIN POST (200 words, professional tone, 1 line break per paragraph, 3 relevant hashtags)

3. INSTAGRAM CAPTION (under 150 characters for the visible part, then 10 hashtags after line break)

4. EMAIL NEWSLETTER PARAGRAPH (100 words, conversational, written as if to one person)

5. TIKTOK/REEL SCRIPT (60-second spoken script, hook in first 3 seconds, natural spoken language)

6. SLIDE DECK OUTLINE (5 slides: title + 3 bullet points each, no full sentences)

Content to repurpose:
{your_content}
```

---

## Use Case 10: Universal Weekend Starter Kit

> These 3 automations work for **any** small business and take 1 weekend to set up.

```mermaid
gantt
    title Weekend AI Setup Timeline
    dateFormat  HH:mm
    axisFormat %H:%M

    section Saturday Morning
    Website FAQ Chatbot (Tidio + OpenAI)     :a1, 09:00, 3h

    section Saturday Afternoon
    Email Reply Drafts (Zapier + GPT-4o-mini) :a2, 13:00, 3h

    section Sunday
    Monthly Content Batch (Claude.ai manual)  :a3, 10:00, 2h
    Test all three workflows                  :a4, 13:00, 1h
```

### Automation 1 — Website FAQ Chatbot (Sat morning, 3 hours)

**Stack:** Tidio free tier + OpenAI API key | **Cost:** $0–5/month

Steps:
1. Sign up at tidio.com (free tier)
2. Connect your OpenAI API key in Settings → Integrations
3. Set the system prompt (use the template from Use Case 1 above, adapted for your business)
4. Copy the embed widget code → paste before `</body>` in your website HTML
5. Test 10 questions yourself before going live

### Automation 2 — Email Reply Drafts (Sat afternoon, 3 hours)

**Stack:** Zapier free tier (100 tasks/month) + Gmail + GPT-4o-mini | **Cost:** $0–20/month

Zapier flow:
```
Trigger: New email in Gmail (filtered to business inbox, exclude newsletter unsubscribes)
  ↓
Filter: Only if subject doesn't contain "unsubscribe" or "noreply"
  ↓
AI step (OpenAI): 
  Prompt: "You draft email replies for [Business]. 
           Email: {{email_body}}
           Write a helpful, friendly reply under 150 words.
           Our info: [hours/policies/contact]"
  ↓
Action: Create Gmail draft (NEVER auto-send — always human review)
```

### Automation 3 — Monthly Content Batch (Sunday, 2 hours)

**Stack:** Claude.ai free tier | **Cost:** $0

Do this once a month manually — no automation needed for a monthly batch:
1. Open Claude.ai, paste your saved system prompt with brand voice + business info
2. Ask: *"Create a 4-week social media content calendar with 3 posts/week. For each: platform, content type, hook sentence, full caption."*
3. Ask: *"Write next month's email newsletter intro + 3 topic paragraphs."*
4. Copy results into Buffer / Mailchimp / your scheduler

**Total monthly cost for all three:** $5–25/month

---

## What NOT to Do

| ❌ Mistake | ✅ Instead | Why |
|-----------|-----------|-----|
| Auto-post AI content to social media | Always review before posting | One bad post damages the brand permanently |
| Send PHI to standard ChatGPT | Use Azure OpenAI or Ollama | HIPAA violation: $100K–$2M fine |
| Fine-tune a model for 10 requests/week | Use prompting | Fine-tuning costs $500–5000 and weeks of work |
| Subscribe to 5 specialized SaaS tools | One LLM API + Zapier | You'll spend $200/month and maintain 5 logins |
| Use AI for final legal/medical documents | AI drafts, human reviews and signs | Liability — the professional is always responsible |
| Build RAG when it fits in a system prompt | Paste the data into the system prompt | RAG is for when your context won't fit — most SMB knowledge bases are 2–10 pages |
| Use GPT-4o for a simple FAQ bot | Use Haiku or GPT-4o-mini | 10–20× cheaper, same quality for simple Q&A |

---

## Interview Quick Reference

**Q: A small business asks you to design an AI assistant. What's your first question?**
> "What does your team do today that takes the most time and is the most repetitive?" — start with the highest-ROI workflow, not the most technically interesting one.

**Q: When would you NOT use a no-code tool?**
> When the business needs: (1) multi-user access with different permissions, (2) persistent memory across sessions, (3) integration with an internal database, or (4) custom UI that a widget can't provide. All of these push you to Tier 4.

**Q: A clinic wants AI to transcribe doctor notes. Walk me through the architecture.**
> Azure OpenAI or AWS Bedrock (BAA required for PHI) → Whisper for transcription → GPT-4o for SOAP formatting → doctor reviews → copies to EHR. Never use consumer ChatGPT for PHI. Never auto-write to the medical record.

**Q: What's the most common mistake small businesses make with AI?**
> Over-engineering. They want a custom RAG system when a 500-token system prompt solves the problem. Start with the simplest thing that could work. Add complexity only when you hit a real wall.

**Q: How do you decide between Tier 1, 2, and 3?**
> Tier 1 if there's a no-code tool that fits. Tier 2 if it needs to connect two or more external systems. Tier 3 if it's a one-time batch job or needs custom logic that no-code can't express.
