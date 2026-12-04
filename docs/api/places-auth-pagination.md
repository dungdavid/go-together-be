# API changes: Places authentication, ownership & pagination

Status: **planned** (not yet implemented) — spec for frontend to prepare against.
Date: 2026-11-30

## Summary of changes

1. All `/places` write endpoints (`POST`, `PATCH`, `DELETE`) now require a Bearer JWT.
2. `GET /places` (list) is now **paginated**. Auth is optional: with a valid token it returns the caller's own places (any privacy); without one, it returns `public` places across **all** users.
3. Every `Place` now has a `privacy` field: `"public"` or `"private"` (**default `"private"`**). `GET /places/:id` and nested `GET` endpoints don't require a token, but a `private` place is only visible to its owner — everyone else (including anonymous callers) gets `404 Not Found`, same as if the place didn't exist. If a token is sent and belongs to the owner, it's honored; no token still works for `public` places.
4. Nested write endpoints (create checklist item / food item / photo, and their update/delete) require a Bearer JWT and the caller must own the parent place.
5. Attempting to write to a place you don't own returns `403 Forbidden`.

All authenticated endpoints use the same header as the existing `GET /auth/me`:

```
Authorization: Bearer <accessToken>
```

---

## Places

### `GET /places` — list places (paginated)

**Auth:** optional.

- **With** a valid `Authorization: Bearer <accessToken>`: returns the caller's own places — any `privacy` value, same as before.
- **Without** a token (or with an invalid/expired one): returns `public` places **across all users** — a "browse" view for anonymous visitors. Your own `private` places never appear here unless you're authenticated as their owner.

**Query params:**

| Param | Type | Default | Notes |
|---|---|---|---|
| `page` | integer ≥ 1 | `1` | |
| `limit` | integer, 1–100 | `20` | |
| `perspective` | `shared` \| `partnerA` \| `partnerB` | — (omit = all) | optional, single value |

Example: `GET /places?page=2&limit=20&perspective=shared`

**Response `200`:**

```json
{
  "data": [
    {
      "id": "sa-pa",
      "userId": "a1b2c3",
      "name": "Sa Pa (Nóc Nhà Đông Dương)",
      "lat": 22.3364,
      "lng": 103.8438,
      "region": "Lào Cai · Tây Bắc",
      "visitedAt": "2026-10-12T00:00:00.000Z",
      "coverPhotoUrl": "https://picsum.photos/seed/sapa/800/600",
      "notes": "...",
      "perspective": "shared",
      "privacy": "private",
      "createdAt": "2026-11-20T08:00:00.000Z",
      "updatedAt": "2026-11-20T08:00:00.000Z",
      "checklist": [ { "id": "...", "placeId": "sa-pa", "label": "...", "done": true, "createdAt": "...", "updatedAt": "..." } ],
      "foodList": [ { "id": "...", "placeId": "sa-pa", "name": "...", "notes": null, "rating": 4, "photoUrl": null, "createdAt": "...", "updatedAt": "..." } ],
      "photos": [ { "id": "...", "placeId": "sa-pa", "url": "...", "caption": null, "createdAt": "..." } ]
    }
  ],
  "meta": {
    "page": 2,
    "limit": 20,
    "total": 57,
    "totalPages": 3
  }
}
```

> **Breaking change:** this endpoint currently returns a bare array (`Place[]`). It will return the `{ data, meta }` envelope above instead. Frontend code that does `response` or `response.map(...)` directly on the list must switch to `response.data.map(...)`.

**Errors:** none specific to auth — an invalid/expired token is treated as "no token" (falls back to the public, all-users view) rather than rejected.

---

### `GET /places/:id` — get one place

**Auth:** optional. Send `Authorization: Bearer <accessToken>` if you have one (needed to view your own `private` places); omit it to view `public` places anonymously.

**Response `200`:** same `Place` shape as one item of `data[]` above (now includes `userId` and `privacy`).

**Errors:** `404 Not Found` if the place doesn't exist **or** if it's `privacy: "private"` and the caller isn't its owner (the two cases are indistinguishable by design — a private place looks identical to a nonexistent one to anyone but its owner).

---

### `GET /places/stats` — summary of current user's places

**Auth:** required.

**Response `200`:**

```json
{
  "perspective": {
    "shared": 10,
    "partnerA": 5,
    "partnerB": 3
  },
  "region": [
    { "region": "Lào Cai · Tây Bắc", "count": 3 },
    { "region": "Central Vietnam", "count": 1 },
    { "region": null, "count": 2 }
  ]
}
```

- `perspective`: all three keys (`shared`/`partnerA`/`partnerB`) always present, `0` if the user has no places with that perspective.
- `region`: one entry per distinct `region` value among the user's places, including a `region: null` entry if any places have no region set. Only non-zero counts appear (no fixed key set, since `region` is free text).

**Errors:** `401 Unauthorized` if the token is missing/invalid.

---

### `POST /places` — create a place

**Auth:** required. The place's owner is taken from the token — do **not** send `userId` in the body (request body shape is unchanged from today; sending an unknown field still triggers `400` due to whitelist validation).

**Body:** unchanged —

```json
{
  "name": "string",
  "lat": "number",
  "lng": "number",
  "region": "string?",
  "visitedAt": "ISO8601 string?",
  "coverPhotoUrl": "string?",
  "notes": "string?",
  "perspective": "shared | partnerA | partnerB (optional, default shared)",
  "privacy": "public | private (optional, default private)"
}
```

**Response `201`:** the created `Place` (same shape as above, with `userId` set to the caller).

**Errors:** `401 Unauthorized` if token missing/invalid. `400` for validation errors (unchanged).

---

### `PATCH /places/:id` — update a place

**Auth:** required, caller must own the place.

**Body:** unchanged — partial version of the `POST` body.

**Response `200`:** updated `Place`.

**Errors:** `401` (no/invalid token), `403 Forbidden` (place belongs to another user), `404 Not Found` (place doesn't exist).

---

### `DELETE /places/:id` — delete a place

**Auth:** required, caller must own the place.

**Response:** `204 No Content` (unchanged).

**Errors:** `401`, `403` (not owner), `404` (doesn't exist).

---

## Nested resources (checklist items, food items, photos)

Pattern is identical for the three resources: `checklist-items`, `food-items`, `photos`.

### List / create (nested under a place)

`GET /places/:placeId/checklist-items` · `GET /places/:placeId/food-items` · `GET /places/:placeId/photos`

- **Auth:** optional, same as `GET /places/:id` — needed only to view items of your own `private` place. Response shape unchanged (plain array, **not** paginated).
- **Errors (new):** `404` if `:placeId` doesn't exist, **or** if it's `private` and the caller isn't its owner.

`POST /places/:placeId/checklist-items` · `POST /places/:placeId/food-items` · `POST /places/:placeId/photos`

- **Auth:** required, caller must own `:placeId`.
- **Body/response:** unchanged shape.
- **Errors (new):** `401` (no/invalid token), `403` (place belongs to another user), `404` (place doesn't exist, unchanged).

### Update / delete (addressed by item id directly)

`PATCH` / `DELETE` on `/checklist-items/:id`, `/food-items/:id`, `/photos/:id`

- **Auth:** required, caller must own the place the item belongs to.
- **Body/response:** unchanged shape.
- **Errors (new):** `401` (no/invalid token), `403` (item's place belongs to another user), `404` (item doesn't exist, unchanged).

---

## Auth recap (unchanged, for reference)

| Method | Path | Body | Auth |
|---|---|---|---|
| POST | `/auth/register` | `{ username, displayName, password }` | none |
| POST | `/auth/login` | `{ username, password }` | none |
| GET | `/auth/me` | — | required |
| GET | `/auth/check-username?username=` | — | none |

`POST /auth/login` and `POST /auth/register` both return `{ accessToken, user }` — `accessToken` is what the frontend must send as `Authorization: Bearer <accessToken>` on every request listed above as "Auth: required".

---

## Checklist for frontend integration

- [ ] Attach `Authorization: Bearer <accessToken>` to: `GET /places`, `POST /places`, `PATCH /places/:id`, `DELETE /places/:id`, and nested `POST`/`PATCH`/`DELETE` for checklist items, food items, photos.
- [ ] Update the places-list call to read `response.data` (array) and `response.meta` (pagination), instead of treating the response as a bare array.
- [ ] Add pagination UI/state (`page`, `limit`) if the places list is expected to grow past one page.
- [ ] Handle `403` distinctly from `404`/`401` where useful (e.g. "not your place" vs "not logged in" vs "doesn't exist").
- [ ] Send the token (if available) on `GET /places/:id` and nested `GET`s too, not just writes — it's what lets an owner view their own `private` places. Omitting it still works for `public` places.
- [ ] Add a privacy toggle (public/private) to the place create/edit form; default to `private` if the user doesn't pick one.
- [ ] A `404` from `GET /places/:id` now also means "this place is private and you're not the owner" — don't assume it only means "doesn't exist".
