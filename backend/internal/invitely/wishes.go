package invitely

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
)

// The wish book: guests leave a short note on a published invitation whose host turned
// the wish book on. Hosts can remove any wish from the dashboard.

const maxWishesPerInvite = 2000

type wishRow struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Message   string `json:"message"`
	CreatedAt string `json:"created_at"`
}

// wishBookOpen reports whether the invitation's design has the wish book turned on.
func wishBookOpen(config json.RawMessage) bool {
	var c struct {
		Extras struct {
			WishBook bool `json:"wishBook"`
		} `json:"extras"`
	}
	_ = json.Unmarshal(config, &c)
	return c.Extras.WishBook
}

func (h *Handler) queryWishes(w http.ResponseWriter, r *http.Request, eventID string) {
	rows, err := h.DB.QueryContext(r.Context(), `SELECT id, name, message, created_at FROM invitely_wishes WHERE event_id = ? ORDER BY created_at DESC LIMIT 500`, eventID)
	if err != nil {
		h.serverError(w, err, "list wishes")
		return
	}
	defer rows.Close()
	out := []wishRow{}
	for rows.Next() {
		var v wishRow
		if err := rows.Scan(&v.ID, &v.Name, &v.Message, &v.CreatedAt); err != nil {
			h.serverError(w, err, "scan wish")
			return
		}
		out = append(out, v)
	}
	writeJSON(w, http.StatusOK, out)
}

func (h *Handler) listPublicWishes(w http.ResponseWriter, r *http.Request) {
	inv, err := h.loadInviteBySlug(r.Context(), chi.URLParam(r, "slug"))
	if err != nil || inv == nil || !inv.Published || !wishBookOpen(inv.Config) {
		fail(w, http.StatusNotFound, "Not found.")
		return
	}
	h.queryWishes(w, r, inv.ID)
}

func (h *Handler) addWish(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Name      string  `json:"name"`
		Message   string  `json:"message"`
		Website   string  `json:"website"`
		StartedAt float64 `json:"startedAt"`
	}
	if err := readJSON(r, 16<<10, &in); err != nil {
		fail(w, http.StatusBadRequest, "Bad request.")
		return
	}
	if strings.TrimSpace(in.Website) != "" {
		writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
		return
	}
	if in.StartedAt > 0 && float64(time.Now().UnixMilli())-in.StartedAt < 2500 {
		fail(w, http.StatusTooManyRequests, "That was quick. Please read your wish and send it again.")
		return
	}
	slug := strings.ToLower(chi.URLParam(r, "slug"))
	ip := clientIP(r)
	if !h.limiter.allow("wish:"+ip+":"+slug, 5, time.Hour) || !h.limiter.allow("wish:"+ip, 30, time.Hour) {
		fail(w, http.StatusTooManyRequests, "You have left several wishes already. Thank you!")
		return
	}
	name, message := clip(in.Name, 80), clip(in.Message, 600)
	if len([]rune(name)) < 2 || len([]rune(message)) < 2 {
		fail(w, http.StatusBadRequest, "Please add your name and a few words.")
		return
	}
	inv, err := h.loadInviteBySlug(r.Context(), slug)
	if err != nil || inv == nil || !inv.Published || !wishBookOpen(inv.Config) {
		fail(w, http.StatusNotFound, "The wish book is closed.")
		return
	}
	var n int
	if err := h.DB.QueryRowContext(r.Context(), `SELECT COUNT(*) FROM invitely_wishes WHERE event_id = ?`, inv.ID).Scan(&n); err != nil {
		h.serverError(w, err, "count wishes")
		return
	}
	if n >= maxWishesPerInvite {
		fail(w, http.StatusTooManyRequests, "The wish book is full.")
		return
	}
	v := wishRow{ID: newID(), Name: name, Message: message, CreatedAt: nowString()}
	if _, err := h.DB.ExecContext(r.Context(), `INSERT INTO invitely_wishes (id, event_id, name, message, created_at) VALUES (?, ?, ?, ?, ?)`, v.ID, inv.ID, v.Name, v.Message, v.CreatedAt); err != nil {
		h.serverError(w, err, "add wish")
		return
	}
	writeJSON(w, http.StatusCreated, v)
}

func (h *Handler) listWishes(w http.ResponseWriter, r *http.Request) {
	h.queryWishes(w, r, accessFrom(r).EventID)
}

func (h *Handler) deleteWish(w http.ResponseWriter, r *http.Request) {
	if _, err := h.DB.ExecContext(r.Context(), `DELETE FROM invitely_wishes WHERE id = ? AND event_id = ?`, chi.URLParam(r, "wid"), accessFrom(r).EventID); err != nil {
		h.serverError(w, err, "delete wish")
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}
