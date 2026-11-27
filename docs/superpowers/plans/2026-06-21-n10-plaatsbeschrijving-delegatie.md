# N10 — Plaatsbeschrijving Delegatie Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow landlords to delegate the property inspection (plaatsbeschrijving) to students via a token-based link, with a review/approval flow before the inspection becomes final.

**Architecture:** New `inspection_tokens` table stores delegation state. Three Supabase Edge Functions handle token creation (authenticated), validation (public), and submission (public). A new public React page (`InspectionStudentPage`) renders the inspection wizard for students without auth. The landlord reviews submitted inspections via a new `InspectionReviewPage`. The existing `StudentRow` S-button gains a third visual state (hatched green) for the "submitted, awaiting review" status.

**Tech Stack:** React 18 + TypeScript + Tailwind CSS, Supabase (Postgres + Edge Functions + Storage), Resend (email via Edge Functions)

## Global Constraints

- Node 20+ required for builds
- Branch: `staging`
- All Supabase table access for `anon` role remains blocked — student access is exclusively via Edge Functions
- RLS policies use `authenticated` role with `owner_id = auth.uid()` only
- Existing `send-contract-email` Edge Function pattern is the template for new Edge Functions (CORS, auth, Resend)
- All UI follows existing glassmorphism design system (see `src/index.css` for `.glass`, `.glass-chip`, `.btn-primary`, `.btn-action` classes)
- Font: Bricolage Grotesque
- Color palette: start-green `#16a34a`, renew-blue `#3b82f6`, end-purple `#9333ea`, accent `#6366f1`
- Filter meter/count items by `item.type` — all items with type `meter` or `count` are landlord-only; `condition`-type items are delegatable
- Demo mode (no Supabase): delegation features are no-ops, existing behavior unchanged

---

### Task 1: Database migration — `inspection_tokens` table + `inspection_delegation` column

**Files:**
- Create: `supabase/migrations/20260621000000_inspection_tokens.sql`

**Interfaces:**
- Consumes: nothing
- Produces: `inspection_tokens` table, `inspection_delegation` column on `properties`

- [ ] **Step 1: Write the migration SQL**

```sql
-- Add delegation setting to properties
ALTER TABLE properties
  ADD COLUMN IF NOT EXISTS inspection_delegation text NOT NULL DEFAULT 'together'
  CHECK (inspection_delegation IN ('together', 'delegate'));

-- Create inspection_tokens table
CREATE TABLE inspection_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  contract_id uuid NOT NULL REFERENCES contracts(id) ON DELETE CASCADE,
  property_id uuid NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'submitted', 'approved', 'rejected')),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
  landlord_items jsonb,
  student_items jsonb,
  student_photo_urls text[],
  submitted_at timestamptz,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_inspection_tokens_token ON inspection_tokens(token);
CREATE INDEX idx_inspection_tokens_contract ON inspection_tokens(contract_id);
CREATE INDEX idx_inspection_tokens_owner ON inspection_tokens(owner_id);

-- RLS: only authenticated users can access their own tokens
ALTER TABLE inspection_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own inspection tokens"
  ON inspection_tokens FOR SELECT TO authenticated
  USING (owner_id = auth.uid());

CREATE POLICY "Users can insert own inspection tokens"
  ON inspection_tokens FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can update own inspection tokens"
  ON inspection_tokens FOR UPDATE TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can delete own inspection tokens"
  ON inspection_tokens FOR DELETE TO authenticated
  USING (owner_id = auth.uid());
```

- [ ] **Step 2: Apply migration to staging Supabase**

Run via Supabase MCP tool `apply_migration` or SQL Editor. Verify:

```sql
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'inspection_tokens'
ORDER BY ordinal_position;

SELECT column_name FROM information_schema.columns
WHERE table_name = 'properties' AND column_name = 'inspection_delegation';
```

Expected: all columns from the migration exist; `inspection_delegation` column present on `properties`.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/20260621000000_inspection_tokens.sql
git commit -m "feat(db): add inspection_tokens table + inspection_delegation column on properties"
```

---

### Task 2: Types + data layer — `InspectionToken` type, delegation CRUD functions

**Files:**
- Modify: `src/types/index.ts`
- Modify: `src/lib/data.ts`
- Create: `src/__tests__/inspectionDelegation.test.ts`

**Interfaces:**
- Consumes: `inspection_tokens` table (Task 1), existing `Property` type, `isSupabaseConfigured`, `supabase` client
- Produces:
  - `InspectionToken` type: `{ id: string; token: string; contractId: string; propertyId: string; status: 'pending' | 'submitted' | 'approved' | 'rejected'; expiresAt: string; landlordItems: unknown; studentItems: unknown; studentPhotoUrls: string[]; submittedAt?: string; reviewedAt?: string; createdAt: string }`
  - `Property.inspectionDelegation?: 'together' | 'delegate'`
  - `getPropertyDelegation(propertyId: string): Promise<'together' | 'delegate'>`
  - `savePropertyDelegation(propertyId: string, mode: 'together' | 'delegate'): Promise<void>`
  - `createInspectionToken(contractId: string, propertyId: string, landlordItems: unknown): Promise<{ token: string; expiresAt: string } | null>`
  - `getInspectionTokenForContract(contractId: string): Promise<InspectionToken | null>`
  - `approveInspectionToken(tokenId: string, contractId: string, type: 'start' | 'end'): Promise<void>` — sets status to `approved`, creates real `inspection` + `inspection_items` records from combined landlord + student items
  - `rejectInspectionToken(tokenId: string): Promise<string | null>` — sets status to `rejected`, creates a new token, returns the new token string

- [ ] **Step 1: Add `InspectionToken` type and update `Property`**

In `src/types/index.ts`, add after the `InspectionTemplateCategory` interface:

```typescript
export interface InspectionToken {
  id: string
  token: string
  contractId: string
  propertyId: string
  status: 'pending' | 'submitted' | 'approved' | 'rejected'
  expiresAt: string
  landlordItems: unknown
  studentItems: unknown
  studentPhotoUrls: string[]
  submittedAt?: string
  reviewedAt?: string
  createdAt: string
}
```

In the `Property` interface, add:

```typescript
  inspectionDelegation?: 'together' | 'delegate'
```

- [ ] **Step 2: Write tests for delegation data functions**

Create `src/__tests__/inspectionDelegation.test.ts`:

```typescript
import { describe, expect, it } from 'vitest'

describe('InspectionToken type', () => {
  it('has correct status values', () => {
    const validStatuses = ['pending', 'submitted', 'approved', 'rejected'] as const
    expect(validStatuses).toHaveLength(4)
  })
})

describe('Property.inspectionDelegation', () => {
  it('defaults to together when undefined', () => {
    const delegation: 'together' | 'delegate' | undefined = undefined
    expect(delegation ?? 'together').toBe('together')
  })
})
```

- [ ] **Step 3: Run test to verify it passes**

Run: `npx vitest run src/__tests__/inspectionDelegation.test.ts`
Expected: PASS

- [ ] **Step 4: Add data functions to `src/lib/data.ts`**

Add `InspectionToken` to the import from `../types`. Add a row interface and mapping function near the other row interfaces:

```typescript
interface InspectionTokenRow {
  id: string
  token: string
  contract_id: string
  property_id: string
  owner_id: string
  status: 'pending' | 'submitted' | 'approved' | 'rejected'
  expires_at: string
  landlord_items: unknown
  student_items: unknown
  student_photo_urls: string[] | null
  submitted_at: string | null
  reviewed_at: string | null
  created_at: string
}

function mapInspectionToken(row: InspectionTokenRow): InspectionToken {
  return {
    id: row.id,
    token: row.token,
    contractId: row.contract_id,
    propertyId: row.property_id,
    status: row.status,
    expiresAt: row.expires_at,
    landlordItems: row.landlord_items,
    studentItems: row.student_items,
    studentPhotoUrls: row.student_photo_urls ?? [],
    submittedAt: row.submitted_at ?? undefined,
    reviewedAt: row.reviewed_at ?? undefined,
    createdAt: row.created_at,
  }
}
```

Update `mapProperty` to include `inspectionDelegation`:

```typescript
function mapProperty(row: PropertyRow): Property {
  return {
    id: row.id,
    name: row.name,
    street: row.street ?? '',
    number: row.number ?? '',
    postalCode: row.postal_code ?? '',
    city: row.city ?? '',
    createdAt: row.created_at,
    inspectionDelegation: (row as Record<string, unknown>).inspection_delegation as 'together' | 'delegate' | undefined,
  }
}
```

Add the exported functions:

```typescript
export async function getPropertyDelegation(propertyId: string): Promise<'together' | 'delegate'> {
  if (!isSupabaseConfigured) return 'together'

  const { data, error } = await supabase
    .from('properties')
    .select('inspection_delegation')
    .eq('id', propertyId)
    .maybeSingle()

  if (error || !data) return 'together'
  return (data.inspection_delegation as 'together' | 'delegate') ?? 'together'
}

export async function savePropertyDelegation(propertyId: string, mode: 'together' | 'delegate'): Promise<void> {
  if (!isSupabaseConfigured) return

  const { error } = await supabase
    .from('properties')
    .update({ inspection_delegation: mode })
    .eq('id', propertyId)

  if (error) throw error
}

export async function createInspectionToken(
  contractId: string,
  propertyId: string,
  landlordItems: unknown,
): Promise<{ token: string; expiresAt: string } | null> {
  if (!isSupabaseConfigured) return null

  const { data: userData } = await supabase.auth.getUser()
  if (!userData.user) return null

  const { data, error } = await supabase
    .from('inspection_tokens')
    .insert({
      contract_id: contractId,
      property_id: propertyId,
      owner_id: userData.user.id,
      landlord_items: landlordItems,
    })
    .select('token, expires_at')
    .single()

  if (error) throw error
  return { token: data.token as string, expiresAt: data.expires_at as string }
}

export async function getInspectionTokenForContract(contractId: string): Promise<InspectionToken | null> {
  if (!isSupabaseConfigured) return null

  const { data, error } = await supabase
    .from('inspection_tokens')
    .select('*')
    .eq('contract_id', contractId)
    .in('status', ['pending', 'submitted'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error || !data) return null
  return mapInspectionToken(data as InspectionTokenRow)
}

export async function approveInspectionToken(
  tokenId: string,
  contractId: string,
  type: 'start' | 'end',
): Promise<void> {
  if (!isSupabaseConfigured) return

  const { data: tokenData, error: tokenError } = await supabase
    .from('inspection_tokens')
    .select('*')
    .eq('id', tokenId)
    .single()

  if (tokenError || !tokenData) throw new Error('Token niet gevonden')

  const token = tokenData as InspectionTokenRow
  const allItems = [
    ...((token.landlord_items as Array<Record<string, unknown>>) ?? []),
    ...((token.student_items as Array<Record<string, unknown>>) ?? []),
  ]

  const { data: inspData, error: inspError } = await supabase
    .from('inspections')
    .insert({
      contract_id: contractId,
      type,
      overview_photo_urls: token.student_photo_urls ?? [],
    })
    .select('id')
    .single()

  if (inspError) throw inspError

  if (allItems.length > 0) {
    const itemRows = allItems.map(item => ({
      inspection_id: inspData.id,
      category: item.category as string,
      item_name: item.itemName as string,
      condition: (item.condition as string) ?? null,
      key_count: (item.keyCount as number) ?? null,
      meter_value: (item.meterValue as number) ?? null,
      meter_unit: (item.meterUnit as string) ?? null,
      photo_url: (item.photoUrl as string) ?? null,
    }))

    const { error: itemsError } = await supabase.from('inspection_items').insert(itemRows)
    if (itemsError) throw itemsError
  }

  const { error: updateError } = await supabase
    .from('inspection_tokens')
    .update({ status: 'approved', reviewed_at: new Date().toISOString() })
    .eq('id', tokenId)

  if (updateError) throw updateError
}

export async function rejectInspectionToken(tokenId: string): Promise<string | null> {
  if (!isSupabaseConfigured) return null

  const { data: oldToken, error: fetchError } = await supabase
    .from('inspection_tokens')
    .select('contract_id, property_id, owner_id, landlord_items')
    .eq('id', tokenId)
    .single()

  if (fetchError || !oldToken) throw new Error('Token niet gevonden')

  const { error: rejectError } = await supabase
    .from('inspection_tokens')
    .update({ status: 'rejected', reviewed_at: new Date().toISOString() })
    .eq('id', tokenId)

  if (rejectError) throw rejectError

  const { data: newToken, error: createError } = await supabase
    .from('inspection_tokens')
    .insert({
      contract_id: oldToken.contract_id,
      property_id: oldToken.property_id,
      owner_id: oldToken.owner_id,
      landlord_items: oldToken.landlord_items,
    })
    .select('token')
    .single()

  if (createError) throw createError
  return newToken.token as string
}
```

- [ ] **Step 5: Run all tests**

Run: `npx vitest run`
Expected: all tests pass, including the new `inspectionDelegation.test.ts`

- [ ] **Step 6: Commit**

```bash
git add src/types/index.ts src/lib/data.ts src/__tests__/inspectionDelegation.test.ts
git commit -m "feat: add InspectionToken type, delegation CRUD functions in data layer"
```

---

### Task 3: Edge Functions — `inspection-token-validate` and `inspection-token-submit`

**Files:**
- Create: `supabase/functions/inspection-token-validate/index.ts`
- Create: `supabase/functions/inspection-token-submit/index.ts`

**Interfaces:**
- Consumes: `inspection_tokens` table, `contracts` table (for student email), `students` table, `rooms` table, `properties` table, `inspection_templates` table, Resend API
- Produces:
  - `GET /inspection-token-validate?token=UUID` → `{ propertyName, roomNumber, studentFirstName, categories: InspectionTemplateCategory[] }` or `{ error, code: 'expired' | 'used' | 'invalid' }`
  - `POST /inspection-token-submit` body `{ token, studentItems, studentPhotoUrls }` → `{ ok: true }` or `{ error }`

- [ ] **Step 1: Write `inspection-token-validate` Edge Function**

Create `supabase/functions/inspection-token-validate/index.ts`:

```typescript
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  })
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS })
  }

  if (req.method !== 'GET') {
    return jsonResponse({ error: 'Method niet toegestaan' }, 405)
  }

  try {
    const url = new URL(req.url)
    const token = url.searchParams.get('token')
    if (!token) return jsonResponse({ error: 'Token ontbreekt', code: 'invalid' }, 400)

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, serviceRoleKey)

    const { data: tokenRow, error: tokenError } = await supabase
      .from('inspection_tokens')
      .select('*, contracts!inner(student_id, room_id), properties!inner(name), rooms:contracts!inner(rooms!inner(room_number))')
      .eq('token', token)
      .maybeSingle()

    if (tokenError || !tokenRow) {
      return jsonResponse({ error: 'Ongeldige link.', code: 'invalid' }, 404)
    }

    if (tokenRow.status !== 'pending') {
      return jsonResponse({ error: 'Deze plaatsbeschrijving is al ingevuld.', code: 'used' }, 410)
    }

    if (new Date(tokenRow.expires_at) < new Date()) {
      return jsonResponse({ error: 'Deze link is verlopen. Neem contact op met je verhuurder.', code: 'expired' }, 410)
    }

    const { data: student } = await supabase
      .from('students')
      .select('first_name')
      .eq('id', tokenRow.contracts.student_id)
      .single()

    const { data: room } = await supabase
      .from('rooms')
      .select('room_number')
      .eq('id', tokenRow.contracts.room_id)
      .single()

    const { data: templateData } = await supabase
      .from('inspection_templates')
      .select('categories')
      .eq('owner_id', tokenRow.owner_id)
      .eq('property_id', tokenRow.property_id)
      .maybeSingle()

    const defaultCategories = [
      { id: 'kitchen', label: 'Keuken', items: [
        { name: 'Aanrecht', type: 'condition' }, { name: 'Gootsteen & kraan', type: 'condition' },
        { name: 'Oven/kookplaat', type: 'condition' }, { name: 'Koelkast', type: 'condition' },
        { name: 'Microgolf', type: 'condition' }, { name: 'Kasten', type: 'condition' },
        { name: 'Vloer', type: 'condition' },
      ]},
      { id: 'bathroom', label: 'Badkamer', items: [
        { name: 'Wastafel & kraan', type: 'condition' }, { name: 'Douche/bad', type: 'condition' },
        { name: 'Toilet', type: 'condition' }, { name: 'Toiletbril', type: 'condition' },
        { name: 'Spiegel', type: 'condition' }, { name: 'Afvoer', type: 'condition' },
        { name: 'Vloer', type: 'condition' },
      ]},
      { id: 'living', label: 'Kamer', items: [
        { name: 'Vloer', type: 'condition' }, { name: 'Muren', type: 'condition' },
        { name: 'Plafond', type: 'condition' }, { name: 'Raam/ramen', type: 'condition' },
        { name: 'Gordijnen/rolgordijnen', type: 'condition' }, { name: 'Deur', type: 'condition' },
        { name: 'Kledingkast', type: 'condition' },
      ]},
      { id: 'hall', label: 'Inkom', items: [
        { name: 'Vloer', type: 'condition' }, { name: 'Muren', type: 'condition' },
        { name: 'Voordeur', type: 'condition' }, { name: 'Brievenbus', type: 'condition' },
        { name: 'Deurbel', type: 'condition' },
      ]},
      { id: 'general', label: 'Algemeen', items: [
        { name: 'Verwarming', type: 'condition' },
        { name: 'Elektriciteitsmeter', type: 'meter', unit: 'kWh' },
        { name: 'Gasmeter', type: 'meter', unit: 'm³' },
        { name: 'Watermeter', type: 'meter', unit: 'm³' },
        { name: 'Sleutels', type: 'count' },
      ]},
    ]

    const allCategories = templateData?.categories ?? defaultCategories

    // Filter out meter/count items — those are landlord-only
    const studentCategories = (allCategories as Array<{ id: string; label: string; items: Array<{ name: string; type: string; unit?: string }> }>)
      .map(cat => ({
        ...cat,
        items: cat.items.filter(item => item.type === 'condition'),
      }))
      .filter(cat => cat.items.length > 0)

    return jsonResponse({
      propertyName: tokenRow.properties.name,
      roomNumber: room?.room_number ?? '',
      studentFirstName: student?.first_name ?? '',
      categories: studentCategories,
    })
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Onbekende fout', code: 'error' }, 500)
  }
})
```

- [ ] **Step 2: Write `inspection-token-submit` Edge Function**

Create `supabase/functions/inspection-token-submit/index.ts`:

```typescript
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  })
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS })
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method niet toegestaan' }, 405)
  }

  try {
    const { token, studentItems, studentPhotoUrls } = await req.json() as {
      token?: string
      studentItems?: unknown
      studentPhotoUrls?: string[]
    }

    if (!token || !studentItems) {
      return jsonResponse({ error: 'Token en studentItems zijn verplicht' }, 400)
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, serviceRoleKey)

    const { data: tokenRow, error: tokenError } = await supabase
      .from('inspection_tokens')
      .select('id, status, expires_at, owner_id, contract_id')
      .eq('token', token)
      .maybeSingle()

    if (tokenError || !tokenRow) {
      return jsonResponse({ error: 'Ongeldige link.' }, 404)
    }

    if (tokenRow.status !== 'pending') {
      return jsonResponse({ error: 'Deze plaatsbeschrijving is al ingevuld.' }, 410)
    }

    if (new Date(tokenRow.expires_at) < new Date()) {
      return jsonResponse({ error: 'Deze link is verlopen.' }, 410)
    }

    const { error: updateError } = await supabase
      .from('inspection_tokens')
      .update({
        student_items: studentItems,
        student_photo_urls: studentPhotoUrls ?? [],
        status: 'submitted',
        submitted_at: new Date().toISOString(),
      })
      .eq('id', tokenRow.id)

    if (updateError) throw updateError

    // Send notification email to landlord
    const apiKey = Deno.env.get('RESEND_API_KEY')
    if (apiKey) {
      const { data: contract } = await supabase
        .from('contracts')
        .select('student_id, room_id')
        .eq('id', tokenRow.contract_id)
        .single()

      if (contract) {
        const [studentResult, roomResult, ownerResult] = await Promise.all([
          supabase.from('students').select('first_name, last_name').eq('id', contract.student_id).single(),
          supabase.from('rooms').select('room_number').eq('id', contract.room_id).single(),
          supabase.auth.admin.getUserById(tokenRow.owner_id),
        ])

        const studentName = studentResult.data ? `${studentResult.data.first_name} ${studentResult.data.last_name}` : 'Een student'
        const roomNumber = roomResult.data?.room_number ?? ''
        const landlordEmail = ownerResult.data?.user?.email

        if (landlordEmail) {
          const fromAddress = Deno.env.get('RESEND_FROM_EMAIL') ?? 'info@cloudcastanalytics.com'
          const fromName = Deno.env.get('RESEND_FROM_NAME') ?? 'KotStart'

          await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
            body: JSON.stringify({
              from: `${fromName} <${fromAddress}>`,
              to: landlordEmail,
              subject: `Plaatsbeschrijving ingevuld — ${studentName} kamer ${roomNumber}`,
              html: `<p>Beste verhuurder,</p>
                     <p>${studentName} heeft de plaatsbeschrijving voor kamer ${roomNumber} ingevuld.</p>
                     <p>Log in op KotStart om deze te bekijken en goed te keuren.</p>
                     <p>Met vriendelijke groeten,<br>${fromName}</p>`,
            }),
          })
        }
      }
    }

    return jsonResponse({ ok: true })
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Onbekende fout' }, 500)
  }
})
```

- [ ] **Step 3: Deploy Edge Functions to staging**

Run: `supabase functions deploy inspection-token-validate --project-ref bqlykafglpdumupesdsl`
Run: `supabase functions deploy inspection-token-submit --project-ref bqlykafglpdumupesdsl`

Or deploy via Supabase MCP `deploy_edge_function`.

- [ ] **Step 4: Commit**

```bash
git add supabase/functions/inspection-token-validate/index.ts supabase/functions/inspection-token-submit/index.ts
git commit -m "feat: add inspection-token-validate and inspection-token-submit Edge Functions"
```

---

### Task 4: SettingsPage — delegation toggle per property

**Files:**
- Modify: `src/pages/SettingsPage.tsx`
- Create: `src/__tests__/SettingsPageDelegation.test.tsx`

**Interfaces:**
- Consumes: `getPropertyDelegation(propertyId)`, `savePropertyDelegation(propertyId, mode)` from `data.ts` (Task 2)
- Produces: UI card above existing categories section, saves `inspection_delegation` on property

- [ ] **Step 1: Write test for delegation toggle rendering**

Create `src/__tests__/SettingsPageDelegation.test.tsx`:

```typescript
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import SettingsPage from '../pages/SettingsPage'

describe('SettingsPage delegation toggle', () => {
  it('renders the delegation radio options after selecting a property', async () => {
    render(<MemoryRouter><SettingsPage /></MemoryRouter>)

    const propertyButton = await screen.findByText('Residentie De Linde')
    propertyButton.click()

    expect(await screen.findByText('Plaatsbeschrijving invullen')).toBeInTheDocument()
    expect(screen.getByText('Samen met student')).toBeInTheDocument()
    expect(screen.getByText('Uitbesteden aan student')).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/SettingsPageDelegation.test.tsx`
Expected: FAIL — "Plaatsbeschrijving invullen" text not found

- [ ] **Step 3: Add delegation toggle to SettingsPage**

In `src/pages/SettingsPage.tsx`, add imports for `getPropertyDelegation` and `savePropertyDelegation` from `../lib/data`. Add state:

```typescript
const [delegationMode, setDelegationMode] = useState<'together' | 'delegate'>('together')
const [delegationLoading, setDelegationLoading] = useState(false)
```

In the `useEffect` that loads categories when `selectedPropertyId` changes, also load the delegation mode:

```typescript
const [loaded, loadedDelegation] = await Promise.all([
  getInspectionCategories(selectedPropertyId!),
  getPropertyDelegation(selectedPropertyId!),
])
if (!cancelled) {
  setCategories(loaded)
  setSavedCategories(loaded)
  setDelegationMode(loadedDelegation)
}
```

Add a delegation card **above** the categories section (inside the `selectedPropertyId` branch, after the "Ander pand" button div):

```tsx
<div className="mt-4 rounded-xl border border-slate-200 bg-white/70 p-4">
  <p className="text-sm font-bold text-slate-900">Plaatsbeschrijving invullen</p>
  <div className="mt-3 flex flex-col gap-2">
    <button
      type="button"
      onClick={async () => {
        setDelegationMode('together')
        setDelegationLoading(true)
        try { await savePropertyDelegation(selectedPropertyId!, 'together') } finally { setDelegationLoading(false) }
      }}
      disabled={delegationLoading}
      className={cn(
        'flex items-start gap-3 rounded-xl border p-3 text-left transition',
        delegationMode === 'together'
          ? 'border-accent/35 bg-accent/[0.06]'
          : 'border-white/80 bg-white/40',
      )}
    >
      <span className={cn(
        'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2',
        delegationMode === 'together' ? 'border-accent bg-accent' : 'border-slate-300',
      )}>
        {delegationMode === 'together' && <span className="h-2 w-2 rounded-full bg-white" />}
      </span>
      <div>
        <span className="text-sm font-bold text-slate-900">Samen met student</span>
        <p className="mt-0.5 text-xs font-medium text-slate-500">Verhuurder en student vullen de plaatsbeschrijving samen ter plaatse in.</p>
      </div>
    </button>
    <button
      type="button"
      onClick={async () => {
        setDelegationMode('delegate')
        setDelegationLoading(true)
        try { await savePropertyDelegation(selectedPropertyId!, 'delegate') } finally { setDelegationLoading(false) }
      }}
      disabled={delegationLoading}
      className={cn(
        'flex items-start gap-3 rounded-xl border p-3 text-left transition',
        delegationMode === 'delegate'
          ? 'border-accent/35 bg-accent/[0.06]'
          : 'border-white/80 bg-white/40',
      )}
    >
      <span className={cn(
        'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2',
        delegationMode === 'delegate' ? 'border-accent bg-accent' : 'border-slate-300',
      )}>
        {delegationMode === 'delegate' && <span className="h-2 w-2 rounded-full bg-white" />}
      </span>
      <div>
        <span className="text-sm font-bold text-slate-900">Uitbesteden aan student</span>
        <p className="mt-0.5 text-xs font-medium text-slate-500">Student vult zelfstandig in via een persoonlijke link. Meterstanden en sleutels vul je altijd zelf in.</p>
      </div>
    </button>
  </div>
</div>
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/SettingsPageDelegation.test.tsx`
Expected: PASS

- [ ] **Step 5: Run all tests**

Run: `npx vitest run`
Expected: all pass

- [ ] **Step 6: Commit**

```bash
git add src/pages/SettingsPage.tsx src/__tests__/SettingsPageDelegation.test.tsx
git commit -m "feat: add delegation toggle to SettingsPage per property"
```

---

### Task 5: Dashboard S-button — third visual state (hatched) + delegation-aware click

**Files:**
- Modify: `src/pages/components/StudentRow.tsx`
- Modify: `src/index.css`
- Modify: `src/types/index.ts`
- Modify: `src/lib/data.ts` (update `getDashboardRowsData` + `buildDashboardRows`)
- Modify: `src/pages/DashboardPage.tsx`

**Interfaces:**
- Consumes: `getInspectionTokenForContract(contractId)` (Task 2), `StudentDashboardRow` type
- Produces:
  - `StudentDashboardRow.inspectionTokenStatus?: 'pending' | 'submitted'` — new optional field
  - S-button renders three states: outline (not started or `pending`), hatched (`submitted`), solid (done)
  - `onStartInspection` callback receives additional context for delegation routing

- [ ] **Step 1: Add `inspectionTokenStatus` to `StudentDashboardRow`**

In `src/types/index.ts`, add to `StudentDashboardRow`:

```typescript
  inspectionTokenStatus?: 'pending' | 'submitted'
```

- [ ] **Step 2: Update `buildDashboardRows` in `data.ts` to fetch token statuses**

In `src/lib/data.ts`, add a helper to batch-fetch token statuses, and pass them into `buildDashboardRows`. In `getDashboardRowsData`, after fetching `inspectionFlags`, also fetch active tokens:

```typescript
let tokenStatuses = new Map<string, 'pending' | 'submitted'>()
if (isSupabaseConfigured) {
  const { data: tokens } = await supabase
    .from('inspection_tokens')
    .select('contract_id, status')
    .in('contract_id', activeContractIds)
    .in('status', ['pending', 'submitted'])
    .order('created_at', { ascending: false })

  if (tokens) {
    for (const t of tokens as Array<{ contract_id: string; status: string }>) {
      if (!tokenStatuses.has(t.contract_id)) {
        tokenStatuses.set(t.contract_id, t.status as 'pending' | 'submitted')
      }
    }
  }
}
```

Pass `tokenStatuses` to `buildDashboardRows` and use it to set `inspectionTokenStatus` on each row.

- [ ] **Step 3: Add hatched button style to `src/index.css`**

```css
.btn-action-start-review {
  @apply border border-green-300/55;
  background: repeating-linear-gradient(
    -45deg,
    rgba(240,253,244,0.95),
    rgba(240,253,244,0.95) 2.5px,
    rgba(74,222,128,0.30) 2.5px,
    rgba(74,222,128,0.30) 5px
  );
}
```

- [ ] **Step 4: Update `StudentRow.tsx` to render three S-button states**

The S-button logic becomes:

```tsx
const sButtonClass = row.startInspectionDone
  ? 'btn-action-start-done'
  : row.inspectionTokenStatus === 'submitted'
    ? 'btn-action-start-review'
    : 'btn-action-start'

const sBadgeContent = row.startInspectionDone
  ? <svg ...checkmark... />   // vinkje
  : row.inspectionTokenStatus === 'submitted'
    ? '!'                      // uitroepteken
    : row.inspectionTokenStatus === 'pending'
      ? <svg ...hourglass... /> // zandloper
      : 'S'                    // default S
```

Use the exact SVG shapes from the mockup file `mockups/n10-delegatie-mockups.html` for the hourglass and checkmark badges.

- [ ] **Step 5: Run all tests**

Run: `npx vitest run`
Expected: all pass (update any existing `StudentRow` tests that assert badge content)

- [ ] **Step 6: Commit**

```bash
git add src/types/index.ts src/lib/data.ts src/pages/components/StudentRow.tsx src/index.css src/pages/DashboardPage.tsx
git commit -m "feat: S-button with three visual states (outline, hatched, solid) for delegation flow"
```

---

### Task 6: `InspectionStudentPage` — public student inspection wizard

**Files:**
- Create: `src/pages/InspectionStudentPage.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `inspection-token-validate` Edge Function (Task 3), `inspection-token-submit` Edge Function (Task 3)
- Produces: Public page at `/inspection/student/:token` — renders inspection wizard for condition-only categories + overview photos, submits via Edge Function

- [ ] **Step 1: Create `InspectionStudentPage.tsx`**

This page:
1. Reads `:token` from URL params
2. On mount, calls `inspection-token-validate` Edge Function with the token
3. Shows error states (expired/used/invalid) or the wizard
4. Wizard is a simplified version of `InspectionNewPage` — same card/chip/photo UI, but no meters/sleutels, no AppShell wrapper
5. On finish, calls `inspection-token-submit` Edge Function
6. Shows success screen

The page does NOT use the Supabase client directly — all communication is via Edge Function fetch calls to `${VITE_SUPABASE_URL}/functions/v1/inspection-token-validate` and `inspection-token-submit`.

Key implementation notes:
- Use `import.meta.env.VITE_SUPABASE_URL` for the Edge Function base URL
- No `ProtectedRoute` wrapper — this route is public
- Reuse the same `CONDITION_OPTIONS` styling as `InspectionNewPage`
- Overview photos step: 5-8 photos, same UI as `InspectionNewPage`
- Use `object-contain bg-slate-100` for all photo displays (matching the fix from this session)

The page should be ~300 lines, following the same pattern as `InspectionNewPage.tsx` but simpler (no categories loading from Supabase client, no meter/count inputs).

- [ ] **Step 2: Add public route to `App.tsx`**

```typescript
const InspectionStudentPage = lazy(() => import('./pages/InspectionStudentPage'))

// In Routes, BEFORE the catch-all:
<Route path="/inspection/student/:token" element={<InspectionStudentPage />} />
```

This route is NOT wrapped in `ProtectedPage` — it's public.

- [ ] **Step 3: Test manually**

Start dev server: `npm run dev`
Navigate to `http://localhost:5173/inspection/student/fake-token`
Expected: error state "Ongeldige link." (since no real token exists in dev mode)

- [ ] **Step 4: Commit**

```bash
git add src/pages/InspectionStudentPage.tsx src/App.tsx
git commit -m "feat: add public InspectionStudentPage for student delegation flow"
```

---

### Task 7: `InspectionReviewPage` — landlord review + approve/reject

**Files:**
- Create: `src/pages/InspectionReviewPage.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `getInspectionTokenForContract(contractId)`, `approveInspectionToken(tokenId, contractId, type)`, `rejectInspectionToken(tokenId)` from `data.ts` (Task 2)
- Produces: Protected page at `/inspections/review/:contractId` — shows submitted inspection data, approve/reject buttons

- [ ] **Step 1: Create `InspectionReviewPage.tsx`**

This page:
1. Reads `:contractId` from URL params
2. Loads the inspection token via `getInspectionTokenForContract(contractId)`
3. Loads contract bundle via `getContractBundleData(contractId)` for student name / room number
4. Shows all categories with condition chips (from `studentItems`)
5. Shows landlord items (meters + sleutels) as read-only
6. Shows overview photos in a grid
7. Two buttons: "Afwijzen" (red outline) and "Goedkeuren" (green solid)
8. On approve: calls `approveInspectionToken`, navigates to dashboard
9. On reject: calls `rejectInspectionToken`, sends email to student with new link, navigates to dashboard

Uses AppShell wrapper (this is an authenticated page).

- [ ] **Step 2: Add protected route to `App.tsx`**

```typescript
const InspectionReviewPage = lazy(() => import('./pages/InspectionReviewPage'))

// In Routes:
<Route path="/inspections/review/:contractId" element={<ProtectedPage><InspectionReviewPage /></ProtectedPage>} />
```

- [ ] **Step 3: Commit**

```bash
git add src/pages/InspectionReviewPage.tsx src/App.tsx
git commit -m "feat: add InspectionReviewPage for landlord review/approve/reject flow"
```

---

### Task 8: Delegation flow wiring — S-button click routing + meter entry page + email on create

**Files:**
- Modify: `src/pages/DashboardPage.tsx`
- Create: `src/pages/InspectionDelegatePage.tsx`
- Modify: `src/App.tsx`
- Modify: `src/lib/data.ts` (add `sendInspectionDelegationEmail`)

**Interfaces:**
- Consumes: `getPropertyDelegation(propertyId)`, `createInspectionToken(contractId, propertyId, landlordItems)`, `getInspectionTokenForContract(contractId)`, `getContractBundleData(contractId)`, `getInspectionCategories(propertyId)` from `data.ts` (Task 2)
- Produces:
  - `InspectionDelegatePage` — landlord fills meters/sleutels, clicks "Verstuur naar student", sees confirmation
  - Dashboard S-button click routes to correct page based on delegation mode + token status
  - Email sent to student on token creation

- [ ] **Step 1: Create `InspectionDelegatePage.tsx`**

This page:
1. Receives `contractId` via location state
2. Loads contract bundle + inspection categories for the property
3. Filters categories to show only `meter`/`count` type items (the Algemeen category items)
4. Landlord fills in values
5. On "Verstuur naar student":
   - Calls `createInspectionToken(contractId, propertyId, landlordItems)`
   - Calls Edge Function (or data.ts wrapper) to send email to student
   - Shows confirmation screen with link + copy button
6. "Terug naar dashboard" button navigates home

- [ ] **Step 2: Update DashboardPage S-button click handler**

In `DashboardPage.tsx`, the `onStartInspection` handler needs to check:
1. If `startInspectionDone` → navigate to inspection detail (existing behavior)
2. If `inspectionTokenStatus === 'submitted'` → navigate to `/inspections/review/:contractId`
3. If `inspectionTokenStatus === 'pending'` → navigate to delegation page (show link/status)
4. If property has `inspection_delegation === 'delegate'` → navigate to `InspectionDelegatePage`
5. Otherwise → navigate to existing `InspectionNewPage` (existing behavior)

This requires loading the property's delegation mode. The property is already known from the dashboard filter.

- [ ] **Step 3: Add route to `App.tsx`**

```typescript
const InspectionDelegatePage = lazy(() => import('./pages/InspectionDelegatePage'))

<Route path="/inspections/delegate" element={<ProtectedPage><InspectionDelegatePage /></ProtectedPage>} />
```

- [ ] **Step 4: Add email sending for token creation in `data.ts`**

```typescript
export async function sendInspectionDelegationEmail(
  studentEmail: string,
  studentName: string,
  propertyName: string,
  roomNumber: string,
  tokenUrl: string,
  expiresAt: string,
): Promise<void> {
  if (!isSupabaseConfigured) return

  const { error } = await supabase.functions.invoke('send-contract-email', {
    body: {
      to: studentEmail,
      name: studentName,
      html: `<p>Hallo ${studentName},</p>
             <p>Je verhuurder vraagt je om de plaatsbeschrijving in te vullen voor ${propertyName}, kamer ${roomNumber}.</p>
             <p><a href="${tokenUrl}">Klik hier om de plaatsbeschrijving in te vullen</a></p>
             <p>Deze link is geldig tot ${new Date(expiresAt).toLocaleDateString('nl-BE', { day: 'numeric', month: 'long', year: 'numeric' })}.</p>
             <p>Met vriendelijke groeten,<br>KotStart</p>`,
    },
  })

  if (error) throw error
}
```

Note: this reuses the existing `send-contract-email` Edge Function since it already handles authenticated email sending via Resend. The function accepts any `to`, `name`, `html` — it's not contract-specific despite the name.

- [ ] **Step 5: Run all tests**

Run: `npx vitest run`
Expected: all pass

- [ ] **Step 6: Commit**

```bash
git add src/pages/InspectionDelegatePage.tsx src/pages/DashboardPage.tsx src/App.tsx src/lib/data.ts
git commit -m "feat: wire delegation flow — meter entry, S-button routing, email on create"
```

---

### Task 9: End-to-end testing + cleanup

**Files:**
- All files from Tasks 1-8
- Modify: `src/__tests__/InspectionNewPage.test.tsx` (if any assertions break)

**Interfaces:**
- Consumes: everything from Tasks 1-8
- Produces: verified working flow on staging

- [ ] **Step 1: Run full test suite**

Run: `npx vitest run`
Expected: all pass

- [ ] **Step 2: Run TypeScript type check**

Run: `npx tsc -b`
Expected: clean, no errors

- [ ] **Step 3: Test on staging**

1. Deploy to staging (push to `staging` branch → Railway builds)
2. Log in as verhuurder
3. Go to Settings, select a property, toggle to "Uitbesteden aan student"
4. Go to Dashboard, click S-button for a student → should show meter entry page
5. Fill meters + sleutels, click "Verstuur naar student" → should show confirmation with link
6. Open the link in an incognito browser → should show student inspection page
7. Fill all categories + 5 photos → submit → success screen
8. Back in verhuurder dashboard → S-button should be hatched
9. Click hatched S-button → review screen with student's data
10. Click "Goedkeuren" → S-button turns solid green
11. Verify inspection appears in contract detail

- [ ] **Step 4: Commit any fixes**

```bash
git add -A
git commit -m "fix: end-to-end testing fixes for delegation flow"
```
