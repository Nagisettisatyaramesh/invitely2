package invitely

import (
	"encoding/json"
	"net/http"
	"regexp"

	"github.com/go-chi/chi/v5"

	"github.com/kbssrikar7/invitely/backend/internal/auth"
)

// Admin-made templates. The web app ships the built-in set and adds these to it, so a new
// design goes live without a deploy. The web app validates the design's shape; the server
// only stores JSON objects under a safe key.

var templateKeyRe = regexp.MustCompile(`^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])?$`)

const maxTemplateBytes = 256 << 10

type templateRow struct {
	Key       string          `json:"key"`
	Data      json.RawMessage `json:"data"`
	Published bool            `json:"published"`
	CreatedAt string          `json:"created_at"`
	UpdatedAt string          `json:"updated_at"`
}

func (h *Handler) queryTemplates(w http.ResponseWriter, r *http.Request, onlyPublished bool) {
	q := `SELECT key, data, published, created_at, updated_at FROM invitely_templates`
	if onlyPublished {
		q += ` WHERE published`
	}
	rows, err := h.DB.QueryContext(r.Context(), q+` ORDER BY created_at`)
	if err != nil {
		h.serverError(w, err, "list templates")
		return
	}
	defer rows.Close()
	out := []templateRow{}
	for rows.Next() {
		var t templateRow
		var data string
		if err := rows.Scan(&t.Key, &data, &t.Published, &t.CreatedAt, &t.UpdatedAt); err != nil {
			h.serverError(w, err, "scan template")
			return
		}
		t.Data = rawJSON(data, "{}")
		out = append(out, t)
	}
	writeJSON(w, http.StatusOK, out)
}

func (h *Handler) listPublishedTemplates(w http.ResponseWriter, r *http.Request) {
	h.queryTemplates(w, r, true)
}

func (h *Handler) listAllTemplates(w http.ResponseWriter, r *http.Request) {
	h.queryTemplates(w, r, false)
}

func (h *Handler) saveTemplate(w http.ResponseWriter, r *http.Request) {
	key := chi.URLParam(r, "key")
	if !templateKeyRe.MatchString(key) {
		fail(w, http.StatusBadRequest, "Use lowercase letters, numbers and hyphens for the key.")
		return
	}
	var in struct {
		Data      json.RawMessage `json:"data"`
		Published bool            `json:"published"`
	}
	if err := readJSON(r, maxTemplateBytes+1024, &in); err != nil {
		fail(w, http.StatusBadRequest, "Bad request.")
		return
	}
	var obj map[string]any
	if len(in.Data) > maxTemplateBytes || json.Unmarshal(in.Data, &obj) != nil {
		fail(w, http.StatusBadRequest, "The template could not be read.")
		return
	}
	o := auth.OrganizerFromContext(r.Context())
	now := nowString()
	_, err := h.DB.ExecContext(r.Context(),
		`INSERT INTO invitely_templates (key, data, published, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)
		 ON CONFLICT(key) DO UPDATE SET data = excluded.data, published = excluded.published, updated_at = excluded.updated_at`,
		key, string(in.Data), in.Published, o.ID, now, now)
	if err != nil {
		h.serverError(w, err, "save template")
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (h *Handler) deleteTemplate(w http.ResponseWriter, r *http.Request) {
	if _, err := h.DB.ExecContext(r.Context(), `DELETE FROM invitely_templates WHERE key = ?`, chi.URLParam(r, "key")); err != nil {
		h.serverError(w, err, "delete template")
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}
