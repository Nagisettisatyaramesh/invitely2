package invitely

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"regexp"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"

	"github.com/kbssrikar7/invitely/backend/internal/auth"
	"github.com/kbssrikar7/invitely/backend/internal/event"
)

var slugRe = regexp.MustCompile(`^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])?$`)

var reservedSlugs = map[string]bool{
	"www": true, "app": true, "api": true, "admin": true, "mail": true, "preview": true,
	"dashboard": true, "login": true, "templates": true, "privacy": true, "terms": true,
}

var eventTypes = map[string]bool{"wedding": true, "engagement": true, "housewarming": true, "birthday": true, "corporate": true}

// Invitations keep their event for ten years. OpenRSVP deletes an event once its retention
// runs out, and a couple's page should outlive the wedding by more than a month.
const inviteRetentionDays = 3650

const maxConfigBytes = 1 << 20

type inviteRow struct {
	ID              string          `json:"id"`
	OwnerID         string          `json:"owner_id"`
	Slug            string          `json:"slug"`
	EventType       string          `json:"event_type"`
	Published       bool            `json:"published"`
	Config          json.RawMessage `json:"config"`
	TotalBudget     *float64        `json:"total_budget"`
	CategoryBudgets json.RawMessage `json:"category_budgets"`
	CreatedAt       string          `json:"created_at"`
	UpdatedAt       string          `json:"updated_at"`
}

const inviteSelect = `SELECT i.event_id, e.organizer_id, i.slug, i.event_type, i.published, i.config, i.total_budget, i.category_budgets, i.created_at, i.updated_at
	FROM invitely_invites i JOIN events e ON e.id = i.event_id`

func scanInvite(row interface{ Scan(...any) error }) (*inviteRow, error) {
	var v inviteRow
	var config, budgets string
	var total sql.NullFloat64
	if err := row.Scan(&v.ID, &v.OwnerID, &v.Slug, &v.EventType, &v.Published, &config, &total, &budgets, &v.CreatedAt, &v.UpdatedAt); err != nil {
		return nil, err
	}
	v.Config = rawJSON(config, "{}")
	v.CategoryBudgets = rawJSON(budgets, "{}")
	if total.Valid {
		v.TotalBudget = &total.Float64
	}
	return &v, nil
}

func (h *Handler) loadInvite(ctx context.Context, id string) (*inviteRow, error) {
	v, err := scanInvite(h.DB.QueryRowContext(ctx, inviteSelect+` WHERE i.event_id = ?`, id))
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	return v, err
}

func (h *Handler) loadInviteBySlug(ctx context.Context, slug string) (*inviteRow, error) {
	v, err := scanInvite(h.DB.QueryRowContext(ctx, inviteSelect+` WHERE i.slug = ?`, strings.ToLower(slug)))
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	return v, err
}

func (h *Handler) listInvites(w http.ResponseWriter, r *http.Request) {
	o := auth.OrganizerFromContext(r.Context())
	rows, err := h.DB.QueryContext(r.Context(), inviteSelect+`
		WHERE e.organizer_id = ?
		   OR i.event_id IN (SELECT event_id FROM event_cohosts WHERE organizer_id = ?)
		   OR i.event_id IN (SELECT event_id FROM invitely_team WHERE email = ?)
		ORDER BY i.created_at DESC`, o.ID, o.ID, strings.ToLower(o.Email))
	if err != nil {
		h.serverError(w, err, "list invites")
		return
	}
	defer rows.Close()
	out := []*inviteRow{}
	for rows.Next() {
		v, err := scanInvite(rows)
		if err != nil {
			h.serverError(w, err, "scan invite")
			return
		}
		out = append(out, v)
	}
	writeJSON(w, http.StatusOK, out)
}

// configSummary is the part of an invitation's design config the event row mirrors.
type configSummary struct {
	Hosts struct {
		Name1 string `json:"name1"`
		Name2 string `json:"name2"`
	} `json:"hosts"`
	Event struct {
		DateTime string `json:"dateTime"`
		Timezone string `json:"timezone"`
	} `json:"event"`
	Venue struct {
		Name  string `json:"name"`
		Line2 string `json:"line2"`
	} `json:"venue"`
	Schedule []struct {
		Key string `json:"key"`
	} `json:"schedule"`
}

func summarize(config json.RawMessage) configSummary {
	var c configSummary
	_ = json.Unmarshal(config, &c)
	return c
}

func (c configSummary) title(fallback string) string {
	names := strings.TrimSpace(c.Hosts.Name1)
	if n2 := strings.TrimSpace(c.Hosts.Name2); n2 != "" {
		names += " & " + n2
	}
	if names == "" {
		return fallback
	}
	return clip(names, 200)
}

// eventDate is the invitation's date, or a placeholder a year out until the host sets one.
func (c configSummary) eventDate() time.Time {
	if t, err := time.Parse(time.RFC3339, c.Event.DateTime); err == nil {
		return t.UTC()
	}
	return time.Now().UTC().AddDate(1, 0, 0)
}

func validConfig(raw json.RawMessage) bool {
	var obj map[string]any
	return len(raw) <= maxConfigBytes && json.Unmarshal(raw, &obj) == nil
}

func (h *Handler) createInvite(w http.ResponseWriter, r *http.Request) {
	o := auth.OrganizerFromContext(r.Context())
	var in struct {
		Slug      string          `json:"slug"`
		EventType string          `json:"event_type"`
		Config    json.RawMessage `json:"config"`
	}
	if err := readJSON(r, maxConfigBytes+4096, &in); err != nil {
		fail(w, http.StatusBadRequest, "Bad request.")
		return
	}
	slug := strings.ToLower(strings.TrimSpace(in.Slug))
	if !slugRe.MatchString(slug) || reservedSlugs[slug] {
		fail(w, http.StatusBadRequest, "Pick a web address with letters, numbers and hyphens, 3 to 50 characters.")
		return
	}
	if !eventTypes[in.EventType] {
		fail(w, http.StatusBadRequest, "Unknown event type.")
		return
	}
	if !validConfig(in.Config) {
		fail(w, http.StatusBadRequest, "The invitation design could not be read.")
		return
	}
	if taken, err := h.slugTaken(r.Context(), slug, ""); err != nil {
		h.serverError(w, err, "check slug")
		return
	} else if taken {
		fail(w, http.StatusConflict, "That address is taken. Try another.")
		return
	}

	c := summarize(in.Config)
	tz := c.Event.Timezone
	if tz == "" {
		tz = "Asia/Kolkata"
	}
	retention := inviteRetentionDays
	ev, err := h.Events.Create(r.Context(), o.ID, event.CreateEventRequest{
		Title:         c.title(slug),
		EventDate:     c.eventDate().Format(time.RFC3339),
		Location:      clip(c.Venue.Name, 200),
		Timezone:      tz,
		RetentionDays: &retention,
	})
	if err != nil {
		h.serverError(w, err, "create event")
		return
	}
	now := nowString()
	_, err = h.DB.ExecContext(r.Context(),
		`INSERT INTO invitely_invites (event_id, slug, event_type, config, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
		ev.ID, slug, in.EventType, string(in.Config), now, now)
	if err != nil {
		_ = h.Events.Delete(r.Context(), ev.ID, o.ID)
		if isUniqueViolation(err) {
			fail(w, http.StatusConflict, "That address is taken. Try another.")
			return
		}
		h.serverError(w, err, "create invite")
		return
	}
	writeJSON(w, http.StatusCreated, map[string]string{"id": ev.ID})
}

func (h *Handler) slugTaken(ctx context.Context, slug, exceptID string) (bool, error) {
	var n int
	err := h.DB.QueryRowContext(ctx, `SELECT COUNT(*) FROM invitely_invites WHERE slug = ? AND event_id != ?`, slug, exceptID).Scan(&n)
	return n > 0, err
}

func (h *Handler) getInvite(w http.ResponseWriter, r *http.Request) {
	v, err := h.loadInvite(r.Context(), accessFrom(r).EventID)
	if err != nil || v == nil {
		h.serverError(w, err, "get invite")
		return
	}
	writeJSON(w, http.StatusOK, v)
}

func (h *Handler) updateInvite(w http.ResponseWriter, r *http.Request) {
	id := accessFrom(r).EventID
	var in struct {
		Config          json.RawMessage `json:"config"`
		Published       *bool           `json:"published"`
		Slug            *string         `json:"slug"`
		TotalBudget     json.RawMessage `json:"total_budget"`
		CategoryBudgets json.RawMessage `json:"category_budgets"`
	}
	if err := readJSON(r, maxConfigBytes+4096, &in); err != nil {
		fail(w, http.StatusBadRequest, "Bad request.")
		return
	}
	sets := []string{}
	args := []any{}
	if len(in.Config) > 0 {
		if !validConfig(in.Config) {
			fail(w, http.StatusBadRequest, "The invitation design could not be read.")
			return
		}
		sets = append(sets, "config = ?")
		args = append(args, string(in.Config))
	}
	if in.Published != nil {
		sets = append(sets, "published = ?")
		args = append(args, *in.Published)
	}
	if in.Slug != nil {
		slug := strings.ToLower(strings.TrimSpace(*in.Slug))
		if !slugRe.MatchString(slug) || reservedSlugs[slug] {
			fail(w, http.StatusBadRequest, "Letters, numbers and hyphens only, 3 to 50 characters.")
			return
		}
		if taken, err := h.slugTaken(r.Context(), slug, id); err != nil {
			h.serverError(w, err, "check slug")
			return
		} else if taken {
			fail(w, http.StatusConflict, "That address is taken.")
			return
		}
		sets = append(sets, "slug = ?")
		args = append(args, slug)
	}
	if len(in.TotalBudget) > 0 {
		var total *float64
		if err := json.Unmarshal(in.TotalBudget, &total); err != nil || (total != nil && *total < 0) {
			fail(w, http.StatusBadRequest, "Budget must be a positive number.")
			return
		}
		sets = append(sets, "total_budget = ?")
		args = append(args, total)
	}
	if len(in.CategoryBudgets) > 0 {
		var budgets map[string]float64
		if err := json.Unmarshal(in.CategoryBudgets, &budgets); err != nil || len(budgets) > 100 {
			fail(w, http.StatusBadRequest, "Category budgets could not be read.")
			return
		}
		sets = append(sets, "category_budgets = ?")
		args = append(args, string(in.CategoryBudgets))
	}
	if len(sets) == 0 {
		writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
		return
	}
	sets = append(sets, "updated_at = ?")
	args = append(args, nowString(), id)
	if _, err := h.DB.ExecContext(r.Context(), `UPDATE invitely_invites SET `+strings.Join(sets, ", ")+` WHERE event_id = ?`, args...); err != nil {
		if isUniqueViolation(err) {
			fail(w, http.StatusConflict, "That address is taken.")
			return
		}
		h.serverError(w, err, "update invite")
		return
	}
	if err := h.syncEvent(r.Context(), id, in.Config, in.Published); err != nil {
		h.serverError(w, err, "sync event")
		return
	}
	// The web app caches the public page per address, so it needs the current one to refresh.
	v, err := h.loadInvite(r.Context(), id)
	if err != nil || v == nil {
		h.serverError(w, err, "reload invite")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "slug": v.Slug, "updated_at": v.UpdatedAt})
}

// syncEvent mirrors the invitation's names, date and venue onto its OpenRSVP event, so
// reminders, calendar files and the admin stats describe the same thing.
func (h *Handler) syncEvent(ctx context.Context, id string, config json.RawMessage, published *bool) error {
	if len(config) > 0 {
		c := summarize(config)
		tz := c.Event.Timezone
		if tz == "" {
			tz = "Asia/Kolkata"
		}
		if _, err := h.DB.ExecContext(ctx,
			`UPDATE events SET title = ?, event_date = ?, location = ?, timezone = ?, updated_at = ? WHERE id = ?`,
			c.title("Invitation"), c.eventDate().Format(time.RFC3339), clip(c.Venue.Name, 200), tz, nowString(), id); err != nil {
			return err
		}
	}
	if published != nil {
		status := "draft"
		if *published {
			status = "published"
		}
		if _, err := h.DB.ExecContext(ctx, `UPDATE events SET status = ?, updated_at = ? WHERE id = ?`, status, nowString(), id); err != nil {
			return err
		}
	}
	return nil
}

func (h *Handler) deleteInvite(w http.ResponseWriter, r *http.Request) {
	a := accessFrom(r)
	if !a.Owner {
		fail(w, http.StatusForbidden, "Only the owner can delete this invitation.")
		return
	}
	o := auth.OrganizerFromContext(r.Context())
	if err := h.Events.Delete(r.Context(), a.EventID, o.ID); err != nil {
		h.serverError(w, err, "delete invite")
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// getPublicInvite serves the guest-facing page: published invitations to anyone, drafts
// only to the people who manage them. With ?g= it also returns that guest.
func (h *Handler) getPublicInvite(w http.ResponseWriter, r *http.Request) {
	v, err := h.loadInviteBySlug(r.Context(), chi.URLParam(r, "slug"))
	if err != nil {
		h.serverError(w, err, "public invite")
		return
	}
	if v != nil && !v.Published {
		o := h.OrganizerFromRequest(r)
		if o == nil {
			v = nil
		} else if a, err := h.access(r.Context(), v.ID, o); err != nil || a == nil {
			v = nil
		}
	}
	if v == nil {
		fail(w, http.StatusNotFound, "Not found.")
		return
	}
	out := map[string]any{"invite": map[string]any{
		"id": v.ID, "slug": v.Slug, "event_type": v.EventType, "published": v.Published, "config": v.Config,
		"updated_at": v.UpdatedAt,
	}}
	if token := r.URL.Query().Get("g"); token != "" {
		g, err := h.guestByToken(r.Context(), v.ID, token)
		if err != nil {
			h.serverError(w, err, "guest by token")
			return
		}
		if g != nil {
			out["guest"] = g
		}
	}
	writeJSON(w, http.StatusOK, out)
}

// domainCheck answers the reverse proxy before it requests an HTTPS certificate for an
// invitation's subdomain: 200 when ?domain=slug.example.com belongs to an invitation, so
// certificates are only issued for real invitations, not for any name someone tries.
func (h *Handler) domainCheck(w http.ResponseWriter, r *http.Request) {
	domain := strings.ToLower(r.URL.Query().Get("domain"))
	slug, _, ok := strings.Cut(domain, ".")
	if !ok || !slugRe.MatchString(slug) {
		http.NotFound(w, r)
		return
	}
	var n int
	if err := h.DB.QueryRowContext(r.Context(), `SELECT COUNT(*) FROM invitely_invites WHERE slug = ?`, slug).Scan(&n); err != nil || n == 0 {
		http.NotFound(w, r)
		return
	}
	w.WriteHeader(http.StatusOK)
}
