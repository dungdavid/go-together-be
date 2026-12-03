# API changes: Places authentication, ownership & pagination

Status: **planned** (not yet implemented) — spec for frontend to prepare against.
Date: 2026-11-30

## Summary of changes

1. All `/places` write endpoints (`POST`, `PATCH`, `DELETE`) now require a Bearer JWT.
2. `GET /places` (list) requires a Bearer JWT, only returns the caller's own places, and is now **paginated**.
3. `GET /places/:id` and all nested `GET` endpoints stay **public** (no token required).
4. Nested write endpoints (create checklist item / food item / photo, and their update/delete) require a Bearer JWT and the caller must own the parent place.
5. Attempting to write to a place you don't own returns `403 Forbidden`.

All authenticated endpoints use the same header as the existing `GET /auth/me`:

```
Authorization: Bearer <accessToken>
```

---

## Places

### `GET /places` — list current user's places (paginated)

**Auth:** required.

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

**Errors:** `401 Unauthorized` if the token is missing/invalid.

---

### `GET /places/:id` — get one place

**Auth:** none (public, unchanged).

**Response `200`:** same `Place` shape as one item of `data[]` above (now includes `userId`).

**Errors:** `404 Not Found` if the place doesn't exist.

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
  "perspective": "shared | partnerA | partnerB (optional, default shared)"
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

- **Auth:** none (public, unchanged). Response shape unchanged (plain array, **not** paginated).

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
- [ ] Nested `GET` (list checklist/food/photos for a place) and `GET /places/:id` remain public — no token needed for those two.
